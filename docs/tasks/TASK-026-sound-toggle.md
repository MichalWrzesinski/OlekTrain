# TASK-026 Sound on/off button next to the camera slot

Status: IN REVIEW · Priority: low · Iteration: 3 · Depends on: TASK-025

## Goal and scope

Owner request (2026-12-05): next to the camera option add a button with a speaker icon. When sound is on the icon is a normal speaker; a click switches it off and shows the speaker crossed out. No drop-down. It is not wired to anything yet, because sound effects come later.

## Acceptance

- In **Jedź**, a square wood button **Dźwięk** sits right of the camera slot, in the same row and size.
- One click toggles `state.sound` (on by default for the app run): `aria-pressed` true/false, title „Dźwięk włączony” / „Dźwięk wyłączony”, and a spoken status.
- On: a speaker with sound waves. Off: the speaker with an × and a red diagonal line. The button keeps the plain wood look in both states.
- Nothing reads `state.sound` yet.

## Verification

- E2E `e2e/critical-paths.spec.ts`: position next to the camera slot, toggling both ways, no options.
- Manual screenshots of both states in Chromium.

## Report

- Met locally on 2026-12-05.
- Gaps filled by the agent: the choice is kept for the app run only, like the camera mode.
