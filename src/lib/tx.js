// Translate an English UI text into the site language (see locales/phrases.js).
//   tx('Add to Cart')  ·  tx('{{n}} sales', { n: 3 })
import i18n from '../config/i18n';
import PHRASES from '../locales/phrases';

export default function tx(en, vars) {
  const lang = ((i18n.language || localStorage.getItem('digilab-lang') || 'en') + '').split('-')[0];
  let v = (lang !== 'en' && PHRASES[lang] && PHRASES[lang][en]) || en;
  if (vars) v = v.replace(/\{\{(\w+)\}\}/g, (_, k) => (vars[k] ?? ''));
  return v;
}
