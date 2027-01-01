export async function onRequestGet({ request, env }) {
  if (request.headers.get("Authorization") !== `Bearer ${env.ADMIN_SECRET}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { results } = await env.DB.prepare(
    "SELECT key_code, label, status, device_id, last_seen_at, created_at FROM access_keys ORDER BY COALESCE(last_seen_at, created_at) DESC"
  ).all();

  return Response.json({ users: results });
}
