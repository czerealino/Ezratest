// Tiny database helper for Upstash Redis (REST API). No packages needed.
// Vercel adds these variables for you when you connect an Upstash Redis store to the project.
function creds() {
  return {
    url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
  };
}

function configured() {
  const c = creds();
  return Boolean(c.url && c.token);
}

async function cmd(args) {
  const c = creds();
  const r = await fetch(c.url, {
    method: "POST",
    headers: { Authorization: "Bearer " + c.token, "Content-Type": "application/json" },
    body: JSON.stringify(args),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error("db error");
  return j.result;
}

module.exports = { configured, cmd };
