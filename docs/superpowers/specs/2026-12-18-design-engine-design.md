# Design engine, stage 4: short design

Dec 18, 2026 · built on the owner's instruction "действай до края" (go to the end, skip what needs my approval for now). The scope below is my call, recorded for the owner to check.

## Intent

The specs name stage 4 only as "variations, multi-room generation and the live
budget panel". The customer should see, on every picture, whether its pieces
fit the budget they set, and should get another take on the same room without
retyping the brief.

## What is built

1. **Budget line on each result.** When the message was sent with a budget,
   the result shows the total against that budget: "Within your budget of
   €2,000.00 · €340.00 left" or "€120.00 over your budget of €2,000.00".
   Arithmetic is in integer minor units. The line says the total covers the
   listed pieces only, without delivery: the render event carries no delivery
   costs, and none are invented.
2. **Make a variation.** The latest result has a "Make a variation" button. It
   sends a fixed message asking for different pieces in the same room, with
   the same brief, budget and photo. It counts as one design, like any
   message; for a paid project it uses one of the project's designs.

## Approaches considered

- *Packages panel from the budget engine (`/api/budget/packages`).* Rejected
  for now: every country is still "not covered", so the routes answer 422 in
  every market; a panel would show nothing. It comes when a market is covered.
- *Several pictures per request (three variations at once).* Rejected: each
  picture is a paid generation and a design used; one click per variation keeps
  the customer in control of what they spend.
- *Variation as a button that sends a message* (chosen): no new endpoint, the
  same limits and counting as today.

## Multi-room

Stage 3 already lets a Complete Home customer pick or name the room each
design is for, and the project page lists the rooms and the home list. Nothing
more is added here.

## Non-goals

Delivery costs, price monitoring, any change to payments or limits.
