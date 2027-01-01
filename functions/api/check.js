export async function onRequestGet({ request, env }) {
  const openId = new URL(request.url).searchParams.get("open_id");
  if (!openId) {
    return Response.json({ active: false }, { status: 400 });
  }

  const user = await env.DB.prepare("SELECT status FROM users WHERE open_id = ?")
    .bind(openId)
    .first();

  return Response.json({ active: user?.status === "active" });
}
