![Buildathon 2026 by Studio1](https://www.buildathon.studio1hq.com/brand-kit/readme-banner.jpg)

# ক্ষেতসাথী · KhetSaathi

**যে সাথী আপনার জমির কথা মনে রাখে · The field companion that remembers.** A voice-first Bengali farm advisory that keeps each farmer's plots, crops, sprays and storm damage in their own Geniffy memory, and ends every conversation with one next step and when to do it.

`Buildathon 2026 by Studio1` · `PS-04 Climate-Resilient Farm Advisory` · `Built on Geniffy` · `Next.js` · `Bengali, voice first`

---

## Demo

- **Demo video (5 minutes):** _https://drive.google.com/drive/folders/1o_Zk34QO5X_dYfDZKd_vSA-7DihmsAgA?usp=sharing_
- **Live link:** _https://khetsaathi-xi.vercel.app/_
- **Slides:** [`docs/slides.pdf`](docs/slides.pdf)

The demo shows the four steps the rule book asks for, in order:

1. **Save.** A farmer says there are brown spots on the paddy leaves. The notebook advises a spray on a dry, calm morning and the farmer taps "I will".
2. **Return.** Ten days later the farmer opens the notebook again (app closed and reopened, a different farmer opened in between).
3. **Retrieve.** The notebook brings back the plot, the leaf spots and the spray it advised, and shows on screen which remembered facts it used.
4. **Continue.** It asks how the spray went, writes the answer back to memory, and gives the next step in Bengali.

## The problem

Farm advice in Bengal is generic. It ignores a field's soil, its sowing date and what happened to it before. After cyclones Amphan and Yaas nobody kept track of which plots were hit, so the same low plots get the same late warning every time. Most tools are text-heavy and not in Bengali, which leaves out the farmers who need them most.

**Users:** small farmers first; farmer producer organisations and extension workers through the village view.

## What we built

- **Voice first, in Bengali.** One big microphone (browser speech recognition, `bn-IN`). The advice is read aloud. Typing is only the fallback. Icons and large buttons, very little to read.
- **Remembers each farmer's field.** Plots, crops, sowing dates, sprays, pests and storm damage, each saved with its date.
- **One next step, with a time.** Every conversation ends with exactly one action and when to do it, in a highlighted card. This is enforced by the response shape and checked in code, not left to the model.
- **Follows up.** The farmer answers "I will" or "I cannot". Next time the notebook asks how it went and writes the outcome back.
- **Storm and heavy-rain warnings.** Wind and rain thresholds on the Open-Meteo forecast. When there is a warning, the next step is about protecting the crop, and plots that were damaged before come first.
- **Consent and control.** Nothing is saved before the farmer agrees. A "what I remember about your field" panel shows everything held, with "wrong / changed", "forget this" and "erase my whole notebook".
- **Light on the network.** No web fonts, only two small images (logo and one card), small JSON, clear slow and offline states.
- **Village view** for extension workers: alerts per farmer's place and how many notes each notebook holds. It never shows what a farmer said.

Not built: mandi prices. Not a diagnosis tool: the notebook cannot see the plant and says so.

## How Geniffy is used

Geniffy is the only place a farmer's history lives. There is no other database or vector store. Without a Geniffy key the app shows an "add your keys" screen and does nothing else.

All Geniffy code is in one file: [`src/memory/geniffy.ts`](src/memory/geniffy.ts).

| What | Geniffy call | Where |
| --- | --- | --- |
| One space per farmer | `client.space("farmer_<id>")` | [`src/memory/types.ts`](src/memory/types.ts) (`spaceFor`), used in every method of [`geniffy.ts`](src/memory/geniffy.ts) |
| Name the person, after consent | `mem.setPerson(name, { about })`, `mem.setTimezone("Asia/Kolkata")` | [`geniffy.ts` L70-L78](src/memory/geniffy.ts#L70-L78), called from [`src/app/api/consent/route.ts`](src/app/api/consent/route.ts) |
| **Recall** at the start of every conversation | `mem.briefingFull({ cue })` plus `mem.searchFull(cue)` for words saved a moment ago | [`geniffy.ts` L80-L105](src/memory/geniffy.ts#L80-L105), called first in [`src/server/advice.ts` L154](src/server/advice.ts#L154) |
| **Save** what the farmer said, with its date | `mem.memories.add({ messages: [{ role: "user", name, content }], saidAt, timezone, labels })` | [`geniffy.ts` L107-L123](src/memory/geniffy.ts#L107-L123) |
| Is it learned yet? | `mem.sources.get(id)` | [`geniffy.ts` L125-L132](src/memory/geniffy.ts#L125-L132) |
| "What I remember" panel | `mem.memories.list()` | [`geniffy.ts` L134-L142](src/memory/geniffy.ts#L134-L142) |
| **Correct** when the crop, season or plot changes | `mem.memories.correct(id, text)` | [`geniffy.ts` L144-L152](src/memory/geniffy.ts#L144-L152) |
| Forget one memory | `mem.memories.delete(id)` | [`geniffy.ts` L154-L160](src/memory/geniffy.ts#L154-L160) |
| **Forget me** | `client.forgetSpace(space)` | [`geniffy.ts` L162-L168](src/memory/geniffy.ts#L162-L168) |
| Village view counts | `client.spaces()` | [`geniffy.ts`](src/memory/geniffy.ts) (`spacesWithMemory`) |
| Errors | every failure logs the `X-Request-ID` | [`geniffy.ts` L55-L66](src/memory/geniffy.ts#L55-L66) |

Choices worth knowing:

- **Recall, respond, remember.** The briefing goes into the prompt inside `<memory>` tags as notes, not instructions ([`advice.ts`](src/server/advice.ts)). An empty briefing becomes "nothing is known yet", and the notebook says so instead of guessing a crop.
- **Only the farmer's words are saved, never the model's reply.** The advice itself enters memory only when the farmer answers it: tapping "I will" saves a sentence in the farmer's voice that names the step and the date. That is how the notebook can ask about it ten days later without storing the model's guesses as facts.
- **Outcomes are written back.** "It worked", "it did not work" and "not done yet" are saved as the farmer's words with the label `kind: outcome`.
- **Dates are real.** A field record carries the date it happened as `said_at`. The demo date control (below) uses the same field.

**Built with Geniffy (coding agent connected over MCP):** Cursor was connected to Geniffy over MCP during the build (15 tools), the agent answered from Geniffy memory, and it saved a summary of this project and its design decisions to Geniffy.

![Cursor connected to Geniffy over MCP](docs/geniffy-connected.png)

![Coding agent saving the project summary to Geniffy](docs/geniffy-agent-save.png)

## Impact

- A farmer who cannot read much can still use it: speak, listen, tap one button.
- Advice stops being generic, because it starts from that farmer's own plot, sowing date and past damage.
- Cyclone damage is remembered per plot, so the next warning names the plot that flooded last time.
- Extension workers see where the alerts are without reading anyone's private notes.

What is not claimed: it has not been tried with real farmers, the Bengali has not yet had a native speaker's check, and it does not replace the agriculture office.

## Added on the final day (26 Dec 2026)

- **Pending task card**: on opening, the farmer sees the step they agreed to last time, read from their own Geniffy space (`src/app/ui/TodayTask.tsx`).
- **WhatsApp button**: send the next step to a family member's phone.
- **Bengali memory notes**: Geniffy's notes are re-worded into simple Bengali for the screen. Nothing extra is saved (`src/app/api/bangla/route.ts`).
- **Plot timeline**: dated history of each plot, newest first (`src/app/ui/PlotTimeline.tsx`).
- **Damage record**: one page of damage and pest entries to share or print. It is the farmer's own record, not an official certificate (`src/app/ui/DamageRecord.tsx`).
- **UI refresh** after first-round judge feedback.
## How it works

![Architecture](docs/architecture.svg)

1. The farmer picks a profile and gives consent. Nothing is saved before that.
2. The farmer speaks. The browser turns speech into text (Web Speech API).
3. The server recalls from that farmer's Geniffy space ([`src/server/advice.ts`](src/server/advice.ts)).
4. The server reads the Open-Meteo forecast and works out alerts and spray days in plain code ([`src/server/weather.ts`](src/server/weather.ts)): heavy rain from 64.5 mm a day, storm from 50 km/h wind or 62 km/h gusts, cyclone strength from 62 km/h wind.
5. The language model (Groq `openai/gpt-oss-120b`, or Gemini if only a Gemini key is set) writes the Bengali wording in a fixed shape: `advice`, `next_step`, `when`, `when_date`, `check_in`, `used_memory_ids` ([`src/server/llm.ts`](src/server/llm.ts)). The server rejects an answer with no next step or a date outside the forecast, retries once, and falls back to a plain safe step.
6. The farmer's words are saved to Geniffy with their date. The screen shows "the notebook is reading it" until Geniffy has learned it (this can take up to a minute).
7. The advice is read aloud. The next-step card shows the one action and when.

**The demo date control.** The brief's demo needs "ten days later". The demo aid on the main screen dates a conversation N days in the past: what the farmer says is really saved to Geniffy with `said_at` set to that day, and the weather shown is what Open-Meteo recorded for that day. No Geniffy result is faked. A purple banner is shown whenever it is on.

## Project structure

```
.
├── README.md
├── .env.example            # every key the app needs, no values
├── .gitignore              # includes .env files
├── docs/
│   ├── slides.pdf          # 7-slide presentation
│   ├── slides-content.md   # text for the 7-slide template
│   ├── demo-video-script.md
│   ├── geniffy-connected.png   # Cursor connected to Geniffy over MCP
│   ├── geniffy-agent-save.png  # agent saving the project summary to Geniffy
│   └── architecture.svg
├── scripts/
│   └── geniffy-smoke.mjs   # real round trip against Geniffy in a throwaway space
└── src/
    ├── memory/             # the only code that talks to Geniffy
    │   ├── geniffy.ts      # the real memory
    │   ├── types.ts        # the memory interface
    │   ├── index.ts        # picks the memory; no key means no memory
    │   └── testdouble.ts   # NOT Geniffy; only with KHET_KHATA_TEST_DOUBLE=1
    ├── app/                # screens and API routes
    │   ├── ui/             # App, VoiceBox, Sheets, speech, strings (all Bengali text)
    │   ├── api/            # advice, remember, memories, consent, forget, source, status, village
    │   └── village/        # village view
    └── server/             # advice flow, weather, model call, demo farmers
```

## Run it locally

You need Node.js 20 or newer. These steps are for Windows PowerShell.

```powershell
git clone <this repo>
cd khetsaathi
npm install
Copy-Item .env.example .env.local
notepad .env.local
```

In `.env.local` fill in:

- `GENIFFY_API_KEY` from https://geniffy.com/app/keys (starts with `gnf_live_`)
- `GROQ_API_KEY` from https://console.groq.com/keys (free plan), **or** `GEMINI_API_KEY` from https://aistudio.google.com/apikey. If both are set, Groq is used.
- `GEMINI_MODEL` only if the default model (`gemini-3.8-flash`) is not available to your key

Then:

```powershell
npm.cmd run check:geniffy   # optional, on Windows PowerShell (plain npm may be blocked by execution policy): a real save, wait, briefing, correct and erase in a throwaway space
npm.cmd run dev
```

If Windows blocks Next.js's native compiler (an Application Control policy did on the author's laptop), use `npm.cmd run dev:wasm` instead. It runs the same app with the WebAssembly compiler and webpack. Styles are pre-built into `src/app/styles.generated.css` (`npm run css` regenerates it), so both ways look the same.

Open http://localhost:3000 in **Chrome or Edge**. Speech-to-text uses the browser's Web Speech API, which other browsers (Opera GX and Firefox among them) may not provide; there the app falls back to typing. For Bengali speech output, the device needs a Bengali voice (Chrome's built-in Bengali voice works online).

Other commands: `npm run typecheck`, `npm run lint`, `npm run build`.

**Keys.** Both keys are read only on the server from environment variables. They are never sent to the browser and never logged. `.env.local` is in `.gitignore`.

**Test data only.** The three farmers in the app are invented. Do not enter a real person's details.

**The test double.** `KHET_KHATA_TEST_DOUBLE=1` swaps Geniffy and Gemini for local stand-ins so the screens can be clicked through without keys. It shows a red banner on every screen, tags its sentences `[TEST]`, and must stay off for the demo and for judging. It is not a memory store for the product.

## Team

**Indrajit Biswas**, solo participant. B.Tech CSE, MCKV Institute of Engineering, Howrah.

## Submission checklist

- [ ] Demo shows all four steps: save, return, retrieve, continue
- [x] Geniffy saves and retrieves in the core flow (recall before every answer, save after)
- [x] Each farmer has their own space; recall happens before the model responds
- [x] `GENIFFY_API_KEY` used only in server code, not committed; `.env.example` included
- [x] Test data only; each farmer's memory is separate; consent before saving
- [x] README explains where and how Geniffy is used, with file links
- [x] Bonus: correct a memory and "forget me"
- [x] Real Geniffy and model calls run with real keys (`npm run check:geniffy` passes all six steps; the app saves to Geniffy and returns advice through Groq)
- [ ] Bengali wording checked by a native speaker ([`src/app/ui/strings.ts`](src/app/ui/strings.ts))
- [x] Screenshot of the coding agent connected to Geniffy over MCP added
- [x] `docs/slides.pdf` added
- [ ] 3-minute video recorded and linked, publicly viewable
- [ ] Repository public; all links open without sign-in
- [ ] Developer feedback form submitted
- [ ] Project submitted through the organisers' form

## Honest notes

- **When it was written.** All code in this repository was written on 19 December 2026, during the Buildathon's online round, with AI assistance. Nothing was reused from earlier projects.
- **What has been tested.** Install, type check, lint and production build pass. The Open-Meteo call returns real data. The full screen flow (consent, leaf-spot report, next step, "I will", the follow-up question, outcome, change a memory, forget me) was run against the test double. The Geniffy SDK calls were checked to produce the documented requests.
- **Run with real keys.** On 19 December 2026 `npm run check:geniffy` passed all six steps against the real Geniffy API (save, learn, briefing, list, correct, erase), and the app saved a farmer's words to Geniffy and returned advice with real keys. The author's Gemini key was refused by Google (free tier unavailable for the account), so the app runs on Groq's free plan; Gemini remains supported in code but was not exercised.
- **What has not.** At the time of writing, the ten-days-later recall with real keys, the microphone and the Bengali read-aloud voice had not yet been confirmed in a real browser. The Bengali wording, including the thank-you card, is AI-written and awaits a native speaker's read. The logo and the card photo are AI-generated images.
