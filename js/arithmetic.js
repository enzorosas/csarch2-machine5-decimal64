/**
 * Feature 3: Decimal64 subtraction and division using the GRS method.
 * No DOM code, so it can be tested in Node: `node tests/decimal64.test.js`.
 *
 * Both functions take values in the shape described in decimal64.js and return
 *   { steps: string[], result: value }
 * where `steps` is the step-by-step solution shown on the page, and `result` is already
 * normalized (so it can go straight into Decimal64.encodeDecimal64).
 *
 * options.precision defaults to Decimal64's 16 digits; tests also use the lectures' 7-digit examples.
 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./decimal64.js'), require('./rounding.js'));
  else root.Arithmetic = factory(root.Decimal64, root.Rounding);
})(globalThis, function (Decimal64, Rounding) {
  'use strict';

  const DEFAULTS = { precision: Decimal64.PRECISION, mode: 'nearest-even' };

  /**
   * a - b. Algorithm from the lectures: align exponents, subtract, normalize, round (with G, R, S digits),
   * renormalize. Special cases include NaN operands and Infinity - Infinity.
   */
  function subtract(a, b, options = {}) {
    const { precision, mode } = { ...DEFAULTS, ...options };
    // TODO
    throw new Error('subtract is not implemented yet.');
  }

  /**
   * a / b, keeping guard, round and sticky digits of the quotient before rounding.
   * Special cases include x / 0, 0 / 0, Infinity / Infinity and NaN operands.
   */
  function divide(a, b, options = {}) {
    const { precision, mode } = { ...DEFAULTS, ...options };
    // TODO
    throw new Error('divide is not implemented yet.');
  }

  return { subtract, divide };
});
