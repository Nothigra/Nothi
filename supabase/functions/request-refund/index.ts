// supabase/functions/request-refund/index.ts
//
// PURPOSE: A buyer asks for their money back.
//
//   reason = 'withdrawal'  → the buyer kept their withdrawal right at checkout
//                            (did not tick "download now") and is still inside
//                            the period (14 days in Europe, 7 elsewhere) and has
//                            not downloaded: refunded right away, automatically.
//   anything else          → 'broken' / 'not_as_described' / 'other': a request
//                            for Nothi to look at (admin-refund decides).
//
// Body: { purchaseId: string, reason: 'withdrawal'|'broken'|'not_as_described'|'other', details?: string }
// Security: buyer id from the JWT; the amount is the price stored on the purchase.

import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import Stripe from 'https://esm.sh/stripe@14?target=deno';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status });
const REASONS = ['withdrawal', 'broken', 'not_as_described', 'other'];

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json({ error: 'unauthorized' }, 401);
    const userClient = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: 'unauthorized' }, 401);

    const { purchaseId, reason, details } = await req.json().catch(() => ({}));
    if (typeof purchaseId !== 'string' || !REASONS.includes(reason)) return json({ error: 'bad_request' }, 400);
    const text = typeof details === 'string' ? details.slice(0, 2000) : null;

    const db = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '');
    const { data: p } = await db.from('purchases')
      .select('id, buyer_id, status, is_free, price_paid, stripe_payment_intent_id, withdrawal_waived, withdrawal_deadline, first_download_at, bundle_purchase_id')
      .eq('id', purchaseId).maybeSingle();
    if (!p || p.buyer_id !== user.id) return json({ error: 'not_found' }, 404);
    if (p.status !== 'completed') return json({ error: 'not_active' }, 409);
    if (p.is_free || !p.stripe_payment_intent_id || p.bundle_purchase_id) return json({ error: 'nothing_to_refund' }, 409);

    const { data: open } = await db.from('refund_requests').select('id').eq('purchase_id', p.id)
      .in('status', ['pending', 'approved']).limit(1);
    if (open?.length) return json({ error: 'already_requested' }, 409);

    if (reason === 'withdrawal') {
      const inTime = p.withdrawal_deadline && new Date(p.withdrawal_deadline).getTime() > Date.now();
      if (p.withdrawal_waived !== false || !inTime || p.first_download_at) {
        return json({ error: 'withdrawal_not_available' }, 409);
      }
      const { data: rr } = await db.from('refund_requests').insert({
        purchase_id: p.id, buyer_id: user.id, reason, details: text, status: 'approved', decided_at: new Date().toISOString(),
      }).select('id').single();
      const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', { apiVersion: '2024-06-20', httpClient: Stripe.createFetchHttpClient() });
      await stripe.refunds.create({
        payment_intent: p.stripe_payment_intent_id,
        amount: Math.round(Number(p.price_paid) * 100),
        reason: 'requested_by_customer',
        metadata: { purchase_id: p.id, refund_request_id: rr?.id ?? '', kind: 'withdrawal' },
      }, { idempotencyKey: `withdrawal-${p.id}` });
      // stripe-webhook (charge.refunded) marks the purchase refunded and takes the seller's share back.
      return json({ refunded: true });
    }

    await db.from('refund_requests').insert({ purchase_id: p.id, buyer_id: user.id, reason, details: text });
    return json({ requested: true });
  } catch (e) {
    console.error('request-refund', e);
    return json({ error: (e as Error).message }, 400);
  }
});
