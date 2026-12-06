# TASK-045 Icons without the bottom strip

Status: IN REVIEW · Priority: medium · Iteration: 4 · Depends on: TASK-044

## Goal and scope

Owner request (2026-12-06): the app icons show a faint horizontal strip near the bottom that does not fit; remove it.

## Acceptance

- The translucent strip is gone from the button icon (SVG favicon, ICO, PWA 192/512) and from the full-bleed icons (Apple, maskable, 1024 px sources); nothing else changes.

## Verification

- Icons regenerated with `npm run icons`; preview of every variant checked; PWA e2e passes.

## Report

- Met locally on 2026-12-06.
