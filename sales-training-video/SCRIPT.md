# Sales Training Video — Narration Script

**Videos (about 4½ minutes, male voiceover, music, animated motion graphics):**
- `Nexbridge-Sales-Playbook.mp4`: landscape 16:9 (1920×1080), for laptops, TVs and email
- `Nexbridge-Sales-Playbook-Portrait.mp4`: portrait 9:16 (1080×1920), for phones, WhatsApp and Status

The phone messages, sender names and the delivery report shown in the video are illustrative samples, not real customer data.

## Sales Team Playbook: Sell More with Nexbridge Connect

Hi team. This short video is about one thing: helping every one of us close more deals with Nexbridge Connect. We'll cover six practical moves you can start using today. Let's get into it.

## Move 01: Call the right customers

Move one. Call the right customers. Every organisation that needs to reach people quickly is a prospect, but some need us more than others. Schools and universities send fee reminders, results and PTA notices every single term. Banks, microfinance companies and fintechs need instant alerts, one-time passwords and loan reminders. Hospitals and clinics use appointment reminders to cut no-shows. Churches and NGOs keep their communities informed about events and giving. And retailers and small businesses use promotions to bring customers back through the door. Build your call list around these five groups first.

## Move 02: Sell the result, not the SMS

Move two. Sell the result, not the SMS. Nobody wakes up wanting to buy text messages. So don't open with: we sell bulk SMS. Open with the outcome they care about. We help you collect school fees faster. We help your clinic fill every appointment slot. We help your shop bring back last month's customers. Talk about their money, their time and their customers.

## Move 03: Ask before you pitch

Move three. Ask before you pitch. Great discovery is what separates a quick sale from a big sale. Ask three questions. First: how do you reach your customers today? This tells you who you're replacing. Second: how many people do you message in a month? This tells you which bundle fits. Third: what does a missed message cost you? A missed fee reminder or a forgotten appointment has a real price. When the customer says that number out loud, our price suddenly looks small.

## Move 04: Sell up the bundle ladder

Move four. Sell up the bundle ladder. Our four bundles get cheaper per message the bigger they get. Bronze is our starter: six thousand messages for one hundred and fifty cedis. Silver is our most popular bundle, with priority delivery and three sender IDs. Gold gives a hundred and ten thousand messages and full API access. Bought as Bronze, that volume would cost about three hundred and fifty cedis more. And Platinum saves around eight hundred cedis, with a dedicated account manager and a ninety nine point nine percent uptime guarantee. Once you know their monthly volume, always show the next bundle up, and do the savings maths with them.

## Move 05: Handle the big three objections

Move five. Handle the big three objections. You will hear these every week, so have your answers ready. WhatsApp is free. Yes, but SMS reaches every phone in Ghana. No data bundle, no app, and no smartphone needed. It's the one channel that reaches everybody. It's too expensive. We're talking about two pesewas a message. Compare that to the cost of one missed fee payment or one empty appointment slot. We already have a provider. Great. Offer a side-by-side test. Our live delivery reports, failover routes and local support usually speak for themselves.

## Move 06: Demo live, then grow the account

Move six. Demo live, then grow the account. Keep your demo to ten minutes, and send a real test message to the customer's own phone while you're sitting with them. When their phone buzzes, the sale gets real. After their first campaign, call back and walk them through the delivery report. Show them exactly how many people they reached. Then grow the account. Suggest extra sender IDs, API access, or the next bundle up, and always ask: who else do you know who needs to reach their customers?

## Recap: Six moves. Every call.

Let's recap. Call the right customers. Sell the result, not the SMS. Ask before you pitch. Sell up the bundle ladder. Handle the big three objections. And demo live, then grow every account.

## Your challenge: Connect. Communicate. Deliver.

Here's your challenge: pick one of these moves and use it on your very next call. Connect. Communicate. Deliver. Now let's go close some deals.

---

## How to rebuild

Edit the narration or on-screen text in `script.json` (the `cue` fields must match words in the narration), then run the four steps below. Put the build output anywhere outside the repo (BUILD below).

1. Install the voice engine, then download `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the kokoro-onnx GitHub release `model-files-v1.0` into a folder (MODEL_DIR):

```bash
pip install kokoro-onnx soundfile
```

2. Generate the voice, one clip per narration beat:

```bash
python generate_voice.py MODEL_DIR BUILD/audio
```

3. Build the timeline and the soundtrack (voice + synthesized music bed):

```bash
python build_soundtrack.py BUILD/audio BUILD
```

4. Render the videos (frame-by-frame with Playwright, encoded with ffmpeg):

```bash
node render_motion.mjs BUILD Nexbridge-Sales-Playbook.mp4
```

```bash
node render_motion.mjs BUILD Nexbridge-Sales-Playbook-Portrait.mp4 --portrait
```

To check a few moments without a full render, write PNG stills at given seconds:

```bash
node render_motion.mjs BUILD BUILD/stills --stills 15,60,120
```

Icons come from Lucide (ISC license) and are stored in `icons.json`.
