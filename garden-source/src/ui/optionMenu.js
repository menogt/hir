// ============================================================================
// OPTION MENU — a small list under an icon-bar button: every choice is shown by name, the current
// one is marked. Click or press its number to pick; Esc, a click elsewhere or another panel closes it.
// ============================================================================
import { icon } from './cloth.js';

let openMenu = null;

export function closeOptionMenus() {
  openMenu?.close();
}

/**
 * @param {{ button: HTMLElement, anchor?: HTMLElement, title: string, options: { id: string, icon: string, label: string, hint: string }[],
 *   getValue: () => string, onPick: (id: string) => void, onOpen?: () => void }} spec
 */
export function createOptionMenu({ button, anchor = button, title, options, getValue, onPick, onOpen }) {
  const root = document.createElement('div');
  root.className = 'option-menu';
  root.hidden = true;
  root.setAttribute('role', 'radiogroup');
  root.setAttribute('aria-label', title);
  const head = document.createElement('strong');
  head.textContent = title;
  root.append(head);
  const rows = options.map((o, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.option = o.id;
    b.setAttribute('role', 'radio');
    b.innerHTML = `<span class="om-icon">${icon(o.icon)}</span><span class="om-text"><b>${o.label}</b><small>${o.hint}</small></span><kbd>${i + 1}</kbd>`;
    b.onclick = () => pick(o.id);
    root.append(b);
    return b;
  });
  document.body.append(root);
  button.setAttribute('aria-haspopup', 'true');
  button.setAttribute('aria-expanded', 'false');

  const menu = {
    get isOpen() {
      return !root.hidden;
    },
    refresh() {
      const value = getValue();
      rows.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.option === value)));
    },
    open() {
      closeOptionMenus();
      onOpen?.();
      menu.refresh();
      root.hidden = false;
      const r = anchor.getBoundingClientRect();
      const left = Math.min(r.left + r.width / 2 - root.offsetWidth / 2, innerWidth - root.offsetWidth - 10);
      root.style.left = `${Math.max(10, left)}px`;
      root.style.top = `${r.bottom + 10}px`;
      button.setAttribute('aria-expanded', 'true');
      openMenu = menu;
    },
    close() {
      root.hidden = true;
      button.setAttribute('aria-expanded', 'false');
      if (openMenu === menu) openMenu = null;
    },
    toggle() {
      if (menu.isOpen) menu.close();
      else menu.open();
    },
    contains: (el) => root.contains(el) || button.contains(el),
    pickNumber(n) {
      if (!options[n - 1]) return false;
      pick(options[n - 1].id);
      return true;
    }
  };
  function pick(id) {
    if (id !== getValue()) onPick(id);
    menu.close();
  }
  button.addEventListener('click', menu.toggle);
  return menu;
}

/** The pouch: buttons that are needed less often. It closes like the menus, and whenever one of its buttons opens one. */
export function createPouch({ button, root, onOpen }) {
  button.setAttribute('aria-expanded', 'false');
  button.setAttribute('aria-controls', root.id);
  const pouch = {
    open() {
      closeOptionMenus();
      onOpen?.();
      root.hidden = false;
      button.setAttribute('aria-expanded', 'true');
      openMenu = pouch;
    },
    close() {
      if (root.contains(document.activeElement)) button.focus();
      root.hidden = true;
      button.setAttribute('aria-expanded', 'false');
      if (openMenu === pouch) openMenu = null;
    },
    contains: (el) => root.contains(el) || button.contains(el),
    pickNumber: () => false
  };
  button.addEventListener('click', () => (root.hidden ? pouch.open() : pouch.close()));
  // Sound is only switched, so the pouch stays open to show it; everything else happens in the garden
  root.addEventListener('click', (e) => {
    const pressed = e.target.closest('button');
    if (pressed && pressed.id !== 'sound') pouch.close();
  });
  return pouch;
}

// Both run before the game's own handlers, so a click that closes the menu does not also attack or walk
document.addEventListener(
  'pointerdown',
  (e) => {
    if (!openMenu || openMenu.contains(e.target)) return;
    openMenu.close();
    if (e.target.tagName === 'CANVAS') e.stopPropagation();
  },
  true
);
addEventListener(
  'keydown',
  (e) => {
    if (!openMenu || e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (n && openMenu.pickNumber(Number(n[1]))) {
      e.preventDefault();
      e.stopPropagation();
    } else if (['Escape', 'Enter', 'KeyB', 'KeyG', 'KeyM', 'KeyJ'].includes(e.code)) {
      openMenu.close();
    }
  },
  true
);
addEventListener('resize', closeOptionMenus);
