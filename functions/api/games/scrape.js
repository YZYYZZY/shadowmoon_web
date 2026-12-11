/**
 * GET /api/games/scrape?appids=570,730   （也接受单个 ?appid=570）
 *
 * 代理 Steam 的 appdetails 接口。
 *
 * 为什么中转：store.steampowered.com 在国内直连很不稳定，Cloudflare 的出口能连上。
 * 应用端只认我们这一个域名，顺便做边缘缓存，减少对 Steam 的请求。
 *
 * 为什么支持批量：一次问 20 个，比发 20 次请求快一个数量级，
 * 而且 Steam 的 appdetails 本来就支持逗号分隔——不利用它纯属浪费。
 *
 * 只返回需要的字段：Steam 原始响应几十 KB，我们只要几百字节。
 */

const UPSTREAM = "https://store.steampowered.com/api/appdetails";
const MAX_IDS = 20;
const TTL = 604800; // 7 天

/**
 * 应用不是浏览器，但 WebView 里 fetch 一样受同源策略管：
 * Tauri 的 origin 是 tauri://localhost，本地预览是 127.0.0.1，
 * 都不是 shadowmoon-web.pages.dev。没有这个头，请求会被浏览器直接掐掉。
 */
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Max-Age": "86400",
};

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS });
}

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const raw = url.searchParams.get("appids") || url.searchParams.get("appid") || "";

  const ids = Array.from(
    new Set(
      raw
        .split(",")
        .map((s) => s.replace(/\D/g, ""))
        .filter((s) => s && s.length <= 12)
    )
  ).slice(0, MAX_IDS);

  if (!ids.length) {
    return json({ ok: false, error: "appid 不合法" }, 400);
  }

  const cache = caches.default;
  const apps = {};
  const miss = [];

  // 先看缓存：已经刮过的游戏不该再打一次 Steam
  for (const id of ids) {
    const hit = await cache.match(cacheKey(id));
    if (hit) {
      try {
        apps[id] = await hit.json();
        continue;
      } catch {
        /* 缓存内容坏了就当没命中 */
      }
    }
    miss.push(id);
  }

  if (miss.length) {
    try {
      const res = await fetch(`${UPSTREAM}?appids=${miss.join(",")}&l=schinese`, {
        headers: { "User-Agent": "ShadowmoonGames/0.3", Accept: "application/json" },
        // 批量请求比单个慢，但别把 CF 的 8 秒用满
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) throw new Error(`upstream ${res.status}`);
      const data = await res.json();

      for (const id of miss) {
        const node = data?.[id];
        if (!node?.success || !node.data) continue;
        const slim = slimOf(id, node.data);
        apps[id] = slim;
        try {
          await cache.put(
            cacheKey(id),
            new Response(JSON.stringify(slim), {
              headers: {
                ...CORS,
                "Content-Type": "application/json; charset=utf-8",
                "Cache-Control": `public, max-age=${TTL}`,
              },
            })
          );
        } catch {
          /* 缓存写失败不影响返回 */
        }
      }
    } catch (e) {
      // 一个都没拿到才算失败；部分命中时把已有的返回去，比整单报错有用
      if (!Object.keys(apps).length) {
        return json({ ok: false, error: "上游暂时不可用" }, 502);
      }
    }
  }

  return json({ apps });
}

function cacheKey(id) {
  return new Request(`https://scrape.shadowmoon.internal/steam/${id}`, { method: "GET" });
}

function slimOf(id, d) {
  return {
    ok: true,
    appid: id,
    name: d.name || "",
    shortDescription: (d.short_description || "").slice(0, 400),
    developers: d.developers || [],
    publishers: d.publishers || [],
    genres: (d.genres || []).map((g) => g.description).slice(0, 4),
    releaseDate: d.release_date?.date || "",
    headerImage: d.header_image || "",
    screenshots: (d.screenshots || []).slice(0, 4).map((s) => s.path_thumbnail || s.path_full),
    metacritic: d.metacritic?.score ?? null,
    isFree: d.is_free === true,
  };
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...CORS,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
