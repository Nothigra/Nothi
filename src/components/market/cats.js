import { Package, Sparkles, FolderArchive, Contrast, AudioLines, ArrowRightLeft, LayoutTemplate, TerminalSquare, Layers } from 'lucide-react';

// The marketplace categories, in the order buyers look for them
export const CATS = [
  { id: 'transitions', name: 'Transitions', icon: ArrowRightLeft },
  { id: 'luts', name: 'LUTs', icon: Contrast },
  { id: 'sfx', name: 'SFX', icon: AudioLines },
  { id: 'effects', name: 'Effects', icon: Sparkles },
  { id: 'overlays', name: 'Overlays', icon: Layers },
  { id: 'templates', name: 'Templates', icon: LayoutTemplate },
  { id: 'packs', name: 'Packs', icon: Package },
  { id: 'projects', name: 'Project Files', icon: FolderArchive },
  { id: 'scripts', name: 'Scripts', icon: TerminalSquare },
];

export const catLabel = (t, id) => {
  const c = CATS.find((x) => x.id === id);
  return t(`categories.${id}`, { defaultValue: c?.name || id });
};
