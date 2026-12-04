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
        const inexact = guard !== 0 || round !== 0 || sticky !== 0;
        const half = radix / 2;
        let increment; // whether the magnitude goes up by one unit in the last kept place

        switch (mode) {
            case 'truncate':
                increment = false;
                break;
            case 'up': // toward +infinity: only positive numbers grow in magnitude
                increment = inexact && sign === 0;
                break;
            case 'down': // toward -infinity: only negative numbers grow in magnitude
                increment = inexact && sign === 1;
                break;
            case 'nearest-even': {
                const aboveHalf = guard > half || (guard === half && (round !== 0 || sticky !== 0));
                const tie = guard === half && round === 0 && sticky === 0;
                increment = aboveHalf || (tie && kept % 2n === 1n);
                break;
            }
            default:
                throw new Error(`Unknown rounding mode "${mode}".`);
        }
        return increment ? kept + 1n : kept;
    }

    /**
     * Formats normalized significant digits back into the input's notation
     * (fixed-point or scientific).
     */
    function formatRounded(sign, sigDigits, exponent, radix, expStyle) {
        const prefix = sign === 1 ? '-' : '';

        if (expStyle) {
            const mantissa =
                sigDigits.length > 1 ? `${sigDigits[0]}.${sigDigits.slice(1)}` : sigDigits;
            if (expStyle.kind === 'letter') {
                return `${prefix}${mantissa}${expStyle.letter}${exponent}`;
            }
            return `${prefix}${mantissa} × ${radix}^${exponent}`;
        }

        // Fixed-point formatting
        if (exponent < 0) {
            return `${prefix}0.${'0'.repeat(-exponent - 1)}${sigDigits}`;
        }

        const intLength = exponent + 1;
        if (intLength < sigDigits.length) {
            return `${prefix}${sigDigits.slice(0, intLength)}.${sigDigits.slice(intLength)}`;
        }
        if (intLength === sigDigits.length) {
            return `${prefix}${sigDigits}`;
        }
        return `${prefix}${sigDigits}${'0'.repeat(intLength - sigDigits.length)}`;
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
        if (typeof text !== 'string' || text.trim() === '') {
            return { error: 'Please enter a number to round.' };
        }

        if (base !== 'decimal' && base !== 'binary') {
            return { error: 'Base must be either "decimal" or "binary".' };
        }

        const targetDigits = Number(digits);
        if (
            digits === '' ||
            digits === null ||
            !Number.isInteger(targetDigits) ||
            targetDigits < 1
        ) {
            return { error: 'Target number of digits must be a whole number of at least 1.' };
        }

        const radix = base === 'decimal' ? 10 : 2;
        const cleaned = text.trim();

        // Matches optional sign, fixed-point digits, and optional scientific notation
        // e.g. -0.7783, +0.100101110, 1.55e-2, -1.101 x 2^5
        const pattern =
            radix === 10
                ? /^([+-])?(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:(e)([+-]?\d+)|\s*(?:\*|x|×)\s*10\^([+-]?\d+))?$/i
                : /^([+-])?(?:([01]+)(?:\.([01]*))?|\.([01]+))(?:([ep])([+-]?\d+)|\s*(?:\*|x|×)\s*2\^([+-]?\d+))?$/i;

        const match = cleaned.match(pattern);
        if (!match) {
            return {
                error:
                    radix === 10
                        ? 'Invalid decimal number. Use digits 0-9 with an optional sign, decimal point, or exponent.'
                        : 'Invalid binary number. Use bits 0 and 1 with an optional sign, binary point, or exponent.',
            };
        }

        const sign = match[1] === '-' ? 1 : 0;
        const intPart = match[2] ?? '';
        const fracPart = match[3] ?? match[4] ?? '';

        let expStyle = null;
        let parsedExp = 0;
        if (match[5] !== undefined) {
            expStyle = { kind: 'letter', letter: match[5] };
            parsedExp = parseInt(match[6], 10);
        } else if (match[7] !== undefined) {
            expStyle = { kind: 'times' };
            parsedExp = parseInt(match[7], 10);
        }

        if (!Number.isSafeInteger(parsedExp)) {
            return { error: 'Exponent is out of range.' };
        }

        const allDigits = intPart + fracPart;
        const firstNonZero = allDigits.search(/[^0]/);

        // Zero stays zero across all rounding methods
        if (firstNonZero === -1) {
            const zero = sign === 1 ? '-0' : '0';
            return {
                chopping: zero,
                roundUp: zero,
                roundDown: zero,
                tiesToEven: zero,
                error: null,
            };
        }

        // Normalize starting at the first significant digit/bit
        const sigDigits = allDigits.slice(firstNonZero);
        const exponent = intPart.length - 1 - firstNonZero + parsedExp;

        // Pad with trailing zeros if input has fewer significant digits than requested
        const padded =
            sigDigits.length < targetDigits
                ? sigDigits.padEnd(targetDigits, '0')
                : sigDigits;

        const keptStr = padded.slice(0, targetDigits);
        const droppedStr = padded.slice(targetDigits);

        const kept = radix === 10 ? BigInt(keptStr) : BigInt('0b' + keptStr);
        const guard = droppedStr.length > 0 ? parseInt(droppedStr[0], radix) : 0;
        const round = droppedStr.length > 1 ? parseInt(droppedStr[1], radix) : 0;
        const sticky = droppedStr.length > 2 && /[1-9]/.test(droppedStr.slice(2)) ? 1 : 0;

        function applyMode(mode) {
            const rounded = roundWithGRS({ sign, kept, guard, round, sticky, mode, radix });
            let roundedStr = rounded.toString(radix);
            let finalExp = exponent;

            // Renormalize if rounding caused a carry-out (e.g. 99 -> 100 or 11 -> 100)
            if (roundedStr.length > targetDigits) {
                roundedStr = roundedStr.slice(0, targetDigits);
                finalExp += 1;
            }

            return formatRounded(sign, roundedStr, finalExp, radix, expStyle);
        }

        return {
            chopping: applyMode('truncate'),
            roundUp: applyMode('up'),
            roundDown: applyMode('down'),
            tiesToEven: applyMode('nearest-even'),
            error: null,
        };
    }

    return { MODES, roundWithGRS, roundNumberText };
});