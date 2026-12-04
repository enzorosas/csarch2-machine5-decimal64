// Run: node tests/arithmetic.test.js
const assert = require('node:assert/strict');
const D = require('../js/decimal64.js');
const A = require('../js/arithmetic.js');

const v = (text) => D.parseDecimal(text).value;
const show = (r) => (r.kind === 'finite' ? `${r.sign ? '-' : '+'}${r.coefficient}e${r.exponent}` : r.kind === 'nan' ? 'NaN' : `${r.sign ? '-' : '+'}Inf`);
let passed = 0;
function check(name, actual, expected) {
  assert.equal(show(actual.result), expected, name);
  passed++;
}
const sub = (a, b, o) => A.subtract(v(a), v(b), o);
const div = (a, b, o) => A.divide(v(a), v(b), o);

// Subtraction, 16 digits
check('5 - 3', sub('5', '3'), '+2000000000000000e-15');
check('3 - 5 (sign flips)', sub('3', '5'), '-2000000000000000e-15');
check('-5 - 3', sub('-5', '3'), '-8000000000000000e-15');
check('-5 - (-3)', sub('-5', '-3'), '-2000000000000000e-15');
check('0.3 - 0.1', sub('0.3', '0.1'), '+2000000000000000e-16');
check('x - 0', sub('1.5', '0'), '+1500000000000000e-15');
check('0 - x', sub('0', '1.5'), '-1500000000000000e-15');
check('1 - 1e-20 (nearest)', sub('1', '1e-20'), '+1000000000000000e-15');
check('1 - 1e-20 (chop)', sub('1', '1e-20', { mode: 'truncate' }), '+9999999999999999e-16');
check('1 - 1e-20 (round down)', sub('1', '1e-20', { mode: 'down' }), '+9999999999999999e-16');
check('1 - 1e-20 (round up)', sub('1', '1e-20', { mode: 'up' }), '+1000000000000000e-15');
check('-1 - (-1e-20) (round up, toward +inf)', sub('-1', '-1e-20', { mode: 'up' }), '-9999999999999999e-16');
check('tie, kept digit odd -> rounds up: 1 - 5e-17', sub('1', '5e-17'), '+1000000000000000e-15');
check('below tie: 1 - 6e-17', sub('1', '6e-17'), '+9999999999999999e-16');
check('tie, kept digit even -> stays: 1.000000000000001 - 5e-16', sub('1.000000000000001', '5e-16'), '+1000000000000000e-15');
check('tie, kept digit odd -> up: 1.000000000000002 - 5e-16', sub('1.000000000000002', '5e-16'), '+1000000000000002e-15');
check('tie but sticky set -> up: 1.000000000000001 - 4.9999e-16 ', sub('1.000000000000001', '4.9999e-16'), '+1000000000000001e-15');
check('large cancellation', sub('1.000000000000001', '1'), '+1000000000000000e-30'); // 1e-15
check('x - x = +0', sub('7.25', '7.25'), '+0e-2');
check('x - x = -0 when rounding down', sub('7.25', '7.25', { mode: 'down' }), '-0e-2');
check('+0 - +0', sub('0', '0'), '+0e0');
check('-0 - +0 = -0', sub('-0', '0'), '-0e0');
check('+0 - -0 = +0', sub('0', '-0'), '+0e0');
check('overflow (nearest)', sub('9999999999999999e369', '-9999999999999999e369'), '+Inf');
check('overflow (chop -> max finite)', sub('9999999999999999e369', '-9999999999999999e369', { mode: 'truncate' }), '+9999999999999999e369');
check('overflow negative, round up -> -max', sub('-9999999999999999e369', '9999999999999999e369', { mode: 'up' }), '-9999999999999999e369');
check('underflow: 1e-398 - 1e-399 (nearest)', sub('1e-398', '1e-399'), '+1e-398'); // 0.9e-398 -> 1
check('huge exponent gap', sub('1', '1e-300', { mode: 'truncate' }), '+9999999999999999e-16');

// Subtraction special cases
check('NaN - 1', A.subtract(D.nan(), v('1')), 'NaN');
check('1 - NaN', A.subtract(v('1'), D.nan()), 'NaN');
check('Inf - Inf', sub('Infinity', 'Infinity'), 'NaN');
check('-Inf - -Inf', sub('-Infinity', '-Infinity'), 'NaN');
check('Inf - -Inf', sub('Infinity', '-Infinity'), '+Inf');
check('-Inf - Inf', sub('-Infinity', 'Infinity'), '-Inf');
check('Inf - 5', sub('Infinity', '5'), '+Inf');
check('5 - Inf', sub('5', 'Infinity'), '-Inf');
check('5 - -Inf', sub('5', '-Infinity'), '+Inf');

// Division
check('1 / 3', div('1', '3'), '+3333333333333333e-16');
check('2 / 3', div('2', '3'), '+6666666666666667e-16');
check('2 / 3 (chop)', div('2', '3', { mode: 'truncate' }), '+6666666666666666e-16');
check('-2 / 3 (down)', div('-2', '3', { mode: 'down' }), '-6666666666666667e-16');
check('-2 / 3 (up)', div('-2', '3', { mode: 'up' }), '-6666666666666666e-16');
check('10 / 4', div('10', '4'), '+2500000000000000e-15');
check('-10 / 4', div('-10', '4'), '-2500000000000000e-15');
check('-10 / -4', div('-10', '-4'), '+2500000000000000e-15');
check('1 / 8 (2 digits, tie -> even)', div('1', '8', { precision: 2 }), '+12e-2');
check('3 / 8 (2 digits, tie -> even)', div('3', '8', { precision: 2 }), '+38e-2');
check('5 / 8 (2 digits, tie -> even)', div('5', '8', { precision: 2 }), '+62e-2');
check('1 / 8 (2 digits, up)', div('1', '8', { precision: 2, mode: 'up' }), '+13e-2');
check('long dividend (10 digits / 1, 7 digits)', div('1234567891', '1', { precision: 7 }), '+1234568e3');
check('999.../ 1 carry', div('99999999', '1', { precision: 7 }), '+1000000e2');
check('1 / 10', div('1', '10'), '+1000000000000000e-16');
check('1e-398 / 10 -> 0', div('1e-398', '10'), '+0e-398');
check('1e-398 / 10 round up -> min', div('1e-398', '10', { mode: 'up' }), '+1e-398');
check('overflow: max / 0.1', div('9999999999999999e369', '0.1'), '+Inf');
check('overflow: max / 0.1 (chop)', div('9999999999999999e369', '0.1', { mode: 'truncate' }), '+9999999999999999e369');
check('1 / 3 * mixed exponents', div('1e100', '3e-100'), '+3333333333333333e184');

// Division special cases
check('1 / 0', div('1', '0'), '+Inf');
check('-1 / 0', div('-1', '0'), '-Inf');
check('1 / -0', div('1', '-0'), '-Inf');
check('0 / 0', div('0', '0'), 'NaN');
check('Inf / Inf', div('Infinity', 'Infinity'), 'NaN');
check('Inf / 5', div('Infinity', '5'), '+Inf');
check('-Inf / 5', div('-Infinity', '5'), '-Inf');
check('5 / Inf', div('5', 'Infinity'), '+0e-398');
check('-5 / Inf', div('-5', 'Infinity'), '-0e-398');
check('0 / 5', div('0', '5'), '+0e0');
check('NaN / 5', A.divide(D.nan(), v('5')), 'NaN');
check('5 / NaN', A.divide(v('5'), D.nan()), 'NaN');
check('Inf / 0', div('Infinity', '0'), '+Inf');

for (const [x, y] of [['1', '3'], ['123.456', '-0.001'], ['-Infinity', '2'], ['5', '0']]) {
  for (const op of [A.subtract, A.divide]) {
    const { result } = op(v(x), v(y));
    const hex = D.encodeDecimal64(result).hex;
    assert.equal(show(D.decodeDecimal64(hex).value), show(result));
    passed++;
  }
}

const { steps } = sub('123457.1467', '123456.659', { precision: 7 });
assert.ok(steps.length > 4 && steps.every((s) => typeof s === 'string' && s.length));
passed++;

console.log(`${passed} checks passed`);