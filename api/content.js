const db = require("../lib/db");
const u = require("../lib/util");

// Public: returns editable services, projects, and business unit photos.
// "items: null" means nothing was saved yet, so the website shows its built-in sample data.
module.exports = async (req, res) => {
  if (req.method !== "GET") return u.send(res, 405, { error: "Method not allowed" });
  const type = req.query && req.query.type;
  if (!["services", "projects", "unitphotos"].includes(type)) return u.send(res, 400, { error: "Unknown type" });

  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=10");
  if (!db.configured()) return res.status(200).json({ items: null });
  try {
    const raw = await db.cmd(["GET", "ezra:" + type]);
    return res.status(200).json({ items: raw ? JSON.parse(raw) : null });
  } catch (e) {
    return res.status(200).json({ items: null });
  }
};
