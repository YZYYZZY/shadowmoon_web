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
  "rename", "downloader", "translater", "node", "tools", "desk", "dock",
  "island", "games", "boost", "snap",
];

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}

function card(id, app) {
  const ready = app.published === true && !!app.download;

  // 卡片整体进介绍页，不再直接触发下载——
  // 「点开看看这是什么」和「我现在就要装」是两个意图，不该挤在同一次点击里
  const a = el("a", "app");
  a.href = `/app?id=${id}`;
  a.title = app.fullName || app.name;

  const ic = el("div", "ic");
  void mountIcon(ic, id);

  const txt = el("div", "txt");
  const t = el("div", "t");
  t.append(document.createTextNode(app.name));

  const v = el("span", "v mono", ready ? `v${app.version}` : "未发布");
  t.append(v);

  const d = el("div", "d", app.tagline || "");

  txt.append(t, d);
  a.append(ic, txt);

  if (ready) {
    const dl = el("span", "app-dl");
    dl.title = "直接下载";
    dl.innerHTML =
      '<svg viewBox="0 0 12 12" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.2">' +
      '<path d="M6 1.5v6M3.4 5l2.6 2.6L8.6 5M2 9.5h8"/></svg>';
    dl.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      location.href = app.download;
    });
    a.append(dl);
  }
  return a;
}

/**
 * 图标统一化。
 *
 * 18 个图标里的光学校正系数各不相同（scale 从 0.88 到 1.06，差 20%），
 * 那是按「墨量」调的，在大图上是对的，缩到 26px 就变成肉眼可见的大小不齐。
 *
 * 这里改成运行时读取 SVG、算出它真实的内容包围盒，再统一缩放到 72×72 居中。
 * 用 img 做不到——跨文档拿不到内部几何；用 inline SVG 才能测 getBBox。
 * 好处是以后加新图标不用手动校尺寸，它自己会归位。
 */
const ICON_BOX = 72;   // 96 画布下的安全区，四周留 12
const SVG_NS = "http://www.w3.org/2000/svg";

async function mountIcon(ic, id) {
  try {
    const res = await fetch(`assets/icons/${id}.svg`, { cache: "force-cache" });
    if (!res.ok) throw new Error(String(res.status));
    ic.innerHTML = await res.text();

    const svg = ic.querySelector("svg");
    if (!svg) throw new Error("not an svg");

    svg.removeAttribute("width");
    svg.removeAttribute("height");
    if (!svg.getAttribute("viewBox")) svg.setAttribute("viewBox", "0 0 96 96");
    svg.setAttribute("aria-hidden", "true");

    const g = svg.querySelector("g");
    if (!g) return;

    // 包一层再测：getBBox 不含元素自身的 transform，
    // 但包含子元素的——所以必须测外层包装，才能拿到 rotate 之后的范围
    const wrap = document.createElementNS(SVG_NS, "g");
    svg.appendChild(wrap);
    wrap.appendChild(g);

    void ic.getBoundingClientRect(); // 强制布局，否则 getBBox 可能全 0
    const bb = wrap.getBBox();
    if (!bb.width || !bb.height) return;

    const k = ICON_BOX / Math.max(bb.width, bb.height);
    const cx = bb.x + bb.width / 2;
    const cy = bb.y + bb.height / 2;
    wrap.setAttribute(
      "transform",
      `translate(48 48) scale(${k.toFixed(4)}) translate(${(-cx).toFixed(3)} ${(-cy).toFixed(3)})`
    );
  } catch {
    // 拿不到就留空位：宁可什么都没有，也不要一个破图图标
    ic.classList.add("ic-empty");
  }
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

/* 顶栏随滚动收起：向下滚隐藏，向上滚或回到顶部时出现。
   除了省一屏空间，更实际的原因是——它 sticky 在顶部，
   任何长截图/滚动截屏都会把它重复画进来，压住下面的内容。 */
(function navAutoHide() {
  const nav = document.querySelector(".nav");
  if (!nav) return;
  let last = window.scrollY;
  addEventListener(
    "scroll",
    () => {
      const y = window.scrollY;
      nav.classList.toggle("hide", y > 180 && y > last + 2);
      last = y;
    },
    { passive: true }
  );
})();
