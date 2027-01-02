/* Where Power Goes for Home Assistant: the display panel and the cards. No libraries and no build step. */
(() => {
  const FILES = new URL('.', import.meta.url).href, SITE = 'https://wherepowergoes.co.uk/', MAJOR_CUTS = 50000, EVERY = 3e5;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const n0 = v => Math.round(v).toLocaleString('en-GB'), gw = v => (v / 1000).toFixed(1), has = v => v !== null && v !== undefined;
  const NAMES = {nuclear: 'Nuclear', gas: 'Gas', wind: 'Wind', solar: 'Solar', hydro: 'Hydro', biomass: 'Biomass', imports: 'Imports', other: 'Other'}, SOURCES = Object.keys(NAMES);
  const SHORT = {'Northern Ireland': 'N. Ireland', 'North Wales, Merseyside and Cheshire': 'N. Wales', 'South and Central Scotland': 'S. Scotland', 'North Scotland': 'N. Scotland', 'West Midlands': 'W. Midlands', 'East Midlands': 'E. Midlands'};
  const short = s => SHORT[s] || String(s).replace(/ England$/, '');
  // Britain's figures are always in British time, wherever the screen is
  const part = (t, o) => new Intl.DateTimeFormat('en-GB', {timeZone: 'Europe/London', ...o}).format(new Date(t)), clock = t => part(t, {hour: '2-digit', minute: '2-digit'}), date = t => part(t, {dateStyle: 'short'});
  const hour = t => +part(t, {hour: '2-digit', hourCycle: 'h23'});
  const say = t => { const [h, m] = clock(t).split(':').map(Number); return h === 0 && !m ? 'midnight' : h === 12 && !m ? 'noon' : `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''}${h < 12 ? 'am' : 'pm'}`; };
  const dayOf = t => date(t) === date(Date.now()) ? 'today' : date(t) === date(Date.now() + 864e5) ? 'tomorrow' : '';
  const bestText = b => !b ? 'No forecast yet' : b.now ? `Now, until ${say(b.end)}` : `${say(b.start)} to ${say(b.end)} ${dayOf(b.start)}`;

  // ---------- figures, shared by every card on the page ----------
  const store = {cards: new Set(), data: null, land: null, error: '', at: 0, hass: null, busy: false};
  async function load() {
    if (store.busy || !store.hass) return;
    store.busy = true;
    try { store.data = await store.hass.callWS({type: 'where_power_goes/display'}); store.error = ''; store.at = store.good = Date.now(); }
    catch (e) { store.error = e?.message || "Where Power Goes isn't answering"; store.at = Date.now() - EVERY + 6e4; }   // try again in a minute
    if (!store.land && store.data) try { store.land = await store.hass.callWS({type: 'where_power_goes/outline'}); } catch { /* the dots stand without the coast, and the next refresh tries again */ }
    store.busy = false;
    store.cards.forEach(c => c.render());
  }
  const due = () => { if (store.cards.size && !document.hidden && Date.now() - store.at > EVERY) load(); };
  setInterval(due, 15e3); document.addEventListener('visibilitychange', due);

  // ---------- pictures: each is given the room it has, so lettering never stretches ----------
  const svg = (w, h, body, label) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">${body}</svg>`;
  const text = (x, y, s, cls = '', anchor = 'start') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" class="${cls}" text-anchor="${anchor}">${esc(s)}</text>`;
  const line = pts => 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');
  // hour names along the foot, spaced so they never touch
  function hours(t0, t1, w, y, from = 0) {
    const step = [3, 6, 12].find(s => w / ((t1 - t0) / 36e5 / s) > 62) || 24; let out = '';
    for (let t = Math.ceil(t0 / 36e5) * 36e5; t < t1; t += 36e5) { const x = (t - t0) / (t1 - t0) * w; if (hour(t) % step === 0 && x > from + 26 && x < w - 26) out += text(x, y, say(t), 'foot', 'middle'); }
    return out;
  }
  function bars(vals, w, h, label, first) {
    const top = Math.max(...vals, 1), low = Math.min(0, ...vals), base = h - 20, y = v => base - (v - low) / (top - low) * (base - 2), bw = w / vals.length;
    return svg(w, h, vals.map((v, i) => `<rect x="${(i * bw + bw * .1).toFixed(1)}" y="${Math.min(y(0), y(v)).toFixed(1)}" width="${(bw * .8).toFixed(1)}" height="${Math.max(1, Math.abs(y(v) - y(0))).toFixed(1)}" rx="1.5" fill="var(--c)"/>`).join('') + text(0, h - 4, first, 'foot') + text(w, h - 4, 'Now', 'foot', 'end'), label);
  }
  const rowbars = (rows, unit = '') => { const top = Math.max(...rows.map(r => r[1]), 1); return `<div class="rows">${rows.map(([n, v, c]) => `<span>${esc(n)}</span><i><u style="width:${Math.max(2, v / top * 100)}%;background:var(--${c})"></u></i><b>${n0(v)}${unit}</b>`).join('')}</div>`; };
  const PICS = {
    best(d, w, h) {
      const p = d.carbon.map(([t, v]) => [+new Date(t), v]).filter(q => q[0] < Date.now() + 25 * 36e5); if (p.length < 6) return '';
      const t0 = p[0][0], t1 = p.at(-1)[0], base = h - 22, top = 26, max = Math.max(...p.map(q => q[1]), 40) * 1.1, x = t => (t - t0) / (t1 - t0) * w, y = v => base - v / max * (base - top), at = q => [x(q[0]), y(q[1])];
      const s = Math.max(t0, +new Date(d.best?.start)), e = Math.min(t1, +new Date(d.best?.end)), good = e > s, inside = p.filter(q => q[0] >= s && q[0] <= e);
      return svg(w, h, `<path d="${line([[0, base], ...p.map(at), [w, base]])}Z" fill="#fff" fill-opacity=".16"/>${good ? `<rect x="${x(s)}" y="${top - 4}" width="${x(e) - x(s)}" height="${base - top + 4}" rx="8" fill="var(--bolt)"/>` : ''}<path d="${line(p.map(at))}" class="ln" stroke="#fff"/>${good && inside.length > 1 ? `<path d="${line(inside.map(at))}" class="ln" stroke="#102a43"/>` : ''}${good ? text(Math.max(30, Math.min(w - 30, (x(s) + x(e)) / 2)), top - 10, 'Cleanest', 'bolt', 'middle') : ''}${text(0, h - 5, 'Now', 'foot')}${hours(t0, t1, w, h - 5, 36)}`, `Carbon forecast for the next day. Cleanest time: ${bestText(d.best)}`);
    },
    mix(d, w, h) {
      const g = d.mix; if (g.length < 6) return '';
      const side = w > 340 ? 104 : 0, pw = w - side, base = h - 20, t0 = +new Date(g[0][0]), t1 = +new Date(g.at(-1)[0]), top = Math.max(...g.map(r => r.slice(1).reduce((a, b) => a + b, 0)), 1), y = v => base - v / top * (base - 2), x = r => (new Date(r[0]) - t0) / (t1 - t0) * pw;
      let low = g.map(() => 0), out = ''; const labels = [];
      SOURCES.forEach((s, k) => {
        const high = low.map((v, i) => v + g[i][k + 1]), up = g.map((r, i) => [x(r), y(high[i])]), down = g.map((r, i) => [x(r), y(low[i])]).reverse(), now = g.at(-1)[k + 1];
        out += `<path d="${line([...up, ...down])}Z" fill="var(--${s})" stroke="var(--bg)"/>`;
        if (now > top * .03) labels.push([(y(high.at(-1)) + y(low.at(-1))) / 2 + 5, `${NAMES[s]} ${gw(now)}`]);
        low = high;
      });
      labels.forEach((l, i) => { if (i) l[0] = Math.min(l[0], labels[i - 1][0] - 17); });
      return svg(w, h, out + (side ? labels.map(([ly, s]) => text(pw + 8, ly, s, 'lab')).join('') : '') + hours(t0, t1, pw, h - 4), 'Where Britain got its electricity over the last 24 hours, in gigawatts');
    },
    map(d, w, h) {
      const W0 = -8.45, N = 60.95, k = Math.min(w / 11.35, h * .574 / 11.15), pad = (w - k * 11.35) / 2, x = lo => pad + (lo - W0) * k, y = la => (N - la) * k / .574;
      return svg(w, Math.round(11.15 * k / .574), (store.land || []).map(rings => `<path class="land" d="${rings.map(r => line(r.map(([a, b]) => [x(a), y(b)])) + 'Z').join('')}"/>`).join('')
        + d.stations.map(([la, lo, mw, f]) => `<circle cx="${x(lo).toFixed(1)}" cy="${y(la).toFixed(1)}" r="${(Math.sqrt(mw) * k * .012).toFixed(1)}" fill="var(--${f})" fill-opacity=".85"/>`).join('')
        + d.cuts.map(([la, lo]) => `<circle cx="${x(lo).toFixed(1)}" cy="${y(la).toFixed(1)}" r="3" fill="var(--cut)"/>`).join(''), 'Map of Britain showing power stations by size, and power cuts');
    },
    waste: (d, w, h) => d.waste.length ? bars(d.waste.map(r => r[1]), w, h, 'Wind wasted each half hour today', 'Midnight') : '',
    price: (d, w, h) => d.prices.length > 5 ? bars(d.prices.map(r => r[1]), w, h, 'Wholesale price over the last 24 hours', w > 170 ? 'This time yesterday' : 'Yesterday') : '',
    wind(d, w, h) {
      const p = d.mix.map(r => [+new Date(r[0]), r[3]]); if (p.length < 6) return '';
      const t0 = p[0][0], t1 = p.at(-1)[0], top = Math.max(...p.map(q => q[1]), 1), base = h - 20;
      return svg(w, h, `<path d="${line([[0, base], ...p.map(([t, v]) => [(t - t0) / (t1 - t0) * w, base - v / top * (base - 4)]), [w, base]])}Z" fill="var(--wind)"/>` + text(0, h - 4, 'This time yesterday', 'foot') + text(w, h - 4, 'Now', 'foot', 'end'), 'Wind power over the last 24 hours');
    },
    off(d, w, h) {
      const p = d.off.map(([t, v]) => [+new Date(t), v]); if (p.length < 6) return '';
      const t0 = p[0][0], t1 = p.at(-1)[0], top = Math.max(...p.map(q => q[1]), 1);
      return svg(w, h, `<path class="ln" stroke="var(--c)" d="${line(p.map(([t, v]) => [(t - t0) / (t1 - t0) * w, h - 2 - v / top * (h - 4)]))}"/>`, 'Properties without power over the last 24 hours');
    },
    tank(d, w, h) {
      const p = d.figures['gas-storage']; if (!has(p)) return '';
      const y = 6 + (h - 12) * (1 - Math.min(100, p) / 100), q = (w - 6) / 16;
      return svg(w, h, `<rect x="3" y="3" width="${w - 6}" height="${h - 6}" rx="12" fill="var(--soft)" stroke="var(--line)" stroke-width="2"/><path d="M3 ${y}${`q${q} -6 ${q * 2} 0q${q} 6 ${q * 2} 0`.repeat(4)}V${h - 15}a12 12 0 0 1 -12 12H15a12 12 0 0 1 -12 -12Z" fill="var(--gas)"/>`, `Gas stores ${n0(p)}% full`);
    },
    dial(d, w, h) {
      const v = d.figures.frequency; if (!has(v)) return '';
      const cx = w / 2, cy = h - 26, r = Math.max(20, Math.min(w / 2 - 20, h - 40)), a = f => Math.PI * (1 - (Math.max(49.8, Math.min(50.2, f)) - 49.8) / .4), at = (f, q) => [cx + q * Math.cos(a(f)), cy - q * Math.sin(a(f))], arc = (f, g, c) => `<path d="M${at(f, r)}A${r} ${r} 0 0 1 ${at(g, r)}" fill="none" stroke="var(--${c})" stroke-width="14"/>`;
      return svg(w, h, arc(49.8, 50.2, 'line') + arc(49.9, 50.1, 'wind') + `<path d="M${cx} ${cy}L${at(v, r - 14)}" stroke="var(--ink)" stroke-width="4" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="7" fill="var(--ink)"/>` + text(cx - r, h - 5, '49.8', 'foot', 'middle') + text(cx + r, h - 5, '50.2', 'foot', 'middle'), `Grid frequency ${v.toFixed(2)} hertz`);
    },
  };

  // ---------- boxes ----------
  const pic = (name, tall) => `<div class="pic" data-pic="${name}" style="--tall:${tall}px"></div>`;
  const INFO = '<button class="who" type="button" aria-label="Who the figures come from"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 11v6M12 7v.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button>';
  const big = (v, unit) => v === null ? '<strong class="none">No data</strong>' : `<strong>${v} <small>${unit}</small></strong>`;
  // o: {title, go, fig, unit, note, body, cls, info}
  const box = o => `<section class="box ${o.cls || ''}"><h2><a href="${SITE}${o.go}" target="_blank" rel="noreferrer">${esc(o.title)}</a>${o.side ? `<em>${esc(o.side)}</em>` : ''}</h2>${o.info ? INFO : ''}${o.fig === undefined ? '' : big(o.fig, o.unit)}${o.note ? `<p>${esc(o.note)}</p>` : ''}${o.body}</section>`;
  const key = list => `<div class="key">${list.map(k => `<span style="--k:var(--${k})">${k === 'cut' ? 'Power cut' : NAMES[k]}</span>`).join('')}</div>`;
  const val = (v, f) => has(v) ? f(v) : null, money = v => `£${v.toFixed(2)}`.replace('£-', '−£');
  const tone = v => 'red' + (v >= MAJOR_CUTS ? ' major' : '');
  const share = (row, list) => list.map(k => [k, row[k + '_percent'] || 0]).filter(r => r[1] >= .5).sort((a, b) => b[1] - a[1]);
  const wasteNote = f => has(f['wasted-wind-cost']) ? `About £${(f['wasted-wind-cost'] / 1e6).toFixed(1)}m today` : '';
  const CARDS = {
    'best-time': ['Cleanest time to use power', d => { const b = d.best, now = d.figures['carbon-intensity']; return box({cls: 'hero', title: 'Cleanest time to use power', go: '', body: `<strong class="when">${bestText(b)}</strong><p>${b && has(now) && !b.now ? `${n0(b.carbon)} g of carbon a unit, against ${n0(now)} g now` : b ? `${n0(b.carbon)} g of carbon a unit` : ''}</p>${pic('best', 122)}`}); }],
    map: ['Live map of Britain', () => box({title: 'Britain now', go: 'map', side: 'Bigger dot, more power', cls: 'mapbox', body: pic('map', 470) + key(['wind', 'gas', 'nuclear', 'hydro', 'biomass', 'cut'])})],
    mix: ['Where power comes from', d => box({title: 'Where power comes from', go: 'data/demand', fig: val(d.figures.demand, gw), unit: 'GW in use', body: d.flow ? rowbars(SOURCES.map(s => [NAMES[s], (d.flow[s] || 0) / d.flow.total * 100, s]).filter(r => r[1] >= .5).sort((a, b) => b[1] - a[1]).slice(0, 6), '%') : ''})],
    'mix-day': ['Where power came from, last 24 hours', () => box({title: 'Where it came from, last 24 hours, in GW', go: 'data/demand', body: pic('mix', 190) + key(SOURCES).replace('"key"', '"key narrow"')})],
    region: ['Your region', d => d.region ? box({title: `Your region: ${d.region.name}`, go: 'data/carbon-intensity', fig: val(d.region.carbon_g_per_kwh, n0), unit: 'g/kWh', note: has(d.region.properties_off) ? `${n0(d.region.properties_off)} properties without power` : '', body: rowbars(share(d.region, SOURCES.slice(0, 7)).slice(0, 5).map(([k, v]) => [NAMES[k], v, k]), '%')}) : box({title: 'Your region', go: 'data/carbon-intensity', fig: val(d.figures['carbon-intensity'], n0), unit: 'g/kWh', note: 'This is all of Britain. To see your own region, open Where Power Goes in Devices & services and press Reconfigure.', body: ''})],
    'wasted-wind': ['Wasted wind', d => box({title: 'Wasted wind', cls: 'amber', go: 'data/wasted-wind', fig: val(d.figures['wasted-wind'], gw), unit: 'GW', note: wasteNote(d.figures), body: pic('waste', 130)})],
    wind: ['Wind', d => box({title: 'Wind', go: 'data/wind', fig: val(d.figures.wind, gw), unit: 'GW', note: has(d.figures['wind-share']) ? `${n0(d.figures['wind-share'])}% of our power` : '', body: pic('wind', 130)})],
    'power-cuts': ['Power cuts', d => { const v = d.figures['homes-off'], r = d.regions.filter(q => q[1]).slice(0, 4); return box({title: 'Properties without power', cls: tone(v), go: 'map', fig: val(v, n0), unit: 'off', note: r.length ? 'Worst hit regions' : '', body: r.length ? rowbars(r.map(([n, q]) => [short(n), q, 'c'])) : ''}); }],
    cables: ['Undersea cables', d => { const top = Math.max(...d.cables.map(c => Math.abs(c[1])), 1), v = d.figures['net-imports']; return box({title: 'Undersea cables, in and out', go: 'data/net-imports', fig: val(v, q => (q > 0 ? '+' : q < 0 ? '−' : '') + gw(Math.abs(q))), unit: 'GW', body: `<div class="rows both">${d.cables.map(([n, q]) => `<span>${esc(short(n))}</span><i><u style="width:${Math.abs(q) / top * 50}%;${q < 0 ? 'right' : 'left'}:50%;background:var(--${q < 0 ? 'other' : 'imports'})"></u></i><b>${q > 0 ? '+' : q < 0 ? '−' : ''}${gw(Math.abs(q))}</b>`).join('')}</div>`}); }],
    price: ['Bulk price', d => box({title: 'Bulk price', cls: 'plain', go: 'data/wholesale-price', fig: val(d.figures['wholesale-price'], money), unit: '/MWh', note: has(d.figures['price-low-today']) && has(d.figures['price-high-today']) ? `From ${money(d.figures['price-low-today'])} to ${money(d.figures['price-high-today'])} today` : '', body: pic('price', 130)})],
    'gas-storage': ['Gas in storage', d => box({title: 'Gas in storage', go: 'data/gas-storage', fig: val(d.figures['gas-storage'], n0), unit: '% full', note: 'Britain’s stores', body: pic('tank', 120)})],
    frequency: ['Grid frequency', d => box({title: 'Grid frequency', go: 'data/frequency', fig: val(d.figures.frequency, v => v.toFixed(2)), unit: 'Hz', note: 'Steady is close to 50', body: pic('dial', 140)})],
  };
  const LOGO = '<svg viewBox="0 0 48 36" width="32" height="24" fill="none" stroke="var(--bolt)" stroke-width="5" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M4 8 12 29 21 12 29 29 41 7M31 6.5 41.5 6 43 16"/></svg>';
  function panel(d) {
    const f = d.figures, r = d.region, b = d.best;
    return `<div class="panel">
      <div class="p-map">${CARDS.map[1](d)}</div>
      <section class="box hero p-hero"><div class="top"><a class="brand" href="${SITE}" target="_blank" rel="noreferrer">${LOGO}Where Power Goes</a><span>${d.at ? `Updated ${clock(d.at)}` : ''}</span></div>${INFO}
        <div class="lead"><h1>${esc(d.headline || 'Britain’s electricity now')}</h1><div class="best"><span>Cleanest time to use power</span><strong>${bestText(b)}</strong><span>${b && has(f['carbon-intensity']) && !b.now ? `${n0(b.carbon)} g of carbon a unit, against ${n0(f['carbon-intensity'])} g now` : ''}</span></div></div>${pic('best', 140)}</section>
      <div class="p-mid">${CARDS['mix-day'][1](d)}${CARDS['wasted-wind'][1](d)}</div>
      <div class="p-foot">
        ${box({title: 'Power cuts', cls: tone(f['homes-off']), go: 'map', fig: val(f['homes-off'], n0), unit: 'off', body: pic('off', 44)})}
        ${r ? box({title: 'Your region', go: 'data/carbon-intensity', fig: val(r.carbon_g_per_kwh, n0), unit: 'g/kWh', body: (s => `<div class="strip">${s.map(([k, v]) => `<i style="flex:${v};background:var(--${k})"></i>`).join('')}</div><p>${s.length ? `${n0(s[0][1])}% ${NAMES[s[0][0]].toLowerCase()}` : ''}${has(r.properties_off) ? `, ${n0(r.properties_off)} off` : ''}</p>`)(share(r, SOURCES.slice(0, 7)))}) : box({title: 'Grid frequency', go: 'data/frequency', fig: val(f.frequency, v => v.toFixed(2)), unit: 'Hz', body: pic('dial', 70)})}
        ${box({title: 'Bulk price', cls: 'plain', go: 'data/wholesale-price', fig: val(f['wholesale-price'], v => (v < 0 ? '−' : '') + '£' + n0(Math.abs(v))), unit: '/MWh', body: pic('price', 62)})}
        ${box({title: 'Gas in storage', go: 'data/gas-storage', fig: val(f['gas-storage'], n0), unit: '%', body: pic('tank', 60)})}
      </div></div>`;
  }

  const CSS = `
:host{display:block;height:100%;color-scheme:light;--bg:#fff;--ground:#d9f1fc;--soft:#ecf7fd;--line:#cbe2ee;--ink:#102a43;--mute:#48637a;--link:#0c5a8c;--hero:linear-gradient(#146a95,#0c5a8c);--bolt:#ffe14d;--cut:#d32f3a;--waste:#9a6700;--nuclear:#6a4ce2;--gas:#e8601c;--wind:#009e80;--solar:#c28400;--hydro:#257de0;--biomass:#008a17;--imports:#e0558e;--other:#555a7b;--c:var(--link);--sans:"Red Hat Text",system-ui,-apple-system,"Segoe UI",sans-serif;--show:"Red Hat Display",var(--sans)}
:host([dark]){color-scheme:dark;--bg:#182350;--ground:#0c1338;--soft:#243268;--line:#35488f;--ink:#f2f8ff;--mute:#b0c3e2;--link:#8fd0f7;--hero:linear-gradient(#0e4a72,#082c4b);--cut:#ff7b7c;--waste:#ffc247;--nuclear:#9887ef;--gas:#e76624;--wind:#00a888;--solar:#d28e05;--hydro:#338ced;--biomass:#0aac23;--imports:#e24d8b;--other:#a3a9cc}
*{box-sizing:border-box;min-width:0}.root{height:100%;container-type:inline-size;font:16px/1.4 var(--sans);color:var(--ink)}
h1,h2,p{margin:0}a{color:inherit;text-decoration:none}svg{display:block;max-width:100%}
.box{position:relative;display:flex;flex-direction:column;height:100%;min-height:0;padding:14px 16px;border-radius:20px;background:var(--bg)}
h2{display:flex;justify-content:space-between;align-items:baseline;gap:10px;font:500 16px/1.4 var(--sans)}h2 em{font:14px var(--sans);color:var(--mute)}
h2 a::after{content:"";position:absolute;inset:0;border-radius:20px}a:focus-visible,h2 a:focus-visible::after,button:focus-visible{outline:3px solid var(--link);outline-offset:2px}h2 a:focus-visible{outline:0}.hero :focus-visible,.hero h2 a:focus-visible::after{outline-color:var(--bolt)}
strong{font:800 32px/1.1 var(--show);letter-spacing:-.025em;font-variant-numeric:tabular-nums}strong small{white-space:nowrap;font-size:17px;letter-spacing:0}strong.none{font-size:22px;color:var(--mute)!important}
p{font-size:14px;color:var(--mute)}.red{--c:var(--cut)}.amber{--c:var(--waste)}.red strong,.amber strong{color:var(--c)}
.major{background:#b3202b;color:#fff;--c:#fff;--mute:#fff}
.pic{flex:1 1 var(--tall);min-height:var(--tall);margin-top:10px;display:flex;align-items:flex-end;justify-content:center;overflow:hidden}
.ln{fill:none;stroke-width:3;stroke-linejoin:round}[data-pic=off] .ln{stroke-width:2}text{font:13px var(--sans);fill:var(--ink)}.foot{fill:var(--mute)}.lab{font-weight:700;font-size:14px}text.bolt{fill:var(--bolt);font-weight:700;font-size:14px}
.land{fill:var(--line);stroke:var(--bg);stroke-width:.8}[data-pic=map]{align-items:center}[data-pic=map] circle{stroke:var(--bg);stroke-width:.8}
.hero{background:var(--hero);color:#fff}.hero p,.hero .foot{color:#fff;fill:#fff}.when{font-size:30px;line-height:1.02;margin:2px 0 4px;text-wrap:balance}
.key{display:flex;flex-wrap:wrap;gap:2px 12px;margin-top:10px;font-size:13px}.key span::before{content:"";display:inline-block;width:10px;height:10px;margin-right:5px;border-radius:50%;background:var(--k)}
.rows{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:6px 10px;align-items:center;margin-top:auto;padding-top:12px;font-size:14px}.rows span{white-space:nowrap}.rows b{text-align:right;font-variant-numeric:tabular-nums}.rows i{position:relative;height:13px}.rows u{position:absolute;top:0;bottom:0;left:0;border-radius:0 4px 4px 0}.both u{left:auto;border-radius:3px}
.strip{display:flex;gap:2px;height:22px;margin:auto 0 4px}.strip i{border-radius:3px}
.who{position:absolute;z-index:1;top:0;right:0;width:44px;height:44px;display:grid;place-items:center;padding:0;border:0;background:none;color:var(--mute);cursor:pointer}.hero .who{color:#fff}h2{padding-right:26px}
dialog{max-width:min(520px,90vw);max-height:80vh;padding:22px;border:0;border-radius:20px;background:var(--bg);color:var(--ink);font:15px/1.5 var(--sans)}dialog::backdrop{background:#0009}dialog h2{font:800 22px var(--show);margin-bottom:8px;padding:0}dialog ul{margin:0 0 16px;padding-left:18px}dialog button{min-height:44px;padding:8px 18px;border:0;border-radius:12px;background:var(--hero);color:#fff;font:700 15px var(--sans);cursor:pointer}
.wait{display:grid;place-items:center;min-height:140px;padding:20px;border-radius:20px;background:var(--bg);color:var(--mute);text-align:center}
.panel{display:grid;gap:12px;padding:12px;background:var(--ground)}.p-mid,.p-foot{display:grid;gap:12px}.p-foot{grid-template-columns:repeat(2,minmax(0,1fr))}
.p-hero{order:-1;gap:14px}.p-hero .top{display:flex;justify-content:space-between;align-items:center;gap:12px;padding-right:28px;font-size:14px}.p-hero>.who{top:7px;right:6px}.brand{display:flex;align-items:center;gap:7px;font:800 18px var(--show)}
.lead{display:flex;flex-direction:column;gap:14px}h1{font:800 clamp(30px,5cqi,44px)/1 var(--show);letter-spacing:-.03em;text-wrap:balance}.best span{display:block;font-size:14px}.best span:first-child{font-size:16px;font-weight:500}.best strong{color:var(--bolt);font-size:26px}
.p-map .pic{min-height:min(var(--tall),120cqi)}
@container (max-width:999px){.gap .p-hero .top{padding-left:30px}}
@container (min-width:400px){.narrow{display:none}}
@container (min-width:680px){.p-foot{grid-template-columns:repeat(4,minmax(0,1fr))}.p-mid{grid-template-columns:minmax(0,1.6fr) minmax(0,1fr)}.lead{flex-direction:row;justify-content:space-between;align-items:flex-end;gap:32px}.lead h1{max-width:12em}.best{text-align:right;flex:none}}
@container (min-width:1000px){.gap .p-map h2{padding-left:30px}.panel{height:var(--panel-height,calc(100vh - var(--header-height,56px)));min-height:740px;grid-template-columns:minmax(300px,29%) minmax(0,1fr);grid-template-rows:minmax(0,1.32fr) minmax(0,1fr) minmax(0,.72fr)}.p-map{grid-row:1/-1;order:-2}.p-map,.p-mid,.p-foot{min-height:0}.p-mid,.p-foot{grid-template-rows:minmax(0,1fr)}.panel .pic{min-height:0;flex-basis:0}.p-hero{padding:18px 24px 14px}}`;

  if (!document.getElementById('wpg-fonts')) {   // faces only load from the page itself, not from inside a card
    const s = document.createElement('style'); s.id = 'wpg-fonts';
    s.textContent = `@font-face{font-family:"Red Hat Display";font-weight:700 800;font-display:swap;src:url(${FILES}display.woff2) format("woff2")}@font-face{font-family:"Red Hat Text";font-weight:400 700;font-display:swap;src:url(${FILES}text.woff2) format("woff2")}`;
    document.head.append(s);
  }

  // ---------- the elements ----------
  class Base extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({mode: 'open'}).innerHTML = `<style>${CSS}</style><div class="root"></div><dialog><h2>Who the figures come from</h2><ul></ul><button type="button">Close</button></dialog>`;
      this.rootBox = this.shadowRoot.querySelector('.root'); this.box = this.shadowRoot.querySelector('dialog');
      this.box.querySelector('button').onclick = () => this.box.close();
      this.rootBox.addEventListener('click', e => {
        if (!e.target.closest('.who')) return;
        this.box.querySelector('ul').innerHTML = (store.data?.credits || []).map(c => `<li>${esc(c)}</li>`).join(''); this.box.showModal();
      });
      this.sizes = new ResizeObserver(() => { cancelAnimationFrame(this.frame); this.frame = requestAnimationFrame(() => this.draw()); });
    }
    set hass(h) { store.hass = h; this.dark = h.themes?.darkMode; this.theme(); if (this.isConnected) due(); }
    connectedCallback() { store.cards.add(this); this.sizes.observe(this); this.render(); due(); }
    disconnectedCallback() { store.cards.delete(this); this.sizes.disconnect(); }
    theme() { const t = this.config?.theme; this.toggleAttribute('dark', t === 'dark' || (t !== 'light' && !!this.dark)); }
    render() {
      if (!this.config) return;
      const d = store.data, old = store.error && Date.now() - store.good > 18e5;   // half an hour without an answer: better nothing than old figures
      if (!d || old) { this.rootBox.innerHTML = `<div class="wait">${esc(store.error || 'Fetching Britain’s figures')}</div>`; return; }
      this.rootBox.innerHTML = this.html(d); this.draw();
    }
    // Pictures are drawn after the layout settles, at the size they were given
    draw() {
      if (!store.data) return;
      const list = [...this.shadowRoot.querySelectorAll('[data-pic]')], sizes = list.map(p => [p.clientWidth, p.clientHeight]);
      list.forEach((p, i) => { const [w, h] = sizes[i]; if (w < 60 || h < 40 || p.dataset.size === `${w} ${h}`) return; p.dataset.size = `${w} ${h}`; p.innerHTML = PICS[p.dataset.pic](store.data, w, h); });
    }
  }
  class Panel extends Base {
    setConfig(c) { this.config = c; this.theme(); this.render(); }
    html(d) { return panel(d).replace('"panel"', this.config.menu_gap ? '"panel gap"' : '"panel"'); }
    getCardSize() { return 16; }
    getGridOptions() { return {columns: 'full', min_columns: 12}; }
    static getStubConfig() { return {}; }
    static getConfigForm() { return {schema: [THEME, {name: 'menu_gap', selector: {boolean: {}}}], computeLabel: s => s.name === 'theme' ? 'Colours' : 'Leave room for a menu button, top left'}; }
  }
  const THEME = {name: 'theme', selector: {select: {mode: 'dropdown', options: [{value: 'auto', label: 'Same as Home Assistant'}, {value: 'light', label: 'Light'}, {value: 'dark', label: 'Dark'}]}}};
  class Card extends Base {
    setConfig(c) { if (!CARDS[c.card]) throw new Error(`Choose a card: ${Object.keys(CARDS).join(', ')}`); this.config = c; this.theme(); this.render(); }
    html(d) { return CARDS[this.config.card][1](d).replace('</h2>', '</h2>' + INFO); }
    getCardSize() { return this.config?.card === 'map' ? 11 : 5; }
    getGridOptions() { return {columns: this.config?.card === 'mix-day' ? 12 : 6, min_columns: 6}; }
    static getStubConfig() { return {card: 'best-time'}; }
    static getConfigForm() { return {schema: [{name: 'card', required: true, selector: {select: {mode: 'dropdown', options: Object.entries(CARDS).map(([value, [label]]) => ({value, label}))}}}, THEME], computeLabel: s => s.name === 'card' ? 'What to show' : 'Colours'}; }
  }
  if (!customElements.get('where-power-goes-panel')) {
    customElements.define('where-power-goes-panel', Panel); customElements.define('where-power-goes-card', Card);
    (window.customCards ||= []).push(
      {type: 'where-power-goes-panel', name: 'Where Power Goes: display panel', description: 'Britain’s electricity on one screen, for a wall tablet.', preview: false, documentationURL: SITE},
      {type: 'where-power-goes-card', name: 'Where Power Goes: card', description: 'One picture at a time: the cleanest time to use power, the map, your region and more.', preview: true, documentationURL: SITE});
  }
})();
