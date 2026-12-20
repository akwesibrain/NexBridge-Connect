// Remove the card breathing loop (it scaled the cards ~1.3x, off the page) and set explicit line-heights.
for (const cardName of ['b3/card', 'b4/card', 'b5/card']) {
  const [cardId] = await engine.design.findByName(cardName);
  await engine.design.setProps(cardId, { animations: { loop: null } });
}
for (const textName of ['b4/chip', 'b7/chip', 'b7/wordmark']) {
  const [textId] = await engine.design.findByName(textName);
  await engine.design.setProps(textId, { text: { lineHeight: { visual: 1.1 } } });
}
const [page] = await engine.design.findByName('teaser');
await engine.design.setProps(page, { playback: { time: 8.6 } });
return { type: 'text', text: 'cards fixed' };
