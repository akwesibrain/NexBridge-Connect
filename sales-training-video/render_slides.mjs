// Renders one 1920x1080 PNG per beat of script.json, styled with the Nexbridge "Volta & Gold" palette.
// Usage: node render_slides.mjs <output_dir> [--portrait]
//   --portrait renders 1080x1920 (9:16) slides for phones instead of 1920x1080.
import { readFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const videoScript = JSON.parse(readFileSync(join(scriptDirectory, "script.json"), "utf8"));
const slideOutputDirectory = process.argv[2];
const isPortrait = process.argv.includes("--portrait");
const slideViewport = isPortrait ? { width: 1080, height: 1920 } : { width: 1920, height: 1080 };
mkdirSync(slideOutputDirectory, { recursive: true });

const escapeHtml = (text) =>
  String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const brandMarkSvg = (size) => `
  <svg width="${size}" height="${size}" viewBox="0 0 48 48">
    <rect width="48" height="48" rx="12" fill="#178671"/>
    <path d="M14 24 C24 24 26 13 36 13 M14 24 H36 M14 24 C24 24 26 35 36 35" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/>
    <circle cx="36" cy="13" r="2.6" fill="#fff"/><circle cx="36" cy="24" r="2.6" fill="#fff"/>
    <circle cx="36" cy="35" r="2.6" fill="#fff"/><circle cx="14" cy="24" r="4.6" fill="#e9a52c"/>
  </svg>`;

const checkIconSvg = `<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#071d1a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>`;

// "reveal" = how many list items are visible; the newest one gets the gold "active" highlight.
function itemStateClass(itemIndex, revealCount) {
  if (itemIndex >= revealCount) return "item hidden";
  return itemIndex === revealCount - 1 ? "item active" : "item";
}

const layoutRenderers = {
  title: (scene) => `
    <div class="center">
      ${brandMarkSvg(150)}
      <div class="kicker">${escapeHtml(scene.kicker)}</div>
      <h1 class="hero">${escapeHtml(scene.heading)}</h1>
      <p class="sub">${escapeHtml(scene.subheading)}</p>
    </div>`,

  outro: (scene) => layoutRenderers.title(scene),

  bullets: (scene, revealCount) => `
    <div class="kicker">${escapeHtml(scene.kicker)}</div>
    <h1>${escapeHtml(scene.heading)}</h1>
    <div class="list">
      ${scene.items.map((itemText, itemIndex) => {
        const [lead, detail] = itemText.split(" — ");
        return `<div class="${itemStateClass(itemIndex, revealCount)} row">
          <div class="chip">${scene.numbered ? itemIndex + 1 : "&#9679;"}</div>
          <div class="rowtext"><b>${escapeHtml(lead)}</b>${detail ? `<span class="dash"> — </span><span class="detail">${escapeHtml(detail)}</span>` : ""}</div>
        </div>`;
      }).join("")}
    </div>`,

  contrast: (scene, revealCount) => `
    <div class="kicker">${escapeHtml(scene.kicker)}</div>
    <h1>${escapeHtml(scene.heading)}</h1>
    <div class="contrast">
      <div class="${itemStateClass(0, revealCount)} panel bad">
        <div class="label">&#10005;&nbsp; ${escapeHtml(scene.leftLabel)}</div>
        <div class="quote">${escapeHtml(scene.leftText)}</div>
      </div>
      <div class="${itemStateClass(1, revealCount)} panel good">
        <div class="label">&#10003;&nbsp; ${escapeHtml(scene.rightLabel)}</div>
        <div class="quote">${escapeHtml(scene.rightText)}</div>
      </div>
    </div>`,

  pricing: (scene, revealCount) => `
    <div class="kicker">${escapeHtml(scene.kicker)}</div>
    <h1>${escapeHtml(scene.heading)}</h1>
    <div class="table">
      <div class="trow thead"><div>Bundle</div><div>Messages</div><div>Price</div><div>Per SMS (pesewas)</div><div></div></div>
      ${scene.rows.map((bundleRow, rowIndex) => `
        <div class="${itemStateClass(rowIndex, revealCount)} trow">
          <div class="bundle">${escapeHtml(bundleRow.name)}</div>
          <div>${escapeHtml(bundleRow.units)}</div>
          <div class="price">${escapeHtml(bundleRow.price)}</div>
          <div>${escapeHtml(bundleRow.perSms)}</div>
          <div><span class="tag">${escapeHtml(bundleRow.note)}</span></div>
        </div>`).join("")}
    </div>`,

  objections: (scene, revealCount) => `
    <div class="kicker">${escapeHtml(scene.kicker)}</div>
    <h1>${escapeHtml(scene.heading)}</h1>
    <div class="cards">
      ${scene.cards.map((objectionCard, cardIndex) => `
        <div class="${itemStateClass(cardIndex, revealCount)} card">
          <div class="q">${escapeHtml(objectionCard.q)}</div>
          <div class="divider"></div>
          <div class="a">${escapeHtml(objectionCard.a)}</div>
        </div>`).join("")}
    </div>`,

  steps: (scene, revealCount) => `
    <div class="kicker">${escapeHtml(scene.kicker)}</div>
    <h1>${escapeHtml(scene.heading)}</h1>
    <div class="steps">
      ${scene.steps.map((step, stepIndex) => `
        <div class="${itemStateClass(stepIndex, revealCount)} step">
          <div class="stepnum">${stepIndex + 1}</div>
          <div class="steptitle">${escapeHtml(step.title)}</div>
          <div class="steptext">${escapeHtml(step.text)}</div>
        </div>`).join("")}
    </div>`,

  recap: (scene, revealCount) => `
    <div class="kicker">${escapeHtml(scene.kicker)}</div>
    <h1>${escapeHtml(scene.heading)}</h1>
    <div class="recap">
      ${scene.items.map((recapText, recapIndex) => `
        <div class="${recapIndex < revealCount ? "item" : "item hidden"} recapitem">
          <div class="check">${checkIconSvg}</div><div>${escapeHtml(recapText)}</div>
        </div>`).join("")}
    </div>`,
};

const sharedStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@500;700;800&family=Instrument+Sans:wght@400;500;600;700&display=swap');
  * { box-sizing: border-box; margin: 0; }
  body { width: 1920px; height: 1080px; overflow: hidden; color: #fff; font-family: 'Instrument Sans', sans-serif;
    background: radial-gradient(1200px 800px at 85% 10%, rgba(23,134,113,.35), transparent 60%),
                radial-gradient(900px 700px at 0% 100%, rgba(233,165,44,.12), transparent 60%), #071d1a; }
  .grid { position: absolute; inset: 0; background-image: linear-gradient(rgba(255,255,255,.035) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255,255,255,.035) 1px, transparent 1px); background-size: 80px 80px; }
  .frame { position: absolute; inset: 0; padding: 150px 140px 120px; }
  .brand { position: absolute; top: 56px; left: 140px; display: flex; align-items: center; gap: 16px;
    font-family: 'Bricolage Grotesque'; font-size: 30px; font-weight: 700; letter-spacing: -.02em; }
  .brand span { font-weight: 500; color: rgba(255,255,255,.55); }
  .progress { position: absolute; bottom: 56px; left: 140px; right: 140px; display: flex; gap: 10px; }
  .progress div { flex: 1; height: 6px; border-radius: 3px; background: rgba(255,255,255,.12); }
  .progress div.done { background: #178671; } .progress div.current { background: #e9a52c; }
  .kicker { display: inline-block; padding: 10px 22px; border-radius: 999px; background: rgba(233,165,44,.14);
    color: #f0bd52; font-weight: 700; font-size: 26px; letter-spacing: .12em; text-transform: uppercase; }
  h1 { font-family: 'Bricolage Grotesque'; font-weight: 800; font-size: 88px; letter-spacing: -.035em; line-height: 1.05; margin: 26px 0 54px; }
  .item { transition: none; }
  .item.hidden { opacity: 0; }
  .center { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 34px; padding-bottom: 40px; }
  .hero { font-size: 120px; margin: 0; max-width: 1500px; }
  .sub { font-size: 40px; color: rgba(255,255,255,.7); }
  .list { display: flex; flex-direction: column; gap: 22px; }
  .row { display: flex; align-items: center; gap: 28px; padding: 24px 32px; border-radius: 22px;
    background: rgba(255,255,255,.05); border: 2px solid rgba(255,255,255,.08); font-size: 38px; }
  .row.active, .panel.active, .trow.active, .card.active, .step.active { border-color: #e9a52c; background: rgba(233,165,44,.09); }
  .chip { flex: none; width: 60px; height: 60px; border-radius: 16px; display: grid; place-items: center;
    background: #178671; font-weight: 700; font-size: 30px; }
  .rowtext span { color: rgba(255,255,255,.65); }
  .contrast { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 40px; }
  .panel { padding: 56px; border-radius: 28px; border: 2px solid rgba(255,255,255,.08); background: rgba(255,255,255,.05); min-height: 420px; }
  .label { font-size: 30px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; margin-bottom: 30px; }
  .bad .label { color: #f08a7a; } .good .label { color: #5fd3b8; }
  .bad .quote { color: rgba(255,255,255,.55); text-decoration: line-through; text-decoration-color: rgba(240,138,122,.7); }
  .quote { font-family: 'Bricolage Grotesque'; font-size: 64px; font-weight: 700; line-height: 1.15; letter-spacing: -.02em; }
  .table { display: flex; flex-direction: column; gap: 16px; }
  .trow { display: grid; grid-template-columns: 1.1fr 1.2fr 1.1fr 1.2fr 1.3fr; align-items: center; padding: 26px 36px;
    border-radius: 20px; font-size: 38px; background: rgba(255,255,255,.05); border: 2px solid rgba(255,255,255,.08); }
  .thead { background: none; border: none; font-size: 24px; text-transform: uppercase; letter-spacing: .12em; color: rgba(255,255,255,.5); font-weight: 600; padding: 0 36px; }
  .bundle { font-family: 'Bricolage Grotesque'; font-weight: 800; font-size: 44px; }
  .price { font-weight: 700; color: #f0bd52; }
  .tag { padding: 8px 20px; border-radius: 999px; background: rgba(23,134,113,.35); color: #8fe6d1; font-size: 28px; font-weight: 600; }
  .cards { display: grid; grid-template-columns: repeat(3, 1fr); gap: 36px; margin-top: 30px; }
  .card { padding: 48px 44px; border-radius: 28px; background: rgba(255,255,255,.05); border: 2px solid rgba(255,255,255,.08); min-height: 480px; }
  .q { font-family: 'Bricolage Grotesque'; font-size: 52px; font-weight: 800; line-height: 1.1; letter-spacing: -.02em; }
  .divider { width: 80px; height: 6px; border-radius: 3px; background: #e9a52c; margin: 34px 0; }
  .a { font-size: 36px; line-height: 1.4; color: rgba(255,255,255,.8); }
  .steps { display: grid; grid-template-columns: repeat(3, 1fr); gap: 36px; margin-top: 40px; }
  .step { padding: 48px 44px; border-radius: 28px; background: rgba(255,255,255,.05); border: 2px solid rgba(255,255,255,.08); min-height: 420px; }
  .stepnum { width: 96px; height: 96px; border-radius: 24px; background: #178671; display: grid; place-items: center;
    font-family: 'Bricolage Grotesque'; font-size: 52px; font-weight: 800; margin-bottom: 40px; }
  .steptitle { font-family: 'Bricolage Grotesque'; font-size: 48px; font-weight: 800; letter-spacing: -.02em; margin-bottom: 18px; }
  .steptext { font-size: 36px; line-height: 1.4; color: rgba(255,255,255,.75); }
  .recap { display: grid; grid-template-columns: 1fr 1fr; gap: 28px 40px; margin-top: 20px; }
  .recapitem { display: flex; align-items: center; gap: 30px; padding: 30px 36px; border-radius: 22px; font-size: 44px; font-weight: 600;
    background: rgba(255,255,255,.05); border: 2px solid rgba(255,255,255,.08); }
  .check { flex: none; width: 64px; height: 64px; border-radius: 50%; background: #e9a52c; display: grid; place-items: center; }

  /* Portrait (9:16): stack every multi-column layout and vertically centre the content block. */
  body.portrait { width: 1080px; height: 1920px; }
  .portrait .frame { padding: 230px 80px 150px; display: flex; flex-direction: column; justify-content: center; }
  .portrait .frame > .kicker { align-self: flex-start; }
  .portrait .brand { top: 80px; left: 80px; }
  .portrait .progress { left: 80px; right: 80px; bottom: 80px; }
  .portrait h1 { font-size: 84px; margin: 28px 0 56px; }
  .portrait .hero { font-size: 104px; }
  .portrait .sub { font-size: 40px; max-width: 860px; line-height: 1.35; }
  .portrait .row { align-items: flex-start; font-size: 38px; line-height: 1.35; padding: 30px 32px; }
  .portrait .rowtext .dash { display: none; }
  .portrait .rowtext .detail { display: block; margin-top: 6px; }
  .portrait .contrast, .portrait .cards, .portrait .steps, .portrait .recap { grid-template-columns: 1fr; gap: 30px; margin-top: 0; }
  .portrait .panel { min-height: 0; padding: 50px; }
  .portrait .card, .portrait .step { min-height: 0; padding: 40px 44px; }
  .portrait .divider { margin: 24px 0; }
  .portrait .step { display: grid; grid-template-columns: 96px 1fr; column-gap: 34px; align-items: start; }
  .portrait .stepnum { margin: 0; grid-row: span 2; }
  .portrait .thead { display: none; }
  .portrait .trow { grid-template-columns: 1fr auto; row-gap: 14px; padding: 34px 40px; font-size: 34px; }
  .portrait .trow > :nth-child(1) { grid-column: 1; grid-row: 1; }
  .portrait .trow > :nth-child(2) { grid-column: 1; grid-row: 2; color: rgba(255,255,255,.7); }
  .portrait .trow > :nth-child(3) { grid-column: 2; grid-row: 1; justify-self: end; font-size: 44px; }
  .portrait .trow > :nth-child(4) { grid-column: 2; grid-row: 2; justify-self: end; color: rgba(255,255,255,.7); }
  .portrait .trow > :nth-child(4)::after { content: " per SMS"; }
  .portrait .trow > :nth-child(5) { grid-column: 1 / span 2; grid-row: 3; }
`;

function buildSlideHtml(scene, sceneIndex, revealCount) {
  const totalScenes = videoScript.scenes.length;
  const isFullBleedLayout = scene.layout === "title" || scene.layout === "outro";
  const progressBar = Array.from({ length: totalScenes }, (_, barIndex) =>
    `<div class="${barIndex < sceneIndex ? "done" : barIndex === sceneIndex ? "current" : ""}"></div>`).join("");

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${sharedStyles}</style></head><body class="${isPortrait ? "portrait" : ""}">
    <div class="grid"></div>
    ${isFullBleedLayout ? "" : `<div class="brand">${brandMarkSvg(52)}<div>Nexbridge<span> Connect</span></div></div>`}
    <div class="frame">${layoutRenderers[scene.layout](scene, revealCount)}</div>
    <div class="progress">${progressBar}</div>
  </body></html>`;
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: slideViewport, deviceScaleFactor: 1 });

for (const [sceneIndex, scene] of videoScript.scenes.entries()) {
  for (const [beatIndex, beat] of scene.beats.entries()) {
    const revealCount = beat.reveal ?? Number.MAX_SAFE_INTEGER;
    await page.setContent(buildSlideHtml(scene, sceneIndex, revealCount), { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    const slideFileName = `beat_${String(sceneIndex).padStart(2, "0")}_${String(beatIndex).padStart(2, "0")}.png`;
    await page.screenshot({ path: join(slideOutputDirectory, slideFileName) });
    console.log(`rendered ${slideFileName}`);
  }
}

await browser.close();
