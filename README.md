# Machine 5: IEEE-754 Decimal64 Floating-Point Machine

CSARCH2 Simulation Project 2, Term 1 AY 2026-2027

- **Live site:** https://csarch2-machine5-decimal64.vercel.app
- **Video walkthrough (YouTube, 5–8 min):** https://www.youtube.com/watch?v=nSEVozkpvwk
- **Group members:**

| Member | Part |
|---|---|
| Enzo Rosas | Project skeleton (page layout, tabs, module structure, test setup) |
| Mark Daming | Feature 1: decimal → Decimal64 conversion |
| Natalie Bembo | Feature 2: rounding methods |
| Titus Rodriguez | Feature 3: subtraction and division with GRS |

The machine is a web page that works with IEEE-754 Decimal64 (decimal double precision). It converts a decimal number into its 64-bit encoding and shows the binary and hex. It also demonstrates the four rounding methods, and it subtracts or divides two Decimal64 numbers with the guard, round and sticky (GRS) method, showing every step. It runs in the browser with plain HTML, CSS and JavaScript; there is no build step.

## Features

| Spec requirement | Where it is in the app | Status |
|---|---|---|
| 1. Convert decimal → Decimal64, output in binary (with spacing) and hex, including special cases | Convert tab | Done |
| 2. Rounding methods (chopping, round up, round down, round to nearest ties-to-even) for decimal or binary input and a target number of digits | Rounding methods tab | Done |
| 3. Subtraction and division with the GRS method, operands in decimal or IEEE hex, step-by-step solution, result in decimal, binary and hex | Subtraction & division tab | Done |

## Specifications

| Item | Value |
|---|---|
| Format | 1 sign · 5 combination · 8 exponent continuation · 50 coefficient continuation (5 DPD declets) |
| Coefficient | 16 whole decimal digits |
| Exponent range | −398 to +369 (exponent of the whole-number coefficient) |
| Bias | 398 |
| Normalization rule | Move the decimal point right until the coefficient is a whole number, keep trailing zeros, then pad to 16 digits. Example: −1.234567 × 10^15 → −0000000001234567 × 10^9 |
| Combination field | `ab cde` when the MSD is 0–7; `11 ab e` when the MSD is 8 or 9; `11110` for Infinity; `11111` for NaN |
| Inputs with more than 16 digits | Rounded to 16 digits with the mode chosen on the Convert tab (default ties-to-even). If rounding carries into a 17th digit the coefficient is renormalized |
| Exponent too large | The coefficient is padded with zeros (fold-down) when it fits; otherwise the result overflows to ±Infinity, or to the largest finite value when the mode rounds toward zero |
| Exponent too small | Digits are dropped and rounded; very small values become 0 (or the smallest subnormal when rounding up) |
| Special cases supported | NaN, +Infinity, −Infinity, +0, −0 |
| GRS digits in subtraction / division | 3 decimal digits: guard, round and sticky (sticky = 1 if any digit after the round digit is non-zero) |
| Default rounding mode | Round to nearest, ties to even |

## How to run

Open the live site, or open `index.html` in a browser. The tests run with Node:

```
node tests/decimal64.test.js
node tests/rounding.test.js
node tests/arithmetic.test.js
```

```
index.html          page layout
style.css           styling
js/rounding.js      rounding methods and GRS rounding (no DOM code)
js/decimal64.js     parsing, normalizing, DPD, encode/decode (no DOM code)
js/arithmetic.js    subtraction and division (no DOM code)
js/ui.js            rendering
js/main.js          form handling and tabs
tests/              Node tests for convert, rounding and arithmetic
screenshots/        program output for each test case
```

## Test cases

Rounding is the nearest-even default unless the row says otherwise.

| # | Feature | Input | Expected output | Screenshot |
|---|---|---|---|---|
| 1 | Convert (normal) | 7531123456574426e20 | 0x3E8AB128E56BD226 | [01](screenshots/01-convert-normal.jpg) |
| 2 | Convert (MSD 8 or 9) | −8765432345678100e−20 | 0xE9EBE58C9C5DE080 (combination `11 ab e`) | [02](screenshots/02-convert-msd-8-9.jpg) |
| 3 | Convert (needs normalizing) | −1.234567e15 | −0000000001234567 × 10^9, 0xA25C00000014D2E7 | [03](screenshots/03-convert-normalize.jpg) |
| 4 | Convert (more than 16 digits) | 12345678901234567 | Drop 1 digit (G = 7) → 1234567890123457 × 10^1, 0x263D34B9C1E28E57 | [04](screenshots/04-convert-17-digits.jpg) |
| 5 | Convert (largest finite) | 9999999999999999e369 | 0x77FCFF3FCFF3FCFF | [05](screenshots/05-convert-max-finite.jpg) |
| 6 | Convert (NaN) | NaN | 0x7C00000000000000 | [06](screenshots/06-convert-nan.jpg) |
| 7 | Convert (−Infinity) | −Infinity | 0xF800000000000000 | [07](screenshots/07-convert-neg-infinity.jpg) |
| 8 | Convert (invalid input) | 12..3 | Error message, no output | [08](screenshots/08-convert-invalid.jpg) |
| 9 | Subtraction (decimal operands) | 123457.1467 − 123456.659 | 0.4877000000000000, 0x31FB7D0000000000 | [09](screenshots/09-subtract-decimal.jpg) |
| 10 | Subtraction (rounding carries) | 1 − 1e−17 | G = 9 rounds 9999999999999999 up to 1.000000000000000, 0x25FC000000000000 | [10](screenshots/10-subtract-rounding-carry.jpg) |
| 11 | Subtraction (hex operands) | 2238000000000001 − A2300000000049C5 (1 − (−123.45)) | 124.4500000000000, 0x260544A000000000 | [11](screenshots/11-subtract-hex.jpg) |
| 12 | Subtraction (special case) | Infinity − Infinity | NaN, 0x7C00000000000000 | [12](screenshots/12-subtract-inf-minus-inf.jpg) |
| 13 | Division (rounded quotient) | 1 ÷ 3 | 0.3333333333333333, 0x2DF9B36CDB36CDB3 | [13](screenshots/13-divide-1-by-3.jpg) |
| 14 | Division (chopping) | 2 ÷ 3, truncate | 0.6666666666666666 (nearest-even would give …667), 0x39FB66D9B66D9B66 | [14](screenshots/14-divide-truncate.jpg) |
| 15 | Division by zero | −1 ÷ 0 | −Infinity, 0xF800000000000000 | [15](screenshots/15-divide-by-zero.jpg) |
| 16 | Division 0 ÷ 0 | 0 ÷ 0 | NaN, 0x7C00000000000000 | [16](screenshots/16-divide-zero-by-zero.jpg) |
| 17 | Invalid hex operand | 22380000000000G1 | Error message, no output | [17](screenshots/17-invalid-hex.jpg) |
| 18 | Rounding (decimal tie, even stays) | 12.345, 4 digits | Chop 12.34, up 12.35, down 12.34, ties-to-even 12.34 | [18](screenshots/18-round-tie-even-stays.jpg) |
| 19 | Rounding (decimal tie, odd goes up) | 12.355, 4 digits | Chop 12.35, up 12.36, down 12.35, ties-to-even 12.36 | [19](screenshots/19-round-tie-odd-goes-up.jpg) |
| 20 | Rounding (carry into a new digit) | 9.99, 2 digits | Chop 9.9, up 10, down 9.9, ties-to-even 10 | [20](screenshots/20-round-carry.jpg) |
| 21 | Rounding (negative) | −0.7783, 2 digits | Chop −0.77, up −0.77, down −0.78, ties-to-even −0.78 | [21](screenshots/21-round-negative.jpg) |
| 22 | Rounding (binary tie) | 1.0110, 3 bits | Chop 1.01, up 1.10, down 1.01, ties-to-even 1.10 | [22](screenshots/22-round-binary-tie.jpg) |
| 23 | Rounding (negative binary tie) | −101.11, 4 bits | Chop −101.1, up −101.1, down −110.0, ties-to-even −110.0 | [23](screenshots/23-round-binary-negative.jpg) |
| 24 | Rounding (more digits than the input) | 12, 5 digits | 12.000 for all four | [24](screenshots/24-round-pad-zeros.jpg) |
| 25 | Rounding (invalid binary) | 1.2 as binary | Error message, no output | [25](screenshots/25-round-invalid-binary.jpg) |
| 26 | Rounding (invalid digit count) | 1.5, 0 digits | Error message, no output | [26](screenshots/26-round-invalid-digits.jpg) |

## Analysis

**Conversion.** Decimal64 keeps the number as a whole-number coefficient and a power of ten, so the first step is moving the decimal point right until no fraction is left. Trailing zeros are kept (7.50 and 7.5 are different encodings), which is why the machine does not strip them. The 16 digits are split into a most significant digit (MSD) and five groups of three. The MSD shares the combination field with the top two bits of the biased exponent. MSDs 8 and 9 only need one free bit, so they use the `11 ab e` form, which test 2 shows. The five groups are packed with densely packed decimal (DPD), 10 bits per 3 digits, so the 50-bit continuation holds 15 digits.

**More than 16 digits.** Test 4 has 17 digits, so one digit is dropped and becomes the guard digit. G = 7 is more than half, so ties-to-even rounds the coefficient up and the exponent goes up by one. When every kept digit is 9 the round-up carries into a 17th digit, and the machine renormalizes by dropping one more digit and adding one more to the exponent.

**Subtraction.** Both operands are aligned to the larger exponent and written as d.ddd × 10^e with 16 digits. The digits shifted past the 16th place become G and R, and any non-zero digit after that sets S. After subtracting, the result is normalized and then rounded with G, R and S. In test 9 both operands fit in 16 digits, so nothing is lost and the result is exact (0.4877). The same subtraction in the lecture uses a 7-digit format and gets a different answer, because the format there drops digits during alignment. Test 10 shows why the extra digits matter: 1e−17 is shifted entirely into the R position, and the borrow turns the result into 0.9999999999999999 with G = 9. That rounds back up to 1, which is the closest Decimal64 value to the true answer. Test 11 shows that subtracting a negative number is an addition of magnitudes.

**Division.** The dividend's coefficient is scaled by a power of ten so the quotient has at least 16 digits plus guard and round digits. The remainder decides the sticky digit: any non-zero remainder sets S = 1. Tests 13 and 14 compare modes on repeating quotients. 1 ÷ 3 has G = 3, so it stays at …333 in every nearest mode. 2 ÷ 3 has G = 6, so chopping gives …666 while nearest-even would give …667.

**Special cases.** Infinity − Infinity and 0 ÷ 0 have no meaningful value and give NaN. A non-zero number divided by zero gives Infinity, and its sign follows the usual sign rule (test 15). NaN and Infinity use the reserved combination fields `11111` and `11110`, and the rest of their bits are zero.

**Rounding methods.** The number is cut after the requested number of significant digits (or bits), and the first dropped digit is the guard. Chopping always drops it. Round up and round down move toward +∞ and −∞, so for negative numbers they swap roles compared with positives: −0.7783 rounds *up* to −0.77 and *down* to −0.78 (test 21). Ties-to-even only matters when the dropped part is exactly half (5 then zeros in decimal, 1 then zeros in binary). Tests 18 and 19 are the same tie with an even and an odd last digit: 12.345 stays at 12.34, while 12.355 goes up to 12.36. Binary works the same way with half = 1 (tests 22 and 23). Rounding up can carry into a new digit, as 9.99 → 10 shows (test 20). When more digits are asked for than the input has, the result is padded with zeros instead of rounded (test 24).

## Screenshots

See [`screenshots/`](screenshots/).
