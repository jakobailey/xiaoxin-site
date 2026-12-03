/* =========================================================
   main.js — 交互总控
   ========================================================= */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;

  /* =======================================================
     0. 主题
  ======================================================= */
  const THEME_KEY = 'youxing-theme';
  const root = document.documentElement;

  function applyTheme(t) {
    root.setAttribute('data-theme', t);
    document.querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', t === 'dark' ? '#170c12' : '#fff5f8');
    try { localStorage.setItem(THEME_KEY, t); } catch (_) {}
  }
  (function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem(THEME_KEY); } catch (_) {}
    // 默认暗色：只有老访客手动切过浅色才跟随，其余一律暗色
    applyTheme(saved === 'light' ? 'light' : 'dark');
    document.body?.classList.remove('boot-dark');
  })();

  function toggleTheme() {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    toast(next === 'dark' ? '夜间模式已开启' : '日间模式已开启');
  }
  $('#themeBtn')?.addEventListener('click', toggleTheme);

  /* =======================================================
     1. Toast
  ======================================================= */
  const toastEl = $('#toast');
  let toastTimer;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-show'), 2200);
  }

  /* =======================================================
     2. Loader
  ======================================================= */
  (function loader() {
    const el = $('#loader'), bar = $('#loaderBar'), pct = $('#loaderPct');
    if (!el) return;
    let v = 0;
    const tick = setInterval(() => {
      v += Math.random() * 16 + 6;
      if (v >= 100) { v = 100; clearInterval(tick); finish(); }
      bar.style.width = v + '%';
      pct.textContent = Math.round(v);
    }, 110);

    function finish() {
      setTimeout(() => {
        el.classList.add('is-done');
        document.body.classList.add('is-ready');
        startHeroAnim();
        setTimeout(() => el.remove(), 900);
      }, 260);
    }
    // 兜底：无论如何 3.2s 后放行
    setTimeout(() => { if (v < 100) { v = 100; clearInterval(tick); bar.style.width = '100%'; pct.textContent = '100'; finish(); } }, 3200);
  })();

  function startHeroAnim() {
    $$('[data-reveal]').forEach((el) => {
      if (el.closest('.hero')) {
        const d = parseInt(el.dataset.delay || '0', 10);
        setTimeout(() => el.classList.add('is-in'), 90 + d * 110);
      }
    });
  }

  /* =======================================================
     3. 光标
  ======================================================= */
  (function cursor() {
    if (!fine || reduce) return;
    const dot = $('#cursorDot'), ring = $('#cursorRing');
    if (!dot || !ring) return;
    document.body.classList.add('has-cursor');

    let x = innerWidth / 2, y = innerHeight / 2;
    let rx = x, ry = y;

    addEventListener('pointermove', (e) => {
      x = e.clientX; y = e.clientY;
      dot.style.transform = `translate3d(${x}px,${y}px,0)`;
      root.style.setProperty('--mx', x + 'px');
      root.style.setProperty('--my', y + 'px');
    }, { passive: true });

    (function loop() {
      requestAnimationFrame(loop);
      rx = lerp(rx, x, 0.16);
      ry = lerp(ry, y, 0.16);
      ring.style.transform = `translate3d(${rx}px,${ry}px,0)`;
    })();

    addEventListener('pointerdown', () => ring.classList.add('is-down'));
    addEventListener('pointerup', () => ring.classList.remove('is-down'));

    const hot = 'a,button,.card,.flip,.tag,.chips li,.mail,.tl';
    document.addEventListener('pointerover', (e) => {
      if (e.target.closest(hot)) ring.classList.add('is-hot');
    });
    document.addEventListener('pointerout', (e) => {
      if (e.target.closest(hot)) ring.classList.remove('is-hot');
    });
  })();

  /* =======================================================
     4. Spotlight 跟随
  ======================================================= */
  (function spotlight() {
    const sp = $('#spotlight');
    if (!sp) return;
    addEventListener('pointermove', (e) => {
      sp.style.setProperty('--mx', e.clientX + 'px');
      sp.style.setProperty('--my', e.clientY + 'px');
    }, { passive: true });
  })();

  /* =======================================================
     5. 磁吸按钮
  ======================================================= */
  (function magnetic() {
    if (!fine || reduce) return;
    $$('[data-magnetic]').forEach((el) => {
      const strength = 0.32;
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const mx = e.clientX - r.left - r.width / 2;
        const my = e.clientY - r.top - r.height / 2;
        el.style.transform = `translate(${mx * strength}px,${my * strength}px)`;
      });
      el.addEventListener('pointerleave', () => {
        el.style.transform = '';
      });
    });
  })();

  /* =======================================================
     6. 水波纹
  ======================================================= */
  document.addEventListener('pointerdown', (e) => {
    const host = e.target.closest('[data-ripple]');
    if (!host) return;
    const r = host.getBoundingClientRect();
    const size = Math.max(r.width, r.height) * 2.2;
    const s = document.createElement('span');
    s.className = 'ripple';
    s.style.width = s.style.height = size + 'px';
    s.style.left = (e.clientX - r.left - size / 2) + 'px';
    s.style.top = (e.clientY - r.top - size / 2) + 'px';
    host.appendChild(s);
    setTimeout(() => s.remove(), 720);
  });

  /* =======================================================
     7. 滚动进度 / 导航
  ======================================================= */
  const nav = $('#nav');
  const scrollBar = $('#scrollBar');

  function onScroll() {
    const max = document.documentElement.scrollHeight - innerHeight;
    const p = max > 0 ? scrollY / max : 0;
    if (scrollBar) scrollBar.style.width = (p * 100).toFixed(2) + '%';
    nav?.classList.toggle('is-stuck', scrollY > 30);

    // 时间线进度
    const tlBar = $('#tlBar');
    const timeline = $('.timeline');
    if (tlBar && timeline) {
      const r = timeline.getBoundingClientRect();
      const total = r.height;
      const seen = clamp(innerHeight * 0.6 - r.top, 0, total);
      tlBar.style.height = (seen / total * 100) + '%';
    }
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* 导航 pill */
  (function navPill() {
    const links = $$('#navLinks a[data-nav]');
    const pill = $('#navPill');
    if (!links.length || !pill) return;

    function moveTo(a) {
      const box = $('#navLinks').getBoundingClientRect();
      const r = a.getBoundingClientRect();
      pill.style.left = (r.left - box.left) + 'px';
      pill.style.width = r.width + 'px';
      pill.style.opacity = '1';
      links.forEach((l) => l.classList.toggle('is-active', l === a));
    }
    links.forEach((l) => {
      l.addEventListener('mouseenter', () => moveTo(l));
    });
    $('#navLinks').addEventListener('mouseleave', () => {
      const cur = $('.nav__links a.is-inview') || links[0];
      if (cur) moveTo(cur);
    });
    setTimeout(() => moveTo(links[0]), 600);

    // 滚动高亮
    const sections = links
      .map((l) => document.querySelector(l.getAttribute('href')))
      .filter(Boolean);
    const io = new IntersectionObserver((es) => {
      es.forEach((en) => {
        if (!en.isIntersecting) return;
        const link = links.find((l) => l.getAttribute('href') === '#' + en.target.id);
        if (link) {
          links.forEach((l) => l.classList.toggle('is-inview', l === link));
          moveTo(link);
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach((s) => io.observe(s));
  })();

  /* 移动端菜单 */
  (function burger() {
    const b = $('#burger');
    if (!b) return;
    b.addEventListener('click', () => nav.classList.toggle('is-open'));
    $$('#navLinks a').forEach((a) =>
      a.addEventListener('click', () => nav.classList.remove('is-open'))
    );
  })();

  /* =======================================================
     8. Reveal on scroll
  ======================================================= */
  (function reveal() {
    const items = $$('[data-reveal]').filter((el) => !el.closest('.hero'));
    if (!items.length) return;
    const io = new IntersectionObserver((es) => {
      es.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target;
        const d = parseInt(el.dataset.delay || '0', 10);
        setTimeout(() => el.classList.add('is-in'), d * 100);
        io.unobserve(el);
      });
    }, { threshold: 0.14, rootMargin: '0px 0px -8% 0px' });
    items.forEach((el) => io.observe(el));
  })();

  /* =======================================================
     9. 数字滚动
  ======================================================= */
  (function counters() {
    const nodes = $$('[data-count]');
    if (!nodes.length) return;
    const io = new IntersectionObserver((es) => {
      es.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target;
        const target = parseFloat(el.dataset.count);
        const suffix = el.dataset.suffix || '';
        const dur = 1500;
        const t0 = performance.now();
        (function step(now) {
          const p = clamp((now - t0) / dur, 0, 1);
          const eased = 1 - Math.pow(1 - p, 3);
          el.textContent = Math.round(target * eased) + (p === 1 ? suffix : '');
          if (p < 1) requestAnimationFrame(step);
        })(t0);
        io.unobserve(el);
      });
    }, { threshold: 0.5 });
    nodes.forEach((n) => io.observe(n));
  })();

  /* =======================================================
     10. 技能条
  ======================================================= */
  (function bars() {
    const fills = $$('.bar__track i[data-fill]');
    if (!fills.length) return;
    const io = new IntersectionObserver((es) => {
      es.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target;
        setTimeout(() => { el.style.width = el.dataset.fill + '%'; }, 120);
        io.unobserve(el);
      });
    }, { threshold: 0.4 });
    fills.forEach((f) => io.observe(f));
  })();

  /* =======================================================
     11. 3D 倾斜卡片
  ======================================================= */
  function attachTilt(el, max = 10) {
    if (!fine || reduce) return;
    let raf = null;
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      const rx = (0.5 - py) * max * 2;
      const ry = (px - 0.5) * max * 2;
      el.style.setProperty('--cx', (px * 100) + '%');
      el.style.setProperty('--cy', (py * 100) + '%');
      if (raf) return;
      raf = requestAnimationFrame(() => {
        el.style.transform = `perspective(1000px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateZ(6px)`;
        raf = null;
      });
    });
    el.addEventListener('pointerleave', () => {
      el.style.transform = '';
    });
  }
  $$('[data-tilt]').forEach((el) => attachTilt(el, el.classList.contains('contact__card') ? 4 : 8));

  /* flip 卡片点击翻转 */
  $$('.flip').forEach((f) => {
    f.addEventListener('click', () => f.classList.toggle('is-flipped'));
  });

  /* =======================================================
     12. 3D 技能环（双层轨道，尺寸随容器自适应）
  ======================================================= */
  (function ring() {
    const stage = $('#ringStage');
    const host = $('#ring3d');
    if (!stage || !host) return;

    const tags = [
      ['Python', 'PY'], ['OpenAI', 'AI'], ['Claude', 'AI'], ['Gemini', 'AI'],
      ['Qwen', 'AI'], ['DeepSeek', 'AI'], ['Prompt', '✦'], ['Agent', '◈'],
      ['Docker', '⬢'], ['Linux', '>_'], ['Nginx', 'NG'], ['Vue', 'V'],
      ['Cron', '⏱'], ['FastAPI', '⚡']
    ];
    const N = tags.length;

    // 半径按容器实测尺寸计算，保证不溢出
    function radius() {
      const w = host.clientWidth || 460;
      const h = host.clientHeight || 400;
      return Math.max(80, Math.min(w, h * 1.55) * 0.40);
    }
    let R = radius();

    tags.forEach(([name, icon], i) => {
      const el = document.createElement('span');
      el.className = 'tag';
      el.innerHTML = `${name}<span>${icon}</span>`;
      // 斐波那契球面分布 → 真三维标签云
      const y = 1 - (i / (N - 1)) * 1.72;
      const r = Math.sqrt(Math.max(0, 1 - y * y));
      const th = i * 2.39996;
      el.dataset.u = (Math.cos(th) * r).toFixed(4);
      el.dataset.v = y.toFixed(4);
      el.dataset.w = (Math.sin(th) * r).toFixed(4);
      stage.appendChild(el);
    });

    const kids = Array.from(stage.children);

    function layout() {
      const w = host.clientWidth || 460;
      const h = host.clientHeight || 420;
      R = Math.max(80, Math.min(w * 0.42, h * 0.52));
    }
    layout();
    addEventListener('resize', layout);

    // 容器整体绕 Y 轴旋转，标签逐帧反向补偿 → 永远正对镜头
    let ang = 0;
    let last = performance.now();
    let paused = false;
    host.addEventListener('pointerenter', () => { paused = true; });
    host.addEventListener('pointerleave', () => { paused = false; });

    (function spin(now) {
      requestAnimationFrame(spin);
      if (document.hidden) return;
      const dt = Math.min(64, now - last);
      last = now;
      if (!paused && !reduce) ang += (dt / 30000) * Math.PI * 2;

      stage.style.transform = `rotateY(${ang.toFixed(5)}rad)`;

      kids.forEach((el) => {
        const u = parseFloat(el.dataset.u);
        const v = parseFloat(el.dataset.v);
        const w = parseFloat(el.dataset.w);
        // 容器旋转后，世界坐标里的 z 决定远近
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const wx = u * ca + w * sa;
        const wz = -u * sa + w * ca;
        const depth = (wz + 1) / 2;                 // 0 远 → 1 近
        const scale = 0.72 + depth * 0.42;
        el.style.transform =
          `translate(-50%,-50%) translate3d(${(u * R).toFixed(1)}px,${(v * R).toFixed(1)}px,${(w * R).toFixed(1)}px)` +
          ` rotateY(${(-ang).toFixed(5)}rad) scale(${scale.toFixed(3)})`;
        el.style.opacity = String(0.30 + depth * 0.70);
        el.style.zIndex = String(Math.round(depth * 100));
        el.style.filter = depth < 0.45 ? `blur(${((0.45 - depth) * 3).toFixed(2)}px)` : 'none';
      });
    })(last);
  })();

  /* =======================================================
     13. 作品数据 + 卡片 + 程序化封面
  ======================================================= */
  const PROJECTS = [
    {
      tag: 'Gateway · 正在长',
      title: '星云智联',
      image: 'assets/img/p1-gateway.jpg',
      desc: '一个网关，接住所有模型。换模型只改一个字段，其余代码不动。',
      tags: ['Python', 'API', 'LLM'],
      year: '2025',
      size: 'wide',
      palette: ['#ffd9e7', '#ff92b8', '#f45c92'],
      body: '最烦的不是模型不够强，是每换一家就要重写一遍请求体、重写一遍流式解析、重新对一遍错误码。所以我干脆把这些脏活全部沉到网关里：上层只认一套协议，下层随便换供应商。',
      list: [
        '统一入口：一个 Base URL、一个 Key，切换模型只改 model 字段',
        '流式输出对齐成同一套 SSE，前端只写一次解析逻辑',
        '通道故障时自动切换备用供应商，请求不中断',
        '按 Key 记用量、余额与调用轨迹，谁在用、用了多少一目了然'
      ],
      meta: ['多供应商', 'OpenAI 兼容', '流式对齐', '按 Key 计量']
    },
    {
      tag: 'Agent · 自托管',
      title: 'OpenClaw',
      image: 'assets/img/p2-agent.jpg',
      desc: '会自己决定调用什么工具的 Agent 运行时，接进你日常用的聊天窗口。',
      tags: ['Python', 'Agent', 'LLM'],
      year: '2025',
      size: 'half',
      palette: ['#ffeef5', '#ffbcd4', '#d93c76'],
      body: '大多数 Agent 停在 Demo 阶段，因为它只在终端里活着。这个项目的目标很朴素：让它住进你每天都会打开的那个聊天窗口，并且把数据留在自己的机器上。',
      list: [
        '工具即函数：注册后由模型自行编排调用顺序与重试',
        '多入口接入：微信机器人 / Webhook / 命令行共用一套内核',
        '短期会话与长期记忆分开存，上下文不会越滚越脏',
        '完全自托管，模型调用与聊天记录都不出内网'
      ],
      meta: ['自托管', '多入口', '工具编排', '记忆分层']
    },
    {
      tag: 'Automation · 定时',
      title: 'AI 日报',
      image: 'assets/img/p3-daily.jpg',
      desc: '醒来时，世界已经被压缩成一份读完就能上手的简报。',
      tags: ['Python', 'LLM', 'Cron'],
      year: '2025',
      size: 'half',
      palette: ['#fff7fa', '#ffbcd4', '#ff92b8'],
      body: '信息过载的解药不是少看，是让别人替你先看一遍。每天固定时间跑一遍：抓、去重、聚类、排序、写摘要、排版、推送，全程不需要人插手。',
      list: [
        '多源抓取 + 标题指纹去重，同一件事不会重复占版面',
        '按"与你相关"重排，而不是按发布时间排队',
        '抓取失败自动降级到缓存，简报不会开天窗',
        '推送渠道可插拔：微信、邮件、Webhook 任选'
      ],
      meta: ['全自动', '每日推送', '去重聚类', '降级兜底']
    },
    {
      tag: 'AI · 数据',
      title: '盘后分析',
      image: 'assets/img/p4-market.jpg',
      desc: '把公告、龙虎榜、资金流喂给模型，产出带结论的报告而不是表格。',
      tags: ['Python', 'API', 'AI'],
      year: '2025',
      size: 'half',
      palette: ['#ffe3ef', '#ff92b8', '#f45c92'],
      body: '数据本身没有观点。这个系统做的事是把三路结构化数据连同行情一起交给模型，让它归纳出"发生了什么、可能意味着什么、哪里需要警惕"，而不是再丢一堆需要自己解读的数字。',
      list: [
        '公告 / 龙虎榜 / 资金流三路数据自动入库对齐',
        '多因子归纳，输出结论与风险提示而非原始罗列',
        '报告模板固定，保证每天的结论可以横向比较',
        '无人值守运行，只在异常时告警'
      ],
      meta: ['三路数据', '多因子', '结论输出', '无人值守']
    },
    {
      tag: 'Cloud · 自建',
      title: '私有云盘',
      image: 'assets/img/p5-cloud.jpg',
      desc: '文件放在自己机器上，分享链接自己说了算。',
      tags: ['Docker', 'Nginx', 'Go'],
      year: '2025',
      size: 'half',
      palette: ['#fff5f9', '#ffd9e7', '#d93c76'],
      body: '把文件交给别人托管，就得接受别人的规则。自建的成本其实没有想象中高：一台机器、几个容器、一层反向代理，就能得到一个完全属于自己的存储空间。',
      list: [
        '容器化部署，升级不丢配置与数据',
        '本地盘 + 对象存储冷热分层，容量可以慢慢长',
        '反向代理 + HTTPS，直链与分享权限完全可控',
        '对接自己的账号体系，不依赖任何第三方'
      ],
      meta: ['自托管', '容器化', '冷热分层', '全链路 HTTPS']
    },
    {
      tag: 'Writing · 静态',
      title: '写字的地方',
      image: 'assets/img/p6-blog.jpg',
      desc: '一个纯静态的笔记本，写完推上去就等于发布。',
      tags: ['Markdown', 'Static', 'CI'],
      year: '2024',
      size: 'half',
      palette: ['#fffafc', '#ffe3ef', '#ffbcd4'],
      body: '写东西的时候最不该被打断的是思路，不是部署流程。所以这里没有数据库、没有后台、没有要定期升级的插件 —— 只有 Markdown 文件和一次自动构建。',
      list: [
        '静态生成，构建在秒级完成',
        'Markdown 写作，提交即上线',
        '零数据库零后台，可攻击面极小',
        '全站可缓存，打开几乎瞬时'
      ],
      meta: ['静态', 'Markdown', '自动构建', '秒开']
    }
  ];

  /* 程序化封面：Canvas 渐变 + 花瓣 */
  function paintCover(canvas, palette, seed = 1) {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || 640;
    const h = canvas.clientHeight || 360;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    // 底：斜向渐变
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, palette[0]);
    g.addColorStop(0.55, palette[1]);
    g.addColorStop(1, palette[2]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // 光斑
    let s = seed * 9301 + 49297;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);

    for (let i = 0; i < 5; i++) {
      const cx = rnd() * w, cy = rnd() * h, r = 60 + rnd() * 160;
      const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      rg.addColorStop(0, 'rgba(255,255,255,.55)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 花瓣
    for (let i = 0; i < 26; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const r = 4 + rnd() * 12;
      const rot = rnd() * Math.PI * 2;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.globalAlpha = 0.18 + rnd() * 0.42;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 网格纹理
    ctx.globalAlpha = 0.14;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1;
    const step = 34;
    for (let x = 0; x < w; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // 底部渐深，给文字留对比
    const fade = ctx.createLinearGradient(0, h * 0.35, 0, h);
    fade.addColorStop(0, 'rgba(42,21,32,0)');
    fade.addColorStop(1, 'rgba(42,21,32,.5)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w, h);
  }

  const grid = $('#workGrid');
  if (grid) {
    PROJECTS.forEach((p, i) => {
      const btn = document.createElement('button');
      btn.className = 'card reveal ' + (p.size === 'wide' ? 'card--wide' : 'card--half');
      btn.setAttribute('data-reveal', 'up');
      btn.dataset.delay = String(i % 3);
      btn.setAttribute('data-index', String(i));
      btn.setAttribute('aria-label', `查看项目：${p.title}`);
      btn.innerHTML = `
        <div class="card__media">
          <canvas class="art"></canvas>
          ${p.image ? `<img class="card__img" src="${p.image}" alt="${p.title} 配图" loading="lazy" decoding="async" />` : ''}
          <span class="card__badge">${p.tag}</span>
          <span class="card__open">
            <svg viewBox="0 0 24 24"><path d="M7 17 17 7M9 7h8v8" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </span>
          <span class="card__sheen"></span>
        </div>
        <div class="card__body">
          <h3 class="card__title">${p.title}</h3>
          <p class="card__desc">${p.desc}</p>
        </div>
        <div class="card__foot">
          <div class="card__tags">${p.tags.map((t) => `<span>${t}</span>`).join('')}</div>
          <span class="card__year">${p.year}</span>
        </div>`;
      grid.appendChild(btn);

      const cv = btn.querySelector('canvas');
      requestAnimationFrame(() => paintCover(cv, p.palette, i + 1));

      // 有真实配图就淡入覆盖手绘封面；加载失败则保持手绘封面
      const img = btn.querySelector('.card__img');
      if (img) {
        const show = () => img.classList.add('is-loaded');
        if (img.complete && img.naturalWidth > 0) show();
        else {
          img.addEventListener('load', show, { once: true });
          img.addEventListener('error', () => img.remove(), { once: true });
        }
      }

      attachTilt(btn, 6);
      btn.addEventListener('click', () => openModal(i));
    });

    // 新插入的 reveal 元素重新观察
    const io = new IntersectionObserver((es) => {
      es.forEach((en) => {
        if (!en.isIntersecting) return;
        const d = parseInt(en.target.dataset.delay || '0', 10);
        setTimeout(() => en.target.classList.add('is-in'), d * 100);
        io.unobserve(en.target);
      });
    }, { threshold: 0.12 });
    $$('.card[data-reveal]').forEach((el) => io.observe(el));
  }

  /* =======================================================
     14. 弹出式详情
  ======================================================= */
  const modal = $('#modal');
  const modalPanel = $('#modalPanel');
  let lastFocus = null;

  function openModal(i) {
    const p = PROJECTS[i];
    if (!p || !modal) return;
    lastFocus = document.activeElement;

    $('#modalTag').textContent = p.tag;
    $('#modalTitle').textContent = p.title;
    $('#modalDesc').textContent = p.body;
    $('#modalList').innerHTML = p.list.map((t) => `<li><span>${t}</span></li>`).join('');
    $('#modalMeta').innerHTML = p.meta.map((m) => `<span>${m}</span>`).join('');

    const media = $('#modalMedia');
    media.innerHTML = '';
    if (p.image) {
      const im = new Image();
      im.className = 'modal__img';
      im.alt = p.title;
      im.src = p.image;
      im.addEventListener('error', () => {
        media.innerHTML = '';
        const cv2 = document.createElement('canvas');
        media.appendChild(cv2);
        requestAnimationFrame(() => paintCover(cv2, p.palette, i + 7));
      }, { once: true });
      media.appendChild(im);
    } else {
      const cv = document.createElement('canvas');
      media.appendChild(cv);
      requestAnimationFrame(() => paintCover(cv, p.palette, i + 7));
    }

    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('is-locked');
    modalPanel.scrollTop = 0;
    setTimeout(() => $('.modal__close', modal)?.focus(), 120);
  }

  function closeModal() {
    if (!modal?.classList.contains('is-open')) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('is-locked');
    lastFocus?.focus?.();
  }

  modal?.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) closeModal();
  });

  /* =======================================================
     15. 命令面板
  ======================================================= */
  const palette = $('#palette');
  const pInput = $('#paletteInput');
  const pList = $('#paletteList');

  const COMMANDS = [
    { icon: '◆', label: '回到顶部', hint: 'HOME', run: () => scrollTo({ top: 0, behavior: 'smooth' }) },
    { icon: '◐', label: '切换主题', hint: 'T', run: toggleTheme },
    { icon: '✳', label: '撒一场花瓣', hint: 'F', run: () => burst(innerWidth / 2, innerHeight / 2, 90) },
    { icon: '↗', label: '关于我', hint: '#about', run: () => go('#about') },
    { icon: '▤', label: '技能', hint: '#skills', run: () => go('#skills') },
    { icon: '◫', label: '项目', hint: '#work', run: () => go('#work') },
    { icon: '⌁', label: '历程', hint: '#journey', run: () => go('#journey') },
    { icon: '✉', label: '联系我', hint: '#contact', run: () => go('#contact') },
    { icon: '⧉', label: '复制邮箱', hint: 'MAIL', run: copyMail },
    { icon: '★', label: '打开 GitHub', hint: 'GH', run: () => open('https://github.com/xingo008', '_blank') }
  ];
  let pIndex = 0, pFiltered = COMMANDS.slice();

  function go(hash) {
    closePalette();
    const el = document.querySelector(hash);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderPalette(q = '') {
    const s = q.trim().toLowerCase();
    pFiltered = COMMANDS.filter((c) =>
      !s || c.label.toLowerCase().includes(s) || c.hint.toLowerCase().includes(s)
    );
    pIndex = 0;
    pList.innerHTML = pFiltered.length
      ? pFiltered.map((c, i) =>
          `<li data-i="${i}" class="${i === 0 ? 'is-active' : ''}">
            <span class="ic">${c.icon}</span>${c.label}<span class="hint">${c.hint}</span>
          </li>`).join('')
      : `<li style="opacity:.5;cursor:default">没有匹配的命令</li>`;
  }

  function openPalette() {
    palette.classList.add('is-open');
    palette.setAttribute('aria-hidden', 'false');
    document.body.classList.add('is-locked');
    pInput.value = '';
    renderPalette('');
    setTimeout(() => pInput.focus(), 60);
  }
  function closePalette() {
    palette.classList.remove('is-open');
    palette.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('is-locked');
  }
  function runPalette(i) {
    const c = pFiltered[i];
    if (!c) return;
    closePalette();
    setTimeout(() => c.run(), 120);
  }

  $('#paletteBtn')?.addEventListener('click', openPalette);
  palette?.addEventListener('click', (e) => {
    if (e.target.closest('[data-pclose]')) closePalette();
  });
  pInput?.addEventListener('input', () => renderPalette(pInput.value));
  pList?.addEventListener('click', (e) => {
    const li = e.target.closest('li[data-i]');
    if (li) runPalette(+li.dataset.i);
  });
  pList?.addEventListener('pointermove', (e) => {
    const li = e.target.closest('li[data-i]');
    if (!li) return;
    pIndex = +li.dataset.i;
    $$('li', pList).forEach((n, i) => n.classList.toggle('is-active', i === pIndex));
  });

  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();

    if ((e.metaKey || e.ctrlKey) && k === 'k') {
      e.preventDefault();
      palette?.classList.contains('is-open') ? closePalette() : openPalette();
      return;
    }
    if (k === 'escape') {
      closePalette();
      closeModal();
      nav?.classList.remove('is-open');
      return;
    }
    if (palette?.classList.contains('is-open')) {
      if (k === 'arrowdown') {
        e.preventDefault();
        pIndex = (pIndex + 1) % Math.max(1, pFiltered.length);
        $$('li', pList).forEach((n, i) => n.classList.toggle('is-active', i === pIndex));
        $$('li', pList)[pIndex]?.scrollIntoView({ block: 'nearest' });
      } else if (k === 'arrowup') {
        e.preventDefault();
        pIndex = (pIndex - 1 + pFiltered.length) % Math.max(1, pFiltered.length);
        $$('li', pList).forEach((n, i) => n.classList.toggle('is-active', i === pIndex));
        $$('li', pList)[pIndex]?.scrollIntoView({ block: 'nearest' });
      } else if (k === 'enter') {
        e.preventDefault();
        runPalette(pIndex);
      }
      return;
    }
    // 单键快捷
    const typing = /input|textarea/i.test(document.activeElement?.tagName || '');
    if (typing) return;
    if (k === 't') toggleTheme();
    if (k === 'f') burst(innerWidth / 2, innerHeight / 2, 90);
  });

  /* =======================================================
     16. 复制邮箱
  ======================================================= */
  function copyMail() {
    const v = 'youxing2003@gmail.com';
    const done = () => toast('邮箱已复制 · ' + v);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(v).then(done).catch(() => fallback());
    } else fallback();

    function fallback() {
      const ta = document.createElement('textarea');
      ta.value = v;
      ta.style.cssText = 'position:fixed;opacity:0;left:-9999px';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); } catch (_) { toast(v); }
      ta.remove();
    }
  }
  $('#copyMail')?.addEventListener('click', copyMail);

  /* =======================================================
     17. 花瓣爆裂特效
  ======================================================= */
  const fx = $('#fx');
  let fxCtx = null, fxParticles = [], fxRaf = null;

  function burst(x, y, count = 60) {
    if (!fx || reduce) return;
    if (!fxCtx) {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      fx.width = innerWidth * dpr;
      fx.height = innerHeight * dpr;
      fxCtx = fx.getContext('2d');
      fxCtx.scale(dpr, dpr);
    }
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 2 + Math.random() * 7;
      fxParticles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 2,
        life: 1,
        decay: 0.008 + Math.random() * 0.012,
        size: 4 + Math.random() * 9,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.24,
        hue: Math.random()
      });
    }
    if (!fxRaf) fxRaf = requestAnimationFrame(fxLoop);
  }

  function fxLoop() {
    if (!fxCtx) return;
    fxCtx.clearRect(0, 0, innerWidth, innerHeight);
    fxParticles = fxParticles.filter((p) => p.life > 0);

    fxParticles.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.16;
      p.vx *= 0.992;
      p.vy *= 0.992;
      p.rot += p.vr;
      p.life -= p.decay;

      fxCtx.save();
      fxCtx.translate(p.x, p.y);
      fxCtx.rotate(p.rot);
      fxCtx.globalAlpha = Math.max(0, p.life) * 0.9;
      fxCtx.fillStyle = p.hue > 0.6 ? '#f45c92' : p.hue > 0.3 ? '#ff92b8' : '#ffd9e7';
      fxCtx.beginPath();
      fxCtx.ellipse(0, 0, p.size, p.size * 0.58, 0, 0, Math.PI * 2);
      fxCtx.fill();
      fxCtx.restore();
    });

    if (fxParticles.length) {
      fxRaf = requestAnimationFrame(fxLoop);
    } else {
      fxCtx.clearRect(0, 0, innerWidth, innerHeight);
      fxRaf = null;
    }
  }

  addEventListener('resize', () => {
    if (!fx) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    fx.width = innerWidth * dpr;
    fx.height = innerHeight * dpr;
    fxCtx = fx.getContext('2d');
    fxCtx.scale(dpr, dpr);
  });

  /* 点击任意空白处撒花瓣 */
  document.addEventListener('click', (e) => {
    if (e.target.closest('a,button,.card,.flip,input,.mail,.tag')) return;
    burst(e.clientX, e.clientY, 26);
  });

  /* 「打个招呼」按钮 */
  $('#sayHi')?.addEventListener('click', (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, 110);
    toast('嗨，很高兴见到你 ✳');
  });

  /* =======================================================
     18. 视差
  ======================================================= */
  (function parallax() {
    if (reduce) return;
    const items = $$('[data-parallax]');
    if (!items.length) return;
    let raf = null;
    addEventListener('scroll', () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        const y = scrollY;
        items.forEach((el) => {
          const k = parseFloat(el.dataset.parallax) || 0.1;
          el.style.transform = `translate3d(0,${(y * k).toFixed(1)}px,0)`;
        });
        raf = null;
      });
    }, { passive: true });
  })();

  /* =======================================================
     19. 回到顶部 & 年份 & 在线时长
  ======================================================= */
  $('#toTop')?.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));
  const y = $('#year');
  if (y) y.textContent = new Date().getFullYear();

  /* 持续在线计时器：从站点上线那天算起 */
  (function uptime() {
    const el = $('#uptime');
    if (!el) return;
    const START = new Date('2025-11-01T00:00:00+08:00').getTime();

    function pad(n) { return String(n).padStart(2, '0'); }

    function tick() {
      let ms = Date.now() - START;
      if (ms < 0) ms = 0;
      const totalSec = Math.floor(ms / 1000);
      const days = Math.floor(totalSec / 86400);
      const years = Math.floor(days / 365);
      const months = Math.floor((days % 365) / 30);
      const d = days - years * 365 - months * 30;
      const h = Math.floor(totalSec % 86400 / 3600);
      const m = Math.floor(totalSec % 3600 / 60);
      const s = totalSec % 60;

      const parts = [];
      if (years) parts.push(`${years} 年`);
      if (months) parts.push(`${months} 个月`);
      parts.push(`${Math.max(0, d)} 天`);
      el.textContent =
        `${parts.join(' ')} ${pad(h)}:${pad(m)}:${pad(s)}`;
    }
    tick();
    setInterval(tick, 1000);
  })();

  /* 页面可见性时暂停 fx */
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && fxRaf) {
      cancelAnimationFrame(fxRaf);
      fxRaf = null;
    }
  });

  /* 平滑锚点（兼容不支持 scroll-behavior 的环境） */
  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (id.length < 2) return;
      const t = document.querySelector(id);
      if (!t) return;
      e.preventDefault();
      t.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  console.log('%c 游星.dev %c 手写 WebGL · 零依赖 ',
    'background:linear-gradient(90deg,#f45c92,#ffbcd4);color:#fff;padding:4px 8px;border-radius:6px 0 0 6px;font-weight:700',
    'background:#2a1520;color:#ffd9e7;padding:4px 8px;border-radius:0 6px 6px 0');
})();



