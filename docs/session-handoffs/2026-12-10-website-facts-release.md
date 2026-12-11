# Website facts release — December 10, 2026

Released to production on Frank's own yes, typed in the release builder chat ("Release it.", answering the question that named `72c32b0f62f144c7e9d697db94922eb1125366ff`).

- Released: `72c32b0f62f144c7e9d697db94922eb1125366ff` on top of `8f25eb0a65482248b0ca4957ecedfd4463daa2d0`. Plain push to `main` at 2026-12-10T23:52:53Z, no force. 11 files: Contact page, Flames Partner tier page, nine knowledge-base files.
- Before the push: Vercel account `fknighted`, team `fknighteds-projects` (`team_knKXIhmzK6VHzh7W5n8JnewI`), project `one-flame-records` (`prj_ZJHzVMKO0gKXpdR5GUqqVzANU5pz`) confirmed; GitHub main was `8f25eb0a`; www and apex both served `dpl_Db33dgmcn1AwGP63YBPwDbGfAhNH`.
- New production deployment: `dpl_HvcM7sPPD3NnTuDmAe1RmVyK5Znn`, Ready, serving www.oneflamerecords.com, oneflamerecords.com and one-flame-records.vercel.app. GitHub checks and Vercel status passed; GitHub Production deployment `8457726628`.
- Live checks passed: Contact intro and description exact, old line gone; Spark "← All tiers" goes to `/flames-partner`; at 390px no sideways scroll on Contact, Spark or Flames Partner and the menu opens; home, About, Flames Lounge, Flames Partner and the Dec 4 event page return 200; a made-up address returns 404 "not found".
- Undo (not needed): `vercel rollback dpl_Db33dgmcn1AwGP63YBPwDbGfAhNH --scope fknighteds-projects`. The undo target for later releases is `dpl_HvcM7sPPD3NnTuDmAe1RmVyK5Znn`.
- This notes commit (manifest wording, project memory, next-session prompt, this receipt and the review handoff) was not released on its own; it ships with the One Flame security update.
- Not changed: database, hosted settings, credentials; the Dec 6 uncommitted sign-in/password files in the shared checkout.
- Open: Lounge hours, address and phone; Next.js security update; "← All tiers" is small to tap (about 16px tall, older).
