# FORGE 5×5

A black-and-red iPhone workout app for the **StrongLifts 5×5** program. Pick your training days, log every set, and let the app handle A/B alternation, weight increases, deloads, the rest timer and week-by-week progress.

It is an offline-first **Progressive Web App (PWA)**: you install it from Safari with **Add to Home Screen** and it then runs full-screen, offline and stores everything on the device. No account, no server, no App Store required.

---

## Put it on your iPhone (2 minutes)

The iPhone needs an **HTTPS link** to install a PWA. Pick whichever option is easiest:

### Option A — Temporary link from this Mac (quickest, for installing today)

1. Double-click **`share.command`** in this folder.
2. It starts the local app and opens a secure Cloudflare quick tunnel. The first run downloads a small `cloudflared` helper into `~/Library/Caches/forge-5x5/` (about 20 MB, needs internet).
3. Terminal prints a link like `https://something-random.trycloudflare.com`. Send that link to your iPhone (Messages, Notes, AirDrop, …).
4. On the iPhone, open the link in **Safari** → tap **Share** → **Add to Home Screen** → **Add**.
5. Open **FORGE 5×5** from the Home Screen. It now works offline.
6. Keep the Mac awake and Terminal open while you use the link.

Quick-tunnel links are temporary: Cloudflare can retire one after several hours, and a brand-new link can take 1–3 minutes before every Wi-Fi network can resolve it (if it fails at first, wait a minute and reload; switching the iPhone to cellular data also helps). While Terminal stays open, `share.command` checks the link every 15 seconds, confirms when it is live, and automatically prints a fresh link if the old one stops working. Once the app is installed and opened once, it no longer needs the link at all. For a link that never changes, use Option B.

> Open the link in Safari itself. Links opened inside Instagram, WhatsApp, Messenger or Mail open in an in-app browser where "Add to Home Screen" is missing — tap the menu and choose **Open in Safari**.

### Option B — Permanent HTTPS link (recommended long-term)

This folder is a plain static site (`index.html` + `assets/`, `css/`, `js/`). Any static host works, all paths are relative, so it also works in a subfolder:

- **Netlify Drop**: go to <https://app.netlify.com/drop> and drag a zip of this folder (or the folder itself) onto the page. It publishes instantly, but an unclaimed Drop is password-protected and expires after about an hour — sign up for a free Netlify account and click **Claim this site** to keep it permanently at `https://…netlify.app`.
- **Cloudflare Pages**: Workers & Pages → Create → Pages → Upload assets → upload the folder (free account required). Permanent `https://…pages.dev` link.
- **GitHub Pages**: push the app files to a repository and enable Pages (free account required).
- **Your own hosting / a friend's server**: upload `index.html`, `manifest.webmanifest`, `sw.js`, `css/`, `js/` and `assets/` as-is.

Open the resulting `https://…` link in iPhone Safari → **Share** → **Add to Home Screen**. If you only need a link for the next few hours, Option A is fine and needs no account anywhere.

**If you update the app later:** after changing any file, bump `VERSION` in `sw.js` (for example `forge-5x5-v1.0.1`) before uploading. Phones that already installed the app then pick up the new files on their next online launch.

### Option C — Just try it on this Mac

Double-click **`start.command`**. It serves the folder at <http://localhost:4173/> and opens it in your browser. The layout is phone-shaped, so narrow the window to see it as it looks on an iPhone. This is also handy for testing changes.

---

## Using FORGE

- **First launch:** pick units (kg or lb), training days (default Mon/Wed/Fri, minimum 2), a rest timer, and your starting weights. The app suggests the official StrongLifts starting weights, and you can adjust each one before you begin.
- **Today:** shows the next workout (A or B), this week's strip, and the weights for each lift.
- **Workout:** tap the circle next to a set to log it at the target reps. Short on reps? Lower the number with `−` first, then tap the circle — the set turns amber and counts as a miss for that lift. Logging a set starts the rest timer automatically (default 3:00; add 30 s with `+30s`, skip any time). When all sets are in, tap **Finish Workout**.
- **Finishing early:** you can finish at any time. Unfinished sets are recorded as 0 reps and count as a missed session for those lifts. A session with zero sets is discarded instead.
- **Plan:** week-by-week schedule, projected weights, and your logged history. Tap any past session to see its set-by-set detail. The Plan tab opens on the current week.
- **Progress:** personal bests (estimated 1RM and heaviest full session), a lift trend chart (Est. 1RM or working weight), weekly volume, and the full session history.
- **Settings:** training days, rest timer, auto-timer and sound switches, current working weights, units, program start date, backup/restore, erase-all, and the install guide.

### Program rules baked in

| Lift | Workout | Sets × reps | Increase per success | Starting weight |
| --- | --- | --- | --- | --- |
| Squat | A & B | 5 × 5 | +2.5 kg / +5 lb | 20 kg / 45 lb |
| Bench Press | A | 5 × 5 | +2.5 kg / +5 lb | 20 kg / 45 lb |
| Barbell Row | A | 5 × 5 | +2.5 kg / +5 lb | 30 kg / 65 lb |
| Overhead Press | B | 5 × 5 | +2.5 kg / +5 lb | 20 kg / 45 lb |
| Deadlift | B | 1 × 5 | +5 kg / +10 lb | 40 kg / 95 lb |

- Workouts alternate **A → B → A → …** in the order you complete them.
- Hit all reps on all sets → next time that lift goes up by its increment.
- Miss any rep → repeat the same weight next time and add one miss.
- Three misses at the same weight → deload 10% (rounded down to the nearest 2.5 kg / 5 lb), never below the empty bar (20 kg / 45 lb, or the lift's starting weight). The miss count resets after a deload.
- Your selected weekdays create repeating slots. The next session always fills the next unlogged slot, even if you train on a rest day; a slot you never logged stays in history as missed.
- **Weeks** run Monday–Sunday. Week 1 is the week of the first scheduled session on or after your start date, so starting on a rest day doesn't waste a week.

### Your data

Everything is stored in the browser's `localStorage` on that device only — nothing leaves the phone. A Home Screen install keeps its storage separate from Safari tabs, so **do not log workouts in a Safari tab if you have the Home Screen app installed**.

- **Backup & Export** (Settings → Your Data) shares a `forge-5x5-backup-YYYY-MM-DD.json` file (to Files/iCloud/email on iPhone) or downloads/copies it elsewhere.
- **Restore From Backup** loads that file and replaces current data after confirmation.
- **Erase Everything** deletes all sessions, weights and settings and returns to onboarding.
- Erasing Safari website data or deleting the Home Screen icon also deletes the app's data — export a backup before switching phones, reinstalling, or clearing data.

### Switching units

Switching kg ↔ lb converts every stored weight to the nearest 2.5 kg / 5 lb. kg → lb → kg round-trips cleanly for every 2.5 kg value. lb → kg → lb can shift by 5 lb (for example 135 lb → 60 kg → 130 lb) because a 2.5 kg step (5.5 lb) is slightly coarser than a 5 lb step. Weights are rounded as shown wherever they appear; pick the unit you train in and stick with it, and switch only if you really need to.

---

## What's in this folder

```
index.html              App shell, iPhone meta tags and launch screens
manifest.webmanifest    PWA name, colours and icons
sw.js                   Service worker: precaches the whole app for offline use
css/styles.css          Complete stylesheet (black/red design system)
js/app.js               Main controller: state, routing, timers, events, backup
js/program.js           Pure StrongLifts logic: schedule, progression, stats, units
js/store.js             localStorage wrapper
js/ui.js                Shared UI helpers
js/icons.js             Inline SVG icon set
js/views/               Onboarding, Today, Workout, Plan, Progress, Settings, Overlays
assets/fonts/           Bundled Barlow Condensed + Inter (SIL OFL, licences included)
assets/icons/           Favicon, Apple touch icon, 192/512/maskable icons
assets/splash/          iPhone launch screens
tools/asset-render.html HTML source used to render the maskable icon and launch screens
start.command           Serve locally at http://localhost:4173 (macOS)
share.command           Local server + temporary public HTTPS link via Cloudflare quick tunnel (macOS)
```

### Running without the scripts

Any static file server works, for example:

```bash
python3 -m http.server 4173 --bind 127.0.0.1
```

Then open <http://localhost:4173/>. Service-worker offline caching is active on `localhost`, `127.0.0.1` and any `https://` origin (browsers disable it on plain-HTTP network addresses, so a `http://192.168.x.x` link will load the app but not install offline support).

### Testing checklist

The app was checked end-to-end in headless mobile Chrome at 390×844, 375×667 and 360×640:

- Program logic (dates, weeks, scheduling, increments, 3-miss deload, bar floor, units, backups, stats, PRs) — 131 assertions passing.
- Onboarding validation (2-day minimum, adjacent-days and 4+-days warnings, lb/kg, weight steppers, reset to recommended).
- Full workout flow (set logging, missed reps, undo/correction, rest timer +30 s / skip / auto-finish chime + vibration, auto-timer off, sound off, close with 0 sets, close with sets, finish early, reload mid-workout, summary).
- Settings (days, timer, start date clamping, weights stepper and reset, unit round-trips, export download and text fallback, import valid/invalid files, erase everything).
- Seeded 13-session program: Today overdue state, Plan weeks and history, Progress charts, PRs and session history, session detail, plan help, install guide, sharing.
- Offline PWA: service worker activates, all 36 precache entries return 200, app reloads and logs a set with the network disabled, data and fonts come from cache, no console errors.
- No horizontal overflow and no bottom-nav overlap on Today, Plan, Progress, Settings or Workout at 390 px and 360 px widths.

---

## Notes & limits

- This is a **PWA**, not a native App Store app. It behaves like an app (Home Screen icon, full screen, offline, no browser chrome) but cannot be published to the App Store without wrapping it in an Xcode project. The code is plain HTML/CSS/ES modules, so a native wrapper (for example Capacitor) is straightforward later if you want one.
- iOS may reclaim storage of unused websites, but Home Screen apps are treated more like installed apps. Still, export a backup now and then.
- Vibration uses the Web Vibration API, which Safari on iOS does not expose; the chime and visual "Rest complete" state still work. On iOS, the chime respects the ring/silent switch and plays only after you have interacted with the page (which you always have by the time a rest ends).
- **FORGE 5×5** is an independent workout log and is not affiliated with StrongLifts. The official program guide is at [stronglifts.com](https://stronglifts.com/5x5/). This app is a training aid, not medical advice.
