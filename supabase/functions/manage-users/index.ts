import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const url = Deno.env.get('SUPABASE_URL')!;
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
const domain = Deno.env.get('LOGIN_DOMAIN') || 'paydesk.example';
const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const auth = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS', 'Content-Type': 'application/json' };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
const fail = (message: string, status = 400) => reply({ error: message }, status);
const usernamePattern = /^[a-z][a-z0-9._-]{2,31}$/;
const roles = ['admin', 'principal', 'teacher', 'student'];
type Input = { id?: string; username?: string; display_name?: string; role?: string; branch_id?: string | null; password?: string; active?: boolean };

async function requireAdmin(request: Request) {
  const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) throw new Error('Unauthorized');
  const { data: identity, error: identityError } = await auth.auth.getUser(token);
  if (identityError || !identity.user) throw new Error('Unauthorized');
  const { data: profile, error } = await db.from('profiles').select('id,role,active').eq('id', identity.user.id).single();
  if (error || profile?.role !== 'admin' || !profile.active) throw new Error('Forbidden');
  return profile;
}

async function validate(input: Input, creating: boolean, existingBranch?: string | null) {
  const username = input.username?.trim().toLowerCase();
  const displayName = input.display_name?.trim();
  const role = input.role;
  if (!username || !usernamePattern.test(username) || !displayName || displayName.length > 120 || !role || !roles.includes(role)) throw new Error('Invalid user details.');
  if (creating && (!input.password || input.password.length < 8)) throw new Error('Password must contain at least 8 characters.');
  if (input.password && (input.password.length < 8 || input.password.length > 128)) throw new Error('Password must contain 8–128 characters.');
  const branchId = role === 'admin' || role === 'principal' ? null : input.branch_id;
  if (branchId) {
    const { data, error } = await db.from('branches').select('id,active').eq('id', branchId).single();
    if (error || (!data?.active && branchId !== existingBranch)) throw new Error('Select an active branch.');
  } else if (role === 'teacher' || role === 'student') throw new Error('Select a branch.');
  return { username, display_name: displayName, role, branch_id: branchId || null, active: input.active !== false };
}

async function audit(actor: string, action: string, entity: string, before: unknown, after: unknown) {
  const { error } = await db.from('audit_logs').insert({ actor_id: actor, action, entity, before_data: before, after_data: after });
  if (error) console.error('Audit log failed:', error.message);
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  try {
    const actor = await requireAdmin(request);
    if (request.method === 'GET') {
      const { data, error } = await db.from('profiles').select('id,username,display_name,role,branch_id,active').order('username');
      if (error) throw error;
      return reply(data || []);
    }
    const input = await request.json() as Input;
    if (request.method === 'POST') {
      const profile = await validate(input, true);
      const { data: existing } = await db.from('profiles').select('id').eq('username', profile.username).maybeSingle();
      if (existing) return fail('Username already exists.', 409);
      const { data: created, error: createError } = await db.auth.admin.createUser({ email: `${profile.username}@${domain}`, password: input.password!, email_confirm: true });
      if (createError || !created.user) return fail(createError?.message || 'Could not create user.', 409);
      const { error } = await db.from('profiles').insert({ id: created.user.id, ...profile });
      if (error) { await db.auth.admin.deleteUser(created.user.id); throw error; }
      await audit(actor.id, 'user.created', profile.username, null, profile);
      return reply({ id: created.user.id }, 201);
    }
    if (!input.id) return fail('User ID required.');
    const { data: old, error: oldError } = await db.from('profiles').select('id,username,display_name,role,branch_id,active').eq('id', input.id).single();
    if (oldError || !old) return fail('User not found.', 404);
    if (request.method === 'PATCH') {
      const profile = await validate({ ...input, username: old.username }, false, old.branch_id);
      if (input.id === actor.id && (profile.role !== 'admin' || !profile.active)) return fail('You cannot remove your own admin access.');
      if (old.role === 'student' && (profile.role !== 'student' || profile.branch_id !== old.branch_id)) {
        const { count, error } = await db.from('payments').select('id', { count: 'exact', head: true }).eq('student_id', input.id);
        if (error) throw error;
        if (count) return fail('Student has assigned payments. Keep their role and branch, or deactivate the account.');
      }
      if (old.role === 'admin' && profile.role !== 'admin') {
        const { count } = await db.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'admin').eq('active', true);
        if ((count || 0) <= 1) return fail('At least one active admin is required.');
      }
      if (input.password) {
        const { error } = await db.auth.admin.updateUserById(input.id, { password: input.password });
        if (error) throw error;
      }
      if (old.active !== profile.active) {
        const { error } = await db.auth.admin.updateUserById(input.id, { ban_duration: profile.active ? 'none' : '876000h' });
        if (error) throw error;
      }
      const { error } = await db.from('profiles').update(profile).eq('id', input.id);
      if (error) throw error;
      await audit(actor.id, 'user.updated', old.username, old, profile);
      return reply({ id: input.id });
    }
    if (request.method === 'DELETE') {
      if (input.id === actor.id) return fail('You cannot delete your own account.');
      if (old.role === 'admin') {
        const { count } = await db.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'admin').eq('active', true);
        if ((count || 0) <= 1) return fail('At least one active admin is required.');
      }
      const { error: profileError } = await db.from('profiles').delete().eq('id', input.id);
      if (profileError) return fail('User has linked records. Deactivate the account instead.', 409);
      const { error: deleteError } = await db.auth.admin.deleteUser(input.id);
      if (deleteError) {
        await db.from('profiles').insert(old);
        throw deleteError;
      }
      await audit(actor.id, 'user.deleted', old.username, old, null);
      return reply({ deleted: true });
    }
    return fail('Method not allowed.', 405);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unexpected error.';
    const status = message === 'Unauthorized' ? 401 : message === 'Forbidden' ? 403 : 400;
    return fail(message, status);
  }
});
