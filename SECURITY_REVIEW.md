# Security review — v1.10.1 (November 19, 2026)

Scope: the code in this ZIP (index.html, app.js, engine.js, cloud.js, firebase-config.js, firestore.rules, tools). Not in scope: the live Firebase console settings and the deployed GitHub Pages site, which can only be checked from your accounts.

## Fixed in v1.10.1
**Hostile save files could run code (medium).** A save file (Settings → Import, or the welcome screen) is checked for structure, but a few fields that should always be numbers were shown on screen without escaping: Vera's pressure, influence, a bowler's loyalty, and the day/icon/style of Vera's Ledger entries. A crafted `.json` file shared with a player could put HTML there and run script in their browser after import. That script would run as the signed-in player and could read or overwrite their cloud save.
- Fix: every loaded save (import, local browser save, cloud save, branch snapshots) now passes through `sanitizeState` in `engine.js`: numeric fields are forced to numbers, id fields to plain ids, `<` and `>` in any text become ‹ ›, unsafe object keys (`__proto__`, keys with quotes or brackets) are dropped, and Turf operations or a Showdown that reference unknown enemies are discarded (these also crashed the Turf screen).
- Verified: 2,074 text fields and 10 numeric/id/attribute cases poisoned with script payloads → 0 executed after the fix (4 cases executed before); the same detector fires on a control payload. Normal saves are unchanged by the sanitizer (38 reference saves from new game, Legacy, Back Alley, mid-Showdown); Legacy simulations identical; Firestore validator accepts all saves.

## Checked and fine
- **Firestore rules**: each player can only read and write `players/{their uid}`; no listing, no deletes, fixed field set, nickname ≤ 28 characters, revision must go up by one, server timestamp enforced. Every other path is denied by default.
- **Firebase config in the page** (`apiKey`, project id): public by design for web apps; access is controlled by the rules and Authentication, not by hiding the key.
- **No secrets** (private keys, service accounts, tokens, passwords) in the code or docs.
- **Text the game renders** goes through an escape helper; the cloud sign-in screen and profile use `textContent`. No `eval`, `new Function`, or URL parameters read into the page.
- **Prototype pollution** through imported JSON: tested, no effect.
- **Firebase SDK** is loaded from Google's CDN at a pinned version (12.5.0).
- **Import size** capped at 4 MB.

## Recommended — do these in the Firebase / Google Cloud console (I can't check them from here)
1. **Restrict the API key** (Google Cloud Console → APIs & Services → Credentials → the Browser key): allow only your GitHub Pages domain (e.g. `https://<you>.github.io/*`) and `bowling-21771.firebaseapp.com/*`.
2. **Authentication → Settings → Authorized domains**: keep only your GitHub Pages domain and the Firebase domains; remove `localhost` once you no longer test locally.
3. **Turn on email enumeration protection** and a **password policy** (Authentication → Settings). The game asks for 8+ characters when registering, but Firebase itself only requires 6 unless you set a policy.
4. **Confirm the deployed rules match `firestore.rules`** (Firestore → Rules) and that test-mode rules (`allow read, write: if true` or a date-based rule) are not live.
5. **Set a budget alert** in Google Cloud Billing, and consider **App Check** (reCAPTCHA Enterprise) for Firestore so only your site can write saves.

## Later (needs a bigger change)
- **Content Security Policy**: GitHub Pages can't send security headers, and the page uses inline `onerror`/`onload` attributes on images, so a meaningful CSP `<meta>` tag first needs those moved into `app.js`. Worth doing before the mobile release.
- **Cheating**: saves are written by the player's own browser, so a player can edit their own cash. That only affects their own game today; it matters once there are shared leaderboards or purchases, which would need server-side checks (Cloud Functions).
- **Google sign-in in in-app browsers** (the "missing initial state" error): not a vulnerability; see the earlier note. Moving hosting to Firebase Hosting fixes it properly.
