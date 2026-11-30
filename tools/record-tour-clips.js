// tools/record-tour-clips.js: how tour.html's recordings (assets/tour/clips)
// were made, kept so a clip can be made again when the admin changes. Not
// deployed (.assetsignore), not part of the site.
//
// Setup: the orli-calendar dev stack on this computer with a demo clinic
// (made-up names, 050-00... numbers), fakes only: fake calendar provider,
// SMS and phone fakes, every outside key blank, scripted chat answers
// (LLM_FAKE_SCRIPT_PATH). Never a real clinic, a real phone or Optima.
// The booking clip (site) runs on tools/tour-demo-site: a made-up clinic's
// site with the real widget, on one origin so this script reaches into it.
//
// Recording, with the chrome-devtools MCP: open the page at 1280x800x2 (a
// computer clip) or 390x844x2 (a phone clip) with window.__clip set to the
// clip's name in an init script; screencast_start; evaluate_script with
// this file as sourcePath; screencast_stop. Then, because the screencast's
// frame rate varies, always re-time it to a steady 30 fps:
//
//   ffmpeg -i raw.mp4 -vf "fps=30,scale=1280:-2:flags=lanczos" -c:v libx264 //     -crf 24 -preset slow -pix_fmt yuv420p -movflags +faststart -an NAME.mp4
//   ffmpeg -ss 1 -i NAME.mp4 -frames:v 1 -q:v 3 NAME.jpg      # the poster
//
// (phone clips: scale=600:-2). New files get a new ?v= in tour.html.
async () => {
  // The product tour's recordings: one timed run of a real screen, with a
  // drawn pointer (or, on a phone, a fingertip) so a viewer sees what is
  // pressed. Run inside the page while the screencast records; which clip
  // is window.__clip. Recording only: nothing here is part of the product.
  // window.__fast: the same run, quicker, to make data rather than a film.
  const sleep = (ms) => new Promise((r) => setTimeout(r, window.__fast ? ms * 0.2 : ms));
  const touch = matchMedia('(pointer: coarse)').matches;
  const all = (sel, root = document) => [...root.querySelectorAll(sel)];
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const named = (text, sel = 'button, a, [role="tab"], [role="option"], label, li, [role="menuitem"]') =>
    all(sel).find((el) => visible(el) && ((el.getAttribute('aria-label') || '') + ' ' + el.textContent).replace(/\s+/g, ' ').includes(text));
  async function waitFor(fn, ms = 8000) {
    const end = Date.now() + ms;
    while (Date.now() < end) { const v = fn(); if (v) return v; await sleep(120); }
    throw new Error('waitFor timed out: ' + fn);
  }

  // ---------- the pointer ----------
  let pointer = document.getElementById('tour-pointer');
  if (!pointer) {
    const style = document.createElement('style');
    style.textContent = `
      #tour-pointer { position: fixed; z-index: 2147483647; left: 50%; top: 60%; pointer-events: none;
        transition: left .75s cubic-bezier(.4,0,.2,1), top .75s cubic-bezier(.4,0,.2,1), opacity .3s; }
      #tour-pointer svg { position: absolute; left: -5px; top: -3px; width: 26px; height: 26px; filter: drop-shadow(0 1px 1px rgba(0,0,0,.25)); }
      #tour-pointer.is-touch { width: 44px; height: 44px; margin: -22px 0 0 -22px; border-radius: 50%;
        background: rgba(15,138,134,.28); border: 2px solid rgba(15,138,134,.75); opacity: 0; }
      #tour-pointer.is-touch.is-on { opacity: 1; }
      .tour-ring { position: fixed; z-index: 2147483646; width: 44px; height: 44px; margin: -22px 0 0 -22px; border-radius: 50%;
        border: 3px solid #0f8a86; pointer-events: none; animation: tour-ring .6s ease-out forwards; }
      @keyframes tour-ring { from { transform: scale(.4); opacity: .9; } to { transform: scale(1.5); opacity: 0; } }`;
    document.head.appendChild(style);
    pointer = document.createElement('div');
    pointer.id = 'tour-pointer';
    if (touch) pointer.className = 'is-touch';
    else pointer.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 2l16 9.5-7 1.6 4 7.4-3 1.5-4-7.4L5 19z" fill="#1b2523" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    document.documentElement.appendChild(pointer);
  }
  const at = { x: innerWidth / 2, y: innerHeight * 0.6 };
  function rectOf(el) {
    const r = el.getBoundingClientRect();
    if (el.ownerDocument === document) return r;
    const frame = [...document.querySelectorAll('iframe')].find((f) => { try { return f.contentDocument === el.ownerDocument; } catch (e) { return false; } });
    if (!frame) return r;
    const f = frame.getBoundingClientRect();
    const k = f.width / frame.offsetWidth;
    return { left: f.left + (frame.clientLeft + r.left) * k, top: f.top + (frame.clientTop + r.top) * k, width: r.width * k, height: r.height * k };
  }
  async function moveTo(el, dx = 0, dy = 0) {
    const r = rectOf(el);
    at.x = r.left + r.width / 2 + dx; at.y = r.top + r.height / 2 + dy;
    pointer.style.left = at.x + 'px'; pointer.style.top = at.y + 'px';
    if (touch) pointer.classList.add('is-on');
    await sleep(touch ? 450 : 800);
  }
  function fire(el, type, x, y, extra = {}) {
    const init = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: 0, buttons: 1, pointerId: 1, pointerType: touch ? 'touch' : 'mouse', isPrimary: true, ...extra };
    el.dispatchEvent(type.startsWith('pointer') ? new PointerEvent(type, init) : new MouseEvent(type, init));
  }
  async function press(el, { dx = 0, dy = 0, after = 700 } = {}) {
    await moveTo(el, dx, dy);
    const ring = document.createElement('div'); ring.className = 'tour-ring';
    ring.style.left = at.x + 'px'; ring.style.top = at.y + 'px'; document.documentElement.appendChild(ring);
    setTimeout(() => ring.remove(), 700);
    fire(el, 'pointerdown', at.x, at.y); fire(el, 'mousedown', at.x, at.y);
    await sleep(90);
    fire(el, 'pointerup', at.x, at.y, { buttons: 0 }); fire(el, 'mouseup', at.x, at.y, { buttons: 0 });
    el.click();
    if (touch) setTimeout(() => pointer.classList.remove('is-on'), 350);
    await sleep(after);
  }
  // A drag the calendar takes as the mouse's: down on the event, the
  // pointer carried across, up on the free time.
  async function drag(el, x1, y1) {
    const r = el.getBoundingClientRect();
    const x0 = r.left + r.width / 2, y0 = r.top + 12;
    await moveTo(el, 0, y0 - (r.top + r.height / 2));
    await sleep(300);
    fire(el, 'mousedown', x0, y0);
    pointer.style.transition = 'none';
    const steps = 45;
    for (let i = 1; i <= steps; i++) {
      const x = x0 + (x1 - x0) * i / steps, y = y0 + (y1 - y0) * i / steps;
      pointer.style.left = x + 'px'; pointer.style.top = y + 'px'; at.x = x; at.y = y;
      fire(document, 'mousemove', x, y);
      await sleep(28);
    }
    await sleep(450);
    fire(document, 'mouseup', x1, y1, { buttons: 0 });
    pointer.style.transition = '';
  }
  async function typeInto(el, text, gap = 110) {
    await press(el, { after: 200 });
    el.focus();
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
    for (const ch of text) { setter.call(el, el.value + ch); el.dispatchEvent(new Event('input', { bubbles: true })); await sleep(gap); }
  }
  async function scrollTo(target, y, ms = 900) {
    (target || document.scrollingElement).scrollTo({ top: y, behavior: 'smooth' });
    await sleep(ms);
  }
  async function bringIntoView(el, offset = 0.35) {
    const scroller = document.scrollingElement;
    const y = scroller.scrollTop + el.getBoundingClientRect().top - innerHeight * offset;
    await scrollTo(scroller, Math.max(0, y), 650);
  }
  async function sign(canvas) {
    // The pad captures its pointer; a scripted pointer has none to capture.
    HTMLCanvasElement.prototype.setPointerCapture = function () {};
    const r = canvas.getBoundingClientRect();
    const X = (f) => r.left + r.width * f, Y = (f) => r.top + r.height * f;
    const letters = [], line = [];
    for (let i = 0; i <= 110; i++) {
      const t = i / 110;
      const swell = 0.55 + 0.45 * Math.sin(t * Math.PI * 1.7 + 0.4);
      letters.push([X(0.80 - 0.56 * t + 0.045 * Math.cos(t * Math.PI * 11)), Y(0.52 + 0.06 * t - 0.2 * swell * Math.sin(t * Math.PI * 11))]);
    }
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      line.push([X(0.70 - 0.5 * t), Y(0.80 - 0.05 * Math.sin(t * Math.PI))]);
    }
    await moveTo(canvas, letters[0][0] - (r.left + r.width / 2), letters[0][1] - (r.top + r.height / 2));
    pointer.style.transition = 'none';
    for (const [n, path] of [letters, line].entries()) {
      if (n) { pointer.style.left = path[0][0] + 'px'; pointer.style.top = path[0][1] + 'px'; await sleep(220); }
      fire(canvas, 'pointerdown', ...path[0]);
      for (const [x, y] of path.slice(1)) {
        pointer.style.left = x + 'px'; pointer.style.top = y + 'px';
        fire(canvas, 'pointermove', x, y); await sleep(16);
      }
      fire(canvas, 'pointerup', ...path[path.length - 1], { buttons: 0 });
    }
    pointer.style.transition = '';
    if (touch) pointer.classList.remove('is-on');
    await sleep(600);
  }

  const exact = (text, sel = 'button, a, [role="tab"], [role="option"]') =>
    all(sel).find((el) => visible(el) && el.textContent.replace(/\s+/g, ' ').trim() === text);
  function scrollerOf(el) {
    for (let n = el; n && n !== document.body; n = n.parentElement) {
      const s = getComputedStyle(n);
      if (/(auto|scroll)/.test(s.overflowY) && n.scrollHeight > n.clientHeight + 4) return n;
    }
    return document.scrollingElement;
  }
  async function glide(scroller, by, ms = 1400) {
    scroller.scrollTo({ top: scroller.scrollTop + by, behavior: 'smooth' });
    await sleep(ms);
  }
  const listItem = (name) => ['main button', 'main a', 'main [role="option"]', 'main li'].map((sel) => all(sel)
    .find((el) => visible(el) && el.textContent.trim().startsWith(name) && el.getBoundingClientRect().left > innerWidth * 0.5)).find(Boolean);
  async function choose(select, text) {
    await moveTo(select);
    const option = [...select.options].find((o) => o.textContent.includes(text));
    select.value = option.value;
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }
  const openDialog = () => document.querySelector('dialog[open], [role="dialog"]');
  // No captions on screen (Ron: the bullets beside the clip say it); each
  // step keeps its pause, and the line says what the viewer is looking at.
  async function say(_text, hold = 0) {
    await sleep(hold);
  }

  // A leaf with exactly this text, in the main area.
  const leaf = (text, root = document.querySelector('main')) => all('*', root).find((e) => e.children.length === 0 && visible(e) && e.textContent.trim() === text);
  // The page's own buttons only (the sidebar has its own "טפסים", "מטופלים").
  const mainButton = (text) => all('main button, main a, main [role="tab"], main label').find((b) => visible(b) && b.textContent.replace(/\s+/g, ' ').trim() === text);

  const clips = {
    // ---------- the clinic's admin, on a computer ----------
    // The week, one practitioner, an online booking opened, the day view.
    async calendar() {
      await sleep(1800);
      // Filter to one practitioner.
      const select = await waitFor(() => all('main select').find((s) => visible(s) && s.textContent.includes('כל המטפלים')));
      await moveTo(select);
      await sleep(600);
      await choose(select, 'ד"ר יואב שגיא');
      await sleep(2200);
      // An online booking's details: how it was booked, the form, arrived.
      const booking = await waitFor(() => all('.fc-event').find((e) => e.textContent.includes('הדס בן-דוד')));
      await press(booking, { after: 1800 });
      let dialog = openDialog();
      const line = (text) => all('*', dialog).find((e) => e.children.length === 0 && visible(e) && e.textContent.trim() === text);
      for (const label of ['נקבע דרך', 'הצהרת בריאות', 'הגיע/ה']) { const el = line(label); if (el) { await moveTo(el, -120, 0); await sleep(1300); } }
      const closeOf = (d) => all('button', d).find((b) => /סגירה/.test((b.getAttribute('aria-label') || '') + b.textContent));
      await press(closeOf(dialog), { after: 1200 });
      // Moved by dragging it to a free time.
      const moving = await waitFor(() => all('.fc-event.fc-event-draggable').find((e) => e.textContent.includes('ישראל ישראלי')));
      const col = document.querySelector(`.fc-timegrid-col[data-date="${window.__moveDay || '2026-12-02'}"]`).getBoundingClientRect();
      const lane = document.querySelector(`.fc-timegrid-slot-lane[data-time="${window.__moveTime || '14:30:00'}"]`).getBoundingClientRect();
      await drag(moving, col.left + col.width / 2, lane.top + 12);
      await sleep(2600);
      // Cancelled, and the patient is told.
      const cancelling = await waitFor(() => all('.fc-event').find((e) => e.textContent.includes(window.__cancel || 'אורית אוחיון')));
      await press(cancelling, { after: 1600 });
      dialog = openDialog();
      const reminder = line('תזכורת לפגישה');
      if (reminder) { await moveTo(reminder); await sleep(1300); }
      await press(all('button', dialog).find((b) => b.textContent.trim() === 'ביטול הפגישה'), { after: 2200 });
      await press(await waitFor(() => all('button', openDialog()).find((b) => b.textContent.trim() === 'כן, לבטל')), { after: 2400 });
      const still = openDialog();
      if (still && closeOf(still)) await press(closeOf(still), { after: 900 });
      // The day, the list, the week.
      await press(await waitFor(() => exact('יום')), { after: 2600 });
      await press(await waitFor(() => exact('רשימה')), { after: 2800 });
      await press(await waitFor(() => exact('שבוע')), { after: 1600 });
      // A new appointment, booked from here.
      const plus = all('main button').find((b) => /פגישה חדשה/.test((b.getAttribute('aria-label') || '') + b.textContent));
      await press(plus, { after: 3000 });
      const panel = openDialog();
      if (panel && closeOf(panel)) await press(closeOf(panel), { after: 1200 });
    },
    // A long-standing patient: found, opened, the visits on the timeline.
    async patients() {
      await sleep(1400);
      // Who is coming today and tomorrow, then a search by name.
      const rows = all('main button').filter((b) => visible(b) && b.getBoundingClientRect().left > innerWidth * 0.5 && /\d{3}-\d{3}-\d{4}/.test(b.innerText)).slice(0, 4);
      for (const r of rows) { await moveTo(r, -40, 0); await sleep(350); }
      const search = await waitFor(() => all('main input').find((i) => /חיפוש/.test(i.placeholder)));
      await typeInto(search, 'גלית כהן', 150);
      await sleep(1100);
      await press(await waitFor(() => listItem('גלית כהן')), { after: 2200 });
      // The card: the next appointment, the last visit, how many visits, forms waiting.
      for (const label of ['פגישה הבאה', 'ביקור אחרון', 'ביקורים', 'טפסים']) {
        const el = all('main *').find((e) => e.children.length === 0 && visible(e) && e.textContent.trim() === label && e.getBoundingClientRect().left < innerWidth * 0.6);
        if (el) { await moveTo(el, 0, 22); await sleep(1100); }
      }
      const sendBox = leaf('שליחה למטופל/ת');
      if (sendBox) { await moveTo(sendBox, -80, 12); await sleep(1500); }
      const consent = leaf('עדכונים מהמרפאה');
      if (consent) { await moveTo(consent, -120, 18); await sleep(1700); }
      // The timeline: everything, then only visits, forms, messages.
      const heading = await waitFor(() => all('main h2, main h3, main p, main span').find((e) => e.textContent.trim() === 'ציר זמן'));
      const pane = scrollerOf(heading);
      await glide(pane, heading.getBoundingClientRect().top - 180, 2000);
      await sleep(1000);
      const everything = all('main button, main [role="tab"], main [role="radio"], main label').find((b) => visible(b) && b.textContent.trim() === 'הכל' && Math.abs(b.getBoundingClientRect().top - heading.getBoundingClientRect().top) < 40);
      const group = everything ? everything.parentElement : document.querySelector('main');
      for (const tab of ['ביקורים', 'טפסים', 'הודעות']) {
        const b = all('button, [role="tab"], [role="radio"], label', group).find((e) => visible(e) && e.textContent.trim() === tab);
        if (!b) continue;
        await press(b, { after: 1500 });
        await glide(pane, 240, 1500);
        await sleep(600);
        await glide(pane, -240, 900);
      }
      await sleep(800);
    },
    // A form sent by hand: the patient's card, the text as it will arrive, sent.
    async send() {
      await sleep(1000);
      const search = await waitFor(() => all('main input').find((i) => /חיפוש/.test(i.placeholder)));
      await typeInto(search, window.__patient || 'סיגל ביטון', 150);
      await sleep(1000);
      await press(await waitFor(() => listItem(window.__patient || 'סיגל ביטון')), { after: 2200 });
      // A reminder, or a form, sent now by hand.
      const reminder = named('תזכורת לפגישה', 'main button');
      if (reminder) { await moveTo(reminder); await sleep(1400); }
      await press(await waitFor(() => named('טופס למילוי', 'main button')), { after: 1800 });
      const dialog = await waitFor(openDialog);
      for (const label of all('label, button, [role="radio"]', dialog).filter((e) => visible(e) && e.textContent.trim().length > 2).slice(0, 3)) { await moveTo(label); await sleep(500); }
      const preview = all('p, div', dialog).find((e) => e.children.length === 0 && /נבקש למלא טופס/.test(e.textContent));
      if (preview) { await moveTo(preview); }
      await sleep(3800);
      await press(await waitFor(() => exact('שליחה', 'button')), { after: 3400 });
    },
    // The forms library, then the signed forms.
    async forms() {
      await sleep(1400);
      // The health statement, ready, every question editable.
      const editor = scrollerOf(await waitFor(() => all('main *').find((e) => e.textContent.trim() === 'רקע רפואי')));
      await glide(editor, 420, 2200);
      await sleep(600);
      // A new question: its kind, who fills it, where it goes.
      await press(await waitFor(() => mainButton('הוספת שדה')), { after: 1800 });
      const fieldDialog = await waitFor(openDialog);
      for (const kind of ['בחירה', 'טקסט', 'תאריך', 'תיבת סימון']) { const el = all('label, button, [role="radio"], span', fieldDialog).find((e) => visible(e) && e.textContent.trim() === kind); if (el) { await moveTo(el); await sleep(450); } }
      for (const who of ['המטופל', 'המרפאה']) { const el = all('label, button, [role="radio"], span', fieldDialog).find((e) => visible(e) && e.textContent.trim() === who); if (el) { await moveTo(el); await sleep(600); } }
      await sleep(700);
      await press(await waitFor(() => all('button', fieldDialog).find((b) => b.textContent.trim() === 'ביטול')), { after: 1000 });
      // The form as patients see it, on a phone and on a computer.
      await press(await waitFor(() => mainButton('תצוגה מקדימה')), { after: 2600 });
      const preview = openDialog();
      if (preview) {
        const computer = all('button', preview).find((b) => b.textContent.trim() === 'מחשב');
        const phone = all('button', preview).find((b) => b.textContent.trim() === 'טלפון');
        if (computer) await press(computer, { after: 2400 });
        if (phone) await press(phone, { after: 2400 });
        const close = all('button', preview).find((b) => /סגירה/.test((b.getAttribute('aria-label') || '') + b.textContent));
        if (close) await press(close, { after: 1000 });
      }
      // In English too.
      await press(await waitFor(() => mainButton('אנגלית')), { after: 3000 });
      await press(await waitFor(() => mainButton('אנגלית')), { after: 1200 });
      // The signed ones, by form.
      await press(await waitFor(() => exact('מטופלים', 'a, button')), { after: 1600 });
      await press(await waitFor(() => exact('טפסים חתומים', 'a, [role="tab"], button')), { after: 1800 });
      await press(await waitFor(() => all('main button').find((b) => visible(b) && b.textContent.includes('הצהרת בריאות') && b.getBoundingClientRect().left < innerWidth * 0.7)), { after: 2400 });
      const signedRows = all('main a').filter((a) => visible(a) && /\S+ \S+/.test(a.textContent)).slice(0, 4);
      for (const r of signedRows) { await moveTo(r); await sleep(500); }
      await sleep(1800);
    },
    // A new form: the three ways to start, one written by AI from a
    // sentence, read over, and seen as the patient will see it.
    async formsNew() {
      await sleep(1400);
      await press(await waitFor(() => document.querySelector('[data-od-id="new-form"]')), { after: 1500 });
      const dialog = await waitFor(() => document.querySelector('dialog[open]'));
      for (const v of ['import', 'describe', 'new']) {
        const r = dialog.querySelector(`input[value="${v}"]`);
        await moveTo(r.closest('label') || r);
        await sleep(1000);
      }
      await press(dialog.querySelector('input[value="describe"]').closest('label'), { after: 1000 });
      const ta = await waitFor(() => dialog.querySelector('textarea'));
      await typeInto(ta, 'שאלון שביעות רצון קצר אחרי טיפול: האם הטיפול ענה על הציפיות, האם הוסבר מה לעשות אחרי, ואם תמליצו עלינו.', 42);
      await sleep(900);
      await press(dialog.querySelector('[data-od-id="new-form-dialog-submit"]'), { after: 400 });
      await waitFor(() => /imported=described/.test(location.search) && all('main *').find((e) => e.textContent.trim() === 'הטיפול'), 15000);
      await sleep(3000);
      const editor = scrollerOf(all('main *').find((e) => e.textContent.trim() === 'הטיפול'));
      await glide(editor, 340, 2000);
      await glide(editor, 340, 2000);
      await sleep(500);
      await press(await waitFor(() => mainButton('תצוגה מקדימה')), { after: 2800 });
      const preview = openDialog();
      if (preview) {
        const computer = all('button', preview).find((b) => b.textContent.trim() === 'מחשב');
        if (computer) await press(computer, { after: 2600 });
        const close = all('button', preview).find((b) => /סגירה/.test((b.getAttribute('aria-label') || '') + b.textContent));
        if (close) await press(close, { after: 900 });
      }
      await moveTo(await waitFor(() => all('[data-od-id^="forms-rail-"]').find((e) => /שאלון שביעות רצון/.test(e.textContent))));
      await sleep(2000);
    },
    // The signed forms kept as files: a folder per form, every form in one
    // list, a folder opened and filtered, one read down to its signature,
    // then several out as one PDF.
    async files() {
      const od = (id) => document.querySelector(`[data-od-id="${id}"]`);
      await sleep(1800);
      const folders = await waitFor(() => { const f = all('[data-od-id^="signed-forms-folder-"]').filter(visible); return f.length && f; });
      for (const f of folders) { await moveTo(f); await sleep(800); }
      await press(od('signed-forms-view-list'), { after: 2600 });
      await press(od('signed-forms-view-folders'), { after: 1200 });
      const health = await waitFor(() => all('[data-od-id^="signed-forms-nav-"]').find((b) => /הצהרת בריאות/.test(b.textContent)));
      await press(health, { after: 2000 });
      for (const r of all('[data-od-id^="signed-form-open-"]').filter(visible).slice(0, 3)) { await moveTo(r); await sleep(450); }
      await press(od('signed-forms-filter-toggle'), { after: 1100 });
      const who = od('signed-forms-practitioner');
      await choose(who, 'ד"ר יואב שגיא');
      await sleep(2000);
      await typeInto(od('signed-forms-search'), 'דנה', 170);
      await sleep(2200);
      // One form, as it was signed.
      // It opens in a tab of its own; here, in this one, so the film follows.
      const one = await waitFor(() => all('[data-od-id^="signed-form-open-"]').find(visible));
      one.removeAttribute('target');
      await press(one, { after: 2000 });
      const page = document.scrollingElement;
      const stamp = await waitFor(() => all('dt').find((e) => visible(e) && e.textContent.trim() === 'נחתם'));
      const end = Math.min(page.scrollTop + stamp.getBoundingClientRect().top - innerHeight * 0.6, page.scrollHeight - page.clientHeight);
      while (page.scrollTop < end - 10) {
        const was = page.scrollTop;
        await glide(page, Math.min(320, end - page.scrollTop), 1300);
        if (page.scrollTop <= was + 1) break;
      }
      await moveTo(stamp, 0, -40);
      await sleep(2600);
      // Back to the folder: choose them all, out as one print or PDF.
      history.back();
      await sleep(2000);
      const every = await waitFor(() => od('signed-forms-select-page'));
      await press(every.closest('label') || every, { after: 1400 });
      const app = all('*').find((e) => e.__vue_app__).__vue_app__;
      window.open = (href) => { app.config.globalProperties.$router.push(href.replace(location.origin, '')); return null; };
      await press(od('signed-forms-export'), { after: 2600 });
      await glide(document.scrollingElement, 520, 1800);
      await glide(document.scrollingElement, 900, 2200);
      await sleep(1600);
    },
    // A signed health statement, read down to the signature.
    async signed() {
      await sleep(1000);
      await say('הצהרת בריאות שהמטופלת מילאה בטלפון', 1800);
      const page = document.scrollingElement;
      const stamp = await waitFor(() => all('main *, body *').filter((e) => e.tagName === 'DT' && e.textContent.trim() === 'נחתם')[0]);
      const end = page.scrollTop + stamp.getBoundingClientRect().top - innerHeight * 0.62;
      const bottom = page.scrollHeight - page.clientHeight;
      while (page.scrollTop < Math.min(end, bottom) - 10) {
        const was = page.scrollTop;
        await glide(page, Math.min(300, Math.min(end, bottom) - page.scrollTop), 1500);
        if (page.scrollTop <= was + 1) break;
      }
      await say('חתומה, עם התאריך והשעה', 300);
      await moveTo(stamp, 0, -40);
      await sleep(3400);
    },
    // The appointment reminder switched on, then the form request rule.
    async automations() {
      await sleep(1000);
      const toggle = await waitFor(() => all('main [role="switch"], main button[aria-checked]').find(visible));
      await say('תזכורת לפני כל פגישה, בלחיצה אחת', 1200);
      await moveTo(toggle);
      await sleep(600);
      await press(toggle, { after: 1800 });
      const when = await waitFor(() => all('main select').find(visible));
      await say('בוחרים מתי היא יוצאת', 900);
      await choose(when, 'יום לפני הפגישה');
      await sleep(2200);
      const sms = all('main *').find((e) => e.children.length === 0 && /^שלום דנה, תזכורת/.test(e.textContent.trim()));
      await say('ככה היא מגיעה לטלפון של המטופל', 400);
      if (sms) await moveTo(sms, 0, 30);
      await sleep(3800);
      const wording = all('main a, main button').find((e) => visible(e) && e.textContent.trim() === 'עריכת נוסח ההודעה');
      await say('ואת הנוסח אפשר לכתוב במילים שלכם', 400);
      if (wording) await moveTo(wording, 0, 14);
      await sleep(2600);
      await say('', 300);
      await press(await waitFor(() => exact('אוטומציות', 'a, [role="tab"], button')), { after: 1400 });
      await say('טופס לפני הפגישה: נשלח לבד, 3 ימים לפני', 400);
      const days = all('main input').find((e) => visible(e) && e.value === '3');
      if (days) await moveTo(days, 0, 16);
      await sleep(2800);
      const ask = all('main *').find((e) => e.children.length === 0 && /^שלום דנה, לקראת/.test(e.textContent.trim()));
      await say('עם קישור לטופס, למילוי בטלפון', 300);
      if (ask) await moveTo(ask, 0, 24);
      await sleep(3200);
      await say('ועוד אוטומציות: הזמנה לחזור, סדרת טיפולים', 300);
      await press(await waitFor(() => all('button').find((e) => visible(e) && e.textContent.trim().includes('אוטומציה חדשה'))), { after: 1500 });
      const dialog = await waitFor(openDialog);
      const cards = ['חזרה לטיפול', 'סדרת טיפולים', 'טופס לפני או אחרי פגישה']
        .map((t) => all('button, label, [role="radio"]', dialog).find((e) => visible(e) && e.textContent.trim().startsWith(t))).filter(Boolean);
      for (const card of cards) { await moveTo(card, 0, 10); await sleep(1100); }
      await sleep(1600);
      await say('', 200);
      await press(await waitFor(() => all('button', openDialog() || document).find((e) => visible(e) && e.textContent.trim() === 'ביטול')), { after: 1400 });
    },
    // Orli on the clinic's phone line and in the site's chat, as the team
    // reads it afterwards: every call and chat written out.
    async inbox() {
      const row = (text) => all('main button').find((b) => visible(b) && b.getBoundingClientRect().left > innerWidth * 0.5 && b.innerText.includes(text));
      const thread = () => document.querySelector('.inbox-page') || document.scrollingElement;
      const toTop = () => scrollTo(thread(), 0, 900);
      // A callback request: who, why, the whole call; answered and marked handled.
      const request = await waitFor(() => row('רינה מזרחי'));
      await sleep(1400);
      await moveTo(request, -40, 0);
      await sleep(1200);
      const reason = leaf('סיבת הפנייה');
      if (reason) { await moveTo(reason, -160, 18); await sleep(1800); }
      await glide(thread(), 320, 2000);
      await sleep(900);
      await toTop();
      const note = all('main textarea').find(visible);
      if (note) await typeInto(note, 'חזרנו אליה, נקבעה שיחה עם ד"ר אדר', 70);
      await sleep(700);
      await press(await waitFor(() => mainButton('סימון כטופל')), { after: 2600 });
      // Every call to the clinic's line, how it ended, and the words.
      await press(await waitFor(() => exact('טלפון', '[role="tab"], a, button')), { after: 1800 });
      for (const label of ['נקבעה פגישה', 'נענתה', 'ניתקו']) { const r = row(label); if (r) await moveTo(r, -60, 0); await sleep(350); }
      await press(row('נקבעה פגישה'), { after: 1600 });
      await glide(thread(), 260, 2200);
      await glide(thread(), 400, 2600);
      await sleep(1200);
      await toTop();
      // And every chat on the site.
      await press(await waitFor(() => exact('צ׳אט', '[role="tab"], a, button')), { after: 1400 });
      const chat = await waitFor(() => all('main button').find((b) => visible(b) && b.getBoundingClientRect().left > innerWidth * 0.5 && /נקבעה פגישה/.test(b.innerText) && /הודעות/.test(b.innerText)));
      await press(chat, { after: 1500 });
      await glide(thread(), 420, 2400);
      await glide(thread(), 520, 2600);
      await glide(thread(), 600, 2600);
      await glide(thread(), 900, 2600);
      await sleep(1600);
    },
    // The clinic's own look: colors and font in the booking window, live;
    // then every message's wording.
    async look() {
      await sleep(1600);
      for (const preset of ['חמים', 'ורוד', 'ירוק']) {
        const b = all('main button, main label').find((e) => visible(e) && e.textContent.trim() === preset);
        if (b) await press(b, { after: 1700 });
      }
      const font = all('main select').find(visible);
      if (font) { await choose(font, 'Rubik'); await sleep(2000); await choose(font, 'Heebo'); await sleep(800); }
      const back = all('main button, main label').find((e) => visible(e) && e.textContent.trim() === 'ברירת מחדל');
      if (back) await press(back, { after: 1600 });
      const place = mainButton('מיקום הכפתור באתר');
      if (place) await press(place, { after: 2600 });
      await press(await waitFor(() => exact('תבניות הודעות', 'a, button')), { after: 2000 });
      for (const t of ['מייל אישור פגישה', 'תזכורת לפגישה', 'חזרה לטיפול: הזמנה לקבוע שוב']) {
        const b = all('main button, main a, main li').find((e) => visible(e) && e.textContent.trim() === t);
        if (b) await press(b, { after: 2200 });
      }
      await sleep(1200);
    },
    // New bookings arrive in the bell.
    async bell() {
      await sleep(1600);
      const bell = await waitFor(() => all('button').find((b) => (b.getAttribute('aria-label') || '').includes('התראות')));
      await press(bell, { after: 2000 });
      // New bookings and a callback request, each with who and when.
      const items = await waitFor(() => { const b = all('[role="dialog"] button').filter((e) => visible(e) && e.textContent.trim().length > 6); return b.length && b; });
      for (const it of items.slice(0, 4)) { await moveTo(it, -40, 0); await sleep(700); }
      await sleep(900);
      // A new booking opens in the calendar, marked; then its details.
      const fresh = items.find((e) => /^פגישה חדשה:/.test(e.textContent.trim())) || items[0];
      const name = fresh.textContent.trim().replace(/^פגישה חדשה:\s*/, '').split(/\s/).slice(0, 2).join(' ');
      await press(fresh, { after: 2400 });
      const event = await waitFor(() => all('.fc-event').find((e) => visible(e) && e.textContent.replace(/\s+/g, ' ').includes(name)));
      await press(event, { after: 4400 });
    },


    // A clinic's own website: the visitor clicks the booking button, the
    // view closes in on the booking window, and the booking runs to the end.
    async site() {
      const frame = () => document.querySelector('[data-optima-booking-panel] iframe');
      const doc = () => frame() && frame().contentDocument;
      const seen = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      const inFrame = (text) => { const d = doc(); return d && [...d.querySelectorAll('button, a, [role="option"], label')].find((b) => seen(b) && ((b.getAttribute('aria-label') || '') + ' ' + b.textContent).replace(/\s+/g, ' ').includes(text)); };
      await sleep(2400);
      await moveTo(document.querySelector('h1'), -60, 0);
      await sleep(900);
      await moveTo(document.querySelector('.tags'));
      await sleep(900);
      const launcher = await waitFor(() => document.querySelector('[data-optima-booking-launcher]'));
      await moveTo(launcher);
      await sleep(500);
      await press(launcher, { after: 600 });
      await waitFor(() => inFrame('ד"ר יואב שגיא'), 10000);
      await sleep(900);
      // Close in on the booking window: the box from y=120 to y=720 fills the frame.
      const zoom = 800 / 600;
      document.body.style.transformOrigin = `0px ${120 * zoom / (zoom - 1)}px`;
      document.body.style.transition = 'transform 1.8s cubic-bezier(.45,0,.2,1)';
      document.body.style.transform = `scale(${zoom})`;
      await sleep(2300);
      await press(await waitFor(() => inFrame('ד"ר יואב שגיא')), { after: 1900 });
      await press(await waitFor(() => inFrame('ניקוי אבנית')), { after: 2100 });
      await press(await waitFor(() => inFrame('חודש הבא')), { after: 1500 });
      await press(await waitFor(() => inFrame(window.__day || '7 בדצמבר')), { after: 1900 });
      const times = await waitFor(() => { const d = doc(); const t = d && [...d.querySelectorAll('button')].filter((b) => seen(b) && /^\d{1,2}:\d{2}$/.test(b.textContent.trim()) && !b.disabled); return t && t.length ? t : null; });
      await press(times[Math.min(1, times.length - 1)], { after: 2200 });
      await press(await waitFor(() => inFrame('שליחת קוד')), { after: 2600 });
      await press(await waitFor(() => inFrame('המשך')), { after: 2600 });
      await press(await waitFor(() => inFrame('קביעת פגישה')), { after: 600 });
      await waitFor(() => /נקבעה/.test(doc().body.innerText), 10000);
      await sleep(4600);
    },
    // The same, on a phone: the clinic's site, its booking button tapped,
    // and the booking run to the end in the window that opens.
    async sitePhone() {
      const frame = () => document.querySelector('[data-optima-booking-panel] iframe');
      const doc = () => frame() && frame().contentDocument;
      const seen = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
      const inFrame = (text, sel = 'button, a, [role="option"], label') => { const d = doc(); return d && [...d.querySelectorAll(sel)].find((b) => seen(b) && !b.disabled && ((b.getAttribute('aria-label') || '') + ' ' + b.textContent).replace(/\s+/g, ' ').includes(text)); };
      await sleep(2600);
      await glide(document.scrollingElement, 70, 1200);
      await sleep(700);
      await glide(document.scrollingElement, -70, 900);
      await sleep(500);
      const launcher = await waitFor(() => document.querySelector('[data-optima-booking-launcher]'));
      await press(launcher, { after: 600 });
      await waitFor(() => inFrame('ד"ר יואב שגיא'), 10000);
      await sleep(1500);
      await press(await waitFor(() => inFrame('ד"ר יואב שגיא')), { after: 1900 });
      await press(await waitFor(() => inFrame('ניקוי אבנית')), { after: 2100 });
      await press(await waitFor(() => inFrame('חודש הבא')), { after: 1500 });
      const day = await waitFor(() => inFrame(window.__day || '9 בדצמבר', 'button'));
      await press(day, { after: 1900 });
      const times = await waitFor(() => { const d = doc(); const t = d && [...d.querySelectorAll('button')].filter((b) => seen(b) && /^\d{1,2}:\d{2}$/.test(b.textContent.trim()) && !b.disabled); return t && t.length ? t : null; });
      await press(times[Math.min(1, times.length - 1)], { after: 2200 });
      await press(await waitFor(() => inFrame('שליחת קוד')), { after: 2600 });
      await press(await waitFor(() => inFrame('המשך')), { after: 2600 });
      await press(await waitFor(() => inFrame('קביעת פגישה')), { after: 600 });
      await waitFor(() => /נקבעה/.test(doc().body.innerText), 10000);
      await sleep(4600);
    },
    // The booking widget on a phone, start to finish (the demo clinic
    // prefills the patient and the code).
    async widget() {
      await sleep(1800);
      await press(await waitFor(() => named('ד"ר יואב שגיא', 'button')), { after: 1900 });
      await press(await waitFor(() => named('ניקוי אבנית', 'button')), { after: 2100 });
      await press(await waitFor(() => named('חודש הבא', 'button')), { after: 1500 });
      await press(await waitFor(() => named(window.__day || '2 בדצמבר', 'button')), { after: 1900 });
      await press(await waitFor(() => named(window.__time || '14:30', 'button')), { after: 2200 });
      await press(await waitFor(() => named('שליחת קוד', 'button')), { after: 2600 });
      await press(await waitFor(() => named('המשך', 'button')), { after: 2600 });
      await press(await waitFor(() => named('קביעת פגישה', 'button')), { after: 600 });
      await waitFor(() => /נקבעה/.test(document.body.innerText), 10000);
      await sleep(4600);
    },
    // The health statement the text's link opens: every answer "no", the
    // declaration ticked, signed with a finger, sent.
    async form() {
      await sleep(1500);
      const noes = all('label').filter((l) => l.textContent.trim() === 'לא' && visible(l));
      for (const [i, no] of noes.entries()) {
        await bringIntoView(no, 0.55);
        await press(no, { after: i < 2 ? 800 : 380 });
      }
      const tick = all('input[type="checkbox"]').map((c) => c.closest('label') || c).find(visible);
      if (tick) { await bringIntoView(tick, 0.4); await press(tick, { after: 400 }); }
      const pad = all('canvas').find(visible);
      await bringIntoView(pad, 0.35);
      await sign(pad);
      const send = named('שליחת הטופס', 'button');
      await bringIntoView(send, 0.5);
      await press(send, { after: 400 });
      await waitFor(() => /הטופס נשלח/.test(document.body.innerText), 10000);
      await scrollTo(document.scrollingElement, 0, 600);
      await sleep(4200);
    },
    // The chat on the clinic's site, on a phone: a question answered, free
    // times, and the booking made inside the conversation. Orli's own words
    // come from agent-script.json (the fake model); every booking step after
    // the chosen time is the product's own.
    async chat() {
      const box = await waitFor(() => all('input').find(visible));
      await waitFor(() => /העוזרת של/.test(document.body.innerText));
      await sleep(2200);
      const sendButton = () => all('button').find((b) => visible(b) && (b.innerText.trim() || b.getAttribute('aria-label') || '') === 'שליחה');
      async function ask(text, until, hold, gap = 85) {
        await typeInto(box, text, gap);
        await sleep(350);
        await press(sendButton(), { after: 300 });
        await waitFor(() => until.test(document.body.innerText), 15000);
        await sleep(hold);
      }
      await ask('מה כולל ייעוץ ראשוני?', /תוכנית טיפול מסודרת/, 4200);
      await ask('כן, ביום רביעי אחר הצהריים', /איזה זמן מתאים/, 3600);
      await ask('16:30 מתאים לי', /לאיזה אימייל/, 2000);
      await ask('noa.sharon@example.com', /מה הקוד/, 1600, 45);
      await ask('123456', /השם המלא/, 1200, 120);
      await ask('נועה שרון', /הטלפון הנייד/, 1200);
      await ask('050-0012477', /לאשר\?/, 2600, 90);
      await ask('כן', /הפגישה נקבעה/, 4200);
    },
  };

  const name = window.__clip;
  if (!clips[name]) return 'unknown clip ' + name;
  const t0 = Date.now();
  try { await clips[name](); } catch (e) { return 'failed: ' + e.message; }
  return name + ' done in ' + Math.round((Date.now() - t0) / 100) / 10 + 's';
}
