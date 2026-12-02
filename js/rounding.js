/**
 * Rounding: the four required methods and GRS (guard, round, sticky) rounding.
 * No DOM code, so it can be tested in Node: `node tests/decimal64.test.js`.
 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory();
  else root.Rounding = factory();
})(globalThis, function () {
  'use strict';

  const MODES = [
    { id: 'nearest-even', label: 'Round to nearest, ties to even' },
    { id: 'truncate', label: 'Chopping (truncation, toward 0)' },
    { id: 'up', label: 'Round up (toward +∞)' },
    { id: 'down', label: 'Round down (toward −∞)' },
  ];

  /**
   * Rounds a coefficient using its guard, round and sticky information.
   *
   * @param {object} p
   * @param {0|1} p.sign 0 = positive, 1 = negative (matters for 'up' and 'down')
   * @param {bigint} p.kept the digits (or bits) that are kept, as an integer
   * @param {number} p.guard first dropped digit (0..radix-1)
   * @param {number} p.round second dropped digit (0..radix-1)
   * @param {0|1} p.sticky 1 if any digit after the round digit is non-zero
   * @param {'nearest-even'|'truncate'|'up'|'down'} p.mode
   * @param {number} [p.radix=10] 10 for decimal digits, 2 for bits
   * @returns {bigint} the rounded `kept`; it can gain one digit (e.g. 999 -> 1000), so the caller renormalizes
   */
  function roundWithGRS({ sign, kept, guard, round, sticky, mode, radix = 10 }) {
    // TODO
    throw new Error('roundWithGRS is not implemented yet.');
  }

  /**
   * Feature 2: rounds a typed number to `digits` significant digits (or bits) with all four methods.
   * Results keep the input's notation, e.g. roundNumberText('-0.7783', 'decimal', 2).roundDown === '-0.78'.
   *
   * @param {string} text the number as typed
   * @param {'decimal'|'binary'} base
   * @param {number} digits significant digits (or bits) to keep
   * @returns {{chopping:string, roundUp:string, roundDown:string, tiesToEven:string, error:null}|{error:string}}
   */
  function roundNumberText(text, base, digits) {
    // TODO: validate input, find the significant digits, then use roundWithGRS for each mode.
    return { error: 'Rounding is not implemented yet.' };
  }

  return { MODES, roundWithGRS, roundNumberText };
});
