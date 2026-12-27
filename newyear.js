/* Contagem para o ano novo, tela de "Feliz ano novo!" com fogos de artifício.
   Teste: /?ny=now mostra a virada na hora; /?ny=15 faz a contagem terminar em 15 segundos. */
(function () {
  'use strict';

  var box = document.getElementById('nyBox');
  var overlay = document.getElementById('nyOverlay');
  if (!box || !overlay) return;

  var $ = function (id) { return document.getElementById(id); };
  var canvas = $('nyCanvas');
  var ctx = canvas.getContext('2d');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var param = '';
  try { param = new URLSearchParams(location.search).get('ny') || ''; } catch (e) {}

  var testMs = null;
  if (/^\d+$/.test(param)) testMs = Date.now() + Number(param) * 1000;

  var celebrated = false;
  var shownYear = null;
  var lastFocus = null;

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function nextTarget(now) {
    return new Date(now.getFullYear() + 1, 0, 1, 0, 0, 0, 0);
  }

  function setText(id, text) {
    var el = $(id);
    if (el && el.textContent !== text) el.textContent = text;
  }

  /* ---------- fogos ---------- */
  var parts = [];
  var rockets = [];
  var raf = 0;
  var nextLaunch = 0;
  var W = 0, H = 0, dpr = 1;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function rand(a, b) { return a + Math.random() * (b - a); }

  function launch() {
    rockets.push({
      x: rand(W * 0.12, W * 0.88),
      y: H + 10,
      vx: rand(-0.6, 0.6),
      vy: -rand(H * 0.0105, H * 0.0135),
      hue: Math.floor(rand(0, 360)),
      life: 0
    });
  }

  function explode(x, y, hue) {
    var kind = Math.random();
    var count = reduce ? 50 : (kind < 0.25 ? 150 : 110);
    var i, a, s;
    for (i = 0; i < count && parts.length < 1800; i++) {
      a = (i / count) * Math.PI * 2 + rand(-0.03, 0.03);
      s = kind < 0.45 ? rand(5.5, 6.2) : rand(1.2, 7);
      if (kind > 0.8) s *= rand(0.35, 1);
      parts.push({
        x: x, y: y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        hue: hue + rand(-18, 18),
        life: 0,
        ttl: kind < 0.25 ? rand(90, 150) : rand(55, 95),
        grav: kind < 0.25 ? 0.07 : 0.045,
        size: rand(1.3, 2.4)
      });
    }
    if (kind > 0.7 && !reduce) {
      for (i = 0; i < 30; i++) {
        a = rand(0, Math.PI * 2);
        parts.push({ x: x, y: y, vx: Math.cos(a) * rand(.5, 3), vy: Math.sin(a) * rand(.5, 3), hue: 50, life: 0, ttl: rand(40, 70), grav: 0.03, size: 1.4, sparkle: true });
      }
    }
  }

  function frame(ts) {
    raf = requestAnimationFrame(frame);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';

    if (ts >= nextLaunch) {
      launch();
      nextLaunch = ts + (reduce ? rand(1200, 2000) : rand(260, 650));
    }

    var i, p;
    for (i = rockets.length - 1; i >= 0; i--) {
      p = rockets[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.1;
      p.life++;
      ctx.fillStyle = 'hsl(' + p.hue + ',100%,80%)';
      ctx.fillRect(p.x - 1, p.y - 1, 2.4, 6);
      if (p.vy >= -1.2) {
        explode(p.x, p.y, p.hue);
        rockets.splice(i, 1);
      }
    }
    for (i = parts.length - 1; i >= 0; i--) {
      p = parts[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.985;
      p.vy = p.vy * 0.985 + p.grav;
      p.life++;
      if (p.life > p.ttl) { parts.splice(i, 1); continue; }
      var k = 1 - p.life / p.ttl;
      var light = p.sparkle ? (Math.random() < 0.5 ? 95 : 60) : 62 + 25 * k;
      ctx.fillStyle = 'hsla(' + p.hue + ',100%,' + light + '%,' + (k * 0.95).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + k * 0.7), 0, 6.2832);
      ctx.fill();
    }
  }

  function startFireworks() {
    resize();
    parts = [];
    rockets = [];
    nextLaunch = 0;
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < 3; i++) {
      explode(rand(W * 0.2, W * 0.8), rand(H * 0.15, H * 0.5), Math.floor(rand(0, 360)));
    }
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function stopFireworks() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  /* ---------- tela de Feliz ano novo ---------- */
  function openOverlay(year) {
    setText('nyBig', String(year));
    lastFocus = document.activeElement;
    overlay.hidden = false;
    document.body.classList.add('ny-open');
    startFireworks();
    var close = $('nyClose');
    if (close) close.focus();
  }

  function closeOverlay() {
    overlay.hidden = true;
    document.body.classList.remove('ny-open');
    stopFireworks();
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function celebrate(year) {
    celebrated = true;
    try { localStorage.setItem('yc_ny_seen', String(year)); } catch (e) {}
    showDone(year);
    openOverlay(year);
  }

  function showDone(year) {
    box.classList.add('is-done');
    setText('nyTitle', 'Ano novo');
    setText('nyYear', String(year));
    $('nyHello').hidden = false;
    setText('nyHello', 'Feliz ' + year + '!');
    setText('nyNote', 'que o ano seja ótimo');
    $('nyReplay').hidden = false;
  }

  function showCount() {
    box.classList.remove('is-done');
    $('nyHello').hidden = true;
    $('nyReplay').hidden = true;
  }

  function seenYear() {
    try { return localStorage.getItem('yc_ny_seen'); } catch (e) { return null; }
  }

  /* ---------- relógio ---------- */
  function tick() {
    var now = new Date();
    var target = testMs !== null ? new Date(testMs) : nextTarget(now);
    var year = testMs !== null ? now.getFullYear() + 1 : target.getFullYear();
    var diff = target.getTime() - now.getTime();

    if (testMs === null && now.getMonth() === 0 && now.getDate() === 1) {
      /* primeiro dia do ano: mostra o cartão de feliz ano novo */
      var y = now.getFullYear();
      showDone(y);
      var sinceMidnight = now.getTime() - new Date(y, 0, 1).getTime();
      if (!celebrated && sinceMidnight < 15 * 60 * 1000 && seenYear() !== String(y)) {
        celebrated = true;
        celebrate(y);
      }
      return;
    }

    if (diff <= 0) {
      if (!celebrated) celebrate(year);
      return;
    }

    if (shownYear !== year) {
      shownYear = year;
      setText('nyYear', String(year));
      setText('nyTitle', 'Contagem para ' + year);
      showCount();
    }
    var s = Math.floor(diff / 1000);
    setText('nyD', pad(Math.floor(s / 86400)));
    setText('nyH', pad(Math.floor(s % 86400 / 3600)));
    setText('nyM', pad(Math.floor(s % 3600 / 60)));
    setText('nyS', pad(s % 60));
    setText('nyNote', 'faltam para 1º de janeiro de ' + year);
  }

  $('nyClose').addEventListener('click', closeOverlay);
  $('nyReplay').addEventListener('click', function () {
    openOverlay(Number($('nyYear').textContent) || new Date().getFullYear());
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !overlay.hidden) closeOverlay();
  });
  window.addEventListener('resize', function () { if (!overlay.hidden) resize(); });

  if (param === 'now') {
    var y0 = new Date().getFullYear() + 1;
    showDone(y0);
    celebrated = true;
    openOverlay(y0);
    return;
  }

  tick();
  setInterval(tick, 250);
})();
