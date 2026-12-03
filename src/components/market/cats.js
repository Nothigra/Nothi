import { NiTransitions, NiLuts, NiSfx, NiEffects, NiOverlays, NiTemplates, NiPacks, NiProjects, NiScripts } from '../icons/NothiIcons';

// The marketplace categories, in the order buyers look for them
export const CATS = [
  { id: 'transitions', name: 'Transitions', icon: NiTransitions },
  { id: 'luts', name: 'LUTs', icon: NiLuts },
  { id: 'sfx', name: 'SFX', icon: NiSfx },
  { id: 'effects', name: 'Effects', icon: NiEffects },
  { id: 'overlays', name: 'Overlays', icon: NiOverlays },
  { id: 'templates', name: 'Templates', icon: NiTemplates },
  { id: 'packs', name: 'Packs', icon: NiPacks },
  { id: 'projects', name: 'Project Files', icon: NiProjects },
  { id: 'scripts', name: 'Scripts', icon: NiScripts },
];

export const catLabel = (t, id) => {
  const c = CATS.find((x) => x.id === id);
  return t(`categories.${id}`, { defaultValue: c?.name || id });
};
