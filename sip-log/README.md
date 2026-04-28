# 🍺 Drink Smart

Track, analyze, and optimize your social drinking. A privacy-first, localStorage-only PWA with a clean Vite build pipeline, Netlify deployment, and a Capacitor wrapper ready for iOS + HealthKit.

---

## Project structure

```
drink-smart/
├── index.html                  # Entry point — all tabs, modals, and nav markup
├── src/
│   ├── css/
│   │   └── main.css            # All styles (extracted from original single-file app)
│   └── js/
│       ├── app.js              # All app logic — sessions, scoring, UI, Whoop stub
│       └── healthkit.js        # Real HealthKit reads via @capacitor-community/health
├── netlify/
│   └── functions/
│       └── whoop-token.js      # Server-side Whoop OAuth token exchange
├── capacitor.config.json       # Capacitor + HealthKit plugin config
├── vite.config.js              # Vite build config with env var injection
├── netlify.toml                # Netlify build + redirect + function config
├── ios-setup.sh                # One-time Capacitor iOS setup script
├── .env.example                # Copy to .env.local and fill in secrets
└── package.json
```

---

## Local development

```bash
npm install
npm run dev       # → http://localhost:5173
```

---

## Netlify deployment

1. Push to GitHub.
2. Connect repo in Netlify → "New site from Git".
3. Build command: `npm run build` / Publish dir: `dist`
4. Set environment variables (Site settings → Environment variables):

| Variable | Where used |
|---|---|
| `VITE_WHOOP_CLIENT_ID` | Browser — Whoop OAuth authorize URL |
| `WHOOP_CLIENT_SECRET` | Server only — `netlify/functions/whoop-token.js` |
| `WHOOP_REDIRECT_URI` | Server only — must match Whoop developer portal |

`netlify.toml` handles everything else (SPA fallback, function directory, headers).

---

## Data model

All data lives in `localStorage` under these keys:

| Key | Content |
|---|---|
| `sl_s` | `Session[]` — all closed sessions |
| `sl_l` | `Session` — in-progress live session |
| `sl_r` | `RecoveryDraft` — current recovery form state |
| `sl_u` | `string` — display name |
| `sl_p` | `Profile` — age, sex, weight, height, phone, notes |
| `sl_f` | `Friend[]` — friend list |
| `sl_nav` | `'fab' \| 'bar'` — nav style preference |
| `sl_intent` | `Goal` — pre-session intention |
| `whoop_token` | Whoop access token |
| `whoop_refresh_token` | Whoop refresh token |
| `whoop_token_expiry` | Token expiry epoch ms |
| `whoop_state` | CSRF state for OAuth flow |

### Session object shape

```js
{
  id: number,          // Date.now() at creation
  date: 'YYYY-MM-DD',
  start: 'HH:MM',
  end: 'HH:MM',
  duration: number,    // hours, calculated on close
  dow: 0-6,            // day of week
  dc: { Beer, Wine, Spirits, Cocktails, Shots, Seltzers, Cider, Other },
  dd: { [type]: { abv, type, size } },
  bars: number,        // venues visited
  water: number,       // glasses
  steps: number,
  bac: [{ time, val }],
  hr:  [{ time, val }],
  fbefore/fduring/fafter: 0-4,  // food level
  cbefore/cduring/cafter: number, // calories
  venues: string[],
  venueOther: string,
  setting: 'Indoor'|'Outdoor'|'Both',
  taggedFriends: string[],
  peopleCount: number,
  // Recovery (filled next day)
  hangover: 0-5 | null,
  symptomRanks: { [symptom]: rank },
  sleep: 1-5 | null,
  remedies: string[],
  effectiveness: 1-10,
  rsteps: number,
  recHR: number | null,
  notes: string,
  // HealthKit extras (filled by healthkit.js)
  hrv: number | null,
  sleep_duration_min: number | null,
  // Scores (calculated on save)
  score: number,       // legacy composite
  nightScore: number,  // 0-100 Night Out score
  recScore: number,    // 0-100 Recovery score
  closed: boolean,
}
```

---

## HealthKit integration

**File:** `src/js/healthkit.js`

The module auto-loads inside Capacitor and is a no-op on the web. No code changes needed in `app.js` — the dynamic import swaps the stub at runtime.

**What it reads (all read-only):**
- Steps (aggregated daily count)
- Sleep analysis (duration + quality score)
- Resting heart rate (morning value)
- HRV / SDNN (ms)
- Blood oxygen SpO2 (%)
- Respiratory rate (breaths/min)

**Setup:**
```bash
./ios-setup.sh          # installs plugin, adds iOS platform, syncs
npx cap open ios        # → Xcode
# Xcode: target → Signing & Capabilities → + HealthKit
```

**How auto-fill works:**
When you open the Recovery tab, call `HealthKit.prefillRecovery(sessionDate)`. It reads the *day after* the session date and fills Steps, Resting HR, and Sleep Quality in the form automatically.

---

## Whoop OAuth

**Flow:**
1. User taps "Connect Whoop" → redirect to `api.prod.whoop.com/oauth/...`
2. Whoop redirects back to `WHOOP_REDIRECT_URI` with `?code=...`
3. `handleWhoopCallback()` in `app.js` POSTs the code to `/.netlify/functions/whoop-token`
4. Netlify Function exchanges it server-side (secret never in browser) and returns `access_token`
5. Token stored in `localStorage('whoop_token')`, UI updates with live Whoop data

**Register your app:** https://developer.whoop.com → Create Application
- Set the redirect URI to your production URL (`https://your-site.netlify.app/`)
- For local dev, also add `http://localhost:5173/`

---

## What was removed

- **Supabase** — all `supabase.createClient`, `auth.signUp`, `syncUp`, `syncDown`, cloud session upserts removed
- **Auth screen** — the sign-in / create-account flow removed (no backend)
- **Sync status bar** — the cloud sync indicator removed
- **`@supabase/supabase-js` CDN script** — removed from `<head>`

Everything else is identical to the original single-file app.
