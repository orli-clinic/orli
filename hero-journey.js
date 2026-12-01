// The home page's top picture (index.html [data-journey]): one day at the
// clinic on a computer and a patient's phone, six moments in turn (website
// booking, phone call, chat, reminder, form, the doctor). One clock adds a
// class to the root and that class moves both screens, so they always show
// the same moment; hero-journey.css owns the look. It runs while on screen;
// with motion off it stands on the fullest moment. Without this script the
// first screens stand still. The names, times and answers are made up; the
// screens are drawn after the admin and the patient's pages.
(function () {
  var root = document.querySelector('[data-journey]');
  if (!root) return;
  // [ms into the step, classes added then]; both screens read the same ones
  var PLAN = {
    1: [[600, 'scroll'], [2100, 'tap'], [2600, 'open'], [3600, 'chose'], [4100, 'times'], [5100, 'took o-on-site'], [6100, 'booked has-site toast-site']],
    2: [[200, 'm1'], [1200, 'm2'], [2200, 'm3 o-on-call'], [3200, 'm4'], [4200, 'm5 has-call toast-call']],
    3: [[300, 'm1'], [1400, 'm2 o-on-chat'], [3000, 'm3'], [4000, 'm4 has-chat toast-chat']],
    4: [[600, 'm1'], [2000, 'm2'], [2600, 'm3'], [3900, 'm4'], [4500, 'm5 reminded']],
    5: [[200, 'm1'], [1100, 'm2'], [1800, 'm3'], [2700, 'm4'], [4700, 'm5 signed toast-form']],
    6: [[300, 'm1'], [2200, 'm2']]
  };
  var HOLD = { 1: 8600, 2: 6800, 3: 6800, 4: 7000, 5: 7000, 6: 7000 };
  // what earlier steps have already done to the calendar
  var KEPT = [['has-site', 1], ['has-call', 2], ['has-chat', 3], ['reminded', 4], ['signed', 5]];
  var at = 1, timers = [], seen = false;
  function still() { return matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('a11y-still'); }
  function stop() { timers.forEach(clearTimeout); timers = []; }
  function add(words) { words.split(' ').forEach(function (w) { root.classList.add(w); }); }
  function pick(n, play) {
    stop();
    at = n > 6 ? 1 : n;
    root.className = 'jr';
    root.setAttribute('data-step', at);
    root.style.setProperty('--hold', HOLD[at] + 'ms');
    KEPT.forEach(function (k) { if (at > k[1]) root.classList.add(k[0]); });
    if (still()) { PLAN[at].forEach(function (e) { add(e[1]); }); return; }
    if (!play) return;
    root.classList.add('playing');
    PLAN[at].forEach(function (e) { timers.push(setTimeout(function () { add(e[1]); }, e[0])); });
    timers.push(setTimeout(function () { pick(at + 1, true); }, HOLD[at]));
  }
  new IntersectionObserver(function (entries) {
    var now = entries[0].isIntersecting;
    if (now === seen) return;
    seen = now;
    if (now) pick(at, true); else stop();
  }, { threshold: .25 }).observe(root);
  // The accessibility menu's motion switch (a11y.js), as it is pressed.
  window.addEventListener('orli:motion-still', function () { pick(5, false); });
  window.addEventListener('orli:motion-go', function () { pick(1, seen); });
  pick(still() ? 5 : 1, false);
})();
