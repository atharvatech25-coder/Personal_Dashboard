// Supabase Edge Function: mobile-notifier
// Deploy with: supabase functions deploy mobile-notifier
// Schedule every 15 minutes via Supabase Cron / pg_cron to send background mobile pushes
// for upcoming 15-min session reminders & daily session/DSA targets even when the app is closed.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

Deno.serve(async () => {
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: 'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey);
  const now = new Date();
  const in20Min = new Date(now.getTime() + 20 * 60 * 1000);

  // 1. Fetch users with ntfy_topic configured
  const { data: settings, error: setErr } = await admin
    .from('notification_settings')
    .select('*')
    .neq('ntfy_topic', '');

  if (setErr) {
    return new Response(JSON.stringify({ error: setErr.message }), { status: 500 });
  }

  let sent = 0;
  for (const cfg of settings ?? []) {
    if (!cfg.ntfy_topic) continue;

    // Due study session reminders
    if (cfg.session_reminders_enabled) {
      const { data: dueSessions } = await admin
        .from('study_sessions')
        .select('id, session_name, session_type, topic, duration, reminder_at')
        .eq('user_id', cfg.user_id)
        .neq('status', 'Done')
        .gte('reminder_at', now.toISOString())
        .lte('reminder_at', in20Min.toISOString());

      for (const s of dueSessions ?? []) {
        const dedupeKey = `session:${s.id}:${s.reminder_at}`;
        const { error: insErr } = await admin.from('notification_logs').insert({
          user_id: cfg.user_id,
          kind: 'session_15m',
          dedupe_key: dedupeKey,
          title: `⏰ Session in 15m: ${s.session_name}`,
          body: `${s.session_type} · ${s.topic} (${s.duration})`,
          channel: 'ntfy',
        });
        if (!insErr) {
          await fetch(`https://ntfy.sh/${encodeURIComponent(cfg.ntfy_topic)}`, {
            method: 'POST',
            headers: {
              Title: `Session in 15m: ${s.session_name}`,
              Priority: 'high',
              Tags: 'rocket,alarm_clock',
            },
            body: `${s.session_type} · ${s.topic} (${s.duration})`,
          });
          sent++;
        }
      }
    }
  }

  return new Response(JSON.stringify({ ok: true, sent }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
