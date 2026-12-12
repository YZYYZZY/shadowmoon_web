/**
 * 应用介绍页渲染器。
 *
 * 一个模板 + 一份 JSON 服务全部 18 个应用，不为每个应用写一份 HTML——
 * 那样改一次版式要改 18 遍，最后必然只有第一个被改到。
 *
 * 动效只有三处，且都带「解释」性质：
 *   1. 进场错峰淡入 —— 说明层级（先看标题再看按钮）
 *   2. 截图进视口时从下沉/微缩归位 —— 说明它是一扇「窗口」
 *   3. 滚动时截图轻微反向移动 —— 制造纵深，不晃眼
 * 尊重 prefers-reduced-motion。
 */

const ORDER = [
  "hub", "store", "translater", "zip", "drop", "player", "photo",
  "rename", "downloader", "node", "tools", "desk", "dock", "island",
  "todo", "note", "games", "boost",
];

const $ = (id) => document.getElementById(id);

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

function humanSize(bytes) {
  if (!bytes) return "";
  const mb = bytes / 1024 / 1024;
  return mb >= 1 ? `${mb.toFixed(1)} MB`.replace(".0 MB", " MB") : `${Math.round(bytes / 1024)} KB`;
}

async function boot() {
  const id = new URLSearchParams(location.search).get("id") || "hub";

  let apps, releases;
  try {
    [apps, releases] = await Promise.all([
      fetch("/data/apps.json").then((r) => r.json()),
      fetch("/releases.json").then((r) => r.json()).catch(() => ({ apps: {} })),
    ]);
  } catch {
    $("ap-title").textContent = "读不到应用数据";
    return;
  }

  const app = apps[id];
  if (!app) {
    $("ap-title").textContent = "没有这个应用";
    $("ap-tag").textContent = "可能已经改名或下线了。";
    return;
  }

  const rel = (releases.apps && releases.apps[id]) || {};
  const published = rel.published === true && rel.download;
  const version = rel.version || "0.1.0";

  /* ---------- 页头 ---------- */

  document.title = `${app.name} · Shadowmoon`;
  const desc = document.querySelector('meta[name="description"]');
  if (desc) desc.setAttribute("content", app.tagline);

  $("nav-icon").src = `/assets/icons/${id}.svg`;
  $("nav-name").textContent = app.name;
  $("ap-role").textContent = app.role;
  $("ap-title").textContent = app.name;
  $("ap-tag").textContent = app.tagline;
  $("ap-ver").textContent = `v${version}`;
  $("ap-size").textContent = published ? humanSize(rel.size) : "源码可编译";

  const acts = $("ap-acts");
  if (published) {
    const dl = el("a", "btn primary", "下载安装包");
    dl.href = rel.download;
    acts.append(dl);
  } else {
    const gh = el("a", "btn", "在 GitHub 上看源码");
    gh.href = "https://github.com/YZYYZZY";
    gh.target = "_blank";
    gh.rel = "noopener";
    acts.append(gh);
  }
  const all = el("a", "btn", "全部应用");
  all.href = "/#apps";
  acts.append(all);

  /* ---------- 截图 ---------- */

  const shot = $("ap-shot");
  const img = $("ap-img");
  img.src = app.shot;
  img.alt = `${app.name} 界面截图`;
  img.loading = "eager";
  // 按数据里的比例定高度，避免图片加载前后布局跳动
  if (app.ratio && app.ratio !== "16/10") {
    img.style.maxHeight = "none";
    img.style.aspectRatio = app.ratio.replace("/", " / ");
    img.style.objectFit = "contain";
  }
  img.addEventListener("error", () => {
    $("ap-shot-wrap").hidden = true;
  });

  /* ---------- 导语 ---------- */

  const lead = $("ap-lead");
  const lp = el("p", null, app.lead);
  lead.append(lp);

  /* ---------- 三个要点 ---------- */

  const pts = $("ap-points");
  app.points.forEach((p) => {
    const box = el("div", "ap-point reveal");
    box.append(el("h3", null, p.t), el("p", null, p.d));
    pts.append(box);
  });

  /* ---------- 正文 ---------- */

  const body = $("ap-body");
  app.sections.forEach((s) => {
    const sec = el("section", "ap-sec reveal");
    const h = el("h2", null, s.h);
    const ps = el("div", "ap-ps");
    s.p.forEach((t) => ps.append(el("p", null, t)));
    sec.append(h, ps);
    body.append(sec);
  });

  /* ---------- 下一个 ---------- */

  const idx = ORDER.indexOf(id);
  const nextId = ORDER[(idx + 1 + ORDER.length) % ORDER.length];
  const next = apps[nextId];
  if (next) {
    const nav = $("ap-next");
    const prevId = ORDER[(idx - 1 + ORDER.length) % ORDER.length];
    const prev = apps[prevId];

    nav.append(
      Object.assign(el("a"), { href: `/app?id=${prevId}` }),
    );
    nav.lastChild.append(el("span", "ap-next-label", "← 上一个"), el("span", "ap-next-name", prev.name));

    const right = el("div", "ap-next-right");
    const a = el("a");
    a.href = `/app?id=${nextId}`;
    a.append(el("span", "ap-next-name", next.name), el("span", "ap-next-label", "下一个 →"));
    right.append(a);
    nav.append(right);
  }

  /* ---------- 动效 ---------- */

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // 首屏截图：下一帧就进场，不挂 IO。
  // （IO 在无头浏览器里不一定触发，首屏不该有这种不确定）
  requestAnimationFrame(() => shot.classList.add("in"));

  // 进场：进视口才出现，且错开一点点
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e, i) => {
        if (!e.isIntersecting) return;
        const delay = reduce ? 0 : Math.min(i * 70, 210);
        setTimeout(() => e.target.classList.add("in"), delay);
        io.unobserve(e.target);
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -8% 0px" }
  );
  document.querySelectorAll(".reveal").forEach((n) => io.observe(n));

  // 兜底：某些内嵌环境里 IO 不回调，1.2 秒后把没进场的强制显示，
  // 宁可少一次进场动画，也不要让人看到一片空白
  setTimeout(() => {
    document.querySelectorAll(".reveal:not(.in)").forEach((n) => n.classList.add("in"));
  }, 1200);

  // 截图竖向视差：滚动时图片略微反向移动，制造「窗口在外面、内容在里面」的纵深
  if (!reduce) {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const r = shot.getBoundingClientRect();
        const vh = innerHeight;
        // 只在截图接近视口时计算，滚出范围就不动了
        if (r.bottom > 0 && r.top < vh) {
          const progress = (r.top + r.height / 2 - vh / 2) / vh; // -1..1
          img.style.transform = `translate3d(0, ${(-progress * 14).toFixed(2)}px, 0) scale(1.012)`;
        }
        ticking = false;
      });
    };
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  // hero 光晕跟随鼠标
  const hero = document.querySelector(".ap-hero");
  hero.addEventListener("pointermove", (e) => {
    const r = hero.getBoundingClientRect();
    hero.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
    hero.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
  });
}

void boot();
