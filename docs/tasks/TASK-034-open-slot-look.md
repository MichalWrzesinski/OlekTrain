# TASK-034 An open slot's button looks like hover

Status: IN REVIEW · Priority: low · Iteration: 3 · Depends on: TASK-033

## Goal and scope

Owner request (2026-12-05): a clicked button (for example while its list of options is open) has a different style from an idle one. Give the clicked button the same effect as `:hover`.

## Acceptance

- A wood button with its list open (`aria-expanded="true"`) keeps the plain wood face, brightened exactly like `:hover` (`brightness(1.09)`), instead of the orange chosen look.
- The orange look stays for what is chosen (`aria-pressed="true"`): the chosen option in an open list and the chosen palette tool once its list is closed. A palette button keeps the hover look while its own list is open, even though opening it picks its item. The sound toggle is unchanged.

## Verification

- E2E „an open slot's button looks like it does under the pointer (TASK-034)” on both projects (on the phone project there is no hover, so it checks the open state itself).

## Report

- Met locally on 2026-12-05.
- Gaps filled by the agent: „clicked” is read as the opened state of a slot button; a chosen palette tool turns orange again once its list closes, because orange marks the item that will be placed.
