/**
 * Rendering helpers. Functions here only write to the DOM; logic lives in rounding.js,
 * decimal64.js and arithmetic.js. Field cell classes 'sign', 'combination', 'exponent'
 * and 'coefficient' are already colored in style.css.
 */
(function (root) {
  'use strict';

  function el(tag, props = {}, children = []) {
    const node = document.createElement(tag);
    Object.assign(node, props);
    for (const child of [].concat(children)) {
      node.append(child);
    }
    return node;
  }

  /** Table with one column per Decimal64 field, from Decimal64.encodeDecimal64(). */
  function renderFields(table, encoding) {
    const columns = [
      ['sign', 'Sign (1)', encoding.sign],
      ['combination', 'Combination (5)', encoding.combination],
      ['exponent', 'Exponent continuation (8)', encoding.exponentContinuation],
      // show the 50 coefficient bits as five 10-bit declets
      ['coefficient', 'Coefficient continuation (50)', encoding.coefficientContinuation.match(/.{10}/g).join(' ')],
    ];
    table.replaceChildren(
      el('thead', {}, el('tr', {}, columns.map(([, title]) => el('th', { textContent: title })))),
      el('tbody', {}, el('tr', {}, columns.map(([className, , bits]) => el('td', { className, textContent: bits })))),
    );
  }

  /** Numbered step-by-step list. */
  function renderSteps(list, steps) {
    list.replaceChildren(...steps.map((text) => el('li', { textContent: text })));
  }

  /** Table of the four rounding results from Rounding.roundNumberText(). */
    function renderRoundingResults(table, results) {
        if (!results || results.error) {
            table.replaceChildren();
            return;
        }

        const rows = [
            ['Chopping (truncation, toward 0)', results.chopping],
            ['Round up (toward +∞)', results.roundUp],
            ['Round down (toward −∞)', results.roundDown],
            ['Round to nearest, ties to even', results.tiesToEven],
        ];

        table.replaceChildren(
            el('thead', {}, el('tr', {}, [
                el('th', { textContent: 'Rounding method' }),
                el('th', { textContent: 'Result' }),
            ])),
            el('tbody', {}, rows.map(([label, value]) =>
                el('tr', {}, [
                    el('td', { textContent: label }),
                    el('td', { textContent: value }),
                ]),
            )),
        );
    }

  function fillModeSelect(select, modes) {
    select.replaceChildren(...modes.map((m) => el('option', { value: m.id, textContent: m.label })));
  }

  function showErrors(container, errors) {
    container.hidden = errors.length === 0;
    container.replaceChildren(el('ul', {}, errors.map((e) => el('li', { textContent: e }))));
  }

  root.Decimal64UI = { el, renderFields, renderSteps, renderRoundingResults, fillModeSelect, showErrors };
})(globalThis);
