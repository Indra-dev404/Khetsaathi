# Text for the 7-slide Buildathon template

Paste each block into the matching slide of the organisers' presentation template, export as PDF, and save it as `docs/slides.pdf`. Keep the text large; cut a line rather than shrink the font.

---

## Slide 1 · Title

**ক্ষেতসাথী · KhetSaathi**
The field notebook that remembers

- Problem statement: PS-04 Climate-Resilient Farm Advisory
- Team: Indrajit Biswas (solo)
- Buildathon 2026 by Studio1 · Built on Geniffy

## Slide 2 · Problem

**Advice that does not know the field**

- Generic advice ignores the soil, the sowing date and past damage.
- After Amphan and Yaas, nobody tracked which plots were hit.
- Most tools are text-heavy and not in Bengali.
- Who has the problem: small farmers; farmer producer organisations and extension workers who support them.

## Slide 3 · Solution

**A notebook the farmer talks to**

- Speak in Bengali, listen to the answer. Very little reading.
- It remembers each farmer's plots, crops, sprays and damage, with dates.
- Every conversation ends with **one next step and when to do it**.
- Next time, it asks how that step went and builds on the answer.
- Storm and heavy-rain warnings put the plot that flooded before first.

## Slide 4 · How it works / Demo

**Save · Return · Retrieve · Continue**

1. **Save:** "Brown spots on my paddy leaves." The notebook advises a spray on a dry, calm morning. The farmer taps "I will".
2. **Return:** ten days later, a new session.
3. **Retrieve:** the notebook brings back the plot, the leaf spots and the spray, and shows which remembered facts it used.
4. **Continue:** "How did the spray go?" The answer is written back, and the next step is given in Bengali.

_(Demo video link here.)_

## Slide 5 · Tech / Geniffy

**Geniffy is the notebook**

- One Geniffy space per farmer, created after consent.
- `briefing()` at the start of every conversation, before the model answers.
- `memories.add()` saves only the farmer's words, dated with `said_at`. The model's reply is never saved.
- `memories.correct()` when the crop, season or plot changes. `forgetSpace()` for "erase my notebook".
- Outcomes of earlier advice are written back to memory.
- Remove Geniffy and there is nothing to read or write: no other database.

Stack: Next.js (TypeScript, Tailwind) · Geniffy TypeScript SDK, server only · Open-Meteo forecast with wind and rain thresholds in code · Gemini for Bengali wording in a fixed shape · browser Web Speech API for voice in and out.

## Slide 6 · Impact / What's next

**What changes for the farmer**

- Usable without reading: speak, listen, tap one button.
- Advice starts from their own plot, sowing date and past damage.
- Light enough for a slow connection: two small images, no web fonts, small responses.
- Village view lets an extension worker see alerts without seeing anyone's notes.

**Next**

- Try it with real farmers and an extension worker, with consent.
- Native-speaker review of every Bengali line.
- Mandi price alerts, and a phone-call version for feature phones.

_Honest status: a working prototype built in the online round; not yet tried in the field._

## Slide 7 · Team / Thank you

**Indrajit Biswas**
B.Tech CSE, MCKV Institute of Engineering, Howrah · Solo participant

- Repository: _public GitHub link_
- Demo video: _link_

ধন্যবাদ · Thank you
