# Demo video script (3 minutes)

The brief's demo: a farmer reports leaf spots on paddy and is advised a spray; ten days later the tool recalls that advice, checks how it went and gives the next step in Bengali. The rule book wants four steps in order: **save, return, retrieve, continue**.

## Before you record

1. Use **Chrome or Edge** on the laptop (the microphone does not work in every browser). Allow the microphone.
2. `.env.local` has both real keys. `KHET_KHATA_TEST_DOUBLE` is empty. There must be **no red banner** on screen.
3. Run `npm run check:geniffy` once. It should finish with "ALL STEPS RAN".
4. Start clean: open farmer **আনোয়ার মণ্ডল**, open 📒 খাতা, and erase the whole notebook if it holds anything.
5. **Do Part 1 off camera first, as a rehearsal, at least once**, to see how long Geniffy takes to learn (up to a minute). In the recording, cut the waiting, or pause the recording while the chip says "খাতা পড়ে নিচ্ছে".
6. Have the Geniffy app open in a second tab on the **Spaces** page, to show the farmer's space for two seconds.

Screen: record the browser window only, phone-sized (press F12, choose a phone size), so the big buttons read well.

---

## Part 1 · Save (0:00 to 1:05)

**0:00 · Title (8 s).** Say: "KhetSaathi, the field notebook that remembers. PS-04, built on Geniffy. Advice in Bengal ignores the field's own history. This notebook keeps it."

**0:08 · Pick the farmer and consent (10 s).** Tap **আনোয়ার মণ্ডল**. The consent screen appears. Say: "Nothing is saved before the farmer agrees. One memory space per farmer." Tap **হ্যাঁ, লিখে রাখুন**.

**0:18 · Set the demo date (7 s).** Open **🎬 ডেমো সহায়ক** and tap **10 দিন আগে** (10 days ago). Say: "The brief's demo needs ten days to pass. This demo aid dates the conversation ten days back. Geniffy really stores it with that date through said_at, and the weather is that day's real weather. Nothing is faked." The purple banner shows.

**0:25 · Record the field (15 s).** Tap **জমির তথ্য** in the bottom bar, choose **🌾 ফসল ও রোয়া**, set the date about three weeks earlier, tap the small mic and say:
> "নদীর ধারের নিচু জমিতে বোরো ধান লাগিয়েছি। ইয়াসের সময় এই জমিতে নোনা জল ঢুকেছিল।"

Tap **✓ লিখে রাখুন**. Point at the chip: "খাতা পড়ে নিচ্ছে" then "খাতায় উঠে গেছে". (Cut the wait.)

**0:40 · Report the problem by voice (25 s).** Tap the big mic and say:
> "ধানের পাতায় বাদামি দাগ দেখছি, কী করব?"

The advice is read aloud. Let two sentences play. Point at the green card: **one next step, and when** (a spray on a dry, calm morning). Point at "খাতা থেকে যা কাজে লাগল": the plot and crop it used. Tap **✓ করব**. Say: "The farmer's answer is saved in the farmer's own words. The model's reply is never saved."

## Part 2 · Return (1:05 to 1:30)

**1:05 · Close and come back (25 s).** In the demo aid tap **আজ** (today) (banner goes). Tap the farmer name to switch, open **শান্তি বেরা**, open 📒 খাতা: it is empty. Say: "A different farmer, a different space, nothing leaks." Close the browser tab, open the site again, and pick **আনোয়ার মণ্ডল**. Say: "Ten days later. New session. Nothing is kept in the browser about his field."

Optional two seconds: the Geniffy app's Spaces page showing `farmer_demo_anwar`.

## Part 3 · Retrieve (1:30 to 2:10)

**1:30 · Ask for today's advice (40 s).** Tap **☀ আজকের পরামর্শ**. Say while it loads: "Every conversation starts with a Geniffy briefing."
On screen:
- the blue box asks how the earlier spray went;
- "খাতা থেকে যা কাজে লাগল" lists the remembered facts with their dates: the leaf spots, the spray he agreed to, the plot.

Say: "It remembers the leaf spots and the spray it advised ten days ago, and it asks how that went."

## Part 4 · Continue (2:10 to 2:45)

**2:10 · Report the outcome (20 s).** Tap **👍 কাজ হয়েছে** (or tap the mic and say "স্প্রে করেছি, দাগ কমেছে, কিন্তু নতুন পাতায় আবার দেখছি"). The outcome is written back to memory, and new advice is read aloud in Bengali with **one new next step and a time**.

**2:30 · Control (15 s).** Tap **ফসল/জমি বদলেছে** in the bottom bar, tap **ভুল / বদলেছে** on the crop line, say "এই জমিতে এখন সর্ষে লাগিয়েছি", save. Say: "When the crop or plot changes, the notebook corrects the memory. And the farmer can erase everything." Point at **আমার পুরো খাতা মুছে দিন** (do not tap it on camera unless there is time).

## Close (2:45 to 3:00)

Show the weather strip and, if there is one, the red warning line. Say: "Storm and heavy-rain warnings come from the forecast, and the plot that flooded before comes first. Voice first, Bengali, one next step every time, and every fact lives in Geniffy. KhetSaathi, by Indrajit Biswas."

---

## If something goes wrong while recording

- **The follow-up question does not appear.** Geniffy may still be learning Part 1. Open 📒 খাতা and tap ↻ until the "I will" line shows, then tap ☀ again.
- **The mic hears nothing.** Check the browser's microphone permission, or tap ⌨ and type the same sentence. Say in the video that typing is the fallback.
- **No Bengali voice.** Chrome's Bengali voice needs the internet. Without it, show the text and read it yourself.
- **Do not** record with the red "TEST DOUBLE" banner on screen. That mode is not Geniffy.
