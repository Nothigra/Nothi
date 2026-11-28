import { useRef, useState } from 'react';
import { Wand2, Shuffle, Palette, AudioLines, Download, Check, MessageCircle, ArrowRight } from 'lucide-react';
import { useT } from '../lib/i18n';
import { setPref } from '../lib/prefs';
import { tap } from '../lib/native';
import { Accent, CapyMark } from '../components/ui';

function Art1() {
  return (
    <div className="ob-art a1">
      <div className="ob-orb"><CapyMark size={96} stroke={2.2} /></div>
      <span className="ob-float f1"><Wand2 size={20} /></span>
      <span className="ob-float f2"><Shuffle size={20} /></span>
      <span className="ob-float f3"><Palette size={20} /></span>
      <span className="ob-float f4"><AudioLines size={20} /></span>
    </div>
  );
}
function Art2() {
  const soft = ['After Effects', 'CapCut', 'Premiere Pro', 'DaVinci', 'Alight Motion', 'Blender'];
  return (
    <div className="ob-art a2">
      {soft.map((s, i) => <span key={s} className={`ob-chip ${i === 1 ? 'on' : ''}`} style={{ '--i': i }}>{i === 1 && <Check size={14} />}{s}</span>)}
    </div>
  );
}
function Art3() {
  return (
    <div className="ob-art a3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="ob-row" style={{ '--i': i }}>
          <span className="ob-thumb" /><span className="ob-lines"><i /><i /></span>
          <span className="ob-dl">{i === 2 ? <MessageCircle size={16} /> : <Download size={16} />}</span>
        </div>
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
      <div className="ob-top">
        <span className="brand-row"><CapyMark size={22} stroke={3.2} /> nothi</span>
        <div className="seg mini">
          {['fr', 'en'].map((l) => <button key={l} type="button" className={lang === l ? 'on' : ''} onClick={() => setLang(l)}>{l.toUpperCase()}</button>)}
        </div>
      </div>
      <div className="ob-track hscroll snap" ref={track} onScroll={(e) => setI(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
        {slides.map(([Art, tt, ss], k) => (
          <section key={tt} className={`ob-slide ${k === i ? 'on' : ''}`}>
            <Art />
            <h1><Accent text={t(tt)} /></h1>
            <p>{t(ss)}</p>
          </section>
        ))}
      </div>
      <div className="ob-foot">
        <div className="ob-dots">{slides.map((_, k) => <i key={k} className={k === i ? 'on' : ''} />)}</div>
        <div className="ob-btns">
          {i < 2 && <button type="button" className="btn ghost" onClick={finish}>{t('ob.skip')}</button>}
          <button type="button" className="btn primary grow" onClick={() => (i < 2 ? go(i + 1) : finish())}>{i < 2 ? t('ob.next') : t('ob.start')}<span className="sq"><ArrowRight size={17} /></span></button>
        </div>
      </div>
    </div>
  );
}
