import { Sun, Moon, Contrast } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import './ThemeCard.css';

const LOOK = {
  light: { Icon: Sun, key: 'appearance.light', fallback: 'Light Mode' },
  dark: { Icon: Moon, key: 'appearance.dark', fallback: 'Dark Mode' },
  mono: { Icon: Contrast, key: 'appearance.mono', fallback: 'Black & white' },
};

export default function ThemeCard({ themeKey, isSelected, onSelect }) {
  const { t } = useTranslation();
  const { Icon, key, fallback } = LOOK[themeKey] || LOOK.dark;
  return (
    <button
      className={`theme-card ${isSelected ? 'selected' : ''}`}
      onClick={() => onSelect(themeKey)}
    >
      <Icon size={32} />
      <span className="card-title">{t(key, fallback)}</span>
    </button>
  );
}
