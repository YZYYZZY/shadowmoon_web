/**
 * POST /api/auth/start  { email }
 *
 * 发一封验证码邮件。这一步不创建账号——账号在 verify 成功后才建。
 * 所以「误输入别人的邮箱」不会产生任何副作用，只是给那个人发了一封信。
 */

import {
  json, badRequest, normalizeEmail, genCode, sha256Hex,
  sendMail, codeEmailHtml, nowMs, readJson,
} from "../_lib.js";

const CODE_TTL_MS = 15 * 60 * 1000;
const RESEND_COOLDOWN_MS = 60 * 1000;

export async function onRequestPost({ request, env }) {
  try {
    return await handle(request, env);
  } catch (e) {
    // 不把原始错误细节吐给前端（可能含表名、SQL 片段），但要留一条可查的日志
    console.error("auth/start 失败:", e && e.message);
    return json({ ok: false, error: "服务暂时不可用，请稍后再试" }, 500);
  }
}

async function handle(request, env) {
  const body = await readJson(request);
  const email = normalizeEmail(body?.email);
  if (!email) return badRequest("邮箱格式不对");

  if (!env.DB) return json({ ok: false, error: "服务未配置数据库" }, 500);
  if (!env.RESEND_API_KEY) return json({ ok: false, error: "服务未配置发信" }, 500);

  const now = nowMs();

  // 冷却：同一邮箱 60 秒内只能发一次（防止被当成短信轰炸机）
  const prev = await env.DB.prepare("SELECT created_at FROM otps WHERE email = ?").bind(email).first();
  if (prev && now - prev.created_at < RESEND_COOLDOWN_MS) {
    return json({ ok: false, error: "刚发过一封，请 60 秒后再试" }, 429);
  }

  const code = genCode();
  const codeHash = await sha256Hex(`${code}:${email}:${env.AUTH_SECRET || "dev"}`);

  await env.DB.prepare(
    `INSERT INTO otps (email, code_hash, expires_at, attempts, created_at)
     VALUES (?, ?, ?, 0, ?)
     ON CONFLICT(email) DO UPDATE SET
       code_hash = excluded.code_hash,
       expires_at = excluded.expires_at,
       attempts = 0,
       created_at = excluded.created_at`
  ).bind(email, codeHash, now + CODE_TTL_MS, now).run();

  try {
    await sendMail(env, email, `Shadowmoon 验证码 ${code}`, codeEmailHtml(code));
  } catch (e) {
    return json({ ok: false, error: "邮件发送失败，请稍后再试" }, 502);
  }

  // 绝不回传验证码，也不写日志——日志会被第三方采集。
  // 调试时想看验证码，从收件箱里取；发不出去说明配置有问题，那才是要修的。
  return json({ ok: true, cooldown: Math.round(RESEND_COOLDOWN_MS / 1000) });
}
