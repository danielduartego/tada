# TASK-005: Admin: kids, routine, schedule, cartoons and location

Status: done
Deploy: auto
Spec: docs/SPEC.md "Screens" (Admin), Build plan Phase 7; docs/design/DESIGN.md (colours, icons); packages/shared types

Goal: Daniel sets up his real family from his phone, with no seed data, and the TV updates live. Replace the "Kids, routine, schedule and the other settings come in a later update." text in `apps/admin/src/App.tsx` with real pages.

## Layout and look

- Mobile-first, works one-handed on a phone and fine on a laptop.
- Use the TaDa look from DESIGN.md (dark navy, Fredoka headings, Nunito body, rounded cards), adapted for a phone: body text at least 16px, touch targets at least 44px.
- Navigation: a bottom tab bar on phones and a side menu on wide screens, with **Kids, Routine, Schedule, Cartoons, Family, TVs** (TVs is the existing Devices page).
- Every change saves on its own (no global Save button), shows "Saved", and appears on the TV within a second or two. Show a clear error if a write fails.
- Empty states guide first-time setup: if there are no kids, open on Kids with "Add your first kid".

## Pages

**Kids**
- List in order with avatar circle (kid colour plus initial), name and age.
- Add or edit: name, birthday (date picker), colour from the 4 kid colours in DESIGN.md (the next unused one by default).
- Reorder (up and down buttons are fine; drag is optional) and delete with a confirm that says today's progress for that kid is removed too.
- Avatar stays the initial for now; photo upload comes later.

**Routine**
- The shared task list, in order: icon, label, on/off switch (`active`).
- Add or edit: label and an icon picker showing every icon in `TASK_ICONS` drawn with the same SVGs as the TV (move the icon set into `packages/shared` or a shared UI file so both apps draw identical icons).
- Reorder, and delete with confirm.
- Show a hint: "Tasks with a built-in voice: Potty, Get dressed, Breakfast, Brush teeth." Custom audio upload is a later task.
- Keep a soft limit message above 6 active tasks: "Little kids do best with 4 to 6 tasks."

**Schedule**
- One row per weekday: on or off; leave time; destination (default "School" on weekdays).
- Morning window start and end.
- A "Copy Monday to all weekdays" shortcut.
- Writes `settings.leaveTimes`, `settings.destinations` and `settings.morningWindow`. Turning a day off removes it from both maps.

**Cartoons**
- Minutes per day (5 to 60, step 5) and the unlock rule: "When both kids finish" or "When each kid finishes" (wording from the number of kids).
- Video list: paste a YouTube link or ID; extract the ID from `youtube.com/watch?v=`, `youtu.be/`, `/shorts/` and playlist links; show the thumbnail (`https://i.ytimg.com/vi/<id>/mqdefault.jpg`) and an editable title; reorder and delete. Invalid links get a friendly error.

**Family**
- Family name and timezone (keep the existing picker).
- Location: a city search using the Open-Meteo geocoding API (`https://geocoding-api.open-meteo.com/v1/search?name=…&count=5`), pick one, and save `location {lat, lon, label}` (label like "Kingston, ON").
- Show the signed-in parent's email and a Sign out button.

## Rules and data

- Rules already let parents write kids, tasks, videos and family updates. Tighten validation where cheap and test it: kid `name` non-empty string up to 30 characters, `color` a hex string; task `label` up to 24 characters and `icon` in `TASK_ICONS`; video `youtubeId` 11 characters of `[A-Za-z0-9_-]`; `settings.cartoonMinutes` between 5 and 60. TVs still can't write any of these.
- Deleting a kid also removes their entry from today's day doc (in the same batch).
- New docs get `order` = last + 1.

## Done when

- `npm run check && npm run build` pass; new tests for YouTube ID parsing, icon parity (admin and TV draw the same set), the new rule validations, and settings writers (day on/off, copy Monday).
- Browser run on emulators at phone size (390×844) and laptop size: start from an empty family, add 2 kids, 4 tasks, a Mon–Fri schedule, 2 videos and a location; the TV (in another tab) updates live at each step.
- Screenshots in `docs/reports/TASK-005/` of each page at phone size.
- Shipped per the README.
