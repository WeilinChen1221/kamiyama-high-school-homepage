# Kamiyama High School · Kanya Festival

A recreation of the school and festival homepages in *Hyouka*. Run `npm start` with Node.js 20 or newer. Open http://localhost:3000 for the festival or http://localhost:3000/school.html for the school entrance. On the school page, hovering the hanging sign changes the cursor to a hand and starts the swing. Moving away returns the sign to rest. Clicking or tapping it opens the festival.

The festival title plays once, then holds the one-day countdown from episode 12. Reduced-motion mode displays the matching still. The camera scrolls while the title is forming, so the header combines the last complete view of the letters with the later countdown. The emblem in the upper-right corner links back to the school homepage. Menu labels whose destinations are unseen in the clips remain visible on the homepage.

## Checks

Run `npm install`, `npx playwright install chromium`, then `npm test`. To use an existing Chromium executable, set `CHROMIUM_PATH`.

## Assets

The server uses the images and clips in `public/assets/`. To regenerate them, install FFmpeg, place the supplied episode 12 M2TS in the project root under its original filename, and run `npm run assets`.
