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
    // TODO
  }

  /** Numbered step-by-step list. */
  function renderSteps(list, steps) {
    list.replaceChildren(...steps.map((text) => el('li', { textContent: text })));
  }

  /** Table of the four rounding results from Rounding.roundNumberText(). */
  function renderRoundingResults(table, results) {
    // TODO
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
