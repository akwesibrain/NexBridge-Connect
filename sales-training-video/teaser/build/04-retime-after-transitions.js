// Text and cards start after each 0.3 s background transition; slide-ins enter from below.
const SLIDE_FROM_BELOW = (3 * Math.PI) / 2;
const clipWindows = {
  'b2/headline': [2.25, 1.75],
  'b3/headline': [4.25, 2.75],
  'b3/card': [4.3, 2.7],
  'b4/headline': [7.25, 2.75],
  'b4/card': [7.3, 2.7],
  'b5/headline': [10.25, 2.75],
  'b5/card': [10.3, 2.7],
  'b6/headline': [13.2, 2.8],
  'b7/logo': [16.1, 3.9]
};
for (const [clipName, [timeOffset, duration]] of Object.entries(clipWindows)) {
  const [clipId] = await engine.design.findByName(clipName);
  await engine.design.setProps(clipId, { playback: { timeOffset, duration } });
}

const slidingClipNames = ['b1/headline', 'b2/headline', 'b3/headline', 'b4/headline', 'b5/headline', 'b6/headline', 'b7/headline', 'b3/card', 'b4/card', 'b5/card'];
for (const clipName of slidingClipNames) {
  const [clipId] = await engine.design.findByName(clipName);
  const { animations } = await engine.design.getProps(clipId, ['animations']);
  const slideIn = animations.in;
  await engine.design.setProps(clipId, {
    animations: { in: { ...slideIn, slide: { ...(slideIn.slide ?? {}), direction: SLIDE_FROM_BELOW } } }
  });
}
const [page] = await engine.design.findByName('teaser');
await engine.design.setProps(page, { playback: { time: 0.6 } });
return { type: 'text', text: 'retimed' };
