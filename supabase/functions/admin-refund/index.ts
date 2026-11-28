// supabase/functions/admin-refund/index.ts
//
// PURPOSE: Nothi (an admin) decides a refund request: broken file, not as
//          described, or a service order in dispute.
//
// Body: { requestId, approve: boolean, note?: string }          (pack refund request)
//    or { orderId, action: 'refund' | 'release', note?: string } (service order in dispute)
// Security: the caller must be in app_admins.

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import Stripe from 'https://esm.sh/stripe@14?target=deno';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status });

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json({ error: 'unauthorized' }, 401);
    const userClient = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: 'unauthorized' }, 401);

    const db = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
    const { data: adminRow } = await db.from('app_admins').select('user_id').eq('user_id', user.id).maybeSingle();
    if (!adminRow) return json({ error: 'forbidden' }, 403);

    const body = await req.json().catch(() => ({}));
    const note = typeof body.note === 'string' ? body.note.slice(0, 1000) : null;
    const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', { apiVersion: '2024-06-20', httpClient: Stripe.createFetchHttpClient() });
    const now = new Date().toISOString();

    if (typeof body.requestId === 'string') {
      const { data: rr } = await db.from('refund_requests').select('id, status, purchase_id').eq('id', body.requestId).maybeSingle();
      if (!rr || rr.status !== 'pending') return json({ error: 'not_pending' }, 409);
      if (!body.approve) {
        await db.from('refund_requests').update({ status: 'declined', admin_note: note, decided_at: now, decided_by: user.id }).eq('id', rr.id);
        return json({ declined: true });
      }
      const { data: p } = await db.from('purchases').select('id, status, price_paid, stripe_payment_intent_id').eq('id', rr.purchase_id).single();
      if (p.status !== 'completed' || !p.stripe_payment_intent_id) return json({ error: 'not_refundable' }, 409);
      await db.from('refund_requests').update({ status: 'approved', admin_note: note, decided_at: now, decided_by: user.id }).eq('id', rr.id);
      await stripe.refunds.create({
        payment_intent: p.stripe_payment_intent_id,
        amount: Math.round(Number(p.price_paid) * 100),
        metadata: { purchase_id: p.id, refund_request_id: rr.id },
      }, { idempotencyKey: `admin-refund-${rr.id}` });
      return json({ refunded: true });
    }

    if (typeof body.orderId === 'string') {
      const { data: o } = await db.from('service_orders').select('id, status, price_cents, stripe_payment_intent_id').eq('id', body.orderId).maybeSingle();
      if (!o || o.status !== 'disputed') return json({ error: 'not_disputed' }, 409);
      if (body.action === 'refund') {
        await stripe.refunds.create({ payment_intent: o.stripe_payment_intent_id, metadata: { service_order_id: o.id } },
          { idempotencyKey: `service-refund-${o.id}` });
        // the webhook sets the order to 'refunded'
        return json({ refunded: true });
      }
      if (body.action === 'release') {
        await db.from('service_orders').update({ status: 'completed', completed_at: now, updated_at: now }).eq('id', o.id);
        await db.rpc('service_order_event', { p_order: o.id, p_actor: null, p_kind: 'resolved', p_body: note ?? 'released' });
        return json({ released: true });
      }
    }
    return json({ error: 'bad_request' }, 400);
  } catch (e) {
    console.error('admin-refund', e);
    return json({ error: (e as Error).message }, 400);
  }
});
