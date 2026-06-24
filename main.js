(function () {
  "use strict";

  const STORAGE_KEYS = {
    rows: "manuscriptCounter_rowsPerPage",
    chars: "manuscriptCounter_charsPerLine",
    preset: "manuscriptCounter_preset"
  };

  const PRESETS = {
    manuscript400: { label: "400字詰め原稿用紙", rowsPerPage: 20, charsPerLine: 20 },
    chars30rows40: { label: "30字 × 40行", rowsPerPage: 40, charsPerLine: 30 },
    chars40rows30: { label: "40字 × 30行", rowsPerPage: 30, charsPerLine: 40 },
    chars40rows40: { label: "40字 × 40行", rowsPerPage: 40, charsPerLine: 40 },
    custom: { label: "カスタム", rowsPerPage: null, charsPerLine: null }
  };

  const elements = {
    textInput: document.getElementById("textInput"),
    presetSelect: document.getElementById("presetSelect"),
    rowsPerPage: document.getElementById("rowsPerPage"),
    charsPerLine: document.getElementById("charsPerLine"),
    settingsError: document.getElementById("settingsError"),
    normalChars: document.getElementById("normalChars"),
    spaceExcludedChars: document.getElementById("spaceExcludedChars"),
    usedLines: document.getElementById("usedLines"),
    convertedPages: document.getElementById("convertedPages"),
    requiredPages: document.getElementById("requiredPages"),
    formatSummary: document.getElementById("formatSummary"),
    clearButton: document.getElementById("clearButton"),
    copyButton: document.getElementById("copyButton"),
    copyMessage: document.getElementById("copyMessage")
  };

  let lastValidResult = {
    normalChars: 0,
    withoutSpaces: 0,
    usedLines: 0,
    convertedPages: 0,
    requiredPages: 0,
    rowsPerPage: 20,
    charsPerLine: 20
  };

  let copyMessageTimer = null;

  function countCharacters(text) {
    return Array.from(text).length;
  }

  function normalizeForCount(text) {
    return text.replace(/[\r\n\t ]/g, "");
  }

  function countNormalChars(text) {
    return countCharacters(normalizeForCount(text));
  }

  function countWithoutSpaces(text) {
    return countCharacters(normalizeForCount(text).replace(/　/g, ""));
  }

  function normalizeForLayout(text) {
    return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/[ \t]/g, "");
  }

  function trimTrailingNewlines(text) {
    return text.replace(/\n+$/g, "");
  }

  function calculateUsedLines(text, rowsPerPage, charsPerLine) {
    const normalizedText = trimTrailingNewlines(normalizeForLayout(text));

    if (normalizedText.length === 0) {
      return 0;
    }

    return normalizedText.split("\n").reduce((total, line, index) => {
      const lineLength = countCharacters(line);

      if (lineLength === 0) {
        return total + 1;
      }

      const indent = index === 0 ? 0 : 1;
      const firstLineCapacity = Math.max(charsPerLine - indent, 0);

      if (lineLength <= firstLineCapacity) {
        return total + 1;
      }

      const remainingChars = lineLength - firstLineCapacity;
      return total + 1 + Math.ceil(remainingChars / charsPerLine);
    }, 0);
  }

  function calculatePages(usedLines, rowsPerPage) {
    if (usedLines === 0) {
      return {
        convertedPages: 0,
        requiredPages: 0
      };
    }

    const convertedPages = usedLines / rowsPerPage;
    return {
      convertedPages,
      requiredPages: Math.ceil(convertedPages)
    };
  }

  function formatInteger(value) {
    return new Intl.NumberFormat("ja-JP").format(value);
  }

  function formatDecimal(value) {
    return new Intl.NumberFormat("ja-JP", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value);
  }

  function formatResultText(result) {
    return [
      `通常文字数：${formatInteger(result.normalChars)}字`,
      `空白除外文字数：${formatInteger(result.withoutSpaces)}字`,
      `使用行数：${formatInteger(result.usedLines)}行`,
      `換算枚数：${formatDecimal(result.convertedPages)}枚`,
      `必要枚数：${formatInteger(result.requiredPages)}枚`,
      `様式：${formatInteger(result.rowsPerPage)}行 × ${formatInteger(result.charsPerLine)}字`
    ].join("\n");
  }

  function renderResults(result) {
    elements.normalChars.textContent = `${formatInteger(result.normalChars)}字`;
    elements.spaceExcludedChars.textContent = `${formatInteger(result.withoutSpaces)}字`;
    elements.usedLines.textContent = `${formatInteger(result.usedLines)}行`;
    elements.convertedPages.textContent = `${formatDecimal(result.convertedPages)}枚`;
    elements.requiredPages.textContent = `${formatInteger(result.requiredPages)}枚`;
    elements.formatSummary.textContent = `様式：${formatInteger(result.rowsPerPage)}行 × ${formatInteger(result.charsPerLine)}字`;
  }

  function validateSettings() {
    const rowsText = elements.rowsPerPage.value.trim();
    const charsText = elements.charsPerLine.value.trim();
    const validIntegerPattern = /^\d+$/;

    if (!validIntegerPattern.test(rowsText) || !validIntegerPattern.test(charsText)) {
      return {
        valid: false,
        message: "行数と文字数は1〜200の整数で入力してください。"
      };
    }

    const rowsPerPage = Number(rowsText);
    const charsPerLine = Number(charsText);
    const isInRange = rowsPerPage >= 1 && rowsPerPage <= 200 && charsPerLine >= 1 && charsPerLine <= 200;

    if (!isInRange) {
      return {
        valid: false,
        message: "行数と文字数は1〜200の整数で入力してください。"
      };
    }

    return {
      valid: true,
      rowsPerPage,
      charsPerLine,
      message: ""
    };
  }

  function saveSettings(rowsPerPage, charsPerLine, preset) {
    localStorage.setItem(STORAGE_KEYS.rows, String(rowsPerPage));
    localStorage.setItem(STORAGE_KEYS.chars, String(charsPerLine));
    localStorage.setItem(STORAGE_KEYS.preset, preset);
  }

  function updateResults() {
    const settings = validateSettings();

    if (!settings.valid) {
      elements.settingsError.textContent = settings.message;
      return;
    }

    elements.settingsError.textContent = "";

    const text = elements.textInput.value;
    const normalChars = countNormalChars(text);
    const withoutSpaces = countWithoutSpaces(text);
    const usedLines = calculateUsedLines(text, settings.rowsPerPage, settings.charsPerLine);
    const pages = calculatePages(usedLines, settings.rowsPerPage);

    lastValidResult = {
      normalChars,
      withoutSpaces,
      usedLines,
      convertedPages: pages.convertedPages,
      requiredPages: pages.requiredPages,
      rowsPerPage: settings.rowsPerPage,
      charsPerLine: settings.charsPerLine
    };

    renderResults(lastValidResult);
    saveSettings(settings.rowsPerPage, settings.charsPerLine, elements.presetSelect.value);
  }

  function applyPreset(presetKey) {
    const preset = PRESETS[presetKey];

    if (!preset || presetKey === "custom") {
      elements.presetSelect.value = "custom";
      updateResults();
      return;
    }

    elements.rowsPerPage.value = String(preset.rowsPerPage);
    elements.charsPerLine.value = String(preset.charsPerLine);
    elements.presetSelect.value = presetKey;
    updateResults();
  }

  function setCustomPreset() {
    elements.presetSelect.value = "custom";
    updateResults();
  }

  async function copyResults() {
    const settings = validateSettings();

    if (!settings.valid) {
      elements.settingsError.textContent = settings.message;
      return;
    }

    const textToCopy = formatResultText(lastValidResult);

    try {
      await navigator.clipboard.writeText(textToCopy);
      showCopyMessage("コピーしました");
    } catch (error) {
      fallbackCopy(textToCopy);
    }
  }

  function fallbackCopy(textToCopy) {
    const helper = document.createElement("textarea");
    helper.value = textToCopy;
    helper.setAttribute("readonly", "");
    helper.style.position = "fixed";
    helper.style.top = "-999px";
    document.body.appendChild(helper);
    helper.select();

    try {
      document.execCommand("copy");
      showCopyMessage("コピーしました");
    } catch (error) {
      showCopyMessage("コピーできませんでした");
    } finally {
      document.body.removeChild(helper);
    }
  }

  function showCopyMessage(message) {
    elements.copyMessage.textContent = message;
    window.clearTimeout(copyMessageTimer);
    copyMessageTimer = window.setTimeout(() => {
      elements.copyMessage.textContent = "";
    }, 1800);
  }

  function clearInput() {
    elements.textInput.value = "";
    updateResults();
    elements.textInput.focus();
  }

  function restoreSettings() {
    const storedRows = localStorage.getItem(STORAGE_KEYS.rows);
    const storedChars = localStorage.getItem(STORAGE_KEYS.chars);
    const storedPreset = localStorage.getItem(STORAGE_KEYS.preset);
    const fallbackPreset = PRESETS[storedPreset] ? storedPreset : "manuscript400";

    elements.rowsPerPage.value = storedRows || "20";
    elements.charsPerLine.value = storedChars || "20";
    elements.presetSelect.value = fallbackPreset;

    if (fallbackPreset !== "custom" && PRESETS[fallbackPreset]) {
      elements.rowsPerPage.value = String(PRESETS[fallbackPreset].rowsPerPage);
      elements.charsPerLine.value = String(PRESETS[fallbackPreset].charsPerLine);
    }
  }

  function bindEvents() {
    elements.textInput.addEventListener("input", updateResults);
    elements.presetSelect.addEventListener("change", (event) => applyPreset(event.target.value));
    elements.rowsPerPage.addEventListener("input", setCustomPreset);
    elements.charsPerLine.addEventListener("input", setCustomPreset);
    elements.clearButton.addEventListener("click", clearInput);
    elements.copyButton.addEventListener("click", copyResults);
  }

  restoreSettings();
  bindEvents();
  updateResults();

  window.manuscriptCounter = {
    countCharacters,
    normalizeForCount,
    countNormalChars,
    countWithoutSpaces,
    calculateUsedLines,
    calculatePages,
    updateResults,
    validateSettings,
    copyResults,
    clearInput
  };
})();
