// Beat 6 at 136px so each phrase holds one line; all-caps chip leading 0.95.
const [beat6Headline] = await engine.design.findByName('b6/headline');
await engine.design.setProps(beat6Headline, { text: { fontSize: '136px' } });
const { height: beat6Height } = await engine.design.measure(beat6Headline);
await engine.design.setProps(beat6Headline, { position: { x: 96, y: (1920 - beat6Height) / 2 } });

const [beat7Chip] = await engine.design.findByName('b7/chip');
await engine.design.setProps(beat7Chip, { text: { lineHeight: { visual: 0.95 } } });
const { width: chipWidth, height: chipHeight } = await engine.design.measure(beat7Chip);
await engine.design.setProps(beat7Chip, {
  position: { x: (1080 - chipWidth) / 2, y: 840 },
  backgroundColor: { cornerRadius: (chipHeight + 32) / 2 }
});

const [page] = await engine.design.findByName('teaser');
await engine.design.setProps(page, { playback: { time: 15.0 } });
return { type: 'text', text: `beat6 height ${beat6Height}` };
