// 20 s vertical teaser: one Video-mode page, one track per layer, cuts on the 120 BPM grid.
const PAGE_WIDTH = 1080;
const PAGE_HEIGHT = 1920;
const SIDE_MARGIN = 96;
const TEXT_COLUMN_WIDTH = PAGE_WIDTH - SIDE_MARGIN * 2;
const TOTAL_DURATION = 20;
const TRANSITION_DURATION = 0.3;

const NIGHT = { r: 7 / 255, g: 29 / 255, b: 26 / 255, a: 1 };
const TEAL = { r: 23 / 255, g: 134 / 255, b: 113 / 255, a: 1 };
const GOLD = { r: 233 / 255, g: 165 / 255, b: 44 / 255, a: 1 };
const CREAM = { r: 0.97, g: 0.96, b: 0.92, a: 1 };
const MINT = { r: 0.62, g: 0.86, b: 0.79, a: 1 };

const DISPLAY_FONT = { family: 'Bricolage Grotesque', weight: 'bold' };
const TEXT_FONT = { family: 'Instrument Sans', weight: 'semiBold' };

const ASSETS = {
  music: 'workspace://assets/6cb0e5bece51.wav',
  outcomeCard: 'workspace://assets/7ddef02a3e85.jpg',
  ladderCard: 'workspace://assets/d92ae2504d63.jpg',
  objectionsCard: 'workspace://assets/05fbb0620e3e.jpg',
  logo: 'workspace://assets/e26f988b26f6.png'
};

const BEATS = [
  { start: 0, end: 2, background: GOLD, transitionOut: { type: 'push', direction: 'Up' } },
  { start: 2, end: 4, background: NIGHT, transitionOut: { type: 'push', direction: 'Up' } },
  { start: 4, end: 7, background: NIGHT, transitionOut: { type: 'slide', direction: 'Left' } },
  { start: 7, end: 10, background: TEAL, transitionOut: { type: 'slide', direction: 'Left' } },
  { start: 10, end: 13, background: NIGHT, transitionOut: { type: 'push', direction: 'Up' } },
  { start: 13, end: 16, background: GOLD, transitionOut: { type: 'push', direction: 'Up' } },
  { start: 16, end: 20, background: NIGHT, transitionOut: null }
];

const disableAutoArrange = (trackId) =>
  engine.block.setBool(trackId, 'track/automaticallyManageBlockOffsets', false); // engine.block: no track/* props path

// ---------- scene, page, tracks ----------
engine.scene.create('VerticalStack');
engine.scene.setMode('Video');
const [stack] = await engine.design.findByType('stack');
const page = await engine.design.create(
  {
    type: 'page',
    name: 'teaser',
    props: {
      width: PAGE_WIDTH,
      height: PAGE_HEIGHT,
      fill: { type: 'color', color: { value: NIGHT } },
      playback: { duration: TOTAL_DURATION }
    }
  },
  { parent: stack }
);

const trackNames = ['backgrounds', 'media', 'headline', 'chip', 'wordmark'];
const tracks = {};
for (const trackName of trackNames) {
  tracks[trackName] = await engine.design.create({ type: 'track', name: `track/${trackName}` }, { parent: page });
  disableAutoArrange(tracks[trackName]);
}

// ---------- layer 1: backgrounds (each overlaps the next by the transition length) ----------
const backgroundIds = [];
for (const [beatIndex, beat] of BEATS.entries()) {
  const overlap = beat.transitionOut ? TRANSITION_DURATION : 0;
  const backgroundId = await engine.design.create(
    {
      type: 'graphic',
      name: `b${beatIndex + 1}/bg`,
      props: {
        shape: { type: 'rect' },
        width: PAGE_WIDTH,
        height: PAGE_HEIGHT,
        position: { x: 0, y: 0 },
        fill: { type: 'color', color: { value: beat.background } },
        playback: { timeOffset: beat.start, duration: beat.end - beat.start + overlap }
      }
    },
    { parent: tracks.backgrounds }
  );
  backgroundIds.push(backgroundId);
}

// ---------- helpers ----------
const createHeadline = async ({ name, string, fontSize, color, ranges, alignment = 'Left', timeOffset, duration, animations }) =>
  engine.design.create(
    {
      type: 'text',
      name,
      props: {
        text: {
          string,
          font: DISPLAY_FONT,
          fontSize,
          color,
          ranges,
          horizontalAlignment: alignment,
          lineHeight: { visual: 1.02 },
          letterSpacing: -0.02
        },
        widthMode: 'Absolute',
        width: TEXT_COLUMN_WIDTH,
        heightMode: 'Auto',
        position: { x: SIDE_MARGIN, y: 0 },
        playback: { timeOffset, duration },
        animations
      }
    },
    { parent: tracks.headline }
  );

const placeVertically = async (blockId, topY) => {
  await engine.design.setProps(blockId, { position: { x: SIDE_MARGIN, y: topY } });
};

const centerVertically = async (blockId, areaTop, areaBottom) => {
  const { height } = await engine.design.measure(blockId);
  await placeVertically(blockId, areaTop + (areaBottom - areaTop - height) / 2);
};

const CARD_WIDTH = 840;
const CARD_HEIGHT = 1050;
const CARD_TOP = 690;
const createCard = async ({ name, uri, timeOffset, duration }) =>
  engine.design.create(
    {
      type: 'graphic',
      name,
      props: {
        shape: { type: 'rect', rect: { cornerRadiusTL: 40, cornerRadiusTR: 40, cornerRadiusBL: 40, cornerRadiusBR: 40 } },
        width: CARD_WIDTH,
        height: CARD_HEIGHT,
        position: { x: (PAGE_WIDTH - CARD_WIDTH) / 2, y: CARD_TOP },
        fill: { type: 'image', uri },
        contentFill: { mode: 'Cover' },
        playback: { timeOffset, duration },
        animations: {
          in: { type: 'slide', duration: 0.5, easing: 'EaseOutQuint', slide: { direction: Math.PI / 2, fade: false } },
          loop: { type: 'breathing_loop', duration: duration, breathing_loop: { intensity: 0.15 } }
        }
      }
    },
    { parent: tracks.media }
  );

const lineByLineIn = (duration) => ({
  in: { type: 'slide', writingStyle: 'Line', overlap: 0.35, duration, easing: 'EaseOutQuint', slide: { direction: Math.PI / 2, fade: true } }
});
const slideUpIn = { type: 'slide', duration: 0.45, easing: 'EaseOutQuint', slide: { direction: Math.PI / 2, fade: true } };

// ---------- beat 1: hook ----------
const beat1Headline = await createHeadline({
  name: 'b1/headline',
  string: 'Schools.\nClinics.\nBanks.\nShops.',
  fontSize: '200px',
  color: NIGHT,
  timeOffset: 0,
  duration: 2,
  animations: lineByLineIn(1.6)
});
await centerVertically(beat1Headline, 0, PAGE_HEIGHT);

// ---------- beat 2 ----------
const beat2String = 'Every one of them needs SMS.';
const beat2Headline = await createHeadline({
  name: 'b2/headline',
  string: beat2String,
  fontSize: '150px',
  color: CREAM,
  ranges: [{ from: beat2String.indexOf('SMS'), to: beat2String.length, color: GOLD }],
  timeOffset: 2.05,
  duration: 1.95,
  animations: { in: { type: 'slide', writingStyle: 'Word', overlap: 0.4, duration: 0.8, easing: 'EaseOutQuint', slide: { direction: Math.PI / 2, fade: true } } }
});
await centerVertically(beat2Headline, 0, PAGE_HEIGHT);

// ---------- beats 3–5: proof cards ----------
const HEADLINE_AREA_TOP = 170;
const HEADLINE_AREA_BOTTOM = CARD_TOP - 40;

const beat3Headline = await createHeadline({
  name: 'b3/headline',
  string: 'Sell the result, not the SMS.',
  fontSize: '104px',
  color: CREAM,
  ranges: [{ from: 'Sell the '.length, to: 'Sell the result'.length, color: GOLD }],
  timeOffset: 4.05,
  duration: 2.95,
  animations: { in: slideUpIn }
});
await centerVertically(beat3Headline, HEADLINE_AREA_TOP, HEADLINE_AREA_BOTTOM);
await createCard({ name: 'b3/card', uri: ASSETS.outcomeCard, timeOffset: 4.15, duration: 2.85 });

const beat4Headline = await createHeadline({
  name: 'b4/headline',
  string: 'Show the next bundle up.',
  fontSize: '104px',
  color: CREAM,
  timeOffset: 7.05,
  duration: 2.95,
  animations: { in: slideUpIn }
});
await centerVertically(beat4Headline, HEADLINE_AREA_TOP, HEADLINE_AREA_BOTTOM);
await createCard({ name: 'b4/card', uri: ASSETS.ladderCard, timeOffset: 7.15, duration: 2.85 });

const beat5String = 'Answer “WhatsApp is free.”';
const beat5Headline = await createHeadline({
  name: 'b5/headline',
  string: beat5String,
  fontSize: '104px',
  color: CREAM,
  ranges: [{ from: beat5String.indexOf('“'), to: beat5String.length, color: GOLD }],
  timeOffset: 10.05,
  duration: 2.95,
  animations: { in: slideUpIn }
});
await centerVertically(beat5Headline, HEADLINE_AREA_TOP, HEADLINE_AREA_BOTTOM);
await createCard({ name: 'b5/card', uri: ASSETS.objectionsCard, timeOffset: 10.15, duration: 2.85 });

// Proof chip: pops on the 8.0 s beat, overlapping the card's bottom edge.
const beat4Chip = await engine.design.create(
  {
    type: 'text',
    name: 'b4/chip',
    props: {
      text: { string: 'Platinum saves GH₵ 800', font: DISPLAY_FONT, fontSize: '64px', color: NIGHT },
      widthMode: 'Auto',
      heightMode: 'Auto',
      backgroundColor: { enabled: true, color: GOLD, paddingLeft: 44, paddingRight: 44, paddingTop: 22, paddingBottom: 22, cornerRadius: 0 },
      playback: { timeOffset: 8.0, duration: 2.0 },
      animations: { in: { type: 'pop', duration: 0.45 } }
    }
  },
  { parent: tracks.chip }
);
{
  const { width: chipWidth, height: chipHeight } = await engine.design.measure(beat4Chip);
  await engine.design.setProps(beat4Chip, {
    position: { x: (PAGE_WIDTH - chipWidth) / 2, y: CARD_TOP + CARD_HEIGHT - chipHeight / 2 + 20 },
    backgroundColor: { cornerRadius: (chipHeight + 44) / 2 }
  });
}

// ---------- beat 6 ----------
const beat6Headline = await createHeadline({
  name: 'b6/headline',
  string: '6 moves.\n4½ minutes.\nOne playbook.',
  fontSize: '160px',
  color: NIGHT,
  timeOffset: 13.0,
  duration: 3.0,
  animations: lineByLineIn(1.3)
});
await centerVertically(beat6Headline, 0, PAGE_HEIGHT);

// ---------- beat 7: call to action ----------
const LOGO_SIZE = 280;
const beat7Logo = await engine.design.create(
  {
    type: 'graphic',
    name: 'b7/logo',
    props: {
      shape: { type: 'rect' },
      width: LOGO_SIZE,
      height: LOGO_SIZE,
      position: { x: (PAGE_WIDTH - LOGO_SIZE) / 2, y: 440 },
      fill: { type: 'image', uri: ASSETS.logo },
      contentFill: { mode: 'Contain' },
      playback: { timeOffset: 16.0, duration: 4.0 },
      animations: { in: { type: 'pop', duration: 0.5 } }
    }
  },
  { parent: tracks.media }
);

const beat7Chip = await engine.design.create(
  {
    type: 'text',
    name: 'b7/chip',
    props: {
      text: { string: 'Sales playbook', font: TEXT_FONT, fontSize: '44px', color: NIGHT, case: 'Uppercase', letterSpacing: 0.08 },
      widthMode: 'Auto',
      heightMode: 'Auto',
      backgroundColor: { enabled: true, color: GOLD, paddingLeft: 36, paddingRight: 36, paddingTop: 16, paddingBottom: 16, cornerRadius: 0 },
      playback: { timeOffset: 16.4, duration: 3.6 },
      animations: { in: { type: 'fade', duration: 0.4 } }
    }
  },
  { parent: tracks.chip }
);
{
  const { width: chipWidth, height: chipHeight } = await engine.design.measure(beat7Chip);
  await engine.design.setProps(beat7Chip, {
    position: { x: (PAGE_WIDTH - chipWidth) / 2, y: 840 },
    backgroundColor: { cornerRadius: (chipHeight + 32) / 2 }
  });
}

const beat7Headline = await createHeadline({
  name: 'b7/headline',
  string: 'Watch the full video',
  fontSize: '150px',
  color: CREAM,
  alignment: 'Center',
  timeOffset: 16.5,
  duration: 3.5,
  animations: { in: { type: 'slide', writingStyle: 'Word', overlap: 0.4, duration: 0.9, easing: 'EaseOutQuint', slide: { direction: Math.PI / 2, fade: true } } }
});
await placeVertically(beat7Headline, 990);

const beat7Wordmark = await engine.design.create(
  {
    type: 'text',
    name: 'b7/wordmark',
    props: {
      text: { string: 'Nexbridge Connect', font: DISPLAY_FONT, fontSize: '64px', color: MINT, horizontalAlignment: 'Center' },
      widthMode: 'Absolute',
      width: TEXT_COLUMN_WIDTH,
      heightMode: 'Auto',
      position: { x: SIDE_MARGIN, y: 1580 },
      playback: { timeOffset: 17.0, duration: 3.0 },
      animations: { in: { type: 'fade', duration: 0.6 } }
    }
  },
  { parent: tracks.wordmark }
);

// ---------- transitions (second pass: every clip is placed) ----------
for (const [beatIndex, beat] of BEATS.entries()) {
  if (!beat.transitionOut) continue;
  const transitionId = engine.block.createTransition(beat.transitionOut.type); // engine.block: no facade verb for transitions
  await engine.design.setProps(transitionId, { playback: { duration: TRANSITION_DURATION } });
  engine.block.setEnum(transitionId, `transition/${beat.transitionOut.type}/direction`, beat.transitionOut.direction); // engine.block: transition options have no facade path
  engine.block.setEnum(transitionId, 'animationEasing', 'EaseOutQuint'); // engine.block: no facade path
  engine.block.setTransition(backgroundIds[beatIndex], transitionId); // engine.block: no facade verb for transitions
}

// ---------- music bed ----------
await engine.design.create(
  {
    type: 'audio',
    name: 'music',
    props: {
      audio: { fileURI: ASSETS.music },
      playback: { timeOffset: 0, duration: TOTAL_DURATION, volume: 1, fadeOut: { duration: 1 } }
    }
  },
  { parent: page }
);

await engine.design.setProps(page, { playback: { time: 8.6 } });
return { type: 'text', text: `page=${page} built: 7 beats, ${trackNames.length} tracks, music bed` };
