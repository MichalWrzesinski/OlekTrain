# TASK-023 Dedication page behind a ? button on the title screen

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-022

## Goal and scope

Owner request (2026-12-05): a button with a question mark in the top right corner of the title screen, in the style of the other buttons. It opens a new page with the dedication „Dla kochanego Olka, prawdziwego małego wojownika. Niech ta gra będzie chwilą oddechu na osłodę szpitalnych dni w walce o nowe serce. Kochamy Cię i jesteśmy z Ciebie bardzo dumni!”, below it „Agata i Michał Wrzesińscy”, and below that „© 2026 webhome”.

## Acceptance

- The title screen has a square wood button **O grze** with a question mark in the top right corner, inside the safe area.
- It opens the `#about` page: the sky with clouds, the logo and the three texts, word for word, on a light wood card.
- The home button in the top left corner or Escape returns to the title screen and focuses the ? button.

## Verification

- E2E `e2e/smoke.spec.ts`: the button sits in the top right corner, the page shows the three texts, Escape and the home button return.
- Manual screenshots in Chromium, desktop and phone landscape.

## Report

- Met locally on 2026-12-05.
- Gaps filled by the agent: the page has a home button to go back (it is a separate page), and the logo above the dedication.
