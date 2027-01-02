# OMEGA FAMILY — backend integration package

## Included in this build
- Server-only Supabase REST helper (`api/_supabase.js`). The Supabase secret key is read only from Vercel environment variables and is never sent to the browser.
- Supabase-backed Owner login (`api/panel.js`): first-login Owner bootstrap from `OMEGA_OWNER_ID` / `OMEGA_OWNER_PIN`, scrypt PIN hashing, random opaque sessions stored as SHA-256 hashes, HttpOnly/Secure cookie, logout/revocation, session check, and Owner PIN change.
- Public site data endpoint (`api/site-data.js`) for published GEN settings and management profiles; GEN settings can be changed only by Owner, Founder, or Co-Owner.
- Member endpoint (`api/members.js`) to persist passed-selection records, let authenticated staff read them, and restrict deletion to Owner.

## Required Vercel environment variables
- `SUPABASE_URL` — project URL.
- `SUPABASE_SECRET_KEY` — Supabase Secret key; keep it server-side only.
- `OMEGA_OWNER_ID` — initial Owner login ID.
- `OMEGA_OWNER_PIN` — initial Owner PIN (used only when the Owner account is first bootstrapped).

After changing environment variables, redeploy the Vercel project.

## Important scope note
This is the backend/API integration phase, not a claim that the whole website is already synchronized. The current `index.html` still uses browser `localStorage` for the management panel and does not yet consume `/api/site-data` or `/api/members` for all screens. Therefore changes made in the current panel are NOT yet guaranteed to appear on other devices. The API routes are ready as the server-side foundation; the next required phase is wiring the frontend panel and public display to these endpoints, then testing cross-device behavior.

The first Owner account is created automatically on the first successful login when it does not already exist. Existing non-Owner accounts are not silently promoted.

## Fix-4 hardening
- Owner Panel normalizes `profiles`, `staff`, and member collections to arrays before rendering.
- `/api/panel` returns stable array fields for `profiles` and `staff`.
- `/api/site-data` returns a stable `profiles` array and safely handles empty query results.
- `/api/members` returns a stable `members` array.
- This hardening prevents missing/empty collection responses from crashing rendering via `.filter()`.
- JavaScript syntax checks passed for all API files and `js/app.js`.
- Live Supabase persistence and third-party TikTok API behavior still require verification after deployment with the project's own Vercel environment variables.


## Permanent staff removal and PIN autofill handling
- Owner Panel PIN fields are plain text inputs visually masked with CSS, with autocomplete disabled and password-manager ignore hints. This reduces password-manager misclassification while preserving the masked appearance; browser-level warnings cannot be guaranteed to disappear on every device.
- Removing an Admin, Founder, or Co-Owner permanently deletes the account's sessions, account row, management profile row, and uploaded profile photo from Supabase Storage. No inactive profile is retained or rendered.
- Deletion remains role-restricted: Owner can remove Admin/Founder/Co-Owner; Founder/Co-Owner can remove Admin only. Owner account cannot be removed through this action.
- Live permanent deletion still requires verification against the project's actual Supabase schema, foreign-key constraints, and Storage permissions after deployment.
