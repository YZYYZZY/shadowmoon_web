-- Shadowmoon 账号 · 初始化
--
-- 只存三样东西：邮箱、UID、注册时间。
-- 没有密码（用邮箱验证码登录，不保存任何凭据）。
-- 没有昵称、头像、手机号，不记 IP。
--
-- 注销 = 删掉一行。所以「用户的资产」不能放在这里——
-- 笔记、待办、配置全部留在用户自己电脑上。

CREATE TABLE IF NOT EXISTS users (
  id          TEXT PRIMARY KEY,          -- 内部主键（随机 16 位）
  email       TEXT NOT NULL UNIQUE,      -- 规范化后的邮箱（小写）
  uid         TEXT NOT NULL UNIQUE,      -- 8 位 base32，对外唯一标识
  created_at  INTEGER NOT NULL,          -- 毫秒时间戳
  verified_at INTEGER                    -- 首次验证成功时间
);

CREATE INDEX IF NOT EXISTS idx_users_uid ON users(uid);

-- 验证码：只存哈希，不存明文
CREATE TABLE IF NOT EXISTS otps (
  email       TEXT PRIMARY KEY,
  code_hash   TEXT NOT NULL,             -- sha256(code + email + secret)
  expires_at  INTEGER NOT NULL,
  attempts    INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL
);

-- 顺手清掉过期验证码（每次写入前调用）
CREATE INDEX IF NOT EXISTS idx_otps_expires ON otps(expires_at);
