/**
 * Rendering helpers. Functions here only write to the DOM; logic lives in rounding.js,
 * decimal64.js and arithmetic.js.
 */
(function (root) {
  'use strict';

  const FIELDS = [
    { key: 'sign', label: 'Sign', bits: 1, className: 'sign' },
    { key: 'combination', label: 'Combination field', bits: 5, className: 'combination' },
    { key: 'exponentContinuation', label: 'Exponent continuation', bits: 8, className: 'exponent' },
    { key: 'coefficientContinuation', label: 'Coefficient continuation', bits: 50, className: 'coefficient' },
  ];

  const ROUNDING_ROWS = [
    { key: 'chopping', label: 'Chopping (truncation, toward 0)' },
    { key: 'roundUp', label: 'Round up (toward +∞)' },
    { key: 'roundDown', label: 'Round down (toward −∞)' },
    { key: 'tiesToEven', label: 'Round to nearest, ties to even' },
  ];

  function el(tag, props = {}, children = []) {
    const node = document.createElement(tag);
    Object.assign(node, props);
    for (const child of [].concat(children)) {
      node.append(child);
    }
    return node;
  }

  function groupBits(bits, size) {
    return (bits.match(new RegExp(`.{1,${size}}`, 'g')) || []).join(' ');
  }

  /** Table with one column per Decimal64 field, from Decimal64.encodeDecimal64(); declets are spaced. */
  function renderFields(table, encoding) {
    if (!encoding) {
      table.replaceChildren();
      return;
    }
    const head = el('thead', {}, el('tr', {}, FIELDS.map((f) => el('th', { textContent: `${f.label} (${f.bits})` }))));
    const cells = FIELDS.map((f) => {
      const bits = String(encoding[f.key] ?? '');
      const text = f.key === 'coefficientContinuation' ? groupBits(bits, 10) : bits;
      return el('td', { className: f.className, textContent: text });
    });
    table.replaceChildren(head, el('tbody', {}, el('tr', {}, cells)));
  }

  function renderSteps(list, steps) {
    list.replaceChildren(...steps.map((text) => el('li', { textContent: text })));
  }

  /** Table of the four rounding results from Rounding.roundNumberText(). */
  function renderRoundingResults(table, results) {
    if (!results) {
      table.replaceChildren();
      return;
    }
    const head = el('thead', {}, el('tr', {}, [el('th', { textContent: 'Method' }), el('th', { textContent: 'Result' })]));
    const rows = ROUNDING_ROWS.map((row) => el('tr', {}, [
      el('td', { textContent: row.label }),
      el('td', { textContent: results[row.key] ?? '' }),
    ]));
    table.replaceChildren(head, el('tbody', {}, rows));
  }

  function fillModeSelect(select, modes) {
    select.replaceChildren(...modes.map((m) => el('option', { value: m.id, textContent: m.label })));
  }

  function showErrors(container, errors) {
    container.hidden = errors.length === 0;
    container.replaceChildren(el('ul', {}, errors.map((e) => el('li', { textContent: e }))));
  }

  root.Decimal64UI = { el, groupBits, renderFields, renderSteps, renderRoundingResults, fillModeSelect, showErrors };
})(globalThis);
