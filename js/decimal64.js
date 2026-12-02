/**
 * IEEE-754 Decimal64: parsing, normalizing, DPD and encoding/decoding.
 * No DOM code, so it can be tested in Node: `node tests/decimal64.test.js`.
 *
 * Layout (64 bits): sign (1) | combination field (5) | exponent continuation (8) | coefficient continuation (50)
 * Coefficient: 16 whole decimal digits. Exponent: -398 <= e <= 369, stored as e' = e + 398 (10 bits).
 *
 * Values are passed around as plain objects (BigInt coefficient so 16 digits stay exact):
 *   { kind: 'finite', sign: 0|1, coefficient: bigint, exponent: number }  value = (-1)^sign * coefficient * 10^exponent
 *   { kind: 'infinity', sign: 0|1 }
 *   { kind: 'nan' }
 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports) module.exports = factory(require('./rounding.js'));
  else root.Decimal64 = factory(root.Rounding);
})(globalThis, function (Rounding) {
  'use strict';

  const PRECISION = 16;
  const BIAS = 398;
  const EXPONENT_MIN = -398;
  const EXPONENT_MAX = 369;

  const finite = (sign, coefficient, exponent) => ({ kind: 'finite', sign, coefficient: BigInt(coefficient), exponent });
  const infinity = (sign) => ({ kind: 'infinity', sign });
  const nan = () => ({ kind: 'nan' });

  /**
   * Parses typed input such as "-123.45", "1.234567e15", "0.5", "NaN", "Infinity", "-Infinity".
   * Keep the coefficient a whole number by moving the point right only as far as needed (the class method):
   * "-1.234567e15" -> finite(1, 1234567n, 9). Trailing zeros stay, as on NLec 23 slide 13:
   * "-8765432345678100e-20" -> finite(1, 8765432345678100n, -20).
   * @returns {{value:object, error:null}|{value:null, error:string}}
   */
  function parseDecimal(text) {
    // TODO
    return { value: null, error: 'Parsing is not implemented yet.' };
  }

  /**
   * Fits a value into Decimal64: at most 16 coefficient digits (rounded with `mode` if longer)
   * and an exponent in EXPONENT_MIN..EXPONENT_MAX. Infinity and NaN pass through unchanged.
   */
  function normalize(value, mode = 'nearest-even') {
    // TODO: round long coefficients (Rounding.roundWithGRS), handle exponent overflow/underflow.
    return value;
  }

  /**
   * Densely packed decimal: 3 decimal digits -> 10 bits, using the table from NLec 21.
   * @param {string} digits exactly 3 characters, e.g. "489"
   * @returns {string} 10 bits, e.g. "1001001111"
   */
  function encodeDPD(digits) {
    // TODO
    throw new Error('encodeDPD is not implemented yet.');
  }

  /**
   * The reverse of encodeDPD, needed to read IEEE hex operands.
   * @param {string} bits 10 bits
   * @returns {string} 3 digits
   */
  function decodeDPD(bits) {
    // TODO
    throw new Error('decodeDPD is not implemented yet.');
  }

  /**
   * Encodes a normalized value.
   * @returns {{sign:string, combination:string, exponentContinuation:string, coefficientContinuation:string,
   *            binary:string, hex:string}} each field as a bit string; `binary` is all 64 bits with a space
   *            between fields and between declets; `hex` is 16 uppercase hex digits without "0x"
   */
  function encodeDecimal64(value) {
    // TODO: sign, combination field (incl. 11110 = Infinity, 11111 = NaN), e' = e + BIAS, 5 DPD declets.
    throw new Error('encodeDecimal64 is not implemented yet.');
  }

  /**
   * Reads a 16-digit IEEE hex string (with or without "0x") back into a value.
   * @returns {{value:object, error:null}|{value:null, error:string}}
   */
  function decodeDecimal64(hex) {
    // TODO
    return { value: null, error: 'Hex input is not implemented yet.' };
  }

  /** Feature 1: parse -> normalize -> encode. */
  function convertDecimal(text, mode = 'nearest-even') {
    const parsed = parseDecimal(text);
    if (parsed.error) return { value: null, encoding: null, error: parsed.error };
    const value = normalize(parsed.value, mode);
    return { value, encoding: encodeDecimal64(value), error: null };
  }

  /** Human-readable decimal form of a value for the output panels, e.g. "-123.45", "NaN", "+Infinity". */
  function formatValue(value) {
    // TODO
    return '';
  }

  return {
    PRECISION,
    BIAS,
    EXPONENT_MIN,
    EXPONENT_MAX,
    finite,
    infinity,
    nan,
    parseDecimal,
    normalize,
    encodeDPD,
    decodeDPD,
    encodeDecimal64,
    decodeDecimal64,
    convertDecimal,
    formatValue,
  };
});
