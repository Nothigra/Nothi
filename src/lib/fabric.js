/*
 * The Nothi cloth: a woven fabric with one or two wide folds that catch the light.
 * Two passes: a small one for the light and height of the folds, a sharp one for the
 * weave, thread by thread. Drawn once, then it costs nothing until the size changes.
 *
 * The output is only the light (transparent elsewhere), so it sits on any page colour:
 * light threads on the dark theme, ink threads on the light one.
 */
export const REST = 9;                    // the moment of the cloth that is shown at rest
export const BLUE = [0.27, 0.64, 1.08];   // the Nothi blue, as a light

const VERT = 'attribute vec2 a;varying vec2 q;void main(){q=a;gl_Position=vec4(a,0.,1.);}';

const NOISE = 'float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}';

const FOLD = `precision highp float;varying vec2 q;uniform float t;uniform vec2 r;uniform vec4 z;uniform float o,se,om,fr;
${NOISE}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 pz=q*r*.5,p=vec2(pz.x*se,pz.y);
  float bend=p.y*.58-.00034*p.y*p.y;
  float s=-p.x*.84-bend+t*27.,l=-p.x*.5+p.y*.86;
  s+=120.*(n(vec2(l/620.,s/1500.)+3.7)-.5)+22.*sin(l/260.+t*.05);
  // one or two wide folds only: their spacing follows the width
  float P=clamp(r.x*.64,430.,1250.),u=(s-243.-o)/P+.5,id=floor(u),x=(.5-fract(u))*P;
  // each fold opens and tightens along its line: one soft side, one crisp edge
  float k=clamp(P/900.,.62,1.2)*(.72+.62*n(vec2(l/420.+id*7.3,2.+t*.012)));
  float face=x<0.?exp(-pow(-x/(118.*k),1.55)):exp(-pow(x/(46.*k),1.6));
  float back=.17*exp(-pow((x-118.*k)/(52.*k),2.));
  float hgt=x<0.?exp(-pow(x/(150.*k),2.)):exp(-pow(x/(70.*k),2.));
  float e=n(vec2(l/360.+id*3.1,s/900.-t*.014)),c=n(vec2(s/520.+21.,l/520.+t*.012));
  float L=(face*(.34+.66*smoothstep(.12,.72,e))+back*e);
  L=.310*fr*L+.022*smoothstep(.2,.85,c)+.010;
  // the light drops behind the text, so it stays readable
  vec2 d=abs(pz-z.xy)-z.zw;float w=length(max(d,0.))+min(max(d.x,d.y),0.);
  L*=mix(om,1.,smoothstep(-60.,60.,w));
  // sharp and soft areas, like a close-up photo
  float net=smoothstep(.26,.66,n(vec2(s/520.+40.,l/420.-t*.012))*.70+.42*face);
  gl_FragColor=vec4(sqrt(clamp(L,0.,1.)),hgt,net,clamp(.5+x/500.,0.,1.));
}`;

const WEAVE = `precision highp float;varying vec2 q;uniform vec2 r;uniform sampler2D m;uniform vec3 co;uniform float se,fo,li;
${NOISE}
void main(){
  vec2 Q=vec2(q.x*se,q.y),p=Q*r*.5;vec4 m0=texture2D(m,q*.5+.5);float L=m0.r*m0.r,hg=m0.g,net=m0.b;
  // the weave is pulled by each fold: it tightens on the slopes
  vec2 g=p+vec2(.86,-.5)*hg*30.;
  g+=vec2(34.*sin(p.y/250.+.6)+40.*sin(p.x/235.+p.y/520.+1.),96.*sin(p.x/400.+p.y/700.+2.2)+30.*sin(p.y/190.-p.x/560.));
  g/=vec2(5.1,5.3);
  float row=floor(g.y+.5),col=floor(g.x+.5*mod(row,2.)+.5);
  float v=(1.4*cos(6.28318*g.x)*cos(3.14159*g.y)+cos(6.28318*g.y))/2.4;
  float w=clamp(.5+.58*v,0.,1.);
  float grain=h(vec2(col,row)+.5)-.5,thread=h(vec2(row,7.))-.5;
  float bead=pow(w,mix(2.4,1.25,smoothstep(.05,.8,L)))*(1.+.30*grain+.14*thread);
  float silk=mix(.30,.46,smoothstep(.05,.8,L)),tex=mix(silk,bead,.34+.62*net);
  float I=L*tex+.010*w*net+L*L*.10;
  I=.78*(1.-exp(-2.05*I));
  // the colour skims one side of the folds, the other side stays silver
  float az=smoothstep(-.75,.45,-Q.x+.20*q.y);
  I*=1.+.75*az;
  float A=smoothstep(-1.,-.30,q.y);A*=A*(3.-2.*A);A=mix(A,1.,fo);
  if(li>.5){
    vec3 ink=mix(vec3(.40,.45,.52),co/max(co.r,max(co.g,co.b))*.92,az*.94);
    float a=clamp(I*1.25,0.,.8)*A;
    gl_FragColor=vec4(ink*a,a);
  }else{
    vec3 c=clamp(mix(vec3(.965,.977,1.),co,az*.94)*I+co*.095*az*tex*(.35+.9*hg),0.,1.);
    float a=max(c.r,max(c.g,c.b));
    gl_FragColor=vec4(c,a)*A;
  }
}`;

function create() {
  const cv = document.createElement('canvas');
  const gl = cv.getContext('webgl', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl) return null;
  const program = (frag, names) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'a');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    return Object.assign({ p }, Object.fromEntries(names.split(' ').map((n) => [n, gl.getUniformLocation(p, n)])));
  };
  const P1 = program(FOLD, 't r z o se om fr');
  const P2 = program(WEAVE, 'r m co se fo li');
  if (!P1 || !P2) return null;

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const tex = gl.createTexture();
  const fb = gl.createFramebuffer();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
  let w = 2; let h = 2;

  const a = {
    cv, gl, W: 2, H: 2,
    // what one drawing needs, set by the caller
    time: REST, zone: [0, 0, -1e4, -1e4], anchor: 0, dir: 1, full: 0, dim: 0.3, force: 1, tint: BLUE, light: 0,
    size(W, H, scale) {
      a.W = W; a.H = H;
      const k = Math.min(scale, 2, Math.sqrt(52e5 / (W * H)));
      cv.width = Math.max(2, Math.round(W * k)); cv.height = Math.max(2, Math.round(H * k));
      w = Math.max(2, Math.round(W / 5)); h = Math.max(2, Math.round(H / 5));
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    },
    fold() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.viewport(0, 0, w, h); gl.useProgram(P1.p);
      gl.uniform1f(P1.t, a.time); gl.uniform2f(P1.r, a.W, a.H); gl.uniform4f(P1.z, ...a.zone); gl.uniform1f(P1.o, a.anchor);
      gl.uniform1f(P1.se, a.dir); gl.uniform1f(P1.om, a.dim); gl.uniform1f(P1.fr, a.force);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    draw() {
      a.fold();
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.useProgram(P2.p);
      gl.uniform2f(P2.r, a.W, a.H); gl.uniform1i(P2.m, 0); gl.uniform3f(P2.co, ...a.tint);
      gl.uniform1f(P2.se, a.dir); gl.uniform1f(P2.fo, a.full); gl.uniform1f(P2.li, a.light);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    // where the edge of the fold passes at height y, closest to x (page pixels)
    edge(y, x) {
      const row = new Uint8Array(w * 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.readPixels(0, Math.max(0, Math.min(h - 1, Math.round((1 - y / a.H) * h))), w, 1, gl.RGBA, gl.UNSIGNED_BYTE, row);
      let best = null;
      for (let i = 1; i < w; i++) {
        const l = row[i * 4 - 1]; const c = row[i * 4 + 3];
        if ((l < 128) !== (c < 128) && Math.abs(c - l) < 60) {
          const px = (i - 0.5 + (128 - l) / (c - l)) * a.W / w;
          if (best === null || Math.abs(px - x) < Math.abs(best - x)) best = px;
        }
      }
      return best;
    },
    // makes the edge of the fold pass through (x, y)
    aim(x, y) {
      const v = a.H / 2 - y; const t = a.time;
      a.time = REST;
      a.anchor = -(x - a.W / 2) * a.dir * 0.84 - (v * 0.58 - 0.00034 * v * v);
      for (let i = 0; i < 3; i++) {
        a.fold();
        const m = a.edge(y, x);
        if (m === null) break;
        a.anchor += (m - x) * a.dir * 0.84;
      }
      a.time = t;
    },
  };
  return a;
}

// one loom for the whole site: browsers only allow a few WebGL contexts
let shared;
export function loom() {
  if (shared === undefined || shared?.gl.isContextLost()) shared = create();
  return shared;
}

/* The main colour of a picture, as a light of constant strength. null when it is
   grey or can't be read (a picture from another site without CORS). */
const tints = new Map();
export function tintOf(src) {
  if (!src) return Promise.resolve(null);
  if (!tints.has(src)) {
    tints.set(src, new Promise((ok) => {
      const im = new Image();
      if (/^https?:/.test(src) && !src.startsWith(window.location.origin)) im.crossOrigin = 'anonymous';
      im.onerror = () => ok(null);
      im.onload = () => {
        try {
          const N = 40;
          const c = document.createElement('canvas');
          c.width = N; c.height = N;
          const x = c.getContext('2d', { willReadFrequently: true });
          x.drawImage(im, 0, 0, N, N);
          const d = x.getImageData(0, 0, N, N).data;
          const hues = new Float32Array(36);
          let total = 0;
          for (let i = 0; i < d.length; i += 4) {
            const r = d[i] / 255; const g = d[i + 1] / 255; const b = d[i + 2] / 255;
            const M = Math.max(r, g, b); const k = M - Math.min(r, g, b);
            if (M < 0.14 || k / M < 0.2) continue;
            const hue = (M === r ? ((g - b) / k + 6) % 6 : M === g ? (b - r) / k + 2 : (r - g) / k + 4) * 6;
            const p = (k / M) ** 1.6 * M ** 0.8;
            hues[Math.floor(hue) % 36] += p;
            total += p;
          }
          if (total < N * N * 0.03) { ok(null); return; }
          ok(hueLight(hues.indexOf(Math.max(...hues)) / 36));
        } catch { ok(null); }
      };
      im.src = src;
    }));
  }
  return tints.get(src);
}

// a hue (0–1) as a soft light: every colour lights with the same force as the blue
export function hueLight(hue) {
  const rgb = [5, 3, 1].map((n) => {
    const k = (n + hue * 6) % 6;
    return 1 - 0.74 * Math.max(0, Math.min(k, 4 - k, 1));
  });
  const lum = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  const target = 0.2126 * BLUE[0] + 0.7152 * BLUE[1] + 0.0722 * BLUE[2];
  return rgb.map((v) => Math.min(1.2, v * target / lum));
}
