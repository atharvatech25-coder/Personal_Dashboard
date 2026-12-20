import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AppState } from '../types/roadmap';
import { sanitizeUrl } from '../utils/security';

const supabaseUrl = sanitizeUrl(import.meta.env.VITE_SUPABASE_URL as string | undefined);
const supabaseAnonKey = ((import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || '').trim();

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        flowType: 'pkce',
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export async function logAuditEvent(eventType: string, metadata: Record<string, unknown> = {}) {
  if (!supabase) return;
  try {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return;
    await supabase.from('security_audit_logs').insert({
      user_id: data.user.id,
      event_type: eventType.slice(0, 80),
      metadata,
    });
  } catch {
    // non-blocking
  }
}

export async function recordUserLogin(authMethod: 'email_password' | 'signup' | 'magic_link' | 'oauth_google' | 'oauth_github') {
  if (!supabase) return;
  try {
    await supabase.rpc('record_user_login', {
      p_auth_method: authMethod,
      p_user_agent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 400) : '',
    });
  } catch {
    // non-blocking if schema not yet applied
  }
}

export async function pushStateToCloud(state: AppState): Promise<{ ok: boolean; message: string }> {
  if (!supabase) return { ok: false, message: 'Supabase env vars not configured.' };
  const { data: userData, error: authErr } = await supabase.auth.getUser();
  if (authErr || !userData.user) return { ok: false, message: 'Please sign in first.' };
  const uid = userData.user.id;

  const { error: profErr } = await supabase.from('roadmap_profiles').upsert({
    user_id: uid,
    xp: state.xp,
    streak_days: state.streakDays,
    activity_dates: state.activityDates,
    sound_enabled: state.soundEnabled,
  });
  if (profErr) return { ok: false, message: profErr.message };

  const monthRows = state.months.map((m) => ({
    user_id: uid,
    month_name: m.month,
    month_number: m.monthNumber,
    main_dsa_focus: m.mainDsaFocus,
    language_focus: m.languageFocus,
    dsa_target: m.dsaTarget,
    project_milestone: m.projectMilestone,
    career_milestone: m.careerMilestone,
    status: m.status,
    notes: m.notes,
  }));

  const { error: mErr } = await supabase
    .from('monthly_plans')
    .upsert(monthRows, { onConflict: 'user_id,month_number' });
  if (mErr) return { ok: false, message: mErr.message };

  await logAuditEvent('cloud_sync_push', {
    months: state.months.length,
    sessions: state.sessions.length,
    dsa: state.dsaProblems.length,
  });

  return { ok: true, message: 'Profile & Monthly Plans synced securely to Supabase (RLS enforced).' };
}
