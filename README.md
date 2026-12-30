# Habits

A strict, offline habit tracker you can install on your phone's home screen, with a warm look
that follows the time of day: sunrise oranges in the morning (5am–noon), bright daylight in the
afternoon (noon–6pm), and deep navy with amber at night (6pm–5am). Tap the moon button to
keep night mode on all day. It greets you by name (change
it under **Edit**), puts the current part of the day first, and gives a small glow when you
check something off.
Plain HTML, CSS and JavaScript. No frameworks, no backend, no accounts.

**The rule: each habit gets 66 days. Missed days stay missed; they only lower its %.**

- **Scheduled days.** Each habit is due on the weekdays you pick (every day by default) and only
  shows on Today on those days. Unscheduled days never count as misses. Changing a habit's days
  applies from today on; past days keep the schedule they had.
- **Your own 66 days per habit.** Each habit's 66-day window starts the day it was added.
  Its completion % = days completed ÷ days scheduled so far, rounded *down* (100% only if you've
  missed nothing) and colored: green 90%+, amber 75–89%, red below 75%. Today only counts once
  it's checked; unchecked habits become misses when the day ends at 5am. Nothing ever resets.
- **Built.** When a habit's 66 days end at 90% or better, it's marked **Built ✓**. Below that,
  you see the final % and can start a new 66 days (right away, or later from Progress).
- **Gym** is a 60-minute mission on Mon, Tue, Thu and Fri. On Saturday and Sunday, if a session
  that week was missed, an optional **Makeup** shows up; finishing it counts as the missed session.
- **Workout log.** Tapping Gym starts the mission and opens that day's session (Mon Upper A,
  Tue Lower A, Thu Upper B, Fri Lower B; a makeup opens the session that was missed), with the
  mission countdown on top. Exercises are straight sets (one at a time) unless they're in one of
  the few supersets, which share a card. Each set gets pounds and reps, with what you did for
  that set last time beside it. ✓ logs the set (empty boxes take the gray numbers shown in them)
  and starts a rest countdown: 1:30 after a straight set, 1:00 after each round of a superset
  (once both exercises have that set logged), and 2:30 for Back squat, Trap bar deadlift, Bench
  press and Overhead press. When every set hit the top of its range last time, the exercise
  shows **↑ Add 5 lb** (upper body) or **↑ Add 5–10 lb** (lower body). **Finish workout** checks
  Gym off even with time left.
- **Swaps.** When the equipment's taken, **Swap** on an exercise picks one of its saved
  alternatives (or a new one) for today. The sets are saved under the original exercise, and
  "Last" and the add-weight note compare it with the last time you did that same alternative.
- **Weigh in** (Morning) opens a quick input for your weight in pounds; saving checks it off.
- **Protein** sits at the top of Today: a bar filling toward your daily target (150 g, change it
  under **Edit**). Tap **+20g**, **+30g**, **+45g** or **Custom**; **Undo** takes back the last
  amount. Reaching the target gets the same glow and check as finishing a habit. It starts at
  zero every day. No food logging, just grams.
- **Today's checklist** grouped into Morning, Midday and Night. From 9pm, a red "Day locks in …"
  warning counts down to 5am if anything due today is still unchecked.
- **The day ends at 5am**, not midnight, so a late night still counts for the day before
  (checked off at 1am, it's still yesterday's).
- **Yesterday.** Anything due yesterday that wasn't checked off is listed at the bottom of Today,
  marked **Missed**. If you did it, tap it to check it off for yesterday (a mission doesn't
  re-run its timer; Gym opens yesterday's workout; Weigh in asks for yesterday's weight). Only
  one day back, so it stays strict.
- **Progress tab:** this week's average weight, the change from last week's average, a line chart
  of weekly averages, how many days this week you hit your protein target (with your average on
  the days you logged any), the top set over time for Bench press, Back squat, Overhead press and Trap
  bar deadlift, and each habit's 66-day % with its day strip (green = done, red = missed,
  faded = not scheduled).
- **Missions.** Habits with a duration start a countdown when tapped and check themselves off
  when time is up. There's no finishing early, only **Give up**. A finished mission needs a second
  tap to uncheck. Habits without a duration check off instantly.
- **Edit** to add, rename, delete, reorder (↑ ↓), move between groups, pick days, and set or remove
  a duration. Under **Gym program**, open a session to add, rename, remove or reorder exercises
  and change sets, rep ranges, rest, swaps and supersets.

## How to use it

| You tap… | What happens |
| --- | --- |
| An unchecked habit (no timer) | Checked off for today |
| An unchecked mission (▶) | Countdown starts; it checks itself off when it ends |
| A running mission | **Keep going** or **Give up** (not done) |
| A checked habit | Unchecked (today only), with an **Undo** button for a few seconds. Missions ask for a second tap first |
| **Weigh in** | Enter today's weight; saving checks it off. Tap again to change or remove it |
| **+20g / +30g / +45g / Custom** (Protein) | Adds to today's protein. **Undo** removes the last one |
| A habit under **Yesterday** | Checked off for yesterday (no timer). Gym opens yesterday's workout; Weigh in asks for yesterday's weight. Tap again to uncheck, with **Undo** |
| A **Makeup** (weekends) | Starts the makeup mission; when it ends, the missed session counts as done |
| **Gym** | Starts the 60-minute mission and opens the workout. **Close** leaves it running; tap Gym again to come back |
| ✓ next to a set | Logs it and starts the rest countdown. Tap a logged ✓ again to undo it |
| **Swap** (workout) | Do a saved alternative today, or type a new one (it's saved for next time) |
| **Finish workout** | Gym is done for the day, with an **Undo** button for a few seconds |
| **Give up** / **Uncheck** (workout) | Stops the mission, or unchecks a finished Gym. Takes a second tap; logged sets stay |
| **Today / Progress** (bottom) | Switch between the checklist and your progress |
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
- **Missions that run past 5am** count for the day they were started.
- The day locks at **5am local time** on your phone.
- **Weights stay on the phone** with the rest of your data. Progress shows weekly averages,
  not daily numbers.
- **Workouts are saved per day** and keep their exercise names, so renaming or removing an
  exercise in the program never erases what you logged. The main-lift chart finds lifts by name,
  and leaves out days the lift was swapped for something else.
- **The rest chime** only plays while the app is open on screen, like the mission chime.
- **Each day keeps the protein target it had**, so changing the target only affects today on.
