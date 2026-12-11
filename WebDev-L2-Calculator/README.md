# WebDev-L2-Calculator — Studio Calculator

**Track:** Web Development & Designing (Level 2 — Task 1)  
**Creator:** Shaik Mohammad (`OIB/D2/IP6396`)

## Objective
Build a responsive, browser-based calculator supporting basic arithmetic operations, operator chaining, division-by-zero protection, and keyboard input without using `eval()`.

## Tech Stack
- **HTML5** (semantic layout, ARIA live region, zero inline `onclick` attributes)
- **CSS3** (CSS Grid 4-column keypad alignment, glassmorphic dark UI, responsive mobile layout)
- **Vanilla JavaScript** (two-pass precedence parser, `addEventListener`, `parseFloat`, keyboard listeners)

## Feature Checklist Coverage
- [x] Display screen showing current expression and evaluated result
- [x] Numeric buttons (`0–9`), decimal point (`.`), percent (`%`), and sign toggle (`±`)
- [x] Operator buttons: `+`, `−`, `×`, `÷`
- [x] Equals (`=`) button evaluating sequential expressions
- [x] Clear (`C`) and Backspace (`⌫`) buttons
- [x] Division-by-zero protection displaying `"Cannot divide by 0"` cleanly
- [x] Operator chaining with proper precedence (e.g., `5 + 3 × 2 = 11`)
- [x] CSS Grid layout for keypad alignment
- [x] `addEventListener` attached in JS for all buttons and keyboard shortcuts
- [x] Interactive History Tape to reuse past results

## How to Run Locally
Open `index.html` in any modern web browser.
