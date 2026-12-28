# Habits

A strict, offline habit tracker you can install on your phone's home screen, with a warm look
that follows the time of day: sunrise oranges in the morning (5am–noon), bright daylight in the
afternoon (noon–6pm), and deep navy with amber at night (6pm–5am). Tap the moon button to
keep night mode on all day. It greets you by name (change
it under **Edit**), puts the current part of the day first, and gives a small glow when you
check something off.
Plain HTML, CSS and JavaScript. No frameworks, no backend, no accounts.

**The rule: every habit, every day, for 66 days. Missed days stay missed.**

- **One 66-day round.** All habits share it. Day 1 is the first day you open the app. Every day,
  each habit is either done or missed. Nothing resets, and past days can't be changed.
- **Completion rate.** Your score is the share of habit-days you completed, e.g. 86%. It's always
  on screen, rounded *down* (100% only if you've missed nothing) and colored: green 90%+, amber
  75–89%, red below 75%. Today only counts once you check something off; unchecked habits become
  misses at midnight.
- **Today's checklist** grouped into Morning, Midday and Night. In the last 3 hours before
  midnight, a red "Day locks in …" warning appears if anything is still unchecked.
- **Day strip.** Each habit has a strip of 66 cells: green = done, red = missed, gray = today.
- **Progress screen** (tap the Day X card): overall score, totals, and each habit's strip and %.
- **End of round.** After day 66 you get your results (overall and per habit), they're saved
  under *Past rounds*, and the next 66 days start straight away.
- **Missions.** Habits with a duration start a countdown when tapped and check themselves off
  when time is up. There's no finishing early, only **Give up**. Habits without one check off instantly.
- **Edit** to add, rename, delete, reorder (↑ ↓), move between groups, and set or remove a duration.
  New habits count from the day you add them. Deleting a habit keeps the days it already missed
  in your score, so it can't be used to hide misses.

## How to use it

| You tap… | What happens |
| --- | --- |
| An unchecked habit (no timer) | Checked off for today |
| An unchecked mission (▶) | Countdown starts; it checks itself off when it ends |
| A running mission | **Keep going** or **Give up** (not done) |
| A checked habit | Unchecked (today only), with an **Undo** button for a few seconds |
| The **Day X of 66** card | Progress screen with every habit's record |
| **Edit** | Add / change habits. ↑ ↓ reorder; at the top or bottom of a group they hop into the next group |

## Files

```
habit-tracker/
├── index.html             page structure
├── styles.css             look and feel (light + dark mode)
├── app.js                 all app logic; data saved in localStorage
├── manifest.webmanifest   makes it installable (name, icons, full-screen)
├── sw.js                  service worker: offline support
└── icons/                 home screen icons
```

## Run it locally

The app must be served by a web server (opening `index.html` directly as a file won't
enable offline mode). Python is already on your Mac:

```bash
cd ~/Desktop/habit-tracker
python3 -m http.server 8000
```

Then open <http://localhost:8000> in Chrome or Safari. Press `Ctrl+C` in the terminal to stop.

**Try it on your phone over Wi‑Fi (optional):** with the server running, find your Mac's address
with `ipconfig getifaddr en0` and open `http://THAT-ADDRESS:8000` on your phone (same Wi‑Fi).
This is fine for a quick look, but phones only allow offline mode and proper installing over
**HTTPS**, so use GitHub Pages (below) for the version you actually add to your home screen.

## Host it for free on GitHub Pages

1. Sign in at <https://github.com> (create a free account if needed).
2. Click **+** → **New repository**. Name it e.g. `habits`, set it to **Public**
   (free Pages hosting needs a public repo), and click **Create repository**.
3. Upload the files, either way works:
   - **In the browser:** on the new repo page click **uploading an existing file**, then drag
     *everything inside* the `habit-tracker` folder (including the `icons` folder) into the page
     and click **Commit changes**. `index.html` must end up at the top level of the repo.
   - **With git:**
     ```bash
     cd ~/Desktop/habit-tracker
     git init -b main
     git add .
     git commit -m "Habit tracker PWA"
     git remote add origin https://github.com/YOUR-USERNAME/habits.git
     git push -u origin main
     ```
4. In the repo, go to **Settings → Pages**. Under *Build and deployment*, set **Source** to
   **Deploy from a branch**, choose **main** and **/ (root)**, then **Save**.
5. Wait a minute or two. Your app will be live at
   `https://YOUR-USERNAME.github.io/habits/` (the Pages settings screen shows the link).

All paths in the app are relative, so it works fine inside the `/habits/` sub-folder.

## Add it to your home screen

**iPhone (Safari):** open your GitHub Pages link in **Safari** → tap **Share** (the square with
an arrow) → **Add to Home Screen** → **Add**. Open it from the new icon. It runs full-screen
with no browser bars.

**Android (Chrome):** open the link in Chrome → tap **⋮** → **Add to Home screen** (or
**Install app**) → **Install**.

Open the app once while online so it can save itself for offline use. After that it works with
no connection.

## iPhone timer (optional)

Web apps can't set the iPhone's Clock timer themselves, so missions can hand their length to a
one-action Shortcut. Then a real Clock timer rings when the mission ends, even with the phone
locked or the app closed.

1. Open the **Shortcuts** app and tap **+**.
2. Tap the name at the top, choose **Rename**, and name it exactly **Habit Timer**.
3. Search actions for **Start Timer** and add it.
4. In "Start timer for 30 minutes", tap **30** and pick **Shortcut Input**. Leave it on minutes.
5. Tap **Done**.
6. In Habits, tap **Edit** and turn on **iPhone timer**.

Starting a mission now flips to Shortcuts for a moment to start the timer. Tap **◀** in the
top-left corner to go back. The first time, iPhone may ask to allow opening Shortcuts.
**Give up** doesn't cancel the Clock timer; stop it from the Lock Screen or the Clock app.

## Updating the app

Edit the files, then commit and push:

```bash
cd ~/Desktop/habit-tracker
git add -A
git commit -m "Describe the change"
git push
```

GitHub Pages republishes in about a minute. The installed app checks for changes every time
you open it or switch back to it. If any file changed, it downloads all of them and reloads
into the new version on its own, after you finish anything you're typing or any open sheet.
There's no version number to bump. If you add a new file, also list it in `FILES` in `sw.js`.

**Saved data is migrated, never thrown away.** The saved data has a version (`DATA_VERSION` in
`app.js`). When the format changes, bump it and add a step to `MIGRATIONS` that converts the
old format to the new one. Before migrating, the app copies the old data to
`habits.v1.backup-v<old version>` in localStorage, so progress can always be recovered.

## Good to know

- **Your data stays on the device.** It's stored in the browser's localStorage, with no account
  or server. On iPhone, the home screen app has its *own* storage, separate from Safari, so use
  the app from the home screen icon. Removing the icon or clearing website data erases your
  habits.
- **Timers survive locking the phone.** A mission stores its end time, not a running clock. If
  it finishes while the phone is locked or the app is closed, you'll see it checked off when you
  reopen the app.
- **Sound and vibration only play if the app is open on screen** when the mission ends
  (unless the iPhone timer above is on). Web apps
  can't run in the background or schedule alerts. On iPhone, the chime is silenced when the
  ringer switch is on silent, and iPhones don't allow vibration from web apps (Android does).
- **Missions that run past midnight** count for the day they were started.
- The day locks at **local midnight** on your phone.
- **If you stop using the app** for a whole round, it doesn't log a 0% round; a new round
  starts the next time you open it.
