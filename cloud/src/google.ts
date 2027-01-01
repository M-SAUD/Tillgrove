import { issueDesktopCode, randomToken, hash } from './auth';
import { invalid, unauthorized, type ReadyEnv } from './http';

const cookie = '__Host-tillgrove-oauth';
function project(env: ReadyEnv) {
  const origin = env.SUPABASE_URL;
  if (!origin || !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(origin) || !env.SUPABASE_PUBLISHABLE_KEY)
    return invalid('Google sign-in is not configured.');
  return origin;
}
export async function startGoogle(request: Request, env: ReadyEnv) {
  const origin = project(env), url = new URL(request.url);
  const challenge = url.searchParams.get('challenge'), state = url.searchParams.get('state');
  if (!challenge || !/^[A-Za-z0-9_-]{43}$/.test(challenge) || !state || !/^[A-Za-z0-9_-]{22,128}$/.test(state))
    return invalid('Invalid sign-in request.');
  const id = randomToken(), verifier = randomToken(), now = Date.now();
  await env.DB.prepare('DELETE FROM oauth_requests WHERE expires_at <= ?').bind(now).run();
  await env.DB.prepare('INSERT INTO oauth_requests VALUES (?,?,?,?,?)').bind(await hash(id),verifier,challenge,state,now+600000).run();
  const target = new URL('/auth/v1/authorize',origin);
  target.search = new URLSearchParams({provider:'google', redirect_to:url.origin+'/v1/desktop/google/callback', code_challenge:await hash(verifier),code_challenge_method:'s256'}).toString();
  return new Response(null,{status:303,headers:{Location:target.href,'Set-Cookie':cookie+'='+id+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
}
export async function finishGoogle(request: Request, env: ReadyEnv) {
  const origin = project(env);
  const id = request.headers.get('cookie')?.split(';').map(v=>v.trim()).find(v=>v.startsWith(cookie+'='))?.slice(cookie.length+1);
  const code = new URL(request.url).searchParams.get('code');
  if (!id || !/^[A-Za-z0-9_-]{43}$/.test(id) || !code || code.length>512) return unauthorized();
  const flow = await env.DB.prepare('DELETE FROM oauth_requests WHERE id=? AND expires_at>? RETURNING verifier,challenge,state').bind(await hash(id),Date.now()).first<{verifier:string;challenge:string;state:string}>();
  if (!flow) return unauthorized();
  const result = await fetch(origin+'/auth/v1/token?grant_type=pkce',{method:'POST',headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY!,'Content-Type':'application/json'},body:JSON.stringify({auth_code:code,code_verifier:flow.verifier}),redirect:'error',signal:AbortSignal.timeout(15000)});
  if (!result.ok) return unauthorized();
  const data = await result.json() as {user?:{id?:string;last_sign_in_at?:string;app_metadata?:{provider?:string}}};
  if (!data.user?.id || data.user.app_metadata?.provider!=='google') return unauthorized();
  const account = await env.DB.prepare('SELECT a.id FROM google_test_accounts g JOIN accounts a ON a.id=g.account_id WHERE g.issuer=? AND g.subject=? AND a.approved=1 AND a.deleting_at IS NULL').bind(origin,data.user.id).first<{id:string}>();
  if (!account) return unauthorized();
  const signIn=Date.parse(data.user.last_sign_in_at ?? '');
  const freshUntil=Number.isFinite(signIn) && signIn<=Date.now() ? signIn+300000 : 0;
  const redirect = await issueDesktopCode(env,account.id,flow.challenge,flow.state,freshUntil);
  redirect.headers.append('Set-Cookie',cookie+'=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
  return redirect;
}
