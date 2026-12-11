/* ==========================================================================
   Level 2 Task 1 · Studio Calculator — Vanilla JS (Zero eval())
   ========================================================================== */

(() => {
  const DISPLAY_SYMBOLS = {
    "+": "+",
    "-": "−",
    "*": "×",
    "/": "÷",
  };

  const expressionDisplay = document.getElementById("expression-display");
  const resultDisplay = document.getElementById("result-display");
  const historyList = document.getElementById("history-list");
  const clearHistoryBtn = document.getElementById("clear-history-btn");
  const themeToggle = document.getElementById("theme-toggle");
  const copyResultBtn = document.getElementById("copy-result-btn");

  const tokens = []; // Alternating numbers (as strings) and operators: ["5", "+", "3", "*", "2"]
  let currentInput = "0";
  let justEvaluated = false;
  let errorState = false;
  const history = [];

  function formatNumber(num) {
    if (!Number.isFinite(num)) return "Error";
    const rounded = Math.round(num * 1e10) / 1e10;
    const normalized = Object.is(rounded, -0) ? 0 : rounded;
    return String(normalized);
  }

  function buildExpressionString() {
    const parts = tokens.map((tok) => DISPLAY_SYMBOLS[tok] || tok);
    if (!justEvaluated && !(tokens.length > 0 && currentInput === "")) {
      parts.push(currentInput);
    }
    return parts.join(" ") || "0";
  }

  function updateDisplay(errorMessage = "") {
    if (errorMessage) {
      errorState = true;
      resultDisplay.textContent = errorMessage;
      resultDisplay.classList.add("is-error");
      expressionDisplay.textContent = buildExpressionString();
      return;
    }

    errorState = false;
    resultDisplay.classList.remove("is-error");
    expressionDisplay.textContent = buildExpressionString();
    resultDisplay.textContent = currentInput === "" ? tokens[tokens.length - 2] || "0" : currentInput;
  }

  function clearAll() {
    tokens.length = 0;
    currentInput = "0";
    justEvaluated = false;
    updateDisplay();
  }

  function appendDigit(digit) {
    if (errorState) clearAll();
    if (justEvaluated) {
      tokens.length = 0;
      currentInput = digit;
      justEvaluated = false;
      updateDisplay();
      return;
    }

    if (currentInput === "0" || currentInput === "") {
      currentInput = digit;
    } else if (currentInput === "-0") {
      currentInput = "-" + digit;
    } else if (currentInput.length < 16) {
      currentInput += digit;
    }
    updateDisplay();
  }

  function appendDecimal() {
    if (errorState) clearAll();
    if (justEvaluated) {
      tokens.length = 0;
      currentInput = "0.";
      justEvaluated = false;
      updateDisplay();
      return;
    }

    if (currentInput === "") {
      currentInput = "0.";
    } else if (!currentInput.includes(".")) {
      currentInput += ".";
    }
    updateDisplay();
  }

  function chooseOperator(op) {
    if (errorState) clearAll();

    if (justEvaluated) {
      tokens.length = 0;
      tokens.push(currentInput, op);
      currentInput = "";
      justEvaluated = false;
      updateDisplay();
      return;
    }

    if (currentInput === "" && tokens.length >= 2) {
      tokens[tokens.length - 1] = op;
      updateDisplay();
      return;
    }

    const numVal = currentInput === "" ? "0" : currentInput;
    tokens.push(numVal, op);
    currentInput = "";
    updateDisplay();
  }

  function handleBackspace() {
    if (errorState) {
      clearAll();
      return;
    }
    if (justEvaluated) {
      justEvaluated = false;
    }

    if (currentInput !== "") {
      currentInput = currentInput.slice(0, -1);
      if (currentInput === "" || currentInput === "-") {
        currentInput = tokens.length === 0 ? "0" : "";
      }
    } else if (tokens.length >= 2) {
      tokens.pop(); // remove trailing operator
      currentInput = tokens.pop(); // restore previous number for editing
    }
    updateDisplay();
  }

  function applyPercent() {
    if (errorState || currentInput === "") return;
    const val = parseFloat(currentInput);
    if (Number.isNaN(val)) return;
    currentInput = formatNumber(val / 100);
    updateDisplay();
  }

  function toggleNegate() {
    if (errorState) return;
    if (currentInput === "" || currentInput === "0") return;
    currentInput = currentInput.startsWith("-") ? currentInput.slice(1) : "-" + currentInput;
    updateDisplay();
  }

  function applyUnary(fnName) {
    if (errorState || currentInput === "") return;
    const val = parseFloat(currentInput);
    if (Number.isNaN(val)) return;
    if (fnName === "square") {
      currentInput = formatNumber(val * val);
      updateDisplay();
    } else if (fnName === "sqrt") {
      if (val < 0) {
        updateDisplay("Invalid √ input");
        return;
      }
      currentInput = formatNumber(Math.sqrt(val));
      updateDisplay();
    } else if (fnName === "reciprocal") {
      if (val === 0) {
        updateDisplay("Cannot divide by 0");
        return;
      }
      currentInput = formatNumber(1 / val);
      updateDisplay();
    } else if (fnName === "pi") {
      if (justEvaluated) tokens.length = 0;
      justEvaluated = false;
      currentInput = formatNumber(Math.PI);
      updateDisplay();
    }
  }

  /**
   * Evaluates token list respecting standard operator precedence (* and / before + and -)
   * without using eval().
   */
  function evaluateTokens(rawTokens) {
    // Pass 1: Multiplication and Division
    const pass1 = [];
    let i = 0;
    while (i < rawTokens.length) {
      const tok = rawTokens[i];
      if (tok === "*" || tok === "/") {
        const left = parseFloat(pass1.pop());
        const right = parseFloat(rawTokens[i + 1]);
        if (tok === "/" && right === 0) {
          return { error: "Cannot divide by 0" };
        }
        const computed = tok === "*" ? left * right : left / right;
        pass1.push(computed);
        i += 2;
      } else {
        pass1.push(tok);
        i += 1;
      }
    }

    // Pass 2: Addition and Subtraction
    let total = parseFloat(pass1[0]);
    for (let j = 1; j < pass1.length; j += 2) {
      const op = pass1[j];
      const nextVal = parseFloat(pass1[j + 1]);
      if (op === "+") total += nextVal;
      else if (op === "-") total -= nextVal;
    }

    return { value: formatNumber(total) };
  }

  function renderHistory() {
    if (!historyList) return;
    if (history.length === 0) {
      historyList.innerHTML =
        '<li class="history-empty">Evaluate an expression (e.g. 5 + 3 &times; 2) to log it here.</li>';
      return;
    }

    historyList.innerHTML = "";
    history.forEach((item) => {
      const li = document.createElement("li");
      li.className = "history-item";
      const exprSpan = document.createElement("span");
      exprSpan.className = "history-expr";
      exprSpan.textContent = `${item.expression} =`;
      const resSpan = document.createElement("strong");
      resSpan.className = "history-res";
      resSpan.textContent = item.result;
      li.append(exprSpan, resSpan);
      li.addEventListener("click", () => {
        tokens.length = 0;
        currentInput = item.result;
        justEvaluated = true;
        updateDisplay();
      });
      historyList.appendChild(li);
    });
  }

  function evaluateExpression() {
    if (errorState) return;
    if (justEvaluated) return;

    const working = [...tokens];
    if (currentInput !== "") {
      working.push(currentInput);
    } else if (working.length >= 2) {
      working.pop(); // drop trailing operator if user hits '=' right after an operator
    }

    if (working.length === 0) return;

    const prettyExpr = working.map((tok) => DISPLAY_SYMBOLS[tok] || tok).join(" ");
    const outcome = evaluateTokens(working);

    if (outcome.error) {
      updateDisplay(outcome.error);
      return;
    }

    tokens.length = 0;
    currentInput = outcome.value;
    justEvaluated = true;
    expressionDisplay.textContent = `${prettyExpr} =`;
    resultDisplay.classList.remove("is-error");
    resultDisplay.textContent = outcome.value;

    history.unshift({ expression: prettyExpr, result: outcome.value });
    if (history.length > 8) history.pop();
    renderHistory();
  }

  // Attach addEventListener to all calculator buttons (no inline onclick)
  document.querySelectorAll("[data-digit]").forEach((btn) => {
    btn.addEventListener("click", () => appendDigit(btn.dataset.digit));
  });

  document.querySelectorAll("[data-operator]").forEach((btn) => {
    btn.addEventListener("click", () => chooseOperator(btn.dataset.operator));
  });

  document.querySelectorAll("[data-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const action = btn.dataset.action;
      if (action === "clear") clearAll();
      else if (action === "backspace") handleBackspace();
      else if (action === "decimal") appendDecimal();
      else if (action === "percent") applyPercent();
      else if (action === "negate") toggleNegate();
      else if (["square", "sqrt", "reciprocal", "pi"].includes(action)) applyUnary(action);
      else if (action === "equals") evaluateExpression();
    });
  });

  if (themeToggle) {
    const saved = localStorage.getItem("calc-theme") || "dark";
    document.documentElement.setAttribute("data-theme", saved);
    themeToggle.textContent = saved === "light" ? "☾ Dark" : "☀ Light";
    themeToggle.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("calc-theme", next);
      themeToggle.textContent = next === "light" ? "☾ Dark" : "☀ Light";
    });
  }

  if (copyResultBtn) {
    copyResultBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(resultDisplay.textContent);
        copyResultBtn.textContent = "Copied!";
      } catch {
        copyResultBtn.textContent = "Done";
      }
      setTimeout(() => {
        copyResultBtn.textContent = "Copy";
      }, 1200);
    });
  }

  if (clearHistoryBtn) {
    clearHistoryBtn.addEventListener("click", () => {
      history.length = 0;
      renderHistory();
    });
  }

  function flashButton(selector) {
    const el = document.querySelector(selector);
    if (!el) return;
    el.classList.add("is-pressed");
    setTimeout(() => el.classList.remove("is-pressed"), 140);
  }

  // Keyboard navigation
  document.addEventListener("keydown", (event) => {
    const { key } = event;
    if (/^[0-9]$/.test(key)) {
      flashButton(`[data-digit="${key}"]`);
      appendDigit(key);
    } else if (key === ".") {
      flashButton('[data-action="decimal"]');
      appendDecimal();
    } else if (["+", "-", "*", "/"].includes(key)) {
      event.preventDefault();
      flashButton(`[data-operator="${key}"]`);
      chooseOperator(key);
    } else if (key === "Enter" || key === "=") {
      event.preventDefault();
      flashButton('[data-action="equals"]');
      evaluateExpression();
    } else if (key === "Backspace") {
      flashButton('[data-action="backspace"]');
      handleBackspace();
    } else if (key === "Escape") {
      flashButton('[data-action="clear"]');
      clearAll();
    } else if (key === "%") {
      flashButton('[data-action="percent"]');
      applyPercent();
    }
  });
})();
