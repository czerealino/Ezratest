const crypto = require("crypto");
const db = require("../lib/db");
const u = require("../lib/util");

// Public: saves an inquiry from the website forms.
module.exports = async (req, res) => {
  if (req.method !== "POST") return u.send(res, 405, { error: "Method not allowed" });
  const b = u.parseBody(req);

  // Hidden "website" field: real visitors leave it empty, bots fill it in.
  if (b.website) return u.send(res, 200, { ok: true });

  const name = u.text(b.name, 100);
  const email = u.text(b.email, 200);
  const phone = u.text(b.phone, 50);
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

    const record = { id: crypto.randomUUID(), createdAt: new Date().toISOString(), name, email, phone, unit, message };
    await db.cmd(["LPUSH", "ezra:inquiries", JSON.stringify(record)]);
    await db.cmd(["LTRIM", "ezra:inquiries", 0, 999]);
    return u.send(res, 200, { ok: true });
  } catch (e) {
    return u.send(res, 500, { error: "Could not save your inquiry." });
  }
};
