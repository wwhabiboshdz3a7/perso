// Alertes du back-office : notification en base, puis envoi push (Web Push) et e-mail (Resend, facultatif).
import { admin, env, settings } from './db.ts';
import { sendPush, type VapidKeys } from './core/webpush.ts';

export async function notify(n: { kind: string; title: string; body?: string; property_id?: string | null; booking_id?: string | null; url?: string }) {
  await admin.from('notifications').insert({ kind: n.kind, title: n.title, body: n.body ?? '', property_id: n.property_id ?? null, booking_id: n.booking_id ?? null, url: n.url ?? null });
}

function vapid(): VapidKeys | null {
  const pub = env('VAPID_PUBLIC_KEY'), priv = env('VAPID_PRIVATE_JWK');
  if (!pub || !priv) return null;
  return { publicKey: pub, privateJwk: JSON.parse(priv), subject: env('VAPID_SUBJECT') || 'mailto:contact@example.org' };
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

export async function sendEmail(to: string[], subject: string, text: string): Promise<boolean> {
  const key = env('RESEND_API_KEY');
  if (!key || !to.length) return false;
  const from = (await settings()).mail_from ?? 'Réservations <onboarding@resend.dev>';
  const html = `<div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;line-height:1.6;color:#14181B;max-width:560px">${
    text.split(/\n{2,}/).map((p) => `<p>${esc(p).replace(/\n/g, '<br>').replace(/(https:\/\/[^\s<]+)/g, '<a href="$1">$1</a>')}</p>`).join('')}</div>`;
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to, subject, html, text }),
  });
  if (!r.ok) console.error('Resend', r.status);
  return r.ok;
}

/** Envoie les notifications pas encore parties (appelé tout de suite par la base, et toutes les 15 min). */
export async function dispatch(): Promise<{ push: number; email: number }> {
  const { data: list } = await admin.from('notifications').select('*').is('push_sent_at', null).order('created_at').limit(50);
  if (!list?.length) return { push: 0, email: 0 };
  const keys = vapid();
  const s = await settings();
  let push = 0, email = 0;
  for (const n of list) {
    // Destinataires : admins + propriétaire du logement.
    const { data: admins } = await admin.from('user_roles').select('user_id').eq('role', 'admin');
    const ids = new Set((admins ?? []).map((a) => a.user_id as string));
    if (n.property_id) {
      const { data: p } = await admin.from('properties').select('owner_id').eq('id', n.property_id).maybeSingle();
      if (p?.owner_id) ids.add(p.owner_id);
    }
    if (keys && ids.size) {
      const { data: subs } = await admin.from('push_subscriptions').select('*').in('user_id', [...ids]);
      for (const sub of subs ?? []) {
        try {
          const status = await sendPush(sub, { title: n.title, body: n.body, tag: n.kind, url: n.url ?? undefined }, keys);
          if (status === 404 || status === 410) await admin.from('push_subscriptions').delete().eq('id', sub.id);
          else if (status < 300) push++;
        } catch (e) { console.error('push', e); }
      }
    }
    const mailed = s.notify_email ? await sendEmail([s.notify_email], n.title, `${n.title}\n\n${n.body}`) : false;
    if (mailed) email++;
    await admin.from('notifications').update({ push_sent_at: new Date().toISOString(), email_sent_at: mailed ? new Date().toISOString() : null }).eq('id', n.id);
  }
  return { push, email };
}
