import { useRef, useState } from 'react';
import { Download, Check, ArrowRight } from 'lucide-react';
import { useT } from '../lib/i18n';
import { setPref } from '../lib/prefs';
import { tap } from '../lib/native';
import { useApp } from '../lib/app';
import { SOFTWARE } from '../lib/data';
import { CapyMark } from '../components/ui';
import { Compare } from '../components/Preview';
import Cloth from '../components/Cloth';
import before from '../../../public/demo/p8-before.webp?url';
import after from '../../../public/demo/p8-after.webp?url';
import c3 from '../../../public/demo/p3.webp?url';
import c5 from '../../../public/demo/p5.webp?url';
import c9 from '../../../public/demo/p9.webp?url';

function Art1({ on }) {
  return <div className="ob-try"><Compare before={before} after={after} active={on} /></div>;
}
function Art2() {
  const { setup, setSetup } = useApp();
  return (
    <div className="ob-soft">
      {SOFTWARE.slice(0, 9).map((s) => {
        const on = setup.includes(s);
        return <button key={s} type="button" aria-pressed={on} className={`chip ${on ? 'on' : ''}`} onClick={() => { tap(); setSetup(on ? setup.filter((x) => x !== s) : [...setup, s]); }}>{on && <Check size={15} />}{s}</button>;
      })}
    </div>
  );
}
const SHELF = [[c3, 'VFX Essentials'], [c9, 'Motion Graphics'], [c5, 'YouTube Toolkit']];
function Art3() {
  return (
    <div className="ob-shelf" aria-hidden="true">
      {SHELF.map(([src, name], i) => (
        <div key={name} className="ob-row" style={{ '--i': i }}><img src={src} alt="" /><b>{name}</b><span className="ob-dl"><Download size={17} /></span></div>
      ))}
    </div>
  );
}

export default function Onboarding({ onDone }) {
  const { t, lang, setLang } = useT();
  const [i, setI] = useState(0);
  const track = useRef(null);
  const slides = [[Art1, 'ob.1t', 'ob.1s'], [Art2, 'ob.2t', 'ob.2s'], [Art3, 'ob.3t', 'ob.3s']];
  const finish = () => { tap('Medium'); setPref('onboarded', true); onDone(); };
  const go = (n) => { tap(); track.current?.scrollTo({ left: n * track.current.clientWidth, behavior: 'smooth' }); };

  return (
    <div className="onboarding">
      <Cloth x={0.5} y={0.2} dim={0.9} />
      <div className="ob-top">
        <span className="brand"><CapyMark size={27} stroke={3.1} /><b>Nothi</b></span>
        <div className="seg mini">
          {['fr', 'en'].map((l) => <button key={l} type="button" className={lang === l ? 'on' : ''} onClick={() => setLang(l)}>{l.toUpperCase()}</button>)}
        </div>
      </div>
      <div className="ob-track hscroll snap" ref={track} onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {slides.map(([Art, tt, ss], k) => (
          <section key={tt} className={`ob-slide ${k === i ? 'on' : ''}`}>
            <Art on={k === i} />
            <h1>{t(tt)}</h1>
            <p>{t(ss)}</p>
          </section>
        ))}
      </div>
      <div className="ob-foot">
        <div className="ob-dots">{slides.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}</div>
        <div className="ob-btns">
          {i < 2 && <button type="button" className="btn ghost" onClick={finish}>{t('ob.skip')}</button>}
          <button type="button" className="btn primary grow" onClick={() => (i < 2 ? go(i + 1) : finish())}>{i < 2 ? t('ob.next') : t('ob.start')}<ArrowRight size={17} /></button>
        </div>
      </div>
    </div>
  );
}
