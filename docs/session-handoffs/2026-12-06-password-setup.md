# Staff password setup repair — December 6, 2026

Frank explicitly requested repairing password setup after two direct provider links
were reported to reach sign-in. Replacing a link alone was insufficient. The browser
address contained `otp_expired`; that does not distinguish expiry, reuse or scanning.
Private account/link details are intentionally absent from this source receipt.

Implemented a shared setup screen, manual one-time URL exchange with auto-detection
disabled, click-confirmed newly resent staff links, clear invalid-link recovery,
verified-recipient password saving and server-owned destination selection. Existing
legacy code/hash links and ordinary/Partner sign-in are preserved. Initial provider
invitation email transport is unchanged; new resends use human confirmation.

Original component regression failed before repair. Real local Next browser testing
against synthetic HTTP auth covered valid confirm/form/save/bar destination, expired
recovery on phone/desktop, and reused links while signed in. The final bar page body
was replaced by a fixture; no actual staff till or customer completion was tested.
No real setup token/password was used or changed and no email was sent.

[Maintained report](../audits/2026-12-06-password-setup/report.md) owns detailed checks
and limits. The [sole work record](../../../../Delegations/fix-one-flame-staff-password-setup-so-valid-links-reach-pass.md)
owns exact source/review, remaining acceptance and separate release authority.
Frank subsequently directly approved publication and a fresh protected link.
Reviewed source `8f25eb0a65482248b0ca4957ecedfd4463daa2d0` passed exact-source
GitHub checks and now serves www/apex through READY Vercel production
`dpl_Db33dgmcn1AwGP63YBPwDbGfAhNH`. Actual public phone/desktop confirmation,
new/confirm fields and expiry guidance passed with synthetic intercepted auth.
No real password was saved and no hosted configuration/schema change was performed.
The fresh user link is handed off privately, never stored here or consumed for tests.

Owner GitHub is public. Local authoring main contains private creative history and
must not be pushed. Preserve the clean remote baseline, use only the reviewed scoped
source candidate, and recheck intervening remote changes before an approved release.
