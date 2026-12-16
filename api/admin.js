const crypto = require("crypto");
const db = require("../lib/db");
const u = require("../lib/util");

function same(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

// Private: every request needs the ADMIN_PASSWORD in the "x-admin-password" header.
module.exports = async (req, res) => {
  if (req.method !== "POST") return u.send(res, 405, { error: "Method not allowed" });

  const secret = process.env.ADMIN_PASSWORD;
  if (!secret) return u.send(res, 503, { error: "ADMIN_PASSWORD is not set in Vercel yet." });
  if (!db.configured()) return u.send(res, 503, { error: "Database not connected yet." });

  try {
    const failKey = "ezra:rl:adm:" + u.ipOf(req);
    const fails = Number(await db.cmd(["GET", failKey])) || 0;
    if (fails >= 10) return u.send(res, 429, { error: "Too many wrong passwords. Try again in 15 minutes." });

    if (!same(req.headers["x-admin-password"] || "", secret)) {
      const n = await db.cmd(["INCR", failKey]);
      if (n === 1) await db.cmd(["EXPIRE", failKey, 900]);
      return u.send(res, 401, { error: "Wrong password." });
    }

    const b = u.parseBody(req);
    const action = b.action;

    if (action === "login") return u.send(res, 200, { ok: true });

    if (action === "inquiries") {
      const rows = await db.cmd(["LRANGE", "ezra:inquiries", 0, 499]);
      const items = rows.map(function (r) { try { return JSON.parse(r); } catch (e) { return null; } }).filter(Boolean);
      return u.send(res, 200, { items });
    }

    if (action === "delete_inquiry") {
      const id = u.text(b.id, 80);
      const rows = await db.cmd(["LRANGE", "ezra:inquiries", 0, 999]);
      const raw = rows.find(function (r) { try { return JSON.parse(r).id === id; } catch (e) { return false; } });
      if (raw) await db.cmd(["LREM", "ezra:inquiries", 1, raw]);
      return u.send(res, 200, { ok: true });
    }

    if (b.type !== "services" && b.type !== "projects") return u.send(res, 400, { error: "Unknown type" });
    const key = "ezra:" + b.type;

    if (action === "get_content") {
      const raw = await db.cmd(["GET", key]);
      return u.send(res, 200, { items: raw ? JSON.parse(raw) : null });
    }
    if (action === "save_content") {
      const items = b.type === "services" ? u.cleanServices(b.items) : u.cleanProjects(b.items);
      await db.cmd(["SET", key, JSON.stringify(items)]);
      return u.send(res, 200, { ok: true, items });
    }
    if (action === "reset_content") {
      await db.cmd(["DEL", key]);
      return u.send(res, 200, { ok: true });
    }
    return u.send(res, 400, { error: "Unknown action" });
  } catch (e) {
    return u.send(res, 500, { error: "Something went wrong." });
  }
};
