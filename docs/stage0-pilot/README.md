# Stage 0 pilot (2026-11-29)

Small accuracy pilot for the "catalog first" rendering approach: four product packshots placed into two room photos with two models, one render each.

| Model | Price per render | Same product | Room preserved |
| --- | --- | --- | --- |
| Seedream 5.5 Edit (`bytedance/seedream/v5.5/edit`) | $0.03 | 8 of 8 | yes, both rooms |
| Nano Banana Pro Edit (`fal-ai/nano-banana-pro/edit`) | $0.15 | 7 of 8 | no (switched to portrait framing with `aspect_ratio: auto`) |

Limits: inputs were generated images, not real catalogue or phone photos; products were deliberately distinctive; only the sofa was compared at full resolution; scale was not checked. The full test with real feed images is still owed.

Decision: start with Seedream 5.5 Edit and always set the output aspect ratio from the uploaded photo.

Files: `pilot-overview.jpg` (inputs and all four renders), `pilot-sofa-detail.jpg` (sofa at full resolution).
