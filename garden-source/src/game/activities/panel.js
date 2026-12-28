// ============================================================================
// The card that every activity uses: a title, a line of help, something to look at and buttons.
// Buttons can be clicked, tapped or pressed on the keyboard (`code`, for example 'Digit1').
// ============================================================================
const CSS = `
.act-panel { position: fixed; z-index: 46; left: 50%; bottom: 104px; transform: translateX(-50%); width: min(372px, calc(100vw - 24px)); padding: 12px 14px 13px;
  border-radius: 16px; border: 1px solid rgba(242, 229, 201, .28); background: rgba(22, 26, 36, .92); backdrop-filter: blur(12px); box-shadow: 0 14px 34px rgba(8, 12, 20, .5);
  color: #f4ead6; font-family: 'DM Sans', system-ui, sans-serif; text-align: center; }
.act-panel.side { left: auto; right: 18px; bottom: auto; top: 50%; transform: translateY(-50%); width: min(304px, calc(100vw - 24px)); }
.act-panel.tall { bottom: 50%; transform: translate(-50%, 50%); width: min(660px, calc(100vw - 24px)); max-height: 84vh; overflow-y: auto; scrollbar-width: thin; scrollbar-color: rgba(242, 229, 201, .35) transparent; }
.act-panel h3 { margin: 0; font: 600 11.5px 'DM Sans', sans-serif; letter-spacing: .13em; text-transform: uppercase; color: #f5d292; }
.act-panel .act-text { margin: 5px 0 8px; font-size: 14px; line-height: 1.4; min-height: 20px; }
.act-panel .act-view { margin: 0 auto 8px; }
.act-panel canvas.act-canvas { position: static; display: block; margin: 0 auto; max-width: 100%; }
.act-panel .act-buttons { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; }
.act-btn { position: relative; min-height: 38px; padding: 7px 12px; border-radius: 11px; border: 1px solid rgba(242, 229, 201, .3); background: rgba(255, 255, 255, .06); color: #fff7ea;
  font: 600 13px 'DM Sans', sans-serif; cursor: pointer; }
.act-btn:hover { border-color: #f5d292; background: rgba(245, 210, 146, .16); }
.act-btn.main { border-color: #f5d292; background: rgba(245, 210, 146, .2); color: #ffe9bf; }
.act-btn[aria-pressed='true'] { border-color: #f5d292; background: rgba(245, 210, 146, .28); }
.act-btn:disabled { opacity: .4; cursor: default; }
.act-btn.big { font-size: 22px; min-width: 50px; padding: 6px 9px 10px; line-height: 1.2; }
.act-btn kbd { font: 600 9.5px 'DM Sans', sans-serif; margin-left: 6px; padding: 1px 4px; border-radius: 4px; border: 1px solid rgba(245, 210, 146, .45); color: #f5d292; background: rgba(12, 14, 22, .7); }
.act-btn.big kbd { position: absolute; right: 2px; bottom: 2px; margin: 0; font-size: 8.5px; padding: 0 3px; }
.act-meter { height: 12px; border-radius: 99px; background: rgba(255, 255, 255, .12); overflow: hidden; position: relative; margin: 0 4px 7px; }
.act-meter i { position: absolute; inset: 0 auto 0 0; width: 0; border-radius: 99px; background: #9fd98a; }
.act-meter label { position: absolute; left: 8px; top: -1px; font-size: 9.5px; line-height: 14px; letter-spacing: .06em; color: #fff; text-shadow: 0 1px 3px #000; }
.act-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(94px, 1fr)); gap: 8px; text-align: center; margin-bottom: 10px; }
.act-card { padding: 8px 6px; border-radius: 12px; background: rgba(255, 255, 255, .05); border: 1px solid rgba(255, 255, 255, .09); font-size: 11.5px; line-height: 1.3; }
.act-card b { display: block; font-size: 12.5px; color: #fff7ea; }
.act-card small { opacity: .72; }
.act-card svg { width: 74px; height: 42px; }
body.capturing-postcard .act-panel { display: none; }
@media (max-width: 720px) { .act-panel { bottom: 128px; } .act-panel.side { top: auto; bottom: 128px; right: 50%; transform: translateX(50%); } }
@media (pointer: coarse) { .act-btn kbd { display: none; } }
`;
let styled = false;

export const keyLabel = (code) => String(code || '').replace(/^(Digit|Key)/, '');

export function createPanel(kind = '') {
  if (!styled) {
    styled = true;
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
  }
  const el = document.createElement('section');
  el.className = `act-panel ${kind}`;
  el.hidden = true;
  el.innerHTML = '<h3></h3><div class="act-text" aria-live="polite"></div><div class="act-view"></div><div class="act-buttons"></div>';
  document.body.appendChild(el);
  const [titleEl, textEl, view, row] = el.children;
  let buttons = [];
  let shown = '';

  return {
    el,
    view,
    get open() {
      return !el.hidden;
    },
    show(title) {
      titleEl.textContent = title;
      el.hidden = false;
    },
    hide() {
      el.hidden = true;
      this.setButtons([]);
      view.replaceChildren();
    },
    title(text) {
      if (titleEl.textContent !== text) titleEl.textContent = text;
    },
    text(text) {
      if (textEl.textContent !== text) textEl.textContent = text;
    },
    /** [{ label, code, run, main, big, on, off, title }]; `on` marks the chosen one, `off` greys it out */
    setButtons(list) {
      buttons = list.filter(Boolean);
      const key = JSON.stringify(buttons.map((b) => [b.label, b.code, b.main, b.big, b.on, b.off]));
      if (key === shown) return; // same look: the new `run` functions are picked up from `buttons`
      shown = key;
      row.replaceChildren(...buttons.map((b, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `act-btn${b.main ? ' main' : ''}${b.big ? ' big' : ''}`;
        btn.textContent = b.label;
        if (b.title) btn.title = b.title;
        if (b.on !== undefined) btn.setAttribute('aria-pressed', String(!!b.on));
        btn.disabled = !!b.off;
        if (b.code) {
          const k = document.createElement('kbd');
          k.textContent = keyLabel(b.code);
          btn.appendChild(k);
        }
        btn.onclick = () => buttons[i]?.run?.();
        return btn;
      }));
    },
    /** True when one of the buttons has this key. */
    press(code) {
      if (el.hidden) return false;
      const b = buttons.find((x) => x.code === code);
      if (!b) return false;
      if (!b.off) b.run?.();
      return true;
    }
  };
}

/** Two thin bars used by fishing and cooking. */
export function meter(label, color) {
  const el = document.createElement('div');
  el.className = 'act-meter';
  el.innerHTML = `<i style="background:${color}"></i><label></label>`;
  el.lastChild.textContent = label;
  return {
    el,
    set(v, col = color) {
      el.firstChild.style.width = `${Math.round(Math.min(1, Math.max(0, v)) * 100)}%`;
      el.firstChild.style.background = col;
    }
  };
}

/** The online database drops empty lists and gaps in lists, so states that have them travel as text. */
export const pack = (v) => JSON.stringify(v);
export function unpack(text) {
  try {
    return typeof text === 'string' && text.length < 4000 ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

/** Small saved state that survives a reload; stays in this browser. */
export function store(key, fallback) {
  let value = fallback;
  try {
    const raw = JSON.parse(localStorage.getItem(key) || 'null');
    if (raw && typeof raw === 'object') value = Array.isArray(fallback) ? (Array.isArray(raw) ? raw : fallback) : { ...fallback, ...raw };
  } catch {
    // unreadable or blocked storage: start fresh
  }
  return {
    get value() {
      return value;
    },
    save(next = value) {
      value = next;
      try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
      } catch {
        return false; // storage full or blocked: kept for this visit only
      }
    }
  };
}
