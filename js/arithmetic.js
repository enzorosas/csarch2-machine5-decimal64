/**
 * Feature 3: Decimal64 subtraction and division using the GRS method.
 * No DOM code, so it can be tested in Node: `node tests/arithmetic.test.js`.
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
  const { EXPONENT_MIN, EXPONENT_MAX } = Decimal64;

  /** 
   * a - b. Algorithm from the lectures: align exponents, subtract, normalize, round (with G, R, S digits),
   * renormalize. Special cases include NaN operands and Infinity - Infinity.
   */
  function subtract(a, b, options = {}) {
    const { precision, mode } = { ...DEFAULTS, ...options };
    const steps = [`A = ${Decimal64.formatValue(a)}, B = ${Decimal64.formatValue(b)}. Compute A - B with ${precision} digits plus G, R, S digits. Rounding mode: ${mode}.`];

    if (a.kind === 'nan' || b.kind === 'nan') {
      steps.push('Special case: an operand is NaN, so the result is NaN.');
      return { steps, result: Decimal64.nan() };
    }
    if (a.kind === 'infinity' && b.kind === 'infinity') {
      if (a.sign === b.sign) {
        steps.push('Special case: Infinity - Infinity (same sign) is invalid, so the result is NaN.');
        return { steps, result: Decimal64.nan() };
      }
      steps.push('Special case: opposite infinities, so the result is the infinity of A.');
      return { steps, result: Decimal64.infinity(a.sign) };
    }
    if (a.kind === 'infinity') {
      steps.push('Special case: A is infinite and B is finite, so the result is A.');
      return { steps, result: Decimal64.infinity(a.sign) };
    }
    if (b.kind === 'infinity') {
      steps.push('Special case: B is infinite and A is finite, so the result is -B.');
      return { steps, result: Decimal64.infinity(b.sign ^ 1) };
    }

    // A - B is done as A + (-B), so B's sign is flipped once here.
    const signA = a.sign;
    const signB = b.sign ^ 1;
    steps.push(`A - B = (${signA ? '-' : '+'}|A|) + (${signB ? '-' : '+'}|B|): the signs ${signA === signB ? 'are equal, so add the magnitudes' : 'differ, so subtract the smaller magnitude from the larger'}.`);

    // An exact zero keeps the smaller operand exponent (IEEE 754 preferred exponent), clamped to the format.
    const zeroExponent = Math.max(EXPONENT_MIN, Math.min(EXPONENT_MAX, Math.min(a.exponent, b.exponent)));
    if (a.coefficient === 0n && b.coefficient === 0n) {
      // IEEE 754: x - x is +0, except -0 when rounding toward -Infinity.
      const sign = signA === signB ? signA : (mode === 'down' ? 1 : 0);
      steps.push(`Special case: both operands are zero, so the result is ${sign ? '-' : '+'}0.`);
      return { steps, result: Decimal64.finite(sign, 0n, zeroExponent) };
    }

    // Adjusted exponent = exponent of the most significant digit. The larger one sets the frame,
    // and `unit` is the exponent of the last of the `precision` kept digits.
    const adjustedA = a.coefficient === 0n ? -Infinity : a.exponent + a.coefficient.toString().length - 1;
    const adjustedB = b.coefficient === 0n ? -Infinity : b.exponent + b.coefficient.toString().length - 1;
    const frameExponent = Math.max(adjustedA, adjustedB);
    const unit = frameExponent - (precision - 1);
    steps.push(`Align: write both as d.ddd x 10^${frameExponent} with ${precision} digits. Digits shifted past the last place become G, R and S (S = 1 if any lower digit is non-zero).`);

    const extended = [];
    for (const [name, v] of [['A', a], ['B', b]]) {
      let kept = 0n;
      let guard = 0;
      let round = 0;
      let sticky = 0;
      if (v.coefficient !== 0n && v.exponent >= unit) {
        kept = v.coefficient * 10n ** BigInt(v.exponent - unit);
      } else if (v.coefficient !== 0n) {
        const digits = v.coefficient.toString();
        // Past digits.length + 2 places, G and R are 0 and only S can be set, so the shift is capped.
        const dropCount = Math.min(unit - v.exponent, digits.length + 2);
        const padded = digits.padStart(dropCount, '0');
        const dropped = padded.slice(padded.length - dropCount);
        kept = BigInt(padded.slice(0, padded.length - dropCount) || '0');
        guard = Number(dropped[0] || 0);
        round = Number(dropped[1] || 0);
        sticky = /[1-9]/.test(dropped.slice(2)) ? 1 : 0;
      }
      const keptText = kept.toString().padStart(precision, '0');
      steps.push(`${name} = ${keptText[0]}.${keptText.slice(1)}  G = ${guard}  R = ${round}  S = ${sticky}  x 10^${frameExponent}`);
      // G, R and S ride along as three extra low digits so the add/subtract borrows and carries through them.
      extended.push(kept * 1000n + BigInt(guard * 100 + round * 10 + sticky));
    }

    let total;
    let sign;
    let operation;
    if (signA === signB) {
      total = extended[0] + extended[1];
      sign = signA;
      operation = `Add the significands: ${extended[0]} + ${extended[1]}`;
    } else if (extended[0] >= extended[1]) {
      total = extended[0] - extended[1];
      sign = signA;
      operation = `Subtract the significands: ${extended[0]} - ${extended[1]}`;
    } else {
      total = extended[1] - extended[0];
      sign = signB;
      operation = `Subtract the significands (B is larger, so the smaller is taken from it): ${extended[1]} - ${extended[0]}`;
    }
    steps.push(`${operation} = ${total} (with G, R, S as the last 3 digits). Sign of the result: ${sign ? '-' : '+'}.`);
    if (total === 0n) {
      sign = mode === 'down' ? 1 : 0;
      steps.push(`The result is exactly zero: ${sign ? '-' : '+'}0 (negative only when rounding down).`);
      return { steps, result: Decimal64.finite(sign, 0n, zeroExponent) };
    }

    const totalDigits = total.toString();
    const totalUnit = unit - 3; // the three G, R, S digits
    // Clamping to EXPONENT_MIN keeps tiny results subnormal: fewer than `precision` digits survive.
    const target = Math.max(totalUnit + totalDigits.length - precision, EXPONENT_MIN);
    steps.push(`Normalize: ${totalDigits[0]}.${totalDigits.slice(1)} x 10^${totalUnit + totalDigits.length - 1} (the aligned frame was 10^${frameExponent}).`);

    let coefficient;
    let exponent = target;
    if (target <= totalUnit) {
      coefficient = total * 10n ** BigInt(totalUnit - target);
      steps.push(`Round: nothing is dropped, so pad with zeros to ${precision} digits: ${coefficient}.`);
    } else {
      const dropCount = Math.min(target - totalUnit, totalDigits.length + 2);
      const padded = totalDigits.padStart(dropCount, '0');
      const dropped = padded.slice(padded.length - dropCount);
      const kept = BigInt(padded.slice(0, padded.length - dropCount) || '0');
      const guard = Number(dropped[0] || 0);
      const round = Number(dropped[1] || 0);
      const sticky = /[1-9]/.test(dropped.slice(2)) ? 1 : 0;
      coefficient = Rounding.roundWithGRS({ sign, kept, guard, round, sticky, mode });
      steps.push(`Round to ${precision} digits (${mode}): keep ${kept}, G = ${guard}, R = ${round}, S = ${sticky} -> ${coefficient}.`);
      if (coefficient.toString().length > precision) {
        coefficient /= 10n;
        exponent += 1;
        steps.push(`Renormalize: rounding carried into a new digit, so coefficient = ${coefficient}, exponent = ${exponent}.`);
      }
    }

    let result = Decimal64.finite(sign, coefficient, exponent);
    if (exponent > EXPONENT_MAX) {
      // IEEE 754 overflow: nearest, or rounding toward this sign's infinity, gives Infinity; other modes stop at the largest finite value.
      const toInfinity = mode === 'nearest-even' || (mode === 'up' && sign === 0) || (mode === 'down' && sign === 1);
      steps.push(`Overflow: exponent ${exponent} is above ${EXPONENT_MAX}, so the result is ${toInfinity ? 'Infinity' : 'the largest finite number'}.`);
      result = toInfinity ? Decimal64.infinity(sign) : Decimal64.finite(sign, 10n ** BigInt(precision) - 1n, EXPONENT_MAX);
    }
    steps.push(`Result: ${Decimal64.formatValue(result)}`);
    return { steps, result };
  }

  /**
   * a / b, keeping guard, round and sticky digits of the quotient before rounding.
   * Special cases include x / 0, 0 / 0, Infinity / Infinity and NaN operands.
   */
  function divide(a, b, options = {}) {
    const { precision, mode } = { ...DEFAULTS, ...options };
    const steps = [`A = ${Decimal64.formatValue(a)}, B = ${Decimal64.formatValue(b)}. Compute A / B with ${precision} digits plus G, R, S digits. Rounding mode: ${mode}.`];

    if (a.kind === 'nan' || b.kind === 'nan') {
      steps.push('Special case: an operand is NaN, so the result is NaN.');
      return { steps, result: Decimal64.nan() };
    }
    const sign = a.sign ^ b.sign;
    steps.push(`Sign: same signs give +, different signs give -, so the result is ${sign ? '-' : '+'}.`);
    if (a.kind === 'infinity' && b.kind === 'infinity') {
      steps.push('Special case: Infinity / Infinity is invalid, so the result is NaN.');
      return { steps, result: Decimal64.nan() };
    }
    if (a.kind === 'infinity') {
      steps.push('Special case: Infinity / finite is Infinity.');
      return { steps, result: Decimal64.infinity(sign) };
    }
    if (b.kind === 'infinity') {
      steps.push('Special case: finite / Infinity is zero.');
      return { steps, result: Decimal64.finite(sign, 0n, EXPONENT_MIN) };
    }
    if (b.coefficient === 0n && a.coefficient === 0n) {
      steps.push('Special case: 0 / 0 is invalid, so the result is NaN.');
      return { steps, result: Decimal64.nan() };
    }
    if (b.coefficient === 0n) {
      steps.push('Special case: division by zero, so the result is Infinity.');
      return { steps, result: Decimal64.infinity(sign) };
    }
    if (a.coefficient === 0n) {
      steps.push('Special case: 0 / finite is zero.');
      return { steps, result: Decimal64.finite(sign, 0n, Math.max(EXPONENT_MIN, Math.min(EXPONENT_MAX, a.exponent - b.exponent))) };
    }

    // Scale the dividend by 10^k so the integer quotient has at least precision + 2 digits (room for G and R).
    const k = precision + 2 - a.coefficient.toString().length + b.coefficient.toString().length;
    const dividend = k >= 0 ? a.coefficient * 10n ** BigInt(k) : a.coefficient;
    const divisor = k >= 0 ? b.coefficient : b.coefficient * 10n ** BigInt(-k);
    const quotient = dividend / divisor;
    const remainder = dividend % divisor;
    const unit = a.exponent - b.exponent - k;
    steps.push(`Divide the coefficients: ${a.coefficient} x 10^${k} / ${b.coefficient} = ${quotient}, remainder ${remainder}. Exponent: ${a.exponent} - (${b.exponent}) - ${k} = ${unit}.`);

    const quotientDigits = quotient.toString();
    const target = Math.max(unit + quotientDigits.length - precision, EXPONENT_MIN);
    steps.push(`Normalize: ${quotientDigits[0]}.${quotientDigits.slice(1)} x 10^${unit + quotientDigits.length - 1}.`);

    const dropCount = Math.min(target - unit, quotientDigits.length + 2);
    const padded = quotientDigits.padStart(dropCount, '0');
    const dropped = padded.slice(padded.length - dropCount);
    const kept = BigInt(padded.slice(0, padded.length - dropCount) || '0');
    const guard = Number(dropped[0] || 0);
    const round = Number(dropped[1] || 0);
    // A non-zero remainder means more non-zero digits follow, so it also sets S.
    const sticky = /[1-9]/.test(dropped.slice(2)) || remainder !== 0n ? 1 : 0;
    let coefficient = Rounding.roundWithGRS({ sign, kept, guard, round, sticky, mode });
    let exponent = target;
    steps.push(`Round to ${precision} digits (${mode}): keep ${kept}, G = ${guard}, R = ${round}, S = ${sticky} -> ${coefficient}.`);
    if (coefficient.toString().length > precision) {
      coefficient /= 10n;
      exponent += 1;
      steps.push(`Renormalize: rounding carried into a new digit, so coefficient = ${coefficient}, exponent = ${exponent}.`);
    }

    let result = Decimal64.finite(sign, coefficient, exponent);
    if (exponent > EXPONENT_MAX) {
      // IEEE 754 overflow: nearest, or rounding toward this sign's infinity, gives Infinity; other modes stop at the largest finite value.
      const toInfinity = mode === 'nearest-even' || (mode === 'up' && sign === 0) || (mode === 'down' && sign === 1);
      steps.push(`Overflow: exponent ${exponent} is above ${EXPONENT_MAX}, so the result is ${toInfinity ? 'Infinity' : 'the largest finite number'}.`);
      result = toInfinity ? Decimal64.infinity(sign) : Decimal64.finite(sign, 10n ** BigInt(precision) - 1n, EXPONENT_MAX);
    }
    steps.push(`Result: ${Decimal64.formatValue(result)}`);
    return { steps, result };
  }

  return { subtract, divide };
});
