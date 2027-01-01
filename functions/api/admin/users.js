export async function onRequestGet({ request, env }) {
  if (request.headers.get("Authorization") !== `Bearer ${env.ADMIN_SECRET}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { results } = await env.DB.prepare(
    "SELECT open_id, display_name, avatar_url, status, last_login_at, created_at FROM users ORDER BY last_login_at DESC"
  ).all();

  return Response.json({ users: results });
}
