# TASK-054 Snow and rain, fliers in sight, sheep pen

Status: IN REVIEW · Priority: medium · Iteration: 4 · Depends on: TASK-053

## Goal and scope

Owner request (2026-12-06), four points:

1. Winter: snowfall as a 2D effect over the view, under the controls; 10 s of snow, then a 20 s break.
2. Summer: rain the same way, 10 s, far less often (about every 60 s).
3. The fliers (plane, Santa, balloon, birds) were hard to see: in Cała mapa and Śledzenie they passed above the view. They must cross the screen visibly.
4. A new scenery item like the house or the trees: a small pen with sheep, 2 × 2.

Follow-up (2026-12-06, after the first version merged):

5. Śledzenie: the fliers must not move along with the train; they keep their route, only low enough to show in the close-up, at least in part.
6. The pen's gate closed; simpler sheep (a round body, head and legs) moving gently.
7. The sheep bleat as the train passes a pen (`sheep.wav`), at most once every 4 s for all pens together, like the girl's greeting.
8. The ready maps updated from the owner's pictures: new trees, houses and sheep pens.

## Acceptance

- OT-15: snow in winter (10 s on, 20 s off, first after 4 s) and rain in summer (10 s about once a minute, first after 20 s) fall over the 3D view in every camera, under every control, never in the pointer's way; each fall builds up and dies away; none in Buduj or with reduced motion.
- OT-13: the balloon, birds, plane and sleigh cross the upper part of the screen in Cała mapa and Śledzenie (moving or not) as in the overview, a little lower and larger, in front of the island; the cab view is unchanged; butterflies stay at their tree.
- OT-04/OT-05: **Zagroda z owcami** in the **Drzewa i dworce** palette, 2 × 2: a fence with an open gate, five sheep and a hay rack, white sheep in both seasons.

- Follow-up: Śledzenie fliers on a fixed low route over the locomotive's row; closed gate, simple animated sheep; one bleat per pass, 4 s cooldown across pens; Dwie pętle, Mijanki z łącznikami and Serpentyny as in the pictures.

## Verification

- Unit: `WeatherClock` timings and fades; sky carrier keeps the flier's screen place, lower by `SKY_DROP`, `SKY_GROWTH` larger, above the ground, for a close-up and for Cała mapa; the cab leaves the sky alone; catalogue lists the pen.
- Browser: snow shows in winter and the layer sits under the controls, cleared in Buduj; a plane crosses the middle of the screen in sight in Cała mapa and Śledzenie; the pen covers 2 × 2 cells. Checked by eye in the preview: snow, rain, the sleigh in Cała mapa, the plane over the close-up, the pen in both modes.

- Follow-up: unit tests for the low route, the flock's motion, the bleat gate and the ready maps; a browser test for a pass by a pen (one bleat, sheep moving inside the fence). Maps and sheep checked by eye in the preview.

## Report

- Met locally on 2026-12-06.
