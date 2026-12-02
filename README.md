# Machine 5: IEEE-754 Decimal64 Floating-Point Machine

CSARCH2 Simulation Project 2, Term 1 AY 2026-2027

- **Live site:** _link (also put it in the repo's About → Website field)_
- **Video walkthrough (YouTube, 5–8 min):** _link_
- **Group members:** _names_

_One-paragraph overview of what the machine does._

## Features

| Spec requirement | Where it is in the app |
|---|---|
| 1. Convert decimal → Decimal64, output in binary (with spacing) and hex, including special cases | _Convert tab_ |
| 2. Rounding methods (chopping, round up, round down, round to nearest ties-to-even) for decimal or binary input and a target number of digits | _Rounding methods tab_ |
| 3. Subtraction and division with the GRS method, operands in decimal or IEEE hex, step-by-step solution, result in decimal, binary and hex | _Subtraction & division tab_ |

## Specifications

| Item | Value |
|---|---|
| Format | 1 sign · 5 combination · 8 exponent continuation · 50 coefficient continuation |
| Coefficient | 16 whole decimal digits |
| Exponent range | _ |
| Bias | _ |
| Normalization rule | _ |
| Inputs with more than 16 digits | _ |
| Special cases supported | _ |
| GRS digits in subtraction / division | _ |
| Default rounding mode | _ |

## How to run

```
index.html          page layout
style.css           styling
js/rounding.js      rounding methods and GRS rounding (no DOM code)
js/decimal64.js     parsing, normalizing, DPD, encode/decode (no DOM code)
js/arithmetic.js    subtraction and division (no DOM code)
js/ui.js            rendering
js/main.js          form handling and tabs
tests/              node tests/decimal64.test.js
screenshots/        program output for each test case
```

## Test cases

| # | Feature | Input | Expected output | Screenshot |
|---|---|---|---|---|
| | Convert (normal) | | | |
| | Convert (needs normalizing) | | | |
| | Convert (MSD 8 or 9) | | | |
| | Convert (more than 16 digits) | | | |
| | Convert (NaN / ±Infinity) | | | |
| | Rounding (decimal, tie) | | | |
| | Rounding (negative) | | | |
| | Rounding (binary) | | | |
| | Subtraction (decimal operands) | | | |
| | Subtraction (hex operands) | | | |
| | Subtraction (special case) | | | |
| | Division (rounded quotient) | | | |
| | Division by zero, 0 / 0 | | | |
| | Invalid input | | | |

## Analysis

_Notes on the design, the GRS method, and anything learned from the test cases._

## Screenshots

See [`screenshots/`](screenshots/).
