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
