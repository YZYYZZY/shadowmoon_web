/**
 * 应用列表渲染
 *
 * 为什么不把 16 张卡片写死在 HTML 里：
 * 发版时要改版本号、加新应用——写死意味着每次都得手改 16 处。
 * 从 releases.json 渲染，发版只更新那一个文件。
 */

// 展示顺序：Hub 打头（它是入口），其余按「常用程度」排，不按字母
const ORDER = [
  "hub", "note", "todo", "zip", "store", "photo", "player", "drop",
  "rename", "downloader", "translater", "node", "tools", "desk", "dock", "island",
];

// 分类的中文名（releases.json 里存的是英文 key）
const CATEGORY = {
  core: "核心",
  media: "媒体",
  file: "文件",
  dev: "开发",
  system: "系统",
};

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

function card(id, app) {
  const a = el("a", "app");
  a.href = app.download || "#";
  a.title = app.fullName || app.name;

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
  const v = el("span", "v mono", "v" + (app.version || "0.1.0"));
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
}

run();
