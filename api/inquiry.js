const crypto = require("crypto");
const db = require("../lib/db");
const u = require("../lib/util");

function sendNotification(record) {
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.INQUIRY_NOTIFICATION_EMAIL;
  const from = process.env.RESEND_FROM_EMAIL;
  if (!apiKey || !to || !from) return Promise.resolve(false);

  const text = [
    "A new website inquiry was submitted.",
    "",
    "Name: " + record.name,
    "Email: " + record.email,
    "Phone: " + (record.phone || "Not provided"),
    "Inquiry type: " + record.unit,
    "",
    "Message:",
    record.message,
  ].join("\n");

  return fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [to],
      reply_to: record.email,
      subject: "Website inquiry: " + record.unit + " — " + record.name,
      text,
    }),
  }).then(function (response) {
    return response.ok;
  }).catch(function () {
    return false;
  });
}

// Public: saves an inquiry from the website forms.
module.exports = async (req, res) => {
  if (req.method !== "POST") return u.send(res, 405, { error: "Method not allowed" });
  const b = u.parseBody(req);

  // Hidden "website" field: real visitors leave it empty, bots fill it in.
  if (b.website) return u.send(res, 200, { ok: true });

  const name = u.text(b.name, 100);
  const email = u.text(b.email, 200);
  const phone = u.text(b.phone, 12);
  const message = u.text(b.message, 3000);
  const unit = u.TOPICS.indexOf(b.unit) >= 0 ? b.unit : "General inquiry";

  if (!name) return u.send(res, 400, { error: "Please enter your name." });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return u.send(res, 400, { error: "Please enter a valid email." });
  if (!message) return u.send(res, 400, { error: "Please write a short message." });

  if (!db.configured()) return u.send(res, 503, { error: "Database not connected" });

  try {
    // Simple rate limit: 5 inquiries per hour per visitor.
    const key = "ezra:rl:inq:" + u.ipOf(req);
    const n = await db.cmd(["INCR", key]);
    if (n === 1) await db.cmd(["EXPIRE", key, 3600]);
    if (n > 5) return u.send(res, 429, { error: "Too many messages. Please try again later." });

    const record = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), name, email, phone, unit, message, status: "New" };
    await db.cmd(["LPUSH", "ezra:inquiries", JSON.stringify(record)]);
    await db.cmd(["LTRIM", "ezra:inquiries", 0, 999]);
    const emailSent = await sendNotification(record);
    return u.send(res, 200, { ok: true, emailSent });
  } catch (e) {
    return u.send(res, 500, { error: "Could not save your inquiry." });
  }
};
