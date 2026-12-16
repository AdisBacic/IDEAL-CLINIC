/**
 * Ideal Clinic — facelift runtime (2026)
 *
 * Scroll reveals, count-up figures, the header scroll state, the reviews
 * carousel, the map switcher and the contact form. Motion values mirror the
 * Ideal Hair build: 0.8s on cubic-bezier(.25,.46,.45,.94), observers firing
 * once at a -80px margin. Anything that answers a click uses the shorter
 * --ic-t-* tokens in facelift.css instead (motion that answers, ui-polish).
 *
 * Runs after components.js has injected the shared header/footer/reviews.
 */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── Scroll reveal ─────────────────────────────────────────────────── */
  function initReveal() {
    var els = document.querySelectorAll('[data-reveal]');
    if (!els.length) return;

    if (reduceMotion || !('IntersectionObserver' in window)) {
      Array.prototype.forEach.call(els, function (el) { el.classList.add('is-visible'); });
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('is-visible');
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: '-80px' });

    Array.prototype.forEach.call(els, function (el) { io.observe(el); });

    // The keyboard can reach a block before the scroll does. Focus must never
    // land on something still invisible, so it is shown at once, unanimated.
    document.addEventListener('focusin', function (e) {
      var block = e.target.closest && e.target.closest('[data-reveal]:not(.is-visible)');
      if (!block) return;
      block.style.animation = 'none';
      block.style.transition = 'none';
      block.classList.add('is-visible');
      io.unobserve(block);
    });
  }

  /** Stagger a group of siblings so they cascade rather than land together. */
  function applyStagger() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-reveal-group]'), function (group) {
      var step = parseFloat(group.getAttribute('data-reveal-group')) || 0.08;
      Array.prototype.forEach.call(group.querySelectorAll('[data-reveal]'), function (el, i) {
        el.style.setProperty('--reveal-delay', (i * step).toFixed(2) + 's');
      });
    });
  }

  /* ── Count-up figures ──────────────────────────────────────────────── */
  function initCounters() {
    var els = document.querySelectorAll('[data-count]');
    if (!els.length) return;

    function format(value, decimals) {
      return value.toLocaleString('sv-SE', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
      });
    }

    function run(el) {
      var target   = parseFloat(el.getAttribute('data-count'));
      var decimals = parseInt(el.getAttribute('data-decimals') || '0', 10);
      var duration = parseFloat(el.getAttribute('data-duration') || '1.8') * 1000;

      if (reduceMotion) { el.textContent = format(target, decimals); return; }

      var start = performance.now();
      (function step(now) {
        var p = Math.min((now - start) / duration, 1);
        var eased = 1 - Math.pow(1 - p, 3);           // easeOutCubic
        el.textContent = format(eased * target, decimals);
        if (p < 1) requestAnimationFrame(step);
        else el.textContent = format(target, decimals);
      })(start);
    }

    if (!('IntersectionObserver' in window)) {
      Array.prototype.forEach.call(els, run);
      return;
    }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { run(e.target); io.unobserve(e.target); }
      });
    }, { rootMargin: '-40px' });

    Array.prototype.forEach.call(els, function (el) { io.observe(el); });
  }

  /* ── Header scroll state + active link ─────────────────────────────── */
  function initHeader() {
    var header = document.querySelector('header');
    if (!header) return;

    var last = null;
    function onScroll() {
      var scrolled = window.scrollY > 40;
      if (scrolled === last) return;
      last = scrolled;
      header.classList.toggle('ic-scrolled', scrolled);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    // mark the link for the page we are on
    var here = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
    Array.prototype.forEach.call(header.querySelectorAll('.nav-links > li > a'), function (a) {
      var href = (a.getAttribute('href') || '').split('#')[0].split('/').pop().toLowerCase();
      if (href && href === here) a.classList.add('ic-active');
    });
  }

  /* ── Reviews carousel ──────────────────────────────────────────────── */
  function initCarousel(root) {
    var viewport = root.querySelector('[data-carousel-viewport]');
    var track    = root.querySelector('[data-carousel-track]');
    var slides   = track ? Array.prototype.slice.call(track.children) : [];
    var prevBtn  = root.querySelector('[data-carousel-prev]');
    var nextBtn  = root.querySelector('[data-carousel-next]');
    var dotsWrap = root.querySelector('[data-carousel-dots]');
    if (!viewport || !track || slides.length === 0) return;

    var index = 0;
    var timer = null;
    var AUTOPLAY_MS = 5200;

    function perView() {
      var w = window.innerWidth;
      if (w <= 639) return 1;
      if (w <= 991) return 2;
      return 3;
    }
    function pageCount() { return Math.max(1, slides.length - perView() + 1); }

    function buildDots() {
      if (!dotsWrap) return;
      dotsWrap.innerHTML = '';
      for (var i = 0; i < pageCount(); i++) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'ic-dot';
        b.setAttribute('aria-label', 'Visa omdöme ' + (i + 1));
        b.addEventListener('click', (function (n) {
          return function () { go(n, true); restart(); };
        })(i));
        dotsWrap.appendChild(b);
      }
    }

    function step() {
      var slideW = slides[0].getBoundingClientRect().width;
      var gap    = parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap || '0') || 0;
      return slideW + gap;
    }

    function paint() {
      track.style.transform = 'translateX(' + (-index * step()) + 'px)';

      if (dotsWrap) {
        Array.prototype.forEach.call(dotsWrap.children, function (d, i) {
          d.classList.toggle('is-active', i === index);
        });
      }
      if (prevBtn) prevBtn.disabled = index === 0;
      if (nextBtn) nextBtn.disabled = index >= pageCount() - 1;

      slides.forEach(function (s, i) {
        var visible = i >= index && i < index + perView();
        s.setAttribute('aria-hidden', visible ? 'false' : 'true');
      });
    }

    // A move someone asked for (arrow, dot, key, swipe) is answered on the
    // short timing; autoplay keeps its slow glide, nobody is waiting on it.
    function go(n, asked) {
      var max = pageCount() - 1;
      index = Math.min(Math.max(n, 0), max);
      track.classList.toggle('is-answering', !!asked);
      paint();
    }
    function next(asked) { go(index >= pageCount() - 1 ? 0 : index + 1, asked); }
    function prev(asked) { go(index <= 0 ? pageCount() - 1 : index - 1, asked); }

    function start() {
      if (reduceMotion || pageCount() <= 1) return;
      stop();
      timer = setInterval(function () { next(false); }, AUTOPLAY_MS);
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    function restart() { stop(); start(); }

    if (nextBtn) nextBtn.addEventListener('click', function () { next(true); restart(); });
    if (prevBtn) prevBtn.addEventListener('click', function () { prev(true); restart(); });

    root.addEventListener('mouseenter', stop);
    root.addEventListener('mouseleave', start);
    root.addEventListener('focusin', stop);
    root.addEventListener('focusout', start);

    root.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { next(true); restart(); }
      if (e.key === 'ArrowLeft')  { prev(true); restart(); }
    });

    /* Touch: the track follows the finger. Pulled past the first or last
       review it gives less the further it goes and springs back on release,
       so the end is felt as an edge instead of a jump back to the start. */
    var drag = null;
    var GIVE = 64;          // the most it will ever give past an end, in px
    var springTimer = null;

    function atEdge(dx) {
      return (index === 0 && dx > 0) || (index >= pageCount() - 1 && dx < 0);
    }

    viewport.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) { drag = null; return; }
      drag = { x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, on: false, base: -index * step() };
      stop();
    }, { passive: true });

    viewport.addEventListener('touchmove', function (e) {
      if (!drag) return;
      var dx = e.touches[0].clientX - drag.x;
      var dy = e.touches[0].clientY - drag.y;
      if (!drag.on) {
        // only a sideways move is a drag; up and down is the page scrolling
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { drag = null; start(); return; }
        if (Math.abs(dx) < 8) return;
        drag.on = true;
        clearTimeout(springTimer);
        track.classList.remove('is-springing');
        track.classList.add('is-dragging');
      }
      drag.dx = dx;
      var x = atEdge(dx)
        ? (dx > 0 ? 1 : -1) * GIVE * (1 - 1 / ((Math.abs(dx) * 0.55) / GIVE + 1))
        : dx;
      track.style.transform = 'translateX(' + (drag.base + x).toFixed(1) + 'px)';
    }, { passive: true });

    function dragEnd() {
      var d = drag;
      drag = null;
      if (!d) return;
      track.classList.remove('is-dragging');
      if (d.on) {
        if (Math.abs(d.dx) > 45 && !atEdge(d.dx)) {
          go(index + (d.dx < 0 ? 1 : -1), true);
        } else {
          track.classList.add('is-springing');
          paint();
          springTimer = setTimeout(function () { track.classList.remove('is-springing'); }, 450);
        }
      }
      start();
    }
    viewport.addEventListener('touchend', dragEnd, { passive: true });
    viewport.addEventListener('touchcancel', dragEnd, { passive: true });

    var lastPerView = perView();
    window.addEventListener('resize', function () {
      if (perView() !== lastPerView) {
        lastPerView = perView();
        buildDots();
        go(Math.min(index, pageCount() - 1));
      } else {
        paint();
      }
    });

    buildDots();
    paint();
    start();
  }

  function initCarousels() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-carousel]'), initCarousel);
  }

  /* ── Mobile menu: scroll lock + a close button that stays put ──────── */
  /* The drawer is a fixed full-screen panel, but the page underneath kept
     scrolling behind it. On the landing page that re-triggered the header's
     scrolled state mid-menu, which repainted the X dark navy on a dark navy
     panel — it looked like the close button had vanished. Lock the page while
     the drawer is open and pin the header's appearance for the duration. */
  function initMobileMenu() {
    var nav = document.querySelector('.nav-links');
    if (!nav) return;

    var locked = false;

    function lock() {
      if (locked) return;
      locked = true;
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
      document.body.classList.add('ic-menu-open');
    }
    function unlock() {
      if (!locked) return;
      locked = false;
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
      document.body.classList.remove('ic-menu-open');
    }
    function sync() {
      if (nav.classList.contains('show-navlinks')) lock();
      else unlock();
    }

    // app.js owns the toggle, so watch the class rather than fighting it for
    // the click handler — this also catches the click-outside close path.
    new MutationObserver(sync).observe(nav, { attributes: true, attributeFilter: ['class'] });
    sync();

    // Close from anywhere, restoring the button to its hamburger state so it
    // never shows an X over a closed drawer.
    function close() {
      if (!nav.classList.contains('show-navlinks')) return;
      nav.classList.remove('show-navlinks');
      var burger = document.querySelector('.hamburger-off, .hamburger-on');
      if (burger) {
        burger.classList.remove('hamburger-off');
        burger.classList.add('hamburger-on');
      }
      unlock();
    }

    // Tapping a link left the drawer open on same-page anchors.
    nav.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('a')) close();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') close();
    });

    // Resizing up to desktop hides the drawer via CSS; make sure we let go too.
    window.addEventListener('resize', function () {
      if (window.innerWidth >= 1000) close();
    });
  }

  /* ── Clinic map switcher ───────────────────────────────────────────── */
  function initMapSwitch() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-map-switch]'), function (root) {
      var frame = root.querySelector('[data-map-frame]');
      var tabs = Array.prototype.slice.call(root.querySelectorAll('.ic-map-tab'));
      var urls;
      try { urls = JSON.parse(root.dataset.mapUrls || '[]'); } catch (err) { urls = []; }
      if (!frame || !urls.length) return;

      var loadTimer = null;
      function loaded() {
        clearTimeout(loadTimer);
        root.classList.remove('is-loading');
      }
      frame.addEventListener('load', loaded);

      tabs.forEach(function (tab) {
        tab.addEventListener('click', function () {
          var i = parseInt(tab.getAttribute('data-map-index'), 10);
          if (!urls[i] || tab.classList.contains('is-active')) return;
          // The tab has already answered; the map says it is on its way until
          // the frame loads, or gives up waiting after a few seconds.
          root.classList.add('is-loading');
          clearTimeout(loadTimer);
          loadTimer = setTimeout(loaded, 6000);
          frame.src = urls[i].url;
          frame.title = 'Karta till Ideal Clinic ' + urls[i].city;
          tabs.forEach(function (t) {
            var on = t === tab;
            t.classList.toggle('is-active', on);
            t.setAttribute('aria-pressed', String(on));
          });
        });
      });
    });
  }

  /* ── Contact form: the button answers, the network takes its time ────── */
  /* form[data-send-form] posts to Formspree in place. The button owns the
     whole lifecycle on its face, idle → sending → sent | failed, and never
     says "sent" for something that did not arrive. Without fetch the form is
     left alone and posts the old way. */
  var SEND_ICONS = {
    idle: '',
    sending: '<span class="ic-send-spin" aria-hidden="true"></span>',
    sent: '<svg class="ic-send-tick" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    failed: '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>'
  };

  function initSendForm(form) {
    var btn  = form.querySelector('button[type="submit"]');
    var note = form.querySelector('[data-send-note]');
    if (!btn || !window.fetch || !window.FormData) return;

    var LABELS = {
      idle: btn.textContent.trim(),
      sending: 'Skickar…',
      sent: 'Skickat',
      failed: 'Gick inte iväg'
    };
    var faces = {};
    btn.textContent = '';
    btn.classList.add('ic-send');
    Object.keys(LABELS).forEach(function (state) {
      var face = document.createElement('span');
      face.className = 'ic-send-face';
      face.setAttribute('data-face', state);
      var label = document.createElement('span');
      label.textContent = LABELS[state];
      face.appendChild(label);
      face.insertAdjacentHTML('beforeend', SEND_ICONS[state]);
      btn.appendChild(face);
      faces[state] = face;
    });

    function setState(state) {
      btn.setAttribute('data-state', state);
      btn.setAttribute('aria-busy', String(state === 'sending'));
      Object.keys(faces).forEach(function (k) { faces[k].setAttribute('aria-hidden', String(k !== state)); });
      form.classList.toggle('is-sending', state === 'sending');
    }
    setState('idle');

    function say(text, tone, link) {
      if (!note) return;
      note.className = 'ic-form-note' + (tone ? ' is-' + tone : '');
      note.textContent = text || '';
      if (link) note.appendChild(link);
    }

    // The stage: while someone writes, the rest of the page steps back.
    // First arrival also opens the connection, so the send waits less.
    var warmed = false;
    form.addEventListener('focusin', function () {
      document.body.classList.add('ic-staged');
      if (warmed) return;
      warmed = true;
      try {
        var l = document.createElement('link');
        l.rel = 'preconnect';
        l.href = new URL(form.action).origin;
        l.crossOrigin = 'anonymous'; // fetch without cookies uses the anonymous pool
        document.head.appendChild(l);
      } catch (err) { /* nothing to warm */ }
    });
    form.addEventListener('focusout', function () {
      // a tick later: between two fields the focus is briefly nowhere
      setTimeout(function () {
        if (!form.contains(document.activeElement)) document.body.classList.remove('ic-staged');
      }, 0);
    });

    // Nothing typed is lost on failure: the message goes into an e-mail.
    function mailtoFallback(data) {
      var to = 'info@idealclinic.se';
      var body = (data.get('message') || '') + '\n\n' +
                 (data.get('name') || '') + '\n' +
                 (data.get('phone') || '') + '\n' +
                 (data.get('_replyto') || '');
      var a = document.createElement('a');
      a.href = 'mailto:' + to +
               '?subject=' + encodeURIComponent('Meddelande från idealclinic.se') +
               '&body=' + encodeURIComponent(body);
      a.textContent = 'Skicka det som e-post i stället';
      return a;
    }

    var busy = false;
    var restTimer = null;

    // Back from Formspree's own page (the fallback path) the browser may
    // restore this page as it was left, mid-"Skickar…": make it a button again.
    window.addEventListener('pageshow', function (e) {
      if (!e.persisted) return;
      busy = false;
      setState('idle');
    });

    form.addEventListener('submit', function (e) {
      // the browser has already checked required fields and the e-mail format
      e.preventDefault();
      if (busy) return;
      busy = true;
      clearTimeout(restTimer);
      say('');
      // the button answers the press at once; the network takes what it takes
      setState('sending');

      var data = new FormData(form);
      var began = Date.now();
      var settled = false;
      var ctrl = window.AbortController ? new AbortController() : null;
      // an answer that never comes ends in "not sent", not an endless spinner
      var giveUp = setTimeout(function () {
        if (ctrl) ctrl.abort();
        settle('failed');
      }, 12000);

      function settle(outcome) {
        if (settled) return;
        settled = true;
        clearTimeout(giveUp);
        // A reply that comes back in a blink still shows "Skickar…" long
        // enough to be read, so the faces do not strobe.
        setTimeout(function () { finish(outcome, data); }, Math.max(0, 450 - (Date.now() - began)));
      }

      // FormData is multipart and Accept is safelisted: a "simple" request,
      // so there is no preflight round trip before the real one.
      fetch(form.action, {
        method: 'POST',
        body: data,
        headers: { Accept: 'application/json' },
        signal: ctrl ? ctrl.signal : undefined
      }).then(function (res) {
        return res.json().catch(function () { return null; }).then(function (body) {
          if (res.ok && !(body && body.errors)) return 'sent';
          // their side is down: say so, and offer the e-mail way out
          if (res.status >= 500) return 'failed';
          // Formspree answered but would not take it in place (a spam check,
          // a form setting). Post it the old way rather than lose it.
          return 'fallback';
        });
      }, function () { return 'failed'; }).then(settle);
    });

    function finish(outcome, data) {
      if (outcome === 'fallback') {
        // still honestly "Skickar…": the page moves on to Formspree's own step
        HTMLFormElement.prototype.submit.call(form);
        return;
      }
      busy = false;
      setState(outcome);
      if (outcome === 'sent') {
        say('Tack! Vi svarar inom 48 timmar.', 'ok');
        form.reset();
      } else {
        say('Meddelandet kom inte fram. ', 'bad', mailtoFallback(data));
      }
      // the verdict stands for a while, then the button is a button again
      restTimer = setTimeout(function () { setState('idle'); }, outcome === 'sent' ? 6000 : 4000);
    }
  }

  function initSendForms() {
    Array.prototype.forEach.call(document.querySelectorAll('form[data-send-form]'), initSendForm);
  }

  /* ── Boot ──────────────────────────────────────────────────────────── */
  function boot() {
    applyStagger();
    initReveal();
    initCounters();
    initHeader();
    initMobileMenu();
    initMapSwitch();
    initCarousels();
    initSendForms();
  }

  // components.js injects markup on DOMContentLoaded; queue after it.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 0); });
  } else {
    setTimeout(boot, 0);
  }
})();
