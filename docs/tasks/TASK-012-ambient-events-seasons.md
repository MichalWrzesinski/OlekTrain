# TASK-012 Random events in Jedź, summer and winter

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-010

## Goal and scope

Owner request (2026-12-05): make Jedź livelier with random events, items 1–5 from the agent's proposal:

1. a hot-air balloon;
2. a flock of birds;
3. an animal by the line;
4. a plane with a banner;
5. butterflies.

Every entry into Jedź is also summer or winter at random: green or white grass and trees. In winter the girl wears a blue coat and a red hat with a pompom.

## Acceptance

- Events (OT-13):
  - One event at a time. The first comes 3–6 s after entering Jedź; the next follows 6–14 s after the previous one ends. Never the same event twice in a row.
  - Balloon: striped, drifts across the far sky in about 26 s, gently bobbing and turning.
  - Birds: a V of seven birds with flapping wings, crossing in about 10 s.
  - Hare: sits on a free cell next to a track (not the girl's cell). It bounds away when the locomotive comes within 1.8 cells, or after 14 s. It is white in winter.
  - Plane: a red plane towing a „Brawo maszynisto!” banner that reads left to right.
  - Butterflies: five coloured butterflies round a broadleaf tree (or a free cell) for 15 s. Summer only.
  - Events stay clear of the top toolbar in the overview.
  - They never touch the simulation and do not start with reduced motion. Leaving Jedź clears them.
- Seasons (OT-14):
  - Each entry into Jedź is summer or winter with equal chance; Buduj is always summer.
  - Winter: white meadow and rim, white foliage on every pine and broadleaf tree.
  - Winter girl: a blue knee-length coat with long sleeves and gold buttons, and a red knitted hat with a cuff and a white pompom that covers the fringe.

## Verification

- Unit tests `src/game/ambient.test.ts`:
  - first-event and gap timing; no repeats;
  - every event kind appears in summer, and no butterflies in winter;
  - season balance;
  - hare and butterfly cells, including the hare's clearance from the locomotive;
  - a skipped event is replaced at once.
- E2E `e2e/critical-paths.spec.ts`:
  - the season in Jedź is summer or winter, and Buduj is summer;
  - an event appears, and leaving Jedź clears it;
  - with the smokeless electric locomotive at rest, events still come.
- Manual check in Chromium at 1280 × 720 of every event and of winter, using a temporary trigger (not committed), plus the winter girl from the front, side and back.

## Report

- Met locally on 2026-12-05 (macOS, Chromium): 76 unit tests, 40 E2E.
- Changes after the independent review:
  - Between events the Jedź loop stops, and a timer restarts it when the next event is due. Before, it rendered non-stop for the whole session.
  - With the electric locomotive, the first version of the timer never woke the events. The wait that passed is now credited on restart, and an E2E test covers this.
  - The hare keeps 2.5 units from the locomotive, and another event comes when it has no cell.
  - Butterflies avoid the girl's cell.
  - Turning on reduced motion mid-session stops events.
  - The balloon grows in and shrinks out.
- The hidden Browser pane throttles animation frames, so events were stepped by hand for the screenshots.
- Event timers use real time capped at 0.5 s per frame (the train keeps 0.1 s). With the tighter cap, events lagged several-fold under software WebGL.
- The reduced-motion E2E also times out on `main` when four workers share the CPU. The slow E2E tests now double the configured timeout (60 s locally, 180 s in CI). A fixed 60 s had cut the CI budget below its default of 90 s, which made the first-person test fail in CI.
- Gaps filled by the agent:
  - the animal is a hare;
  - the banner text is „Brawo maszynisto!”;
  - the pompom is white;
  - butterflies only in summer;
  - Buduj stays summer;
  - seasons are 50/50.
