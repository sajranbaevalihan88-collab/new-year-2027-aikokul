/* ============================================================
   Новогодняя открытка 2027 — интерактив
   Один canvas, спрайты вместо градиентов на кадр, пул частиц,
   пауза в скрытой вкладке. Без желаний, фонариков и финала.
   ============================================================ */
(function () {
  "use strict";

  /* ---------- Утилиты ---------- */
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var rand = function (min, max) { return min + Math.random() * (max - min); };
  var randInt = function (min, max) { return Math.floor(rand(min, max + 1)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var TAU = Math.PI * 2;
  var REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Тост ---------- */
  var toastEl = $("#toast");
  var toastTimer = null;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 3400);
  }

  /* ---------- Дата, год, обратный отсчёт ---------- */
  var now0 = new Date();
  var jan1ThisYear = new Date(now0.getFullYear(), 0, 1);
  var daysSinceNY = (now0 - jan1ThisYear) / 86400000;
  var celebrating = daysSinceNY >= 0 && daysSinceNY <= 2.5;
  var targetDate = celebrating ? jan1ThisYear : new Date(now0.getFullYear() + 1, 0, 1, 0, 0, 0);
  var displayYear = celebrating ? now0.getFullYear() : targetDate.getFullYear();

  $$(".js-year").forEach(function (el) { el.textContent = displayYear; });
  var yearPrev = $("#jsYearPrev");
  if (yearPrev) yearPrev.textContent = displayYear - 1;

  var dateLine = $("#dateLine");
  if (dateLine) {
    if (now0.getMonth() === 11 && now0.getDate() === 31) {
      dateLine.textContent = "Сегодня 31 декабря — последний день года";
    } else {
      try {
        dateLine.textContent = new Intl.DateTimeFormat("ru-RU", {
          day: "numeric", month: "long", year: "numeric"
        }).format(now0);
      } catch (e) {
        dateLine.textContent = now0.toLocaleDateString("ru-RU");
      }
    }
  }

  var cdGrid = $("#cdGrid");
  var cdDone = $("#cdDone");
  var cdNums = { d: $("#cdDays"), h: $("#cdHours"), m: $("#cdMins"), s: $("#cdSecs") };
  var cdLabels = { d: $("#cdDaysL"), h: $("#cdHoursL"), m: $("#cdMinsL"), s: $("#cdSecsL") };

  function plural(n, one, few, many) {
    var n10 = n % 10, n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return one;
    if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return few;
    return many;
  }
  function pad2(n) { return n < 10 ? "0" + n : String(n); }

  var midnightFired = false;
  var cdTimer = null;
  function tickCountdown() {
    if (celebrating) {
      if (cdGrid) cdGrid.hidden = true;
      if (cdDone) cdDone.hidden = false;
      if (cdTimer) { clearInterval(cdTimer); cdTimer = null; }
      return;
    }
    var diff = targetDate - new Date();
    if (diff <= 0) {
      celebrating = true;
      if (cdGrid) cdGrid.hidden = true;
      if (cdDone) cdDone.hidden = false;
      if (cdTimer) { clearInterval(cdTimer); cdTimer = null; }
      if (!midnightFired) {
        midnightFired = true;
        toast("С Новым годом! Он уже наступил.");
        if (!REDUCED) {
          launchRocket(W * 0.32, H * 0.2);
          launchRocket(W * 0.68, H * 0.16);
          setTimeout(function () { launchRocket(W * 0.5, H * 0.24); }, 380);
        }
      }
      return;
    }
    var d = Math.floor(diff / 86400000);
    var h = Math.floor(diff / 3600000) % 24;
    var m = Math.floor(diff / 60000) % 60;
    var s = Math.floor(diff / 1000) % 60;
    if (cdNums.d) cdNums.d.textContent = pad2(d);
    if (cdNums.h) cdNums.h.textContent = pad2(h);
    if (cdNums.m) cdNums.m.textContent = pad2(m);
    if (cdNums.s) cdNums.s.textContent = pad2(s);
    if (cdLabels.d) cdLabels.d.textContent = plural(d, "день", "дня", "дней");
    if (cdLabels.h) cdLabels.h.textContent = plural(h, "час", "часа", "часов");
    if (cdLabels.m) cdLabels.m.textContent = plural(m, "минута", "минуты", "минут");
    if (cdLabels.s) cdLabels.s.textContent = plural(s, "секунда", "секунды", "секунд");
  }

  /* ---------- Верхняя панель ---------- */
  var topbar = $("#topbar");
  var lastScrolled = null;
  function onScroll() {
    var scrolled = window.scrollY > 24;
    if (scrolled !== lastScrolled) {
      lastScrolled = scrolled;
      if (topbar) topbar.classList.toggle("is-scrolled", scrolled);
    }
    updateHeroBounds();
  }

  /* ---------- Появление блоков при скролле ---------- */
  var revealEls = $$("[data-reveal]");
  if ("IntersectionObserver" in window && !REDUCED) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: "0px 0px -5% 0px" });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add("in"); });
  }

  /* ============================================================
     CANVAS: звёзды, снег и салют в одном слое
     ============================================================ */
  var canvas = $("#fx");
  var ctx = canvas ? canvas.getContext("2d", { alpha: true, desynchronized: true }) : null;

  var W = window.innerWidth;
  var H = window.innerHeight;
  var DPR = 1;
  var stars = [];
  var snowBack = [];
  var snowFront = [];
  var heroEl = $("#hero");
  var heroH = H;
  var heroBottom = H;
  var heroVisible = true;

  var FW_COLORS = ["#ffd166", "#ff5d6c", "#7fd8ff", "#7cf29a", "#ff9de2", "#ffb347", "#c792ff"];
  var MAX_PARTICLES = 640;
  var MAX_ROCKETS = 6;

  /* ---------- Спрайты ---------- */
  function makeRadialSprite(size, stops) {
    var c = document.createElement("canvas");
    c.width = size; c.height = size;
    var g = c.getContext("2d");
    var r = size / 2;
    var grad = g.createRadialGradient(r, r, 0, r, r, r);
    for (var i = 0; i < stops.length; i++) grad.addColorStop(stops[i][0], stops[i][1]);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }

  var snowSprite = makeRadialSprite(64, [
    [0, "rgba(255,255,255,1)"],
    [0.3, "rgba(255,255,255,0.92)"],
    [0.65, "rgba(235,244,255,0.35)"],
    [1, "rgba(235,244,255,0)"]
  ]);

  var flashSprite = makeRadialSprite(128, [
    [0, "rgba(255,250,235,0.95)"],
    [0.25, "rgba(255,236,190,0.65)"],
    [0.6, "rgba(255,210,130,0.2)"],
    [1, "rgba(255,200,120,0)"]
  ]);

  function hexToRgb(hex) {
    var n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function makeDotSprite(hex) {
    var rgb = hexToRgb(hex);
    var c = makeRadialSprite(32, [
      [0, "rgba(255,255,255,0.98)"],
      [0.22, "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ",0.95)"],
      [0.55, "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ",0.42)"],
      [1, "rgba(" + rgb[0] + "," + rgb[1] + "," + rgb[2] + ",0)"]
    ]);
    return c;
  }
  var dotSprites = {};
  FW_COLORS.forEach(function (c) { dotSprites[c] = makeDotSprite(c); });
  dotSprites["#fff3d0"] = makeDotSprite("#fff3d0");
  dotSprites["#ffd98a"] = makeDotSprite("#ffd98a");
  dotSprites["#fff0bd"] = makeDotSprite("#fff0bd");

  function makeStarSprite(rgb) {
    var c = document.createElement("canvas");
    c.width = 32; c.height = 32;
    var g = c.getContext("2d");
    var grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.22, "rgba(" + rgb + ",0.95)");
    grad.addColorStop(0.55, "rgba(" + rgb + ",0.3)");
    grad.addColorStop(1, "rgba(" + rgb + ",0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    // крестик для крупных звёзд
    g.globalCompositeOperation = "lighter";
    g.fillStyle = "rgba(" + rgb + ",0.8)";
    g.fillRect(15.2, 2, 1.6, 28);
    g.fillRect(2, 15.2, 28, 1.6);
    return c;
  }
  var starSprites = {
    white: makeStarSprite("255,255,255"),
    warm: makeStarSprite("255,224,160"),
    cold: makeStarSprite("190,220,255")
  };

  /* ---------- Снег ---------- */
  function makeFlake(near) {
    return {
      x: rand(-24, W + 24),
      y: rand(-H, H),
      r: near ? rand(2.4, 5.2) : rand(0.7, 2.1),
      speed: near ? rand(42, 88) : rand(22, 58),
      phase: rand(0, TAU),
      sway: near ? rand(10, 24) : rand(4, 14),
      freq: rand(0.5, 1.3),
      alpha: near ? rand(0.25, 0.48) : rand(0.4, 0.82)
    };
  }

  function buildScene() {
    var starCount = Math.round(clamp((W * H) / 11000, 50, 120));
    stars = [];
    for (var i = 0; i < starCount; i++) {
      var tintRoll = Math.random();
      var kind = tintRoll < 0.2 ? "warm" : (tintRoll < 0.48 ? "cold" : "white");
      var big = Math.random() < 0.14;
      stars.push({
        x: Math.random() * W,
        y: Math.random() * Math.min(H, 900) * 0.94,
        size: big ? rand(9, 14) : rand(3.5, 7.5),
        base: rand(0.3, 0.9),
        phase: rand(0, TAU),
        speed: rand(0.35, 1.25),
        sprite: starSprites[kind]
      });
    }
    if (REDUCED) {
      stars.forEach(function (s) { s.base *= 0.6; });
    }

    var backCount = REDUCED ? 24 : Math.round(clamp(W / 22, 28, 62));
    snowBack = [];
    for (var b = 0; b < backCount; b++) snowBack.push(makeFlake(false));
    var frontCount = REDUCED ? 6 : Math.round(clamp(W / 72, 8, 18));
    snowFront = [];
    for (var f = 0; f < frontCount; f++) snowFront.push(makeFlake(true));
  }

  function resizeCanvas() {
    W = window.innerWidth;
    H = window.innerHeight;
    // ограничиваем разрешение канваса: на 4K-экранах частицы рисуются в 0.8x,
    // на обычных — в родном DPR до 1.25, чтобы не жечь GPU впустую
    DPR = Math.min(window.devicePixelRatio || 1, 1.25, Math.sqrt(2100000 / Math.max(1, W * H)));
    DPR = Math.max(DPR, 0.75);
    if (canvas && ctx) {
      canvas.width = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    if (heroEl) heroH = heroEl.offsetHeight || H;
    buildScene();
    updateHeroBounds();
  }

  function updateHeroBounds() {
    heroBottom = heroH - window.scrollY;
  }

  /* ---------- Звёзды ---------- */
  function drawStars(t) {
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var tw = 0.62 + 0.38 * Math.sin(t * 0.001 * s.speed + s.phase);
      ctx.globalAlpha = s.base * tw;
      ctx.drawImage(s.sprite, s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
    }
  }

  /* ---------- Снег ---------- */
  function updateSnow(list, dt, t, gated, k) {
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      f.y += f.speed * dt;
      f.x += Math.sin(t * 0.001 * f.freq + f.phase) * f.sway * dt;
      if (f.y > H + 14) { f.y = -14; f.x = rand(0, W); }
      if (f.x > W + 26) f.x = -26;
      else if (f.x < -26) f.x = W + 26;

      var alpha = f.alpha;
      if (gated) {
        var fade = clamp((heroBottom - f.y) / 130, 0, 1);
        if (fade <= 0.02) continue;
        alpha *= fade;
      }
      ctx.globalAlpha = alpha;
      var size = f.r * 4;
      ctx.drawImage(snowSprite, f.x - size / 2, f.y - size / 2, size, size);
    }
  }

  /* ---------- Салют: пул частиц и ракет ---------- */
  var rockets = [];
  var rocketPool = [];
  for (var ri = 0; ri < MAX_ROCKETS; ri++) {
    rocketPool.push({ x: 0, y: 0, vx: 0, vy: 0, ty: 0, color: "#ffd166", sprite: dotSprites["#ffd166"], trailAcc: 0 });
  }
  var particles = [];
  var particlePool = [];
  for (var pi = 0; pi < MAX_PARTICLES; pi++) {
    particlePool.push({
      x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2,
      sprite: dotSprites["#ffd166"], gravity: 0.045, drag: 0.982,
      flicker: false, flash: false, trail: false
    });
  }

  function spawnParticle(x, y, vx, vy, life, size, sprite, gravity, drag, flicker, flash, trail) {
    var p = particlePool.pop();
    if (!p) return;
    p.x = x; p.y = y; p.vx = vx; p.vy = vy;
    p.life = life; p.maxLife = life; p.size = size;
    p.sprite = sprite; p.gravity = gravity; p.drag = drag;
    p.flicker = flicker; p.flash = flash; p.trail = trail;
    particles.push(p);
  }

  function launchRocket(tx, ty, color) {
    if (rockets.length >= MAX_ROCKETS) return;
    var r = rocketPool.pop();
    if (!r) return;
    var startX = tx != null ? clamp(tx + rand(-30, 30), W * 0.06, W * 0.94) : rand(W * 0.14, W * 0.86);
    var targetX = tx != null ? clamp(tx, W * 0.05, W * 0.95) : startX + rand(-40, 40);
    var targetY = ty != null ? clamp(ty, 60, H * 0.62) : rand(H * 0.1, H * 0.3);
    var dist = H + 10 - targetY;
    // время подъёма до верхней точки при ускорении 0.22
    var flight = clamp(Math.sqrt((2 * dist) / 0.22), 30, 88);
    r.x = startX;
    r.y = H + 10;
    r.tx = targetX;
    r.ty = targetY;
    r.vx = (targetX - startX) / flight;
    r.vy = -0.22 * flight;
    r.color = color || FW_COLORS[randInt(0, FW_COLORS.length - 1)];
    r.sprite = dotSprites[r.color];
    r.trailAcc = 0;
    rockets.push(r);
  }

  function explode(x, y, color, quiet) {
    if (!quiet) playBoom();
    var type = Math.random();
    var count = REDUCED ? 24 : randInt(46, 68);
    var gold = type < 0.24;
    var willow = type > 0.66 && type <= 0.84;
    var spriteDefault = gold
      ? (Math.random() < 0.55 ? dotSprites["#ffd166"] : dotSprites["#fff0bd"])
      : (Math.random() < 0.25 ? dotSprites["#fff3d0"] : dotSprites[color]);
    var spriteAlt = gold ? dotSprites["#fff0bd"] : dotSprites[color];

    // вспышка
    spawnParticle(x, y, 0, 0, 10, 54, flashSprite, 0, 1, false, true, false);

    var room = MAX_PARTICLES - particles.length;
    if (room <= 0) return;
    count = Math.min(count, room);
    for (var i = 0; i < count; i++) {
      var angle = (i / count) * TAU + rand(-0.07, 0.07);
      var speed = type > 0.84 ? rand(3.8, 5.4) : rand(0.7, 5.2) * (type < 0.3 ? 0.82 : 1);
      var life = willow ? rand(78, 118) : rand(44, 78);
      spawnParticle(
        x, y,
        Math.cos(angle) * speed * 0.9,
        Math.sin(angle) * speed * 0.9,
        life,
        rand(1.5, 2.6),
        Math.random() < 0.7 ? spriteDefault : spriteAlt,
        willow ? 0.07 : 0.04,
        willow ? 0.986 : 0.982,
        Math.random() < 0.3,
        false,
        false
      );
    }
  }

  function updateFireworks(k, dt) {
    for (var i = rockets.length - 1; i >= 0; i--) {
      var r = rockets[i];
      r.x += r.vx * k;
      r.y += r.vy * k;
      r.vy += 0.22 * k;
      r.trailAcc += dt * 60;
      if (r.trailAcc >= 0.9) {
        r.trailAcc = 0;
        spawnParticle(
          r.x + rand(-1.2, 1.2), r.y + rand(0, 4),
          rand(-0.25, 0.25), rand(0.3, 1.1),
          rand(14, 26), rand(1.2, 1.9),
          dotSprites["#ffd98a"], 0.015, 0.96, false, false, true
        );
      }
      if (r.y <= r.ty || r.vy >= -1.2) {
        explode(r.x, r.y, r.color, false);
        rockets.splice(i, 1);
        rocketPool.push(r);
      }
    }

    for (var j = particles.length - 1; j >= 0; j--) {
      var p = particles[j];
      p.life -= k;
      if (p.life <= 0) {
        particles[j] = particles[particles.length - 1];
        particles.pop();
        particlePool.push(p);
        continue;
      }
      if (!p.flash) {
        var d = Math.pow(p.drag, k);
        p.vx *= d;
        p.vy *= d;
        p.vy += p.gravity * k;
        p.x += p.vx * k;
        p.y += p.vy * k;
      }
    }
  }

  function drawRockets() {
    for (var i = 0; i < rockets.length; i++) {
      var r = rockets[i];
      ctx.globalAlpha = 0.95;
      ctx.drawImage(r.sprite, r.x - 7, r.y - 7, 14, 14);
      ctx.globalAlpha = 1;
      ctx.drawImage(dotSprites["#fff0bd"], r.x - 2.5, r.y - 2.5, 5, 5);
    }
  }

  function drawParticles() {
    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      var a = p.life / p.maxLife;
      if (p.flash) {
        var fs = p.size * (0.7 + 0.3 * (1 - a));
        ctx.globalAlpha = a * 0.85;
        ctx.drawImage(p.sprite, p.x - fs, p.y - fs, fs * 2, fs * 2);
        continue;
      }
      if (a > 1) a = 1;
      if (p.flicker) {
        // мерцание по детерминированной функции — без Math.random на каждый кадр
        a *= 0.72 + 0.28 * Math.sin(p.life * 1.9 + p.x);
      }
      var s = p.size * (2.6 + (1 - a) * 1.2);
      if (p.trail) s = p.size * 3.2;
      ctx.globalAlpha = a;
      ctx.drawImage(p.sprite, p.x - s, p.y - s, s * 2, s * 2);
    }
  }

  /* ---------- Главный цикл ---------- */
  var rafId = 0;
  var running = false;
  var lastTime = 0;
  var ambientTimer = 0;

  function scheduleAmbient() {
    if (REDUCED) return;
    ambientTimer = rand(2200, 3600);
  }

  function frame(now) {
    if (!running) return;
    rafId = requestAnimationFrame(frame);
    if (!ctx) return;

    var dtMs = now - lastTime;
    if (dtMs < 0) dtMs = 16.667;
    lastTime = now;
    // ограничиваем шаг, чтобы после паузы ничего не «взрывалось»
    dtMs = Math.min(dtMs, 50);

    var k = dtMs / 16.667;
    var dt = dtMs / 1000;

    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);

    if (!REDUCED) drawStars(now);

    // автосалют только в герое
    if (!REDUCED && heroVisible && heroBottom > H * 0.35) {
      ambientTimer -= dtMs;
      if (ambientTimer <= 0) {
        launchRocket();
        if (Math.random() < 0.3) {
          setTimeout(function () {
            if (heroVisible && !document.hidden) launchRocket();
          }, rand(280, 620));
        }
        scheduleAmbient();
      }
    }

    updateFireworks(k, dt);

    if (particles.length || rockets.length) {
      ctx.globalCompositeOperation = "lighter";
      drawRockets();
      drawParticles();
      ctx.globalCompositeOperation = "source-over";
    }

    updateSnow(snowBack, dt, now, false, k);
    updateSnow(snowFront, dt, now, true, k);
    ctx.globalAlpha = 1;
  }

  function startLoop() {
    if (running || !ctx) return;
    running = true;
    lastTime = performance.now();
    rafId = requestAnimationFrame(frame);
  }
  function stopLoop() {
    running = false;
    if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
  }

  /* ---------- Видимость героя и вкладки ---------- */
  if ("IntersectionObserver" in window && heroEl) {
    var heroIO = new IntersectionObserver(function (entries) {
      heroVisible = entries[0].isIntersecting;
    }, { threshold: 0.05 });
    heroIO.observe(heroEl);
  }

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      stopLoop();
      if (audioCtx) audioCtx.suspend().catch(function () {});
    } else {
      startLoop();
      if (soundOn && audioCtx) audioCtx.resume().catch(function () {});
    }
  });

  /* ---------- Клик по небу — запуск ракеты ---------- */
  window.addEventListener("click", function (e) {
    if (!e.target || !e.target.closest) return;
    if (e.target.closest("a,button,input,textarea,select,label,.paper,.topbar,.toast,.marquee")) return;
    if (typeof e.clientX !== "number" || (e.clientX === 0 && e.clientY === 0)) return;
    if (REDUCED) return;
    launchRocket(e.clientX, e.clientY);
  });

  /* ============================================================
     МУЗЫКА (музыкальная шкатулка) + ЗВУК САЛЮТА
     ============================================================ */
  var soundBtn = $("#musicBtn");
  var audioCtx = null;
  var masterGain = null;
  var musicBus = null;
  var sfxBus = null;
  var soundOn = false;
  var schedulerId = null;
  var nextNoteTime = 0;
  var step = 0;
  var lastBoom = 0;
  var noiseBuf = null;

  var EIGHTH = 60 / 76 / 2;
  var CHORDS = [
    { bass: 48, pad: [60, 64, 67], arp: [72, 79, 76, 84, 79, 84, 79, 76] },
    { bass: 45, pad: [57, 60, 64], arp: [69, 76, 72, 81, 76, 81, 76, 72] },
    { bass: 41, pad: [53, 57, 60], arp: [65, 72, 69, 77, 72, 77, 72, 69] },
    { bass: 43, pad: [55, 59, 62], arp: [67, 74, 71, 79, 74, 79, 74, 71] }
  ];
  function midiToFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  function initAudio() {
    if (audioCtx) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.9;
    masterGain.connect(audioCtx.destination);
    musicBus = audioCtx.createGain();
    musicBus.gain.value = 0.55;
    musicBus.connect(masterGain);
    sfxBus = audioCtx.createGain();
    sfxBus.gain.value = 0.9;
    sfxBus.connect(masterGain);

    // один буфер шума на всё — без аллокаций на каждый взрыв
    var len = Math.floor(audioCtx.sampleRate * 0.7);
    noiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    var data = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }

  function bell(freq, time, dur, vol) {
    var o1 = audioCtx.createOscillator();
    o1.type = "sine";
    o1.frequency.value = freq;
    var o2 = audioCtx.createOscillator();
    o2.type = "sine";
    o2.frequency.value = freq * 2.01;
    var g = audioCtx.createGain();
    var g2 = audioCtx.createGain();
    g2.gain.value = 0.26;
    o1.connect(g);
    o2.connect(g2);
    g2.connect(g);
    g.connect(musicBus);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(vol, time + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    o1.start(time);
    o2.start(time);
    o1.stop(time + dur + 0.05);
    o2.stop(time + dur + 0.05);
  }

  function padChord(notes, time, dur) {
    notes.forEach(function (m) {
      var o = audioCtx.createOscillator();
      o.type = "triangle";
      o.frequency.value = midiToFreq(m);
      var f = audioCtx.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = 1100;
      var g = audioCtx.createGain();
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(0.026, time + 1.1);
      g.gain.setValueAtTime(0.026, time + dur - 1.2);
      g.gain.linearRampToValueAtTime(0.0001, time + dur);
      o.connect(f);
      f.connect(g);
      g.connect(musicBus);
      o.start(time);
      o.stop(time + dur + 0.1);
    });
  }

  function bassNote(m, time, dur) {
    var o = audioCtx.createOscillator();
    o.type = "sine";
    o.frequency.value = midiToFreq(m);
    var g = audioCtx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(0.12, time + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    o.connect(g);
    g.connect(musicBus);
    o.start(time);
    o.stop(time + dur + 0.05);
  }

  var VELOCITY = [0.2, 0.11, 0.14, 0.11, 0.17, 0.11, 0.13, 0.12];
  function scheduleStep(s, time) {
    var chord = CHORDS[Math.floor(s / 8) % CHORDS.length];
    var i = s % 8;
    if (i === 0) {
      padChord(chord.pad, time, EIGHTH * 8);
      bassNote(chord.bass, time, EIGHTH * 7);
    }
    bell(midiToFreq(chord.arp[i]), time, 1.9, VELOCITY[i]);
  }

  function scheduler() {
    if (!audioCtx) return;
    while (nextNoteTime < audioCtx.currentTime + 0.18) {
      scheduleStep(step, nextNoteTime);
      nextNoteTime += EIGHTH;
      step = (step + 1) % 32;
    }
  }

  function startSound() {
    initAudio();
    if (!audioCtx) {
      toast("В этом браузере звук, к сожалению, не поддерживается");
      return;
    }
    audioCtx.resume().then(function () {
      soundOn = true;
      if (soundBtn) {
        soundBtn.classList.add("is-on");
        soundBtn.setAttribute("aria-pressed", "true");
      }
      var t = audioCtx.currentTime;
      try {
        musicBus.gain.cancelScheduledValues(t);
        musicBus.gain.setTargetAtTime(0.55, t, 0.05);
      } catch (e) {}
      nextNoteTime = t + 0.08;
      step = 0;
      if (schedulerId) clearInterval(schedulerId);
      schedulerId = setInterval(scheduler, 40);
    }).catch(function () {
      toast("Не удалось включить звук — попробуй ещё раз");
    });
  }

  function stopSound() {
    soundOn = false;
    if (soundBtn) {
      soundBtn.classList.remove("is-on");
      soundBtn.setAttribute("aria-pressed", "false");
    }
    if (schedulerId) { clearInterval(schedulerId); schedulerId = null; }
    if (audioCtx && musicBus) {
      try {
        var t = audioCtx.currentTime;
        musicBus.gain.cancelScheduledValues(t);
        musicBus.gain.setTargetAtTime(0.0001, t, 0.08);
        setTimeout(function () {
          if (!soundOn && musicBus) musicBus.gain.value = 0.55;
        }, 600);
      } catch (e) {}
    }
  }

  if (soundBtn) {
    soundBtn.addEventListener("click", function () {
      if (soundOn) stopSound(); else startSound();
    });
  }

  function playBoom() {
    if (!soundOn || !audioCtx || !sfxBus || !noiseBuf) return;
    var nowT = audioCtx.currentTime;
    if (nowT - lastBoom < 0.08) return;
    lastBoom = nowT;
    try {
      var dur = 0.5;
      var src = audioCtx.createBufferSource();
      src.buffer = noiseBuf;
      var filt = audioCtx.createBiquadFilter();
      filt.type = "lowpass";
      filt.frequency.setValueAtTime(1000, nowT);
      filt.frequency.exponentialRampToValueAtTime(110, nowT + dur);
      var g = audioCtx.createGain();
      g.gain.setValueAtTime(0.38, nowT);
      g.gain.exponentialRampToValueAtTime(0.001, nowT + dur);
      src.connect(filt); filt.connect(g); g.connect(sfxBus);
      src.start(nowT, rand(0, 0.12), dur);

      for (var c = 0; c < 4; c++) {
        var ct = nowT + rand(0.08, 0.42);
        var cs = audioCtx.createBufferSource();
        cs.buffer = noiseBuf;
        var hp = audioCtx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = rand(2600, 5200);
        var cg = audioCtx.createGain();
        cg.gain.setValueAtTime(rand(0.025, 0.06), ct);
        cg.gain.exponentialRampToValueAtTime(0.001, ct + 0.06);
        cs.connect(hp); hp.connect(cg); cg.connect(sfxBus);
        cs.start(ct, rand(0.15, 0.5), 0.08);
      }
    } catch (e) {}
  }

  /* ---------- Ресайз ---------- */
  var resizeTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resizeCanvas, 140);
  });
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ---------- Старт ---------- */
  resizeCanvas();
  onScroll();
  tickCountdown();
  if (!celebrating) cdTimer = setInterval(tickCountdown, 1000);

  startLoop();
  scheduleAmbient();

  if (!REDUCED) {
    setTimeout(function () { launchRocket(W * 0.3, H * 0.2); }, 650);
    setTimeout(function () { launchRocket(W * 0.68, H * 0.15); }, 1450);
    setTimeout(function () { launchRocket(W * 0.5, H * 0.23); }, 2250);
  }
})();
