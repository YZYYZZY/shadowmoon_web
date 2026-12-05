/**
 * GET /api/auth/me
 * Header: Authorization: Bearer <token>
 *
 * 只用来确认「这个 token 还有效、对应哪个 UID」。
 * 客户端平时不需要调它——UID 缓存在本地，断网也能算。
 */

import { json, verifyJwt, normalizeEmail } from "../_lib.js";

export async function onRequestGet({ request, env }) {
  const auth = request.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!token) return json({ ok: false, error: "缺少 token" }, 401);

  const payload = await verifyJwt(token, env.AUTH_SECRET || "dev");
  if (!payload) return json({ ok: false, error: "token 无效或已过期" }, 401);

  return json({
    ok: true,
    email: normalizeEmail(payload.email) ? payload.email : "",
    uid: payload.uid,
  });
}
