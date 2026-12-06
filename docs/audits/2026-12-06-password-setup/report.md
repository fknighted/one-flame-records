# Password setup repair — December 6, 2026

Implemented, independently reviewed and published December 6, 2026; acceptance belongs to the
[sole work record](../../../../../Delegations/fix-one-flame-staff-password-setup-so-valid-links-reach-pass.md).
No customer password, account role, mailbox, business record or hosted configuration
is changed by this work. Private account details and working links are excluded.

## Published repair

Frank directly approved publication and a fresh setup link in this chat. The exact
reviewed source `8f25eb0a65482248b0ca4957ecedfd4463daa2d0` was fast-forwarded to
owner GitHub `main` after exact-source GitHub checks `47684933348` passed.
Vercel production `dpl_Db33dgmcn1AwGP63YBPwDbGfAhNH` is READY and assigns the
www and apex public domains to that exact source. No migration or provider setting
change was needed. The safe source branch is `codex/staff-password-setup`.

Actual public app/assets passed at 390 and 1440 pixels: opening the new confirmation
page made no verification request, clicking once exposed both password fields, and
the old expired-login address displayed recovery guidance. Provider responses were
intercepted with an entirely synthetic account. No real link was consumed and no
password was saved during live verification; full password saving and server role
routing were covered by the unchanged local synthetic-provider run above.
[Live browser receipt](live-browser-checks.json),
[live confirmation](live-confirmation-390.png), [live form](live-password-390.png),
[live recovery](live-expired-390.png). Phone confirmation/form screenshots were
visually inspected. These raw local captures are excluded from public source.

Independent release reviewer `/root/password_setup_review` confirmed the actual
remote source, successful checks, READY deployment/domain assignment and all 14
published runtime/test/package file hashes. Their own phone browser run confirmed
zero verification requests on page load, one on click, both password fields and
recovery on the old expired address. Their provider responses were synthetic too.

A fresh protected setup link for the existing recipient was generated for private
handoff to Frank after these checks. It was not opened, emailed or stored in notes.
Real recipient password completion remains user-only and is not claimed.

## Reported failure and reproduction

The owner reports a staff setup link reaching “Sign in to continue” rather than
password creation. The browser address supplied with the chat contains
`/login?error=otp_expired`. That establishes that the link was rejected as expired
or already used; it does not distinguish expiry, human reuse or automatic scanning.
Earlier link replacement alone did not resolve the owner's report.

Before edits, a real local Next browser session using a synthetic provider opened
`/auth/callback#error=access_denied&error_code=otp_expired`. It navigated to
`/login?error=otp_expired`, displayed ordinary sign-in, and displayed no explanation
that the setup link had failed. No real customer token was used in reproduction.

Installed `@supabase/ssr` defaults to automatic URL session detection. The original
callback also manually exchanges a query code. The installed auth library exchanges
codes during initialization, so a separate manual exchange can race with it.
This is a code-level defect to cover; the precise cause of this customer's rejected
link remains unproven.

## Repair and evidence

- One shared setup screen handles both callback and direct password-setup URLs.
  Its dedicated browser client disables automatic URL session detection, so the
  page owns one code/token exchange. Replayed development effects and duplicate
  confirmation clicks do not exchange a one-use link twice.
- Newly resent staff links put the hashed verification token in the URL fragment,
  which is not sent in page requests. Loading the page does not verify the token.
  The recipient clicks “Create my password” before the provider is contacted.
- Validated setup displays New Password and Confirm Password plus the recipient's
  email. Saving rechecks that the authenticated account is still the recipient.
  Role destinations are obtained on the server from the signed-in account.
- Expired, invalid, incomplete and reused links display an explanation and a
  replacement-link route. An explicitly rejected link cannot fall back to another
  account's existing session. Old `/login?error=otp_expired` addresses show that
  explanation too. Ordinary sign-in remains available at `/login`.

The original callback-effect regression failed before changes with “expired setup
link must remain in password setup with recovery guidance, not send user to
password sign-in.” The final focused test exercises the real setup component,
helper, password form, role-routing action, login page and staff resend action.
It covers legacy code/hash inputs, duplicate effects/clicks, rejected links with
existing sessions, missing/changed recipient and all existing role destinations.

Actual local Next browser checks used a synthetic HTTP auth provider, synthetic
recipient/password and the real password destination server action. There were
zero verification requests when the new link was opened, exactly one after the
confirmation click, and exactly one password update. New/confirm fields appeared,
the token was removed from the address and the server chose `/bar`. Only the final
bar page body was replaced by a fixture; this does not test a real staff till.
Expired/replacement-request entry passed at 390 and 1440 pixels; the valid save
passed at 390 pixels. Reusing the token while its session existed refused the
password form. No horizontal overflow in the checked error screens. Phone
password/error screenshots were visually inspected.

Local evidence: [browser receipt](browser-checks.json),
[confirmation](confirmation-390.png), [password form](password-390.png),
[phone error](expired-390.png), [desktop error](expired-1440.png).
These synthetic captures remain local; maintained report and regression source
are the eligible source checkpoint.

Full `npm test`, production build and post-build type checking passed on Node
24.15.0. Full lint passed with 15 existing warnings and no errors; focused lint on
changed sources/tests passed. Two existing test harnesses with fixed import lists
were updated to load the real new helper; no behavior assertions were removed.

Independent read-only reviewer `/root/password_setup_review` confirmed the repair
with no blocking findings. They ran setup/Partner recovery and salon regressions,
affected lint, reviewed the cash harness update and inspected the rendered phone/
desktop screenshots and browser receipt/script. They did not replay the browser
run. Exact reviewed runtime/test/package manifest SHA-256:
`0bc64ff7d2e9546ac9f11e11d7a912dd6b262bbef7bac846b2b530df62d7939d`
(sorted `path + space + file hash`, joined by newlines; 14 files).

The initial build invocation stopped at the installed Next security reminder; the
same unchanged build was retried successfully. No dependency upgrade was attempted.

## Limits

Initial provider-sent invitations keep their existing email transport and can
still expire or be consumed before the recipient opens them. Their direct setup
destination now handles legacy tokens/errors correctly. Newly resent staff links
use the confirmation flow. No live email template/configuration was changed.
The actual user's completion is not verified; no real setup token was consumed,
password set, account impersonated or email sent during implementation/testing.
The existing Next security warning was emitted during checks; dependencies are
unchanged and this repair does not resolve those previously recorded findings.

## Provider guidance

Supabase documents that email scanners can consume single-use verification links
and recommends a confirmation page or a code. The repair uses the existing
provider and installed library; it adds no dependency or hosted setting change.
[Email templates and prefetching](https://supabase.com/docs/guides/auth/auth-email-templates),
[URL session detection](https://supabase.com/docs/reference/javascript/initializing).

## Release boundary

The owner-controlled GitHub repository is public. Its remote `main` and Vercel
production source were `13ed56de8d2c7030a20f338cbfca7654a7ae33c5` at the start
of this repair. Local authoring `main` includes private creative history and must
not be pushed. Runtime source was otherwise identical to the remote baseline.
Vercel's existing ignored-build command skips nonproduction branches. A scoped
source checkpoint must be based on the clean remote baseline, exclude private
history/data, and retain separate production release approval.
