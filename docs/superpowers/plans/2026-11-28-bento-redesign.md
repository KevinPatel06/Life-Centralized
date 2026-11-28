# Bento Redesign Implementation Plan

**Goal:** Move the app to the Bento look the owner picked. Make Week easy to scan for free days and able to show past weeks, with a plans-only Month view. Fold Notes into a calmer Priorities tab.

**Spec:** `docs/superpowers/specs/2026-11-02-life-centralized-design.md` §12. Mockups: the private canvas, page "Round 3 · Your picks".

## Global Constraints
- No personal data in code, tests or docs: the repo is public. Mockup data stays on the canvas.
- Today keeps its anti-goals: no countdowns and no goal pills.
- Month shows plans only (app plans, standing plans, kept iPhone events, birthdays) and never routine.
- Past weeks are read-only. Ticks and check-ins keep their current-week rules.
- Old data and backups keep loading. Extra settings keys are ignored. `Note.kept` is optional.

## Tasks
- [x] **Look:** add DM Sans (`npx expo install @expo-google-fonts/dm-sans`) and remove Fredoka and Lexend. `theme.ts` gets LIGHT and DARK Bento tokens, plan tints and `planTint()`. Retire the background and card settings. Add the kit pieces `Tile`, `Segmented` and `RoundButton`, and make ticks round.
- [x] **Tabs:** Today · Priorities · + · Week · Settings. Move `settings.tsx` into `(tabs)`. Notes becomes the stack screen `/notes`. Add the `/day/[date]` sheet.
- [x] **Week data (`domain/week.ts`):**
  - `minWeekOffset` (oldest saved day), a past / current / future kind, and per-day `free`, `routine` line and `status` from the check-in.
  - Past days read iPhone events from snapshots.
  - Week summary (free days or recap), and goals from saved week records for past weeks.
  - `buildDay`, `dayCards`, `buildMonth`, `minMonthOffset` and `nextFreeWeekend`.
- [x] **Format:** `weekTitle` for past weeks ("Last week", "3 weeks ago"), plus `dateSpan`, `monthName` and `listJoin`.
- [x] **Notes:** `kept`, `keepNote`, `unkeepNote`, `editNote` and `savedNotes(query)`. `inboxNotes` leaves out kept notes.
- [x] **Priorities:** `PriorityRow.detail`, one line per row (due or overdue, planned, in progress, starts, due later).
- [x] **Screens:**
  - Today as tiles.
  - Week list and Month.
  - The day sheet.
  - Priorities with To sort, Now and Soon, and the shelves.
  - Notes with search and the Saved / On tasks & plans tabs.
  - Settings with the dark-look switch.
- [x] **Tests:**
  - History offsets, past-day status and routine lines, the recap, free days, the day sheet, month rows and dots, and the next free weekend.
  - Kept notes and the priority detail line.
  - Theme tokens and the new format helpers.
- [ ] **On the phone:** build the IPA through CI and check Today, Week (go back a week, switch to Month), Priorities (sort a thought both ways) and Notes (search, edit).
