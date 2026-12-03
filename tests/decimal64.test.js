/** Tests for feature 1 (convert). Run with: node tests/decimal64.test.js */
const assert = require('node:assert/strict');
const D = require('../js/decimal64.js');

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
  } catch (error) {
    console.error(`FAIL: ${name}\n  ${error.message}`);
    process.exitCode = 1;
  }
}
const hexOf = (text, mode) => {
  const result = D.convertDecimal(text, mode);
  assert.equal(result.error, null);
  return result.encoding.hex;
};

// Expected hex values are from IBM's ddEncode.decTest (General Decimal Arithmetic test cases).
const vectors = [
  ['-7.50', 'A2300000000003D0'],
  ['-750', 'A2380000000003D0'],
  ['1234567890123456', '263934B9C1E28E56'],
  ['-1234567890123456', 'A63934B9C1E28E56'],
  ['9999999999999999', '6E38FF3FCFF3FCFF'], // MSD 9
  ['123.45', '22300000000049C5'],
  ['1', '2238000000000001'],
  ['9.999999999999999E+384', '77FCFF3FCFF3FCFF'], // largest finite
  ['1.23E+384', '47FD300000000000'], // fold-down
  ['1E-398', '0000000000000001'], // smallest subnormal
];
for (const [input, hex] of vectors) test(`convert ${input}`, () => assert.equal(hexOf(input), hex));

test('special values', () => {
  assert.equal(hexOf('NaN'), '7C00000000000000');
  assert.equal(hexOf('Infinity'), '7800000000000000');
  assert.equal(hexOf('-inf'), 'F800000000000000');
  assert.equal(hexOf('0'), '2238000000000000');
  assert.equal(hexOf('-0'), 'A238000000000000');
});

test('class parsing rule', () => {
  assert.deepEqual(D.parseDecimal('-1.234567e15').value, D.finite(1, 1234567n, 9));
  assert.deepEqual(D.parseDecimal('-8765432345678100e-20').value, D.finite(1, 8765432345678100n, -20));
});

test('more than 16 digits, all four modes', () => {
  const coefficient = (text, mode) => D.convertDecimal(text, mode).value.coefficient;
  assert.equal(coefficient('12345678901234565', 'nearest-even'), 1234567890123456n); // tie, even stays
  assert.equal(coefficient('12345678901234575', 'nearest-even'), 1234567890123458n); // tie, odd goes up
  assert.equal(coefficient('12345678901234567', 'truncate'), 1234567890123456n);
  assert.equal(coefficient('12345678901234561', 'up'), 1234567890123457n);
  assert.equal(coefficient('-12345678901234561', 'up'), 1234567890123456n);
  assert.equal(coefficient('-12345678901234561', 'down'), 1234567890123457n);
});

test('carry after rounding renormalizes', () => {
  assert.deepEqual(D.convertDecimal('99999999999999995').value, D.finite(0, 1000000000000000n, 2));
});

test('overflow and underflow', () => {
  assert.equal(hexOf('1e385'), '7800000000000000');
  assert.equal(hexOf('1e385', 'truncate'), '77FCFF3FCFF3FCFF');
  assert.equal(hexOf('1e-999999999999'), '0000000000000000');
  assert.equal(hexOf('1e-999999999999', 'up'), '0000000000000001');
});

test('DPD example and round trip of all 1000 groups', () => {
  assert.equal(D.encodeDPD('489'), '1001001111');
  for (let n = 0; n < 1000; n += 1) {
    const digits = String(n).padStart(3, '0');
    assert.equal(D.decodeDPD(D.encodeDPD(digits)), digits);
  }
});

test('binary spacing', () => {
  assert.equal(D.convertDecimal('1').encoding.binary,
    '0 01000 10001110 0000000000 0000000000 0000000000 0000000000 0000000001');
});

test('invalid input', () => {
  for (const bad of ['', 'abc', '.', '1..2', '1e', '--5', '1,5', '0x12']) {
    assert.notEqual(D.convertDecimal(bad).error, null, bad);
  }
});

test('formatValue', () => {
  for (const text of ['-123.45', '0.00123', '1.23E+5', '5E-7', '0.00', '-7.50']) {
    assert.equal(D.formatValue(D.parseDecimal(text).value), text);
  }
});

console.log(`${passed} test(s) passed${process.exitCode ? ', some failed' : ''}.`);
