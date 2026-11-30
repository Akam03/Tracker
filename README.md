# Daily Tracker

A simple, private daily goal and gratitude tracker. It's plain HTML, CSS and JavaScript, with no build step and no backend.

## Daily flow
1. **The night before:** open tomorrow (→ or the "Plan tomorrow" nudge) and write your goals. Star up to 3 as your **Big 3**.
2. **End of day:** mark each goal **Done / Partial / Missed** and click **Move unfinished to next day**.
3. Write **3 things you're grateful for**, rate your mood and energy, and note your biggest win and one lesson.

## Features
- Monthly calendar colored by completion %, with a ♥ on days where all 3 gratitudes are written
- Big 3 priorities, categories, double-click to edit a goal
- Carry over unfinished goals, which are tagged "carried over"
- Streaks (planning and gratitude), 30-day completion rate, last-7-days chart, completion by category
- "A gratitude from the past" brings back an old entry
- Time-aware nudges (morning: set goals; evening: review, gratitude, plan tomorrow)
- Dark mode, mobile layout, keyboard shortcuts: `←` / `→` change the day, `T` jumps to today, `N` starts a new goal
- Export / Import a JSON backup

## Running it
Open `index.html` in a browser, or host it free with GitHub Pages (Settings → Pages → deploy from branch).

Data is stored in your browser's `localStorage`, so it stays on that one device and browser. Use **Export** regularly to keep a backup, and **Import** to move to another device.

## Email reminders
A scheduled GitHub Actions job (`.github/workflows/reminders.yml`) emails you every evening (India time):
- **~7:57 PM:** review today and write your gratitudes
- **~9:57 PM:** plan tomorrow's goals

GitHub can delay scheduled runs by several minutes, and occasionally longer.

### Setup (one time)
1. Turn on 2-Step Verification for your Google account, then create an **App Password** at https://myaccount.google.com/apppasswords.
2. In this repo, go to **Settings → Secrets and variables → Actions** and add these **secrets**:
   - `GMAIL_ADDRESS`: the Gmail address that sends the emails
   - `GMAIL_APP_PASSWORD`: the 16-character app password
   - `REMINDER_TO` (optional): where to send the emails, if not the same address
3. (Optional) Under the **Variables** tab, add `TRACKER_URL` with your tracker's link. The emails will then include it.
4. Test it: go to **Actions → Daily reminders → Run workflow** and pick `review` or `plan`.

To change the times, edit the `cron` lines in the workflow. They use UTC, which is IST minus 5:30. If you change the second one, also update the matching string in the `KIND:` line.
GitHub turns off scheduled workflows in public repos after 60 days without any commits. If the emails stop, re-enable the workflow from the Actions tab.
