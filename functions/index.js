const { onSchedule } = require("firebase-functions/v2/scheduler");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getMessaging } = require("firebase-admin/messaging");
initializeApp();
const db = getFirestore();

// Every minute: send any dose reminders that are due to every phone in that family.
exports.sendDoseReminders = onSchedule({ schedule: "every 1 minutes", timeZone: "America/Chicago" }, async () => {
  const due = await db.collection("reminders").where("due", "<=", Date.now()).get();
  for (const r of due.docs) {
    const { fam, title, body, due: when } = r.data();
    await r.ref.delete();
    if (!fam || Date.now() - when > 6 * 3600e3) continue; // skip very stale ones
    const toks = await db.collection(`families/${fam}/tokens`).get();
    const tokens = toks.docs.map(d => d.data().token).filter(Boolean);
    if (!tokens.length) continue;
    const res = await getMessaging().sendEachForMulticast({
      tokens,
      notification: { title, body },
      webpush: { fcmOptions: { link: "https://cphelps1122.github.io/sick-day-log/" } }
    });
    res.responses.forEach((x, i) => {
      if (!x.success && /registration-token-not-registered|invalid-argument/.test(x.error?.code || "")) toks.docs[i].ref.delete();
    });
  }
});

// When a temperature or dose is logged, alert the other phones in the family.
const { onDocumentCreated } = require("firebase-functions/v2/firestore");
exports.tempAlert = onDocumentCreated("families/{fam}/entries/{id}", async (event) => {
  const e = event.data && event.data.data();
  if (!e || !["temp", "med", "nap", "wake"].includes(e.k)) return;
  if (Date.now() - (e.at || 0) > 3 * 3600e3) return; // skip back-dated entries
  const fam = event.params.fam;
  const kid = (await db.doc(`families/${fam}/kids/${e.kid}`).get()).data() || {};
  const toks = await db.collection(`families/${fam}/tokens`).get();
  const docs = toks.docs.filter(d => d.data().token && (!e.by || d.data().by !== e.by));
  if (!docs.length) return;
  const t = Number(e.temp);
  const res = await getMessaging().sendEachForMulticast({
    tokens: docs.map(d => d.data().token),
    notification: {
      title: e.k === "med" ? `💊 ${kid.name || ""}: ${e.text} given`
        : e.k === "nap" ? `😴 ${kid.name || ""} is asleep`
        : e.k === "wake" ? `☀️ ${kid.name || ""}: ${e.text}`
        : `🌡️ ${kid.name || "Temp"}: ${e.text}${t >= 100.4 ? " 🔥" : ""}`,
      body: `Logged${e.by ? " by " + e.by : ""}.`
    },
    webpush: { fcmOptions: { link: "https://cphelps1122.github.io/sick-day-log/" } }
  });
  res.responses.forEach((x, i) => {
    if (!x.success && /registration-token-not-registered|invalid-argument/.test(x.error?.code || "")) docs[i].ref.delete();
  });
});
