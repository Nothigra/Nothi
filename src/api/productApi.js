import { supabase, withTimeoutSafety, invokeFunction } from '../lib/supabase';
import { MOCK_PRODUCTS } from '../lib/seed';

import { isNativeApp } from '../lib/native';

let publicProductsCache = null;
let publicProductsCacheTime = 0;
const CACHE_TTL = 300000; // 5 minutes

// App: the last catalogue is kept on the phone, so the first screen shows
// products immediately on launch and refreshes quietly in the background.
const CATALOG_KEY = 'nothi-catalog';
if (isNativeApp) {
  try {
    const saved = JSON.parse(localStorage.getItem(CATALOG_KEY) || 'null');
    if (Array.isArray(saved)) publicProductsCache = saved; // time stays 0 → refreshed on first read
  } catch { /* ignore */ }
}
function saveCatalog(list) {
  if (!isNativeApp) return;
  try {
    const json = JSON.stringify(list);
    if (json.length < 600000) localStorage.setItem(CATALOG_KEY, json);
  } catch { /* storage full or unavailable */ }
}

// A refresh that brings back the same products keeps the SAME objects (and
// the same array when nothing moved), so lists do not re-render for nothing.
function shareUnchanged(next, prev) {
  if (!prev) return next;
  const before = new Map(prev.map((p) => [p.id, p]));
  let same = next.length === prev.length;
  const out = next.map((p, i) => {
    const old = before.get(p.id);
    const kept = old && JSON.stringify(old) === JSON.stringify(p) ? old : p;
    if (kept !== prev[i]) same = false;
    return kept;
  });
  return same ? prev : out;
}

export async function getPublicProducts(isMockMode, forceFresh = false) {
  if (isMockMode) {
    return MOCK_PRODUCTS;
  }
  
  if (!forceFresh && publicProductsCache && Date.now() - publicProductsCacheTime < CACHE_TTL) {
    return publicProductsCache;
  }
  
  // Capped: screens that need more page through queryPublicProducts().
  const { data, error } = await withTimeoutSafety(() =>
    supabase
      .from('public_products')
      .select('*')
      .order('popular_score', { ascending: false })
      .limit(120)
  );

  if (error) {
    console.error('Error fetching public products:', error);
    return [];
  }
  
  const list = shareUnchanged(data || [], publicProductsCache);
  if (list !== publicProductsCache) saveCatalog(list);
  publicProductsCache = list;
  publicProductsCacheTime = Date.now();
  return list;
}

/**
 * Server-side catalogue query: filters, sort and paging run in the database,
 * so the page stays fast whatever the size of the catalogue.
 * Returns { items, count } — count only on the first page (offset 0).
 *
 * opts: { category, software[], style[], free: true|false|undefined,
 *         priceMin, priceMax, minRating, search, sellerIds[], excludeId,
 *         sort: 'newest'|'popular'|'priceLow'|'priceHigh', limit, offset }
 */
export async function queryPublicProducts(opts = {}, isMockMode = false) {
  const {
    category, software = [], style = [], free, priceMin, priceMax, minRating,
    search, sellerIds, excludeId, sort = 'newest', limit = 24, offset = 0,
  } = opts;

  if (isMockMode) {
    let list = [...MOCK_PRODUCTS];
    const price = (p) => p.sale_price ?? p.salePrice ?? p.price ?? 0;
    if (category && category !== 'all') list = list.filter((p) => p.category === category);
    if (software.length) list = list.filter((p) => (p.software || []).includes('All') || (p.software || []).some((s) => software.includes(s)));
    if (style.length) list = list.filter((p) => (p.style || []).includes('All') || (p.style || []).some((s) => style.includes(s)));
    if (free === true) list = list.filter((p) => price(p) === 0);
    if (free === false) list = list.filter((p) => price(p) > 0);
    if (priceMin != null) list = list.filter((p) => price(p) >= priceMin);
    if (priceMax != null) list = list.filter((p) => price(p) <= priceMax);
    if (minRating) list = list.filter((p) => (p.rating || 0) >= minRating);
    if (excludeId) list = list.filter((p) => p.id !== excludeId);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((p) => JSON.stringify([p.title, p.description, p.software]).toLowerCase().includes(q));
    }
    if (sort === 'priceLow') list.sort((a, b) => price(a) - price(b));
    if (sort === 'priceHigh') list.sort((a, b) => price(b) - price(a));
    if (sort === 'popular') list.sort((a, b) => (b.sales_count || 0) - (a.sales_count || 0));
    return { items: list.slice(offset, offset + limit), count: list.length };
  }

  let q = supabase
    .from('public_products')
    .select('*', offset === 0 ? { count: 'exact' } : undefined);

  if (category && category !== 'all') q = q.eq('category', category);
  // a product marked 'All' works with every software
  if (software.length) q = q.overlaps('software', [...new Set([...software, 'All'])]);
  // a product marked 'All' fits every editing style
  if (style.length) q = q.overlaps('style', [...new Set([...style, 'All'])]);
  if (free === true) q = q.eq('effective_price', 0);
  if (free === false) q = q.gt('effective_price', 0);
  if (priceMin != null) q = q.gte('effective_price', priceMin);
  if (priceMax != null) q = q.lte('effective_price', priceMax);
  if (minRating) q = q.gte('rating', minRating);
  if (sellerIds?.length) q = q.in('seller_id', sellerIds);
  if (excludeId) q = q.neq('id', excludeId);
  const term = (search || '').trim().replace(/[%,()*\\]/g, ' ').slice(0, 80);
  if (term) q = q.or(`title.ilike.%${term}%,description.ilike.%${term}%,creator_username.ilike.%${term}%`);

  if (sort === 'popular') q = q.order('popular_score', { ascending: false }).order('created_at', { ascending: false });
  else if (sort === 'priceLow') q = q.order('effective_price', { ascending: true }).order('created_at', { ascending: false });
  else if (sort === 'priceHigh') q = q.order('effective_price', { ascending: false }).order('created_at', { ascending: false });
  else q = q.order('created_at', { ascending: false });

  const { data, error, count } = await withTimeoutSafety(() => q.range(offset, offset + limit - 1));
  if (error) {
    console.error('Error querying products:', error);
    return { items: [], count: 0, error };
  }
  return { items: data || [], count: count ?? null };
}

/** Last loaded catalogue, even if stale — lets screens paint instantly and refresh in the background. */
export function peekPublicProducts(isMockMode) {
  if (isMockMode) return MOCK_PRODUCTS;
  return publicProductsCache;
}

// Marks the catalogue as stale. The last copy stays visible while the fresh
// one loads (no blank screen, no skeleton flash on pull-to-refresh).
export function invalidateProductCache() {
  publicProductsCacheTime = 0;
}

export async function getProductById(id, isMockMode) {
  if (isMockMode) {
    return MOCK_PRODUCTS.find(p => p.id === id);
  }
  
  const { data, error } = await withTimeoutSafety(() =>
    supabase
      .from('public_products')
      .select('*')
      .eq('id', id)
      .single()
  );

  if (error) {
    console.error('Error fetching product:', error);
    return null;
  }
  return data;
}

export async function createProduct(productData) {
  try {
    // No withTimeoutSafety here: it retries, and a retried insert creates a duplicate product.
    const { data, error } = await supabase
      .from('products')
      .insert([productData])
      .select()
      .single();
      
    if (error) {
      console.error('Error creating product:', error);
      // Raised by the DB trigger when a Free seller already has 30 products.
      if (error.message?.includes('PRODUCT_LIMIT_REACHED')) return { limitReached: true };
      return null;
    }
    
    invalidateProductCache();
    return data;
  } catch (err) {
    console.error('Error creating product:', err);
    return null;
  }
}

export async function updateProduct(id, updates) {
  if (!id) throw new Error('Product ID is required for updates');
  
  try {
    const { data, error } = await withTimeoutSafety(() =>
      supabase
        .from('products')
        .update(updates)
        .eq('id', id)
        .select()
        .single()
    );

    if (error) {
      console.error('Error updating product:', error);
      return null;
    }
    
    invalidateProductCache();
    return data;
  } catch (err) {
    console.error('Error updating product:', err);
    return null;
  }
}

/**
 * Requests a presigned PUT URL from the generate-product-file-upload-url Edge Function.
 * Returns { uploadUrl, filePath } on success, or throws on error.
 * Automatically deletes the previous file from R2 if one already exists (server-side cleanup).
 */
export async function requestProductFileUploadUrl({ productId, filename, contentType, fileSize }) {
  try {
    return await invokeFunction('generate-product-file-upload-url', { productId, filename, contentType, fileSize });
  } catch (error) {
    const err = new Error(error.message || 'Failed to get upload URL');
    Object.assign(err, error);
    throw err;
  }
}

/**
 * After a new product file is saved, remove the older uploads of that product
 * from storage (best effort, never blocks the seller).
 */
export function cleanupOldProductFiles(productId) {
  if (!productId) return;
  invokeFunction('generate-product-file-upload-url', { action: 'finalize', productId }).catch(() => {});
}

/**
 * Requests a short-lived (10-minute) presigned GET URL for a purchased product's file.
 * Returns { downloadUrl } on success, or throws with { error, message } on 403/404.
 */
export async function requestDownloadUrl(productId) {
  try {
    return await invokeFunction('generate-download-url', { productId });
  } catch (error) {
    const err = new Error(error.message || 'Download failed');
    Object.assign(err, error);
    throw err;
  }
}

export async function getProductsByCreator(creatorId, isMockMode) {
  if (isMockMode) {
    return MOCK_PRODUCTS.filter(p => p.creator_id === creatorId);
  }
  
  const { data, error } = await withTimeoutSafety(() =>
    supabase
      .from('public_products')
      .select('*')
      .eq('seller_id', creatorId)
  );

  if (error) {
    console.error('Error fetching creator products:', error);
    return [];
  }
  return data;
}

/**
 * The seller's OWN products for the dashboard: all statuses (drafts too) and
 * seller-only fields (boosted_until, sales_count, revenue) that the public
 * view deliberately hides. RLS only lets a seller read their own rows here.
 */
export async function getMyProducts(sellerId) {
  if (!sellerId) return [];
  const { data, error } = await withTimeoutSafety(() =>
    supabase
      .from('products')
      .select('*')
      .eq('seller_id', sellerId)
      .neq('status', 'archived')
      .order('created_at', { ascending: false })
  );
  if (error) {
    console.error('Error fetching my products:', error);
    return [];
  }
  return data || [];
}

export async function createPurchase(purchaseData, isMockMode) {
  if (isMockMode) {
    return { success: true, data: purchaseData };
  }

  try {
    const { data, error } = await withTimeoutSafety(() =>
      supabase
        .from('purchases')
        .insert([purchaseData])
        .select()
        .single()
    );

    if (error) {
      if (error.code === '23505') {
        // Unique violation - already purchased, treat as success
        return { success: true, data: { already_purchased: true } };
      }
      console.error('Error creating purchase:', error);
      return { success: false, error };
    }
    
    return { success: true, data };
  } catch (error) {
    console.error('Error creating purchase (timeout/exception):', error);
    return { success: false, error };
  }
}

export async function getUserPurchases(userId, isMockMode) {
  if (isMockMode) {
    return []; 
  }

  // 1. Fetch ONLY the raw purchase records (RLS allows buyers to read their own purchases)
  const { data: purchases, error: purchasesError } = await withTimeoutSafety(() =>
    supabase
      .from('purchases')
      .select('*')
      .eq('buyer_id', userId)
      .order('purchased_at', { ascending: false })
  );

  if (purchasesError) {
    console.error('Error fetching purchases:', purchasesError);
    return null; // unknown (offline/error) — callers keep what they already show
  }

  if (!purchases || purchases.length === 0) {
    return [];
  }

  const productIds = [...new Set(purchases.map(p => p.product_id).filter(Boolean))];
  const sellerIds = [...new Set(purchases.map(p => p.seller_id).filter(Boolean))];

  // 2. Fetch the safe product data and seller profile data concurrently.
  // Supabase/PostgREST returns HTTP 400 for `.in('id', [])` with an empty
  // array (e.g. a free product with no seller_id set), so skip the query
  // entirely when there's nothing to look up.
  const [
    { data: safeProducts, error: productsError },
    { data: safeSellers, error: sellersError }
  ] = await Promise.all([
    productIds.length > 0
      ? withTimeoutSafety(() =>
          // Bought products stay in the library even if the seller archived them
          supabase.rpc('get_library_products', { p_ids: productIds })
        )
      : Promise.resolve({ data: [], error: null }),
    sellerIds.length > 0
      ? withTimeoutSafety(() =>
          supabase
            .from('public_profiles')
            .select('id, username, avatar_url')
            .in('id', sellerIds)
        )
      : Promise.resolve({ data: [], error: null })
  ]);

  if (productsError) console.error('Error fetching products for purchases:', productsError);
  if (sellersError) console.error('Error fetching sellers for purchases:', sellersError);

  // 3. Stitch everything together securely
  return purchases.map(purchase => ({
    ...purchase,
    product: safeProducts?.find(prod => prod.id === purchase.product_id) || null,
    seller: safeSellers?.find(sel => sel.id === purchase.seller_id) || null
  }));
}

export async function checkHasPurchased(buyerId, productId, isMockMode) {
  if (isMockMode) {
    return false;
  }
  
  if (!buyerId || !productId) return false;

  try {
    const { data, error } = await withTimeoutSafety(() =>
      supabase
        .from('purchases')
        .select('id')
        .eq('buyer_id', buyerId)
        .eq('product_id', productId)
        .eq('status', 'completed')
        .maybeSingle()
    );

    if (error) {
      console.error('Error checking purchase status:', error);
      return false;
    }
    
    return !!data;
  } catch (error) {
    console.error('Exception checking purchase status:', error);
    return false;
  }
}

// ─── Reviews ────────────────────────────────────────────────────────────────

/**
 * Fetch all reviews for a product, joining reviewer username + avatar.
 */
export async function getReviews(productId) {
  if (!productId) return [];
  const { data, error } = await withTimeoutSafety(() =>
    supabase
      .from('reviews')
      .select('id, rating, comment, created_at, updated_at, buyer_id, buyer:public_profiles!buyer_id(username, avatar_url)')
      .eq('product_id', productId)
      .order('created_at', { ascending: false })
  );

  if (error) {
    console.error('Error fetching reviews:', error);
    return [];
  }
  return data || [];
}

/**
 * Get the current user's own review for a product (null if none).
 */
export async function getUserReviewForProduct(productId, buyerId) {
  if (!productId || !buyerId) return null;
  const { data, error } = await withTimeoutSafety(() =>
    supabase
      .from('reviews')
      .select('id, rating, comment, created_at, updated_at')
      .eq('product_id', productId)
      .eq('buyer_id', buyerId)
      .maybeSingle()
  );

  if (error) {
    console.error('Error fetching own review:', error);
    return null;
  }
  return data;
}

/**
 * Submit or update a review (upsert on unique(product_id, buyer_id)).
 * Wrapped with withTimeoutSafety per project guardrails.
 */
export async function submitReview({ productId, buyerId, rating, comment }) {
  try {
    const { data, error } = await withTimeoutSafety(() =>
      supabase
        .from('reviews')
        .upsert(
          {
            product_id: productId,
            buyer_id: buyerId,
            rating,
            comment: comment || null,
            updated_at: new Date().toISOString()
          },
          { onConflict: 'product_id,buyer_id' }
        )
        .select('id, rating, comment, created_at, updated_at')
        .single()
    );

    if (error) {
      console.error('Error submitting review:', error);
      return { success: false, error };
    }
    return { success: true, data };
  } catch (err) {
    console.error('Review submit exception:', err);
    return { success: false, error: err };
  }
}

/**
 * Gets exact sales count for a given seller by querying purchases.
 */
export async function getSellerSalesCount(sellerId) {
  const { count, error } = await withTimeoutSafety(() =>
    supabase
      .from('purchases')
      .select('*', { count: 'exact', head: true })
      .eq('seller_id', sellerId)
      .eq('status', 'completed')
  );

  if (error) {
    console.error("Error fetching seller sales count:", error);
    return 0;
  }
  return count || 0;
}

/**
 * Real numbers for the home page's proof line: how many creators sell,
 * how many products are live, and the average rating buyers gave.
 */
export async function getMarketStats(isMockMode) {
  const sum = (rows) => {
    const creators = new Set(rows.map((r) => r.creator_id || r.seller_id).filter(Boolean));
    let votes = 0; let total = 0;
    const byCat = {};
    rows.forEach((r) => {
      if (r.category) byCat[r.category] = (byCat[r.category] || 0) + 1;
      const n = Number(r.reviews_count ?? r.reviews ?? 0);
      const v = Number(r.rating ?? 0);
      if (n > 0 && v > 0) { votes += n; total += v * n; }
    });
    return { creators: creators.size, products: rows.length, rating: votes ? total / votes : 0, votes, byCat };
  };
  if (isMockMode) {
    const { MOCK_PRODUCTS } = await import('../lib/seed');
    return sum(MOCK_PRODUCTS || []);
  }
  try {
    const { data } = await supabase.from('public_products').select('*').limit(2000);
    return sum(data || []);
  } catch {
    return { creators: 0, products: 0, rating: 0, votes: 0, byCat: {} };
  }
}
