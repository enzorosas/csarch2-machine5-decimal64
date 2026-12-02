// Run with: node tests/decimal64.test.js
// Expected values come from the NLec 21-23 slides, the CSARCH2 lecture notes on rounding and
// GRS, and the practice answers in those notes. The source is noted above each group.
const assert = require('node:assert/strict');
const Rounding = require('../js/rounding.js');
const D = require('../js/decimal64.js');
const Arithmetic = require('../js/arithmetic.js');

const tests = [];
const test = (name, fn) => tests.push({ name, fn });

/** Compares two finite values numerically, so any cohort (e.g. 5 x 10^-1 vs 50 x 10^-2) passes. */
function assertValue(actual, sign, coefficient, exponent) {
  assert.equal(actual.kind, 'finite', `expected a finite value, got ${actual.kind}`);
  const scale = (v, to) => v.coefficient * 10n ** BigInt(v.exponent - to);
  const expected = D.finite(sign, coefficient, exponent);
  const low = Math.min(actual.exponent, expected.exponent);
  assert.equal(scale(actual, low), scale(expected, low), 'coefficient x 10^exponent differs');
  if (expected.coefficient !== 0n) assert.equal(actual.sign, sign, 'sign differs');
}

// DPD (NLec 21 table, as repeated in NLec 22/23 notes).
test('DPD: all-small digits use the shortcut (234, 567, 123, 456)', () => {
  assert.equal(D.encodeDPD('234'), '0100110100');
  assert.equal(D.encodeDPD('567'), '1011100111');
  assert.equal(D.encodeDPD('123'), '0010100011');
  assert.equal(D.encodeDPD('456'), '1001010110');
});

test('DPD: digits 8 and 9 (class examples 489, 183; slide declets 765, 432; 999)', () => {
  assert.equal(D.encodeDPD('489'), '1001001111');
  assert.equal(D.encodeDPD('183'), '0010101011');
  assert.equal(D.encodeDPD('765'), '1111100101');
  assert.equal(D.encodeDPD('432'), '1000110010');
  assert.equal(D.encodeDPD('999'), '0011111111');
  assert.equal(D.encodeDPD('080'), '0000001010');
});

test('DPD decode (Decimal32 practice 7: 0011000001 -> 141, 1010111010 -> 592)', () => {
  assert.equal(D.decodeDPD('0011000001'), '141');
  assert.equal(D.decodeDPD('1010111010'), '592');
  assert.equal(D.decodeDPD(D.encodeDPD('876')), '876');
});

// NLec 23 slides 12, 13 and 15 (field by field).
const slideExamples = [
  {
    input: '7531123456574426e20',
    fields: ['0', '01111', '10100010', '1010110001 0010100011 1001010110 1011110100 1000100110'],
  },
  {
    input: '-8765432345678100e-20',
    fields: ['1', '11010', '01111010', '1111100101 1000110010 0111000101 1101111000 0010000000'],
  },
  {
    input: '-1.234567e15',
    fields: ['1', '01000', '10010111', '0000000000 0000000000 0000000001 0100110100 1011100111'],
  },
];

for (const { input, fields } of slideExamples) {
  test(`encode ${input} (NLec 23 slide)`, () => {
    const { encoding, error } = D.convertDecimal(input);
    assert.equal(error, null);
    assert.equal(encoding.sign, fields[0]);
    assert.equal(encoding.combination, fields[1]);
    assert.equal(encoding.exponentContinuation, fields[2]);
    assert.equal(encoding.coefficientContinuation, fields[3].replace(/ /g, ''));
  });
}

// Decimal64 practice answers in the lecture notes (hex).
const hexExamples = [
  ['7531123456574426e20', '3E8AB128E56BD226'],
  ['-8765432345678100e-20', 'E9EBE58C9C5DE080'],
  ['-1.234567e15', 'A25C00000014D2E7'],
  ['1', '2238000000000001'],
  ['0.5', '2234000000000005'],
  ['-123.45', 'A2300000000049C5'],
  ['9999999999999999e369', '77FCFF3FCFF3FCFF'],
  ['9876543210987654', '6E3B7CB0D10E3F54'],
];

for (const [input, hex] of hexExamples) {
  test(`encode ${input} -> ${hex}`, () => {
    assert.equal(D.convertDecimal(input).encoding.hex, hex);
  });
}

test('special cases: combination field 11110 = Infinity, 11111 = NaN', () => {
  assert.equal(D.convertDecimal('Infinity').encoding.combination, '11110');
  assert.equal(D.convertDecimal('-Infinity').encoding.sign, '1');
  assert.equal(D.convertDecimal('NaN').encoding.combination, '11111');
});

test('binary output has the 64 bits with spaces', () => {
  const { binary } = D.convertDecimal('1').encoding;
  assert.equal(binary.replace(/ /g, '').length, 64);
  assert.ok(binary.includes(' '));
});

test('decode IEEE hex back to a value', () => {
  assertValue(D.decodeDecimal64('2234000000000005').value, 0, 5n, -1);
  assertValue(D.decodeDecimal64('0xA2300000000049C5').value, 1, 12345n, -2);
  assertValue(D.decodeDecimal64('6E3B7CB0D10E3F54').value, 0, 9876543210987654n, 0);
  assert.equal(D.decodeDecimal64('7800000000000000').value.kind, 'infinity');
  assert.equal(D.decodeDecimal64('7C00000000000000').value.kind, 'nan');
  assert.ok(D.decodeDecimal64('XYZ').error);
});

test('parse accepts valid input and rejects bad input', () => {
  assertValue(D.parseDecimal('-123.45').value, 1, 12345n, -2);
  assert.ok(D.parseDecimal('12..3').error);
  assert.ok(D.parseDecimal('').error);
});

// Lecture 13 rounding tables (feature 2).
const roundingCases = [
  ['0.7783', 'decimal', 3, { chopping: '0.778', roundDown: '0.778', roundUp: '0.779', tiesToEven: '0.778' }],
  ['0.7783', 'decimal', 2, { chopping: '0.77', roundDown: '0.77', roundUp: '0.78', tiesToEven: '0.78' }],
  ['-0.7783', 'decimal', 3, { chopping: '-0.778', roundDown: '-0.779', roundUp: '-0.778', tiesToEven: '-0.778' }],
  ['-0.7783', 'decimal', 2, { chopping: '-0.77', roundDown: '-0.78', roundUp: '-0.77', tiesToEven: '-0.78' }],
  ['2.345', 'decimal', 3, { chopping: '2.34', roundDown: '2.34', roundUp: '2.35', tiesToEven: '2.34' }],
  ['2.355', 'decimal', 3, { chopping: '2.35', roundDown: '2.35', roundUp: '2.36', tiesToEven: '2.36' }],
  ['2.3451', 'decimal', 3, { chopping: '2.34', roundDown: '2.34', roundUp: '2.35', tiesToEven: '2.35' }],
  ['-2.345', 'decimal', 3, { chopping: '-2.34', roundDown: '-2.35', roundUp: '-2.34', tiesToEven: '-2.34' }],
  ['0.100101110', 'binary', 7, { chopping: '0.1001011', roundDown: '0.1001011', roundUp: '0.1001100', tiesToEven: '0.1001100' }],
  ['0.100101010', 'binary', 7, { chopping: '0.1001010', roundDown: '0.1001010', roundUp: '0.1001011', tiesToEven: '0.1001010' }],
  ['0.1011011100', 'binary', 7, { chopping: '0.1011011', roundDown: '0.1011011', roundUp: '0.1011100', tiesToEven: '0.1011100' }],
  ['1.0110011', 'binary', 5, { chopping: '1.0110', roundDown: '1.0110', roundUp: '1.0111', tiesToEven: '1.0110' }],
  ['1.0111100', 'binary', 5, { chopping: '1.0111', roundDown: '1.0111', roundUp: '1.1000', tiesToEven: '1.1000' }],
  ['-1.0110101', 'binary', 5, { chopping: '-1.0110', roundDown: '-1.0111', roundUp: '-1.0110', tiesToEven: '-1.0111' }],
];

for (const [input, base, digits, expected] of roundingCases) {
  test(`round ${input} (${base}) to ${digits}`, () => {
    const result = Rounding.roundNumberText(input, base, digits);
    assert.equal(result.error ?? null, null);
    for (const key of Object.keys(expected)) assert.equal(result[key], expected[key], key);
  });
}

test('rounding rejects invalid input', () => {
  assert.equal(Rounding.roundNumberText('1.01', 'binary', 2).error ?? null, null);
  assert.ok(Rounding.roundNumberText('1.21', 'binary', 2).error);
  assert.ok(Rounding.roundNumberText('abc', 'decimal', 2).error);
  assert.ok(Rounding.roundNumberText('1.5', 'decimal', 0).error);
});

// Lecture 14 / GRS session: decimal tie is G=5, R=0, S=0; binary tie is G=1, R=0, S=0.
test('roundWithGRS: nearest-even ties, more-than-half and directed modes', () => {
  const r = (args) => Rounding.roundWithGRS({ sign: 0, mode: 'nearest-even', radix: 10, ...args });
  assert.equal(r({ kept: 14n, guard: 5, round: 0, sticky: 0 }), 14n);
  assert.equal(r({ kept: 15n, guard: 5, round: 0, sticky: 0 }), 16n);
  assert.equal(r({ kept: 14n, guard: 5, round: 0, sticky: 1 }), 15n);
  assert.equal(r({ kept: 14n, guard: 4, round: 9, sticky: 1 }), 14n);
  assert.equal(r({ kept: 999n, guard: 9, round: 0, sticky: 0 }), 1000n);
  assert.equal(r({ kept: 14n, guard: 0, round: 0, sticky: 1, mode: 'up' }), 15n);
  assert.equal(r({ kept: 14n, guard: 0, round: 0, sticky: 1, mode: 'up', sign: 1 }), 14n);
  assert.equal(r({ kept: 14n, guard: 0, round: 0, sticky: 1, mode: 'down', sign: 1 }), 15n);
  assert.equal(r({ kept: 14n, guard: 9, round: 9, sticky: 1, mode: 'truncate' }), 14n);
  assert.equal(r({ kept: 0b1001011n, guard: 1, round: 0, sticky: 0, radix: 2 }), 0b1001100n);
});

// Feature 3: subtraction.
test('subtract, lecture 14 GRS example (7 digits): 123457.1467 - 123456.659 = 0.4871', () => {
  const a = D.finite(0, 1234571467n, -4);
  const b = D.finite(0, 123456659n, -3);
  const { result, steps } = Arithmetic.subtract(a, b, { precision: 7 });
  assertValue(result, 0, 4871n, -4);
  assert.ok(steps.length > 0, 'should list the steps');
});

test('subtract: 1 - 0.0000000000000001 = 0.9999999999999999 (16 digits, exact)', () => {
  assertValue(Arithmetic.subtract(D.finite(0, 1n, 0), D.finite(0, 1n, -16)).result, 0, 9999999999999999n, -16);
});

test('subtract: a negative result', () => {
  assertValue(Arithmetic.subtract(D.finite(0, 5n, -1), D.finite(0, 2n, 0)).result, 1, 15n, -1);
});

test('subtract special cases: Infinity - Infinity = NaN, NaN propagates', () => {
  assert.equal(Arithmetic.subtract(D.infinity(0), D.infinity(0)).result.kind, 'nan');
  assert.equal(Arithmetic.subtract(D.nan(), D.finite(0, 1n, 0)).result.kind, 'nan');
  const r = Arithmetic.subtract(D.finite(0, 5n, 0), D.infinity(0)).result;
  assert.equal(r.kind, 'infinity');
  assert.equal(r.sign, 1);
});

// Feature 3: division.
test('divide: 1 / 3 = 0.3333333333333333 (16 digits)', () => {
  assertValue(Arithmetic.divide(D.finite(0, 1n, 0), D.finite(0, 3n, 0)).result, 0, 3333333333333333n, -16);
});

test('divide: 2 / 3 rounds up to nearest but chops with truncation', () => {
  const a = D.finite(0, 2n, 0);
  const b = D.finite(0, 3n, 0);
  assertValue(Arithmetic.divide(a, b).result, 0, 6666666666666667n, -16);
  assertValue(Arithmetic.divide(a, b, { mode: 'truncate' }).result, 0, 6666666666666666n, -16);
});

test('divide: exact quotient 10 / 4 = 2.5', () => {
  assertValue(Arithmetic.divide(D.finite(0, 10n, 0), D.finite(0, 4n, 0)).result, 0, 25n, -1);
});

// 0/0 = NaN is in the special-cases lecture; x/0 = +-Infinity is the IEEE-754 rule.
test('divide special cases: 0 / 0 = NaN, 1 / 0 = Infinity, -1 / 0 = -Infinity', () => {
  assert.equal(Arithmetic.divide(D.finite(0, 0n, 0), D.finite(0, 0n, 0)).result.kind, 'nan');
  const pos = Arithmetic.divide(D.finite(0, 1n, 0), D.finite(0, 0n, 0)).result;
  assert.equal(pos.kind, 'infinity');
  assert.equal(pos.sign, 0);
  assert.equal(Arithmetic.divide(D.finite(1, 1n, 0), D.finite(0, 0n, 0)).result.sign, 1);
});

let failed = 0;
for (const { name, fn } of tests) {
  try {
    fn();
    console.log(`PASS  ${name}`);
  } catch (err) {
    failed++;
    console.log(`FAIL  ${name}\n      ${String(err.message).split('\n')[0]}`);
  }
}
console.log(`\n${tests.length - failed}/${tests.length} passed`);
process.exitCode = failed ? 1 : 0;
