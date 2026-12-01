# Design pass 2

Capture: responsive screenshots at seven viewports (`docs/screens/qa/`) and `docs/proof/responsive.json`.

What it showed and what changed is recorded in this file after the responsive run (see the proof file for each viewport result).

## Result

The first responsive run (seven viewports, six pages, 42 checks) found no horizontal scroll and no overlap between the headline and the hero photograph. It found one control per page under 44px on touch sizes: the navbar Connect button, which the unlayered button style showed on phones at 36px. It is now hidden below 640px and 44px tall above it. The rerun result is in `docs/proof/responsive.json`.
