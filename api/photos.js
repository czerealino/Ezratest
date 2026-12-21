const db = require("../lib/db");
const u = require("../lib/util");

// Public read-only endpoint: returns photo metadata, or an individual stored image.
module.exports = async (req, res) => {
  if (req.method !== "GET") return u.send(res, 405, { error: "Method not allowed" });

  // Photos can be added or removed at any time, so never cache the gallery
  // metadata or image responses in a browser or Vercel's edge cache.
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");

  const id = String((req.query && req.query.id) || "");
  if (id && !/^[0-9a-f-]{36}$/i.test(id)) return u.send(res, 400, { error: "Invalid photo." });
  if (!db.configured()) return u.send(res, 503, { error: "Photo storage is not connected. Configure KV_REST_API_URL and KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN) in this Vercel project." });

  try {
    if (id) {
      const raw = await db.cmd(["GET", "ezra:photo:" + id]) || await db.cmd(["GET", "ezra:portfolio-photo:" + id]);
      if (!raw) return u.send(res, 404, { error: "Photo not found." });
      const photo = JSON.parse(raw);
      const bytes = Buffer.from(photo.data, "base64");
      res.setHeader("Content-Type", photo.mime);
      res.setHeader("Content-Length", String(bytes.length));
      res.setHeader("X-Content-Type-Options", "nosniff");
      return res.status(200).send(bytes);
    }

    const ids = await db.cmd(["LRANGE", "ezra:photos", 0, 23]);
    const rows = await Promise.all(ids.map(function (photoId) { return db.cmd(["GET", "ezra:photo:" + photoId]); }));
    const items = rows.map(function (raw) {
      try { const photo = JSON.parse(raw); return { id: photo.id, unit: photo.unit, name: photo.name }; }
      catch (e) { return null; }
    }).filter(Boolean);
    return res.status(200).json({ items });
  } catch (e) {
    return u.send(res, 500, { error: "Could not load photos." });
  }
};
