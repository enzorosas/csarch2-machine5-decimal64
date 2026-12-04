/** Tests for feature 2 (rounding). Run with: node tests/rounding.test.js */
const assert = require('node:assert/strict');
const R = require('../js/rounding.js');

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

function checkAll(name, text, base, digits, expected) {
    test(name, () => {
        const actual = R.roundNumberText(text, base, digits);
        assert.equal(actual.error, null);
        assert.deepEqual(actual, { ...expected, error: null });
    });
}

// --- Direct roundWithGRS tests (decimal & binary) ---

test('roundWithGRS decimal modes', () => {
    const base = { sign: 0, kept: 14n, guard: 5, round: 0, sticky: 0 };
    assert.equal(R.roundWithGRS({ ...base, mode: 'truncate' }), 14n);
    assert.equal(R.roundWithGRS({ ...base, mode: 'up' }), 15n);
    assert.equal(R.roundWithGRS({ ...base, mode: 'down' }), 14n);
    assert.equal(R.roundWithGRS({ ...base, mode: 'nearest-even' }), 14n); // tie, even stays
    assert.equal(R.roundWithGRS({ ...base, kept: 15n, mode: 'nearest-even' }), 16n); // tie, odd rounds up
    assert.equal(R.roundWithGRS({ ...base, sticky: 1, mode: 'nearest-even' }), 15n); // sticky breaks tie
    assert.equal(R.roundWithGRS({ ...base, sign: 1, mode: 'up' }), 14n); // negative toward +inf
    assert.equal(R.roundWithGRS({ ...base, sign: 1, mode: 'down' }), 15n); // negative toward -inf
    assert.equal(R.roundWithGRS({ sign: 0, kept: 999n, guard: 5, round: 0, sticky: 0, mode: 'nearest-even' }), 1000n);
});

test('roundWithGRS binary modes', () => {
    const base = { sign: 0, kept: 0b10n, guard: 1, round: 0, sticky: 0, radix: 2 };
    assert.equal(R.roundWithGRS({ ...base, mode: 'truncate' }), 0b10n);
    assert.equal(R.roundWithGRS({ ...base, mode: 'up' }), 0b11n);
    assert.equal(R.roundWithGRS({ ...base, mode: 'down' }), 0b10n);
    assert.equal(R.roundWithGRS({ ...base, mode: 'nearest-even' }), 0b10n); // tie, even stays
    assert.equal(R.roundWithGRS({ ...base, kept: 0b11n, mode: 'nearest-even' }), 0b100n); // tie, odd carries
    assert.equal(R.roundWithGRS({ ...base, round: 1, mode: 'nearest-even' }), 0b11n); // above half
});

test('roundWithGRS unknown mode throws', () => {
    assert.throws(() => R.roundWithGRS({ sign: 0, kept: 1n, guard: 0, round: 0, sticky: 0, mode: 'bogus' }));
});

// --- Decimal rounding (normal, ties, sticky, carry, padding, notation) ---

checkAll('decimal positive < half', '0.7783', 'decimal', 3, {
    chopping: '0.778', roundUp: '0.779', roundDown: '0.778', tiesToEven: '0.778',
});
checkAll('decimal negative > half (docstring example)', '-0.7783', 'decimal', 2, {
    chopping: '-0.77', roundUp: '-0.77', roundDown: '-0.78', tiesToEven: '-0.78',
});
checkAll('decimal exact tie, odd last digit', '1.55', 'decimal', 2, {
    chopping: '1.5', roundUp: '1.6', roundDown: '1.5', tiesToEven: '1.6',
});
checkAll('decimal exact tie, even last digit', '1.45', 'decimal', 2, {
    chopping: '1.4', roundUp: '1.5', roundDown: '1.4', tiesToEven: '1.4',
});
checkAll('decimal negative exact tie, odd last digit', '-1.55', 'decimal', 2, {
    chopping: '-1.5', roundUp: '-1.5', roundDown: '-1.6', tiesToEven: '-1.6',
});
checkAll('decimal negative exact tie, even last digit', '-1.45', 'decimal', 2, {
    chopping: '-1.4', roundUp: '-1.4', roundDown: '-1.5', tiesToEven: '-1.4',
});
checkAll('decimal sticky digit breaks apparent tie', '1.45001', 'decimal', 2, {
    chopping: '1.4', roundUp: '1.5', roundDown: '1.4', tiesToEven: '1.5',
});
checkAll('decimal carry-out across decimal point', '0.996', 'decimal', 2, {
    chopping: '0.99', roundUp: '1.0', roundDown: '0.99', tiesToEven: '1.0',
});
checkAll('decimal carry-out in integer', '99.9', 'decimal', 2, {
    chopping: '99', roundUp: '100', roundDown: '99', tiesToEven: '100',
});
checkAll('decimal leading zeros ignored in sig figs', '0.00456', 'decimal', 2, {
    chopping: '0.0045', roundUp: '0.0046', roundDown: '0.0045', tiesToEven: '0.0046',
});
checkAll('decimal large integer preserves place value', '12345', 'decimal', 3, {
    chopping: '12300', roundUp: '12400', roundDown: '12300', tiesToEven: '12300',
});
checkAll('decimal exact with trailing zeros', '1.500', 'decimal', 2, {
    chopping: '1.5', roundUp: '1.5', roundDown: '1.5', tiesToEven: '1.5',
});
checkAll('decimal fewer digits than requested pads zeros', '3.5', 'decimal', 4, {
    chopping: '3.500', roundUp: '3.500', roundDown: '3.500', tiesToEven: '3.500',
});
checkAll('decimal scientific e-notation', '1.55e-3', 'decimal', 2, {
    chopping: '1.5e-3', roundUp: '1.6e-3', roundDown: '1.5e-3', tiesToEven: '1.6e-3',
});
checkAll('decimal scientific carry-out with × 10^', '-9.95 × 10^2', 'decimal', 2, {
    chopping: '-9.9 × 10^2', roundUp: '-9.9 × 10^2', roundDown: '-1.0 × 10^3', tiesToEven: '-1.0 × 10^3',
});
checkAll('decimal leading/trailing whitespace & plus sign', '  +2.345  ', 'decimal', 3, {
    chopping: '2.34', roundUp: '2.35', roundDown: '2.34', tiesToEven: '2.34',
});
checkAll('decimal >16 digits preserves BigInt precision', '1234567890123456789012345', 'decimal', 20, {
    chopping: '1234567890123456789000000',
    roundUp: '1234567890123456789100000',
    roundDown: '1234567890123456789000000',
    tiesToEven: '1234567890123456789000000',
});

// --- Binary rounding (ties, sticky, carry, scientific) ---

checkAll('binary tie, even last bit', '10.10', 'binary', 2, {
    chopping: '10', roundUp: '11', roundDown: '10', tiesToEven: '10',
});
checkAll('binary sticky bit breaks tie', '10.101', 'binary', 2, {
    chopping: '10', roundUp: '11', roundDown: '10', tiesToEven: '11',
});
checkAll('binary fraction tie, odd last bit', '+0.100101110', 'binary', 7, {
    chopping: '0.1001011', roundUp: '0.1001100', roundDown: '0.1001011', tiesToEven: '0.1001100',
});
checkAll('binary fraction tie, even last bit', '+0.100101010', 'binary', 7, {
    chopping: '0.1001010', roundUp: '0.1001011', roundDown: '0.1001010', tiesToEven: '0.1001010',
});
checkAll('binary fraction exact', '+0.100101100', 'binary', 7, {
    chopping: '0.1001011', roundUp: '0.1001011', roundDown: '0.1001011', tiesToEven: '0.1001011',
});
checkAll('binary negative carry-out', '-1.111', 'binary', 3, {
    chopping: '-1.11', roundUp: '-1.11', roundDown: '-10.0', tiesToEven: '-10.0',
});
checkAll('binary scientific notation', '-1.101 × 2^-4', 'binary', 3, {
    chopping: '-1.10 × 2^-4', roundUp: '-1.10 × 2^-4', roundDown: '-1.11 × 2^-4', tiesToEven: '-1.10 × 2^-4',
});

// --- Special cases ---

checkAll('positive zero (decimal)', '0.000', 'decimal', 3, {
    chopping: '0', roundUp: '0', roundDown: '0', tiesToEven: '0',
});
checkAll('negative zero (binary)', '-0.00', 'binary', 2, {
    chopping: '-0', roundUp: '-0', roundDown: '-0', tiesToEven: '-0',
});

// --- Invalid inputs ---

test('invalid decimal inputs', () => {
    for (const bad of ['', '   ', 'abc', '.', '1..2', '1e', '--5', '1,5', '0x12']) {
        assert.notEqual(R.roundNumberText(bad, 'decimal', 2).error, null, bad);
    }
});

test('invalid binary inputs', () => {
    for (const bad of ['', '2', '102.1', '0.109', 'abc', '1.0.1']) {
        assert.notEqual(R.roundNumberText(bad, 'binary', 2).error, null, bad);
    }
});

test('invalid digit count and base', () => {
    for (const digits of [0, -1, 2.5, NaN, '', null]) {
        assert.notEqual(R.roundNumberText('1.23', 'decimal', digits).error, null, String(digits));
    }
    for (const base of ['hex', 'octal', 10, '']) {
        assert.notEqual(R.roundNumberText('1.23', base, 2).error, null, String(base));
    }
});

console.log(`${passed} test(s) passed${process.exitCode ? ', some failed' : ''}.`);