// Renders the animated sales video frame by frame with Playwright and encodes it with ffmpeg.
//
// Usage:
//   node render_motion.mjs <build_dir> <output_mp4> [--portrait]
//   node render_motion.mjs <build_dir> <still_dir> --stills 3.5,40,120 [--portrait]   (PNG previews at global seconds)
//
// Needs <build_dir>/timeline.json and <build_dir>/soundtrack.wav from build_soundtrack.py.
import { readFileSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { spawn } from "node:child_process";
import { cpus } from "node:os";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const videoScript = JSON.parse(readFileSync(join(scriptDirectory, "script.json"), "utf8"));
const lucideIcons = JSON.parse(readFileSync(join(scriptDirectory, "icons.json"), "utf8"));

const commandLineArguments = process.argv.slice(2);
const [buildDirectory, outputPath] = commandLineArguments.filter((argument) => !argument.startsWith("--") && !/^[\d.,]+$/.test(argument));
const isPortrait = commandLineArguments.includes("--portrait");
const stillsArgumentIndex = commandLineArguments.indexOf("--stills");
const stillGlobalTimes = stillsArgumentIndex >= 0 ? commandLineArguments[stillsArgumentIndex + 1].split(",").map(Number) : null;

const timeline = JSON.parse(readFileSync(join(buildDirectory, "timeline.json"), "utf8"));
const FRAMES_PER_SECOND = 30;
const VIEWPORT = isPortrait ? { width: 1080, height: 1920 } : { width: 1920, height: 1080 };
const MOVE_SCENE_COUNT = 6;
const GROWTH_RADIUS_X = 300;
const GROWTH_RADIUS_Y = 235;

// ---------- helpers used while building each scene's HTML ----------

const escapeHtml = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const icon = (name, size = 40, strokeWidth = 2) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${lucideIcons[name]}</svg>`;

// data-* attributes read by the in-page animation engine.
const motion = (effect, startSeconds, extraAttributes = {}) =>
  `data-fx="${effect}" data-at="${startSeconds.toFixed(3)}"` +
  Object.entries(extraAttributes).map(([key, value]) => ` data-${key}="${value}"`).join("");

const glowWindow = (fromSeconds, untilSeconds) =>
  `data-glow-from="${fromSeconds.toFixed(3)}" data-glow-until="${untilSeconds.toFixed(3)}"`;

function createSceneTiming(scene, sceneTimeline) {
  const beats = sceneTimeline.beats;
  const beatStart = (beatIndex) => beats[Math.min(beatIndex, beats.length - 1)].start;
  // Estimates when a phrase is spoken from its character position inside the beat's narration.
  const cueTime = (phrase) => {
    for (const [beatIndex, beat] of scene.beats.entries()) {
      const characterIndex = beat.say.indexOf(phrase);
      if (characterIndex >= 0) {
        return beats[beatIndex].start + beats[beatIndex].duration * (characterIndex / beat.say.length) - 0.1;
      }
    }
    throw new Error(`Cue "${phrase}" not found in scene "${scene.heading}"`);
  };
  return { beatStart, cueTime, sceneDuration: sceneTimeline.duration };
}

const staggeredHeadline = (text, startSeconds, className = "headline") =>
  `<h1 class="${className}">${text.split(" ").map((word, wordIndex) =>
    `<span class="word" ${motion("rise", startSeconds + wordIndex * 0.07, { dist: 60, dur: 0.8 })}>${escapeHtml(word)}</span>`).join(" ")}</h1>`;

const sceneHeader = (scene, startSeconds = 0.15) => `
  <div class="kicker" ${motion("rise", startSeconds)}>${escapeHtml(scene.kicker)}</div>
  ${staggeredHeadline(scene.heading, startSeconds + 0.15)}`;

const animatedBrandMark = (size, startSeconds) => `
  <svg class="brandmark" width="${size}" height="${size}" viewBox="0 0 48 48">
    <defs><linearGradient id="markFill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1fa085"/><stop offset="1" stop-color="#0d6b5b"/></linearGradient></defs>
    <rect class="svgpop" width="48" height="48" rx="12" fill="url(#markFill)" ${motion("pop", startSeconds)}/>
    ${["M14 24 C24 24 26 13 36 13", "M14 24 H36", "M14 24 C24 24 26 35 36 35"].map((pathData, pathIndex) =>
      `<path d="${pathData}" pathLength="1" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" ${motion("draw", startSeconds + 0.45 + pathIndex * 0.12, { dur: 0.8 })}/>`).join("")}
    ${[13, 24, 35].map((nodeY, nodeIndex) =>
      `<circle class="svgpop" cx="36" cy="${nodeY}" r="2.6" fill="#fff" ${motion("pop", startSeconds + 1.15 + nodeIndex * 0.1)}/>`).join("")}
    <circle class="svgpop" cx="14" cy="24" r="4.6" fill="#e9a52c" ${motion("pop", startSeconds + 0.35)}/>
  </svg>`;

const pulseRings = (startSeconds) => [0, 0.8, 1.6].map((offset) =>
  `<div class="ring" ${motion("ring", startSeconds + offset, { period: 2.4 })}></div>`).join("");

// ---------- scene builders ----------

const sceneBuilders = {
  title(scene, timing) {
    return `
      <div class="center kenburns" ${motion("kenburns", 0)}>
        <div class="logo-wrap">${pulseRings(1.2)}${animatedBrandMark(isPortrait ? 190 : 170, 0.1)}</div>
        <div class="kicker" ${motion("rise", 1.5)}>${escapeHtml(scene.kicker)}</div>
        ${staggeredHeadline(scene.heading, 1.7, "headline hero")}
        <p class="sub" ${motion("blur", 2.5, { dur: 1 })}>${escapeHtml(scene.subheading)}</p>
        <div class="move-chips">
          ${scene.moves.map((moveName, moveIndex) => `
            <div class="move-chip" ${motion("pop", timing.beatStart(1) + 0.3 + moveIndex * 0.16)}>
              <span class="mono">0${moveIndex + 1}</span>${escapeHtml(moveName)}
            </div>`).join("")}
        </div>
      </div>`;
  },

  industries(scene, timing) {
    const items = scene.items;
    return `
      <div class="split">
        <div class="col-text">
          ${sceneHeader(scene)}
          <p class="lead" ${motion("blur", 1.1, { dur: 0.9 })}>${escapeHtml(scene.intro)}</p>
          <div class="stat" ${motion("rise", 1.6)}><span class="stat-number">${items.length}</span><span class="stat-label">customer groups to build your call list around</span></div>
        </div>
        <div class="stack">
          ${items.map((item, itemIndex) => {
            const appearAt = timing.beatStart(itemIndex + 1);
            const glowUntil = itemIndex < items.length - 1 ? timing.beatStart(itemIndex + 2) : timing.sceneDuration;
            return `
              <div class="industry glowable" ${motion("slide-left", appearAt)} ${glowWindow(appearAt, glowUntil)}>
                <div class="icon-tile" ${motion("pop", appearAt + 0.15)}>${icon(item.icon, 40)}</div>
                <div class="industry-text"><b>${escapeHtml(item.name)}</b><span>${escapeHtml(item.detail)}</span></div>
                <div class="sms-chip" ${motion("pop", appearAt + 0.8)}>${icon("message-square-text", 22)}${escapeHtml(item.sms)}</div>
              </div>`;
          }).join("")}
        </div>
      </div>`;
  },

  outcome(scene, timing) {
    const strikeAt = timing.beatStart(1) + 0.9;
    return `
      <div class="split">
        <div class="col-text">
          ${sceneHeader(scene)}
          <div class="say-card bad" ${motion("rise", timing.beatStart(1))}>
            <div class="dim-wrap" ${motion("dim", timing.beatStart(2), { to: 0.45 })}>
              <div class="label">${icon("x", 26, 3)} ${escapeHtml(scene.leftLabel)}</div>
              <div class="quote strike-host">${escapeHtml(scene.leftText)}<span class="strike" ${motion("grow-x", strikeAt, { dur: 0.5 })}></span></div>
            </div>
          </div>
          <div class="say-card good glowable" ${motion("rise", timing.beatStart(2))} ${glowWindow(timing.beatStart(2), timing.sceneDuration)}>
            <div class="label">${icon("check", 26, 3)} ${escapeHtml(scene.rightLabel)}</div>
            <div class="quote">${escapeHtml(scene.rightText)}</div>
          </div>
        </div>
        <div class="visual">
          ${phoneMockup(scene.phoneNotifications.map((notification) => ({ ...notification, at: timing.cueTime(notification.cue) })), 0.5)}
        </div>
      </div>`;
  },

  questions(scene, timing) {
    const items = scene.items;
    return `
      <div class="split">
        <div class="col-text">
          ${sceneHeader(scene)}
          <p class="lead" ${motion("blur", 1.1, { dur: 0.9 })}>${escapeHtml(scene.intro)}</p>
        </div>
        <div class="stack">
          ${items.map((item, itemIndex) => {
            const appearAt = timing.beatStart(itemIndex + 1);
            const glowUntil = itemIndex < items.length - 1 ? timing.beatStart(itemIndex + 2) : timing.sceneDuration;
            const insightAt = timing.cueTime(item.insightCue);
            return `
              <div class="question glowable" ${motion("flip", appearAt)} ${glowWindow(appearAt, glowUntil)}>
                <div class="q-badge mono">Q${itemIndex + 1}</div>
                <div class="q-body">
                  <div class="q-text">${escapeHtml(item.question)}</div>
                  <div class="insight" ${motion("slide-right", insightAt, { dur: 0.6 })}>${icon("arrow-right", 26, 2.5)} ${escapeHtml(item.insight)}</div>
                </div>
              </div>`;
          }).join("")}
        </div>
      </div>`;
  },

  ladder(scene, timing) {
    return `
      <div class="ladder-scene">
        <div class="ladder-header">
          <div>${sceneHeader(scene)}</div>
          <div class="drop-chip" ${motion("pop", timing.beatStart(0) + 2.6)}>${icon("trending-up", 30, 2.5)}<span>Price per SMS falls up to <b>${escapeHtml(scene.perSmsDrop)}</b></span></div>
        </div>
        <div class="ladder">
          ${scene.rows.map((row, rowIndex) => {
            const appearAt = timing.beatStart(rowIndex + 1);
            const glowUntil = rowIndex < scene.rows.length - 1 ? timing.beatStart(rowIndex + 2) : timing.sceneDuration;
            const badge = row.savings
              ? `<div class="badge save" ${motion("pop", timing.cueTime(row.savingsCue))}>Save GH₵ <span ${motion("count", timing.cueTime(row.savingsCue), { to: row.savings, dur: 1.2 })}>0</span></div>`
              : `<div class="badge note" ${motion("pop", row.noteCue ? timing.cueTime(row.noteCue) : appearAt + 0.9)}>${escapeHtml(row.note)}</div>`;
            const priceValue = Number(row.price.replace(/,/g, ""));
            return `
              <div class="rung" ${motion("fade", appearAt, { dur: 0.4 })}>
                ${badge}
                <div class="rung-price">GH₵ <span ${motion("count", appearAt + 0.2, { to: priceValue, dur: 1.1 })}>0</span></div>
                <div class="bar-track" style="height: calc(var(--bar-max) * ${row.barHeight})">
                  <div class="bar glowable ${rowIndex === scene.rows.length - 1 ? "bar-gold" : ""}" ${motion("grow-y", appearAt, { dur: 0.9 })} ${glowWindow(appearAt, glowUntil)}></div>
                </div>
                <div class="rung-name">${escapeHtml(row.name)}</div>
                <div class="rung-meta">${escapeHtml(row.units)} SMS · <span class="mono">${escapeHtml(row.perSms)}p</span>/SMS</div>
              </div>`;
          }).join("")}
        </div>
      </div>`;
  },

  objections(scene, timing) {
    return `
      <div class="column-scene">
        ${sceneHeader(scene)}
        <div class="objections">
          ${scene.cards.map((card, cardIndex) => {
            const appearAt = timing.beatStart(cardIndex + 1);
            const glowUntil = cardIndex < scene.cards.length - 1 ? timing.beatStart(cardIndex + 2) : timing.sceneDuration;
            return `
              <div class="objection glowable" ${motion("flip", appearAt)} ${glowWindow(appearAt, glowUntil)}>
                <div class="objection-icon" ${motion("pop", appearAt + 0.25)}>${icon(card.icon, 44)}</div>
                <div class="objection-body">
                  <div class="q">${escapeHtml(card.q)}</div>
                  <div class="divider" ${motion("grow-x", appearAt + 0.6, { dur: 0.5 })}></div>
                  <div class="a" ${motion("rise", appearAt + 0.9, { dist: 24 })}>${escapeHtml(card.a)}</div>
                </div>
              </div>`;
          }).join("")}
        </div>
      </div>`;
  },

  demo(scene, timing) {
    const report = scene.sampleReport;
    const deliveredFraction = report.delivered / report.sent;
    const reportAt = timing.beatStart(2);
    const growthAt = timing.beatStart(3);
    const testMessageAt = timing.cueTime(scene.testMessageCue);
    const buzzAt = timing.cueTime(scene.buzzCue);
    const hourlyDeliveries = [0.35, 0.55, 0.8, 1, 0.9, 0.7, 0.62, 0.48, 0.4, 0.3, 0.22, 0.15];
    const chipAngles = [-150, -30, 30, 150];

    return `
      <div class="split">
        <div class="col-text">
          ${sceneHeader(scene)}
          <div class="steps">
            <div class="steps-line" ${motion("grow-y", timing.beatStart(1), { dur: timing.beatStart(3) - timing.beatStart(1) + 0.6 })}></div>
            ${scene.steps.map((step, stepIndex) => {
              const appearAt = timing.beatStart(stepIndex + 1);
              const glowUntil = stepIndex < scene.steps.length - 1 ? timing.beatStart(stepIndex + 2) : timing.sceneDuration;
              return `
                <div class="step glowable" ${motion("slide-right", appearAt)} ${glowWindow(appearAt, glowUntil)}>
                  <div class="step-icon">${icon(step.icon, 34)}</div>
                  <div><b>${escapeHtml(step.title)}</b><span>${escapeHtml(step.text)}</span></div>
                </div>`;
            }).join("")}
          </div>
        </div>
        <div class="visual">
          <div class="window" ${motion("window", 0.4, { until: reportAt })}>
            ${phoneMockup([{ sender: "Nexbridge Demo", text: "Hello from Nexbridge Connect! This is your live test message.", at: testMessageAt }], 0, [buzzAt])}
          </div>
          <div class="window" ${motion("window", reportAt, { until: growthAt })}>
            <div class="report">
              <div class="report-head"><span>${icon("send", 26)} Sample campaign report</span><span class="live-dot">Live</span></div>
              <div class="report-body">
                <div class="donut">
                  <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="48" class="donut-track"/>
                    <circle cx="60" cy="60" r="48" class="donut-fill" pathLength="1" ${motion("draw", reportAt + 0.5, { dur: 1.6, frac: deliveredFraction.toFixed(3) })}/></svg>
                  <div class="donut-label"><span ${motion("count", reportAt + 0.5, { to: Math.round(deliveredFraction * 100), dur: 1.6, suffix: "%" })}>0%</span><small>delivered</small></div>
                </div>
                <div class="report-stats">
                  ${[["Sent", report.sent, ""], ["Delivered", report.delivered, "ok"], ["Failed", report.failed, "warn"]].map(([label, value, tone], statIndex) => `
                    <div class="report-stat ${tone}" ${motion("rise", reportAt + 0.7 + statIndex * 0.15, { dist: 20 })}>
                      <small>${label}</small><b ${motion("count", reportAt + 0.7, { to: value, dur: 1.5 })}>0</b>
                    </div>`).join("")}
                </div>
              </div>
              <div class="hourly">
                ${hourlyDeliveries.map((barHeight, barIndex) => `
                  <div class="hourly-bar" style="height:${barHeight * 100}%" ${motion("grow-y", reportAt + 1 + barIndex * 0.06, { dur: 0.6 })}></div>`).join("")}
              </div>
            </div>
          </div>
          <div class="window" ${motion("window", growthAt, { until: timing.sceneDuration + 5 })}>
            <div class="growth">
              <svg class="growth-lines" viewBox="-380 -320 760 640">
                ${chipAngles.map((angleDegrees, chipIndex) => {
                  const angleRadians = (angleDegrees * Math.PI) / 180;
                  return `<line x1="0" y1="0" x2="${Math.cos(angleRadians) * GROWTH_RADIUS_X}" y2="${Math.sin(angleRadians) * GROWTH_RADIUS_Y}" pathLength="1" ${motion("draw", timing.cueTime(scene.growthChips[chipIndex].cue) - 0.2, { dur: 0.5 })}/>`;
                }).join("")}
              </svg>
              <div class="growth-core" ${motion("pop", growthAt + 0.2)}>${pulseRings(growthAt + 0.6)}<div class="core-inner">${icon("building-2", 54)}<span>Your customer</span></div></div>
              ${scene.growthChips.map((chip, chipIndex) => {
                const angleRadians = (chipAngles[chipIndex] * Math.PI) / 180;
                return `<div class="growth-chip" style="left: calc(50% + ${Math.cos(angleRadians) * GROWTH_RADIUS_X}px); top: calc(50% + ${Math.sin(angleRadians) * GROWTH_RADIUS_Y}px)">
                  <div ${motion("pop", timing.cueTime(chip.cue))}>${icon(chipIndex === 3 ? "users" : "sparkles", 26)} ${escapeHtml(chip.label)}</div></div>`;
              }).join("")}
            </div>
          </div>
        </div>
      </div>`;
  },

  recap(scene, timing) {
    return `
      <div class="column-scene">
        ${sceneHeader(scene)}
        <div class="recap">
          ${scene.items.map((item, itemIndex) => {
            const appearAt = timing.cueTime(item.cue);
            return `
              <div class="recap-item" ${motion("rise", appearAt, { dist: 30 })}>
                <div class="check" ${motion("pop", appearAt + 0.15)}>${icon("check", 34, 3.2)}</div>
                <span class="mono recap-number">0${itemIndex + 1}</span>${escapeHtml(item.text)}
              </div>`;
          }).join("")}
        </div>
      </div>`;
  },

  outro(scene, timing) {
    return `
      <div class="center kenburns" ${motion("kenburns", 0)}>
        <div class="logo-wrap">${pulseRings(0.8)}${animatedBrandMark(isPortrait ? 170 : 150, 0.1)}</div>
        <div class="kicker" ${motion("rise", 0.5)}>${escapeHtml(scene.kicker)}</div>
        <p class="sub big" ${motion("blur", timing.cueTime(scene.subheadingCue), { dur: 0.9 })}>${escapeHtml(scene.subheading)}</p>
        <h1 class="headline hero tagline">
          ${scene.taglineWords.map((word) => `<span class="word" ${motion("blur", timing.cueTime(word.cue), { dur: 0.7 })}>${escapeHtml(word.text)}</span>`).join(" ")}
        </h1>
        <div class="cta" ${motion("pop", timing.cueTime(scene.cta.cue))}>${icon("crown", 32)} ${escapeHtml(scene.cta.text)}</div>
      </div>`;
  },
};

function phoneMockup(notifications, slideInAt, buzzTimes = notifications.map((notification) => notification.at)) {
  return `
    <div class="phone-slide" ${motion("slide-left", slideInAt, { dur: 0.9 })}>
      <div class="phone-float" ${motion("float", 0)}>
        <div class="phone" ${motion("buzz", 0, { times: buzzTimes.map((time) => time.toFixed(3)).join(",") })}>
          <div class="screen">
            <div class="island"></div>
            <div class="lock-time">9:41</div>
            <div class="lock-date">Monday, 21 December</div>
            <div class="notifications">
              ${notifications.map((notification) => `
                <div class="notification" ${motion("drop", notification.at, { dur: 0.6 })}>
                  <div class="app-icon">${icon("message-circle", 26, 2.4)}</div>
                  <div class="notification-body">
                    <div class="notification-top"><b>${escapeHtml(notification.sender)}</b><small>now</small></div>
                    <div>${escapeHtml(notification.text)}</div>
                  </div>
                </div>`).join("")}
            </div>
            <div class="home-bar"></div>
          </div>
        </div>
      </div>
    </div>`;
}

// ---------- page shell, styles and the in-page animation engine ----------

const pageStyles = `
  @import url('https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@500;700;800&family=Instrument+Sans:wght@400;500;600;700&family=Geist+Mono:wght@500;600&display=swap');
  * { box-sizing: border-box; margin: 0; }
  :root { --gold: #e9a52c; --gold-soft: #f0bd52; --teal: #178671; --teal-bright: #2fb597; --night: #061714; --bar-max: 340px; }
  body { width: ${VIEWPORT.width}px; height: ${VIEWPORT.height}px; overflow: hidden; color: #fff; background: var(--night);
    font-family: 'Instrument Sans', sans-serif; -webkit-font-smoothing: antialiased; }
  .mono { font-family: 'Geist Mono', monospace; }

  #background, #stage, #chrome, #blackout { position: absolute; inset: 0; }
  .orb { position: absolute; width: 1500px; height: 1500px; border-radius: 50%; left: 0; top: 0; }
  .orb.teal { background: radial-gradient(circle, rgba(23,134,113,.42), rgba(23,134,113,0) 62%); }
  .orb.gold { background: radial-gradient(circle, rgba(233,165,44,.20), rgba(233,165,44,0) 62%); }
  .orb.deep { background: radial-gradient(circle, rgba(12,90,78,.55), rgba(12,90,78,0) 62%); }
  .gridlines { position: absolute; inset: -80px; background-image: linear-gradient(rgba(255,255,255,.04) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255,255,255,.04) 1px, transparent 1px); background-size: 80px 80px; }
  #network { position: absolute; inset: 0; opacity: .55; }
  #network line { stroke: rgba(95,211,184,.16); stroke-width: 1.2; }
  #network .node { fill: rgba(95,211,184,.5); }
  #network .signal { fill: var(--gold); }
  .bignum { position: absolute; right: -40px; bottom: -150px; font-family: 'Bricolage Grotesque'; font-weight: 800; font-size: 720px;
    line-height: 1; color: transparent; -webkit-text-stroke: 2px rgba(255,255,255,.055); letter-spacing: -.05em; }
  .vignette { position: absolute; inset: 0; background: radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,.45) 100%); }

  .brand { position: absolute; top: 52px; left: 120px; display: flex; align-items: center; gap: 16px;
    font-family: 'Bricolage Grotesque'; font-size: 30px; font-weight: 700; letter-spacing: -.02em; }
  .brand span { font-weight: 500; color: rgba(255,255,255,.55); }
  .scene-label { position: absolute; top: 60px; right: 120px; font-family: 'Geist Mono'; font-size: 22px; letter-spacing: .12em;
    color: rgba(255,255,255,.5); text-transform: uppercase; }
  .scene-label b { color: var(--gold-soft); font-weight: 600; }
  .progress { position: absolute; left: 120px; right: 120px; bottom: 50px; height: 5px; border-radius: 3px; background: rgba(255,255,255,.1); }
  .progress-fill { height: 100%; border-radius: 3px; background: linear-gradient(90deg, var(--teal), var(--gold)); box-shadow: 0 0 18px rgba(233,165,44,.6); }
  #blackout { background: #000; opacity: 0; }

  .stage-inner { position: absolute; left: 120px; right: 120px; top: 150px; bottom: 100px; }
  .kicker { display: inline-block; align-self: flex-start; padding: 10px 22px; border-radius: 999px; background: rgba(233,165,44,.14);
    border: 1px solid rgba(233,165,44,.35); color: var(--gold-soft); font-weight: 700; font-size: 24px; letter-spacing: .16em; text-transform: uppercase; }
  .headline { font-family: 'Bricolage Grotesque'; font-weight: 800; font-size: 92px; letter-spacing: -.04em; line-height: 1.02; margin: 26px 0 0; }
  .headline .word { display: inline-block; }
  .hero { font-size: 128px; text-align: center; max-width: 1500px; }
  .lead { font-size: 36px; line-height: 1.4; color: rgba(255,255,255,.72); margin-top: 34px; max-width: 640px; }
  .sub { font-size: 40px; color: rgba(255,255,255,.72); text-align: center; }
  .sub.big { font-size: 44px; }

  .split { display: grid; grid-template-columns: .92fr 1.08fr; gap: 90px; height: 100%; align-items: center; }
  .col-text { display: flex; flex-direction: column; }
  .stack { display: flex; flex-direction: column; gap: 20px; }
  .column-scene { display: flex; flex-direction: column; height: 100%; justify-content: center; }
  .center { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 30px; text-align: center; }
  .center .kicker { align-self: center; }

  .glowable { position: relative; }
  .glowable::after { content: ""; position: absolute; inset: -2px; border-radius: inherit; border: 2px solid var(--gold); pointer-events: none;
    box-shadow: 0 0 48px rgba(233,165,44,.28), inset 0 0 30px rgba(233,165,44,.08); opacity: var(--glow, 0); }
  .card-surface, .industry, .question, .objection, .step, .say-card, .recap-item, .report {
    background: linear-gradient(160deg, rgba(255,255,255,.085), rgba(255,255,255,.025)); border: 1px solid rgba(255,255,255,.1);
    box-shadow: 0 30px 60px rgba(0,0,0,.25); }

  .logo-wrap { position: relative; display: grid; place-items: center; }
  .brandmark { filter: drop-shadow(0 20px 50px rgba(23,134,113,.55)); }
  .svgpop { transform-box: fill-box; transform-origin: center; }
  .ring { position: absolute; width: 100%; height: 100%; border-radius: 34%; border: 2px solid rgba(233,165,44,.6); }
  .move-chips { display: flex; gap: 16px; margin-top: 26px; flex-wrap: wrap; justify-content: center; }
  .move-chip { padding: 16px 26px; border-radius: 999px; background: rgba(255,255,255,.07); border: 1px solid rgba(255,255,255,.14); font-size: 28px; font-weight: 600; display: flex; gap: 14px; }
  .move-chip .mono { color: var(--gold-soft); }

  .stat { display: flex; align-items: center; gap: 24px; margin-top: 48px; }
  .stat-number { font-family: 'Bricolage Grotesque'; font-weight: 800; font-size: 120px; line-height: 1; color: var(--gold-soft); }
  .stat-label { font-size: 30px; color: rgba(255,255,255,.7); max-width: 340px; line-height: 1.3; }

  .industry { display: flex; align-items: center; gap: 26px; padding: 22px 26px; border-radius: 24px; }
  .icon-tile { flex: none; width: 76px; height: 76px; border-radius: 20px; display: grid; place-items: center;
    background: linear-gradient(145deg, #22a88b, #0d6b5b); box-shadow: 0 10px 24px rgba(23,134,113,.4); }
  .industry-text { flex: 1; display: flex; flex-direction: column; gap: 6px; }
  .industry-text b { font-size: 33px; } .industry-text span { font-size: 26px; color: rgba(255,255,255,.62); }
  .sms-chip { display: flex; align-items: center; gap: 10px; padding: 12px 18px; border-radius: 16px 16px 16px 4px; white-space: nowrap;
    background: rgba(233,165,44,.14); color: #f7d48f; font-size: 22px; font-weight: 600; }

  .say-card { border-radius: 28px; padding: 36px 42px; margin-top: 34px; }
  .say-card .label { display: flex; align-items: center; gap: 10px; font-size: 24px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; margin-bottom: 16px; }
  .bad .label { color: #f08a7a; } .good .label { color: #5fd3b8; }
  .say-card .quote { font-family: 'Bricolage Grotesque'; font-size: 54px; font-weight: 700; line-height: 1.12; letter-spacing: -.02em; }
  .good { background: linear-gradient(160deg, rgba(233,165,44,.16), rgba(233,165,44,.04)); }
  .strike-host { position: relative; display: inline-block; color: rgba(255,255,255,.7); }
  .strike { position: absolute; left: -4px; right: -4px; top: 52%; height: 6px; border-radius: 3px; background: #f08a7a; transform-origin: left; }

  .visual { position: relative; height: 100%; display: grid; place-items: center; }
  .window { position: absolute; inset: 0; display: grid; place-items: center; }
  .phone { width: 410px; height: 830px; border-radius: 64px; padding: 14px; background: linear-gradient(145deg, #2a2f2e, #0b0d0d);
    box-shadow: 0 60px 120px rgba(0,0,0,.6), 0 0 0 2px rgba(255,255,255,.12), inset 0 0 0 2px rgba(0,0,0,.6); }
  .screen { position: relative; height: 100%; border-radius: 52px; overflow: hidden;
    background: radial-gradient(500px 400px at 80% 10%, rgba(47,181,151,.55), transparent 70%), radial-gradient(400px 400px at 10% 90%, rgba(233,165,44,.35), transparent 70%), linear-gradient(170deg, #0d3b33, #06201c); }
  .island { position: absolute; top: 16px; left: 50%; width: 120px; height: 36px; margin-left: -60px; border-radius: 20px; background: #000; }
  .lock-time { margin-top: 84px; text-align: center; font-family: 'Bricolage Grotesque'; font-weight: 500; font-size: 104px; letter-spacing: -.03em; }
  .lock-date { text-align: center; font-size: 22px; font-weight: 600; color: rgba(255,255,255,.8); }
  .notifications { position: absolute; left: 16px; right: 16px; top: 300px; display: flex; flex-direction: column; gap: 12px; }
  .notification { display: flex; gap: 14px; padding: 16px; border-radius: 24px; background: rgba(240,248,246,.9); color: #0b1b18; box-shadow: 0 12px 30px rgba(0,0,0,.3); }
  .notification .app-icon { flex: none; width: 44px; height: 44px; border-radius: 12px; display: grid; place-items: center; background: #34c759; color: #fff; }
  .notification-body { font-size: 19px; line-height: 1.32; }
  .notification-top { display: flex; justify-content: space-between; margin-bottom: 2px; } .notification-top small { color: #5d6b68; font-size: 16px; }
  .home-bar { position: absolute; bottom: 12px; left: 50%; width: 140px; height: 5px; margin-left: -70px; border-radius: 3px; background: rgba(255,255,255,.7); }

  .question { display: flex; gap: 28px; align-items: flex-start; padding: 34px 36px; border-radius: 26px; transform-origin: top center; }
  .q-badge { flex: none; width: 74px; height: 74px; border-radius: 20px; display: grid; place-items: center; font-size: 28px; font-weight: 600;
    background: linear-gradient(145deg, #22a88b, #0d6b5b); }
  .q-text { font-family: 'Bricolage Grotesque'; font-size: 42px; font-weight: 700; line-height: 1.15; letter-spacing: -.02em; }
  .insight { display: flex; align-items: center; gap: 10px; margin-top: 14px; font-size: 27px; font-weight: 600; color: var(--gold-soft); }

  .ladder-scene { display: flex; flex-direction: column; height: 100%; }
  .ladder-header { display: flex; justify-content: space-between; align-items: flex-end; }
  .ladder-header > div:first-child { display: flex; flex-direction: column; }
  .drop-chip { display: flex; align-items: center; gap: 14px; padding: 18px 26px; border-radius: 20px; font-size: 28px;
    background: rgba(23,134,113,.25); border: 1px solid rgba(95,211,184,.35); color: #bff0e3; }
  .drop-chip svg { transform: scaleY(-1); color: #5fd3b8; } .drop-chip b { color: #fff; }
  .ladder { flex: 1; display: grid; grid-template-columns: repeat(4, 1fr); gap: 44px; align-items: end; margin-top: 30px; }
  .rung { display: flex; flex-direction: column; align-items: stretch; text-align: center; }
  .badge { align-self: center; padding: 10px 22px; border-radius: 999px; font-size: 24px; font-weight: 700; margin-bottom: 14px; }
  .badge.save { background: var(--gold); color: #1d1405; box-shadow: 0 10px 30px rgba(233,165,44,.45); }
  .badge.note { background: rgba(95,211,184,.18); color: #8fe6d1; }
  .rung-price { font-family: 'Bricolage Grotesque'; font-weight: 800; font-size: 46px; color: var(--gold-soft); margin-bottom: 14px; }
  .bar-track { display: flex; align-items: flex-end; }
  .bar { width: 100%; height: 100%; border-radius: 22px 22px 8px 8px; transform-origin: bottom;
    background: linear-gradient(180deg, #2fb597, #0d6b5b); box-shadow: 0 20px 50px rgba(23,134,113,.35); }
  .bar-gold { background: linear-gradient(180deg, #f0bd52, #b56b0f); box-shadow: 0 20px 50px rgba(233,165,44,.35); }
  .rung-name { font-family: 'Bricolage Grotesque'; font-weight: 800; font-size: 40px; margin-top: 18px; }
  .rung-meta { font-size: 24px; color: rgba(255,255,255,.62); margin-top: 4px; }

  .objections { display: grid; grid-template-columns: repeat(3, 1fr); gap: 36px; margin-top: 50px; }
  .objection { padding: 44px 40px; border-radius: 30px; min-height: 470px; transform-origin: top center; }
  .objection-icon { width: 88px; height: 88px; border-radius: 26px; display: grid; place-items: center; margin-bottom: 30px;
    background: rgba(233,165,44,.15); color: var(--gold-soft); border: 1px solid rgba(233,165,44,.35); }
  .q { font-family: 'Bricolage Grotesque'; font-size: 48px; font-weight: 800; line-height: 1.1; letter-spacing: -.02em; }
  .divider { width: 90px; height: 6px; border-radius: 3px; background: var(--gold); margin: 28px 0; transform-origin: left; }
  .a { font-size: 32px; line-height: 1.42; color: rgba(255,255,255,.8); }

  .steps { position: relative; display: flex; flex-direction: column; gap: 22px; margin-top: 46px; }
  .steps-line { position: absolute; left: 47px; top: 40px; bottom: 40px; width: 3px; background: linear-gradient(var(--teal), var(--gold)); transform-origin: top; }
  .step { position: relative; display: flex; align-items: center; gap: 26px; padding: 22px 28px 22px 10px; border-radius: 24px; background: none; border: none; box-shadow: none; }
  .step-icon { flex: none; width: 76px; height: 76px; border-radius: 22px; display: grid; place-items: center; background: linear-gradient(145deg, #22a88b, #0d6b5b); }
  .step b { display: block; font-size: 34px; } .step span { font-size: 26px; color: rgba(255,255,255,.65); }

  .report { width: 680px; border-radius: 32px; padding: 36px; }
  .report-head { display: flex; justify-content: space-between; align-items: center; font-size: 26px; font-weight: 700; }
  .report-head span:first-child { display: flex; gap: 12px; align-items: center; }
  .live-dot { font-size: 20px; padding: 6px 16px; border-radius: 999px; background: rgba(95,211,184,.18); color: #8fe6d1; }
  .report-body { display: flex; gap: 36px; align-items: center; margin-top: 28px; }
  .donut { position: relative; width: 250px; height: 250px; flex: none; }
  .donut svg { width: 100%; height: 100%; transform: rotate(-90deg); }
  .donut-track { fill: none; stroke: rgba(255,255,255,.1); stroke-width: 13; }
  .donut-fill { fill: none; stroke: var(--teal-bright); stroke-width: 13; stroke-linecap: round; stroke-dasharray: 1; }
  .donut-label { position: absolute; inset: 0; display: grid; place-content: center; text-align: center; }
  .donut-label span { font-family: 'Bricolage Grotesque'; font-weight: 800; font-size: 64px; } .donut-label small { font-size: 22px; color: rgba(255,255,255,.6); }
  .report-stats { flex: 1; display: flex; flex-direction: column; gap: 14px; }
  .report-stat { display: flex; justify-content: space-between; align-items: center; padding: 16px 22px; border-radius: 16px; background: rgba(255,255,255,.06); }
  .report-stat small { font-size: 22px; color: rgba(255,255,255,.65); } .report-stat b { font-family: 'Geist Mono'; font-size: 30px; }
  .report-stat.ok b { color: #5fd3b8; } .report-stat.warn b { color: #f0a27a; }
  .hourly { display: flex; align-items: flex-end; gap: 10px; height: 110px; margin-top: 30px; }
  .hourly-bar { flex: 1; border-radius: 6px 6px 2px 2px; background: linear-gradient(180deg, var(--gold), rgba(233,165,44,.3)); transform-origin: bottom; }

  .growth { position: relative; width: 760px; height: 640px; }
  .growth-lines { position: absolute; inset: 0; width: 100%; height: 100%; }
  .growth-lines line { stroke: rgba(233,165,44,.6); stroke-width: 3; stroke-dasharray: 1; }
  .growth-core { position: absolute; left: 50%; top: 50%; width: 250px; height: 250px; margin: -125px 0 0 -125px; display: grid; place-items: center; }
  .growth-core .ring { border-radius: 50%; }
  .core-inner { position: relative; width: 100%; height: 100%; border-radius: 50%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px;
    background: radial-gradient(circle at 30% 30%, #22a88b, #0d5a4d); box-shadow: 0 30px 70px rgba(23,134,113,.5); font-size: 26px; font-weight: 700; }
  .growth-chip { position: absolute; transform: translate(-50%, -50%); }
  .growth-chip > div { display: flex; align-items: center; gap: 10px; padding: 18px 26px; border-radius: 999px; white-space: nowrap;
    background: #10302b; border: 1px solid rgba(233,165,44,.5); font-size: 28px; font-weight: 700; color: #f7d48f; box-shadow: 0 16px 40px rgba(0,0,0,.35); }

  .recap { display: grid; grid-template-columns: 1fr 1fr; gap: 26px 40px; margin-top: 50px; }
  .recap-item { display: flex; align-items: center; gap: 26px; padding: 28px 34px; border-radius: 24px; font-size: 42px; font-weight: 600; }
  .recap-number { color: rgba(255,255,255,.4); font-size: 28px; }
  .check { flex: none; width: 64px; height: 64px; border-radius: 50%; background: var(--gold); color: #1d1405; display: grid; place-items: center; box-shadow: 0 10px 30px rgba(233,165,44,.45); }

  .tagline { font-size: 100px; white-space: nowrap; } .tagline .word { margin: 0 10px; }
  .cta { display: flex; align-items: center; gap: 16px; padding: 22px 40px; border-radius: 999px; font-size: 36px; font-weight: 700;
    background: linear-gradient(90deg, var(--gold), #f5c766); color: #1d1405; box-shadow: 0 20px 60px rgba(233,165,44,.45); margin-top: 14px; }

  /* ---------- portrait (9:16) adjustments ---------- */
  body.portrait { --bar-max: 760px; }
  .portrait .brand { left: 70px; top: 80px; }
  .portrait .scene-label { right: 70px; top: 90px; font-size: 20px; }
  .portrait .progress { left: 70px; right: 70px; bottom: 80px; }
  .portrait .stage-inner { left: 70px; right: 70px; top: 200px; bottom: 150px; }
  .portrait .bignum { font-size: 560px; bottom: -100px; }
  .portrait .headline { font-size: 86px; }
  .portrait .hero { font-size: 112px; }
  .portrait .tagline { font-size: 100px; } .portrait .tagline .word { display: block; margin: 6px 0; }
  .portrait .split { grid-template-columns: 1fr; grid-template-rows: auto auto; gap: 56px; align-items: stretch; align-content: center; }
  .portrait .lead { font-size: 34px; margin-top: 24px; }
  .portrait .stat { display: none; }
  .portrait .industry { flex-wrap: wrap; padding: 24px; }
  .portrait .industry .sms-chip { margin-left: 102px; }
  .portrait .say-card { margin-top: 24px; padding: 30px 36px; } .portrait .say-card .quote { font-size: 50px; }
  .portrait .visual { min-height: 700px; }
  .portrait .phone-slide { transform-origin: top center; }
  .portrait .visual .phone { zoom: .78; }
  .portrait .ladder-header { flex-direction: column; align-items: flex-start; gap: 30px; }
  .portrait .ladder { gap: 22px; margin-top: 40px; }
  .portrait .rung-price { font-size: 34px; } .portrait .rung-name { font-size: 32px; } .portrait .rung-meta { font-size: 20px; }
  .portrait .badge { font-size: 20px; padding: 8px 14px; }
  .portrait .objections { grid-template-columns: 1fr; gap: 26px; margin-top: 44px; }
  .portrait .objection { min-height: 0; display: flex; gap: 30px; padding: 36px; }
  .portrait .objection-icon { flex: none; margin: 0; }
  .portrait .q { font-size: 44px; } .portrait .divider { margin: 20px 0; } .portrait .a { font-size: 30px; }
  .portrait .steps { margin-top: 30px; gap: 10px; }
  .portrait .report { zoom: .9; }
  .portrait .growth { zoom: .9; }
  .portrait .recap { grid-template-columns: 1fr; gap: 22px; }
  .portrait .recap-item { font-size: 40px; }
  .portrait .move-chips { max-width: 900px; }
`;

// The engine runs inside the page: renderFrame(sceneSeconds, globalSeconds) sets every element's style
// for that instant, so each captured frame is fully deterministic.
const inPageEngine = `
  const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));
  const easeOutCubic = (p) => 1 - Math.pow(1 - p, 3);
  const easeOutBack = (p) => { const overshoot = 1.6; return 1 + (overshoot + 1) * Math.pow(p - 1, 3) + overshoot * Math.pow(p - 1, 2); };
  const easeInOut = (p) => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  const numberFormatter = new Intl.NumberFormat('en-US');
  const DEFAULT_DURATIONS = { rise: .75, 'slide-left': .8, 'slide-right': .8, drop: .6, pop: .6, fade: .6, flip: .85, blur: .8,
    draw: .9, 'grow-y': .8, 'grow-x': .6, count: 1.2, dim: .6, window: .6 };

  const animatedElements = [...document.querySelectorAll('[data-fx]')].map((element) => ({
    element, effect: element.dataset.fx, startSeconds: +element.dataset.at,
    durationSeconds: +(element.dataset.dur || DEFAULT_DURATIONS[element.dataset.fx] || .7),
  }));
  const glowingElements = [...document.querySelectorAll('[data-glow-from]')];

  function applyEffect({ element, effect, startSeconds, durationSeconds }, sceneSeconds, globalSeconds) {
    const progress = clamp((sceneSeconds - startSeconds) / durationSeconds, 0, 1);
    const eased = easeOutCubic(progress);
    const style = element.style;
    switch (effect) {
      case 'rise': style.opacity = eased; style.transform = 'translateY(' + (1 - eased) * (+element.dataset.dist || 40) + 'px)'; break;
      case 'slide-left': style.opacity = Math.min(1, progress * 1.8); style.transform = 'translateX(' + (1 - eased) * 90 + 'px)'; break;
      case 'slide-right': style.opacity = Math.min(1, progress * 1.8); style.transform = 'translateX(' + (eased - 1) * 60 + 'px)'; break;
      case 'drop': { const back = easeOutBack(progress); style.opacity = Math.min(1, progress * 2.5);
        style.transform = 'translateY(' + (1 - back) * -60 + 'px) scale(' + (.92 + .08 * back) + ')'; break; }
      case 'pop': { const back = easeOutBack(progress); style.opacity = Math.min(1, progress * 2.5); style.transform = 'scale(' + (.35 + .65 * back) + ')'; break; }
      case 'fade': style.opacity = eased; break;
      case 'flip': style.opacity = Math.min(1, progress * 2); style.transform = 'perspective(1400px) rotateX(' + (1 - eased) * 75 + 'deg)'; break;
      case 'blur': style.opacity = eased; style.filter = progress >= 1 ? 'none' : 'blur(' + (1 - eased) * 16 + 'px)'; break;
      case 'draw': { const finalFraction = +(element.dataset.frac || 1);
        style.strokeDasharray = '1'; style.strokeDashoffset = 1 - easeInOut(progress) * finalFraction;
        style.opacity = sceneSeconds < startSeconds ? 0 : 1; break; }
      case 'grow-y': style.transform = 'scaleY(' + easeOutCubic(progress) + ')'; break;
      case 'grow-x': style.transform = 'scaleX(' + easeOutCubic(progress) + ')'; break;
      case 'count': element.textContent = (element.dataset.prefix || '') + numberFormatter.format(Math.round(+element.dataset.to * easeOutCubic(progress))) + (element.dataset.suffix || ''); break;
      case 'dim': style.opacity = 1 - eased * (1 - +element.dataset.to); break;
      case 'ring': { if (sceneSeconds < startSeconds) { style.opacity = 0; break; }
        const period = +element.dataset.period; const phase = ((sceneSeconds - startSeconds) % period) / period;
        style.opacity = (1 - phase) * .6; style.transform = 'scale(' + (1 + phase * .9) + ')'; break; }
      case 'window': { const fadeIn = clamp((sceneSeconds - startSeconds) / .6, 0, 1); const fadeOut = clamp((+element.dataset.until - sceneSeconds) / .5, 0, 1);
        const visibility = easeOutCubic(Math.min(fadeIn, fadeOut)); style.opacity = visibility; style.transform = 'scale(' + (.94 + .06 * visibility) + ')'; break; }
      case 'float': style.transform = 'translateY(' + Math.sin(globalSeconds * .9) * 12 + 'px) rotate(' + Math.sin(globalSeconds * .6) * .8 + 'deg)'; break;
      case 'buzz': { let offset = 0;
        for (const buzzTime of element.dataset.times.split(',').filter(Boolean).map(Number)) {
          const sinceBuzz = sceneSeconds - buzzTime;
          if (sinceBuzz >= 0 && sinceBuzz < .55) offset += Math.sin(sinceBuzz * 90) * 9 * (1 - sinceBuzz / .55);
        }
        style.transform = 'translateX(' + offset + 'px) rotate(' + offset * .15 + 'deg)'; break; }
      case 'kenburns': style.transform = 'scale(' + (1 + .045 * sceneSeconds / SCENE_DURATION) + ')'; break;
    }
  }

  // Seeded random so the background network is identical in every scene (it must look continuous).
  function seededRandom(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let value = Math.imul(seed ^ seed >>> 15, 1 | seed);
    value = value + Math.imul(value ^ value >>> 7, 61 | value) ^ value; return ((value ^ value >>> 14) >>> 0) / 4294967296; }; }
  const random = seededRandom(42);
  const networkNodes = Array.from({ length: 24 }, () => ({ x: random() * innerWidth, y: random() * innerHeight, drift: random() * 6.28 }));
  const networkLinks = [];
  networkNodes.forEach((node, nodeIndex) => {
    networkNodes.map((other, otherIndex) => ({ otherIndex, distance: Math.hypot(other.x - node.x, other.y - node.y) }))
      .filter(({ otherIndex }) => otherIndex !== nodeIndex).sort((a, b) => a.distance - b.distance).slice(0, 2)
      .forEach(({ otherIndex }) => networkLinks.push([nodeIndex, otherIndex]));
  });
  const networkSignals = Array.from({ length: 14 }, () => ({ link: Math.floor(random() * networkLinks.length), speed: .12 + random() * .2, offset: random() }));
  const networkSvg = document.getElementById('network');
  const svgNamespace = 'http://www.w3.org/2000/svg';
  const linkElements = networkLinks.map(() => networkSvg.appendChild(document.createElementNS(svgNamespace, 'line')));
  const nodeElements = networkNodes.map(() => { const circle = networkSvg.appendChild(document.createElementNS(svgNamespace, 'circle')); circle.setAttribute('class', 'node'); return circle; });
  const signalElements = networkSignals.map(() => { const circle = networkSvg.appendChild(document.createElementNS(svgNamespace, 'circle')); circle.setAttribute('class', 'signal'); circle.setAttribute('r', 3.2); return circle; });

  function renderBackground(globalSeconds) {
    const orbs = document.querySelectorAll('.orb');
    const orbPaths = [[.75, .05, .07, .09], [-.15, .7, .05, .06], [.3, .55, .04, .08]];
    orbs.forEach((orb, orbIndex) => {
      const [anchorX, anchorY, speedX, speedY] = orbPaths[orbIndex];
      const x = innerWidth * anchorX + Math.sin(globalSeconds * speedX * 2 + orbIndex) * 220 - 750;
      const y = innerHeight * anchorY + Math.cos(globalSeconds * speedY * 2 + orbIndex) * 160 - 750;
      orb.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    });
    document.querySelector('.gridlines').style.transform = 'translate(' + (-(globalSeconds * 6) % 80) + 'px,' + (-(globalSeconds * 3) % 80) + 'px)';
    const nodePositions = networkNodes.map((node) => [node.x + Math.sin(globalSeconds * .25 + node.drift) * 18, node.y + Math.cos(globalSeconds * .2 + node.drift) * 14]);
    networkLinks.forEach(([fromIndex, toIndex], linkIndex) => {
      const line = linkElements[linkIndex];
      line.setAttribute('x1', nodePositions[fromIndex][0]); line.setAttribute('y1', nodePositions[fromIndex][1]);
      line.setAttribute('x2', nodePositions[toIndex][0]); line.setAttribute('y2', nodePositions[toIndex][1]);
    });
    nodePositions.forEach(([x, y], nodeIndex) => { nodeElements[nodeIndex].setAttribute('cx', x); nodeElements[nodeIndex].setAttribute('cy', y);
      nodeElements[nodeIndex].setAttribute('r', 3 + Math.sin(globalSeconds * 1.5 + nodeIndex) * 1.2); });
    networkSignals.forEach((signal, signalIndex) => {
      const [fromIndex, toIndex] = networkLinks[signal.link];
      const travel = (globalSeconds * signal.speed + signal.offset) % 1;
      signalElements[signalIndex].setAttribute('cx', nodePositions[fromIndex][0] + (nodePositions[toIndex][0] - nodePositions[fromIndex][0]) * travel);
      signalElements[signalIndex].setAttribute('cy', nodePositions[fromIndex][1] + (nodePositions[toIndex][1] - nodePositions[fromIndex][1]) * travel);
      signalElements[signalIndex].setAttribute('opacity', Math.sin(travel * Math.PI));
    });
    const bigNumber = document.querySelector('.bignum');
    if (bigNumber) bigNumber.style.transform = 'translate(' + Math.sin(globalSeconds * .12) * 40 + 'px,' + Math.cos(globalSeconds * .1) * 20 + 'px)';
    document.querySelector('.progress-fill').style.width = (globalSeconds / TOTAL_DURATION * 100) + '%';
  }

  window.renderFrame = (sceneSeconds, globalSeconds) => {
    renderBackground(globalSeconds);
    for (const animated of animatedElements) applyEffect(animated, sceneSeconds, globalSeconds);
    for (const element of glowingElements) {
      const glowIn = clamp((sceneSeconds - +element.dataset.glowFrom) / .4, 0, 1);
      const glowOut = clamp((+element.dataset.glowUntil - sceneSeconds) / .4, 0, 1);
      element.style.setProperty('--glow', Math.min(glowIn, glowOut));
    }
    // Scene exit: the foreground lifts away while the background keeps moving into the next scene.
    const exitProgress = clamp((sceneSeconds - (SCENE_DURATION - .45)) / .45, 0, 1);
    const stage = document.getElementById('stage');
    stage.style.opacity = IS_LAST_SCENE ? 1 : 1 - exitProgress;
    stage.style.transform = IS_LAST_SCENE ? 'none' : 'translateY(' + -exitProgress * 24 + 'px) scale(' + (1 - exitProgress * .015) + ')';
    if (IS_LAST_SCENE) document.getElementById('blackout').style.opacity = clamp((sceneSeconds - (SCENE_DURATION - 1.6)) / 1.4, 0, 1);
  };
`;

function buildScenePage(sceneIndex) {
  const scene = videoScript.scenes[sceneIndex];
  const sceneTimeline = timeline.scenes[sceneIndex];
  const timing = createSceneTiming(scene, sceneTimeline);
  const isMoveScene = sceneIndex >= 1 && sceneIndex <= MOVE_SCENE_COUNT;
  const isFullBleed = scene.layout === "title" || scene.layout === "outro";
  const staticBrandMark = `<svg width="50" height="50" viewBox="0 0 48 48"><rect width="48" height="48" rx="12" fill="#178671"/>
    <path d="M14 24 C24 24 26 13 36 13 M14 24 H36 M14 24 C24 24 26 35 36 35" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/>
    <circle cx="36" cy="13" r="2.6" fill="#fff"/><circle cx="36" cy="24" r="2.6" fill="#fff"/><circle cx="36" cy="35" r="2.6" fill="#fff"/><circle cx="14" cy="24" r="4.6" fill="#e9a52c"/></svg>`;

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${pageStyles}</style></head>
  <body class="${isPortrait ? "portrait" : ""}">
    <div id="background">
      <div class="orb deep"></div><div class="orb teal"></div><div class="orb gold"></div>
      <div class="gridlines"></div>
      <svg id="network" width="${VIEWPORT.width}" height="${VIEWPORT.height}"></svg>
      ${isMoveScene ? `<div class="bignum">0${sceneIndex}</div>` : ""}
      <div class="vignette"></div>
    </div>
    <div id="chrome">
      ${isFullBleed ? "" : `<div class="brand">${staticBrandMark}<div>Nexbridge<span> Connect</span></div></div>`}
      ${isMoveScene ? `<div class="scene-label">Sales Playbook · <b>0${sceneIndex}</b> / 0${MOVE_SCENE_COUNT}</div>` : ""}
      <div class="progress"><div class="progress-fill"></div></div>
    </div>
    <div id="stage"><div class="stage-inner">${sceneBuilders[scene.layout](scene, timing)}</div></div>
    <div id="blackout"></div>
    <script>
      const SCENE_DURATION = ${sceneTimeline.duration};
      const TOTAL_DURATION = ${timeline.totalDuration};
      const IS_LAST_SCENE = ${sceneIndex === timeline.scenes.length - 1};
      ${inPageEngine}
    </script>
  </body></html>`;
}

async function openScenePage(browser, sceneIndex) {
  const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: 1 });
  await page.setContent(buildScenePage(sceneIndex), { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  return page;
}

// ---------- still previews ----------

async function renderStills(browser) {
  mkdirSync(outputPath, { recursive: true });
  for (const globalSeconds of stillGlobalTimes) {
    const sceneIndex = timeline.scenes.findLastIndex((sceneTimeline) => sceneTimeline.start <= globalSeconds);
    const page = await openScenePage(browser, sceneIndex);
    await page.evaluate(([sceneSeconds, absoluteSeconds]) => window.renderFrame(sceneSeconds, absoluteSeconds),
      [globalSeconds - timeline.scenes[sceneIndex].start, globalSeconds]);
    await page.screenshot({ path: join(outputPath, `still_${String(globalSeconds).padStart(6, "0")}.png`) });
    await page.close();
    console.log(`still at ${globalSeconds}s (scene ${sceneIndex})`);
  }
}

// ---------- full render: scenes in parallel, each piped straight into its own ffmpeg ----------

async function renderSceneVideo(browser, sceneIndex, sceneVideoPath) {
  const sceneTimeline = timeline.scenes[sceneIndex];
  const firstFrame = Math.round(sceneTimeline.start * FRAMES_PER_SECOND);
  const endFrame = Math.round((sceneTimeline.start + sceneTimeline.duration) * FRAMES_PER_SECOND);
  const page = await openScenePage(browser, sceneIndex);
  const devtoolsSession = await page.context().newCDPSession(page);

  const encoder = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FRAMES_PER_SECOND), "-c:v", "mjpeg", "-i", "-",
    "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-r", String(FRAMES_PER_SECOND), sceneVideoPath]);
  const encoderFinished = new Promise((resolve, reject) => encoder.on("close", (exitCode) => exitCode === 0 ? resolve() : reject(new Error(`ffmpeg exited ${exitCode}`))));

  for (let frameNumber = firstFrame; frameNumber < endFrame; frameNumber++) {
    const globalSeconds = frameNumber / FRAMES_PER_SECOND;
    await page.evaluate(([sceneSeconds, absoluteSeconds]) => window.renderFrame(sceneSeconds, absoluteSeconds),
      [globalSeconds - sceneTimeline.start, globalSeconds]);
    const { data } = await devtoolsSession.send("Page.captureScreenshot", { format: "jpeg", quality: 92, optimizeForSpeed: true });
    if (!encoder.stdin.write(Buffer.from(data, "base64"))) await new Promise((resolve) => encoder.stdin.once("drain", resolve));
  }
  encoder.stdin.end();
  await encoderFinished;
  await page.close();
  console.log(`scene ${sceneIndex} done (${endFrame - firstFrame} frames)`);
}

async function renderFullVideo(browser) {
  const temporaryDirectory = join(buildDirectory, isPortrait ? "scenes_portrait" : "scenes_landscape");
  rmSync(temporaryDirectory, { recursive: true, force: true });
  mkdirSync(temporaryDirectory, { recursive: true });
  const sceneVideoPaths = timeline.scenes.map((_, sceneIndex) => join(temporaryDirectory, `scene_${sceneIndex}.mp4`));

  // Longest scenes first so the parallel workers finish at about the same time.
  const sceneQueue = timeline.scenes.map((sceneTimeline, sceneIndex) => ({ sceneIndex, duration: sceneTimeline.duration }))
    .sort((first, second) => second.duration - first.duration);
  const workerCount = Math.max(1, Math.min(4, cpus().length));
  await Promise.all(Array.from({ length: workerCount }, async () => {
    while (sceneQueue.length) {
      const { sceneIndex } = sceneQueue.shift();
      await renderSceneVideo(browser, sceneIndex, sceneVideoPaths[sceneIndex]);
    }
  }));

  const concatListPath = join(temporaryDirectory, "concat.txt");
  writeFileSync(concatListPath, sceneVideoPaths.map((path) => `file '${path}'`).join("\n"));
  await new Promise((resolve, reject) => {
    const muxer = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", concatListPath,
      "-i", join(buildDirectory, "soundtrack.wav"), "-map", "0:v", "-map", "1:a", "-c:v", "copy",
      "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", outputPath], { stdio: "inherit" });
    muxer.on("close", (exitCode) => exitCode === 0 ? resolve() : reject(new Error(`ffmpeg mux exited ${exitCode}`)));
  });
  console.log(`Wrote ${outputPath}`);
}

const browser = await chromium.launch();
try {
  if (stillGlobalTimes) await renderStills(browser);
  else await renderFullVideo(browser);
} finally {
  await browser.close();
}
