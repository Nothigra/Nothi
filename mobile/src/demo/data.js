// Example data for demo mode (no database needed): packs, creators, purchases, messages.
const files = import.meta.glob('./img/*.webp', { eager: true, query: '?url', import: 'default' });
const IMG = (n) => files[`./img/p${n}.webp`];
const AV = (n) => files[`./img/a${n}.webp`];
const day = (d) => new Date(Date.now() - d * 864e5).toISOString();

export const ME = 'demo-me';

export const creators = [
  { id: 'c1', username: 'lunaedits', avatar_url: AV(0), is_pro: true, level: 14, tier: 'pro', bio: 'Monteuse motion design. Packs AE & CapCut testés sur 200+ edits.', software: ['After Effects', 'CapCut', 'Premiere Pro'] },
  { id: 'c2', username: 'kaizfx', avatar_url: AV(1), is_pro: true, level: 11, bio: 'Transitions et effets pour edits de sport.', software: ['After Effects'] },
  { id: 'c3', username: 'sonoralab', avatar_url: AV(2), is_pro: false, level: 8, bio: 'Sons et whooshs.', software: ['Premiere Pro'] },
  { id: 'c4', username: 'grainhouse', avatar_url: AV(3), is_pro: false, level: 7, software: ['DaVinci Resolve'] },
  { id: 'c5', username: 'pixelmoth', avatar_url: AV(4), is_pro: true, level: 9, software: ['Alight Motion'] },
];
const c = (id) => creators.find((x) => x.id === id);

function P(i, title, category, price, seller, x = {}) {
  return {
    id: `p${i}`, title, category, price, sale_price: x.sale ?? null, sale_ends_at: null, status: 'published',
    software: x.software || ['After Effects'],
    media: [0, 3, 6].map((k, order) => ({ type: 'image', url: IMG((i + k) % 10), thumbUrl: IMG((i + k) % 10), order })),
    images: [], video_url: null,
    rating: x.rating ?? 4.7, reviews_count: x.rc ?? 23, sales_count: x.sales ?? 120, seller_id: seller,
    creator_username: c(seller).username, creator_avatar: c(seller).avatar_url, creator_is_pro: c(seller).is_pro, creator_level: c(seller).level,
    created_at: day(x.age ?? 20), popular_score: x.pop ?? 50, is_boosted: !!x.boost, file_size: x.size || '1.2 GB', format: x.format || 'AEP',
    description: x.desc || 'Plus de 60 transitions fluides pour tes edits. Glisse-dépose, change la couleur, c\'est prêt.\n\nCompatible 4K, sans plugin. Tuto vidéo inclus pour bien démarrer.',
  };
}

export const products = [
  P(1, 'Glitch Shake Transitions', 'transitions', 18, 'c1', { boost: true, pop: 98, sales: 842, rating: 4.9, rc: 136, age: 3, sale: 12 }),
  P(5, 'Velvet Film LUTs', 'luts', 9, 'c4', { pop: 80, sales: 410, rating: 4.8, format: 'CUBE', size: '24 MB', software: ['DaVinci Resolve', 'Premiere Pro', 'Final Cut Pro'] }),
  P(2, 'Whoosh & Impact SFX', 'sfx', 0, 'c3', { pop: 85, sales: 1290, rating: 4.6, rc: 88, format: 'WAV', size: '310 MB', software: ['Premiere Pro', 'CapCut', 'DaVinci Resolve'] }),
  P(3, 'Neon Light Overlays', 'overlays', 14, 'c2', { pop: 70, sales: 260, age: 5, format: 'MOV', software: ['After Effects', 'CapCut'] }),
  P(4, 'CapCut Velocity Pack', 'packs', 7, 'c5', { pop: 76, sales: 530, age: 9, software: ['CapCut', 'Alight Motion'] }),
  P(6, 'Chrome Text Presets', 'effects', 11, 'c1', { pop: 60, sales: 190, age: 2, rating: 4.5 }),
  P(7, 'Sport Edit Starter Project', 'projects', 24, 'c2', { pop: 55, sales: 95, age: 30 }),
  P(8, 'Smooth Zoom Script', 'scripts', 0, 'c1', { pop: 66, sales: 700, age: 40, format: 'JSX', size: '80 KB' }),
  P(9, 'Paper Grain Textures', 'overlays', 5, 'c4', { pop: 40, sales: 150, age: 12, format: 'PNG' }),
  P(0, 'Retro VHS Effects', 'effects', 13, 'c5', { pop: 45, sales: 170, age: 18, software: ['Alight Motion', 'After Effects'] }),
];

export const myProfile = {
  id: ME, email: 'demo@nothi.app', username: 'noah', avatar_url: null, bio: '', level: 5, xp: 300, plan: 'free',
  wishlist_collections: [{ id: 'default', name: 'Saved Items', isPublic: false, items: [] }],
};

export const purchases = [
  { id: 'b1', buyer_id: ME, seller_id: 'c1', product_id: 'p1', price_paid: 12, status: 'completed', purchased_at: day(2) },
  { id: 'b2', buyer_id: ME, seller_id: 'c3', product_id: 'p2', price_paid: 0, status: 'completed', purchased_at: day(6) },
  { id: 'b3', buyer_id: ME, seller_id: 'c4', product_id: 'p5', price_paid: 9, status: 'completed', purchased_at: day(15) },
];

export const follows = [];

export const reviews = [
  { id: 'r1', product_id: 'p1', rating: 5, comment: 'Les transitions sont ultra propres, j\'ai refait tout mon edit avec. Le tuto est clair.', created_at: day(3), buyer_id: 'c5' },
  { id: 'r2', product_id: 'p1', rating: 5, comment: 'Meilleur pack que j\'ai acheté cette année, ça vaut largement le prix.', created_at: day(8), buyer_id: 'c3' },
  { id: 'r3', product_id: 'p1', rating: 4, comment: 'Très bien, juste un peu lourd à charger sur mon vieux PC.', created_at: day(15), buyer_id: 'c4' },
];

const mins = (m) => new Date(Date.now() - m * 60000).toISOString();
export const messages = [
  { id: 'm1', sender_id: ME, receiver_id: 'c1', product_id: 'p1', content: 'Salut ! Est-ce que le pack marche avec After Effects 2023 ?', created_at: mins(60 * 26), read_at: day(0) },
  { id: 'm2', sender_id: 'c1', receiver_id: ME, product_id: 'p1', content: 'Hello 👋 oui, ça marche de la 2020 à la 2025 sans plugin.', created_at: mins(60 * 25), read_at: day(0) },
  { id: 'm3', sender_id: ME, receiver_id: 'c1', product_id: 'p1', content: 'Top, et pour la 4K ?', created_at: mins(50), read_at: day(0) },
  { id: 'm4', sender_id: 'c1', receiver_id: ME, product_id: 'p1', content: 'Tout est en 4K 🙂 tu peux même baisser en 1080 si ton PC rame.', created_at: mins(42), read_at: day(0) },
  { id: 'm5', sender_id: 'c1', receiver_id: ME, product_id: 'p1', content: 'Dis-moi si tu as besoin d\'aide pour l\'installer !', created_at: mins(41), read_at: null },
  { id: 'm6', sender_id: 'c3', receiver_id: ME, product_id: 'p2', content: 'Merci pour le téléchargement ! Une note serait top 🙏', created_at: mins(60 * 30), read_at: null },
  { id: 'm7', sender_id: ME, receiver_id: 'c4', product_id: 'p5', content: 'Les LUTs passent bien sur CapCut ?', created_at: mins(60 * 72), read_at: day(0) },
  { id: 'm8', sender_id: 'c4', receiver_id: ME, product_id: 'p5', content: 'Oui, importe le .cube dans Ajuster → LUT.', created_at: mins(60 * 70), read_at: day(0) },
];
