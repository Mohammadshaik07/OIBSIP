# WebDev-L1-TemperatureConverter — Precision Temperature Converter

**Track:** Web Development & Designing (Level 1 — Task 3)  
**Intern:** Shaik Mohammad (`OIB/D2/IP6396`)

## Objective
Build an interactive browser-based temperature converter supporting Celsius, Fahrenheit, and Kelvin with real-time numeric validation and absolute-zero edge-case handling.

## Tech Stack
- **HTML5** (accessible form controls, `aria-live` status regions)
- **CSS3** (centred card layout, responsive radio pills, thermal status indicators)
- **Vanilla JavaScript** (input validation, conversion logic, DOM rendering)

## Feature Checklist Coverage
- [x] Numeric input field with real-time and submit-time validation rejecting empty or non-numeric input
- [x] Radio selector for choosing the input unit (`Celsius`, `Fahrenheit`, `Kelvin`)
- [x] Dropdown selector supporting simultaneous conversion to all units (`All Units`) or a specific target unit
- [x] Dedicated **Convert** button triggering calculation on click
- [x] Clear result cards displaying converted values with unit labels (`°C`, `°F`, `K`)
- [x] Edge-case handling for absolute zero violations (`< -273.15 °C`, `< -459.67 °F`, `< 0 K`)
- [x] Clean, centred UI layout with clear labels and reset button

## Conversion Formulas Used
- **C to F:** `(C × 9/5) + 32`
- **F to C:** `(F − 32) × 5/9`
- **C to K:** `C + 273.15`
- **K to C:** `K − 273.15`

## How to Run Locally
Open `index.html` in any modern web browser.
