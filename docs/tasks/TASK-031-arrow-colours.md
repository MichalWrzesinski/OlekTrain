# TASK-031 Orange idle arrows and darker disabled turnout arrows

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-030

## Goal and scope

Owner request (2026-12-05): dim the turnout arrows further while the turnout buttons are disabled. The arrow of a direction or turnout way that is not chosen is white; make it orange (the symbol only), for the turnout buttons and the direction arrows alike.

## Acceptance

- The arrow symbol of an unlit direction lamp or turnout button is orange on the dark lens; a lit lamp keeps its dark symbol on the orange glow; **GO** is unchanged.
- Disabled turnout buttons stay fully opaque and their arrows fade to 30% opacity (was 50%).
- OT-08 and OT-10 describe both.

## Verification

- E2E turnout test (CP-003): the unchosen turnout way and the unchosen direction arrow are orange; disabled buttons are opaque with arrows at 0.3.

## Report

- Met locally on 2026-12-05.
