/**
 * 共享工具（下划线开头，Pages 不会把它当路由）
 *
 * 全部用 Web Crypto：Workers 里没有 Node 的 crypto 模块。
 */

const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extra,
    },
  });
}

export function badRequest(msg) {
  return json({ ok: false, error: msg }, 400);
}

/* ---------------- 编码 ---------------- */

export function bytesToHex(buf) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function bytesToB64url(buf) {
  let s = "";
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function b64urlToBytes(s) {
  const pad = s.replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(pad + "=".repeat((4 - (pad.length % 4)) % 4));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export async function sha256Hex(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return bytesToHex(buf);
}

/* ---------------- 随机 ---------------- */

function randomBytes(n) {
  const b = new Uint8Array(n);
  crypto.getRandomValues(b);
  return b;
}

/** 8 位 base32 的 UID（与客户端 newUid 同一套字母表） */
export function genUid() {
  return [...randomBytes(8)].map((b) => ALPHABET[b % ALPHABET.length]).join("");
}

/** 内部主键 */
export function genId() {
  return bytesToHex(randomBytes(8));
}

/** 6 位数字验证码 */
export function genCode() {
  const b = randomBytes(4);
  const n = ((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) >>> 0;
  return String(n % 1_000_000).padStart(6, "0");
}

/* ---------------- JWT（HS256） ---------------- */

async function hmacKey(secret) {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function signJwt(payload, secret, ttlSeconds = 7 * 24 * 3600) {
  const header = { alg: "HS256", typ: "JWT" };
  const now = Math.floor(Date.now() / 1000);
  const body = { ...payload, iat: now, exp: now + ttlSeconds };

  const enc = (o) => bytesToB64url(new TextEncoder().encode(JSON.stringify(o)));
  const data = `${enc(header)}.${enc(body)}`;
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(secret), new TextEncoder().encode(data));
  return `${data}.${bytesToB64url(sig)}`;
}

export async function verifyJwt(token, secret) {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [h, p, s] = parts;
  const data = `${h}.${p}`;
  const ok = await crypto.subtle.verify(
    "HMAC",
    await hmacKey(secret),
    b64urlToBytes(s),
    new TextEncoder().encode(data)
  );
  if (!ok) return null;
  try {
    const payload = JSON.parse(new TextDecoder().decode(b64urlToBytes(p)));
    if (payload.exp && payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

/* ---------------- 邮箱 ---------------- */

export function normalizeEmail(raw) {
  const s = String(raw || "").trim().toLowerCase();
  // 只做最基本的形状检查：真正的验证靠那封邮件能不能收到
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) || s.length > 160) return null;
  return s;
}

export async function sendMail(env, to, subject, html) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.MAIL_FROM || "Shadowmoon <onboarding@resend.dev>",
      to: [to],
      subject,
      html,
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`发信失败 ${res.status}: ${text.slice(0, 200)}`);
  }
  return res.json();
}

/** 验证码邮件：极简、无营销、不追踪 */
export function codeEmailHtml(code) {
  return `<div style="font-family:system-ui,-apple-system,sans-serif;background:#09090b;color:#e8e4da;padding:32px 24px">
  <div style="max-width:420px;margin:0 auto">
    <p style="margin:0 0 20px;font-size:11px;letter-spacing:.18em;color:#b9832a">SHADOWMOON</p>
    <p style="margin:0 0 20px;font-size:15px">你的登录验证码：</p>
    <p style="margin:0 0 22px;font-family:ui-monospace,monospace;font-size:30px;letter-spacing:.24em;color:#f3c34a">${code}</p>
    <p style="margin:0;font-size:12px;line-height:1.8;color:#8a8a8a">
      15 分钟内有效。<br>
      不是你本人操作的话，忽略这封信即可——你的账号不会被创建。
    </p>
  </div>
</div>`;
}

/* ---------------- 通用 ---------------- */

export function nowMs() {
  return Date.now();
}

export async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}
