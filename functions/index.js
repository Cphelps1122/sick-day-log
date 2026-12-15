const { onSchedule } = require("firebase-functions/v2/scheduler");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");
const { getMessaging } = require("firebase-admin/messaging");
initializeApp();
const db = getFirestore();

// Every 5 minutes: send any dose reminders that are due to every phone in that family.
exports.sendDoseReminders = onSchedule({ schedule: "every 5 minutes", timeZone: "America/Chicago" }, async () => {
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
