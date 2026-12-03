/* Short marks for editing software, like the apps' own two-letter icons */
const MARKS = {
  'After Effects': 'Ae', 'Premiere Pro': 'Pr', 'DaVinci Resolve': 'Dv', 'Final Cut Pro': 'Fc', CapCut: 'Cc',
  'Alight Motion': 'Am', Photoshop: 'Ps', Illustrator: 'Ai', Lightroom: 'Lr', Audition: 'Au', Blender: 'Bl',
  'Cinema 4D': 'C4', 'Media Encoder': 'Me', 'Motion': 'Mo', Fusion: 'Fu', 'Element 3D': 'E3', 'Vegas Pro': 'Vg',
  Filmora: 'Fi', 'Avid Media Composer': 'Av', Unreal: 'Ue', 'Unreal Engine': 'Ue', Houdini: 'Hd', Nuke: 'Nk',
};
export const swMark = (name) => MARKS[name] || String(name || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2);
export const swList = (p) => (Array.isArray(p?.software) ? p.software : []).filter((s) => s && s !== 'Other' && s !== 'All');
