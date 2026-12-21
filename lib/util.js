const TOPICS = ["General inquiry", "CA", "CW", "CM", "PTERS", "Services", "Portfolio", "Request a quote"];

function send(res, status, body) {
  res.setHeader("Cache-Control", "no-store");
  res.status(status).json(body);
}

function parseBody(req) {
  let b = req.body;
  if (typeof b === "string") {
    try { b = JSON.parse(b); } catch (e) { b = {}; }
  }
  return b && typeof b === "object" ? b : {};
}

function ipOf(req) {
  const xf = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return (xf || (req.socket && req.socket.remoteAddress) || "unknown").replace(/[^0-9a-fA-F:.]/g, "").slice(0, 45) || "unknown";
}

function text(v, max) {
  return String(v == null ? "" : v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max);
}

function safeImage(v) {
  const s = String(v || "").trim();
  if (/^images\/[\w.\-]{1,80}$/.test(s)) return s;
  if (/^\/api\/photos\?id=[0-9a-f-]{36}$/i.test(s)) return s;
  if (/^https:\/\/[^\s"'<>\\]{1,500}$/.test(s)) return s;
  return "images/booth-truck.jpg";
}

function slug(s) {
  return String(s || "item").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "item";
}

function uniqueIds(items) {
  const seen = {};
  items.forEach(function (it) {
    let id = it.id, n = 2;
    while (seen[id]) { id = it.id + "-" + n++; }
    it.id = id; seen[id] = true;
  });
  return items;
}

function cleanServices(list) {
  if (!Array.isArray(list)) return [];
  return uniqueIds(list.slice(0, 24).map(function (p) {
    p = p && typeof p === "object" ? p : {};
    const title = text(p.title, 80) || "Untitled service";
    const points = (Array.isArray(p.points) ? p.points : []).slice(0, 8).map(function (s) { return text(s, 100); }).filter(Boolean);
    return {
      id: slug(p.id || title),
      title: title,
      blurb: text(p.blurb, 160),
      desc: text(p.desc, 600),
      image: safeImage(p.image),
      points: points,
    };
  }));
}

function cleanProjects(list) {
  if (!Array.isArray(list)) return [];
  return uniqueIds(list.slice(0, 24).map(function (p) {
    p = p && typeof p === "object" ? p : {};
    const title = text(p.title, 80) || "Untitled project";
    const pos = /^[\w% ]{1,30}$/.test(String(p.pos || "")) ? String(p.pos) : "center center";
    return {
      id: slug(p.id || title),
      title: title,
      tag: text(p.tag, 40) || "Project",
      desc: text(p.desc, 300),
      image: String(p.image || "").trim() ? safeImage(p.image) : "",
      images: (Array.isArray(p.images) ? p.images : []).slice(0, 12).map(safeImage).filter(Boolean),
      pos: pos,
    };
  }));
}

module.exports = { TOPICS, send, parseBody, ipOf, text, cleanServices, cleanProjects };
