/**
 * POST /api/auth/verify  { email, code }
 *
 * 校验验证码。第一次成功时才创建账号并发 UID。
 * 同一个邮箱永远返回同一个 UID —— 这就是「换个设备还能找回同一个世界」。
 */

import {
  json, badRequest, normalizeEmail, sha256Hex, genUid, genId,
  signJwt, nowMs, readJson,
} from "../_lib.js";

const MAX_ATTEMPTS = 5;

export async function onRequestPost({ request, env }) {
  const body = await readJson(request);
  const email = normalizeEmail(body?.email);
  const code = String(body?.code || "").replace(/\s/g, "");

  if (!email) return badRequest("邮箱格式不对");
  if (!/^\d{6}$/.test(code)) return badRequest("验证码应为 6 位数字");

  if (!env.DB) return json({ ok: false, error: "服务未配置数据库" }, 500);

  const row = await env.DB.prepare(
    "SELECT code_hash, expires_at, attempts FROM otps WHERE email = ?"
  ).bind(email).first();

  if (!row) return badRequest("请先获取验证码");
  if (nowMs() > row.expires_at) {
    await env.DB.prepare("DELETE FROM otps WHERE email = ?").bind(email).run();
    return badRequest("验证码已过期，请重新获取");
  }
  if (row.attempts >= MAX_ATTEMPTS) {
    await env.DB.prepare("DELETE FROM otps WHERE email = ?").bind(email).run();
    return badRequest("尝试次数过多，请重新获取验证码");
  }

  const hash = await sha256Hex(`${code}:${email}:${env.AUTH_SECRET || "dev"}`);
  if (hash !== row.code_hash) {
    await env.DB.prepare("UPDATE otps SET attempts = attempts + 1 WHERE email = ?").bind(email).run();
    return badRequest("验证码不对");
  }

  // 验证通过：一次性用掉
  await env.DB.prepare("DELETE FROM otps WHERE email = ?").bind(email).run();

  // 查账号；没有就建
  let user = await env.DB.prepare(
    "SELECT id, email, uid, verified_at FROM users WHERE email = ?"
  ).bind(email).first();

  if (!user) {
    const now = nowMs();
    const id = genId();
    let uid = genUid();

    // 极小概率撞号，重试几次
    for (let i = 0; i < 5; i++) {
      const exists = await env.DB.prepare("SELECT 1 FROM users WHERE uid = ?").bind(uid).first();
      if (!exists) break;
      uid = genUid();
    }

    await env.DB.prepare(
      "INSERT INTO users (id, email, uid, created_at, verified_at) VALUES (?, ?, ?, ?, ?)"
    ).bind(id, email, uid, now, now).run();

    user = { id, email, uid, verified_at: now };
  } else if (!user.verified_at) {
    await env.DB.prepare("UPDATE users SET verified_at = ? WHERE id = ?").bind(nowMs(), user.id).run();
  }

  const token = await signJwt({ sub: user.id, email: user.email, uid: user.uid }, env.AUTH_SECRET || "dev");

  return json({ ok: true, uid: user.uid, token });
}
