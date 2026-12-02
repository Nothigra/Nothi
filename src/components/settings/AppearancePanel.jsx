import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, AlertTriangle, PanelLeft, PanelRight, Pin } from 'lucide-react';
import CustomColorPicker from '../common/CustomColorPicker';
import { THEME_PRESETS, resolveCustomTheme, getContrastRatio, getLuminance, hexToRGB } from '../../utils/themeUtils';
import { useUiPrefs } from '../../lib/uiPrefs';
import './AppearancePanel.css';

const LIGHT = { bg: '#D6E2EB', surface: '#FFFFFF', text: '#0A1824', accent: '#0C2233', highlight: '#1D6CB4' };
const DARK = { bg: '#030709', surface: '#0A1820', text: '#E6F6FA', accent: '#FFFFFF', highlight: '#5FE6FF' };
const MONO = { bg: '#000000', surface: '#141414', text: '#F2F2F2', accent: '#FFFFFF', highlight: '#9A9A9A' };

const FIELDS = [
  { key: 'bg', label: 'Background', hint: 'The page behind everything' },
  { key: 'surface', label: 'Cards', hint: 'Product cards, panels, menus' },
  { key: 'text', label: 'Text', hint: 'Titles and body text' },
  { key: 'accent', label: 'Buttons', hint: 'Main buttons (Buy, Publish…)' },
  { key: 'highlight', label: 'Highlight', hint: 'Links, active items, the smoke and the 3D tiles' },
];

function contrast(a, b) {
  return getContrastRatio(getLuminance(hexToRGB(a)), getLuminance(hexToRGB(b)));
}

/* a small picture of the site in the given colours */
function Preview({ c, big }) {
  return (
    <div className={`ap-prev${big ? ' big' : ''}`} style={{ background: c.bg, color: c.text }}>
      <div className="ap-prev-sb" style={{ borderColor: `${c.text}1f` }}>
        <i style={{ background: c.highlight }} />
        <i style={{ background: `${c.text}33` }} />
        <i style={{ background: `${c.text}33` }} />
        <i style={{ background: `${c.text}33` }} />
      </div>
      <div className="ap-prev-main">
        <b style={{ background: c.text }} />
        <b className="short" style={{ background: `linear-gradient(90deg, ${c.text}, ${c.highlight})` }} />
        <span className="ap-prev-btn" style={{ background: c.accent }} />
        <div className="ap-prev-cards">
          <span style={{ background: c.surface, borderColor: `${c.text}1a` }} />
          <span style={{ background: c.surface, borderColor: `${c.text}1a` }} />
          <span style={{ background: c.surface, borderColor: `${c.text}1a` }} />
        </div>
      </div>
    </div>
  );
}

/**
 * Settings › Appearance: theme (light / dark / custom colours) and the menu layout.
 * The colours are tried live on the whole site; they are kept with "Save changes".
 */
export default function AppearancePanel({ mode, colors, onMode, onColors, onEditing }) {
  const { t } = useTranslation();
  const [prefs, setPrefs] = useUiPrefs();
  const [openField, setOpenField] = useState('bg');
  const c = resolveCustomTheme(colors);

  const warn = [];
  if (contrast(c.text, c.bg) < 4.5) warn.push(t('appearance.warnText', 'The text is hard to read on this background.'));
  if (contrast(c.text, c.surface) < 4.5) warn.push(t('appearance.warnCards', 'The text is hard to read on the cards.'));
  if (contrast(c.highlight, c.bg) < 1.8) warn.push(t('appearance.warnHighlight', 'The highlight colour barely shows on the background.'));

  const setOne = (key, hex) => onColors({ ...c, [key]: hex.toUpperCase() });
  const activePreset = THEME_PRESETS.find((p) => Object.keys(p.colors).every((k) => p.colors[k].toUpperCase() === (c[k] || '').toUpperCase()));

  return (
    <div className="ap">
      {/* ── theme ── */}
      <section className="settings-card m-0 ap-card">
        <header className="ap-h">
          <h3>{t('appearance.theme', 'Theme')}</h3>
          <p>{t('appearance.themeText', 'Light, dark, or black & white for the whole site.')}</p>
        </header>

        <div className="ap-modes" role="radiogroup" aria-label={t('appearance.theme', 'Theme')}>
          {[
            { id: 'light', label: t('appearance.light', 'Light'), c: LIGHT },
            { id: 'dark', label: t('appearance.dark', 'Dark'), c: DARK },
            { id: 'mono', label: t('appearance.mono', 'Black & white'), c: MONO },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={mode === m.id}
              className={`ap-mode${mode === m.id ? ' on' : ''}`}
              onClick={() => onMode(m.id)}
            >
              <Preview c={m.c} />
              <span className="ap-mode-l">
                {m.label}
                {mode === m.id && <Check size={15} strokeWidth={2.4} />}
              </span>
            </button>
          ))}
        </div>

        {false && mode === 'custom' && (
          <div className="ap-custom">
            <div className="ap-sub">
              <h4>{t('appearance.presets', 'Start from a palette')}</h4>
              <div className="ap-presets">
                {THEME_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`ap-preset${activePreset?.id === p.id ? ' on' : ''}`}
                    onClick={() => { onEditing(); onColors({ ...p.colors }); }}
                    title={p.name}
                  >
                    <span className="ap-dots" style={{ background: p.colors.bg }}>
                      <i style={{ background: p.colors.surface }} />
                      <i style={{ background: p.colors.accent }} />
                      <i style={{ background: p.colors.highlight }} />
                    </span>
                    <span>{p.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="ap-sub">
              <h4>{t('appearance.colors', 'Colours')}</h4>
              <div className="ap-edit">
                <div className="ap-fields">
                  {FIELDS.map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      className={`ap-field${openField === f.key ? ' on' : ''}`}
                      onClick={() => setOpenField(f.key)}
                    >
                      <span className="ap-sw" style={{ background: c[f.key] }} />
                      <span className="ap-fl">
                        <b>{t(`appearance.f_${f.key}`, f.label)}</b>
                        <small>{t(`appearance.h_${f.key}`, f.hint)}</small>
                      </span>
                      <code>{c[f.key]}</code>
                    </button>
                  ))}
                </div>
                <div className="ap-picker">
                  <CustomColorPicker
                    key={openField}
                    color={c[openField]}
                    onChange={(hex) => setOne(openField, hex)}
                    onDragStart={onEditing}
                  />
                  <Preview c={c} big />
                </div>
              </div>
              {warn.length > 0 && (
                <div className="ap-warn" role="status">
                  <AlertTriangle size={16} />
                  <span>{warn.join(' ')}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* ── menu layout (this device) ── */}
      <section className="settings-card m-0 ap-card">
        <header className="ap-h">
          <h3>{t('appearance.layout', 'Menu')}</h3>
          <p>{t('appearance.layoutText', 'Where the menu sits and how it opens. Saved on this device right away.')}</p>
        </header>

        <div className="ap-row">
          <div className="ap-rl">
            <b>{t('appearance.side', 'Side of the menu')}</b>
          </div>
          <div className="ap-seg" role="radiogroup">
            <button type="button" role="radio" aria-checked={prefs.side !== 'right'} onClick={() => setPrefs({ side: 'left' })}>
              <PanelLeft size={16} />{t('appearance.left', 'Left')}
            </button>
            <button type="button" role="radio" aria-checked={prefs.side === 'right'} onClick={() => setPrefs({ side: 'right' })}>
              <PanelRight size={16} />{t('appearance.right', 'Right')}
            </button>
          </div>
        </div>

        <div className="ap-row">
          <div className="ap-rl">
            <b><Pin size={15} />{t('appearance.pinned', 'Keep the menu open')}</b>
            <small>{t('appearance.pinnedText', 'Off: only the icons show, and the menu opens when the mouse goes over it.')}</small>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={!!(prefs.pinned ?? window.innerWidth >= 1280)}
            className={`ap-switch${(prefs.pinned ?? window.innerWidth >= 1280) ? ' on' : ''}`}
            onClick={() => setPrefs({ pinned: !(prefs.pinned ?? window.innerWidth >= 1280) })}
          >
            <i />
          </button>
        </div>

        <div className="ap-row">
          <div className="ap-rl">
            <b>{t('appearance.effects', 'Animated background')}</b>
            <small>{t('appearance.effectsText', 'The moving smoke and the 3D tiles. Auto turns them still on a device that slows down.')}</small>
          </div>
          <div className="ap-seg" role="radiogroup">
            {[
              ['auto', t('appearance.auto', 'Auto')],
              ['on', t('appearance.on', 'On')],
              ['off', t('appearance.off', 'Still')],
            ].map(([id, label]) => (
              <button key={id} type="button" role="radio" aria-checked={(prefs.effects || 'auto') === id} onClick={() => setPrefs({ effects: id })}>
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
