/**
 * 水墨版的交互。
 *
 * 只做三件事：铺册页、滚动淡入、声音开关。
 * 水墨的动效原则是「慢」，所以所有过渡都在 0.4–1.8 秒之间，
 * 没有弹跳、没有位移超过 20px 的动画。
 */

const CN = ["一","二","三","四","五","六","七","八","九","十",
            "十一","十二","十三","十四","十五","十六","十七","十八"];

const ORDER = [
  "hub", "store", "translater", "zip", "drop", "player", "photo",
  "rename", "downloader", "node", "tools", "desk", "dock", "island",
  "todo", "note", "games", "boost",
];

async function boot() {
  const list = document.getElementById("list");

  let apps, rel;
  try {
    [apps, rel] = await Promise.all([
      fetch("/data/apps.json").then((r) => r.json()),
      fetch("/releases.json").then((r) => r.json()).catch(() => ({ apps: {} })),
    ]);
  } catch {
    list.innerHTML = '<li style="padding:20px 8px;color:#8d877a">读不到应用清单</li>';
    return;
  }

  ORDER.forEach((id, i) => {
    const a = apps[id];
    if (!a) return;
    const r = (rel.apps && rel.apps[id]) || {};

    const li = document.createElement("li");
    const link = document.createElement("a");
    link.href = `/app?id=${id}`;

    const no = document.createElement("span");
    no.className = "row-no";
    no.textContent = CN[i] || String(i + 1);

    const name = document.createElement("span");
    name.className = "row-name";
    name.textContent = a.name.replace(/^Shadowmoon\s*/, "");

    const desc = document.createElement("span");
    desc.className = "row-desc";
    desc.textContent = a.tagline || "";

    const ver = document.createElement("span");
    ver.className = "row-ver";
    ver.textContent = r.published ? `v${r.version}` : "未发布";

    link.append(no, name, desc, ver);
    li.append(link);
    list.append(li);
  });

  // 逐条淡入：进视口才出现，错开一点，读起来像翻页
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e, i) => {
        if (!e.isIntersecting) return;
        setTimeout(() => e.target.classList.add("in"), i * 55);
        io.unobserve(e.target);
      });
    },
    { threshold: 0.15, rootMargin: "0px 0px -6% 0px" }
  );
  list.querySelectorAll("li").forEach((n) => io.observe(n));

  setTimeout(() => {
    list.querySelectorAll("li:not(.in)").forEach((n) => n.classList.add("in"));
  }, 1000);

  /* ---------- 声音 ---------- */

  const btn = document.getElementById("sound");
  const bgm = document.getElementById("bgm");
  bgm.volume = 0.32; // 背景音，压在很低的音量

  btn.addEventListener("click", () => {
    if (bgm.paused) {
      // preload=none：第一次点才开始下载这 5.5 MB
      bgm.play().then(() => {
        btn.classList.add("on");
        btn.textContent = "停";
        btn.setAttribute("aria-label", "停止声音");
      }).catch(() => {
        btn.textContent = "静";
      });
    } else {
      bgm.pause();
      btn.classList.remove("on");
      btn.textContent = "声";
      btn.setAttribute("aria-label", "播放声音");
    }
  });
}

void boot();
