/* eslint-disable no-unused-vars, no-empty -- ported as-is from the Nothi Labs site */
/* Ice scene: the smoke behind the page and the glass app tiles around the hero.
   Ported from the Nothi Labs "ice" design (UI/UX by Simon Bellery). */
import * as THREE from "three";

/* opts: { smoke: canvas, blobs: canvas | null, hero: selector, lanes: [selectors] } */
export function startIce(opts) {
  // still: draw once and stop (setting "Animated background: off", reduced motion,
  // or a device that can't keep up). The smoke also slows down while the page scrolls.
  var reduce = !!opts.still || matchMedia("(prefers-reduced-motion: reduce)").matches;
  var lastScroll = -1e9;
  function onScroll() {
    lastScroll = performance.now();
  }
  addEventListener("scroll", onScroll, { passive: true });
  var alive = true,
    setters = [],
    cleanups = [function () { removeEventListener("scroll", onScroll); }];
  function themeName() {
    var el = document.documentElement, t = el.getAttribute("data-theme");
    // black & white theme: the grey palettes made for it
    if (t === "mono" || el.classList.contains("mono")) return "mono";
    return t === "light" ? "light" : t === "custom" ? "custom" : "ice";
  }
  /* custom colours: read them from the page (applyCustomTheme writes them on <html>) */
  function cssRGB(name, fb) {
    var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    var m = /^#([0-9a-f]{6})$/i.exec(v);
    if (!m) return fb;
    var n = parseInt(m[1], 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  function mix(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }
  function customColors() {
    var bg = cssRGB("--color-bg", [0.02, 0.03, 0.05]),
      hl = cssRGB("--ice", [0.37, 0.9, 1]),
      lum = 0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2];
    return { bg: bg, hl: hl, light: lum > 0.45 };
  }
  var LIGHT = false;
  function refreshLight() {
    var n = themeName();
    LIGHT = n === "light" || (n === "custom" && customColors().light);
  }
  refreshLight();
  setters.push(refreshLight);
/* liquid ice blobs floating around the title */
  (function () {
    var cv = opts.blobs;
    if (!cv) return;
    var R;
    try {
      R = new THREE.WebGLRenderer({
        canvas: cv,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch (e) {
      return;
    }
    R.setPixelRatio(Math.min(1.25, devicePixelRatio || 1));
    var S = new THREE.Scene(),
      C = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
    C.position.z = 6;
    var NOISE =
      "vec3 m289(vec3 x){return x-floor(x*(1./289.))*289.;}vec4 m289(vec4 x){return x-floor(x*(1./289.))*289.;}vec4 pm(vec4 x){return m289(((x*34.)+1.)*x);}vec4 tis(vec4 r){return 1.79284291400159-.85373472095314*r;}" +
      "float snoise(vec3 v){const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);" +
      "vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;i=m289(i);vec4 p=pm(pm(pm(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));" +
      "float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);" +
      "vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;" +
      "vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);vec4 norm=tis(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;" +
      "vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}";
    var VS =
      NOISE +
      [
        "uniform float t,seed,amp;varying vec3 vN,vV;",
        "vec3 disp(vec3 p){float n=snoise(p*.55+vec3(seed,seed*.7,t*.11))*.8+snoise(p*.9+vec3(t*.08,seed,0.))*.2;return p*(1.+amp*n);}",
        "void main(){vec3 p=disp(position);vec3 n=normalize(position);vec3 tg=normalize(cross(n,abs(n.y)<.99?vec3(0,1,0):vec3(1,0,0)));vec3 bt=cross(n,tg);float e=.02;",
        " vec3 pa=disp(normalize(position+tg*e)*length(position)),pb=disp(normalize(position+bt*e)*length(position));vec3 nn=normalize(cross(pa-p,pb-p));if(dot(nn,n)<0.)nn=-nn;",
        " vec4 mv=modelViewMatrix*vec4(p,1.);vN=normalize(normalMatrix*nn);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}",
      ].join("\n");
    var FS = [
      "uniform float glow;uniform vec3 cA,cI,cB0,cB1,cX;varying vec3 vN,vV;",
      "void main(){vec3 N=normalize(vN),V=normalize(vV);float nv=max(dot(N,V),0.);float fr=pow(1.-nv,2.6);",
      " float under=smoothstep(.1,-.95,N.y);float over=smoothstep(.2,1.,N.y);",
      " vec3 body=mix(cB0,cB1,over*.8);",
      " vec3 cyan=cA,ice=cI;",
      " vec3 L=normalize(vec3(-.4,.8,.6));vec3 H=normalize(L+V);float sp=pow(max(dot(N,H),0.),70.);float sp2=pow(max(dot(N,normalize(vec3(.3,-.9,.5)+V)),0.),18.);",
      " vec3 col=body+cyan*under*(.35+1.3*fr)*glow+ice*fr*.25+ice*sp*.9+cyan*sp2*.35*glow;",
      " col+=cX*over*fr*.6;",
      " gl_FragColor=vec4(col,1.);}",
    ].join("\n");
    var geo = new THREE.IcosahedronGeometry(1, 20);
    /* app tiles: rounded glass slabs with a soft organic wobble and the app's initials on the face */
    var tg = new THREE.BoxGeometry(1, 1, 1, 20, 20, 8),
      tp = tg.attributes.position,
      hx = 0.62,
      hy = 0.62,
      hz = 0.21,
      rr = 0.4,
      v = new THREE.Vector3(),
      c = new THREE.Vector3();
    for (var q = 0; q < tp.count; q++) {
      v.fromBufferAttribute(tp, q);
      v.set(v.x * 2 * hx, v.y * 2 * hy, v.z * 2 * hz);
      c.set(
        Math.max(-hx + rr, Math.min(hx - rr, v.x)),
        Math.max(-hy + rr, Math.min(hy - rr, v.y)),
        Math.max(
          -hz + Math.min(rr, hz * 0.95),
          Math.min(hz - Math.min(rr, hz * 0.95), v.z),
        ),
      );
      var d = v.clone().sub(c);
      if (d.length() > 0) d.setLength(Math.min(rr, hz * 0.95));
      v.copy(c).add(d);
      var pf = 1 - Math.min(1, (v.x * v.x + v.y * v.y) / (hx * hx * 1.15));
      v.z *= 1 + 0.12 * pf;
      tp.setXYZ(q, v.x, v.y, v.z);
    }
    tg.computeVertexNormals();
    var TVS =
      NOISE +
      [
        "uniform float t,seed,amp;varying vec3 vN,vV,vL,vNo,vT,vB;",
        "void main(){vL=position;vNo=normal;float n=snoise(position*1.3+vec3(seed,seed*.7,t*.18))*.7+snoise(position*2.4+vec3(t*.12,seed,0.))*.3;vec3 p=position+normal*amp*n;",
        " vec4 mv=modelViewMatrix*vec4(p,1.);vN=normalize(normalMatrix*normal);vT=normalize(normalMatrix*vec3(1.,0.,0.));vB=normalize(normalMatrix*vec3(0.,1.,0.));vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}",
      ].join("\n");
    var TFS = [
      "uniform float glow,t,lt;uniform vec3 cA,cI,cB0,cB1,cX;uniform sampler2D lab;varying vec3 vN,vV,vL,vNo,vT,vB;",
      "void main(){vec3 V=normalize(vV);vec3 N=normalize(vN);float face=smoothstep(.8,.97,vNo.z);vec2 lu=vL.xy/.92+.5+vec2(.02,-.07);",
      " vec2 vd=vec2(dot(V,normalize(vT)),dot(V,normalize(vB)));lu+=vec2(sin(vL.y*7.+t*.5),cos(vL.x*6.-t*.4))*.005;",
      " vec4 A1=texture2D(lab,lu-vd*.08);vec4 A2=texture2D(lab,lu-vd*.2);",
      " float nv=max(dot(N,V),0.);float fr=pow(1.-nv,2.6);float under=smoothstep(.1,-.95,N.y);float over=smoothstep(.2,1.,N.y);",
      " vec3 body=mix(cB0,cB1,over*.8);vec3 Ld=normalize(vec3(-.4,.8,.6));vec3 H=normalize(Ld+V);float sp=pow(max(dot(N,H),0.),70.);float sp2=pow(max(dot(N,normalize(vec3(.3,-.9,.5)+V)),0.),18.);",
      " vec3 col=body+cA*under*(.35+1.3*fr)*glow+cA*sp2*.35*glow+cX*over*fr*.6;",
      " float pulse=.92+.08*sin(t*1.1+vL.x*2.);float see=(1.-fr*.9)*face*smoothstep(.0,.08,min(min(lu.x,lu.y),min(1.-lu.x,1.-lu.y)));",
      " float gly=smoothstep(.18,.9,mix(A1.r,A1.g,.45))*see;float glo=A2.b*see;",
      " vec3 gD=mix(cI,cA,.3)*pulse;vec3 gL=mix(cA,vec3(.03,.13,.25),.45);",
      " col+=cA*glo*.3*glow*(1.-lt);col=mix(col,col*.9+cA*.06,glo*.5*lt);",
      " col=mix(col,mix(gD,gL,lt),gly*mix(.82,.78,lt));",
      " col=mix(col,body,gly*.08);",
      " float sp3=pow(max(dot(N,normalize(normalize(vec3(-.5,.75,.6))+V)),0.),160.);col+=cI*fr*mix(.25,.12,lt)+cI*sp*mix(.9,.55,lt)+cI*sp3*1.2*lt;",
      " float edge=smoothstep(.35,.9,fr);col=mix(col,mix(cB0,cA,.55)*.85,edge*.38*lt);",
      " vec3 Rf=reflect(-V,N);float sky=smoothstep(-.05,.7,Rf.y);float hzl=exp(-pow((Rf.y-.12)*12.,2.));col+=cI*(sky*.08+hzl*.1)*(.4+fr)*(1.-gly*.5);",
      " col+=cI*smoothstep(.55,.95,fr)*over*.28;",
      " gl_FragColor=vec4(col,1.);}",
    ].join("\n");
    function capyTex() {
      var cv = document.createElement("canvas");
      cv.width = cv.height = 512;
      var x = cv.getContext("2d");
      x.fillStyle = "#000";
      x.fillRect(0, 0, 512, 512);
      var P = new Path2D(
        "M11 61C15 47 21 36 27.5 29.5C25.5 26 27 21.5 30.8 20.5C33.5 19.8 35.6 21.5 36 24C46 24 57 26.5 63 31.5C67 35 68.5 38.5 68 42.5C67.5 47.5 64.5 51 59.5 52L52 52.5C46.5 53 43.5 57.5 43.8 63.8M63.4 40.1L66 40.7",
      );
      x.globalCompositeOperation = "lighter";
      x.lineCap = "round";
      x.lineJoin = "round";
      function draw(col, blur, lw) {
        x.save();
        x.translate(256, 262);
        x.scale(5.4, 5.4);
        x.translate(-39.5, -41.8);
        x.shadowColor = col;
        x.shadowBlur = blur;
        x.strokeStyle = col;
        x.fillStyle = col;
        x.lineWidth = lw;
        x.stroke(P);
        x.beginPath();
        x.ellipse(47.2, 34.5, 2.3, 1.4, 0, 0, 6.283);
        x.fill();
        x.restore();
      }
      draw("#0000ff", 26, 6.5);
      draw("#0000ff", 26, 6.5);
      draw("#00ff00", 6, 6.5);
      draw("#ff0000", 0, 5.6);
      var tx = new THREE.CanvasTexture(cv);
      tx.anisotropy = 8;
      tx.generateMipmaps = true;
      return tx;
    }
    function labTex(txt) {
      var cv = document.createElement("canvas");
      cv.width = cv.height = 512;
      var x = cv.getContext("2d");
      x.fillStyle = "#000";
      x.fillRect(0, 0, 512, 512);
      x.textAlign = "left";
      x.textBaseline = "alphabetic";
      x.font = "560 200px 'ArchivoV', system-ui, sans-serif";
      try {
        x.fontStretch = "semi-expanded";
      } catch (e) {}
      var mm = x.measureText(txt),
        bw = mm.actualBoundingBoxLeft + mm.actualBoundingBoxRight,
        bh = mm.actualBoundingBoxAscent + mm.actualBoundingBoxDescent;
      x.translate(
        256 - bw / 2 + mm.actualBoundingBoxLeft - 256,
        256 + bh / 2 - mm.actualBoundingBoxDescent - 256,
      );
      x.globalCompositeOperation = "lighter";
      x.shadowColor = "#0000ff";
      x.shadowBlur = 56;
      x.fillStyle = "#0000ff";
      x.fillText(txt, 256, 256);
      x.fillText(txt, 256, 256);
      x.shadowColor = "#00ff00";
      x.shadowBlur = 12;
      x.fillStyle = "#00ff00";
      x.fillText(txt, 256, 256);
      x.shadowBlur = 0;
      x.shadowColor = "transparent";
      x.fillStyle = "#ff0000";
      x.fillText(txt, 256, 256);
      var tx = new THREE.CanvasTexture(cv);
      tx.anisotropy = 8;
      return tx;
    }
    var LABELS = ["Ae", "Pr", "Dr", "Ec", null, "@capy"],
      TEX = LABELS.map(function (l) {
        return l ? (l === "@capy" ? capyTex() : labTex(l)) : null;
      });
    if (document.fonts && document.fonts.ready)
      document.fonts.ready.then(function () {
        TEX.forEach(function (tx, i) {
          if (!tx) return;
          var n = LABELS[i] === "@capy" ? capyTex() : labTex(LABELS[i]);
          tx.image = n.image;
          tx.needsUpdate = true;
        });
      });
    var ratio = [
        [1.12, 1.12, 1.12],
        [1.12, 1.12, 1.12],
        [1.12, 1.12, 1.12],
        [1.12, 1.12, 1.12],
        [1, 1, 1],
        [1.12, 1.12, 1.12],
      ],
      seeds = [
        [1.7, 0.035, 1],
        [4.2, 0.035, 0.85],
        [7.1, 0.035, 1],
        [9.3, 0.035, 0.8],
        [2.2, 0.03, 0.7],
        [5.6, 0.035, 0.95],
      ];
    var HERO = [
      [-2.2, -0.62, 0.74],
      [1.75, 1.0, 0.5],
      [2.35, -0.82, 0.52],
      [-1.85, 1.15, 0.38],
      [-1.15, -1.6, 0.11],
      [2.62, 0.14, 0.34],
    ];
    var LN = [
      [-2.85, -1.15, 0.24],
      [2.85, 1.2, 0.2],
      [2.85, -1.2, 0.21],
      [-2.85, 1.2, 0.19],
      [-2.85, 0.05, 0.07],
      [2.85, 0, 0.19],
    ];
    function lane(dy, ds) {
      return LN.map(function (b, i) {
        return [b[0], b[1] + (i % 2 ? dy : -dy), b[2] * (ds || 1)];
      });
    }
    var KF = [[opts.hero || ".hero-section", HERO, 1]].concat(
      (opts.lanes || []).map(function (sel, n) {
        return [sel, lane([0, 0.08, 0.05, -0.06, 0.04][n % 5], n % 2 ? 0.95 : 1), 0.4];
      }),
    );
    var anchors = [];
    function findAnchors() {
      anchors = KF.map(function (k) {
        return document.querySelector(k[0]);
      });
    }
    findAnchors();
    var anT = setInterval(findAnchors, 1000);
    cleanups.push(function () { clearInterval(anT); });
    var PAL = {
      ice: {
        cA: [0.25, 0.88, 1],
        cI: [0.85, 0.98, 1],
        cB0: [0.02, 0.05, 0.09],
        cB1: [0.05, 0.14, 0.24],
        cX: [0.05, 0.2, 0.35],
      },
      lime: {
        cA: [0.8, 0.92, 0.25],
        cI: [0.97, 1, 0.85],
        cB0: [0.035, 0.04, 0.025],
        cB1: [0.11, 0.13, 0.06],
        cX: [0.22, 0.26, 0.08],
      },
      mono: {
        cA: [0.82, 0.82, 0.82],
        cI: [1, 1, 1],
        cB0: [0.03, 0.03, 0.03],
        cB1: [0.1, 0.1, 0.1],
        cX: [0.2, 0.2, 0.2],
      },
      light: {
        cA: [0.16, 0.47, 0.8],
        cI: [1, 1, 1],
        cB0: [0.6, 0.75, 0.89],
        cB1: [0.9, 0.95, 1],
        cX: [0.5, 0.72, 0.92],
      },
    };
    var TU = {
      lt: { value: 0 },
      cA: { value: new THREE.Color() },
      cI: { value: new THREE.Color() },
      cB0: { value: new THREE.Color() },
      cB1: { value: new THREE.Color() },
      cX: { value: new THREE.Color() },
    };
    function setPal(n) {
      var p = PAL[n] || PAL.ice;
      if (n === "custom") {
        var c = customColors(),
          W = [1, 1, 1];
        p = c.light
          ? { cA: mix(c.hl, [0, 0, 0], 0.15), cI: W, cB0: mix(c.bg, c.hl, 0.35), cB1: mix(c.bg, W, 0.65), cX: mix(c.bg, c.hl, 0.55) }
          : { cA: c.hl, cI: mix(c.hl, W, 0.8), cB0: mix(c.bg, c.hl, 0.06), cB1: mix(c.bg, c.hl, 0.22), cX: mix(c.bg, c.hl, 0.32) };
        for (var q in TU)
          if (q !== "lt") TU[q].value.setRGB(p[q][0], p[q][1], p[q][2]);
        TU.lt.value = c.light ? 1 : 0;
        return;
      }
      for (var k in TU)
        if (k !== "lt") TU[k].value.setRGB(p[k][0], p[k][1], p[k][2]);
      TU.lt.value = n === "light" ? 1 : 0;
    }
    setPal(themeName());
    setters.push(setPal);
    var blobs = seeds.map(function (d, i) {
      var U = {
        t: { value: 0 },
        seed: { value: d[0] },
        amp: { value: d[1] },
        glow: { value: d[2] },
        cA: TU.cA,
        cI: TU.cI,
        cB0: TU.cB0,
        cB1: TU.cB1,
        cX: TU.cX,
        lt: TU.lt,
      };
      var m;
      if (TEX[i]) {
        U.lab = { value: TEX[i] };
        U.t2 = U.t;
        m = new THREE.Mesh(
          tg,
          new THREE.ShaderMaterial({
            uniforms: U,
            vertexShader: TVS,
            fragmentShader: TFS,
          }),
        );
      } else
        m = new THREE.Mesh(
          geo,
          new THREE.ShaderMaterial({
            uniforms: U,
            vertexShader: VS,
            fragmentShader: FS,
          }),
        );
      var h = HERO[i];
      m.position.set(h[0], h[1], 0);
      m.userData = {
        U: U,
        ph: d[0],
        p: new THREE.Vector3(h[0], h[1], 0),
        s: h[2],
      };
      S.add(m);
      return m;
    });
    /* soft contact shadows so the tiles sit in the scene */
    var shT = (function () {
      var c = document.createElement("canvas");
      c.width = c.height = 128;
      var x = c.getContext("2d");
      var g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.5, "rgba(255,255,255,.45)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, 128, 128);
      return new THREE.CanvasTexture(c);
    })();
    var SH = blobs.map(function () {
      var s = new THREE.Mesh(
        new THREE.PlaneGeometry(1.5, 0.42),
        new THREE.MeshBasicMaterial({
          map: shT,
          transparent: true,
          depthWrite: false,
          opacity: 0,
          color: 0x0c2233,
        }),
      );
      s.renderOrder = -1;
      S.add(s);
      return s;
    });
    var k = 1;
    function size() {
      var w = cv.clientWidth || innerWidth,
        h = cv.clientHeight || innerHeight;
      R.setSize(w, h, false);
      C.aspect = w / h;
      C.updateProjectionMatrix();
      k = Math.min(1, w / h / 1.6);
    }
    size();
    addEventListener("resize", size);
    cleanups.push(function () { removeEventListener("resize", size); });
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(size);
      ro.observe(cv);
      cleanups.push(function () { ro.disconnect(); });
    }
    var mx = 0,
      my = 0,
      tx = 0,
      ty = 0,
      dim = 1,
      pgO = document.querySelector(".pg-o"),
      pgU = document.querySelector(".pg-u"),
      pgL = -1;
    function onPM(e) {
      tx = e.clientX / innerWidth - 0.5;
      ty = e.clientY / innerHeight - 0.5;
    }
    addEventListener("pointermove", onPM);
    cleanups.push(function () { removeEventListener("pointermove", onPM); });
    function target() {
      var H = innerHeight,
        c = anchors.map(function (a) {
          if (!a) return 1e9;
          var r = a.getBoundingClientRect();
          return r.top + Math.min(r.height, H) / 2 - H / 2;
        }),
        i = 0;
      while (i < c.length - 1 && c[i + 1] <= 0) i++;
      var f = 0;
      if (c[i] <= 0 && i < c.length - 1) {
        f = -c[i] / (c[i + 1] - c[i]);
        f = Math.max(0, Math.min(1, f));
        f = f * f * (3 - 2 * f);
      }
      var A = KF[i],
        B = KF[Math.min(i + 1, KF.length - 1)];
      return { A: A, B: B, f: f };
    }
    var t0 = performance.now(),
      last = t0;
    /* entrance: on the first visit of a session the tiles drop into place with a small bounce */
    var intro = !reduce,
      iT0 = null;
    try {
      if (sessionStorage.getItem("nl-intro")) intro = false;
      else sessionStorage.setItem("nl-intro", "1");
    } catch (e) {}
    function back(p) {
      var c = 1.5,
        q = p - 1;
      return 1 + (c + 1) * q * q * q + c * q * q;
    }
    var aq = { n: 0, s: 0, pr: R.getPixelRatio() },
      tdrawn = 0;
    (function f(now) {
      var raw = now - last;
      var dt = Math.min(0.05, raw / 1000);
      last = now;
      if (raw < 200) {
        aq.n++;
        aq.s += raw;
        if (aq.n >= 45) {
          var avg = aq.s / aq.n;
          aq.n = aq.s = 0;
          if (avg > 19 && aq.pr > 0.7) {
            aq.pr = Math.max(0.7, aq.pr * 0.85);
            R.setPixelRatio(aq.pr);
            size();
          }
        }
      }
      // while the page scrolls the tiles just move with it: no need to redraw them
      var still = (reduce && tdrawn > 40 && !setters.dirtyT) || (tdrawn > 40 && now - lastScroll < 160);
      if (!document.hidden && !still && !(opts.heroOnly && scrollY > innerHeight * 1.1)) {
        tdrawn++;
        if (reduce && tdrawn > 40) setters.dirtyT = false;
        var t = reduce ? 6 : (now - t0) / 1000;
        mx += (tx - mx) * 0.04;
        my += (ty - my) * 0.04;
        var T = target(),
          e = 1 - Math.pow(0.02, dt);
        dim += (T.A[2] + (T.B[2] - T.A[2]) * T.f - dim) * e;
        var bh = Math.max(0, Math.min(1, (1 - dim) / 0.5));
        bh = bh * bh * (3 - 2 * bh);
        if (pgO && Math.abs(bh - pgL) > 0.01) {
          pgL = bh;
          pgO.style.opacity = (
            bh *
            (LIGHT ? 0.32 : 0.5)
          ).toFixed(3);
          pgU.style.opacity = (
            (1 - bh) *
            (LIGHT ? 0.32 : 0.5)
          ).toFixed(3);
        }
        blobs.forEach(function (m, i) {
          var a = T.A[1][i],
            b = T.B[1][i],
            u = m.userData,
            x = (a[0] + (b[0] - a[0]) * T.f) * k,
            y = a[1] + (b[1] - a[1]) * T.f,
            sc = a[2] + (b[2] - a[2]) * T.f;
          u.p.x += (x - u.p.x) * e;
          u.p.y += (y - u.p.y) * e;
          u.s += (sc - u.s) * e;
          u.U.t.value = t;
          u.U.glow.value = seeds[i][2] * dim;
          var dq = Math.max(0, Math.min(1, (1 - dim) / 0.5));
          u.U.amp.value = seeds[i][1] * (1 + 0.8 * dq);
          var wq = Math.sin(t * 1.35 + u.ph * 2.3),
            wq2 = Math.sin(t * 0.9 + u.ph);
          var ie = 1,
            sf = 1;
          if (intro) {
            if (iT0 === null) iT0 = now;
            var ip = Math.max(
              0,
              Math.min(1, ((now - iT0) / 1000 - 0.2 - i * 0.08) / 0.9),
            );
            ie = back(ip);
            sf = 0.6 + 0.4 * Math.min(1, ip * 1.6);
            m.visible = ip > 0;
            if (i === blobs.length - 1 && ip >= 1) intro = false;
          } else m.visible = true;
          m.position.set(
            u.p.x - mx * 0.25,
            u.p.y +
              Math.sin(t * 0.45 + u.ph) * (0.08 + 0.06 * dq) -
              my * 0.18 +
              (1 - ie) * 2.8,
            0,
          );
          m.scale.set(
            u.s * ratio[i][0] * (1 - 0.05 * dq * wq) * sf,
            u.s * ratio[i][1] * (1 + 0.07 * dq * wq) * sf,
            u.s * ratio[i][2] * (1 - 0.03 * dq * wq2) * sf,
          );
          if (TEX[i]) {
            m.rotation.y =
              Math.sin(t * 0.28 + i * 1.7) * 0.45 + (u.p.x > 0 ? -0.18 : 0.18);
            m.rotation.x = Math.sin(t * 0.22 + i) * 0.22;
            m.rotation.z =
              Math.sin(t * 0.15 + i * 2.1) * 0.12 + (i % 2 ? 0.12 : -0.12);
          } else {
            m.rotation.y = t * 0.05 + i;
            m.rotation.z = Math.sin(t * 0.2 + i) * 0.1;
          }
        });
        var LTs = LIGHT;
        SH.forEach(function (s, i) {
          var m = blobs[i];
          s.visible = m.visible;
          s.position.set(
            m.position.x + 0.04,
            m.position.y - 0.78 * m.scale.y,
            -0.25,
          );
          s.scale.set(m.scale.x * 1.05, m.scale.x * 1.05, 1);
          s.material.color.setHex(LTs ? 0x0c2a44 : 0x000000);
          s.material.opacity =
            i === 4 ? 0 : (LTs ? 0.1 : 0.28) * (0.45 + 0.55 * dim);
        });
        R.render(S, C);
      }
      if (alive) requestAnimationFrame(f);
    })(t0);
    cleanups.push(function () { R.dispose(); });
  })();

  
/* palette shared by smoke and glass */
  var GP = {
    aurora: {
      a: [0.25, 0.8, 1],
      b: [0.36, 0.32, 1],
      w: [0.88, 0.97, 1],
      s0: [0.014, 0.012, 0.035],
      s1: [0.1, 0.08, 0.24],
      n: [1.35, 0.75, 1.25],
      x: [0.75, 0.35, 1],
    },
    ice: {
      // dark = brushed metal: graphite smoke, silver light, no colour
      a: [0.78, 0.8, 0.84],
      b: [0.55, 0.57, 0.6],
      w: [0.94, 0.95, 0.97],
      s0: [0.039, 0.039, 0.043],
      s1: [0.14, 0.14, 0.15],
      n: [1, 1, 1.03],
      x: [0.85, 0.87, 0.9],
    },
    lime: {
      a: [0.78, 0.9, 0.22],
      b: [0.55, 0.7, 0.2],
      w: [0.97, 1, 0.86],
      s0: [0.018, 0.02, 0.012],
      s1: [0.1, 0.12, 0.05],
    },
    mono: {
      a: [0.85, 0.85, 0.85],
      b: [0.6, 0.6, 0.6],
      w: [1, 1, 1],
      s0: [0.016, 0.016, 0.016],
      s1: [0.1, 0.1, 0.1],
    },
    light: {
      a: [0.56, 0.74, 0.89],
      b: [0.64, 0.77, 0.91],
      w: [0.97, 0.98, 1],
      s0: [0.851, 0.886, 0.918],
      s1: [0.52, 0.66, 0.83],
      n: [0.92, 0.97, 1.02],
      x: [0.55, 0.75, 0.92],
    },
  };
  var GU = {
    lt: { value: 0 },
    chr: { value: 0 },
    cN: { value: new THREE.Color(1, 1, 1) },
    cX: { value: new THREE.Color(1, 1, 1) },
    cA: { value: new THREE.Color() },
    cB: { value: new THREE.Color() },
    cW: { value: new THREE.Color() },
    s0: { value: new THREE.Color() },
    s1: { value: new THREE.Color() },
  };
  function gpal(n) {
    var p = GP[n] || GP.ice;
    if (n === "custom") {
      var c = customColors(),
        b = c.light ? GP.light : GP.ice,
        W = [1, 1, 1];
      p = {
        a: c.light ? mix(c.hl, c.bg, 0.45) : c.hl,
        b: c.light ? mix(c.hl, c.bg, 0.6) : mix(c.hl, c.bg, 0.35),
        w: mix(c.hl, W, c.light ? 0.9 : 0.85),
        s0: c.light ? mix(c.bg, [0, 0, 0], 0.04) : mix(c.bg, [0, 0, 0], 0.3),
        s1: mix(c.bg, c.hl, c.light ? 0.28 : 0.2),
        n: b.n,
        x: c.light ? mix(c.hl, c.bg, 0.4) : c.hl,
      };
      ["a", "b", "w", "s0", "s1"].forEach(function (k) {
        var key = k.length > 1 ? k : "c" + k.toUpperCase();
        GU[key].value.setRGB(p[k][0], p[k][1], p[k][2]);
      });
      GU.cN.value.setRGB(p.n[0], p.n[1], p.n[2]);
      GU.cX.value.setRGB(p.x[0], p.x[1], p.x[2]);
      GU.lt.value = c.light ? 1 : 0;
      return;
    }
    ["a", "b", "w", "s0", "s1"].forEach(function (k) {
      var key = k.length > 1 ? k : "c" + k.toUpperCase();
      GU[key].value.setRGB(p[k][0], p[k][1], p[k][2]);
    });
    var nn = p.n || [1, 1, 1],
      xx = p.x || p.a;
    GU.cN.value.setRGB(nn[0], nn[1], nn[2]);
    GU.cX.value.setRGB(xx[0], xx[1], xx[2]);
    GU.lt.value = n === "light" ? 1 : 0;
    // dark only: a faint rainbow sheen in the smoke (not in black & white)
    GU.chr.value = 0; // dark is metal now: no rainbow in the smoke
  }
  gpal(themeName());
  setters.push(gpal);

  /* smoke: slow domain-warped noise behind the whole page */
  (function () {
    var cv = opts.smoke;
    if (!cv) return;
    var R;
    try {
      R = new THREE.WebGLRenderer({
        canvas: cv,
        antialias: false,
        alpha: false,
      });
    } catch (e) {
      return;
    }
    var S = new THREE.Scene(),
      C = new THREE.Camera(),
      U = {
        t: { value: 0 },
        res: { value: new THREE.Vector2(1, 1) },
        sy: { value: 0 },
        pr: { value: 0 },
        py: { value: 0.5 },
        fl: { value: 0 },
        fp: { value: new THREE.Vector2(0.1, 0.6) },
        fs: { value: 0 },
        lt: GU.lt,
        chr: GU.chr,
        s0: GU.s0,
        s1: GU.s1,
        cA: GU.cA,
        cN: GU.cN,
        cX: GU.cX,
      };
    var FS = [
      "precision highp float;uniform float t,sy,lt,chr,pr,py,fl,fs;uniform vec2 fp;uniform vec2 res;uniform vec3 s0,s1,cA,cN,cX;varying vec2 vU;",
      "float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}",
      "float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y);}",
      "float fbm(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int k=0;k<4;k++){v+=a*ns(p);p=m*p;a*=.5;}return v;}",
      "void main(){float ar=res.x/res.y;float dx=vU.x-.5,ad=abs(dx);float g=pr;",
      " float xs=.5+dx*(1.-.95*g*smoothstep(.6,0.,ad));vec2 p=vec2(xs*ar,vU.y+sy*.25)*1.6;float tm=t*.035;",
      " vec2 q=vec2(fbm(p+vec2(0.,tm)),fbm(p+vec2(5.2,1.3)-tm));vec2 r=vec2(fbm(p+3.*q+vec2(1.7,9.2)+tm*.6),fbm(p+3.*q+vec2(8.3,2.8)-tm*.4));float f=fbm(p+3.*r);",
      " float smoke=smoothstep(.3,.95,f)*(.55+.45*q.x);float gw=(.36+.04*sin(vU.y*5.+tm*8.))*g;float gap=smoothstep(gw-.1,gw+.06,ad);float cm=smoothstep(.9,.05,length((vU-vec2(.5,.5))*vec2(ar*.7,1.05)));smoke*=mix(.08+1.45*cm,1.,g);smoke*=mix(1.,gap,g);smoke*=1.+1.4*g*smoothstep(.24,.48,ad);float wisps=pow(smoothstep(.55,.9,f),3.);",
      " float nearOrb=smoothstep(.75,.0,length((vU-vec2(.74,.52))*vec2(ar*.8,1.)));",
      " vec3 sm=mix(vec3(.2,.2,.21),vec3(.5,.65,.84),lt);vec3 tint=mix(sm,sm*cN,nearOrb*(1.-lt));vec3 c=mix(s0,tint,smoke*(.75+.35*nearOrb))+mix(cA,cX,nearOrb)*wisps*.05;c*=mix(.7+.3*smoothstep(1.2,.2,length(vU-vec2(.72,.52))),1.,lt);",
      " c+=mix(vec3(.55,.62,.7)*.35,vec3(1.,1.,1.),lt)*wisps*mix(.3,.5,lt);c=mix(c,vec3(.97,.98,1.),lt*smoothstep(.62,.8,f)*smoothstep(.4,.9,q.y)*.18);",
      " float tl=smoothstep(.85,.0,length((vU-vec2(.08,.95))*vec2(ar*.75,1.)))*(1.-smoothstep(.0,1.1,sy))*lt;c=mix(c,vec3(.6,.76,.9),tl*(.3+.7*smoothstep(.25,.85,f))*.2);",
      /* dark: a slow rainbow sheen on the edges of the smoke, like light through a prism */
      " vec3 hu=.5+.5*cos(6.2831*(vU.x*.7+vU.y*.45+q.x*.6+tm*1.2+vec3(0.,.33,.67)));c+=hu*(wisps*.3+smoke*.05)*chr*(1.-lt);",
      /* dark theme only: brief lightning inside the smoke on the sides */
      " if(fl>.001){vec2 d=(vU-fp)*vec2(ar,1.);float glow=exp(-dot(d,d)*7.)*(.35+.9*smoke)+exp(-dot(d,d)*40.)*.5;",
      "  float by=clamp((fp.y+.12-vU.y)/.42,0.,1.);float bx=fp.x+(fbm(vec2(vU.y*9.,fs))-.5)*.09+(ns(vec2(vU.y*38.,fs*3.))-.5)*.02;",
      "  float bolt=exp(-abs((vU.x-bx)*ar)*260.)*step(0.,by)*step(by,.999)*(1.-by)*smoothstep(0.,.08,by);",
      "  c+=vec3(.62,.84,1.)*(glow*.55+bolt*.7)*fl*(1.-lt);}",
      " gl_FragColor=vec4(c,1.);}",
    ].join("\n");
    S.add(
      new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        new THREE.ShaderMaterial({
          uniforms: U,
          vertexShader:
            "varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}",
          fragmentShader: FS,
        }),
      ),
    );
    function size() {
      R.setPixelRatio(0.33);
      R.setSize(innerWidth, innerHeight, false);
      U.res.value.set(innerWidth, innerHeight);
    }
    size();
    addEventListener("resize", size);
    cleanups.push(function () { removeEventListener("resize", size); });
    var partEl = null;
    var finEl = null;
    var nfl = 3,
      fst = -9;
    var t0 = performance.now(),
      lf = 0,
      drawn = 0,
      slow = { n: 0, s: 0, prev: 0 };
    (function f(now) {
      // a device that stays under ~30 fps for a few seconds gets a still background
      if (opts.auto && !reduce && slow.prev && now - slow.prev < 500) {
        slow.n++;
        slow.s += now - slow.prev;
        if (slow.n >= 150) {
          if (slow.s / slow.n > 27) {
            reduce = true;
            if (opts.onSlow) opts.onSlow();
          }
          slow.n = slow.s = 0;
        }
      }
      slow.prev = now;
      var gap = now - lastScroll < 250 ? 66 : 33;
      if (reduce && drawn > 3) {
        // still: nothing moves, only redraw when the theme / scroll changed
        if (setters.dirty) {
          setters.dirty = false;
          U.sy.value = 0; // the background stays put while the page scrolls
          if (now - lf >= 66) {
            lf = now;
            R.render(S, C);
          }
        }
      } else if (!document.hidden && now - lf >= gap) {
        lf = now;
        drawn++;
        U.t.value = reduce ? 10 : (now - t0) / 1000 + 10;
        U.sy.value = 0; // the smoke keeps moving on its own but no longer follows the scroll
        var fe = 0;
        if (!reduce && !LIGHT) {
          var ts = (now - t0) / 1000;
          if (ts > nfl) {
            fst = ts;
            nfl = ts + 6 + Math.random() * 9;
            U.fp.value.set(
              Math.random() < 0.5
                ? 0.04 + Math.random() * 0.14
                : 0.82 + Math.random() * 0.14,
              0.45 + Math.random() * 0.45,
            );
            U.fs.value = Math.random() * 50;
          }
          var dtf = ts - fst;
          if (dtf >= 0 && dtf < 0.6) {
            [0, 0.11].forEach(function (o, k) {
              var x = dtf - o;
              if (x >= 0)
                fe = Math.max(fe, (k ? 0.8 : 1) * Math.exp(-x * (k ? 11 : 24)));
            });
          }
        }
        U.fl.value = fe;
        if (partEl) {
          var v = Math.max(0, Math.min(1, (scrollY / innerHeight - 0.3) / 0.6));
          v = v * v * (3 - 2 * v);
          if (finEl) {
            var fr = finEl.getBoundingClientRect(),
              kc = Math.max(
                0,
                Math.min(1, (innerHeight - fr.top) / (innerHeight * 0.75)),
              );
            kc = kc * kc * (3 - 2 * kc);
            v *= 1 - kc;
          }
          U.pr.value += (v - U.pr.value) * 0.1;
          U.py.value = 0.5;
          partEl.style.setProperty("--pr", U.pr.value.toFixed(3));
        }
        R.render(S, C);
      }
      if (alive) requestAnimationFrame(f);
    })(t0);
    cleanups.push(function () { R.dispose(); });
  })();

  
  return {
    setTheme: function () {
      var n = themeName();
      setters.forEach(function (f) {
        f(n);
      });
      setters.dirty = setters.dirtyT = true;
    },
    stop: function () {
      alive = false;
      cleanups.forEach(function (f) {
        try {
          f();
        } catch (e) {}
      });
    },
  };
}
