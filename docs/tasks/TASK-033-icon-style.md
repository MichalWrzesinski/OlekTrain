# TASK-033 One icon style across the interface

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-032

## Goal and scope

Owner request (2026-12-05): the locomotive and wagon icons in Buduj have nice colours, style and a light outline. Apply the same style to the other graphic icons so they look consistent.

## Acceptance

- Redrawn in that style (colour fills, a darker outline of the same hue, light highlights): home (red roof, warm walls, blue door), **Losuj** (a yellow and a blue arrow crossing), **Wyczyść** (a green bin), **O grze** (a white question mark on a blue badge), the sound speaker (amber, with blue waves or a red cross) and the winter snowflake (light blue with a dark outline).
- Icons already in that style are unchanged: the vehicles, tracks, scenery, **Jedź**, **Buduj**, the sun, the map and the steering wheel. The round driving lamps keep their own lamp style.
- Accessible names, tooltips and sizes are unchanged.

## Verification

- `npm run check`; E2E suites unchanged and passing.
- Manual screenshots in Chromium of the title screen, the Buduj top bar, the season slot and the Jedź camera and sound buttons.

## Report

- Met locally on 2026-12-05.
- Gaps filled by the agent: which icons were out of style was judged from screenshots; the station palette icons, the hammer and the steering wheel were judged close enough.
