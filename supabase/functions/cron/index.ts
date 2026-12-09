// Point d'entrée des tâches planifiées. Autorisé uniquement avec le secret app_settings.cron_secret
// (envoyé par pg_cron / pg_net depuis la base), comparé à temps constant.
import { HttpError, readJson, serve } from '../_shared/http.ts';
import { settings } from '../_shared/db.ts';
import { safeEqual } from '../_shared/core/crypto.ts';
import { dispatch } from '../_shared/notify.ts';
import { runBalances, runIcal, runNightly, runPayments, runWebkeys } from '../_shared/jobs.ts';

serve(async (req) => {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token || !safeEqual(token, (await settings()).cron_secret)) throw new HttpError(401, 'Non autorisé.');
  const { task } = (await readJson(req)) as { task?: string };
  const out: Record<string, unknown> = { task };
  if (task === 'notify') out.notify = await dispatch();
  if (task === 'frequent') {
    out.payments = await runPayments();
    out.ical = await runIcal();
    out.balances = await runBalances();
    out.webkeys = await runWebkeys();
    out.notify = await dispatch();
  }
  if (task === 'nightly') out.nightly = await runNightly();
  return out;
});
