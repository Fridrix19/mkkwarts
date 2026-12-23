(function () {
  'use strict';
  const { menu, toast, esc, viewer } = window.UI;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const num = (v, d = 0) => Number(v || 0).toLocaleString('ru-RU', { maximumFractionDigits: d });
  const clone = x => JSON.parse(JSON.stringify(x == null ? null : x));
  const main = $('#main');
  let S = null, SCHEMA = null, COLORS = [], LEADS = [], tab = location.hash.slice(1), dirty = false;

  /* ---------- сервер ---------- */
  async function api(a, body) {
    const r = await fetch('api.php?a=' + a, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF': window.CSRF }, body: JSON.stringify(body || {}) });
    if (r.status === 401) { dirty = false; location.reload(); throw new Error('Нужно войти'); }
    const j = await r.json().catch(() => ({ ok: false, error: 'Ошибка сервера' }));
    if (!j.ok) throw new Error(j.error || 'Ошибка');
    return j;
  }
  const saveSection = (section, data) => api('save_settings', { section, data });
  async function post(action, fields) {
    const fd = new FormData(); Object.entries(fields).forEach(([k, v]) => fd.append(k, v));
    const r = await fetch('api.php?a=' + action, { method: 'POST', headers: { 'X-CSRF': window.CSRF }, body: fd });
    const j = await r.json().catch(() => ({ ok: false, error: 'Файл слишком большой для этого хостинга' })); if (!j.ok) throw new Error(j.error); return j;
  }
  /** Фото с телефона весит 5–10 МБ: уменьшаем до 1800 px прямо в браузере, чтобы сайт открывался быстро. */
  async function shrink(file) {
    if (file.type === 'image/gif') return file;
    let bmp; try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { throw new Error('Не удалось открыть «' + file.name + '». Нужна картинка JPG, PNG или WEBP'); }
    const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
    if (k === 1 && file.size < 400000 && /webp|jpeg|png/.test(file.type)) return file;
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = t => new Promise(r => c.toBlob(r, t, 0.84));
    let b = await blob('image/webp'); if (!b || b.type !== 'image/webp') b = await blob(file.type === 'image/png' ? 'image/png' : 'image/jpeg');
    return b;
  }
  const upload = async file => (await post('upload', { file: await shrink(file) })).path;
  async function uploadVideo(file, progress) {
    if (file.size > 60 * 1048576) throw new Error('Видео больше 60 МБ. Сожмите его или обрежьте');
    const id = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join(''), step = 1500000;
    let j; for (let o = 0; o < file.size; o += step) { j = await post('upload_video', { id, offset: o, last: o + step >= file.size ? 1 : '', file: file.slice(o, o + step) }); progress(Math.min(100, Math.round((o + step) / file.size * 100))); }
    return j.path;
  }
  async function save(fn, btn) {
    btn.disabled = true;
    try { await fn(); setDirty(false); toast('Сохранено. Изменения уже на сайте'); } catch (e) { toast(e.message, true); } finally { btn.disabled = false; }
  }
  const img = p => p ? (/^https?:/.test(p) ? p : '../' + p) : '';
  function setDirty(v) { dirty = v; document.body.classList.toggle('is-dirty', v); }
  const touch = () => setDirty(true);
  window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  main.addEventListener('input', e => { if (!e.target.closest('[data-quiet]')) touch(); });

  /** Свой вопрос вместо системного окна браузера. */
  function ask(text, ok = 'Удалить', danger = true) {
    return new Promise(res => {
      const d = document.createElement('dialog'); d.className = 'dlg dlg--ask';
      d.innerHTML = `<div class="dlg__in"><p>${esc(text)}</p><div class="dlg__btns"><button class="btn btn--ghost" data-no>Отмена</button><button class="btn${danger ? ' btn--danger' : ''}" data-yes>${esc(ok)}</button></div></div>`;
      document.body.appendChild(d); let yes = false;
      $('[data-yes]', d).addEventListener('click', () => { yes = true; d.close(); }); $('[data-no]', d).addEventListener('click', () => d.close());
      d.addEventListener('close', () => { d.remove(); res(yes); }); d.showModal();
    });
  }

  /* ---------- разделы ---------- */
  const TABS = { leads: 'Заявки', home: 'Главный экран', ads: 'Баннеры и акции', pricing: 'Цены и объёмы', calc: 'Калькулятор', colors: 'Цвета', series: 'Серии и градиенты', photos: 'Фото и видео', texts: 'Все надписи', about: 'О компании', company: 'Контакты и ИП', notify: 'Куда слать заявки', account: 'Пароль' };
  async function load() {
    const j = await api('state');
    S = j.settings; COLORS = j.colors; LEADS = j.leads.slice().sort((a, b) => b.num - a.num); SCHEMA = j.schema;
    ['texts', 'media', 'sections'].forEach(k => { if (!S[k] || Array.isArray(S[k])) S[k] = {}; });
    ['relief', 'gallery', 'banners', 'promos', 'advantages', 'steps'].forEach(k => { S[k] = S[k] || []; }); S.requisites = S.requisites || {};
    badge(); render();
  }
  const badge = () => { const n = LEADS.filter(l => l.status === 'new').length; $$('.newCount').forEach(e => { e.textContent = n || ''; }); };
  async function setTab(t) {
    if (dirty && !await ask('Есть несохранённые изменения. Уйти без сохранения?', 'Уйти')) return;
    if (dirty) { setDirty(false); tab = t; history.replaceState(null, '', '#' + t); await load(); } else { tab = t; history.replaceState(null, '', '#' + t); render(); }
    window.scrollTo(0, 0);
  }
  $('#tabs').innerHTML = Object.entries(TABS).map(([k, v]) => `<button data-tab="${k}">${v}${k === 'leads' ? '<span class="badge newCount"></span>' : ''}</button>`).join('');
  $$('#tabs button').forEach(b => b.addEventListener('click', () => setTab(b.dataset.tab)));
  $('#tabMenu').addEventListener('click', e => menu(e.currentTarget, Object.entries(TABS).map(([k, v]) => ({ label: v, value: k, on: k === tab })), it => setTab(it.value), { title: 'Раздел' }));
  $$('.logout').forEach(b => b.addEventListener('click', async () => { if (dirty && !await ask('Есть несохранённые изменения. Выйти без сохранения?', 'Выйти')) return; setDirty(false); await api('logout'); location.reload(); }));

  function render() {
    if (!TABS[tab]) tab = 'leads';
    $$('#tabs button').forEach(b => b.classList.toggle('is-on', b.dataset.tab === tab));
    $('#tabName').textContent = TABS[tab];
    ({ leads, home, ads, pricing, calc, colors, series, photos, texts, about, company, notify, account })[tab]();
  }

  /* ---------- кусочки форм ---------- */
  const head = (title, extra = '', saveBtn = true) => `<div class="head"><h1>${title}</h1><div class="row">${extra}${saveBtn ? '<button class="btn" id="save">Сохранить</button>' : ''}</div></div>`;
  const onSave = fn => $('#save').addEventListener('click', e => save(async () => { await fn(); await load(); }, e.currentTarget));
  const field = (label, name, value, o = {}) => `<label class="input ${o.cls || ''}"><span>${label}${o.hint ? `<small>${o.hint}</small>` : ''}</span>${o.area
    ? `<textarea name="${name}" rows="${o.rows || 2}" placeholder="${esc(o.ph || '')}">${esc(value)}</textarea>`
    : `<input name="${name}" class="${o.secret ? 'secret' : ''}" type="${o.type || 'text'}" value="${esc(value)}" ${o.step ? `step="${o.step}"` : ''} ${o.min != null ? `min="${o.min}"` : ''} ${o.max != null ? `max="${o.max}"` : ''} placeholder="${esc(o.ph || '')}" ${o.attrs || ''}>`}</label>`;
  const selectF = (label, name, value, opts) => `<label class="input"><span>${label}</span><select name="${name}">${Object.entries(opts).map(([k, v]) => `<option value="${esc(k)}" ${k === String(value) ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>`;
  const toggle = (label, name, on) => `<label class="tog"><span>${label}</span><input type="checkbox" class="switch" name="${name}" ${on ? 'checked' : ''}></label>`;
  const val = (root, name) => { const el = $(`[name="${name}"]`, root); return el ? (el.type === 'checkbox' ? el.checked : el.value) : undefined; };
  /** Все поля внутри el пишут значения в obj по своему name. */
  const bind = (el, obj, after) => $$('[name]', el).forEach(i => i.addEventListener('input', () => { obj[i.name] = i.type === 'checkbox' ? i.checked : i.value; if (after) after(i.name); }));
  const tools = '<span class="grow"></span><button type="button" class="ico ico--up" data-up aria-label="Выше"></button><button type="button" class="ico ico--down" data-down aria-label="Ниже"></button><button type="button" class="ico ico--x" data-del aria-label="Удалить"></button>';

  /** Список карточек с перестановкой и удалением. */
  function cards(box, arr, o) {
    const draw = () => {
      box.innerHTML = arr.length ? '' : `<p class="empty">${o.empty}</p>`;
      arr.forEach((x, i) => {
        const el = document.createElement('div'); el.className = o.cls || 'card';
        el.innerHTML = o.top ? `<div class="card__top">${o.top(x)}${tools}</div>${o.body(x)}` : o.body(x) + `<div class="card__side">${tools}</div>`;
        bind(el, x); if (o.mount) o.mount(el, x, draw);
        const mv = d => { if (!arr[i + d]) return; arr.splice(i + d, 0, arr.splice(i, 1)[0]); touch(); draw(); };
        $('[data-up]', el).disabled = !i; $('[data-down]', el).disabled = i === arr.length - 1;
        $('[data-up]', el).addEventListener('click', () => mv(-1)); $('[data-down]', el).addEventListener('click', () => mv(1));
        $('[data-del]', el).addEventListener('click', async () => { const empty = !(x.title || x.text || x.name || x.image); if (empty || await ask(o.ask || 'Удалить этот пункт?')) { arr.splice(i, 1); touch(); draw(); } });
        box.appendChild(el);
      });
    };
    draw(); return draw;
  }
  const pairs = (box, arr, btn, ph = ['Заголовок', 'Текст'], icons = true) => {
    const draw = cards(box, arr, { cls: 'pair', empty: 'Пока пусто', body: x => `<div class="pair__f"><label class="input"><input name="title" value="${esc(x.title)}" placeholder="${ph[0]}" aria-label="${ph[0]}"></label><label class="input"><textarea name="text" rows="1" placeholder="${ph[1]}" aria-label="${ph[1]}">${esc(x.text)}</textarea></label></div>${icons ? selectF('Иконка', 'icon', x.icon || '', { '': 'Подобрать по словам', ...Object.fromEntries(Object.entries(SCHEMA.icons).map(([k, v]) => [k, v[0]])) }) : ''}` });
    btn.addEventListener('click', () => { arr.push({ title: '', text: '' }); touch(); draw(); const l = $$('[name=title]', box).pop(); if (l) l.focus(); });
  };

  /** Картинка или видео: загрузить, выбрать из имеющихся, убрать. def — исходный файл, к которому можно вернуться. */
  function picker(box, current, onChange, o = {}) {
    const video = o.type === 'video';
    const draw = p => {
      const shown = p || o.def || '';
      box.className = 'pickr' + (o.small ? ' pickr--s' : '');
      box.innerHTML = `<div class="pickr__v">${shown ? (video ? `<video src="${esc(img(shown))}" muted playsinline preload="metadata" controls></video>` : `<button type="button" data-zoom aria-label="Посмотреть"><img src="${esc(img(shown))}" alt="" loading="lazy"></button>`) : '<span class="muted">Нет картинки</span>'}</div>
        <div class="pickr__b"><label class="btn btn--sm btn--ghost">${shown ? 'Заменить' : 'Загрузить'}<input type="file" accept="${video ? 'video/mp4,video/webm' : 'image/*'}" class="vh"></label>
        ${video ? '' : '<button type="button" class="btn btn--sm btn--ghost" data-lib>Выбрать</button>'}
        ${p && p !== o.def && !o.small ? `<button type="button" class="link" data-rm>${o.def ? 'Вернуть исходное' : 'Убрать'}</button>` : ''}</div>`;
      const set = v => { onChange(v); draw(v); touch(); };
      $('input', box).addEventListener('change', async e => {
        const f = e.target.files[0], l = e.target.parentNode; if (!f) return; l.classList.add('is-busy'); l.firstChild.textContent = 'Загружаем…';
        try { set(video ? await uploadVideo(f, n => { l.firstChild.textContent = `Загружаем ${n}%`; }) : await upload(f)); } catch (err) { toast(err.message, true); draw(p); }
      });
      const on = (s, fn) => { const b = $(s, box); if (b) b.addEventListener('click', fn); };
      on('[data-rm]', () => set('')); on('[data-lib]', async () => { const v = await library(); if (v) set(v); });
      on('[data-zoom]', () => viewer([{ src: img(shown), text: '' }], 0));
    };
    draw(current);
  }
  function library() {
    return new Promise(async res => {
      let list; try { list = (await api('images')).images; } catch (e) { toast(e.message, true); return res(''); }
      const d = document.createElement('dialog'); d.className = 'dlg'; let pick = '';
      d.innerHTML = `<div class="dlg__in"><button type="button" class="modal__close" aria-label="Закрыть"></button><h2>Картинки на сайте</h2><div class="lib">${list.map((p, i) => `<button type="button" data-i="${i}"><img src="${esc(img(p))}" alt="" loading="lazy"></button>`).join('')}</div></div>`;
      document.body.appendChild(d);
      d.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) pick = list[+b.dataset.i]; if (b || e.target === d || e.target.closest('.modal__close')) d.close(); });
      d.addEventListener('close', () => { d.remove(); res(pick); }); d.showModal();
    });
  }
  /** Куда ведёт кнопка: готовый блок сайта или своя ссылка. */
  const PLACES = { '#calc': 'Калькулятор', '#try': '3D-дом', '#brick': '3D-кирпич', '#catalog': 'Каталог цветов', '#prices': 'Цены', '#contacts': 'Контакты и форма', 'about.php': 'Страница «О компании»' };
  const linkF = x => { const own = x.link && !PLACES[x.link]; return selectF('Куда ведёт кнопка', 'linkSel', own ? 'own' : x.link || '#calc', { ...PLACES, own: 'Своя ссылка' }) + `<div data-own ${own ? '' : 'hidden'}>${field('Своя ссылка', 'linkOwn', own ? x.link : '', { ph: 'https://…' })}</div>`; };
  const linkBind = (el, x) => {
    const s = $('[name=linkSel]', el), o = $('[name=linkOwn]', el);
    const f = () => { const own = s.value === 'own'; $('[data-own]', el).hidden = !own; x.link = own ? o.value : s.value; };
    s.addEventListener('input', f); o.addEventListener('input', f); if (!x.link) x.link = '#calc';
  };

  /* ---------- главный экран ---------- */
  function mediaFields(box, keys, data) {
    SCHEMA.media.filter(m => keys.includes(m.key)).forEach(m => {
      const w = document.createElement('div'); w.className = 'field'; w.innerHTML = `<span class="field__label">${esc(m.label)}</span><div></div>`; box.appendChild(w);
      picker(w.lastChild, S.media[m.key] || '', v => { data[m.key] = v; }, { type: m.type, def: m.def });
    });
  }
  const textField = f => field(esc(f.label), f.key, S.texts[f.key] || f.def, { area: f.area });
  function home() {
    const hero = clone(S.hero), media = {}, tx = {}, sec = {};
    const T = SCHEMA.texts['Первый экран'];
    main.innerHTML = head('Главный экран') + `
      <div class="card" id="h1c"><h3>Первое, что видит клиент</h3>${field('Заголовок', 'title', hero.title)}${field('Текст', 'text', hero.text, { area: true })}</div>
      <div class="card" id="h2c"><h3>Кнопки и подписи</h3><div class="grid">${T.map(textField).join('')}</div></div>
      <div class="card"><h3>Фото первого экрана</h3><div class="grid grid--media" id="hm"></div></div>
      <div class="card" id="hs"><h3>Какие блоки показывать на главной</h3><p class="muted">Выключенный блок пропадает с сайта, но его настройки сохраняются.</p><div class="grid">${Object.entries(SCHEMA.sections).map(([k, v]) => toggle(esc(v), k, S.sections[k] !== false)).join('')}</div></div>`;
    bind($('#h1c'), hero); bind($('#h2c'), tx); bind($('#hs'), sec); mediaFields($('#hm'), ['hero_1', 'hero_2', 'hero_3'], media);
    onSave(() => saveSection('content', { hero, texts: tx, media, sections: sec }));
  }

  /* ---------- баннеры и акции ---------- */
  function ads() {
    const ban = clone(S.banners), pr = clone(S.promos);
    main.innerHTML = head('Баннеры и акции') + `
      <div class="sub"><h2>Рекламные баннеры</h2><button class="btn btn--sm btn--ghost" id="addB">Добавить баннер</button></div>
      <p class="muted">Стоят между блоками главной страницы. Можно сделать несколько и включать по очереди.</p><div id="bl"></div>
      <div class="sub"><h2>Акции</h2><button class="btn btn--sm btn--ghost" id="addP">Добавить акцию</button></div>
      <p class="muted">Большой блок под первым экраном. Первая акция показывается ещё и в полосе над шапкой, остальные листаются.</p><div id="pl"></div>`;
    const common = x => `${field('Заголовок', 'title', x.title, { ph: 'Скидка 15% на все цвета' })}${field('Текст', 'text', x.text, { area: true })}
      <div class="grid">${field('Метка', 'badge', x.badge, { ph: 'Акция' })}${field('Показывать до', 'until', x.until, { type: 'date', hint: 'потом скроется сам' })}${field('Текст кнопки', 'button', x.button, { ph: 'Рассчитать фасад' })}${linkF(x)}</div>
      <div class="field"><span class="field__label">Картинка <small>необязательно</small></span><div data-img></div></div>`;
    const mount = (el, x) => { linkBind(el, x); picker($('[data-img]', el), x.image, v => { x.image = v; }); };
    const top = x => toggle('Показывать', 'active', x.active);
    const dB = cards($('#bl'), ban, { empty: 'Баннеров нет', ask: 'Удалить баннер?', top, body: x => selectF('Место на странице', 'place', x.place, SCHEMA.places) + common(x), mount });
    const dP = cards($('#pl'), pr, { empty: 'Акций нет', ask: 'Удалить акцию?', top, body: common, mount });
    const blank = { id: '', active: true, badge: 'Акция', title: '', text: '', until: '', button: 'Рассчитать', link: '#calc', image: '' };
    $('#addB').addEventListener('click', () => { ban.unshift({ ...blank, place: 'top' }); touch(); dB(); });
    $('#addP').addEventListener('click', () => { pr.unshift({ ...blank }); touch(); dP(); });
    onSave(async () => { await saveSection('banners', ban); await saveSection('promos', pr); });
  }

  /* ---------- цены ---------- */
  function pricing() {
    const p = clone(S.pricing), tiers = p.tiers;
    main.innerHTML = head('Цены и объёмы') + `
      <div class="card">${toggle('Действуют акционные цены', 'use_promo', p.use_promo)}
        <p class="muted">Включено: клиент платит цену «по акции», обычная показана зачёркнутой. Выключено: только обычные цены.</p>
        <div class="tiers"><div class="tiers__h"><span>Объём от, м²</span><span>По акции, ₽/м²</span><span>Обычная, ₽/м²</span></div><div id="tb"></div></div>
        <button class="btn btn--sm btn--ghost" id="addt">Добавить объём</button>
        <p class="muted">Цена действует от указанного объёма до следующего. Например, строки «3,5» и «10» дают цену для 3,5–9,9 м².</p></div>
      <div class="card grid">
        ${field('Минимальный заказ одного цвета, м²', 'min_m2', p.min_m2, { type: 'number', step: '0.5', min: 0 })}
        ${field('Доплата за градиент, ₽/м²', 'gradient_surcharge', p.gradient_surcharge, { type: 'number', step: '10', min: 0, hint: 'за каждый цвет' })}
        ${selectF('Скидку от объёма считать', 'tier_by', p.tier_by, { total: 'По всему заказу', each: 'По каждому цвету отдельно' })}</div>`;
    const tb = $('#tb');
    const draw = () => {
      tb.innerHTML = tiers.map((t, i) => `<div class="tier" data-i="${i}">${[['from', 'Объём от, м²', '0.5'], ['promo', 'По акции, ₽/м²', '10'], ['regular', 'Обычная, ₽/м²', '10']].map(([k, l, st]) => `<label class="input"><span>${l}</span><input type="number" min="0" step="${st}" data-k="${k}" value="${t[k]}"></label>`).join('')}<button class="ico ico--x" data-del aria-label="Удалить"></button></div>`).join('');
      $$('.tier', tb).forEach(r => {
        const i = +r.dataset.i;
        $$('[data-k]', r).forEach(inp => inp.addEventListener('input', () => { tiers[i][inp.dataset.k] = parseFloat(inp.value) || 0; }));
        $('[data-del]', r).addEventListener('click', () => { if (tiers.length < 2) return toast('Нужна хотя бы одна цена', true); tiers.splice(i, 1); touch(); draw(); });
      });
    };
    draw(); bind(main, p);
    $('#addt').addEventListener('click', () => { const l = tiers[tiers.length - 1]; tiers.push({ from: l.from * 2 || 10, promo: l.promo, regular: l.regular }); touch(); draw(); });
    onSave(() => saveSection('pricing', p));
  }

  /* ---------- калькулятор ---------- */
  function calc() {
    const c = clone(S.calc), T = SCHEMA.texts['Калькулятор'].concat(SCHEMA.texts['3D-дом']), tx = {};
    c.waste_percent = S.pricing.waste_percent;
    const names = { window: 'Окно', door: 'Дверь', panoramic: 'Панорамное окно', gate: 'Ворота' };
    const n = (l, k, v, min, max, step = '0.5') => field(l, k, v, { type: 'number', step, min, max });
    main.innerHTML = head('Калькулятор') + `
      <div class="card" id="c1"><h3>Дом, который клиент видит сначала</h3><div class="grid">${n('Длина, м', 'L', c.L, 2, 60)}${n('Ширина, м', 'W', c.W, 2, 60)}${n('Высота стен, м', 'H', c.H, 2, 15, '0.1')}${n('Высота фронтона, м', 'roofH', c.roofH, 0, 10, '0.1')}</div>${toggle('Считать фронтоны', 'gables', c.gables)}</div>
      <div class="card" id="c2"><h3>Запас на подрезку</h3><div class="grid">${n('Обычный запас, %', 'waste_percent', c.waste_percent, 0, 50, '1')}${n('Наибольший запас, %', 'waste_max', c.waste_max, 1, 50, '1')}</div></div>
      <div class="card" id="c3"><h3>Размеры окон и дверей</h3><p class="muted">С такими размерами они появляются на доме. Клиент может их поменять.</p><div class="grid">${Object.entries(names).map(([k, l]) => `<div class="duo" data-t="${k}"><b>${l}</b><div>${n('Ширина, м', 'w', c.types[k].w, 0.3, 8, '0.1')}${n('Высота, м', 'h', c.types[k].h, 0.3, 5, '0.1')}</div></div>`).join('')}</div></div>
      <div class="card"><h3>Цвета швов</h3><div id="ml"></div><button class="btn btn--sm btn--ghost" id="addm">Добавить цвет шва</button></div>
      <div class="card" id="c4"><h3>Надписи калькулятора и 3D-дома</h3><div class="grid">${T.map(textField).join('')}</div></div>
      <p class="muted">Цены, минимальный заказ и скидки за объём меняются в разделе «Цены и объёмы», площадь листа — в «Сериях».</p>`;
    bind($('#c1'), c); bind($('#c2'), c); bind($('#c4'), tx); $$('[data-t]').forEach(el => bind(el, c.types[el.dataset.t]));
    const d = cards($('#ml'), c.mortars, { cls: 'swatch', empty: 'Нет цветов', body: x => `<input type="color" name="color" value="${esc(x.color)}" aria-label="Цвет"><label class="input"><input name="name" value="${esc(x.name)}" placeholder="Название" aria-label="Название"></label>` });
    $('#addm').addEventListener('click', () => { c.mortars.push({ name: 'Новый', color: '#b8b2a8' }); touch(); d(); });
    onSave(async () => { await saveSection('calc', c); await saveSection('content', { texts: tx }); });
  }

  /* ---------- фото и видео ---------- */
  function photos() {
    const media = {}, rel = clone(S.relief), gal = clone(S.gallery);
    main.innerHTML = head('Фото и видео') + `
      <p class="muted">Большие фото с телефона сайт уменьшит сам. Видео — MP4 до 60 МБ.</p>
      <div class="card"><h3>Рельеф крупно</h3><div class="shots" id="rl"></div><label class="btn btn--sm btn--ghost">Добавить фото<input type="file" accept="image/*" multiple class="vh" id="addR"></label></div>
      <div class="card"><h3>Офис, образцы и материал</h3><div class="shots" id="gl"></div><label class="btn btn--sm btn--ghost">Добавить фото<input type="file" accept="image/*" multiple class="vh" id="addG"></label></div>
      <div class="card"><h3>Остальные картинки и видео</h3><div class="grid grid--media" id="mm"></div></div>`;
    const list = (box, arr, add) => {
      const d = cards(box, arr, { cls: 'shot', empty: 'Фото нет', ask: 'Убрать это фото с сайта?', body: x => `<div data-img></div><label class="input"><input name="text" value="${esc(x.text)}" placeholder="Подпись" aria-label="Подпись"></label>`, mount: (el, x) => picker($('[data-img]', el), x.image, v => { x.image = v; }, { small: true }) });
      add.addEventListener('change', async e => {
        const l = add.parentNode, was = l.firstChild.textContent; l.classList.add('is-busy');
        for (const f of [...e.target.files]) { l.firstChild.textContent = 'Загружаем…'; try { arr.push({ image: await upload(f), text: '' }); touch(); d(); } catch (err) { toast(err.message, true); } }
        l.firstChild.textContent = was; l.classList.remove('is-busy'); add.value = '';
      });
    };
    list($('#rl'), rel, $('#addR')); list($('#gl'), gal, $('#addG'));
    mediaFields($('#mm'), SCHEMA.media.map(m => m.key), media);
    onSave(() => saveSection('content', { media, relief: rel, gallery: gal }));
  }

  /* ---------- все надписи ---------- */
  function texts() {
    const tx = {}, adv = clone(S.advantages), steps = clone(S.steps);
    main.innerHTML = head('Все надписи') + `
      <p class="muted">Очистите поле, чтобы вернуть исходный текст. Поставьте «-», чтобы спрятать надпись. Слова в скобках сайт заменит сам: {цветов}, {мин}, {цена}, {градиент}, {компания}.</p>
      ${Object.entries(SCHEMA.texts).map(([g, f]) => `<div class="card" data-g><h3>${esc(g)}</h3><div class="grid">${f.map(textField).join('')}</div></div>`).join('')}
      <div class="card"><h3>Преимущества</h3><div id="adv"></div><button class="btn btn--sm btn--ghost" id="adda">Добавить</button></div>
      <div class="card"><h3>Как заказать</h3><div id="stp"></div><button class="btn btn--sm btn--ghost" id="adds">Добавить</button></div>`;
    $$('[data-g]').forEach(el => bind(el, tx)); pairs($('#adv'), adv, $('#adda')); pairs($('#stp'), steps, $('#adds'));
    onSave(async () => { await saveSection('content', { texts: tx }); await saveSection('texts', { advantages: adv, steps }); });
  }

  /* ---------- о компании ---------- */
  function about() {
    const a = clone(S.about) || {}, media = {}; ['facts', 'benefits', 'work'].forEach(k => { a[k] = a[k] || []; });
    main.innerHTML = head('О компании') + `
      <div class="card" id="a1"><div class="grid">${field('Год основания', 'founded', a.founded || '', { ph: 'Например, 2015', hint: 'пусто — не показываем' })}</div>${field('Заголовок', 'title', a.title || '')}
        ${field('Вступление', 'lead', a.lead || '', { area: true })}${field('Кто мы', 'story', a.story || '', { area: true, rows: 6, hint: 'абзацы разделяйте пустой строкой' })}${field('Что такое гибкий кирпич', 'product', a.product || '', { area: true, rows: 5 })}</div>
      <div class="card"><h3>Фото страницы</h3><div class="grid grid--media" id="am"></div></div>
      ${[['facts', 'Цифры под заголовком', ['Цифра', 'Подпись']], ['benefits', 'Чем он лучше'], ['work', 'Как мы работаем']].map(([k, l]) => `<div class="card"><h3>${l}</h3><div id="l-${k}"></div><button class="btn btn--sm btn--ghost" id="b-${k}">Добавить</button></div>`).join('')}`;
    bind($('#a1'), a); mediaFields($('#am'), ['about_hero', 'about_story', 'about_product'], media);
    pairs($('#l-facts'), a.facts, $('#b-facts'), ['Цифра', 'Подпись'], false); pairs($('#l-benefits'), a.benefits, $('#b-benefits')); pairs($('#l-work'), a.work, $('#b-work'));
    onSave(async () => { await saveSection('about', a); await saveSection('content', { media }); });
  }

  /* ---------- контакты и ИП ---------- */
  function company() {
    const c = clone(S.company), r = clone(S.requisites), media = {};
    main.innerHTML = head('Контакты и ИП') + `
      <div class="card" id="k1"><h3>Компания</h3><div class="grid">${field('Название', 'name', c.name)}${field('Подпись под названием', 'tagline', c.tagline)}${field('Телефон', 'phone', c.phone)}${field('Почта', 'email', c.email)}${field('Город', 'city', c.city)}${field('Часы работы', 'hours', c.hours, { ph: 'Пн–Сб 9:00–19:00' })}</div></div>
      <div class="card" id="k2"><h3>Адрес и карта</h3>${field('Адрес', 'address', c.address)}${field('Ссылка на Яндекс Карты', 'map_url', c.map_url, { ph: 'https://yandex.ru/maps/…', hint: 'точка на карте возьмётся из неё' })}
        <div class="grid">${field('Широта', 'lat', c.lat, { attrs: 'inputmode="decimal"' })}${field('Долгота', 'lon', c.lon, { attrs: 'inputmode="decimal"' })}</div></div>
      <div class="card" id="k3"><h3>Ссылки</h3><div class="grid">${field('Канал в Max', 'max_url', c.max_url)}${field('Авито', 'avito_url', c.avito_url)}${field('WhatsApp', 'whatsapp', c.whatsapp, { ph: 'https://wa.me/79…' })}${field('Telegram', 'telegram', c.telegram, { ph: 'https://t.me/…' })}</div></div>
      <div class="card" id="k4"><h3>Информация об ИП</h3><p class="muted">Всё, что заполнено здесь, видно всем посетителям сайта. Домашний адрес и счёт указывать необязательно.</p><div class="grid">${field('Продавец', 'name', r.name)}${field('ИНН', 'inn', r.inn)}${field('ОГРНИП', 'ogrn', r.ogrn)}${field('Адрес регистрации', 'address', r.address, { hint: 'необязательно' })}</div>${field('Банковские реквизиты', 'bank', r.bank, { area: true, hint: 'необязательно' })}</div>
      <div class="card"><h3>Логотип</h3><div class="grid grid--media" id="lg"></div></div>`;
    ['#k1', '#k2', '#k3'].forEach(s => bind($(s), c)); bind($('#k4'), r); mediaFields($('#lg'), ['logo'], media);
    $('[name=map_url]').addEventListener('input', e => {
      const u = decodeURIComponent(e.target.value.replace(/%(?![0-9a-f]{2})/gi, '%25')), m = u.match(/whatshere\[point\]=([\d.]+),([\d.]+)/) || u.match(/[?&]pt=([\d.]+),([\d.]+)/) || u.match(/[?&]ll=([\d.]+),([\d.]+)/);
      if (m) { c.lon = (+m[1]).toFixed(6); c.lat = (+m[2]).toFixed(6); $('#k2 [name=lat]').value = c.lat; $('#k2 [name=lon]').value = c.lon; toast('Точка на карте взята из ссылки'); }
    });
    onSave(async () => { await saveSection('company', { ...c, requisites: r }); await saveSection('content', { media }); });
  }

  // ---------- Заявки ----------
  const STATUS = { new: 'Новая', work: 'В работе', done: 'Завершена', spam: 'Спам' };
  let leadFilter = '';
  function leads() {
    const list = LEADS.filter(l => !leadFilter || l.status === leadFilter);
    main.innerHTML = `<div class="head"><h1>Заявки</h1>
      <div class="row" data-quiet><select id="lf"><option value="">Все (${LEADS.length})</option>${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === leadFilter ? 'selected' : ''}>${v} (${LEADS.filter(l => l.status === k).length})</option>`).join('')}</select>
      <button class="btn btn--sm btn--ghost" id="csv">Скачать для Excel</button><button class="btn btn--sm btn--ghost" id="reload">Обновить</button></div></div>
      ${!list.length ? '<p class="empty">Заявок пока нет. Как только клиент отправит форму на сайте, она появится здесь и придёт вам в Max / на почту (настройте во вкладке «Куда слать заявки»).</p>' : ''}
      <div class="leads">${list.map(l => {
        const c = l.calc || {}; const hs = l.house;
        const dl = l.delivery || {};
        const dIcon = k => dl[k] ? (dl[k].skip ? '' : `<span class="dl ${dl[k].ok ? 'ok' : 'bad'}" title="${esc(JSON.stringify(dl[k]))}">${k === 'email' ? 'Почта' : k === 'max' ? 'Max' : 'Telegram'} ${dl[k].ok ? '✓' : '✗'}</span>`) : '';
        return `<article class="lead st-${l.status}" data-id="${l.id}">
          <header data-quiet><b>№${l.num}</b> <span class="muted">${new Date(l.created).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' })} · ${esc(l.source)}</span>
            <span class="dls">${dIcon('email')}${dIcon('max')}${dIcon('telegram')}</span>
            <select data-st data-cls="sel--s">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === l.status ? 'selected' : ''}>${v}</option>`).join('')}</select></header>
          <div class="lead__who"><b>${esc(l.name || 'Без имени')}</b> <a href="tel:${esc(l.phone.replace(/[^\d+]/g, ''))}">${esc(l.phone)}</a>${l.email ? ` · <a href="mailto:${esc(l.email)}">${esc(l.email)}</a>` : ''}${l.contact ? ` · связаться: ${esc(l.contact)}` : ''}</div>
          ${l.comment ? `<p class="lead__c">«${esc(l.comment)}»</p>` : ''}
          ${hs ? `<p class="muted small">Дом ${num(hs.length, 2)}×${num(hs.width, 2)} м, стены ${num(hs.height, 2)} м${hs.gables ? `, фронтоны ${num(hs.gable_h, 2)} м` : ''}, окон ${hs.windows}, дверей ${hs.doors}, запас ${hs.waste}%</p>` : ''}
          ${c.lines && c.lines.length ? `<table class="lt">${c.lines.map(x => `<tr><td>${esc(x.series)} ${esc(x.code)}${x.gradients.length ? ` <small>+ ${esc(x.gradients.join(', '))}</small>` : ''}</td><td>${x.area ? num(x.area, 2) + ' м²' : '—'}${x.sheets ? ` · ${x.sheets} л.` : ''}</td><td>${x.price && x.area ? num(x.price) + ' ₽/м²' : ''}</td><td><b>${x.cost && x.area ? num(x.cost) + ' ₽' : ''}</b></td></tr>`).join('')}
            ${c.sum ? `<tr class="lt__sum"><td>Итого${c.promo ? ' (акция)' : ''}</td><td>${num(c.total_area, 2)} м²</td><td></td><td><b>${num(c.sum)} ₽</b></td></tr>` : ''}</table>` : ''}
          <div class="lead__foot" data-quiet><label class="input"><textarea data-note rows="1" placeholder="Заметка" aria-label="Заметка">${esc(l.note || '')}</textarea></label><button class="link danger" data-del>Удалить</button></div>
        </article>`;
      }).join('')}</div>`;
    $('#lf').addEventListener('change', e => { leadFilter = e.target.value; leads(); });
    $('#reload').addEventListener('click', load);
    $('#csv').addEventListener('click', () => {
      const rows = [['№', 'Дата', 'Статус', 'Имя', 'Телефон', 'Почта', 'Связаться', 'Источник', 'Комментарий', 'Цвета', 'Площадь, м²', 'Сумма, ₽', 'Заметка']];
      LEADS.forEach(l => rows.push([l.num, new Date(l.created).toLocaleString('ru-RU'), STATUS[l.status], l.name, l.phone, l.email, l.contact, l.source, l.comment,
        (l.calc && l.calc.lines || []).map(x => `${x.code} ${x.area}м²`).join('; '), l.calc ? String(l.calc.total_area).replace('.', ',') : '', l.calc ? l.calc.sum : '', l.note]));
      const csv = '﻿' + rows.map(r => r.map(v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(';')).join('\r\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'zayavki.csv'; a.click();
    });
    $$('.lead').forEach(el => {
      const id = el.dataset.id; const l = LEADS.find(x => x.id === id);
      $('[data-st]', el).addEventListener('change', async e => { try { await api('lead_update', { id, status: e.target.value }); l.status = e.target.value; el.className = 'lead st-' + l.status; badge(); toast('Статус сохранён'); } catch (err) { toast(err.message, true); } });
      $('[data-note]', el).addEventListener('change', async e => { try { await api('lead_update', { id, note: e.target.value }); l.note = e.target.value; toast('Заметка сохранена'); } catch (err) { toast(err.message, true); } });
      $('[data-del]', el).addEventListener('click', async () => { if (!await ask(`Удалить заявку №${l.num}? Восстановить её будет нельзя.`)) return; await api('lead_delete', { id }); LEADS = LEADS.filter(x => x.id !== id); badge(); leads(); });
    });
  }

  /* ---------- цвета ---------- */  
  let cf = { q: '', series: '' };
  function colors() {
    const sname = id => (S.series.find(s => s.id === id) || {}).name || id;
    main.innerHTML = `<div class="head"><h1>Цвета <span class="muted">${COLORS.length}</span></h1><div class="row row--find" data-quiet>
      <label class="input"><input id="q" placeholder="Код или название" aria-label="Поиск" value="${esc(cf.q)}"></label>
      <select id="sf"><option value="">Все серии</option>${S.series.map(s => `<option value="${s.id}" ${s.id === cf.series ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>
      <button class="btn btn--sm btn--ghost" id="add">Новый цвет</button></div><button class="btn" id="save">Сохранить</button></div>
      <p class="muted">Название, метку («Хит», «Новинка») и скрытие можно менять прямо в списке. Нажмите «Изменить», чтобы поменять фото, палитру для примерки и описание. Порядок — стрелками.</p>
      <div class="ctable" id="ct"></div>`;
    const ct = $('#ct');
    function draw() {
      const q = cf.q.toLowerCase();
      const list = COLORS.map((c, i) => ({ c, i })).filter(({ c }) => (!cf.series || c.series === cf.series) && (!q || (c.code + ' ' + c.name + ' ' + c.tone).toLowerCase().includes(q)));
      ct.innerHTML = list.map(({ c, i }) => `<div class="crow${c.hidden ? ' is-hidden' : ''}" data-i="${i}">
        <img src="${esc(img(c.sheet || (c.photos || [])[0]))}" alt="" loading="lazy">
        <div class="crow__code"><b>${esc(c.code)}</b><small>${esc(sname(c.series))}</small></div>
        <span class="crow__pal">${(c.palette || []).slice(0, 6).map(p => `<i style="background:${esc(p.c)}"></i>`).join('')}</span>
        <label class="input crow__name"><input data-k="name" value="${esc(c.name)}" placeholder="Название" aria-label="Название"></label>
        <label class="input crow__badge"><input data-k="badge" value="${esc(c.badge)}" placeholder="Метка" aria-label="Метка"></label>
        ${toggle('Виден', 'show', !c.hidden)}
        <span class="crow__btns"><button class="ico ico--up" data-up aria-label="Выше"></button><button class="ico ico--down" data-down aria-label="Ниже"></button><button class="btn btn--sm btn--ghost" data-edit>Изменить</button></span>
      </div>`).join('') || '<p class="empty">Ничего не найдено</p>';
      $$('.crow', ct).forEach(row => {
        const i = +row.dataset.i, c = COLORS[i];
        $$('[data-k]', row).forEach(inp => inp.addEventListener('input', () => { c[inp.dataset.k] = inp.value; }));
        $('[name=show]', row).addEventListener('change', e => { c.hidden = !e.target.checked; row.classList.toggle('is-hidden', c.hidden); });
        $('[data-up]', row).addEventListener('click', () => { if (i) { COLORS.splice(i - 1, 0, COLORS.splice(i, 1)[0]); touch(); draw(); } });
        $('[data-down]', row).addEventListener('click', () => { if (i < COLORS.length - 1) { COLORS.splice(i + 1, 0, COLORS.splice(i, 1)[0]); touch(); draw(); } });
        $('[data-edit]', row).addEventListener('click', () => editColor(c, draw));
      });
    }
    draw();
    $('#q').addEventListener('input', e => { cf.q = e.target.value; draw(); });
    $('#sf').addEventListener('change', e => { cf.series = e.target.value; draw(); });
    $('#add').addEventListener('click', () => {
      const c = { id: '', code: '', series: cf.series || S.series[0].id, name: '', tone: '', badge: '', description: '', hidden: false, palette: [{ c: '#8a5a44', w: 1 }], sheet: '', photos: [] };
      editColor(c, draw, true);
    });
    onSave(() => api('save_colors', { colors: COLORS }));
  }

  function extractPalette(src) {
    return new Promise((res, rej) => {
      const im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = () => {
        const w = 160, h = Math.round(160 * im.height / im.width);
        const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); x.drawImage(im, 0, 0, w, h);
        const d = x.getImageData(0, 0, w, h).data; const px = [];
        for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2]; if (Math.min(r, g, b) < 205 || Math.max(r, g, b) - Math.min(r, g, b) > 40) px.push([r, g, b]); }
        if (!px.length) return rej(new Error('На картинке не нашлось цветов'));
        let cents = Array.from({ length: 5 }, (_, k) => px[Math.floor(px.length * (k + 0.5) / 5)].slice());
        let assign = new Array(px.length).fill(0);
        for (let it = 0; it < 12; it++) {
          px.forEach((p, i) => { let best = 0, bd = 1e9; cents.forEach((c, k) => { const dd = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (dd < bd) { bd = dd; best = k; } }); assign[i] = best; });
          cents = cents.map((c, k) => { const m = px.filter((_, i) => assign[i] === k); return m.length ? [0, 1, 2].map(j => m.reduce((s, p) => s + p[j], 0) / m.length) : c; });
        }
        const counts = cents.map((_, k) => assign.filter(a => a === k).length);
        const hex = c => '#' + c.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
        res(cents.map((c, k) => ({ c: hex(c), w: +(counts[k] / px.length).toFixed(3) })).filter(p => p.w > 0.04).sort((a, b) => b.w - a.w));
      };
      im.onerror = () => rej(new Error('Не удалось открыть картинку'));
      im.src = src;
    });
  }

  function editColor(c, redraw, isNew) {
    const dlg = document.createElement('dialog'); dlg.className = 'dlg';
    const e = JSON.parse(JSON.stringify(c));
    dlg.innerHTML = `<form method="dialog" class="dlg__in">
      <h2>${isNew ? 'Новый цвет' : 'Цвет ' + esc(c.code)}</h2>
      <div class="grid">${field('Код (артикул) *', 'code', e.code, { ph: 'GC39' })}
        <label class="input"><span>Серия</span><select name="series">${S.series.map(s => `<option value="${s.id}" ${s.id === e.series ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
        ${field('Название', 'name', e.name, { ph: 'Например: Долина света' })}<div class="withbtn">${field('Оттенок', 'tone', e.tone, { ph: 'Коричневый', hint: 'для фильтра в каталоге' })}<button type="button" class="ico ico--down" data-tones aria-label="Готовые оттенки"></button></div></div>
      ${field('Описание', 'description', e.description || '', { area: true, rows: 2, hint: 'необязательно; если пусто — описание серии' })}
      ${toggle('С переходом цвета (обжиг, пёстрая кладка) — для фильтра в каталоге', 'mix', e.mix)}
      <div class="field"><span class="field__label">Образец листа <small>картинка в каталоге</small></span><div data-sheet></div></div>
      <div class="field"><span class="field__label">Оттенки для 3D <small>число — как часто встречается</small></span>
        <div class="pal" data-pal></div>
        <div class="row"><button type="button" class="btn btn--sm btn--ghost" data-addc>Добавить оттенок</button><button type="button" class="btn btn--sm btn--ghost" data-auto>Взять из образца</button></div>
        <canvas class="pal__preview" width="600" height="160" data-prev></canvas>
      </div>
      <div class="field"><span class="field__label">Фото <small>первое — главное</small></span><div class="photos" data-photos></div>
        <label class="btn btn--sm btn--ghost">Загрузить фото<input type="file" accept="image/*" multiple class="vh" data-addp></label></div>
      <div class="dlg__foot">${isNew ? '' : '<button type="button" class="link danger" data-del>Удалить цвет</button>'}<span class="grow"></span>
        <button type="button" class="btn btn--ghost" data-cancel>Отмена</button><button type="button" class="btn" data-ok>Готово</button></div>
    </form>`;
    document.body.appendChild(dlg);
    const ser = () => S.series.find(s => s.id === e.series) || S.series[0];
    function preview() {
      const cv = $('[data-prev]', dlg); if (!window.BricksMini) return;
      window.BricksMini(cv, e.palette, ser());
    }
    function drawPal() {
      const box = $('[data-pal]', dlg);
      box.innerHTML = e.palette.map((p, i) => `<span class="pal__i"><input type="color" value="${esc(p.c)}" data-i="${i}"><input type="number" step="0.05" min="0" value="${p.w}" data-w="${i}" data-raw aria-label="Как часто"><button type="button" class="ico ico--x" data-x="${i}" aria-label="Удалить"></button></span>`).join('');
      $$('[data-i]', box).forEach(inp => inp.addEventListener('input', () => { e.palette[+inp.dataset.i].c = inp.value; preview(); }));
      $$('[data-w]', box).forEach(inp => inp.addEventListener('input', () => { e.palette[+inp.dataset.w].w = parseFloat(inp.value) || 0.01; preview(); }));
      $$('[data-x]', box).forEach(b => b.addEventListener('click', () => { e.palette.splice(+b.dataset.x, 1); drawPal(); }));
      preview();
    }
    function drawPhotos() {
      const box = $('[data-photos]', dlg);
      box.innerHTML = e.photos.map((p, i) => `<span class="ph"><img src="${esc(img(p))}" alt=""><button type="button" data-l="${i}" class="ico ico--left" aria-label="Левее"></button><button type="button" data-r="${i}" class="ico ico--x" aria-label="Удалить"></button></span>`).join('') || '<span class="muted">Фото нет</span>';
      $$('[data-r]', box).forEach(b => b.addEventListener('click', () => { e.photos.splice(+b.dataset.r, 1); drawPhotos(); }));
      $$('[data-l]', box).forEach(b => b.addEventListener('click', () => { const i = +b.dataset.l; if (i) { e.photos.splice(i - 1, 0, e.photos.splice(i, 1)[0]); drawPhotos(); } }));
    }
    picker($('[data-sheet]', dlg), e.sheet, v => { e.sheet = v; });
    $('[data-tones]', dlg).addEventListener('click', ev => menu(ev.currentTarget, [...new Set(COLORS.map(x => x.tone).filter(Boolean))].map(t => ({ label: t, on: t === e.tone })), it => { e.tone = it.label; $('[name=tone]', dlg).value = it.label; }, { title: 'Оттенок' }));
    drawPal(); drawPhotos();
    $$('input[name],select[name],textarea[name]', dlg).forEach(inp => inp.addEventListener('input', () => { e[inp.name] = inp.value; if (inp.name === 'series') preview(); }));
    $('[data-addc]', dlg).addEventListener('click', () => { e.palette.push({ c: e.palette.length ? e.palette[0].c : '#8a5a44', w: 0.2 }); drawPal(); });
    $('[data-auto]', dlg).addEventListener('click', async () => {
      if (!e.sheet) return toast('Сначала загрузите образец листа', true);
      try { e.palette = await extractPalette(img(e.sheet)); drawPal(); toast('Оттенки взяты из образца'); } catch (err) { toast(err.message, true); }
    });
    $('[data-addp]', dlg).addEventListener('change', async ev => {
      for (const f of ev.target.files) { try { e.photos.push(await upload(f)); } catch (err) { toast(err.message, true); } }
      drawPhotos();
    });
    const close = () => dlg.close(); dlg.addEventListener('close', ev => { if (ev.target === dlg) dlg.remove(); });
    $('[data-cancel]', dlg).addEventListener('click', close);
    const del = $('[data-del]', dlg);
    if (del) del.addEventListener('click', async () => { if (!await ask(`Удалить цвет ${c.code}? Он пропадёт с сайта после сохранения.`)) return; COLORS.splice(COLORS.indexOf(c), 1); touch(); close(); redraw(); });
    $('[data-ok]', dlg).addEventListener('click', () => {
      e.mix = $('[name=mix]', dlg).checked;
      if (!e.code.trim()) return toast('Укажите код цвета', true);
      if (!e.palette.length) return toast('Добавьте хотя бы один оттенок в палитру', true);
      if (isNew) COLORS.push(e); else Object.assign(c, e);
      touch(); close(); redraw(); toast('Не забудьте нажать «Сохранить»');
    });
    dlg.showModal();
  }

  // мини-превью кладки для палитры
  window.BricksMini = function (cv, palette, ser) {
    const x = cv.getContext('2d'); x.fillStyle = '#d4cfc7'; x.fillRect(0, 0, cv.width, cv.height);
    const k = 0.9, bw = Math.max(20, ser.brick_w * k * 0.5), bh = Math.max(8, ser.brick_h * k * 0.5), j = 3;
    const tot = palette.reduce((s, p) => s + (+p.w || 0), 0) || 1; let seed = 1; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let row = 0, y = 0; y < cv.height; row++, y += bh + j) {
      for (let xx = row % 2 ? -bw / 2 : 0; xx < cv.width; xx += bw + j) {
        let t = r() * tot, col = palette[0] ? palette[0].c : '#888'; for (const p of palette) { t -= +p.w || 0; if (t <= 0) { col = p.c; break; } }
        x.fillStyle = col; x.fillRect(xx, y, bw, bh);
      }
    }
  };

  /* ---------- серии и градиенты ---------- */
  function series() {
    const list = clone(S.series), grads = clone(S.gradients);
    main.innerHTML = head('Серии и градиенты') + `
      <p class="muted">По площади листа калькулятор считает количество листов. Размер кирпича нужен для 3D.</p>
      <div id="sl"></div><button class="btn btn--sm btn--ghost" id="addS">Добавить серию</button>
      <div class="sub"><h2>Градиенты</h2></div><p class="muted">Оттенки, которые клиент может добавить к цвету. Каждый стоит +${esc(S.pricing.gradient_surcharge)} ₽/м², это меняется в разделе «Цены и объёмы».</p>
      <div class="card"><div id="gl"></div><button class="btn btn--sm btn--ghost" id="addg">Добавить градиент</button></div>`;
    const dS = cards($('#sl'), list, {
      empty: 'Серий нет', ask: 'Удалить серию?', top: x => `<h3>${esc(x.name || 'Новая серия')}</h3>`,
      body: s => `<div class="grid">${field('Название', 'name', s.name)}${field('Размер листа', 'sheet', s.sheet, { ph: '1000×600 мм' })}${field('Площадь листа, м²', 'sheet_area', s.sheet_area, { type: 'number', step: '0.01', min: 0 })}${field('Размер кирпича', 'brick', s.brick, { ph: '242×65 мм' })}${field('Длина кирпича, мм', 'brick_w', s.brick_w, { type: 'number', min: 10 })}${field('Высота кирпича, мм', 'brick_h', s.brick_h, { type: 'number', min: 5 })}</div>${field('Описание', 'text', s.text, { area: true })}<div class="field"><span class="field__label">Картинка <small>если пусто — образец первого цвета</small></span><div data-img></div></div>`,
      mount: (el, x) => {
        picker($('[data-img]', el), x.image, v => { x.image = v; });
        const used = COLORS.filter(c => c.series === x.id).length; if (used && x.id) { const b = $('[data-del]', el); b.disabled = true; b.title = `В серии ${used} цв. Сначала удалите или перенесите их`; }
      },
    });
    const dG = cards($('#gl'), grads, { cls: 'swatch', empty: 'Градиентов нет', body: x => `<input type="color" name="color" value="${esc(x.color)}" aria-label="Цвет"><label class="input"><input name="name" value="${esc(x.name)}" placeholder="Название" aria-label="Название"></label>` });
    $('#addS').addEventListener('click', () => { list.push({ id: '', name: '', sheet: '', sheet_area: 0.5, brick: '', brick_w: 240, brick_h: 65, text: '', image: '' }); touch(); dS(); });
    $('#addg').addEventListener('click', () => { grads.push({ id: '', name: 'Новый', color: '#333333' }); touch(); dG(); });
    onSave(async () => { await saveSection('series', list); await saveSection('gradients', grads); });
  }

  // ---------- Уведомления ----------
  function notify() {
    const n = S.notify;
    main.innerHTML = `<div class="head"><h1>Куда слать заявки</h1><div class="row"><button class="btn btn--ghost" id="test">Проверить</button><button class="btn" id="save">Сохранить</button></div></div>
      <p class="muted">Каждая заявка всегда сохраняется во вкладке «Заявки». Дополнительно она может приходить в Max, на почту и в Telegram — заполните то, чем пользуетесь. Сначала «Сохранить», потом «Проверить».</p>
      <div class="card"><h3>Max</h3>
        <ol class="howto"><li>В Max откройте <b>@MasterBot</b> и создайте бота (команда «Создать бота») — получите токен.</li>
        <li>Вставьте токен ниже и нажмите «Сохранить».</li>
        <li>Напишите своему боту любое сообщение (или добавьте бота в рабочий чат и напишите там).</li>
        <li>Нажмите «Найти мой ID» и выберите строку — ID подставится сам. Сохраните.</li></ol>
        <div class="grid">${field('Токен бота Max', 'max_token', n.max_token, { secret: true })}
        ${field('ID чата (chat_id)', 'max_chat_id', n.max_chat_id, { hint: 'для группового чата' })}${field('или ID пользователя (user_id)', 'max_user_id', n.max_user_id, { hint: 'личные сообщения' })}</div>
        <button class="btn btn--sm btn--ghost" id="maxid">Найти мой ID</button><div id="maxres"></div></div>
      <div class="card"><h3>Почта</h3><div class="grid">
        ${field('Куда присылать заявки', 'email_to', n.email_to, { ph: 'you@yandex.ru', hint: 'можно несколько через запятую' })}
        ${field('SMTP-сервер', 'smtp_host', n.smtp_host, { ph: 'smtp.yandex.ru', hint: 'Яндекс: smtp.yandex.ru · Mail.ru: smtp.mail.ru' })}
        ${field('Порт', 'smtp_port', n.smtp_port, { attrs: 'inputmode="numeric"', hint: 'обычно 465' })}
        ${field('Логин (адрес ящика-отправителя)', 'smtp_user', n.smtp_user, {})}
        ${field('Пароль приложения', 'smtp_pass', n.smtp_pass, { secret: true, hint: 'из настроек безопасности почты' })}</div>
        <p class="muted small">Если SMTP не заполнен, сайт попробует отправить письмо средствами хостинга — такие письма часто попадают в спам, поэтому лучше указать SMTP.</p></div>
      <div class="card"><h3>Telegram <small class="muted">необязательно</small></h3><div class="grid">
        ${field('Токен бота (от @BotFather)', 'tg_token', n.tg_token, { secret: true })}${field('ID чата', 'tg_chat_id', n.tg_chat_id)}</div>
        <button class="btn btn--sm btn--ghost" id="tgid">Найти мой ID</button><div id="tgres"></div></div>
      <div id="testres"></div>`;
    const collect = () => { const d = {}; ['max_token', 'max_chat_id', 'max_user_id', 'email_to', 'smtp_host', 'smtp_port', 'smtp_user', 'smtp_pass', 'tg_token', 'tg_chat_id'].forEach(k => d[k] = val(main, k)); return d; };
    onSave(() => saveSection('notify', collect()));
    const pickList = (box, items, onPick) => {
      box.innerHTML = items.length ? '<p class="muted small">Нажмите на нужную строку:</p>' + items.map((it, i) => `<button class="pick" data-i="${i}">${esc(it.name || '—')} — «${esc((it.text || '').slice(0, 40))}» <small>${esc(JSON.stringify({ chat_id: it.chat_id, user_id: it.user_id }))}</small></button>`).join('')
        : '<p class="err">Сообщений не найдено. Напишите боту что-нибудь и нажмите ещё раз.</p>';
      $$('.pick', box).forEach(b => b.addEventListener('click', () => { onPick(items[+b.dataset.i]); touch(); toast('ID подставлен — нажмите «Сохранить»'); }));
    };
    $('#maxid').addEventListener('click', async () => {
      try { const r = await api('max_updates', { token: val(main, 'max_token') }); pickList($('#maxres'), r.items, it => { $('[name=max_chat_id]').value = it.chat_id || ''; $('[name=max_user_id]').value = it.user_id || ''; }); }
      catch (e) { $('#maxres').innerHTML = `<p class="err">${esc(e.message)}</p>`; }
    });
    $('#tgid').addEventListener('click', async () => {
      try { const r = await api('tg_updates', { token: val(main, 'tg_token') }); pickList($('#tgres'), r.items, it => { $('[name=tg_chat_id]').value = it.chat_id; }); }
      catch (e) { $('#tgres').innerHTML = `<p class="err">${esc(e.message)}</p>`; }
    });
    $('#test').addEventListener('click', async e => {
      if (dirty) return toast('Сначала нажмите «Сохранить»', true);
      e.target.disabled = true;
      try {
        const r = (await api('test_notify')).result;
        const label = { email: 'Почта', max: 'Max', telegram: 'Telegram' };
        $('#testres').innerHTML = '<div class="card">' + Object.entries(r).map(([k, v]) => `<p><b>${label[k]}:</b> ${v.skip ? '<span class="muted">не настроено</span>' : v.ok ? '<span class="ok">отправлено ✓</span>' : `<span class="err">ошибка — ${esc(v.error || (v.code + ' ' + (v.body || '')))}</span>`}</p>`).join('') + '</div>';
      } catch (err) { toast(err.message, true); } finally { e.target.disabled = false; }
    });
  }

  // ---------- Пароль ----------
  function account() {
    main.innerHTML = `<div class="head"><h1>Пароль</h1></div><div class="card narrow" data-login>
      ${field('Текущий пароль', 'old', '', { type: 'password', attrs: 'autocomplete="current-password"' })}
      ${field('Новый пароль', 'new', '', { type: 'password', hint: 'не короче 8 символов', attrs: 'autocomplete="new-password"' })}
      <button class="btn" id="save">Сменить пароль</button></div>`;
    $('#save').addEventListener('click', e => save(async () => { await api('password', { old: val(main, 'old'), new: val(main, 'new') }); $$('input', main).forEach(i => i.value = ''); }, e.currentTarget));
  }

  load().catch(e => { main.innerHTML = `<p class="err">${esc(e.message)}</p>`; });
})();
