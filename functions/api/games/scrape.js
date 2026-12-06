/**
 * GET /api/games/scrape?appid=570
 *
 * 代理 Steam 的 appdetails 接口。
 *
 * 为什么要中转：store.steampowered.com 在国内直连很不稳定，
 * 而 Cloudflare 的出口能连上。应用端只认我们这一个域名，
 * 顺便还能做缓存，减少对 Steam 的请求。
 *
 * 只返回需要的字段：Steam 的原始响应有几十 KB，我们只要几百字节。
 */

const UPSTREAM = "https://store.steampowered.com/api/appdetails";

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const appid = (url.searchParams.get("appid") || "").replace(/\D/g, "");

  if (!appid || appid.length > 12) {
    return json({ ok: false, error: "appid 不合法" }, 400);
  }

  // 同一 appid 缓存 7 天：游戏资料基本不变，没必要反复打 Steam
  const cache = caches.default;
  const key = new Request(`https://scrape.shadowmoon.internal/steam/${appid}`, { method: "GET" });
  const hit = await cache.match(key);
  if (hit) {
    const body = await hit.text();
    return new Response(body, {
      headers: { "Content-Type": "application/json; charset=utf-8", "X-Cache": "HIT" },
    });
  }

  let data;
  try {
    const res = await fetch(`${UPSTREAM}?appids=${appid}&l=schinese`, {
      headers: { "User-Agent": "ShadowmoonGames/0.3", Accept: "application/json" },
      // 别把 CF 的 8 秒默认超时用满
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) throw new Error(`upstream ${res.status}`);
    data = await res.json();
  } catch (e) {
    return json({ ok: false, error: "上游暂时不可用" }, 502);
  }

  const node = data?.[appid];
  if (!node?.success || !node.data) {
    return json({ ok: false, error: "Steam 上没有这个 appid" }, 404);
  }

  const d = node.data;
  const slim = {
    ok: true,
    appid,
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

  const body = JSON.stringify(slim);
  const resp = new Response(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=604800",
    },
  });

  // 写进边缘缓存（失败不影响返回）
  try {
    await cache.put(key, resp.clone());
  } catch {
    /* ignore */
  }

  return new Response(body, {
    headers: { "Content-Type": "application/json; charset=utf-8", "X-Cache": "MISS" },
  });
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}
