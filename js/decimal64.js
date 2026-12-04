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
    const fail = (error) => ({ value: null, error });
    const input = String(text).trim().replace(/−/g, '-'); // accept the typographic minus sign
    if (input === '') return fail('Enter a decimal number.');

    if (/^[+-]?nan$/i.test(input)) return { value: nan(), error: null };
    const inf = /^([+-]?)(inf|infinity|∞)$/i.exec(input);
    if (inf) return { value: infinity(inf[1] === '-' ? 1 : 0), error: null };

    // sign, integer digits, optional fraction, optional exponent
    const match = /^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(input);
    if (!match || match[2] + (match[3] || '') === '') {
      return fail(`"${input}" is not a valid number. Examples: -123.45, 1.234567e15, NaN, -Infinity.`);
    }
    const [, signText, integer, fraction = '', exponentText = '0'] = match;

    // Cap absurdly large exponents so exponent arithmetic stays exact; they overflow or underflow anyway.
    const typed = Math.max(-1e9, Math.min(1e9, Number(exponentText)));
    // BigInt drops leading zeros; moving the point right by fraction.length lowers the exponent by the same.
    const coefficient = BigInt(integer + fraction);
    return { value: finite(signText === '-' ? 1 : 0, coefficient, typed - fraction.length), error: null };
  }

  /** Drops the lowest `count` digits of a coefficient and rounds what is left, using G, R and S. */
  function dropDigits(sign, coefficient, count, mode) {
    const digits = coefficient.toString();
    // Pad on the left so there are always `count` digits to drop, even if that is more than we have.
    // (count is capped: beyond length + 2, guard and round are 0 and only sticky matters.)
    const dropCount = Math.min(count, digits.length + 2);
    const padded = digits.padStart(dropCount, '0');
    const cut = padded.length - dropCount;
    const kept = BigInt(padded.slice(0, cut) || '0');
    const dropped = padded.slice(cut);
    const guard = Number(dropped[0] || 0);
    const round = Number(dropped[1] || 0);
    const sticky = /[1-9]/.test(dropped.slice(2)) ? 1 : 0;
    const rounded = Rounding.roundWithGRS({ sign, kept, guard, round, sticky, mode });
    return { kept, guard, round, sticky, rounded, inexact: guard !== 0 || round !== 0 || sticky !== 0 };
  }

  /**
   * Fits a value into Decimal64: at most 16 coefficient digits (rounded with `mode` if longer)
   * and an exponent in EXPONENT_MIN..EXPONENT_MAX. Infinity and NaN pass through unchanged.
   *
   * @param {object} value
   * @param {string} [mode] rounding mode id from Rounding.MODES
   * @param {string[]} [steps] if given, a sentence is added for every adjustment made
   */
  function normalize(value, mode = 'nearest-even', steps = []) {
    if (value.kind !== 'finite') return value;
    const { sign } = value;
    let { coefficient, exponent } = value;

    // Zero has no significant digits: only its exponent may need to be brought into range.
    if (coefficient === 0n) {
      const clamped = Math.max(EXPONENT_MIN, Math.min(EXPONENT_MAX, exponent));
      if (clamped !== exponent) steps.push(`Zero: exponent ${exponent} is out of range, so it is clamped to ${clamped}.`);
      return finite(sign, 0n, clamped);
    }

    // How many digits must go: either to fit 16 digits, or to raise a too-small exponent to the minimum.
    // Both are done in ONE rounding, because rounding twice can give a wrong result.
    const length = coefficient.toString().length;
    const drop = Math.max(0, length - PRECISION, EXPONENT_MIN - exponent);
    if (drop > 0) {
      const r = dropDigits(sign, coefficient, drop, mode);
      const why = EXPONENT_MIN - exponent > Math.max(0, length - PRECISION)
        ? `the exponent is below ${EXPONENT_MIN} (underflow range)`
        : `the coefficient has ${length} digits (maximum ${PRECISION})`;
      const label = Rounding.MODES.find((m) => m.id === mode).label;
      coefficient = r.rounded;
      exponent += drop;
      steps.push(`Rounding needed because ${why}: drop ${drop} digit(s). Kept ${r.kept}, G=${r.guard}, R=${r.round}, S=${r.sticky}.`);
      steps.push(`${label}${r.inexact ? '' : ' (dropped digits are all zero, so the value is exact)'}: coefficient = ${coefficient}, exponent = ${exponent}.`);
      // 999...9 can round up to a 17-digit 1000...0; shift the extra zero into the exponent.
      if (coefficient.toString().length > PRECISION) {
        coefficient /= 10n;
        exponent += 1;
        steps.push(`Rounding carried into a new digit, so renormalize: coefficient = ${coefficient}, exponent = ${exponent}.`);
      }
      if (coefficient === 0n) return finite(sign, 0n, Math.min(exponent, EXPONENT_MAX));
    }

    if (exponent > EXPONENT_MAX) {
      const shift = exponent - EXPONENT_MAX;
      // Fold-down: if there is room, append zeros to the coefficient to lower the exponent.
      if (coefficient.toString().length + shift <= PRECISION) {
        coefficient *= 10n ** BigInt(shift);
        exponent = EXPONENT_MAX;
        steps.push(`Exponent is above ${EXPONENT_MAX}: append ${shift} zero(s) to the coefficient: coefficient = ${coefficient}, exponent = ${exponent}.`);
      } else {
        // Overflow: the result depends on the rounding direction (IEEE 754 overflow rule).
        const toInfinity = mode === 'nearest-even' || (mode === 'up' && sign === 0) || (mode === 'down' && sign === 1);
        steps.push(`Overflow: the number is too large for Decimal64, so with this rounding mode the result is ${toInfinity ? 'Infinity' : 'the largest finite number'}.`);
        return toInfinity ? infinity(sign) : finite(sign, 10n ** BigInt(PRECISION) - 1n, EXPONENT_MAX);
      }
    }
    return finite(sign, coefficient, exponent);
  }

  // DPD helpers: "bits" is a 12-character BCD string abcd efgh ijkm, or a 10-character declet pqr stu v wxy.

  /**
   * Densely packed decimal: 3 decimal digits -> 10 bits, using the table from NLec 21.
   * @param {string} digits exactly 3 characters, e.g. "489"
   * @returns {string} 10 bits, e.g. "1001001111"
   */
  function encodeDPD(digits) {
    if (!/^\d{3}$/.test(digits)) throw new Error(`encodeDPD needs exactly 3 digits, got "${digits}".`);
    const [a, b, c, d, e, f, g, h, i, j, k, m] = [...digits].map((x) => Number(x).toString(2).padStart(4, '0')).join('');
    // a, e, i are the high bits of the three digits: 1 means that digit is "large" (8 or 9).
    const table = {
      '000': [b, c, d, f, g, h, '0', j, k, m],
      '001': [b, c, d, f, g, h, '1', '0', '0', m],
      '010': [b, c, d, j, k, h, '1', '0', '1', m],
      100: [j, k, d, f, g, h, '1', '1', '0', m],
      110: [j, k, d, '0', '0', h, '1', '1', '1', m],
      101: [f, g, d, '0', '1', h, '1', '1', '1', m],
      '011': [b, c, d, '1', '0', h, '1', '1', '1', m],
      111: ['0', '0', d, '1', '1', h, '1', '1', '1', m],
    };
    return table[a + e + i].join('');
  }

  /**
   * The reverse of encodeDPD, needed to read IEEE hex operands.
   * Also accepts the 24 redundant (non-canonical) declets.
   * @param {string} bits 10 bits
   * @returns {string} 3 digits
   */
  function decodeDPD(bits) {
    if (!/^[01]{10}$/.test(bits)) throw new Error(`decodeDPD needs exactly 10 bits, got "${bits}".`);
    const [p, q, r, s, t, u, v, w, x, y] = bits;
    const small = (a, b, c) => parseInt(a + b + c, 2); // digit 0-7
    const large = (c) => 8 + Number(c); // digit 8 or 9
    let digits;
    if (v === '0') digits = [small(p, q, r), small(s, t, u), small(w, x, y)];
    else if (w + x === '00') digits = [small(p, q, r), small(s, t, u), large(y)];
    else if (w + x === '01') digits = [small(p, q, r), large(u), small(s, t, y)];
    else if (w + x === '10') digits = [large(r), small(s, t, u), small(p, q, y)];
    else if (s + t === '00') digits = [large(r), large(u), small(p, q, y)];
    else if (s + t === '01') digits = [large(r), small(p, q, u), large(y)];
    else if (s + t === '10') digits = [small(p, q, r), large(u), large(y)];
    else digits = [large(r), large(u), large(y)];
    return digits.join('');
  }

  /**
   * Encodes a normalized value.
   * NaN is encoded as a positive quiet NaN; the unused bits of NaN and Infinity are set to 0.
   * @returns {{sign:string, combination:string, exponentContinuation:string, coefficientContinuation:string,
   *            binary:string, hex:string}} each field as a bit string; `binary` is all 64 bits with a space
   *            between fields and between declets; `hex` is 16 uppercase hex digits without "0x"
   * @param {object} value
   * @param {string[]} [steps] if given, the encoding is explained step by step
   */
  function encodeDecimal64(value, steps = []) {
    let sign = String(value.sign || 0);
    let combination;
    let exponentContinuation = '0'.repeat(8);
    let declets = Array(5).fill('0'.repeat(10));

    if (value.kind === 'nan') {
      combination = '11111';
      steps.push('NaN: combination field = 11111; the first exponent continuation bit is 0 (quiet NaN).');
    } else if (value.kind === 'infinity') {
      combination = '11110';
      steps.push(`Infinity: sign = ${sign}, combination field = 11110, remaining bits 0.`);
    } else {
      const { coefficient, exponent } = value;
      if (coefficient < 0n || coefficient.toString().length > PRECISION || exponent < EXPONENT_MIN || exponent > EXPONENT_MAX) {
        throw new Error('encodeDecimal64 needs a normalized value.');
      }
      const digits = coefficient.toString().padStart(PRECISION, '0');
      const biased = exponent + BIAS;
      const exponentBits = biased.toString(2).padStart(10, '0');
      const msd = Number(digits[0]);
      const msdBits = msd.toString(2).padStart(4, '0');
      // MSD 0-7: combination = ab cde (top exponent bits, then MSD). MSD 8 or 9: 11 ab e.
      combination = msd < 8 ? exponentBits.slice(0, 2) + msdBits.slice(1) : '11' + exponentBits.slice(0, 2) + msdBits[3];
      exponentContinuation = exponentBits.slice(2);
      const groups = digits.slice(1).match(/\d{3}/g);
      declets = groups.map(encodeDPD);

      steps.push(`Sign bit = ${sign} (${sign === '1' ? 'negative' : 'positive'}).`);
      steps.push(`16-digit coefficient: ${digits[0]} ${groups.join(' ')} (MSD = ${msd}); exponent = ${exponent}.`);
      steps.push(`Biased exponent e' = ${exponent} + ${BIAS} = ${biased} = ${exponentBits.slice(0, 2)} ${exponentBits.slice(2)} in binary.`);
      steps.push(`Combination field (MSD ${msd < 8 ? '0-7: first 2 bits of e\' then 3 bits of MSD' : '8 or 9: 11, first 2 bits of e\', last bit of MSD'}) = ${combination}.`);
      steps.push(`Exponent continuation = last 8 bits of e' = ${exponentContinuation}.`);
      steps.push(`Coefficient continuation (DPD): ${groups.map((g, n) => `${g} = ${declets[n]}`).join(', ')}.`);
    }

    const coefficientContinuation = declets.join('');
    const bits = sign + combination + exponentContinuation + coefficientContinuation;
    const binary = [sign, combination, exponentContinuation, ...declets].join(' ');
    const hex = BigInt('0b' + bits).toString(16).toUpperCase().padStart(16, '0');
    return { sign, combination, exponentContinuation, coefficientContinuation, binary, hex };
  }

  /**
   * Reads a 16-digit IEEE hex string (with or without "0x") back into a value.
   * @returns {{value:object, error:null}|{value:null, error:string}}
   */
  function decodeDecimal64(hex) {
  const shown = String(hex).trim();
    const cleaned = shown.replace(/^0x/i, '').replace(/[\s_]/g, '');
    if (!/^[0-9a-f]{16}$/i.test(cleaned)) {
      return { value: null, error: `"${shown}" is not a valid Decimal64 hex value. Enter exactly 16 hexadecimal digits, e.g. 2238000000000001.` };
    }
    const bits = BigInt('0x' + cleaned).toString(2).padStart(64, '0');
    const sign = Number(bits[0]);
    const combination = bits.slice(1, 6);
    const exponentContinuation = bits.slice(6, 14);
    const coefficientContinuation = bits.slice(14);

    if (combination === '11110') return { value: infinity(sign), error: null };
    if (combination === '11111') return { value: nan(), error: null };

    // Reverse of encodeDecimal64: MSD 0-7 -> ab cde, MSD 8-9 -> 11 ab e.
    let exponentTop;
    let msd;
    if (combination.slice(0, 2) !== '11') {
      exponentTop = combination.slice(0, 2);
      msd = parseInt(combination.slice(2), 2);
    } else {
      exponentTop = combination.slice(2, 4);
      msd = 8 + Number(combination[4]);
    }
    const exponent = parseInt(exponentTop + exponentContinuation, 2) - BIAS;
    const declets = coefficientContinuation.match(/[01]{10}/g).map(decodeDPD);
    return { value: finite(sign, BigInt(String(msd) + declets.join('')), exponent), error: null };
  }

  /** Feature 1: parse -> normalize -> encode, collecting the steps shown on the page. */
  function convertDecimal(text, mode = 'nearest-even') {
    const parsed = parseDecimal(text);
    if (parsed.error) return { value: null, encoding: null, steps: [], error: parsed.error };
    const steps = [];
    if (parsed.value.kind === 'finite') {
      const { sign, coefficient, exponent } = parsed.value;
      steps.push(`Write the input with a whole-number coefficient: ${sign ? '-' : '+'}${coefficient} x 10^${exponent}.`);
    }
    const value = normalize(parsed.value, mode, steps);
    const encoding = encodeDecimal64(value, steps);
    return { value, encoding, steps, error: null };
  }

  /**
   * Human-readable decimal form of a value for the output panels, e.g. "-123.45", "NaN", "+Infinity".
   * Finite numbers follow the General Decimal Arithmetic "to-scientific-string" rule.
   */
  function formatValue(value) {
    if (value.kind === 'nan') return 'NaN';
    if (value.kind === 'infinity') return `${value.sign ? '-' : '+'}Infinity`;
    const sign = value.sign ? '-' : '';
    const digits = value.coefficient.toString();
    const { exponent } = value;
    const adjusted = exponent + digits.length - 1;
    if (exponent <= 0 && adjusted >= -6) {
      if (exponent === 0) return sign + digits;
      const padded = digits.padStart(1 - exponent, '0');
      return `${sign}${padded.slice(0, exponent)}.${padded.slice(exponent)}`;
    }
    const mantissa = digits.length > 1 ? `${digits[0]}.${digits.slice(1)}` : digits;
    return `${sign}${mantissa}E${adjusted < 0 ? '' : '+'}${adjusted}`;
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
