// Panel 2 — Point Addition (the core interaction).
//
// Over ℝ: drag P and Q; the chord/tangent, third intersection, reflection, and
// the algebra (λ, x₃, y₃) all update in the same frame. Over 𝔽_p: click two
// lattice points; the same formulas run exactly in BigInt. The toggle compares
// two distinct groups whose operations have the same algebraic form.

import { addConstruction, isSingular, rhs } from '../math/curve-real';
import {
  add as fpAdd,
  enumeratePoints,
  isOnCurve,
  negate as fpNegate,
  scalarMul,
} from '../math/curve-fp';
import { FP_PRESETS, REAL_PRESETS, realPointAtX, type FpPreset } from '../math/curves';
import { mod, modInv } from '../math/field';
import { FieldGridRenderer } from '../render/field-grid';
import { PlaneRenderer } from '../render/plane';
import type { FpCurve, FpPoint, RealConstruction, RealCurve, RealPoint } from '../math/types';
import { el, onResize } from './dom';

const fmt = (n: number) => (Object.is(n, -0) ? 0 : n).toFixed(3);

// All finite-field presets are offered. Plottable ones (small p) use the lattice;
// secp256k1 is too large to draw, so it gets a numeric, copyable point-add reveal.
const FP_LIST = FP_PRESETS;

export function panelAdd(): HTMLElement {
  // ── Real-world state ──────────────────────────────────────────────────────
  let realIdx = 0;
  let realCurve: RealCurve = REAL_PRESETS[realIdx].curve;
  let P: RealPoint = realPointAtX(realCurve, REAL_PRESETS[realIdx].suggestedX[0]);
  let Q: RealPoint = realPointAtX(realCurve, REAL_PRESETS[realIdx].suggestedX[1]);
  let doubling = false;
  let showInverse = false;
  let dragging: 'p' | 'q' | null = null;

  // ── Finite-field state ────────────────────────────────────────────────────
  let fpIdx = 0;
  let fpCurve: FpCurve = FP_LIST[fpIdx].curve;
  let fpP: FpPoint = FP_LIST[fpIdx].G ?? null;
  let fpQ: FpPoint = null;
  // null means two different things for Q: "not picked yet" (the initial state,
  // which prompts the user to choose) and "deliberately set to O" (the P + O = P
  // example). Without this flag the identity example silently renders as the
  // prompt and never shows the verdict it advertises.
  let fpQChosen = false;
  let nextClick: 'p' | 'q' = 'q';

  let mode: 'real' | 'fp' = 'real';

  // ── DOM ───────────────────────────────────────────────────────────────────
  const realCanvas = el('canvas', {
    class: 'curve-canvas',
    tabindex: '0',
    role: 'img',
    'aria-label':
      'Elliptic curve over the reals. Drag points P and Q, or use arrow keys, to compute their sum. The result is reported in text below.',
  });
  // aria-live so screen readers announce the recomputed sum as points move.
  const realReadout = el('div', { class: 'readout', role: 'status', 'aria-live': 'polite' });
  const fpCanvas = el('canvas', {
    class: 'grid-canvas',
    role: 'img',
    'aria-label': 'Finite-field point lattice. Use the P and Q menus to choose points.',
  });
  const fpReadout = el('div', { class: 'readout', role: 'status', 'aria-live': 'polite' });

  // Keyboard-accessible point pickers for the 𝔽ₚ lattice (equivalent to clicking).
  const fpSelP = el('select', { 'aria-label': 'Point P' }) as HTMLSelectElement;
  const fpSelQ = el('select', { 'aria-label': 'Point Q' }) as HTMLSelectElement;

  const curveSelectReal = el(
    'select',
    { 'aria-label': 'Real teaching curve' },
    REAL_PRESETS.map((p, i) => el('option', { value: String(i) }, [p.label])),
  ) as HTMLSelectElement;

  const curveSelectFp = el(
    'select',
    { 'aria-label': 'Finite-field curve' },
    FP_LIST.map((p, i) => el('option', { value: String(i) }, [p.label])),
  ) as HTMLSelectElement;

  const realView = el('div', {
    class: 'mode-view',
    role: 'tabpanel',
    id: 'cl-panel-real',
    'aria-labelledby': 'cl-tab-real',
    tabindex: '0',
  });
  const fpView = el('div', {
    class: 'mode-view',
    role: 'tabpanel',
    id: 'cl-panel-fp',
    'aria-labelledby': 'cl-tab-fp',
    tabindex: '0',
    hidden: true,
  });

  let plane: PlaneRenderer | null = null;
  let grid: FieldGridRenderer | null = null;

  // ── Real rendering / interaction ──────────────────────────────────────────
  function realConstruction(): RealConstruction {
    return addConstruction(realCurve, P, doubling && P ? { ...P } : Q);
  }

  function drawReal() {
    if (!plane) return;
    const c = realConstruction();
    plane.draw({ construction: c, dragging, showInverse });
    realReadout.replaceChildren(renderRealReadout(realCurve, c));
  }

  function constrainToCurve(x: number, signY: number): RealPoint {
    const [x0, x1] = REAL_PRESETS[realIdx].xRange;
    const cx = Math.max(x0, Math.min(x1, x));
    const r = rhs(realCurve, cx);
    if (r < 0) return null;
    return { x: cx, y: signY >= 0 ? Math.sqrt(r) : -Math.sqrt(r) };
  }

  function pointerMove(clientX: number) {
    if (!plane || !dragging) return;
    const rect = realCanvas.getBoundingClientRect();
    const wx = plane.toWorldX(clientX - rect.left);
    const cur = dragging === 'p' ? P : Q;
    const sign = cur ? Math.sign(cur.y) || 1 : 1;
    const moved = constrainToCurve(wx, sign);
    if (!moved) return;
    if (dragging === 'p') P = moved;
    else Q = moved;
    drawReal();
  }

  realCanvas.addEventListener('pointerdown', (e) => {
    if (!plane) return;
    const rect = realCanvas.getBoundingClientRect();
    const hit = plane.hitTest(e.clientX - rect.left, e.clientY - rect.top);
    // In doubling mode only P is draggable.
    dragging = doubling ? (hit ? 'p' : null) : hit;
    if (dragging) {
      realCanvas.setPointerCapture(e.pointerId);
      drawReal();
    }
  });
  realCanvas.addEventListener('pointermove', (e) => pointerMove(e.clientX));
  realCanvas.addEventListener('pointerup', () => {
    dragging = null;
    drawReal();
  });
  realCanvas.addEventListener('keydown', (e) => {
    const target = e.shiftKey && !doubling ? 'q' : 'p';
    const cur = target === 'p' ? P : Q;
    if (!cur) return;
    const stepPx = 6;
    const dx = e.key === 'ArrowLeft' ? -stepPx : e.key === 'ArrowRight' ? stepPx : 0;
    if (dx === 0) {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        // Flip branch.
        const flipped = constrainToCurve(cur.x, -Math.sign(cur.y) || 1);
        if (flipped) {
          if (target === 'p') P = flipped;
          else Q = flipped;
          drawReal();
        }
        e.preventDefault();
      }
      return;
    }
    if (!plane) return;
    const worldStep = dx / 60;
    const moved = constrainToCurve(cur.x + worldStep, Math.sign(cur.y) || 1);
    if (moved) {
      if (target === 'p') P = moved;
      else Q = moved;
      drawReal();
    }
    e.preventDefault();
  });

  // ── Finite-field interaction ──────────────────────────────────────────────
  // The lattice (mouse) and the P/Q <select>s (keyboard) are two views of the
  // same fpP/fpQ state, kept in sync so the demo is fully keyboard-operable.
  let fpPoints: FpPoint[] = enumeratePoints(fpCurve);

  const fpPointLabel = (pt: FpPoint) => (pt ? `(${pt.x}, ${pt.y})` : 'O (∞)');
  const indexOfPoint = (pt: FpPoint) =>
    fpPoints.findIndex((q) =>
      q === null ? pt === null : pt !== null && q.x === pt.x && q.y === pt.y,
    );

  function populateFpSelects() {
    fpPoints = enumeratePoints(fpCurve);
    for (const sel of [fpSelP, fpSelQ]) {
      sel.replaceChildren(
        ...fpPoints.map((pt, i) => el('option', { value: String(i) }, [fpPointLabel(pt)])),
      );
    }
    syncFpSelects();
  }
  function syncFpSelects() {
    const ip = indexOfPoint(fpP);
    const iq = indexOfPoint(fpQ);
    if (ip >= 0) fpSelP.value = String(ip);
    fpSelQ.selectedIndex = fpQChosen ? iq : -1;
  }

  function drawFp() {
    const plottable = FP_LIST[fpIdx].plottable;
    if (plottable) {
      if (!grid) return;
      const c = fpConstruction(fpCurve, fpP, fpQ, fpQChosen);
      grid.draw({ p: fpP, q: fpQ, sum: c.sum, thirdIntersection: c.third });
      fpReadout.replaceChildren(renderFpReadout(fpCurve, fpP, fpQ, fpQChosen));
    } else {
      // secp256k1: no lattice (too large to enumerate), exact numeric readout.
      fpReadout.replaceChildren(renderFpNumeric(fpCurve, fpP, fpQ));
    }
  }

  /** Show the lattice controls for small curves, the numeric controls for secp256k1. */
  function updateFpMode() {
    const plottable = FP_LIST[fpIdx].plottable;
    for (const elm of [fpCanvas, fpHint, fpPickers, fpExamplesGroup, fpLatticeNote])
      elm.hidden = !plottable;
    for (const elm of [fpPresetWrap, fpNumericNote]) elm.hidden = plottable;
  }

  fpSelP.addEventListener('change', () => {
    fpP = fpPoints[Number(fpSelP.value)] ?? null;
    drawFp();
  });
  fpSelQ.addEventListener('change', () => {
    fpQ = fpPoints[Number(fpSelQ.value)] ?? null;
    fpQChosen = true;
    drawFp();
  });

  fpCanvas.addEventListener('pointerdown', (e) => {
    if (!grid) return;
    const rect = fpCanvas.getBoundingClientRect();
    const hit = grid.hitTest(e.clientX - rect.left, e.clientY - rect.top);
    if (!hit) return;
    if (nextClick === 'p') {
      fpP = hit;
      nextClick = 'q';
    } else {
      fpQ = hit;
      fpQChosen = true;
      nextClick = 'p';
    }
    syncFpSelects();
    drawFp();
  });

  // ── Controls ──────────────────────────────────────────────────────────────
  // ── ℝ / 𝔽ₚ world switch — a WAI-ARIA tablist with full keyboard support ─────
  // realView / fpView are the two tabpanels (wired up where they're created).
  const tabReal = tabButton('cl-tab-real', 'cl-panel-real', 'Over ℝ (geometry)', true, () =>
    activateMode('real', true),
  );
  const tabFp = tabButton('cl-tab-fp', 'cl-panel-fp', 'Over 𝔽ₚ (real crypto)', false, () =>
    activateMode('fp', true),
  );
  const tabs = [tabReal, tabFp] as const;
  const toggle = el('div', { class: 'seg', role: 'tablist', 'aria-label': 'Arithmetic world' }, [
    tabReal,
    tabFp,
  ]);

  // Arrow / Home / End move between tabs with roving tabindex; activation is
  // automatic (moving to a tab selects it), matching the APG tabs pattern.
  toggle.addEventListener('keydown', (e) => {
    const idx = tabs.indexOf(document.activeElement as HTMLButtonElement);
    if (idx < 0) return;
    // No initializer: every branch below either assigns `next` or returns, so
    // a placeholder here would only ever be dead (@eslint/js 10 says so too).
    let next: number;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (idx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp')
      next = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;
    else return;
    e.preventDefault();
    activateMode(next === 0 ? 'real' : 'fp', true);
  });

  function activateMode(m: 'real' | 'fp', focusTab = false) {
    switchMode(m);
    if (focusTab) (m === 'real' ? tabReal : tabFp).focus();
  }

  function switchMode(m: 'real' | 'fp') {
    mode = m;
    realView.hidden = m !== 'real';
    fpView.hidden = m !== 'fp';
    for (const [i, tab] of tabs.entries()) {
      const on = (i === 0) === (m === 'real');
      tab.classList.toggle('on', on);
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1; // roving tabindex
    }
    requestAnimationFrame(() => {
      if (m === 'real') {
        plane?.resize();
        drawReal();
      } else {
        grid?.resize();
        drawFp();
      }
    });
  }

  curveSelectReal.addEventListener('change', () => {
    realIdx = Number(curveSelectReal.value);
    realCurve = REAL_PRESETS[realIdx].curve;
    if (isSingular(realCurve)) return; // presets are nonsingular; guard anyway
    P = realPointAtX(realCurve, REAL_PRESETS[realIdx].suggestedX[0]);
    Q = realPointAtX(realCurve, REAL_PRESETS[realIdx].suggestedX[1]);
    plane?.setCurve(realCurve, REAL_PRESETS[realIdx].xRange);
    drawReal();
  });

  curveSelectFp.addEventListener('change', () => {
    fpIdx = Number(curveSelectFp.value);
    const preset: FpPreset = FP_LIST[fpIdx];
    fpCurve = preset.curve;
    nextClick = 'q';
    // A new curve is a fresh pick: the previous curve's "Q was chosen" state must
    // not leak, or the reset-to-O state renders as the P + O = P verdict instead
    // of the prompt that asks for two points on the new lattice.
    fpQChosen = false;
    if (preset.plottable) {
      fpP = preset.G ?? null;
      fpQ = null;
      grid?.setCurve(fpCurve); // safe: small p, enumerates the lattice
      populateFpSelects();
    } else {
      // secp256k1: never enumerate. Default to a clear, exact example: G and 2G.
      fpP = preset.G ?? null;
      fpQ = preset.G ? scalarMul(fpCurve, 2n, preset.G) : null;
      buildFpPresetButtons();
    }
    updateFpMode();
    drawFp();
  });

  const doubleChk = checkbox('Doubling (P = Q): drag P, add it to itself', (on) => {
    doubling = on;
    dragging = null;
    drawReal();
  });
  const inverseChk = checkbox('Show −P (the reflection)', (on) => {
    showInverse = on;
    drawReal();
  });

  const randomBtn = el('button', { class: 'btn', onclick: randomizeReal }, ['🎲 Randomize']);
  const resetBtn = el('button', { class: 'btn', onclick: resetReal }, ['↺ Reset']);
  const invBtn = el('button', { class: 'btn', onclick: showVerticalDemo }, ['Show P + (−P) = O']);

  function randomizeReal() {
    P = randomOnCurve();
    Q = randomOnCurve();
    drawReal();
  }
  function resetReal() {
    P = realPointAtX(realCurve, REAL_PRESETS[realIdx].suggestedX[0]);
    Q = realPointAtX(realCurve, REAL_PRESETS[realIdx].suggestedX[1]);
    doubling = false;
    (doubleChk.querySelector('input') as HTMLInputElement).checked = false;
    drawReal();
  }
  function showVerticalDemo() {
    doubling = false;
    (doubleChk.querySelector('input') as HTMLInputElement).checked = false;
    if (P) Q = { x: P.x, y: -P.y };
    drawReal();
  }
  function randomOnCurve(): RealPoint {
    const [x0, x1] = REAL_PRESETS[realIdx].xRange;
    for (let i = 0; i < 64; i += 1) {
      const x = x0 + Math.random() * (x1 - x0);
      const r = rhs(realCurve, x);
      if (r >= 0) return { x, y: (Math.random() < 0.5 ? 1 : -1) * Math.sqrt(r) };
    }
    return realPointAtX(realCurve, (x0 + x1) / 2);
  }

  const setDoubling = (on: boolean) => {
    doubling = on;
    (doubleChk.querySelector('input') as HTMLInputElement).checked = on;
  };

  // The real root of x³ + ax + b = 0 — a point with y = 0, i.e. a 2-torsion
  // point whose tangent is vertical, so 2P = O. Newton from the left of the range.
  function realRootY0(): number | null {
    const [lo, hi] = REAL_PRESETS[realIdx].xRange;
    let x = lo;
    for (let i = 0; i < 80; i += 1) {
      const f = x * x * x + realCurve.a * x + realCurve.b;
      const df = 3 * x * x + realCurve.a;
      if (Math.abs(df) < 1e-9) {
        x += 0.1;
        continue;
      }
      x -= f / df;
    }
    const onCurve = Math.abs(x * x * x + realCurve.a * x + realCurve.b) < 1e-6;
    return onCurve && x >= lo && x <= hi ? x : null;
  }

  // One-click edge-case examples (real plane) — each a feature of the group.
  const realExamples = el('div', { class: 'chips' }, [
    chip('Tangent (P = Q)', () => {
      setDoubling(true);
      drawReal();
    }),
    chip('P + (−P) = O', showVerticalDemo),
    chip('2P = O (y = 0)', () => {
      const root = realRootY0();
      if (root === null) return;
      P = { x: root, y: 0 };
      setDoubling(true);
      drawReal();
    }),
  ]);

  const fpHint = el('p', { class: 'hint' }, [
    'Click a lattice point (it fills P, then Q), or pick P and Q from the menus below — both work with the keyboard.',
  ]);
  const fpPickers = el('div', { class: 'control-row' }, [
    labelled('P', fpSelP),
    labelled('Q', fpSelQ),
  ]);

  // Edge-case examples for the finite field (small curves only).
  const fpExamples = el('div', { class: 'chips' }, [
    chip('P + O = P', () => {
      fpQ = null;
      // Q = O is a deliberate choice, not "nothing picked yet". Without setting
      // the flag the readout falls back to the "pick two points" prompt and the
      // identity verdict this example advertises never appears.
      fpQChosen = true;
      syncFpSelects();
      drawFp();
    }),
    chip('P + (−P) = O', () => {
      fpQ = fpNegate(fpCurve, fpP);
      fpQChosen = true;
      syncFpSelects();
      drawFp();
    }),
    chip('Doubling (P = Q)', () => {
      fpQ = fpP;
      fpQChosen = true;
      syncFpSelects();
      drawFp();
    }),
  ]);
  const fpExamplesGroup = el('div', { class: 'examples-group' }, [
    el('div', { class: 'chips-label' }, ['Examples:']),
    fpExamples,
  ]);

  const fpLatticeNote = el('p', { class: 'note' }, [
    'The addition formulas have the same form, now with coordinates reduced mod p. These points ',
    'form a different, finite group; the plotted “line” is a guide to modular arithmetic, not a ',
    'smooth line over the reals.',
  ]);

  // secp256k1 numeric mode: preset point buttons + an explanatory note.
  const fpPresetWrap = el('div', { class: 'fp-presets', hidden: true });
  const fpNumericNote = el('p', { class: 'note', hidden: true }, [
    'secp256k1 is far too large to draw as a lattice — but the ',
    el('strong', {}, ['same exact formulas']),
    ' run here in 256-bit integers. Choose preset points and read the result below.',
  ]);
  function buildFpPresetButtons() {
    const G = FP_LIST[fpIdx].G;
    if (!G) {
      fpPresetWrap.replaceChildren();
      return;
    }
    const pts: [string, FpPoint][] = [
      ['G', G],
      ['2G', scalarMul(fpCurve, 2n, G)],
      ['3G', scalarMul(fpCurve, 3n, G)],
      ['−G', fpNegate(fpCurve, G)],
      ['O', null],
    ];
    const row = (which: 'p' | 'q') =>
      el('div', { class: 'control-row' }, [
        el('span', { class: 'preset-label' }, [`Set ${which.toUpperCase()}:`]),
        ...pts.map(([lab, pt]) =>
          el(
            'button',
            {
              class: 'btn small-btn',
              type: 'button',
              onclick: () => {
                if (which === 'p') fpP = pt;
                else fpQ = pt;
                drawFp();
              },
            },
            [lab],
          ),
        ),
      ]);
    fpPresetWrap.replaceChildren(row('p'), row('q'));
  }

  // ── Assemble ──────────────────────────────────────────────────────────────
  realView.append(
    el('div', { class: 'panel-body' }, [
      el('div', { class: 'canvas-wrap' }, [
        realCanvas,
        el('p', { class: 'hint' }, [
          'Drag P or Q along the curve. Keyboard: focus the canvas, ← → move P (Shift for Q), ↑↓ flip branch.',
        ]),
      ]),
      el('div', { class: 'aside' }, [
        el('div', { class: 'control-row' }, [labelled('Curve', curveSelectReal)]),
        el('div', { class: 'control-row' }, [randomBtn, resetBtn, invBtn]),
        doubleChk,
        inverseChk,
        el('div', { class: 'chips-label' }, ['Examples:']),
        realExamples,
        realReadout,
      ]),
    ]),
  );

  fpView.append(
    el('div', { class: 'panel-body' }, [
      el('div', { class: 'canvas-wrap' }, [fpCanvas, fpHint, fpNumericNote]),
      el('div', { class: 'aside' }, [
        el('div', { class: 'control-row' }, [labelled('Curve', curveSelectFp)]),
        fpPickers,
        fpPresetWrap,
        fpExamplesGroup,
        fpLatticeNote,
        fpReadout,
      ]),
    ]),
  );

  const section = el('section', { class: 'panel', id: 'add' }, [
    el('h2', {}, ['2 · Point addition: the chord-and-tangent rule']),
    el('p', { class: 'lede' }, [
      'To add P and Q: draw the line through them, find where it meets the curve a third time, ',
      'and reflect that point across the x-axis. That reflection is ',
      el('code', {}, ['P + Q']),
      '. When P = Q, the “line” is the tangent. Try it:',
    ]),
    toggle,
    realView,
    fpView,
    el('p', { class: 'whatisnt' }, [
      'What this isn’t: key exchange or a full ECDLP solver — see ',
      el('a', { href: 'https://systemslibrarian.github.io/crypto-lab-curve-lens/' }, [
        'Curve Lens',
      ]),
      '.',
    ]),
  ]);

  requestAnimationFrame(() => {
    plane = new PlaneRenderer(realCanvas, realCurve, REAL_PRESETS[realIdx].xRange);
    grid = new FieldGridRenderer(fpCanvas, fpCurve);
    populateFpSelects();
    updateFpMode();
    drawReal();
    drawFp();
    onResize(section, () => {
      if (mode === 'real') {
        plane?.resize();
        drawReal();
      } else {
        grid?.resize();
        drawFp();
      }
    });
  });

  return section;
}

// ── Finite-field construction + readouts ──────────────────────────────────────

function fpConstruction(
  curve: FpCurve,
  P: FpPoint,
  Q: FpPoint,
  qChosen: boolean,
): { sum: FpPoint; third: FpPoint } {
  if (!qChosen) return { sum: null, third: null };
  const sum = fpAdd(curve, P, Q);
  if (!P || !Q) return { sum, third: null };
  const third = sum ? { x: sum.x, y: mod(-sum.y, curve.p) } : null;
  return { sum, third };
}

function renderFpReadout(curve: FpCurve, P: FpPoint, Q: FpPoint, qChosen: boolean): HTMLElement {
  // null means two different things for Q: nobody has picked one yet, or the
  // learner deliberately chose O for the P + O = P identity example. Only the
  // first should prompt — treating both as "unpicked" swallowed the identity
  // verdict this panel advertises.
  if (!qChosen) {
    return el('div', { class: 'readout-inner' }, [
      el('p', { class: 'muted' }, ['Pick points P and Q on the lattice.']),
    ]);
  }
  if (!P || !Q) {
    const sum = fpAdd(curve, P, Q);
    const left = P ? 'P' : 'O';
    const right = Q ? 'Q' : 'O';
    const result = sum ? `(${sum.x}, ${sum.y})` : 'O (∞)';
    return el('div', { class: 'readout-inner' }, [
      el('p', { class: 'mono' }, [`${left} + ${right} = ${result}`]),
      el('p', { class: 'muted' }, [
        'O is the identity: adding it returns the other point unchanged.',
      ]),
    ]);
  }
  if (!isOnCurve(curve, P)) {
    return el('div', { class: 'readout-inner' }, [el('p', {}, ['Point is not on the curve.'])]);
  }
  if (!isOnCurve(curve, Q)) {
    return el('div', { class: 'readout-inner' }, [el('p', {}, ['Point is not on the curve.'])]);
  }
  const { p, a } = curve;
  const rows: (Node | string)[] = [dl('P', `(${P.x}, ${P.y})`), dl('Q', `(${Q.x}, ${Q.y})`)];

  if (P.x === Q.x && mod(P.y + Q.y, p) === 0n) {
    rows.push(
      resultRow(
        'P + Q = O',
        'The vertical line has no third point — the sum is the point at infinity.',
      ),
    );
    return el('div', { class: 'readout-inner' }, rows);
  }

  let lambda: bigint;
  if (P.x === Q.x && P.y === Q.y) {
    lambda = mod((3n * P.x * P.x + a) * modInv(2n * P.y, p), p);
    rows.push(dl('λ (tangent)', `(3·${P.x}² + ${a}) · (2·${P.y})⁻¹ mod ${p} = ${lambda}`));
  } else {
    lambda = mod((Q.y - P.y) * modInv(Q.x - P.x, p), p);
    rows.push(dl('λ (chord)', `(${Q.y} − ${P.y}) · (${Q.x} − ${P.x})⁻¹ mod ${p} = ${lambda}`));
  }
  const x3 = mod(lambda * lambda - P.x - Q.x, p);
  const y3 = mod(lambda * (P.x - x3) - P.y, p);
  rows.push(dl('x₃', `λ² − x_P − x_Q mod ${p} = ${x3}`));
  rows.push(dl('y₃', `λ(x_P − x₃) − y_P mod ${p} = ${y3}`));
  rows.push(resultRow(`P + Q = (${x3}, ${y3})`));
  return el('div', { class: 'readout-inner' }, rows);
}

function renderRealReadout(curve: RealCurve, c: RealConstruction): HTMLElement {
  const rows: (Node | string)[] = [];
  if (c.p) rows.push(dl('P', `(${fmt(c.p.x)}, ${fmt(c.p.y)})`));
  if (c.kind !== 'double' && c.q) rows.push(dl('Q', `(${fmt(c.q.x)}, ${fmt(c.q.y)})`));

  if (c.kind === 'identity') {
    rows.push(
      resultRow('P + O = P', 'O is the identity: adding the point at infinity changes nothing.'),
    );
  } else if (c.kind === 'vertical') {
    rows.push(
      resultRow(
        'P + Q = O',
        'P and Q are reflections, so the line is vertical and meets the curve at no third affine point. The sum is the point at infinity O.',
      ),
    );
  } else if (c.lambda !== null && c.p && c.sum) {
    if (c.kind === 'double') {
      rows.push(dl('λ (tangent)', `(3·x_P² + a) / (2·y_P) = ${fmt(c.lambda)}`));
    } else if (c.q) {
      rows.push(dl('λ (chord)', `(y_Q − y_P) / (x_Q − x_P) = ${fmt(c.lambda)}`));
    }
    rows.push(dl('x₃', `λ² − x_P − x_Q = ${fmt(c.sum.x)}`));
    rows.push(dl('y₃', `λ(x_P − x₃) − y_P = ${fmt(c.sum.y)}`));
    rows.push(resultRow(`P + Q = (${fmt(c.sum.x)}, ${fmt(c.sum.y)})`));
  }
  return el('div', { class: 'readout-inner' }, rows);
}

// ── Small DOM builders ────────────────────────────────────────────────────────

function dl(term: string, value: string): HTMLElement {
  return el('div', { class: 'dl' }, [
    el('span', { class: 'dt' }, [term]),
    el('span', { class: 'dd mono' }, [value]),
  ]);
}
function resultRow(text: string, note?: string): HTMLElement {
  return el('div', { class: 'result' }, [
    el('span', { class: 'res-icon' }, ['✓']),
    el('div', {}, [
      el('div', { class: 'res-main mono' }, [text]),
      note ? el('div', { class: 'res-note' }, [note]) : '',
    ]),
  ]);
}
function labelled(text: string, control: HTMLElement): HTMLElement {
  return el('label', { class: 'field' }, [el('span', {}, [text]), control]);
}
function checkbox(label: string, onChange: (on: boolean) => void): HTMLElement {
  const input = el('input', {
    type: 'checkbox',
    onchange: (e) => onChange((e.target as HTMLInputElement).checked),
  });
  return el('label', { class: 'check' }, [input, label]);
}
function tabButton(
  id: string,
  controls: string,
  label: string,
  selected: boolean,
  onActivate: () => void,
): HTMLButtonElement {
  return el(
    'button',
    {
      class: selected ? 'seg-btn on' : 'seg-btn',
      role: 'tab',
      id,
      'aria-controls': controls,
      'aria-selected': String(selected),
      tabindex: selected ? '0' : '-1',
      onclick: onActivate,
    },
    [label],
  ) as HTMLButtonElement;
}
function chip(label: string, onClick: () => void): HTMLElement {
  return el('button', { class: 'chip-btn', type: 'button', onclick: onClick }, [label]);
}

// ── secp256k1 numeric readout (no lattice; exact 256-bit coordinates, copyable) ──

function renderFpNumeric(curve: FpCurve, P: FpPoint, Q: FpPoint): HTMLElement {
  const rows: (Node | string)[] = [coordBox('P', P), coordBox('Q', Q)];
  if (!P || !Q) {
    rows.push(coordBox('P + Q', P ?? Q)); // P + O = P, O + Q = Q
    return el('div', { class: 'readout-inner' }, rows);
  }
  const { p } = curve;
  if (P.x === Q.x && mod(P.y + Q.y, p) === 0n) {
    rows.push(
      el('div', { class: 'result' }, [
        el('span', { class: 'res-icon' }, ['✓']),
        el('div', {}, [el('div', { class: 'res-main mono' }, ['P + Q = O (point at infinity)'])]),
      ]),
    );
    return el('div', { class: 'readout-inner' }, rows);
  }
  rows.push(coordBox('P + Q', fpAdd(curve, P, Q), true));
  return el('div', { class: 'readout-inner' }, rows);
}

function coordBox(label: string, pt: FpPoint, isResult = false): HTMLElement {
  if (!pt) {
    return el('div', { class: isResult ? 'coord-group result-coord' : 'coord-group' }, [
      el('span', { class: 'coord-group-label' }, [label]),
      el('code', { class: 'mono' }, ['O (point at infinity)']),
    ]);
  }
  return el('div', { class: isResult ? 'coord-group result-coord' : 'coord-group' }, [
    el('span', { class: 'coord-group-label' }, [label]),
    bigCoord('x', pt.x.toString()),
    bigCoord('y', pt.y.toString()),
  ]);
}

function bigCoord(name: string, value: string): HTMLElement {
  return el('div', { class: 'coord' }, [
    el('span', { class: 'coord-name' }, [name]),
    el('code', { class: 'coord-val mono', tabindex: '0' }, [value]),
    el(
      'button',
      {
        class: 'copy-btn',
        type: 'button',
        title: 'Copy',
        'aria-label': `Copy ${name} coordinate`,
        onclick: (e) => {
          navigator.clipboard?.writeText(value);
          const b = e.currentTarget as HTMLButtonElement;
          const prev = b.textContent;
          b.textContent = '✓';
          setTimeout(() => (b.textContent = prev), 1000);
        },
      },
      ['⧉'],
    ),
  ]);
}
