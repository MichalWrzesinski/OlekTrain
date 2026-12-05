# TASK-027 A palette button picks the item it shows at once

Status: IN REVIEW · Priority: medium · Iteration: 3 · Depends on: TASK-026

## Goal and scope

Owner request (2026-12-05): in **Buduj**, when a palette button shows a track or decoration, clicking the button makes that item active at once; the list still opens in case another item is wanted.

## Acceptance

- Opening a palette slot (`createSlot`'s new `onOpen`) selects the item its button shows: the first item until another is chosen from that list, then the last one chosen.
- The list opens as before; Escape closes it and keeps the selection; a second Escape cancels the tool as before.
- Choosing from the list works as before and becomes the shown item.

## Verification

- E2E `e2e/critical-paths.spec.ts`: the straights button picks the horizontal straight and places it after Escape; the scenery button picks the broadleaf tree last chosen there.

## Report

- Met locally on 2026-12-05.
