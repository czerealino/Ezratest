const crypto = require("crypto");
const db = require("../lib/db");
const u = require("../lib/util");

function same(a, b) {
  const ha = crypto.createHash("sha256").update(String(a)).digest();
  const hb = crypto.createHash("sha256").update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function validImage(bytes, mime) {
  if (mime === "image/jpeg") return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (mime === "image/png") return bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (mime === "image/webp") return bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
  return false;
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
      const rows = await db.cmd(["LRANGE", "ezra:inquiries", 0, 999]);
      const items = rows.map(function (r) {
        try {
          const item = JSON.parse(r);
          if (!item.status) item.status = "New";
          return item;
        } catch (e) { return null; }
      }).filter(Boolean);
      return u.send(res, 200, { items });
    }

    if (action === "update_inquiry_status") {
      const id = u.text(b.id, 80);
      const status = u.text(b.status, 20);
      if (!["New", "Replied", "Done"].includes(status)) return u.send(res, 400, { error: "Invalid inquiry status." });
      const script = "local rows = redis.call('LRANGE', KEYS[1], 0, 999) " +
        "for i, raw in ipairs(rows) do local ok, item = pcall(cjson.decode, raw) " +
        "if ok and item.id == ARGV[1] then local current = item.status or 'New' " +
        "if current == 'Done' and ARGV[2] ~= 'Done' then return -1 end " +
        "if current == 'Replied' and ARGV[2] == 'New' then return -2 end " +
        "item.status = ARGV[2] " +
        "redis.call('LSET', KEYS[1], i - 1, cjson.encode(item)); return 1 end end return 0";
      const updated = await db.cmd(["EVAL", script, 1, "ezra:inquiries", id, status]);
      if (updated === -1) return u.send(res, 400, { error: "Done inquiries are final and cannot be changed." });
      if (updated === -2) return u.send(res, 400, { error: "A Replied inquiry can only stay Replied or be marked Done." });
      if (!updated) return u.send(res, 404, { error: "Inquiry not found." });
      return u.send(res, 200, { ok: true, status });
    }

    if (action === "delete_inquiry") {
      const id = u.text(b.id, 80);
      const rows = await db.cmd(["LRANGE", "ezra:inquiries", 0, 999]);
      const raw = rows.find(function (r) { try { return JSON.parse(r).id === id; } catch (e) { return false; } });
      if (raw) await db.cmd(["LREM", "ezra:inquiries", 1, raw]);
      return u.send(res, 200, { ok: true });
    }

    if (action === "photos") {
      const ids = await db.cmd(["LRANGE", "ezra:photos", 0, 23]);
      const rows = await Promise.all(ids.map(function (id) { return db.cmd(["GET", "ezra:photo:" + id]); }));
      const items = rows.map(function (raw) { try { const photo = JSON.parse(raw); return { id: photo.id, unit: photo.unit, name: photo.name }; } catch (e) { return null; } }).filter(Boolean);
      return u.send(res, 200, { items });
    }

    if (action === "upload_photo") {
      const unit = u.text(b.unit, 10);
      const mime = u.text(b.mime, 30);
      const data = String(b.data || "");
      if (!["CA", "CW", "CM", "PTERS"].includes(unit)) return u.send(res, 400, { error: "Choose a valid business unit." });
      if (!["image/jpeg", "image/png", "image/webp"].includes(mime)) return u.send(res, 400, { error: "Only JPG, PNG, and WebP photos are allowed." });
      if (!data || data.length > 1400000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return u.send(res, 400, { error: "Photo data is invalid or too large. The limit is 1 MB." });
      const bytes = Buffer.from(data, "base64");
      if (bytes.length > 1024 * 1024 || bytes.toString("base64") !== data || !validImage(bytes, mime)) return u.send(res, 400, { error: "The file does not match a supported image type or exceeds 1 MB." });
      const count = Number(await db.cmd(["LLEN", "ezra:photos"])) || 0;
      if (count >= 24) return u.send(res, 400, { error: "The photo gallery is full. Remove a photo before adding another." });
      const id = crypto.randomUUID();
      const name = u.text(String(b.name || "photo").replace(/[\\/]/g, " "), 100) || "photo";
      const photo = { id, unit, name, mime, data };
      await db.cmd(["SET", "ezra:photo:" + id, JSON.stringify(photo)]);
      await db.cmd(["LPUSH", "ezra:photos", id]);
      return u.send(res, 200, { ok: true, item: { id, unit, name } });
    }

    if (action === "upload_project_photo") {
      const mime = u.text(b.mime, 30);
      const data = String(b.data || "");
      if (!["image/jpeg", "image/png", "image/webp"].includes(mime)) return u.send(res, 400, { error: "Only JPG, PNG, and WebP images are allowed." });
      if (!data || data.length > 1400000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return u.send(res, 400, { error: "Image data is invalid or too large. The limit is 1 MB." });
      const bytes = Buffer.from(data, "base64");
      if (bytes.length > 1024 * 1024 || bytes.toString("base64") !== data || !validImage(bytes, mime)) return u.send(res, 400, { error: "The file does not match a supported image type or exceeds 1 MB." });
      const id = crypto.randomUUID();
      await db.cmd(["SET", "ezra:portfolio-photo:" + id, JSON.stringify({ mime, data })]);
      return u.send(res, 200, { ok: true, image: "/api/photos?id=" + id });
    }

    if (action === "delete_photo") {
      const id = u.text(b.id, 40);
      if (!/^[0-9a-f-]{36}$/i.test(id)) return u.send(res, 400, { error: "Invalid photo." });
      await db.cmd(["DEL", "ezra:photo:" + id]);
      await db.cmd(["LREM", "ezra:photos", 0, id]);
      return u.send(res, 200, { ok: true });
    }

    if (!["services", "projects"].includes(b.type)) return u.send(res, 400, { error: "Unknown type" });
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
