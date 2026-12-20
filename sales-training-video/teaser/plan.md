# Teaser plan — "Sell More with Nexbridge Connect"

**Format:** vertical 1080×1920 (WhatsApp Status), 20 s, no voiceover (Status plays muted; every claim is on screen).
**Tone:** default, leaning polished: clean pushes and slides, brand palette (night `#071d1a`, teal `#178671`, gold `#e9a52c`), Bricolage Grotesque display and Instrument Sans text.

## The one line

> Six moves that close more SMS deals. Watch the 4½-minute playbook.

## Structure: hook → reveal → proof

The "product" is the training video itself, so the proof beats show real frames from it
(rendered by `render_motion.mjs --portrait --stills 87.6,166.6,207.6`).

**Proof moment:** beat 4. The bundle ladder fills the screen, the gold Platinum bar towers over the others and "Platinum saves GH₵ 800" lands on the beat. It's the one number a salesperson will repeat to a customer.

## Music

An original synthesized track, `build/teaser_music.py`, at exactly **120 BPM** (1 beat = 0.5 s, 1 bar = 2 s), 20 s long:
- a hit at 0 s;
- open-hat lift from 12 s;
- an accent hit on the call to action at 16 s;
- a held chord, faded out by 20 s.

`build/beats.json` holds the analyser output. It estimates 118.5 BPM with a loose 24.5 ms fit. The track is generated on an exact 120 BPM grid, so cuts use that known grid: every cut below sits on a beat, and the long holds start on bars.

## Beat table (cuts snapped to the 120 BPM grid)

| # | Start | End | Background | On screen | Exact words | Motion | Transition out |
|---|---|---|---|---|---|---|---|
| 1 | 0.0 | 2.0 | gold, full bleed | four words stacked, huge | "Schools. Clinics. Banks. Shops." | word-by-word pop on each beat | push up 0.3 s |
| 2 | 2.0 | 4.0 | night | one line, teal accent on "SMS" | "Every one of them needs SMS." | slide up, settle zoom | push up 0.3 s |
| 3 | 4.0 | 7.0 | night | headline + a card showing the phone receiving fee, clinic and shop messages | "Sell the result, not the SMS." | headline slides in, card ken-burns drift | slide left 0.3 s |
| 4 | 7.0 | 10.0 | teal | headline + chip + a card showing the bundle-ladder frame | "Show the next bundle up." / chip "Platinum saves GH₵ 800" | chip pops on 8.0 (a beat), card drifts | slide left 0.3 s |
| 5 | 10.0 | 13.0 | night | headline + a card showing the objections frame | "Answer “WhatsApp is free.”" | headline slides in, card drifts | push up 0.3 s |
| 6 | 13.0 | 16.0 | gold, full bleed | three short lines | "6 moves." / "4½ minutes." / "One playbook." | lines stagger on beats 13.0 / 13.5 / 14.0 | push up 0.3 s (cut at the 16 s accent) |
| 7 | 16.0 | 20.0 | night | logo mark, kicker chip, CTA headline, wordmark, held | chip "Sales playbook" · "Watch the full video" · "Nexbridge Connect" | logo pops on the 16 s accent, then the text settles; held to the end | end card (music fades over the last 1 s) |

## Track plan (bottom first)

1. **backgrounds**: `b1/bg` … `b7/bg`, full-bleed colour rects, with transitions between them.
2. **media**: `b3/card`, `b4/card`, `b5/card` (rounded image cards), `b7/logo`.
3. **headline**: `b1/headline` … `b7/headline`.
4. **chip**: `b4/chip`, `b7/chip`.
5. **wordmark**: `b7/wordmark`.
6. **audio**: the music bed sits on the page directly, spanning 0–20 s with a 1 s fade-out.

## Story checks

- **One line in one breath?** Yes: "Six moves that close more SMS deals."
- **Proof moment?** The ladder with "Platinum saves GH₵ 800".
- **Every claim shown?** Each proof beat shows the real frame from the training video that teaches it.
- **Specific to this project?** Ghanaian customer types, real bundle savings, the WhatsApp objection. No generic SaaS lines.

## Status

Built and exported with CoDesign (native engine):

- `launch.mp4`: 1080×1920, 20.0 s, H.264 plus AAC music.
- `poster.png`: the beat-4 proof frame at 8.6 s.
- `design.imgly`: the editable source.
- `share-copy.txt`: a one-line post, a two-sentence post and alt text.

The edits are in `build/01-build.js` … `build/04-retime-after-transitions.js`, applied in order.

Changes from the table above:

- Beat 2 accents "SMS" in gold instead of teal, which is too dark to read on night.
- Headlines and cards enter about 0.25 s after each cut, once the 0.3 s background transition has landed.

Environment notes, for running this again in a cloud session:

- The engine needs `cdn.img.ly`, `gateway.img.ly` and `api.img.ly` allowed.
- Its Node process needs `NODE_USE_ENV_PROXY=1` to use the proxy.
- Video export needs `libegl1` plus the GStreamer packages listed in the `@cesdk/node-native` README.
