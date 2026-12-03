import { SOFTWARE_LIST, STYLE_LIST } from '../../lib/seed';

/* What the filters can be. Shared by the home page and Explore. */
export const SOFTWARE = SOFTWARE_LIST.filter((s) => s !== 'Other');
export const STYLES = STYLE_LIST;

// price: one choice, kept in the address (?price=)
export const PRICES = [
  { id: '', label: 'Any price' },
  { id: 'free', label: 'Free', free: true },
  { id: 'u10', label: 'Under €10', max: 9.99 },
  { id: 'u25', label: 'Under €25', max: 24.99 },
  { id: 'u50', label: 'Under €50', max: 49.99 },
  { id: 'o50', label: '€50 and more', min: 50 },
];

export const SORTS = [
  { value: 'popular', label: 'Most popular' },
  { value: 'newest', label: 'Newest' },
  { value: 'priceLow', label: 'Price: low to high' },
  { value: 'priceHigh', label: 'Price: high to low' },
];

export const list = (v) => (v ? v.split(',').filter(Boolean) : []);
