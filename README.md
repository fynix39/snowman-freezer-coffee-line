# He Brought His Own Freezer to the Coffee Line

[![make.fun bounty](https://make.fun/badge/u-gemsen-one-image-a-snowman-waiting-in-line-for-hot-f65a6588.svg)](https://make.fun/bounty/u-gemsen-one-image-a-snowman-waiting-in-line-for-hot-f65a6588)
[![rank](https://make.fun/badge/u-gemsen-one-image-a-snowman-waiting-in-line-for-hot-f65a6588/fynix39/snowman-freezer-coffee-line/rank.svg)](https://make.fun/bounty/u-gemsen-one-image-a-snowman-waiting-in-line-for-hot-f65a6588)
[![reward](https://make.fun/badge/u-gemsen-one-image-a-snowman-waiting-in-line-for-hot-f65a6588/fynix39/snowman-freezer-coffee-line/reward.svg)](https://make.fun/bounty/u-gemsen-one-image-a-snowman-waiting-in-line-for-hot-f65a6588)

A snowman patiently queues for hot coffee from waist-deep inside his own
wheeled chest freezer — lid open, icicles on the rim, cold vapour curling
out, empty cup held up hopefully, coffee money clutched in his other twig
hand. Two humans wait ahead of him at the warm, steaming coffee counter.

One clear comic idea, no text: he brought his own cold so the long line
cannot melt him.

## How it works

`main.ts` (Node standard library only, `node:` imports) contains a
hand-written supersampling rasterizer (flat storybook shapes: discs,
ellipses, polygons, capsules, arcs, steam/vapour wisps) and a hand-written
PNG encoder. It writes a deterministic 1024x1024 `entry.png` (mode 0644)
to `$MAKEFUN_OUTPUT_DIR`.

```sh
MAKEFUN_OUTPUT_DIR=/output node main.ts
```
