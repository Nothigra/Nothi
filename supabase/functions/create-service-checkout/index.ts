// supabase/functions/create-service-checkout/index.ts
//
// PURPOSE: The buyer orders a service (an editor's offer, Fiverr style).
//          Creates the order ('awaiting_payment') and a Stripe Checkout session.
//          Nothi keeps the money until the buyer validates the delivery (or 3 days
//          after delivery); then settle-pending-payouts pays the seller (minus 5 %).
//
// Body: { packageId: string, brief: string }
// Security: buyer from the JWT; price, seller and delivery time read server-side.

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import Stripe from 'https://esm.sh/stripe@14?target=deno';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status });
const ALLOWED_ORIGINS = ['https://nothiapp.noahthirion67.workers.dev', 'https://redesign-nothiapp.noahthirion67.workers.dev', 'http://localhost:5173'];
function getAppUrl(req: Request): string {
  const origin = req.headers.get('origin') ?? '';
  if (ALLOWED_ORIGINS.includes(origin) || /^https:\/\/[a-z0-9-]+-nothiapp\.noahthirion67\.workers\.dev$/.test(origin)) return origin;
  return Deno.env.get('APP_URL') ?? ALLOWED_ORIGINS[0];
}

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json({ error: 'unauthorized' }, 401);
    const userClient = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: 'unauthorized' }, 401);

    const { packageId, brief } = await req.json().catch(() => ({}));
    if (typeof packageId !== 'string') return json({ error: 'bad_request' }, 400);
    const text = typeof brief === 'string' ? brief.trim().slice(0, 4000) : '';
    if (text.length < 10) return json({ error: 'brief_too_short' }, 400);

    const db = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
    const { data: pkg } = await db.from('service_packages')
      .select('id, name, price, delivery_days, revisions, service_id, services!inner(id, title, seller_id, status)')
      .eq('id', packageId).maybeSingle();
    const svc = (pkg as any)?.services;
    if (!pkg || !svc || svc.status !== 'published') return json({ error: 'unavailable' }, 404);
    if (svc.seller_id === user.id) return json({ error: 'own_service' }, 400);

    // No more than 3 unpaid orders open at once (stops spam)
    const { count } = await db.from('service_orders').select('id', { count: 'exact', head: true })
      .eq('buyer_id', user.id).eq('status', 'awaiting_payment').gt('created_at', new Date(Date.now() - 86400000).toISOString());
    if ((count ?? 0) >= 3) return json({ error: 'too_many_pending' }, 429);

    const priceCents = Math.round(Number(pkg.price) * 100);
    const { data: order, error } = await db.from('service_orders').insert({
      service_id: svc.id, package_id: pkg.id, buyer_id: user.id, seller_id: svc.seller_id,
      title: String(svc.title).slice(0, 120), package_name: pkg.name, price_cents: priceCents,
      brief: text, revisions_allowed: pkg.revisions, delivery_days: pkg.delivery_days,
    }).select('id').single();
    if (error || !order) throw new Error('could_not_create_order');
    await db.from('service_order_events').insert({ order_id: order.id, actor_id: user.id, kind: 'created', body: text });

    const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', { apiVersion: '2024-06-20', httpClient: Stripe.createFetchHttpClient() });
    const appUrl = getAppUrl(req);
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{ price_data: { currency: 'eur', unit_amount: priceCents,
        product_data: { name: `${String(svc.title).slice(0, 200)} — ${pkg.name}` } }, quantity: 1 }],
      client_reference_id: user.id,
      billing_address_collection: 'auto',
      metadata: { type: 'service', order_id: order.id, buyer_id: user.id },
      success_url: `${appUrl}/dashboard/orders/${order.id}?paid=1`,
      cancel_url: `${appUrl}/services/${svc.id}`,
      expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
    });
    await db.from('service_orders').update({ stripe_session_id: session.id }).eq('id', order.id);
    return json({ url: session.url, orderId: order.id });
  } catch (e) {
    console.error('create-service-checkout', e);
    return json({ error: (e as Error).message }, 400);
  }
});
