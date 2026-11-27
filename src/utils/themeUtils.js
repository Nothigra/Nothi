export function hexToRGB(hex) {
  let r = 0, g = 0, b = 0;
  if (!hex) return { r, g, b };
  const str = hex.replace('#', '');
  if (str.length === 3) {
    r = parseInt(str[0] + str[0], 16);
    g = parseInt(str[1] + str[1], 16);
    b = parseInt(str[2] + str[2], 16);
  } else if (str.length === 6) {
    r = parseInt(str.substring(0, 2), 16);
    g = parseInt(str.substring(2, 4), 16);
    b = parseInt(str.substring(4, 6), 16);
  }
  return { r, g, b };
}

export function getLuminance({ r, g, b }) {
  const a = [r, g, b].map(function (v) {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
}

export function adjustHexColor(hex, amount) {
  let { r, g, b } = hexToRGB(hex);
  r = Math.min(255, Math.max(0, r + amount));
  g = Math.min(255, Math.max(0, g + amount));
  b = Math.min(255, Math.max(0, b + amount));
  return '#' + [r, g, b].map(x => {
    const hexStr = x.toString(16);
    return hexStr.length === 1 ? '0' + hexStr : hexStr;
  }).join('');
}

export function getContrastRatio(l1, l2) {
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function toHex({ r, g, b }) {
  return '#' + [r, g, b].map((x) => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, '0')).join('');
}

/* a → b by t (0..1) */
export function mixHex(a, b, t) {
  const A = hexToRGB(a), B = hexToRGB(b);
  return toHex({ r: A.r + (B.r - A.r) * t, g: A.g + (B.g - A.g) * t, b: A.b + (B.b - A.b) * t });
}

function rgbList(hex) {
  const { r, g, b } = hexToRGB(hex);
  return `${r}, ${g}, ${b}`;
}

export function isLightColor(hex) {
  return getLuminance(hexToRGB(hex)) > 0.45;
}

/* Ready-made palettes for the custom theme (Settings › Appearance). */
export const THEME_PRESETS = [
  { id: 'black-ice', name: 'Black ice', colors: { bg: '#030709', surface: '#0A1820', text: '#E6F6FA', accent: '#FFFFFF', highlight: '#5FE6FF' } },
  { id: 'light-ice', name: 'Light ice', colors: { bg: '#D6E2EB', surface: '#FFFFFF', text: '#0A1824', accent: '#0C2233', highlight: '#1D6CB4' } },
  { id: 'aurora', name: 'Aurora', colors: { bg: '#07051A', surface: '#130F30', text: '#ECEAFF', accent: '#C9BDFF', highlight: '#8B7CFF' } },
  { id: 'lime', name: 'Lime', colors: { bg: '#070906', surface: '#12160F', text: '#F1F6E6', accent: '#D4F25A', highlight: '#B8E636' } },
  { id: 'ember', name: 'Ember', colors: { bg: '#120807', surface: '#20110E', text: '#FFEDE6', accent: '#FF8A5C', highlight: '#FF5F3D' } },
  { id: 'mono', name: 'Mono', colors: { bg: '#0B0B0B', surface: '#171717', text: '#F2F2F2', accent: '#FFFFFF', highlight: '#BDBDBD' } },
  { id: 'rose', name: 'Rose', colors: { bg: '#F3E6EA', surface: '#FFFFFF', text: '#2A1218', accent: '#7E1D3A', highlight: '#D9466E' } },
  { id: 'mint', name: 'Mint', colors: { bg: '#DDEEE6', surface: '#FFFFFF', text: '#0E2A1F', accent: '#0F3B2E', highlight: '#18A275' } },
  { id: 'sand', name: 'Sand', colors: { bg: '#EEE7DC', surface: '#FBF8F3', text: '#2B2218', accent: '#3A2A1A', highlight: '#C9822B' } },
];

/* Fills in what an older / partial custom theme does not say (old ones only had bg + accent). */
export function resolveCustomTheme(ct = {}) {
  const bg = ct.bg || '#14151F';
  const light = isLightColor(bg);
  const text = ct.text || (light ? '#0F1720' : '#ECECEA');
  const surface = ct.surface || (light ? (getLuminance(hexToRGB(bg)) > 0.9 ? '#FFFFFF' : mixHex(bg, '#FFFFFF', 0.7)) : mixHex(bg, text, 0.06));
  const accent = ct.accent || '#2563EB';
  const highlight = ct.highlight || accent;
  return { bg, surface, text, accent, highlight };
}

const CUSTOM_PROPS = [
  '--color-bg', '--color-bg-card', '--color-bg-secondary', '--color-bg-tertiary',
  '--color-border', '--color-border-strong',
  '--color-text-primary', '--color-text-secondary', '--color-text-tertiary',
  '--color-accent', '--color-accent-hover', '--color-accent-subtle', '--color-accent-text', '--color-accent-rgb',
  '--ice', '--ice2', '--ice-A', '--ice-P', '--ice-K', '--ice-line', '--ice-line2', '--ice-lead', '--ice-grad', '--ice-fg',
  '--focus-ring', '--hero-glow-opacity', '--color-hero-glow-1', '--color-hero-glow-2',
];

/* Paints the whole site with the custom colours: page, cards, text, buttons and the highlight
   colour (links, active items, the gradient title, the smoke and the glass tiles). */
export function applyCustomTheme(customTheme) {
  if (!customTheme) return;
  const { bg, surface, text, accent, highlight } = resolveCustomTheme(customTheme);
  const light = isLightColor(bg);
  const root = document.documentElement;
  const style = root.style;
  const set = (k, v) => style.setProperty(k, v);

  set('--color-bg', bg);
  set('--color-bg-card', surface);
  set('--color-bg-secondary', mixHex(bg, surface, 0.75));
  set('--color-bg-tertiary', mixHex(surface, text, 0.07));
  set('--color-border', `rgba(${rgbList(text)}, 0.13)`);
  set('--color-border-strong', `rgba(${rgbList(text)}, 0.24)`);
  set('--color-text-primary', text);
  set('--color-text-secondary', mixHex(text, bg, 0.3));
  set('--color-text-tertiary', mixHex(text, bg, 0.5));

  const accentText = isLightColor(accent) ? '#0A0A0A' : '#FFFFFF';
  set('--color-accent', accent);
  set('--color-accent-hover', mixHex(accent, isLightColor(accent) ? '#000000' : '#FFFFFF', 0.12));
  set('--color-accent-subtle', `rgba(${rgbList(accent)}, 0.12)`);
  set('--color-accent-text', accentText);
  set('--color-accent-rgb', rgbList(accent));

  set('--ice', highlight);
  set('--ice2', mixHex(highlight, '#FFFFFF', 0.4));
  set('--ice-A', rgbList(highlight));
  set('--ice-P', rgbList(text));
  set('--ice-K', rgbList(bg));
  set('--ice-fg', text);
  set('--ice-line', `rgba(${rgbList(text)}, 0.1)`);
  set('--ice-line2', `rgba(${rgbList(text)}, 0.18)`);
  set('--ice-lead', mixHex(text, bg, 0.18));
  set('--ice-grad', `linear-gradient(112deg, ${text} 0%, ${mixHex(text, highlight, 0.55)} 36%, ${highlight} 70%, ${mixHex(highlight, light ? '#000000' : '#FFFFFF', 0.28)} 100%)`);
  set('--focus-ring', `0 0 0 3px rgba(${rgbList(highlight)}, 0.25)`);
  set('--hero-glow-opacity', '0');

  root.classList.toggle('dark', !light);
  root.classList.toggle('custom-light', light);
  root.classList.toggle('dark-custom-logo', !light);
  style.colorScheme = light ? 'light' : 'dark';
}

export function clearCustomTheme() {
  const root = document.documentElement;
  root.classList.remove('dark-custom-logo', 'custom-light');
  const style = root.style;
  CUSTOM_PROPS.forEach((p) => style.removeProperty(p));
  style.colorScheme = '';
}
