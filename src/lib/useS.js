// Texts of the v2 features (FR / EN / ES), read in the site's current language.
//   const s = useS();  s('cart.waiveTitle', { days: 14 })
import { useTranslation } from 'react-i18next';
import STRINGS from '../locales/v2Strings';

function lookup(lang, key) {
  return key.split('.').reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), STRINGS[lang]);
}
export function sText(lang, key, vars) {
  let v = lookup(lang, key);
  if (v === undefined) v = lookup('en', key);
  if (v === undefined) return key;
  if (typeof v !== 'string') return v;
  return vars ? v.replace(/\{\{(\w+)\}\}/g, (_, k) => (vars[k] ?? '')) : v;
}
export default function useS() {
  const { i18n } = useTranslation();
  const lang = (i18n.language || 'en').split('-')[0];
  const s = (key, vars) => sText(lang, key, vars);
  s.lang = lang;
  return s;
}
