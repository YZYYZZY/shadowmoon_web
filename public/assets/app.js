/**
 * 应用列表渲染
 *
 * 为什么不把 16 张卡片写死在 HTML 里：
 * 发版时要改版本号、加新应用——写死意味着每次都得手改 16 处。
 * 从 releases.json 渲染，发版只更新那一个文件。
 *
 * 关于「下载」：现在 16 个应用一个 Release 都没发。
 * 与其放一堆点了没反应的死链，不如诚实标成「未发布」——
 * 点进去是 GitHub 的 releases 页，用户能看到真实状态。
 * 等发了 Release，把 published 改成 true 并填 download 就行。
 */

// 展示顺序：Hub 打头（它是入口），其余按「常用程度」排，不按字母
const ORDER = [
  "hub", "note", "todo", "zip", "store", "photo", "player", "drop",
  "rename", "downloader", "translater", "node", "tools", "desk", "dock", "island",
];

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

function card(id, app) {
  const ready = app.published === true && !!app.download;

  const a = el("a", ready ? "app" : "app pending");
  a.href = ready ? app.download : (app.releasesUrl || "#");
  a.title = app.fullName || app.name;
  if (!ready) a.target = "_blank";
  a.rel = "noopener";

  const ic = el("div", "ic");
  const img = document.createElement("img");
  img.src = `assets/icons/${id}.svg`;
  img.alt = "";
  img.loading = "lazy";
  img.width = 26;
  img.height = 26;
  ic.append(img);

  const txt = el("div", "txt");
  const t = el("div", "t");
  t.append(document.createTextNode(app.name));

  const v = el("span", "v mono", ready ? `v${app.version}` : "未发布");
  t.append(v);

  const d = el("div", "d", app.tagline || "");

  txt.append(t, d);
  a.append(ic, txt);
  return a;
}

async function run() {
  const box = document.getElementById("apps-grid");
  if (!box) return;

  let data;
  try {
    const res = await fetch("releases.json", { cache: "no-cache" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = await res.json();
  } catch (e) {
    box.append(el("div", "app", "版本清单加载失败：" + e.message));
    return;
  }

  const apps = data.apps || {};
  const ids = ORDER.filter((id) => apps[id]).concat(
    Object.keys(apps).filter((id) => !ORDER.includes(id))
  );

  for (const id of ids) {
    box.append(card(id, apps[id]));
  }

  const counter = document.getElementById("app-count");
  if (counter) counter.textContent = String(ids.length);

  // 一个都没发布时，在网格下方补一句说明（别让人点了一圈以为坏掉了）
  const anyReady = ids.some((id) => apps[id].published === true && apps[id].download);
  const hint = document.getElementById("dl-hint");
  if (hint && !anyReady) hint.hidden = false;
}

run();
