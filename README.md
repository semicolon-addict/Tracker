# WorkTracker

A minimal, ruthless daily routine tracker. Tick off timed tasks, see whether you're ahead of or behind the clock, keep a streak, and get shamed (or hyped) accordingly.

Plain HTML, CSS and JavaScript — no build step, no dependencies. Works offline and installs on your phone's home screen as an app.

## Features

- **Two schedules** — an office-day plan (Mon–Fri) and a weekend plan (Sat–Sun), picked automatically by date.
- **Day score** — each task is worth points; a day counts as *won* at 70%.
- **Ahead / behind the clock** — compares what you've ticked with what should be done by now. Fall behind and the page turns red and the quote turns on you.
- **Lights-out countdown**, day streak, best streak, 7-day average, applications sent.
- **Missed tasks** — a non-negotiable that's an hour past its time is marked *missed*.
- **12-week heatmap** — tap any day to open and backfill it.
- **Logbook** — sleep, Nifty 50 close, one thing learned, market log (paper trades only).
- **Excuse jar** — write down why you skipped something. It stays there.
- **Edit routine** — change times, names, points and which tasks are non-negotiable.
- **User accounts** — create users with a username and password, switch between them, change password, delete a user. Each user sees only their own data.
- **Export / import backup** — one JSON file with everything for the signed-in user.
- **Optional sync** between PC and phone through a free Firebase project — the same username and password then work on every device.

## Run it locally

Double-click `index.html` — it opens and works straight from the folder (data is saved in that browser).

To test the installable-app and offline parts, serve the folder instead:

```bash
cd WorkTracker
python -m http.server 8080
```

Then open http://localhost:8080.

## Host it on GitHub Pages

```bash
cd E:\WorkTracker
git init
git add .
git commit -m "WorkTracker: first version"
git branch -M main
git remote add origin https://github.com/<your-username>/WorkTracker.git
git push -u origin main
```

On GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main`, folder `/ (root)` → Save.**

After a minute it's live at `https://<your-username>.github.io/WorkTracker/`.

> On a free GitHub account, Pages needs a **public** repository, so anyone can read the code — including the routine and quotes in `js/data.js`. Your actual ticks and logs are **not** in the repo: they live in your browser (and in your Firebase project if you turn on sync).

## Use it on your phone

Open the GitHub Pages URL on your phone, then:

- **Android (Chrome):** ⋮ menu → *Add to Home screen* / *Install app*.
- **iPhone (Safari):** Share → *Add to Home Screen*.

It opens full-screen like a normal app and works offline.

## Accounts

The first screen asks you to sign in or create a user. No email, no verification: just a username (3–24 letters, numbers, `.`, `-`, `_`) and a password (6+ characters).

**Without Firebase (default):** accounts live in the browser you created them in.

- Passwords are never stored. Only a salted PBKDF2-SHA256 hash (200,000 rounds) is kept, and sign-in compares hashes.
- Five wrong passwords in a row lock that username for 30 seconds.
- Each user's data is kept separately. Users on the same browser show up as quick-pick buttons on the sign-in screen.
- Anything tracked before accounts existed moves into the first user created on that browser.
- This is a lock on the app, not encryption: someone with access to the computer and the browser's developer tools could still read the saved data. Fine for keeping housemates out of your tracker, not for secrets.

**With Firebase:** the same username and password work on every device, and Firebase checks the password on its servers (see below).

Account settings (sign out, switch user, change password, delete user) are in **Account & backup** at the bottom of the page.

## Turn on PC + phone sync (optional, free)

Without this, each browser keeps its own users and data (use *Export / Import backup* to move data). With it, sign in with the same username and password on both and every tick syncs within seconds.

1. Go to https://console.firebase.google.com → **Create a project** (Google Analytics not needed). The free *Spark* plan is enough.
2. In the project overview click the **Web** icon (`</>`) → register an app (no hosting needed) → copy the `firebaseConfig` object.
3. Paste those values into `js/firebase-config.js`.
4. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable** (leave *Email link* off) **→ Save.** Usernames are turned into addresses like `rugved@users.worktracker.app` behind the scenes; no email is ever sent and nothing needs verifying.
5. **Authentication → Settings → Authorized domains → Add domain →** `<your-username>.github.io`.
6. **Build → Firestore Database → Create database** → pick a location near you (e.g. `asia-south1` Mumbai) → start in **production mode**.
7. Firestore → **Rules** tab → replace everything with the contents of `firestore.rules` → **Publish**. This lets each signed-in user read and write only their own data.
8. Commit and push. Open the site, create your user, then sign in with the same username and password on your phone.

Accounts created in local mode don't carry over to Firebase: create the user again after turning sync on (export a backup first and import it after, if you want to keep your history). Days already saved in that browser for the same username are uploaded the first time you sign in.

The values in `firebase-config.js` are safe to commit — Firebase web config is designed to be public. The security comes from the rules in step 7.

## Customise

- **Default routine and quotes:** `js/data.js`.
- **Per-account changes:** use *Edit routine* in the app — that's saved with your data and overrides `data.js`.
- **Colours and fonts:** variables at the top of `css/styles.css`.
- After changing files that the service worker caches, bump `CACHE` in `sw.js` (e.g. `worktracker-v2`) so phones pick up the new version.

## Project structure

```
WorkTracker/
├── index.html            markup
├── css/styles.css        all styles (light + dark)
├── js/
│   ├── app.js            UI, scoring, streaks, editor, backup
│   ├── data.js           default routine + quotes
│   ├── storage.js        accounts, password hashing, localStorage + optional Firebase sync
│   └── firebase-config.js  paste your Firebase config here
├── sw.js                 offline cache
├── manifest.webmanifest  installable app metadata
├── icons/                app icons
├── firestore.rules       Firestore security rules for sync
└── .nojekyll             tells GitHub Pages to serve files as-is
```

## Data model

Stored in `localStorage` — `worktracker:users` (usernames + password hashes), `worktracker:u:<username>:*` (each user's days and routine) — and in Firestore (when sync is on) under:

```
users/{uid}/days/{YYYYMMDD}   { key, done: {taskId: true}, pct, got, tot, sleep, nifty, learned, market, excuse }
users/{uid}/meta/routine      { weekday: [...], weekend: [...] }
```
