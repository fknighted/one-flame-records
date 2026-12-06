import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
function load(file, imports = {}) {
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText;
  const m = { exports: {} };
  new Function('require', 'module', 'exports', 'process', code)(name => { if (!(name in imports)) throw Error('Unexpected import ' + name); return imports[name]; }, m, m.exports, { env: { NEXT_PUBLIC_SUPABASE_URL: 'https://fixture.supabase.invalid', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'fixture-only', NEXT_PUBLIC_SITE_URL:'https://example.invalid' } });
  return m.exports;
}
const setup = load('src/lib/auth/password-setup.ts');
const user = { id: 'fixture-bartender', email: 'staff@example.invalid' };
function authFixture({ expired = false, otherUser = false, missing = false } = {}) {
  const calls = [];
  const auth = {
    verifyOtp: async args => { calls.push(['verify', args]); return { data: { session: expired ? null : { user }, user: expired ? null : user }, error: expired ? { message: 'expired' } : null }; },
    exchangeCodeForSession: async code => { calls.push(['exchange', code]); return { data: { session: { user }, user }, error: null }; },
    setSession: async tokens => { calls.push(['tokens', tokens]); return { data: { session: { user }, user }, error: null }; },
    getUser: async () => { calls.push(['user']); return { data: { user: missing ? null : otherUser ? { id: 'different-account' } : user }, error: null }; },
  };
  return { auth, calls };
}
const link = setup.passwordSetupUrl('https://example.invalid/ignored', 'fixture-token-hash');
assert.equal(new URL(link).pathname, '/auth/callback');
assert.equal(new URL(link).search, '', 'setup bearer stays out of server requests and referrers');
assert.equal(setup.readSetupLink(link).kind, 'confirm');
assert.throws(() => setup.passwordSetupUrl('http://outside.invalid', 'hash'), /secure/);
assert.throws(() => setup.passwordSetupUrl('https://example.invalid', ''), /not returned/);
const valid = setup.readSetupLink(link);
let a = authFixture();
await setup.verifySetupLink(a.auth, valid, false);
assert.equal(a.calls[0][0], 'verify');
assert.deepEqual(a.calls[0][1], { token_hash: 'fixture-token-hash', type: 'magiclink' });
for (const suffix of ['#error=access_denied&error_code=otp_expired', '?error=otp_expired', '#access_token=only-access', '?token_hash=x&type=signup', '?type=magiclink', '#unrecognized']) {
  a = authFixture();
  await assert.rejects(() => setup.verifySetupLink(a.auth, setup.readSetupLink('https://example.invalid/auth/callback' + suffix), true), /expired/);
  assert.equal(a.calls.length, 0, 'explicit bad link never falls back to an unrelated signed-in user');
}
a = authFixture({ expired: true });
await assert.rejects(() => setup.verifySetupLink(a.auth, valid, true), /expired/);
assert.equal(a.calls.length, 1, 'expired/reused one-use link must not fall back to existing cookies');
a = authFixture({ otherUser: true });
await assert.rejects(() => setup.verifySetupLink(a.auth, valid, true), /expired/);
a = authFixture();
await setup.verifySetupLink(a.auth, setup.readSetupLink('https://example.invalid/auth/callback?code=one-use-code'), false);
assert.equal(a.calls.filter(c => c[0] === 'exchange').length, 1);
a = authFixture();
await setup.verifySetupLink(a.auth, setup.readSetupLink('https://example.invalid/auth/set-password#access_token=fixture-access&refresh_token=fixture-refresh&type=invite'), true);
assert.deepEqual(a.calls[0], ['tokens', { access_token: 'fixture-access', refresh_token: 'fixture-refresh' }]);
a = authFixture();
await assert.rejects(() => setup.verifySetupLink(a.auth, setup.readSetupLink('https://example.invalid/auth/callback'), false), /expired/);
assert.equal(a.calls.length, 0);
a = authFixture({ missing: true });
await assert.rejects(() => setup.verifySetupLink(a.auth, { kind: 'session' }, true), /expired/);
console.log('PASS: legacy code/hash, manual confirmation, invalid/expired/reused links, no unrelated-session fallback');

let clientOptions, creations = 0;
const client = load('src/lib/supabase/password-setup-client.ts', { '@supabase/ssr': { createBrowserClient: (_url, _key, options) => { clientOptions = options; creations++; return {}; } } });
assert.equal(client.createPasswordSetupClient(), client.createPasswordSetupClient());
assert.equal(creations, 1);
assert.equal(clientOptions.isSingleton, false);
assert.equal(clientOptions.auth.detectSessionInUrl, false, 'the browser library must not exchange the code before our handler');

// Tiny hook renderer exercises actual component events. It keeps real form state,
// runs the effect twice as StrictMode does, and never contacts a live provider.
const jsx = { jsx: (type, props) => ({ type, props: props ?? {} }), jsxs: (type, props) => ({ type, props: props ?? {} }) };
function harness(file, imports, props = {}) {
  const cells = [], effects = []; let cursor = 0;
  const hooks = {
    useState(initial) { const index = cursor++; if (!(index in cells)) cells[index] = initial; return [cells[index], value => { cells[index] = typeof value === 'function' ? value(cells[index]) : value; }]; },
    useRef(initial) { const index = cursor++; if (!(index in cells)) cells[index] = { current: initial }; return cells[index]; },
    useEffect(effect) { cursor++; if (effects.length === 0) effects.push(effect); },
  };
  const Component = load(file, { ...imports, react: hooks, 'react/jsx-runtime': jsx }).default;
  return { render() { cursor = 0; return Component(props); }, effects, cells };
}
function nodes(tree, predicate) {
  if (!tree || typeof tree !== 'object') return [];
  const children = [tree.props?.children].flat(Infinity);
  return [...(predicate(tree) ? [tree] : []), ...children.flatMap(child => nodes(child, predicate))];
}
function text(tree) { if (typeof tree === 'string') return tree; if (!tree || typeof tree !== 'object') return ''; return [tree.props?.children].flat(Infinity).map(text).join(' '); }
const flush = () => new Promise(resolve => setTimeout(resolve, 0));
const originalWindow = globalThis.window;
try {
  let rewrites = [];
  globalThis.window = { location: { href: link }, history: { replaceState: (_state, _title, url) => rewrites.push(url) } };
  a = authFixture();
  function PasswordForm() {}
  let h = harness('src/components/PasswordSetup.tsx', {
    '@/components/PasswordForm': { default: PasswordForm }, '@/lib/supabase/password-setup-client': { createPasswordSetupClient: () => ({ auth: a.auth }) }, '@/lib/auth/password-setup': setup, '@/app/studio.css': {},
  });
  h.render(); h.effects[0](); h.effects[0](); await flush();
  let tree = h.render();
  assert.match(text(tree), /Create my password/);
  assert.equal(a.calls.length, 0, 'GET/preview and duplicate effect must not consume a new one-use link');
  const click = nodes(tree, n => n.type === 'button')[0].props.onClick;
  await Promise.all([click(), click()]);
  tree = h.render();
  assert.equal(a.calls.filter(c => c[0] === 'verify').length, 1);
  assert.equal(tree.type, PasswordForm);
  assert.equal(tree.props.expectedUserId, user.id);
  assert.equal(tree.props.accountEmail, user.email);
  assert.deepEqual(rewrites, ['/auth/set-password']);

  window.location.href = 'https://example.invalid/auth/callback#error=access_denied&error_code=otp_expired';
  a = authFixture(); rewrites = [];
  h = harness('src/components/PasswordSetup.tsx', { '@/components/PasswordForm': { default: PasswordForm }, '@/lib/supabase/password-setup-client': { createPasswordSetupClient: () => ({ auth: a.auth }) }, '@/lib/auth/password-setup': setup, '@/app/studio.css': {} });
  h.render(); h.effects[0](); h.effects[0](); await flush(); tree = h.render();
  assert.match(text(tree), /expired, was already used/);
  assert.match(text(tree), /You do not need an existing password/);
  assert.equal(nodes(tree, n => n.type === 'a')[0].props.href, '/login?reset=1');
  assert.equal(a.calls.length, 0);
  assert.ok(!rewrites.some(path => path.startsWith('/login')), 'original failing scenario remains on password setup');

  window.location.href = 'https://example.invalid/auth/callback?code=one-use-code';
  a = authFixture();
  h = harness('src/components/PasswordSetup.tsx', { '@/components/PasswordForm': { default: PasswordForm }, '@/lib/supabase/password-setup-client': { createPasswordSetupClient: () => ({ auth: a.auth }) }, '@/lib/auth/password-setup': setup, '@/app/studio.css': {} });
  h.render(); h.effects[0](); h.effects[0](); await flush();
  assert.equal(a.calls.filter(c => c[0] === 'exchange').length, 1, 'effect replay exchanges a one-use code only once');

  let updates = 0, currentUser = user, destinationCalls = 0;
  h = harness('src/components/PasswordForm.tsx', {
    '@/lib/supabase/password-setup-client': { createPasswordSetupClient: () => ({ auth: { getUser: async () => ({ data: { user: currentUser }, error: null }), updateUser: async args => { updates++; assert.equal(args.password, 'FixturePassword123!'); return { error: null }; } } }) },
    '@/app/auth/password-actions': { passwordSetupDestination: async () => { destinationCalls++; return '/bar'; } }, '@/app/studio.css': {},
  }, { expectedUserId: user.id, accountEmail: user.email });
  tree = h.render();
  for (const input of nodes(tree, n => n.type === 'input')) input.props.onChange({ target: { value: 'FixturePassword123!' } });
  tree = h.render();
  currentUser = { id: 'unrelated-account' };
  await nodes(tree, n => n.type === 'form')[0].props.onSubmit({ preventDefault() {} });
  assert.equal(updates, 0, 'changing tabs/accounts after verification must never update the unrelated account');
  assert.match(text(h.render()), /session has ended or changed/);
  currentUser = null;
  await nodes(h.render(), n => n.type === 'form')[0].props.onSubmit({ preventDefault() {} });
  assert.equal(updates, 0, 'expired session cannot save');
  currentUser = user;
  await nodes(h.render(), n => n.type === 'form')[0].props.onSubmit({ preventDefault() {} });
  assert.equal(updates, 1);
  assert.equal(destinationCalls, 1);
  assert.equal(window.location.href, '/bar');
} finally { globalThis.window = originalWindow; }
console.log('PASS: actual component confirmation, effect replay, expired recovery, verified-user password save and bar destination');

let profile = { role: 'artist', is_bartender: true };
const destination = load('src/app/auth/password-actions.ts', { '@/lib/supabase/server': { createClient: async () => ({ auth: { getUser: async () => ({ data: { user } }) }, from: () => ({ select() { return this; }, eq() { return this; }, single: async () => ({ data: profile }) }) }) } });
for (const [row, expected] of [[{ role: 'artist', is_bartender: true }, '/bar'], [{ role: 'bartender' }, '/bar'], [{ role: 'staff' }, '/salon'], [{ role: 'artist' }, '/portal'], [{ role: 'admin' }, '/admin'], [{ role: 'partner' }, '/flames-partner/dashboard'], [null, '/login']]) {
  profile = row; assert.equal(await destination.passwordSetupDestination(), expected);
}
const SetupComponent = () => null, LoginComponent = () => null;
const login = load('src/app/login/page.tsx', { 'react/jsx-runtime': jsx, '@/components/SignInForm': { default: LoginComponent }, '@/components/PasswordSetup': { default: SetupComponent } }).default;
assert.equal((await login({ searchParams: Promise.resolve({ error: 'otp_expired' }) })).type, SetupComponent);
assert.equal((await login({ searchParams: Promise.resolve({ reset: '1' }) })).props.reset, true);
assert.equal((await login({ searchParams: Promise.resolve({}) })).type, LoginComponent);
console.log('PASS: server-owned role routing, legacy expired login recovery and existing normal sign-in');

// The real resend action must send an app confirmation URL, not a provider URL
// which email scanners and link previews can consume on GET.
let sentUrl;
const staff = load('src/app/admin/bar/staff/actions.ts', {
  'next/cache': { revalidatePath() {} }, '@/lib/supabase/server': { createServiceClient: () => ({ auth: { admin: { generateLink: async () => ({ data: { properties: { hashed_token: 'fixture-staff-token', action_link: 'https://fixture.supabase.invalid/auth/v1/verify?token=fixture-only' } }, error: null }) } } }) },
  '@/lib/auth': { requireAdmin: async () => {}, currentUserId: async () => 'fixture-admin' }, '@/lib/email/managed': { renderManagedEmail: async (_key, values) => { sentUrl = values.url; return { subject: 'Fixture', text: 'Fixture' }; } }, '@/lib/email/send': { sendEmail: async () => ({ error: null }) }, '@/lib/auth/password-setup': setup,
});
const form = new FormData(); form.set('email', 'staff@example.invalid');
assert.equal(await staff.resendBartenderInvite(null, form), null);
assert.equal(new URL(sentUrl).origin, 'https://example.invalid');
assert.equal(setup.readSetupLink(sentUrl).kind, 'confirm');
assert.equal(new URL(sentUrl).pathname, '/auth/callback');
console.log('PASS: real staff resend uses click-confirmed setup URL without changing password or role');
