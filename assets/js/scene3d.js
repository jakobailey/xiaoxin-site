/* =========================================================
   scene3d.js — 手写 WebGL，零依赖
   1) 首屏：螺旋星系（差速旋转 + 旋臂 + 核球 + 星尘）
   2) 背景：远景星尘
   ========================================================= */
(() => {
  'use strict';

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- WebGL 基础工具 ---------- */
  function createGL(canvas, opts = {}) {
    return canvas.getContext('webgl', {
      alpha: true,
      antialias: opts.antialias !== false,
      premultipliedAlpha: false,
      powerPreference: 'high-performance'
    }) || canvas.getContext('experimental-webgl');
  }

  function compile(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.warn('[gl] shader:', gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function program(gl, vsSrc, fsSrc) {
    const vs = compile(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl, gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.warn('[gl] link:', gl.getProgramInfoLog(p));
      return null;
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return p;
  }

  const DPR = () => Math.min(window.devicePixelRatio || 1, 2);

  function fit(canvas, gl) {
    const dpr = DPR();
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
      return true;
    }
    return false;
  }

  function perspective(fovy, aspect, near, far) {
    const f = 1 / Math.tan(fovy / 2);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) / (near - far), -1,
      0, 0, (2 * far * near) / (near - far), 0
    ]);
  }
  function translation(z) {
    return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, z, 1]);
  }

  const QUAD = [
    [-1, -1], [1, -1], [1, 1],
    [-1, -1], [1, 1], [-1, 1]
  ];

  /* ---------------------------------------------------------
     1) 螺旋星系
  --------------------------------------------------------- */
  function initOrb() {
    const canvas = document.getElementById('orbCanvas');
    if (!canvas) return;
    const gl = createGL(canvas);
    if (!gl) { canvas.style.display = 'none'; return; }

    const COUNT = reduceMotion ? 4200 : 16000;

    const VS = `
      precision highp float;

      attribute vec3  aOrbit;    // x = 半径, y = 初始角, z = 盘面高度
      attribute vec2  aCorner;
      attribute float aSeed;
      attribute float aSize;
      attribute float aKind;     // 1 = 核球, 0 = 旋臂, -1 = 弥散盘

      uniform mat4  uProj;
      uniform mat4  uView;
      uniform vec2  uViewport;
      uniform float uTime;
      uniform float uDpr;

      varying vec2  vUv;
      varying float vDepth;
      varying float vR;
      varying float vSeed;
      varying float vKind;

      void main(){
        float r  = aOrbit.x;
        float a0 = aOrbit.y;
        float y0 = aOrbit.z;

        // 差速旋转：越靠内圈转得越快 —— 星系自转的关键特征
        float omega = 0.62 / (r * 2.4 + 0.30);
        float ang   = a0 + uTime * omega;

        vec3 p = vec3(cos(ang) * r, y0, sin(ang) * r);

        // 盘面倾斜：绕 X 轴压低，形成俯视椭圆
        float cx = cos(1.06), sx = sin(1.06);
        p = vec3(p.x, p.y * cx - p.z * sx, p.y * sx + p.z * cx);

        // 整体再轻微侧倾，避免太对称
        float cy = cos(-0.22), sy = sin(-0.22);
        p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);

        vec4 eye   = uView * vec4(p, 1.0);
        float depth = -eye.z;

        vDepth = depth;
        vR     = r;
        vSeed  = aSeed;
        vUv    = aCorner;
        vKind  = aKind;

        vec4 clip = uProj * eye;

        // 近平面保护：贴近相机的粒子会把屏幕坐标放大到无穷
        if (depth < 0.45) {
          gl_Position = vec4(3.0, 3.0, 3.0, 1.0);
          return;
        }

        float px = aSize * uDpr * (2.7 / depth);
        px = clamp(px, 1.15, 13.0);
        clip.xy += aCorner * px * (2.0 / uViewport) * clip.w;

        gl_Position = clip;
      }
    `;

    const FS = `
      precision highp float;

      uniform float uTime;

      varying vec2  vUv;
      varying float vDepth;
      varying float vR;
      varying float vSeed;
      varying float vKind;

      void main(){
        float d = length(vUv);
        if (d > 1.0) discard;

        // 柔和星核 + 外圈淡淡的光晕
        float core = pow(smoothstep(1.0, 0.0, d), 1.55);
        float halo = pow(smoothstep(1.0, 0.0, d), 0.55) * 0.35;
        float alpha = core + halo;

        // 核球偏白粉 → 旋臂中段粉 → 外缘玫红
        vec3 core1 = vec3(1.000, 0.905, 0.945);
        vec3 mid   = vec3(0.992, 0.480, 0.690);
        vec3 edge  = vec3(0.835, 0.180, 0.460);

        float t = clamp(vR / 1.45, 0.0, 1.0);
        vec3 col = mix(core1, mid, smoothstep(0.0, 0.38, t));
        col = mix(col, edge, smoothstep(0.34, 1.0, t));

        // 核球整体提亮，形成明亮的中心
        col = mix(col, vec3(1.0, 0.965, 0.980), clamp(vKind, 0.0, 1.0) * 0.42);
        col = mix(col, vec3(1.0, 0.97, 0.985), (1.0 - smoothstep(0.0, 0.16, t)) * 0.6);

        // 弥散盘压暗，让旋臂结构更突出
        if (vKind < -0.5) {
          alpha *= 0.42;
          col *= 0.94;
        }

        // 星点闪烁
        float tw = 0.82 + 0.18 * sin(uTime * 2.1 + vSeed * 52.0);
        alpha *= tw;

        // 外缘淡出，边界柔和
        alpha *= 1.0 - smoothstep(0.82, 1.0, t) * 0.45;

        gl_FragColor = vec4(col, alpha * 0.85);
      }
    `;

    const prog = program(gl, VS, FS);
    if (!prog) { canvas.style.display = 'none'; return; }

    /* ---------- 生成星系粒子 ---------- */
    const VCNT = COUNT * 6;
    const orbitData = new Float32Array(VCNT * 3);
    const cornerData = new Float32Array(VCNT * 2);
    const seedData = new Float32Array(VCNT);
    const sizeData = new Float32Array(VCNT);
    const kindData = new Float32Array(VCNT);

    const ARMS = 2;                 // 两条主旋臂
    const ARM_TWIST = 3.15;         // 旋臂缠绕强度
    const R_MAX = 1.42;

    // 高斯近似（Box-Muller 简化）
    const gauss = () => {
      let u = 0, v = 0;
      while (u === 0) u = Math.random();
      while (v === 0) v = Math.random();
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    };

    for (let i = 0; i < COUNT; i++) {
      let r, ang, y0, size, kind;
      const roll = Math.random();

      if (roll < 0.26) {
        // 核球：紧密的球状分布，星点更大更亮
        r = Math.pow(Math.random(), 1.9) * 0.25;
        ang = Math.random() * Math.PI * 2;
        y0 = gauss() * 0.045 * (1 - r / 0.29);
        size = 2.4 + Math.random() * 3.4;
        kind = 1.0;
      } else if (roll < 0.92) {
        // 旋臂：对数螺旋 + 高斯横向散开，越往外越"胖"
        r = 0.11 + Math.pow(Math.random(), 0.60) * (R_MAX - 0.11);
        const arm = Math.floor(Math.random() * ARMS);
        const spread = 0.050 + r * 0.145;
        ang = (arm / ARMS) * Math.PI * 2
              + Math.log(r + 0.13) * ARM_TWIST
              + gauss() * spread * 0.90;
        y0 = gauss() * (0.007 + r * 0.018);
        size = 1.8 + Math.random() * 3.4;
        kind = 0.0;
      } else {
        // 弥散盘：填满臂之间的空隙，压暗
        r = 0.08 + Math.pow(Math.random(), 0.52) * R_MAX;
        ang = Math.random() * Math.PI * 2;
        y0 = gauss() * (0.014 + r * 0.024);
        size = 1.0 + Math.random() * 1.5;
        kind = -1.0;
      }

      const seed = Math.random();

      for (let v = 0; v < 6; v++) {
        const o = i * 6 + v;
        orbitData[o * 3] = r;
        orbitData[o * 3 + 1] = ang;
        orbitData[o * 3 + 2] = y0;
        cornerData[o * 2] = QUAD[v][0];
        cornerData[o * 2 + 1] = QUAD[v][1];
        seedData[o] = seed;
        sizeData[o] = size;
        kindData[o] = kind;
      }
    }

    function makeBuf(data) {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return b;
    }
    const bOrbit = makeBuf(orbitData);
    const bCorner = makeBuf(cornerData);
    const bSeed = makeBuf(seedData);
    const bSize = makeBuf(sizeData);
    const bKind = makeBuf(kindData);

    const aOrbit = gl.getAttribLocation(prog, 'aOrbit');
    const aCorner = gl.getAttribLocation(prog, 'aCorner');
    const aSeed = gl.getAttribLocation(prog, 'aSeed');
    const aSize = gl.getAttribLocation(prog, 'aSize');
    const aKind = gl.getAttribLocation(prog, 'aKind');
    const uProj = gl.getUniformLocation(prog, 'uProj');
    const uView = gl.getUniformLocation(prog, 'uView');
    const uViewport = gl.getUniformLocation(prog, 'uViewport');
    const uTime = gl.getUniformLocation(prog, 'uTime');
    const uDpr = gl.getUniformLocation(prog, 'uDpr');

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);

    const t0 = performance.now();
    let visible = true;
    new IntersectionObserver(
      es => { visible = es[0].isIntersecting; },
      { threshold: 0 }
    ).observe(canvas);

    function draw(now) {
      requestAnimationFrame(draw);
      if (!visible || document.hidden) return;

      fit(canvas, gl);
      const t = (now - t0) / 1000;

      const proj = perspective(Math.PI / 3.5, canvas.width / canvas.height, 0.1, 40);
      const view = translation(-3.15);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog);

      gl.uniformMatrix4fv(uProj, false, proj);
      gl.uniformMatrix4fv(uView, false, view);
      gl.uniform2f(uViewport, canvas.width, canvas.height);
      gl.uniform1f(uTime, t);
      gl.uniform1f(uDpr, DPR());

      gl.bindBuffer(gl.ARRAY_BUFFER, bOrbit);
      gl.enableVertexAttribArray(aOrbit);
      gl.vertexAttribPointer(aOrbit, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, bCorner);
      gl.enableVertexAttribArray(aCorner);
      gl.vertexAttribPointer(aCorner, 2, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, bSeed);
      gl.enableVertexAttribArray(aSeed);
      gl.vertexAttribPointer(aSeed, 1, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, bSize);
      gl.enableVertexAttribArray(aSize);
      gl.vertexAttribPointer(aSize, 1, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, bKind);
      gl.enableVertexAttribArray(aKind);
      gl.vertexAttribPointer(aKind, 1, gl.FLOAT, false, 0, 0);

      gl.drawArrays(gl.TRIANGLES, 0, VCNT);
    }

    requestAnimationFrame(draw);

    // 鼠标视差：只动 canvas 本体，不动装饰环
    let rx = 0, ry = 0, trx = 0, try_ = 0;
    window.addEventListener('pointermove', e => {
      trx = (e.clientY / window.innerHeight - 0.5) * -9;
      try_ = (e.clientX / window.innerWidth - 0.5) * 10;
    }, { passive: true });

    (function tilt() {
      requestAnimationFrame(tilt);
      rx += (trx - rx) * 0.05;
      ry += (try_ - ry) * 0.05;
      canvas.style.transform =
        `perspective(1200px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    })();
  }

  /* ---------------------------------------------------------
     2) 背景星尘
  --------------------------------------------------------- */
  function initField() {
    const canvas = document.getElementById('bg3d');
    if (!canvas) return;
    const gl = createGL(canvas, { antialias: false });
    if (!gl) { canvas.style.display = 'none'; return; }

    const COUNT = reduceMotion ? 70 : 170;

    const VS = `
      precision highp float;
      attribute vec3 aPos;
      attribute vec2 aCorner;
      attribute float aSeed;
      attribute float aSize;

      uniform vec2 uViewport;
      uniform float uTime;
      uniform float uScroll;

      varying vec2 vUv;
      varying float vAlpha;
      varying float vSeed;

      void main(){
        vec3 p = aPos;
        p.y = mod(aPos.y - uTime * (0.006 + aSeed * 0.010) + uScroll * 0.14, 1.0);
        p.x += sin(uTime * 0.28 + aSeed * 12.0) * 0.014;
        p.x = mod(p.x + 0.2, 1.0);

        vec2 clip = vec2(p.x * 2.0 - 1.0, p.y * 2.0 - 1.0);

        vUv = aCorner;
        vSeed = aSeed;
        vAlpha = smoothstep(0.0, 0.10, p.y) * (1.0 - smoothstep(0.90, 1.0, p.y));

        float px = aSize * (uViewport.x / 1500.0);
        clip += aCorner * px * (2.0 / uViewport);

        gl_Position = vec4(clip, 0.0, 1.0);
      }
    `;

    const FS = `
      precision highp float;
      uniform float uTime;
      varying vec2 vUv;
      varying float vAlpha;
      varying float vSeed;

      void main(){
        float d = length(vUv);
        if (d > 1.0) discard;

        float a = pow(smoothstep(1.0, 0.0, d), 2.2) * vAlpha;
        float flick = 0.85 + 0.15 * sin(uTime * 1.4 + vSeed * 30.0);
        a *= flick;

        vec3 c = mix(vec3(1.0, 0.84, 0.91), vec3(0.99, 0.55, 0.71), vSeed);
        gl_FragColor = vec4(c, a * 0.38);
      }
    `;

    const prog = program(gl, VS, FS);
    if (!prog) { canvas.style.display = 'none'; return; }

    const VCNT = COUNT * 6;
    const aPosData = new Float32Array(VCNT * 3);
    const aCornerData = new Float32Array(VCNT * 2);
    const aSeedData = new Float32Array(VCNT);
    const aSizeData = new Float32Array(VCNT);

    for (let i = 0; i < COUNT; i++) {
      const px = Math.random();
      const py = Math.random();
      const seed = Math.random();
      const size = 2 + Math.random() * 6;
      for (let v = 0; v < 6; v++) {
        const o = i * 6 + v;
        aPosData[o * 3] = px;
        aPosData[o * 3 + 1] = py;
        aPosData[o * 3 + 2] = 0;
        aCornerData[o * 2] = QUAD[v][0];
        aCornerData[o * 2 + 1] = QUAD[v][1];
        aSeedData[o] = seed;
        aSizeData[o] = size;
      }
    }

    function makeBuf(data) {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return b;
    }
    const bPos = makeBuf(aPosData);
    const bCorner = makeBuf(aCornerData);
    const bSeed = makeBuf(aSeedData);
    const bSize = makeBuf(aSizeData);

    const aPos = gl.getAttribLocation(prog, 'aPos');
    const aCorner = gl.getAttribLocation(prog, 'aCorner');
    const aSeed = gl.getAttribLocation(prog, 'aSeed');
    const aSize = gl.getAttribLocation(prog, 'aSize');
    const uViewport = gl.getUniformLocation(prog, 'uViewport');
    const uTime = gl.getUniformLocation(prog, 'uTime');
    const uScroll = gl.getUniformLocation(prog, 'uScroll');

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    let scrollN = 0;
    window.addEventListener('scroll', () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      scrollN = max > 0 ? window.scrollY / max : 0;
    }, { passive: true });

    const t0 = performance.now();
    (function draw(now) {
      requestAnimationFrame(draw);
      if (document.hidden) return;
      fit(canvas, gl);
      const t = (now - t0) / 1000;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(prog);

      gl.uniform2f(uViewport, canvas.width, canvas.height);
      gl.uniform1f(uTime, t);
      gl.uniform1f(uScroll, scrollN);

      gl.bindBuffer(gl.ARRAY_BUFFER, bPos);
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, bCorner);
      gl.enableVertexAttribArray(aCorner);
      gl.vertexAttribPointer(aCorner, 2, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, bSeed);
      gl.enableVertexAttribArray(aSeed);
      gl.vertexAttribPointer(aSeed, 1, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, bSize);
      gl.enableVertexAttribArray(aSize);
      gl.vertexAttribPointer(aSize, 1, gl.FLOAT, false, 0, 0);

      gl.drawArrays(gl.TRIANGLES, 0, VCNT);
    })(t0);
  }

  function boot() {
    try { initOrb(); } catch (e) { console.warn('[orb]', e); }
    try { initField(); } catch (e) { console.warn('[field]', e); }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else boot();
})();
