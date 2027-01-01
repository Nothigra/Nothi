// Example data for demo mode (no database needed): the website's demo packs, plus creators, purchases, messages.
import { MOCK_PRODUCTS } from '../../../src/lib/seed';

const files = import.meta.glob('./img/*.webp', { eager: true, query: '?url', import: 'default' });
const site = import.meta.glob('../../../public/demo/*', { eager: true, query: '?url', import: 'default' });
const F = (path) => (path?.startsWith('/demo/') ? site[`../../../public${path}`] : path);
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

const SELLER = { '50baef0e-53bc-4829-9ea8-2b959c2cce25': 'c4', '8d5978d0-ba59-48dd-a90e-adf4b6b00a65': 'c1', 'mock-user-3': 'c2', 'mock-user-4': 'c4', 'mock-user-5': 'c5', 'mock-user-6': 'c3' };
export const products = MOCK_PRODUCTS.map((p, i) => {
  const s = c(SELLER[p.creator_id] || 'c2');
  const cover = F(p.images?.[0]);
  const media = [{ type: 'image', url: cover, thumbUrl: cover, order: 0 }];
  if (p.video_url) media.push({ type: 'video', url: F(p.video_url), posterUrl: cover, order: 1 });
  for (const m of p.media || []) if (/mp3|audio/.test(`${m.type}${m.url}`)) media.push({ type: 'audio', url: F(m.url), order: 2 });
  return {
    ...p, title: p.title, media, images: [], video_url: null, sale_price: p.sale_price ?? null, sale_ends_at: null,
    price: p.id === 'p11' ? 0 : p.price, // one free pack, to try "Get"
    compare_media: p.compare_media ? { before: F(p.compare_media.before), after: F(p.compare_media.after) } : null,
    seller_id: s.id, creator_username: s.username, creator_avatar: s.avatar_url, creator_is_pro: s.is_pro, creator_level: s.level,
    created_at: day(2 + i * 4), popular_score: p.sales_count, is_boosted: p.id === 'p2',
  };
});

export const myProfile = {
  id: ME, email: 'demo@nothi.app', username: 'noah', avatar_url: null, bio: '', level: 5, xp: 300, plan: 'free',
  wishlist_collections: [{ id: 'default', name: 'Saved Items', isPublic: false, items: [] }],
};

export const purchases = [
  { id: 'b1', buyer_id: ME, seller_id: 'c2', product_id: 'p3', price_paid: 79.99, status: 'completed', purchased_at: day(2) },
  { id: 'b3', buyer_id: ME, seller_id: 'c2', product_id: 'p9', price_paid: 49.99, status: 'completed', purchased_at: day(15) },
];

export const follows = [];

export const reviews = [
  { id: 'r1', product_id: 'p2', rating: 5, comment: 'Les transitions sont ultra propres, j\'ai refait tout mon edit avec. Le tuto est clair.', created_at: day(3), buyer_id: 'c5' },
  { id: 'r2', product_id: 'p2', rating: 5, comment: 'Meilleur pack que j\'ai acheté cette année, ça vaut largement le prix.', created_at: day(8), buyer_id: 'c3' },
  { id: 'r3', product_id: 'p2', rating: 4, comment: 'Très bien, juste un peu lourd à charger sur mon vieux PC.', created_at: day(15), buyer_id: 'c4' },
];

const mins = (m) => new Date(Date.now() - m * 60000).toISOString();
export const messages = [
  { id: 'm1', sender_id: ME, receiver_id: 'c1', product_id: 'p2', content: 'Salut ! Est-ce que le pack marche avec After Effects 2023 ?', created_at: mins(60 * 26), read_at: day(0) },
  { id: 'm2', sender_id: 'c1', receiver_id: ME, product_id: 'p2', content: 'Hello 👋 oui, ça marche de la 2020 à la 2025 sans plugin.', created_at: mins(60 * 25), read_at: day(0) },
  { id: 'm3', sender_id: ME, receiver_id: 'c1', product_id: 'p2', content: 'Top, et pour la 4K ?', created_at: mins(50), read_at: day(0) },
  { id: 'm4', sender_id: 'c1', receiver_id: ME, product_id: 'p2', content: 'Tout est en 4K 🙂 tu peux même baisser en 1080 si ton PC rame.', created_at: mins(42), read_at: day(0) },
  { id: 'm5', sender_id: 'c1', receiver_id: ME, product_id: 'p2', content: 'Dis-moi si tu as besoin d\'aide pour l\'installer !', created_at: mins(41), read_at: null },
  { id: 'm6', sender_id: 'c3', receiver_id: ME, product_id: 'p6', content: 'Merci pour le téléchargement ! Une note serait top 🙏', created_at: mins(60 * 30), read_at: null },
  { id: 'm7', sender_id: ME, receiver_id: 'c4', product_id: 'p4', content: 'Les LUTs passent bien sur CapCut ?', created_at: mins(60 * 72), read_at: day(0) },
  { id: 'm8', sender_id: 'c4', receiver_id: ME, product_id: 'p4', content: 'Oui, importe le .cube dans Ajuster → LUT.', created_at: mins(60 * 70), read_at: day(0) },
];
