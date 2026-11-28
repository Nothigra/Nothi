// supabase/functions/send-email/index.ts
//
// PURPOSE: Sends the few emails Nothi sends, through Resend:
//   receipt           one per payment (can be turned off in settings)
//   guardian_consent  to the parent of a 13–17 year old who opens a shop (always sent: it's the consent)
//   weekly_summary    Monday morning, only to sellers who sold something that week (can be turned off)
//
// Called by the database (pg_net) with ONLY { id } of a row in email_queue.
// verify_jwt is off (pg_net has no user token): the function trusts nothing from
// the caller — it re-reads the row, sends only rows still 'queued' from the last
// hour, and marks each row so it is never sent twice.
//
// Secrets: RESEND_API_KEY, EMAIL_FROM (e.g. "Nothi <hello@nothi.app>"), APP_URL.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const APP = () => Deno.env.get('APP_URL') ?? 'https://nothiapp.noahthirion67.workers.dev';
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const eur = (cents: number) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(cents / 100);
const titleOf = (t: unknown) => typeof t === 'string' ? t : ((t as any)?.en ?? (t as any)?.fr ?? 'Pack');

function layout(heading: string, body: string, cta?: { label: string; url: string }) {
  return `<!doctype html><html><body style="margin:0;background:#f4f6f8;font-family:Inter,Arial,sans-serif;color:#0b0d10">
  <div style="max-width:520px;margin:0 auto;padding:32px 20px">
    <div style="font-weight:800;font-size:20px;letter-spacing:-.02em;margin-bottom:24px">Nothi</div>
    <div style="background:#fff;border-radius:16px;padding:28px;border:1px solid #e6e9ee">
      <h1 style="font-size:20px;margin:0 0 12px">${heading}</h1>
      ${body}
      ${cta ? `<a href="${cta.url}" style="display:inline-block;margin-top:20px;background:#0b0d10;color:#fff;text-decoration:none;padding:12px 18px;border-radius:12px;font-weight:600">${esc(cta.label)}</a>` : ''}
    </div>
    <p style="font-size:12px;color:#6b7280;margin-top:20px">Tu peux choisir les emails que tu reçois dans Réglages → Notifications.<br>You can choose which emails you get in Settings → Notifications.</p>
  </div></body></html>`;
}

type Mail = { to: string; subject: string; html: string } | null;

async function build(db: any, row: any): Promise<Mail> {
  if (row.kind === 'receipt') {
    const { data: first } = await db.from('purchases').select('stripe_payment_intent_id, buyer_id').eq('id', row.ref_id).maybeSingle();
    if (!first) return null;
    const { data: buyer } = await db.from('profiles').select('email, username, notif_prefs').eq('id', first.buyer_id).maybeSingle();
    if (!buyer?.email || buyer.notif_prefs?.email_receipts === false) return null;
    const { data: rows } = await db.from('purchases')
      .select('price_paid, withdrawal_waived, withdrawal_deadline, products(title)')
      .eq('stripe_payment_intent_id', first.stripe_payment_intent_id).is('bundle_purchase_id', null);
    const total = (rows ?? []).reduce((s: number, r: any) => s + Math.round(Number(r.price_paid) * 100), 0);
    const lines = (rows ?? []).map((r: any) => `<tr><td style="padding:6px 0">${esc(titleOf(r.products?.title))}</td><td style="text-align:right">${eur(Math.round(Number(r.price_paid) * 100))}</td></tr>`).join('');
    const kept = (rows ?? []).find((r: any) => r.withdrawal_waived === false);
    const note = kept
      ? `<p style="color:#374151">Tu as gardé ton droit de rétractation : tu peux demander un remboursement jusqu'au ${new Date(kept.withdrawal_deadline).toLocaleDateString('fr-FR')}. Le téléchargement s'ouvre à cette date, ou dès que tu choisis « Télécharger maintenant ».</p>`
      : `<p style="color:#374151">Tu as choisi de télécharger tout de suite : le droit de rétractation ne s'applique plus. Si un fichier est cassé, écris-nous depuis tes achats.</p>`;
    return {
      to: buyer.email,
      subject: `Reçu Nothi — ${eur(total)}`,
      html: layout('Merci pour ton achat', `<table style="width:100%;font-size:14px;border-collapse:collapse">${lines}
        <tr><td style="padding-top:10px;border-top:1px solid #e6e9ee;font-weight:700">Total</td><td style="text-align:right;padding-top:10px;border-top:1px solid #e6e9ee;font-weight:700">${eur(total)}</td></tr></table>${note}
        <p style="font-size:12px;color:#6b7280">Une licence par produit, incluse dans le prix : usage personnel et commercial dans tes montages, revente des fichiers interdite.</p>`,
        { label: 'Mes achats', url: `${APP()}/dashboard/purchases` }),
    };
  }
  if (row.kind === 'guardian_consent') {
    const { data: sp } = await db.from('seller_profiles').select('guardian_email, guardian_name, guardian_token, guardian_confirmed_at, legal_name').eq('user_id', row.user_id).maybeSingle();
    if (!sp?.guardian_email || sp.guardian_confirmed_at) return null;
    const { data: prof } = await db.from('profiles').select('username').eq('id', row.user_id).maybeSingle();
    const link = `${APP()}/parent/${sp.guardian_token}`;
    return {
      to: sp.guardian_email,
      subject: `${sp.legal_name} veut ouvrir une boutique sur Nothi`,
      html: layout(`Bonjour ${esc(sp.guardian_name)},`, `
        <p>${esc(sp.legal_name)} (@${esc(prof?.username)}) veut vendre ses créations de montage vidéo (presets, effets sonores, transitions…) sur Nothi.</p>
        <p>Comme ${esc(sp.legal_name)} a moins de 18 ans, il nous faut ton accord. En cliquant sur le bouton, tu confirmes être son parent ou tuteur légal et accepter qu'il vende sur Nothi.</p>
        <p style="color:#374151">Les paiements passent par Stripe. Stripe te demandera peut-être de vérifier ton identité, car les virements se font avec toi comme tuteur.</p>
        <p style="font-size:12px;color:#6b7280">Tu n'es pas au courant ? Ignore simplement cet email : rien ne sera publié.</p>`,
        { label: "Je donne mon accord", url: link }),
    };
  }
  if (row.kind === 'weekly_summary') {
    const { data: prof } = await db.from('profiles').select('email, username, notif_prefs').eq('id', row.user_id).maybeSingle();
    if (!prof?.email || prof.notif_prefs?.email_weekly === false) return null;
    const since = new Date(Date.now() - 7 * 86400000).toISOString();
    const { data: sales } = await db.from('purchases').select('seller_amount_cents, buyer_country, products(title)')
      .eq('seller_id', row.user_id).eq('status', 'completed').eq('is_free', false).gt('purchased_at', since);
    if (!sales?.length) return null;
    const earned = sales.reduce((s: number, r: any) => s + (r.seller_amount_cents ?? 0), 0);
    const countries = new Set(sales.map((r: any) => r.buyer_country).filter(Boolean));
    const top = Object.entries(sales.reduce((m: any, r: any) => { const t = titleOf(r.products?.title); m[t] = (m[t] ?? 0) + 1; return m; }, {}))
      .sort((a: any, b: any) => b[1] - a[1])[0];
    return {
      to: prof.email,
      subject: `Ta semaine sur Nothi : ${sales.length} vente${sales.length > 1 ? 's' : ''}`,
      html: layout(`Belle semaine, @${esc(prof.username)} !`, `
        <p style="font-size:28px;font-weight:800;margin:8px 0">${eur(earned)}</p>
        <p>${sales.length} vente${sales.length > 1 ? 's' : ''}${countries.size ? ` dans ${countries.size} pays` : ''}. Ton pack le plus vendu : <b>${esc(top?.[0])}</b>.</p>`,
        { label: 'Voir mon tableau de bord', url: `${APP()}/dashboard` }),
    };
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  try {
    const { id } = await req.json().catch(() => ({}));
    if (!UUID.test(String(id))) return json({ error: 'bad request' }, 400);
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    // Claim the row (only once, only recent)
    const { data: rows } = await db.from('email_queue').update({ status: 'sent', sent_at: new Date().toISOString() })
      .eq('id', id).eq('status', 'queued').gt('created_at', new Date(Date.now() - 3600000).toISOString()).select('*');
    const row = rows?.[0];
    if (!row) return json({ skipped: 'not_queued' });

    const key = Deno.env.get('RESEND_API_KEY');
    const mail = await build(db, row);
    if (!mail) { await db.from('email_queue').update({ status: 'skipped' }).eq('id', id); return json({ skipped: 'nothing_to_send' }); }
    if (!key) { await db.from('email_queue').update({ status: 'failed', error: 'RESEND_API_KEY missing' }).eq('id', id); return json({ skipped: 'not_configured' }); }

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'Idempotency-Key': `nothi-${id}` },
      body: JSON.stringify({ from: Deno.env.get('EMAIL_FROM') ?? 'Nothi <onboarding@resend.dev>', to: [mail.to], subject: mail.subject, html: mail.html }),
    });
    if (!res.ok) {
      const txt = (await res.text()).slice(0, 300);
      await db.from('email_queue').update({ status: 'failed', error: `${res.status} ${txt}` }).eq('id', id);
      return json({ error: 'resend', status: res.status }, 502);
    }
    return json({ sent: true });
  } catch (e) {
    console.error('send-email', e);
    return json({ error: 'internal' }, 500);
  }
});
