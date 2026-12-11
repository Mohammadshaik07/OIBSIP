/* ==========================================================================
   Temperature Converter — Enhanced Vanilla JavaScript Logic
   ========================================================================== */

(() => {
  const ABSOLUTE_ZERO = {
    C: -273.15,
    F: -459.67,
    K: 0,
  };

  const UNIT_META = {
    C: { name: "Celsius", symbol: "°C" },
    F: { name: "Fahrenheit", symbol: "°F" },
    K: { name: "Kelvin", symbol: "K" },
  };

  const NUMERIC_PATTERN = /^[+-]?(\d+(\.\d*)?|\.\d+)$/;

  const form = document.getElementById("converter-form");
  const tempInput = document.getElementById("temp-input");
  const inputError = document.getElementById("input-error");
  const inputUnitBadge = document.getElementById("input-unit-badge");
  const toUnitSelect = document.getElementById("to-unit");
  const resetBtn = document.getElementById("reset-btn");
  const swapBtn = document.getElementById("swap-btn");
  const liveToggle = document.getElementById("live-toggle");
  const resultsGrid = document.getElementById("results-grid");
  const thermalBadge = document.getElementById("thermal-badge");
  const gaugeMarker = document.getElementById("gauge-marker");
  const gaugeCaption = document.getElementById("gauge-caption");
  const formulaText = document.getElementById("formula-text");
  const historyList = document.getElementById("history-list");
  const clearHistoryBtn = document.getElementById("clear-history-btn");
  const unitRadios = document.querySelectorAll('input[name="fromUnit"]');
  const presetChips = document.querySelectorAll(".preset-chip");
  const tempSlider = document.getElementById("temp-slider");
  const refDelta = document.getElementById("ref-delta");

  const conversionHistory = [];

  function getSelectedFromUnit() {
    const checked = document.querySelector('input[name="fromUnit"]:checked');
    return checked ? checked.value : "C";
  }

  function setFromUnit(unit) {
    const radio = document.querySelector(`input[name="fromUnit"][value="${unit}"]`);
    if (radio) radio.checked = true;
    inputUnitBadge.textContent = UNIT_META[unit].symbol;
  }

  function validateTemperatureInput(rawValue, fromUnit) {
    const trimmed = rawValue.trim();

    if (trimmed === "") {
      return { valid: false, message: "Please enter a temperature value." };
    }

    if (!NUMERIC_PATTERN.test(trimmed)) {
      return {
        valid: false,
        message: "Invalid input: please enter a valid numeric value (e.g. 25 or -12.5).",
      };
    }

    const numericValue = Number(trimmed);
    if (!Number.isFinite(numericValue)) {
      return { valid: false, message: "Number is out of representable range." };
    }

    const minAllowed = ABSOLUTE_ZERO[fromUnit];
    if (numericValue < minAllowed) {
      return {
        valid: false,
        message: `Temperature cannot be below absolute zero (${minAllowed} ${UNIT_META[fromUnit].symbol}).`,
      };
    }

    return { valid: true, value: numericValue };
  }

  function toCelsius(value, unit) {
    if (unit === "C") return value;
    if (unit === "F") return ((value - 32) * 5) / 9;
    return value - 273.15;
  }

  function convertAllFromCelsius(celsius) {
    return {
      C: celsius,
      F: (celsius * 9) / 5 + 32,
      K: celsius + 273.15,
    };
  }

  function formatNumber(num) {
    const rounded = Math.round(num * 100) / 100;
    const normalized = Object.is(rounded, -0) ? 0 : rounded;
    return normalized.toLocaleString("en-US", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });
  }

  function setErrorState(message) {
    inputError.textContent = message;
    if (tempInput.classList && typeof tempInput.classList.toggle === "function") {
      tempInput.classList.toggle("is-invalid", Boolean(message));
    }
  }

  function updateThermalVisuals(celsius) {
    thermalBadge.className = "thermal-badge";
    let themeState = "mild";
    if (celsius <= -273.14) {
      thermalBadge.classList.add("cold");
      thermalBadge.textContent = "Absolute zero";
      themeState = "cold";
    } else if (celsius <= 0) {
      thermalBadge.classList.add("cold");
      thermalBadge.textContent = "Freezing or below";
      themeState = "cold";
    } else if (celsius < 30) {
      thermalBadge.classList.add("mild");
      thermalBadge.textContent = "Moderate range";
      themeState = "mild";
    } else {
      thermalBadge.classList.add("hot");
      thermalBadge.textContent = "Warm / High heat";
      themeState = "hot";
    }

    if (document.body && typeof document.body.setAttribute === "function") {
      document.body.setAttribute("data-temp-state", themeState);
    }

    if (gaugeMarker) {
      const clamped = Math.max(-273.15, Math.min(200, celsius));
      const pct = ((clamped + 273.15) / 473.15) * 100;
      gaugeMarker.style.left = `${pct.toFixed(1)}%`;
      gaugeMarker.classList.add("is-visible");
      if (tempSlider) tempSlider.value = String(Math.round(clamped));
    }

    if (gaugeCaption) {
      if (Math.abs(celsius - 0) < 0.01) gaugeCaption.textContent = "Water freezing point";
      else if (Math.abs(celsius - 37) < 0.5) gaugeCaption.textContent = "Normal human body temp";
      else if (Math.abs(celsius - 100) < 0.01) gaugeCaption.textContent = "Water boiling point";
      else gaugeCaption.textContent = `${formatNumber(celsius)} °C on thermal scale`;
    }

    if (refDelta) {
      const diffFreeze = formatNumber(Math.abs(celsius));
      const freezeDir = celsius >= 0 ? "above" : "below";
      const diffBoil = formatNumber(Math.abs(100 - celsius));
      const boilDir = celsius >= 100 ? "above" : "below";
      refDelta.textContent = `${diffFreeze} °C ${freezeDir} freezing (0 °C) · ${diffBoil} °C ${boilDir} boiling (100 °C)`;
    }
  }

  function buildFormulaText(inputVal, fromUnit, conversions) {
    const cStr = formatNumber(conversions.C);
    const fStr = formatNumber(conversions.F);
    const kStr = formatNumber(conversions.K);

    if (fromUnit === "C") {
      return `(${formatNumber(inputVal)} °C × 9/5) + 32 = ${fStr} °F  |  ${formatNumber(inputVal)} °C + 273.15 = ${kStr} K`;
    }
    if (fromUnit === "F") {
      return `(${formatNumber(inputVal)} °F − 32) × 5/9 = ${cStr} °C  |  ${cStr} °C + 273.15 = ${kStr} K`;
    }
    return `${formatNumber(inputVal)} K − 273.15 = ${cStr} °C  |  (${cStr} °C × 9/5) + 32 = ${fStr} °F`;
  }

  function addHistoryEntry(inputVal, fromUnit, conversions) {
    if (!historyList) return;
    const summary = `${formatNumber(inputVal)} ${UNIT_META[fromUnit].symbol}`;
    const outputs = `${formatNumber(conversions.C)} °C · ${formatNumber(conversions.F)} °F · ${formatNumber(conversions.K)} K`;

    if (conversionHistory[0] && conversionHistory[0].summary === summary) return;

    conversionHistory.unshift({ inputVal, fromUnit, summary, outputs });
    if (conversionHistory.length > 5) conversionHistory.pop();

    historyList.innerHTML = "";
    conversionHistory.forEach((entry) => {
      const li = document.createElement("li");
      li.className = "history-item";
      li.title = "Click to reload this conversion";
      const left = document.createElement("strong");
      left.textContent = entry.summary;
      const right = document.createElement("span");
      right.textContent = entry.outputs;
      li.append(left, right);
      li.addEventListener("click", () => {
        setFromUnit(entry.fromUnit);
        tempInput.value = String(entry.inputVal);
        handleConversion(null, false);
      });
      historyList.appendChild(li);
    });
  }

  function renderResults(conversions, fromUnit, targetSelection) {
    const unitsToShow = targetSelection === "ALL" ? ["C", "F", "K"] : [targetSelection];
    resultsGrid.innerHTML = "";

    unitsToShow.forEach((unit) => {
      const tile = document.createElement("div");
      tile.className = unit === fromUnit ? "result-tile is-source" : "result-tile";

      const topRow = document.createElement("div");
      topRow.className = "tile-top";

      const unitLabel = document.createElement("span");
      unitLabel.className = "result-unit";
      unitLabel.textContent =
        unit === fromUnit ? `${UNIT_META[unit].name} (Input)` : UNIT_META[unit].name;

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "copy-mini";
      copyBtn.textContent = "Copy";
      const formattedText = `${formatNumber(conversions[unit])} ${UNIT_META[unit].symbol}`;
      copyBtn.addEventListener("click", async () => {
        try {
          if (typeof navigator !== "undefined" && navigator.clipboard) {
            await navigator.clipboard.writeText(formattedText);
          }
          copyBtn.textContent = "Copied";
        } catch {
          copyBtn.textContent = "Done";
        }
        setTimeout(() => {
          copyBtn.textContent = "Copy";
        }, 1200);
      });

      topRow.append(unitLabel, copyBtn);

      const valueLabel = document.createElement("strong");
      valueLabel.className = "result-value";
      valueLabel.textContent = formattedText;

      tile.append(topRow, valueLabel);
      resultsGrid.appendChild(tile);
    });

    updateThermalVisuals(conversions.C);
  }

  function renderPlaceholder() {
    resultsGrid.innerHTML =
      '<div class="result-placeholder">Enter a temperature value or pick a benchmark to inspect conversions.</div>';
    thermalBadge.className = "thermal-badge";
    thermalBadge.textContent = "Awaiting input";
    if (gaugeMarker) gaugeMarker.classList.remove("is-visible");
    if (document.body && typeof document.body.removeAttribute === "function") {
      document.body.removeAttribute("data-temp-state");
    }
    if (gaugeCaption) gaugeCaption.textContent = "Thermal Spectrum";
    if (refDelta) {
      refDelta.textContent = "Drag slider or type above to compare against water freezing & boiling points.";
    }
    if (formulaText) {
      formulaText.textContent = "Converted values and exact step-by-step equations will appear here.";
    }
  }

  function handleConversion(event, recordHistory = true) {
    if (event) event.preventDefault();

    const fromUnit = getSelectedFromUnit();
    const validation = validateTemperatureInput(tempInput.value, fromUnit);

    if (!validation.valid) {
      setErrorState(validation.message);
      renderPlaceholder();
      return;
    }

    setErrorState("");
    const celsius = toCelsius(validation.value, fromUnit);
    const conversions = convertAllFromCelsius(celsius);
    renderResults(conversions, fromUnit, toUnitSelect.value);

    if (formulaText) {
      formulaText.textContent = buildFormulaText(validation.value, fromUnit, conversions);
    }
    if (recordHistory) {
      addHistoryEntry(validation.value, fromUnit, conversions);
    }
  }

  tempInput.addEventListener("input", () => {
    const raw = tempInput.value.trim();
    if (raw === "") {
      setErrorState("");
      renderPlaceholder();
      return;
    }

    const validation = validateTemperatureInput(raw, getSelectedFromUnit());
    setErrorState(validation.valid ? "" : validation.message);

    if (validation.valid && liveToggle && liveToggle.checked) {
      handleConversion(null, false);
    } else if (!validation.valid) {
      renderPlaceholder();
    }
  });

  unitRadios.forEach((radio) => {
    radio.addEventListener("change", () => {
      const fromUnit = getSelectedFromUnit();
      inputUnitBadge.textContent = UNIT_META[fromUnit].symbol;

      if (tempInput.value.trim() !== "") {
        if (liveToggle && liveToggle.checked) {
          handleConversion(null, false);
        } else {
          const validation = validateTemperatureInput(tempInput.value, fromUnit);
          setErrorState(validation.valid ? "" : validation.message);
        }
      } else {
        setErrorState("");
      }
    });
  });

  toUnitSelect.addEventListener("change", () => {
    if (tempInput.value.trim() !== "" && liveToggle && liveToggle.checked) {
      handleConversion(null, false);
    }
  });

  if (swapBtn) {
    swapBtn.addEventListener("click", () => {
      const currentFrom = getSelectedFromUnit();
      const currentTo = toUnitSelect.value;
      if (currentTo === "ALL") {
        const nextUnit = currentFrom === "C" ? "F" : currentFrom === "F" ? "K" : "C";
        setFromUnit(nextUnit);
      } else {
        setFromUnit(currentTo);
        toUnitSelect.value = currentFrom;
      }
      if (tempInput.value.trim() !== "") {
        handleConversion(null, false);
      }
    });
  }

  presetChips.forEach((chip) => {
    chip.addEventListener("click", () => {
      const val = chip.dataset.value;
      const unit = chip.dataset.unit;
      setFromUnit(unit);
      tempInput.value = val;
      handleConversion(null, true);
    });
  });

  if (clearHistoryBtn) {
    clearHistoryBtn.addEventListener("click", () => {
      conversionHistory.length = 0;
      historyList.innerHTML = '<li class="history-empty">No conversions recorded yet.</li>';
    });
  }

  if (tempSlider) {
    tempSlider.addEventListener("input", () => {
      setFromUnit("C");
      tempInput.value = tempSlider.value;
      handleConversion(null, false);
    });
  }

  form.addEventListener("submit", (e) => handleConversion(e, true));

  resetBtn.addEventListener("click", () => {
    tempInput.value = "";
    setFromUnit("C");
    toUnitSelect.value = "ALL";
    setErrorState("");
    renderPlaceholder();
    tempInput.focus();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      resetBtn.click();
    }
  });
})();
