/* tour.html: the product tour, one slide on screen at a time.

   Written for people who are not at home with technology: big Back and
   Next buttons, a progress line (the "3 מתוך 18" count is read aloud, not shown), no slide that moves on by itself.
   The arrow keys and a swipe work too, as extras. The address follows the
   slide (#phone) with replaceState, so a link to one slide can be sent on
   its own and the browser's Back button still leaves the page.

   A slide off screen is display:none (tour.css), so films.js, script.js's
   bridge film and panel-rows.js see their film leave and stop it, and see
   the next one arrive and start it: nothing here talks to them.

   Each slide's film is scaled down (CSS zoom) when the room under the text
   is shorter than the film; below half size the slide scrolls instead.

   Share: a phone's own share sheet where there is one (it lists WhatsApp,
   SMS and email); on a computer, a small sheet with those three. */
(function () {
  'use strict';

  var root = document.documentElement;
  var deck = document.querySelector('[data-tour]');
  if (!deck) return;
  var slides = Array.prototype.slice.call(deck.querySelectorAll('.tour-slide'));
  var count = document.querySelector('[data-tour-count]');
  var fill = document.querySelector('[data-tour-fill]');
  var prevBtn = document.querySelector('.tour-bar [data-tour-prev]');
  var nextBtn = document.querySelector('.tour-bar [data-tour-next]');
  var nextLabel = document.querySelector('[data-tour-next-label]');
  var sheet = document.getElementById('tourShare');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var at = 0;

  function still() { return reduce.matches || root.classList.contains('a11y-still'); }

  // ---------- the texts film (slide "texts") ----------
  // The patient's phone. The first text arrives and its link is tapped;
  // the form opens, two questions are answered, it is signed with a finger
  // and sent; back in the thread the reminder, the form after the visit
  // and, half a year on, the invitation to book again arrive. Held, then
  // played again while on screen; off screen it stops and clears. With no
  // motion it shows the whole thread, the form closed.
  Array.prototype.forEach.call(document.querySelectorAll('[data-sms-film]'), function (film) {
    var body = film.querySelector('.fsm-body');
    var page = film.querySelector('.fsm-form-page');
    var link = film.querySelector('[data-sms-link]');
    var q1 = film.querySelector('[data-sms-q="1"]');
    var q2 = film.querySelector('[data-sms-q="2"]');
    var sign = film.querySelector('.fsm-sign');
    var submit = film.querySelector('.fsm-submit');
    var parts = Array.prototype.slice.call(film.querySelectorAll('[data-sms-step]'));
    var timers = [], playing = false, visible = false, leaving = null;

    function after(ms, fn) { timers.push(setTimeout(fn, ms)); }
    function smooth() { return still() ? 'auto' : 'smooth'; }
    function arrive(n) {
      parts.forEach(function (el) { if (el.getAttribute('data-sms-step') === String(n)) el.classList.add('is-in'); });
      body.scrollTo({ top: body.scrollHeight, behavior: smooth() });
    }
    function tap(el) { el.classList.remove('is-tapping'); void el.offsetWidth; el.classList.add('is-tapping'); }
    function reach(el) { page.scrollTo({ top: Math.max(0, el.offsetTop - 70), behavior: smooth() }); }
    function clear() {
      timers.forEach(clearTimeout); timers = []; playing = false;
      film.classList.remove('is-form', 'is-signed', 'is-sent', 'is-done');
      parts.forEach(function (el) { el.classList.remove('is-in'); });
      [q1, q2].forEach(function (q) { q.classList.remove('is-answered'); });
      Array.prototype.forEach.call(film.querySelectorAll('.is-tapping'), function (el) { el.classList.remove('is-tapping'); });
      body.scrollTop = 0; page.scrollTop = 0;
    }
    function settle() {
      clear();
      parts.forEach(function (el) { el.classList.add('is-in'); });
      film.classList.add('is-done');
      body.scrollTop = body.scrollHeight;
    }
    function play() {
      if (playing) return;
      clear();
      playing = true;
      after(700, function () { arrive(1); });
      after(2700, function () { tap(link); });
      after(3400, function () { film.classList.add('is-form'); });
      after(4600, function () { tap(q1.querySelector('.is-no')); q1.classList.add('is-answered'); });
      after(5600, function () { tap(q2.querySelector('.is-no')); q2.classList.add('is-answered'); reach(sign); });
      after(6500, function () { film.classList.add('is-signed'); });
      after(8100, function () { reach(submit); });
      after(8700, function () { tap(submit); });
      after(9200, function () { film.classList.add('is-sent'); });
      after(11400, function () { film.classList.remove('is-form'); });
      after(12300, function () { arrive(2); });
      after(14800, function () { arrive(3); });
      after(17300, function () { arrive(4); });
      after(23000, function () { playing = false; if (visible && !still()) play(); });
    }

    window.addEventListener('orli:motion-still', settle);
    window.addEventListener('orli:motion-go', function () { if (!reduce.matches && visible) { clear(); play(); } });
    if (still()) { settle(); return; }
    if (!('IntersectionObserver' in window)) { play(); return; }
    new IntersectionObserver(function (entries) {
      visible = entries.some(function (e) { return e.isIntersecting; });
      clearTimeout(leaving);
      if (!visible) { leaving = setTimeout(clear, 300); return; }
      if (still()) settle(); else if (!playing) play();
    }, { threshold: 0.5 }).observe(film);
  });

  // The printed tour (tools/gen-tour-pdf.sh) is every slide, one per page,
  // each recording as a few of its scenes (tour.css). Their pictures load
  // only for paper: here, or when someone prints the page themselves.
  function paperReady() {
    Array.prototype.forEach.call(document.querySelectorAll('.tour-clip-scenes img[data-src]'), function (img) {
      if (!img.getAttribute('src')) img.src = img.getAttribute('data-src');
    });
  }
  if (root.classList.contains('tour-print')) { paperReady(); return; }
  window.addEventListener('beforeprint', paperReady);

  function indexOf(id) {
    for (var i = 0; i < slides.length; i++) if (slides[i].id === id) return i;
    return -1;
  }

  // ---------- the clips: real recordings of the product ----------
  // Each video names its file with preload="none" and its first picture in
  // data-poster, so nothing of a clip loads before its slide is near: the
  // poster when the slide before it is on screen, the film when its own
  // is. On screen it plays from the start, muted, and loops (data-more:
  // more files played after it, in turn); off screen it pauses. A slide
  // can hold a computer and a phone recording, of which CSS shows one; the
  // hidden one never loads. Motion off: the first picture and a play
  // button, nothing plays by itself. Without JS: the browser's controls.
  function shown(el) { return !!(el.offsetWidth || el.offsetHeight); }
  // Cloudflare's static assets answer a request for part of a file with the
  // whole file, and Safari (every iPhone) will not play media from a server
  // that does. So a recording is fetched whole and played from memory, which
  // also lets the progress line jump about in it.
  var held = {};
  function whole(url) {
    if (!held[url]) {
      held[url] = fetch(url)
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.blob(); })
        .then(function (b) { return URL.createObjectURL(b); })
        .catch(function () { delete held[url]; return url; });
    }
    return held[url];
  }
  function play(c) {
    c.want = true;
    c.ready().then(function (here) {
      if (!here || !c.want) return;
      var p = c.video.play();
      if (p && p.catch) p.catch(function () {});
    });
  }
  function stop(c) { c.want = false; if (!c.video.paused) c.video.pause(); }
  var clips = Array.prototype.map.call(document.querySelectorAll('[data-clip]'), function (box) {
    var video = box.querySelector('video');
    var files = [video.getAttribute('src')].concat((video.getAttribute('data-more') || '').split(/\s+/).filter(Boolean));
    var fillLine = box.querySelector('[data-clip-fill]');
    var track = box.querySelector('[data-clip-track]');
    var toggle = box.querySelector('[data-clip-toggle]');
    var c = { box: box, video: video, k: 0, loaded: -1, on: false, want: false, raf: 0 };
    video.controls = false;
    video.loop = files.length === 1;
    // The film for part c.k, in the player: true once it is there.
    c.ready = function () {
      var k = c.k;
      return whole(files[k]).then(function (src) {
        if (c.k !== k) return false;
        if (c.loaded !== k) { video.src = src; c.loaded = k; }
        return true;
      });
    };
    c.restart = function () {
      c.k = 0;
      if (c.loaded === 0 && video.currentTime) video.currentTime = 0;
      paint();
    };
    function paint() {
      var d = video.duration;
      if (!fillLine) return;
      fillLine.style.transform = 'scaleX(' + (d ? Math.min(1, video.currentTime / d) : 0) + ')';
      if (!video.paused) c.raf = requestAnimationFrame(paint);
    }
    function mark() {
      box.classList.toggle('is-playing', !video.paused);
      if (toggle) toggle.setAttribute('aria-label', video.paused ? 'הפעלת הסרטון' : 'השהיית הסרטון');
      cancelAnimationFrame(c.raf);
      paint();
    }
    video.addEventListener('play', mark);
    video.addEventListener('pause', mark);
    video.addEventListener('seeked', paint);
    video.addEventListener('ended', function () { if (files.length > 1) { c.k = (c.k + 1) % files.length; play(c); } });
    function flip() { if (video.paused) play(c); else stop(c); }
    video.addEventListener('click', flip);
    Array.prototype.forEach.call(box.querySelectorAll('[data-clip-play]'), function (b) { b.addEventListener('click', flip); });
    // The line fills from the right, as the page reads.
    if (track) track.addEventListener('click', function (e) {
      var r = track.getBoundingClientRect();
      if (!video.duration || !r.width) return;
      video.currentTime = Math.max(0, Math.min(1, (r.right - e.clientX) / r.width)) * video.duration;
      paint();
    });
    var full = box.querySelector('[data-clip-full]');
    if (full) full.addEventListener('click', function () {
      if (video.requestFullscreen) video.requestFullscreen().catch(function () {});
      else if (video.webkitEnterFullscreen && video.readyState) video.webkitEnterFullscreen();
    });
    return c;
  });
  // The call film's recording (films.js plays it), fetched the same way
  // before its button is pressed.
  function sounds(slide) {
    if (!slide) return;
    Array.prototype.forEach.call(slide.querySelectorAll('audio.fp-audio'), function (a) {
      var url = a.getAttribute('src');
      if (!url || url.indexOf('blob:') === 0) return;
      whole(url).then(function (src) { if (a.paused && a.getAttribute('src') === url) a.src = src; });
    });
  }
  function posters(slide) {
    if (!slide) return;
    Array.prototype.forEach.call(slide.querySelectorAll('video[data-poster]'), function (v) {
      if (!v.getAttribute('poster')) v.poster = v.getAttribute('data-poster');
    });
  }
  function runClips() {
    var slide = slides[at];
    posters(slide);
    posters(slides[at + 1]);
    sounds(slide);
    clips.forEach(function (c) {
      if (!(slide.contains(c.box) && shown(c.box))) {
        c.on = false;
        stop(c);
        return;
      }
      if (c.on) return;
      c.on = true;
      c.restart();
      if (!still()) play(c);
    });
  }
  window.addEventListener('orli:motion-still', function () {
    clips.forEach(stop);
  });
  window.addEventListener('orli:motion-go', function () {
    if (!reduce.matches) clips.forEach(function (c) { if (c.on) play(c); });
  });

  // A clip takes the whole room it can: as wide as the slide allows, as
  // tall as the room under the text (on a phone, most of the screen's
  // height, the slide scrolling for the points under it).
  function sizeClip(clip, box) {
    var video = clip.querySelector('video');
    clip.style.width = '';
    var room = window.innerWidth <= 920 ? Math.round(window.innerHeight * 0.6) : box.clientHeight;
    var wide = box.clientWidth;
    var vw = video.offsetWidth, vh = video.offsetHeight;
    if (!room || !wide || !vw || !vh) return;
    var w = Math.min(wide, (room - (clip.offsetHeight - vh)) * (vw / vh) + (clip.offsetWidth - vw));
    clip.style.width = Math.round(Math.max(170, w)) + 'px';
  }

  // ---------- fitting the film to the room it has ----------
  function fit() {
    var box = slides[at].querySelector('.tour-media');
    if (!box) return;
    var clip = Array.prototype.filter.call(box.querySelectorAll('[data-clip]'), shown)[0];
    if (clip) { sizeClip(clip, box); return; }
    var film = box.firstElementChild;
    film.style.zoom = '';
    box.style.minHeight = '';
    var room = box.clientHeight, wide = box.clientWidth;
    // A film that cannot shrink into the room claims its height, so the
    // slide scrolls; centred in too small a box it spilled up over the text.
    function claim(px) { if (px > room + 1) box.style.minHeight = Math.ceil(px) + 'px'; }
    // Plain content (the sample call's words) keeps its size: the slide scrolls.
    if (film.hasAttribute('data-natural')) { claim(film.offsetHeight); return; }
    // The patient's phone takes the room as it is: taller or shorter, its
    // texts keep their size.
    if (film.hasAttribute('data-fill')) {
      if (room) { var tall = Math.round(Math.max(window.innerWidth <= 920 ? 250 : 360, Math.min(620, room))); film.style.height = tall + 'px'; claim(tall); }
      return;
    }
    var h = film.offsetHeight, w = film.offsetWidth;
    if (!h || !w || !room) return;
    // A computer screen with room to spare shows the film a little larger;
    // a phone only ever shrinks it.
    var most = window.innerWidth > 920 ? 1.2 : 1;
    var z = Math.max(0.5, Math.min(most, room / h, wide / w));
    if (Math.abs(z - 1) > 0.001) film.style.zoom = z.toFixed(3);
    claim(h * z);
  }
  var fitQueued = false;
  function queueFit() {
    if (fitQueued) return;
    fitQueued = true;
    // A turn of the phone can swap a slide's computer and phone clips.
    requestAnimationFrame(function () { fitQueued = false; fit(); runClips(); moreBelow(); });
  }
  window.addEventListener('resize', queueFit);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(queueFit);
  // The accessibility menu's text size changes the room under the text.
  if ('MutationObserver' in window) {
    new MutationObserver(queueFit).observe(root, { attributes: true, attributeFilter: ['class'] });
  }

  // ---------- the sample call: a play button over its words ----------
  Array.prototype.forEach.call(document.querySelectorAll('[data-tour-call]'), function (box) {
    var audio = box.querySelector('audio');
    var button = box.querySelector('.tour-call-play');
    button.addEventListener('click', function () {
      if (!audio.paused) { audio.pause(); return; }
      var p = audio.play();
      if (p && p.catch) p.catch(function () {});
    });
    audio.addEventListener('play', function () { box.classList.add('is-playing'); button.setAttribute('aria-label', 'עצירת השיחה'); });
    audio.addEventListener('pause', function () { box.classList.remove('is-playing'); button.setAttribute('aria-label', 'השמעת שיחה לדוגמה'); });
    audio.addEventListener('ended', function () { audio.currentTime = 0; });
  });

  // ---------- more below: the fade over the bottom (tour.css) ----------
  function moreBelow() {
    var s = slides[at];
    deck.classList.toggle('has-more', s.scrollHeight - s.clientHeight - s.scrollTop > 8);
  }
  deck.addEventListener('scroll', moreBelow, true);
  deck.addEventListener('loadedmetadata', queueFit, true);

  // ---------- moving between slides ----------
  function show(i, opts) {
    opts = opts || {};
    i = Math.max(0, Math.min(slides.length - 1, i));
    var from = at;
    // Focus moves only when it was inside the slide that is leaving (the
    // cover's buttons, the topic list): Next keeps it, so a keyboard user
    // can press Enter again and again.
    var lostFocus = slides[from].contains(document.activeElement);
    slides.forEach(function (s, k) {
      var on = k === i;
      s.classList.toggle('is-current', on);
      s.classList.remove('is-in-next', 'is-in-back');
      s.setAttribute('aria-hidden', on ? 'false' : 'true');
      if ('inert' in s) s.inert = !on;
    });
    at = i;
    var slide = slides[i];
    slide.scrollTop = 0;
    if (!opts.first && i !== from && !still()) {
      // Force a reflow so the entrance plays again on a slide seen before.
      void slide.offsetWidth;
      slide.classList.add(i > from ? 'is-in-next' : 'is-in-back');
    }

    count.textContent = (i + 1) + ' מתוך ' + slides.length;
    fill.style.width = ((i + 1) / slides.length * 100) + '%';
    prevBtn.disabled = i === 0;
    var last = i === slides.length - 1;
    nextLabel.textContent = last ? 'מההתחלה' : 'הבא';
    nextBtn.classList.toggle('is-restart', last);

    var url = location.pathname + location.search + (i === 0 ? '' : '#' + slide.id);
    if (history.replaceState) history.replaceState(null, '', url);

    // A sound from the slide left behind stops with it.
    Array.prototype.forEach.call(deck.querySelectorAll('audio'), function (a) { if (!slide.contains(a) && !a.paused) a.pause(); });
    fit();
    queueFit();
    runClips();
    moreBelow();
    if (!opts.first && lostFocus) {
      var h = slide.querySelector('.tour-h');
      if (h) h.focus({ preventScroll: true });
    }
  }

  function next() { show(at === slides.length - 1 ? 0 : at + 1); }
  function prev() { if (at > 0) show(at - 1); }

  Array.prototype.forEach.call(document.querySelectorAll('[data-tour-next]'), function (b) { b.addEventListener('click', next); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-tour-prev]'), function (b) { b.addEventListener('click', prev); });
  // The topics sheet (the cover's "בחרו נושא", the top bar's "נושאים"): a
  // topic closes it first, so focus is back where the sheet was opened
  // from and follows the slide from there.
  var topics = document.getElementById('tourTopics');
  Array.prototype.forEach.call(document.querySelectorAll('[data-tour-topics]'), function (b) {
    b.addEventListener('click', function () { if (topics && topics.showModal) topics.showModal(); });
  });
  if (topics) {
    topics.querySelector('[data-topics-close]').addEventListener('click', function () { topics.close(); });
    topics.addEventListener('click', function (e) { if (e.target === topics) topics.close(); });
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-tour-go]'), function (b) {
    b.addEventListener('click', function () {
      if (topics && topics.open) topics.close();
      var k = indexOf(b.getAttribute('data-tour-go'));
      if (k >= 0) show(k);
    });
  });

  // Keys. In this right-to-left deck the next slide is to the left.
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey || (sheet && sheet.open) || (topics && topics.open)) return;
    var t = e.target;
    var onControl = t && t.closest && t.closest('button, a, input, textarea, select, audio');
    switch (e.key) {
      case 'ArrowLeft': case 'PageDown': next(); break;
      case 'ArrowRight': case 'PageUp': prev(); break;
      case 'Home': show(0); break;
      case 'End': show(slides.length - 1); break;
      case ' ': if (onControl) return; next(); break;
      default: return;
    }
    e.preventDefault();
  });

  // Swipe, as an extra: a quick, mostly sideways stroke. Finger to the
  // right brings the next slide (right to left, like turning a Hebrew page).
  var sx = 0, sy = 0, st = 0, tracking = false;
  deck.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 1) { tracking = false; return; }
    tracking = true;
    sx = e.touches[0].clientX; sy = e.touches[0].clientY; st = Date.now();
  }, { passive: true });
  deck.addEventListener('touchend', function (e) {
    if (!tracking) return;
    tracking = false;
    var t = e.changedTouches[0];
    var dx = t.clientX - sx, dy = t.clientY - sy;
    if (Date.now() - st > 700 || Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx > 0) { if (at < slides.length - 1) show(at + 1); } else prev();
  }, { passive: true });

  // ---------- share ----------
  var shareUrl = location.origin + location.pathname;
  var shareTitle = 'אורלי · סיור במוצר';
  var shareText = 'סיור באורלי, העוזרת הדיגיטלית למרפאות שעובדות עם אופטימה';
  var coarse = window.matchMedia('(pointer: coarse)');

  if (sheet) {
    var wa = sheet.querySelector('[data-share-wa]');
    var mail = sheet.querySelector('[data-share-mail]');
    var copy = sheet.querySelector('[data-share-copy]');
    var copyLabel = sheet.querySelector('[data-share-copy-label]');
    var copyIdle = copyLabel.textContent;
    wa.href = 'https://wa.me/?text=' + encodeURIComponent(shareText + '\n' + shareUrl);
    mail.href = 'mailto:?subject=' + encodeURIComponent(shareTitle) + '&body=' + encodeURIComponent(shareText + ':\n' + shareUrl);
    copy.addEventListener('click', function () {
      var done = function (ok) {
        copyLabel.textContent = ok ? 'הקישור הועתק' : shareUrl;
        setTimeout(function () { copyLabel.textContent = copyIdle; }, 2500);
      };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(shareUrl).then(function () { done(true); }, function () { done(false); });
      } else {
        var ta = document.createElement('textarea');
        ta.value = shareUrl; ta.setAttribute('readonly', '');
        ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
        document.body.appendChild(ta); ta.select();
        var ok = false;
        try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
        document.body.removeChild(ta);
        done(ok);
      }
    });
    sheet.querySelector('[data-share-close]').addEventListener('click', function () { sheet.close(); });
    // A tap on the dimmed page around the sheet closes it too.
    sheet.addEventListener('click', function (e) { if (e.target === sheet) sheet.close(); });
  }

  function share() {
    if (navigator.share && coarse.matches) {
      navigator.share({ title: shareTitle, text: shareText, url: shareUrl }).catch(function () {});
      return;
    }
    if (sheet && sheet.showModal) sheet.showModal();
    else window.location.href = 'https://wa.me/?text=' + encodeURIComponent(shareText + '\n' + shareUrl);
  }
  Array.prototype.forEach.call(document.querySelectorAll('[data-tour-share]'), function (b) { b.addEventListener('click', share); });

  // ---------- start ----------
  // A link to another slide of this page (#phone) opened in the same tab.
  window.addEventListener('hashchange', function () {
    var k = indexOf(location.hash.slice(1));
    if (k >= 0 && k !== at) show(k);
  });

  root.classList.add('tour-on');
  var first = indexOf(location.hash.slice(1));
  show(first < 0 ? 0 : first, { first: true });
})();
