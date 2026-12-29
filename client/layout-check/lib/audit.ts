import type { LayoutIssue, RuleId } from './rules';

/**
 * Measure the rendered page and report layout problems. Runs inside the browser through
 * `page.evaluate`, so it must not reference anything outside its own body.
 *
 * When a dialog or menu is open, only the topmost one is checked.
 */
export function auditLayout(): LayoutIssue[] {
  const issues: LayoutIssue[] = [];
  const TOL = 2;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const styles = new Map<Element, CSSStyleDeclaration>();
  const css = (el: Element) => {
    let s = styles.get(el);
    if (!s) {
      s = getComputedStyle(el);
      styles.set(el, s);
    }
    return s;
  };
  const rect = (el: Element) => el.getBoundingClientRect();
  const visible = (el: Element) => {
    const r = rect(el);
    if (r.width < 1 || r.height < 1) return false;
    const check = (el as HTMLElement).checkVisibility;
    return check
      ? check.call(el, { opacityProperty: true, visibilityProperty: true })
      : css(el).visibility !== 'hidden';
  };

  const describe = (el: Element): string => {
    const id = el.getAttribute('data-testid');
    if (id) return `[data-testid=${id}]`;
    const classes = [...el.classList]
      .filter((c) => !/^(v-theme--|v-locale--|mdi$|v-btn--size|v-input--density|v-field--|v-input--|v-btn--variant|v-btn--density|v-btn--elevated|v-card--|v-list--|[mp][atrblxy]?-\d|d-|flex-|align-|justify-|text-)/.test(c))
      .slice(0, 2);
    let label = '';
    if (el.classList.contains('v-input')) {
      label = el.querySelector('label, .v-label')?.textContent ?? '';
    } else if (el.matches('button, .v-btn, .v-tab, label, h1, h2, h3, h4, .v-card-title')) {
      label = el.textContent ?? '';
    }
    label = label.replace(/\s+/g, ' ').trim().slice(0, 40);
    return `${el.tagName.toLowerCase()}${classes.map((c) => `.${c}`).join('')}${label ? ` "${label}"` : ''}`;
  };
  const scopeOf = (el: Element) => {
    const owner = el.parentElement?.closest('[data-testid]');
    return owner ? `${owner.getAttribute('data-testid')} > ` : '';
  };
  const componentOf = (el: Element): string | undefined => {
    type Inst = { type?: { __file?: string; name?: string }; parent?: Inst };
    let inst = (el as Element & { __vueParentComponent?: Inst }).__vueParentComponent;
    while (inst) {
      const file = inst.type?.__file;
      if (file && !file.includes('node_modules')) {
        return file.replace(/^.*?\/client\//, '');
      }
      inst = inst.parent;
    }
    return undefined;
  };
  const report = (rule: RuleId, el: Element, detail: string) => {
    const r = rect(el);
    issues.push({
      rule,
      target: `${scopeOf(el)}${describe(el)}`,
      detail,
      component: componentOf(el),
      box: {
        x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height),
      },
    });
  };
  const px = (n: number) => `${Math.round(n)}px`;

  // Scope: the topmost open dialog or menu, otherwise the app.
  const overlays = [...document.querySelectorAll('.v-overlay--active:not(.v-tooltip):not(.v-snackbar)')]
    .map((o) => o.querySelector(':scope > .v-overlay__content'))
    .filter((c): c is Element => !!c && visible(c));
  overlays.sort((a, b) => Number(css(a.parentElement!).zIndex) - Number(css(b.parentElement!).zIndex));
  const overlay = overlays[overlays.length - 1];
  const root = overlay ?? document.querySelector('.v-application') ?? document.body;

  if (!overlay) {
    const doc = document.documentElement;
    if (doc.scrollWidth > vw + TOL) {
      report('page-scroll', doc, `page is ${px(doc.scrollWidth - vw)} wider than the viewport`);
    }
  } else {
    const r = rect(overlay);
    const isDialog = overlay.parentElement!.classList.contains('v-dialog');
    const out = Math.max(-r.left, -r.top, r.right - vw, r.bottom - vh);
    if (out > TOL) {
      report(isDialog ? 'dialog-offscreen' : 'menu-offscreen', overlay.firstElementChild ?? overlay, `${px(out)} past the viewport edge`);
    }
    if (isDialog) {
      const card = overlay.querySelector(':scope > .v-card') ?? overlay;
      const actions = [...card.querySelectorAll('.v-card-actions')].filter(visible).pop();
      if (actions) {
        const a = rect(actions);
        const c = rect(card);
        const hidden = Math.max(a.bottom - Math.min(c.bottom, vh), Math.max(c.top, 0) - a.top, a.right - Math.min(c.right, vw));
        if (hidden > TOL) report('actions-hidden', actions, `${px(hidden)} of the action bar is out of view`);
      }
    }
  }

  const all = [...root.querySelectorAll('*')].filter((el) => (
    el instanceof HTMLElement && !el.closest('.geojs-map, .v-tooltip')
  ));
  const shown = all.filter(visible);

  // Horizontal overflow out of clipping or card-like containers.
  const containers = shown.filter((el) => {
    const s = css(el);
    if (el.matches('input, textarea, select, .v-field, .v-field *, .v-slide-group__container, .v-table__wrapper, .v-btn, .v-btn *, .v-chip, .v-chip *, .v-selection-control, .v-selection-control *')) return false;
    return s.overflowX !== 'visible' || el.matches('.v-card, .v-card-text, .v-card-title, .v-card-actions, .v-expansion-panel-text');
  });
  containers.forEach((box) => {
    const s = css(box);
    if (s.overflowX === 'auto' || s.overflowX === 'scroll') {
      // Dialog bodies should not need a horizontal scrollbar.
      const extra = box.scrollWidth - box.clientWidth;
      if (box.matches('.v-dialog .v-card, .v-dialog .v-card-text') && extra > TOL + 1) {
        report('overflow-x', box, `scrolls ${px(extra)} horizontally`);
      }
      return;
    }
    if (s.textOverflow === 'ellipsis') return;
    const b = rect(box);
    const left = b.left + parseFloat(s.borderLeftWidth);
    const right = b.right - parseFloat(s.borderRightWidth);
    // Report the outermost descendant that spills.
    const walk = (parent: Element): boolean => {
      for (const child of parent.children) {
        if (!(child instanceof HTMLElement) || !visible(child)) continue;
        const cs = css(child);
        if (cs.position === 'absolute' || cs.position === 'fixed') continue;
        if (child.matches('.v-overlay__content, .v-card__underlay, .v-card__overlay')) continue;
        const r = rect(child);
        // A v-row's negative margin and a v-col's padding are expected to reach past
        // the parent; only their content matters.
        const isRow = child.classList.contains('v-row');
        const isCol = /(^|\s)v-col(\s|-|$)/.test(child.className);
        const insetL = isCol ? parseFloat(cs.paddingLeft) : 0;
        const insetR = isCol ? parseFloat(cs.paddingRight) : 0;
        const spill = Math.max(r.right - insetR - right, left - (r.left + insetL));
        if (spill > TOL + 1 && !isRow) {
          report('overflow-x', child, `spills ${px(spill)} out of ${describe(box)}`);
          return true;
        }
        if (cs.overflowX === 'visible' && walk(child)) return true;
      }
      return false;
    };
    walk(box);
  });

  // Floating field labels that cross a bordered or clipping ancestor.
  shown.filter((el) => el.matches('.v-field-label--floating')).forEach((label) => {
    const field = label.closest('.v-field');
    if (!field || field.classList.contains('v-field--variant-outlined')) return;
    const l = rect(label);
    let a = field.parentElement;
    while (a && a !== root.parentElement) {
      const s = css(a);
      const bordered = parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== 'none';
      const clips = s.overflowY !== 'visible';
      if (bordered || clips) {
        const top = rect(a).top + parseFloat(s.borderTopWidth);
        // Ignore fields scrolled partly out of view.
        if (!(clips && a.scrollTop > 0) && l.top < top - 1) {
          report('label-overflow', label.closest('.v-input') ?? label, `label crosses the top of ${describe(a)} by ${px(top - l.top)}`);
        }
        return;
      }
      a = a.parentElement;
    }
  });

  // Controls that overlap each other.
  const controls = shown.filter((el) => el.matches('.v-input, .v-btn') && !el.parentElement?.closest('.v-input, .v-btn'));
  // The visible part of a control, clipped by its scrolling ancestors.
  const controlBox = (el: Element) => {
    const inner = el.matches('.v-input') ? el.querySelector('.v-input__control') ?? el : el;
    const r = rect(inner);
    let { left, top, right, bottom } = r;
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      const s = css(a);
      if (s.overflowX === 'visible' && s.overflowY === 'visible') continue;
      const c = rect(a);
      left = Math.max(left, c.left);
      top = Math.max(top, c.top);
      right = Math.min(right, c.right);
      bottom = Math.min(bottom, c.bottom);
    }
    return { left, top, right, bottom };
  };
  const boxes = controls.map((el) => ({ el, r: controlBox(el) }));
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i];
      const b = boxes[j];
      const w = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
      const h = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
      if (w <= 4 || h <= 4) continue;
      // Only flag pairs that are both actually painted at the overlap.
      const hit = document.elementFromPoint(Math.max(a.r.left, b.r.left) + w / 2, Math.max(a.r.top, b.r.top) + h / 2);
      if (!hit || !(a.el.contains(hit) || b.el.contains(hit))) continue;
      report('control-overlap', a.el, `overlaps ${describe(b.el)} by ${px(w)} x ${px(h)}`);
    }
  }

  // Inputs squeezed too narrow.
  shown.filter((el) => el.matches('.v-text-field .v-field')).forEach((field) => {
    const w = rect(field).width;
    if (w < 48) report('control-cramped', field.closest('.v-input') ?? field, `field is only ${px(w)} wide`);
  });

  // Text cut off by its own box.
  shown.forEach((el) => {
    const hasText = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim());
    if (!hasText) return;
    const s = css(el);
    if (s.textOverflow === 'ellipsis' || s.webkitLineClamp !== 'none') return;
    if (el.closest('.v-field__input, .v-field-label, input, textarea')) return;
    const over = el.scrollWidth - el.clientWidth;
    if (el.clientWidth > 0 && over > TOL + 1 && (s.overflowX === 'hidden' || s.overflowX === 'clip')) {
      report('text-clipped', el, `${px(over)} of text is cut off`);
    }
  });

  // One issue per rule and target.
  const seen = new Set<string>();
  return issues.filter((i) => {
    const k = `${i.rule}|${i.target}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
