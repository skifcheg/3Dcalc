/**
 * ui.js — робота з DOM: рендер, події, форматування.
 *
 * Формул тут немає — вся математика йде через calculator.js.
 * Дані читаються/пишуться виключно через переданий екземпляр StorageService.
 */

import { calculatePrintCost } from './calculator.js';

const currencyFormatter = new Intl.NumberFormat('uk-UA', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

function formatMoney(value) {
  return `${currencyFormatter.format(Number(value) || 0)} грн`;
}

function debounce(fn, delay = 250) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

/**
 * Інціалізує весь застосунок UI: налаштування, матеріали, калькулятор.
 * @param {import('./storage.js').StorageService} storage
 */
export function initUI(storage) {
  const els = queryElements();
  const state = {
    depreciationMode: 'fixed',
    markupMode: 'percent',
    selectedMaterialId: 'custom',
    lastResult: null,
    lastMaterialLabel: 'Кастомний',
  };

  initSettings(storage, els, state, recompute);
  initMaterials(storage, els, state, recompute);
  initMarkupToggle(els, state, recompute);
  bindCalculatorInputs(els, recompute);
  initHistory(storage, els, state);

  recompute();

  function recompute() {
    renderResult(storage, els, state);
  }
}

function queryElements() {
  return {
    // settings
    settingsForm: document.getElementById('settings-form'),
    electricityRate: document.getElementById('electricity-rate'),
    printerPower: document.getElementById('printer-power'),
    depreciationValue: document.getElementById('depreciation-value'),
    depreciationToggles: Array.from(document.querySelectorAll('.depreciation-toggle')),
    settingsSavedBadge: document.getElementById('settings-saved-badge'),

    // materials
    materialForm: document.getElementById('material-form'),
    materialName: document.getElementById('material-name'),
    materialPrice: document.getElementById('material-price'),
    materialWeight: document.getElementById('material-weight'),
    materialsList: document.getElementById('materials-list'),
    materialsEmpty: document.getElementById('materials-empty'),

    // calculator
    materialSelect: document.getElementById('material-select'),
    customFields: document.getElementById('custom-material-fields'),
    customSpoolPrice: document.getElementById('custom-spool-price'),
    customSpoolWeight: document.getElementById('custom-spool-weight'),
    partWeight: document.getElementById('part-weight'),
    printTime: document.getElementById('print-time'),
    markupValue: document.getElementById('markup-value'),
    markupToggles: Array.from(document.querySelectorAll('.markup-toggle')),

    // result
    resultMaterialCost: document.getElementById('result-material-cost'),
    resultElectricityCost: document.getElementById('result-electricity-cost'),
    resultDepreciationCost: document.getElementById('result-depreciation-cost'),
    resultCostPrice: document.getElementById('result-cost-price'),
    resultMarkupCost: document.getElementById('result-markup-cost'),
    resultFinalPrice: document.getElementById('result-final-price'),

    // history
    historyForm: document.getElementById('history-form'),
    historyDate: document.getElementById('history-date'),
    historyName: document.getElementById('history-name'),
    historyList: document.getElementById('history-list'),
    historyEmpty: document.getElementById('history-empty'),
  };
}

/* ------------------------------------------------------------------ */
/* Глобальні налаштування                                             */
/* ------------------------------------------------------------------ */

function initSettings(storage, els, state, recompute) {
  const settings = storage.getSettings();
  els.electricityRate.value = settings.electricityRate;
  els.printerPower.value = settings.printerPower;
  els.depreciationValue.value = settings.depreciationValue;
  state.depreciationMode = settings.depreciationMode;
  setActiveToggle(els.depreciationToggles, 'depreciationMode', state.depreciationMode);

  const persist = debounce(() => {
    storage.saveSettings({
      electricityRate: parseNumber(els.electricityRate.value),
      printerPower: parseNumber(els.printerPower.value),
      depreciationMode: state.depreciationMode,
      depreciationValue: parseNumber(els.depreciationValue.value),
    });
    flashSavedBadge(els.settingsSavedBadge);
  }, 400);

  ['input', 'change'].forEach((evt) => {
    els.electricityRate.addEventListener(evt, () => {
      persist();
      recompute();
    });
    els.printerPower.addEventListener(evt, () => {
      persist();
      recompute();
    });
    els.depreciationValue.addEventListener(evt, () => {
      persist();
      recompute();
    });
  });

  els.depreciationToggles.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.depreciationMode = btn.dataset.depreciationMode;
      setActiveToggle(els.depreciationToggles, 'depreciationMode', state.depreciationMode);
      persist();
      recompute();
    });
  });

  els.settingsForm.addEventListener('submit', (e) => e.preventDefault());
}

function flashSavedBadge(badge) {
  if (!badge) return;
  badge.classList.remove('opacity-0');
  clearTimeout(badge._hideTimer);
  badge._hideTimer = setTimeout(() => badge.classList.add('opacity-0'), 1200);
}

/* ------------------------------------------------------------------ */
/* Матеріали                                                           */
/* ------------------------------------------------------------------ */

function initMaterials(storage, els, state, recompute) {
  renderMaterials(storage, els, state, recompute);

  els.materialForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = els.materialName.value.trim();
    const spoolPrice = parseNumber(els.materialPrice.value);
    const spoolWeight = parseNumber(els.materialWeight.value);
    if (!name || spoolPrice <= 0 || spoolWeight <= 0) return;

    storage.saveMaterial({ name, spoolPrice, spoolWeight });
    els.materialForm.reset();
    renderMaterials(storage, els, state, recompute);
  });
}

function renderMaterials(storage, els, state, recompute) {
  const materials = storage.getMaterials();

  els.materialsList.innerHTML = '';
  els.materialsEmpty.classList.toggle('hidden', materials.length > 0);

  materials.forEach((material) => {
    els.materialsList.appendChild(buildMaterialCard(material, storage, els, state, recompute));
  });

  syncMaterialSelectOptions(materials, els, state);
}

function buildMaterialCard(material, storage, els, state, recompute) {
  const card = document.createElement('article');
  card.className =
    'flex flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-slate-800/40 p-4';
  card.dataset.materialId = material.id;

  const pricePerGram = material.spoolWeight > 0 ? material.spoolPrice / material.spoolWeight : 0;

  card.innerHTML = `
    <div>
      <h3 class="font-medium text-slate-100">${escapeHtml(material.name)}</h3>
      <p class="mt-1 text-xs text-slate-400">
        ${formatMoney(material.spoolPrice)} · ${material.spoolWeight} г котушка
      </p>
      <p class="text-xs text-slate-500">${currencyFormatter.format(pricePerGram)} грн/г</p>
    </div>
    <div class="flex gap-2">
      <button type="button" data-action="select"
        class="flex-1 rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/25">
        Вибрати для розрахунку
      </button>
      <button type="button" data-action="delete"
        class="rounded-lg bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-400 transition-colors hover:bg-red-500/20">
        Видалити
      </button>
    </div>
  `;

  card.querySelector('[data-action="select"]').addEventListener('click', () => {
    state.selectedMaterialId = material.id;
    els.materialSelect.value = material.id;
    updateCustomFieldsVisibility(els, state);
    recompute();
  });

  card.querySelector('[data-action="delete"]').addEventListener('click', () => {
    storage.deleteMaterial(material.id);
    if (state.selectedMaterialId === material.id) {
      state.selectedMaterialId = 'custom';
    }
    renderMaterials(storage, els, state, recompute);
    recompute();
  });

  return card;
}

function syncMaterialSelectOptions(materials, els, state) {
  const previousValue = els.materialSelect.value || state.selectedMaterialId;

  els.materialSelect.innerHTML = '<option value="custom">Кастомний (ввести вручну)</option>';
  materials.forEach((material) => {
    const option = document.createElement('option');
    option.value = material.id;
    option.textContent = material.name;
    els.materialSelect.appendChild(option);
  });

  const stillExists = materials.some((m) => m.id === previousValue);
  state.selectedMaterialId = stillExists ? previousValue : 'custom';
  els.materialSelect.value = state.selectedMaterialId;
  updateCustomFieldsVisibility(els, state);
}

/* ------------------------------------------------------------------ */
/* Калькулятор                                                        */
/* ------------------------------------------------------------------ */

function bindCalculatorInputs(els, recompute) {
  els.materialSelect.addEventListener('change', recompute);

  [els.customSpoolPrice, els.customSpoolWeight, els.partWeight, els.printTime, els.markupValue].forEach(
    (input) => {
      input.addEventListener('input', recompute);
    }
  );
}

function initMarkupToggle(els, state, recompute) {
  setActiveToggle(els.markupToggles, 'markupMode', state.markupMode);
  els.markupToggles.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.markupMode = btn.dataset.markupMode;
      setActiveToggle(els.markupToggles, 'markupMode', state.markupMode);
      recompute();
    });
  });
}

function updateCustomFieldsVisibility(els, state) {
  const isCustom = (els.materialSelect.value || 'custom') === 'custom';
  els.customFields.classList.toggle('hidden', !isCustom);
}

function renderResult(storage, els, state) {
  state.selectedMaterialId = els.materialSelect.value || 'custom';
  updateCustomFieldsVisibility(els, state);

  const settings = storage.getSettings();
  const isCustom = state.selectedMaterialId === 'custom';
  const material = isCustom ? null : storage.getMaterialById(state.selectedMaterialId);

  const spoolPrice = isCustom ? parseNumber(els.customSpoolPrice.value) : material?.spoolPrice ?? 0;
  const spoolWeight = isCustom ? parseNumber(els.customSpoolWeight.value) : material?.spoolWeight ?? 0;

  const result = calculatePrintCost({
    spoolPrice,
    spoolWeight,
    partWeight: parseNumber(els.partWeight.value),
    printTime: parseNumber(els.printTime.value),
    electricityRate: settings.electricityRate,
    printerPower: settings.printerPower,
    depreciationMode: settings.depreciationMode,
    depreciationValue: settings.depreciationValue,
    markupMode: state.markupMode,
    markupValue: parseNumber(els.markupValue.value),
  });

  els.resultMaterialCost.textContent = formatMoney(result.materialCost);
  els.resultElectricityCost.textContent = formatMoney(result.electricityCost);
  els.resultDepreciationCost.textContent = formatMoney(result.depreciationCost);
  els.resultCostPrice.textContent = formatMoney(result.costPrice);
  els.resultMarkupCost.textContent = formatMoney(result.markupCost);
  els.resultFinalPrice.textContent = formatMoney(result.finalPrice);

  state.lastResult = result;
  state.lastMaterialLabel = isCustom ? 'Кастомний' : material?.name ?? 'Кастомний';
}

/* ------------------------------------------------------------------ */
/* Історія друків                                                      */
/* ------------------------------------------------------------------ */

function initHistory(storage, els, state) {
  if (!els.historyDate.value) {
    els.historyDate.value = todayIsoDate();
  }

  renderHistory(storage, els);

  els.historyForm.addEventListener('submit', (e) => {
    e.preventDefault();

    const date = els.historyDate.value;
    const name = els.historyName.value.trim();
    if (!date || !name || !state.lastResult) return;

    storage.saveHistoryEntry({
      date,
      name,
      materialName: state.lastMaterialLabel,
      partWeight: parseNumber(els.partWeight.value),
      printTime: parseNumber(els.printTime.value),
      costPrice: state.lastResult.costPrice,
      finalPrice: state.lastResult.finalPrice,
    });

    els.historyName.value = '';
    els.historyDate.value = todayIsoDate();
    renderHistory(storage, els);
  });
}

function renderHistory(storage, els) {
  const history = storage.getHistory();

  els.historyList.innerHTML = '';
  els.historyEmpty.classList.toggle('hidden', history.length > 0);

  history.forEach((entry) => {
    els.historyList.appendChild(buildHistoryCard(entry, storage, els));
  });
}

function buildHistoryCard(entry, storage, els) {
  const card = document.createElement('article');
  card.className =
    'flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-800/40 p-4 sm:flex-row sm:items-center sm:justify-between';
  card.dataset.historyId = entry.id;

  card.innerHTML = `
    <div>
      <div class="flex items-center gap-2">
        <h3 class="font-medium text-slate-100">${escapeHtml(entry.name)}</h3>
        <span class="text-xs text-slate-500">${formatDisplayDate(entry.date)}</span>
      </div>
      <p class="mt-1 text-xs text-slate-400">
        ${escapeHtml(entry.materialName)} · ${entry.partWeight} г · ${entry.printTime} год
      </p>
      <p class="mt-1 text-xs text-slate-500">
        Собівартість: ${formatMoney(entry.costPrice)} · Ціна: <span class="font-semibold text-emerald-400">${formatMoney(entry.finalPrice)}</span>
      </p>
    </div>
    <button type="button" data-action="delete"
      class="self-start rounded-lg bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-400 transition-colors hover:bg-red-500/20 sm:self-center">
      Видалити
    </button>
  `;

  card.querySelector('[data-action="delete"]').addEventListener('click', () => {
    storage.deleteHistoryEntry(entry.id);
    renderHistory(storage, els);
  });

  return card;
}

function todayIsoDate() {
  const now = new Date();
  const offsetMs = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offsetMs).toISOString().slice(0, 10);
}

function formatDisplayDate(isoDate) {
  const [year, month, day] = (isoDate || '').split('-');
  if (!year || !month || !day) return isoDate || '';
  return `${day}.${month}.${year}`;
}

/* ------------------------------------------------------------------ */
/* Хелпери                                                             */
/* ------------------------------------------------------------------ */

function setActiveToggle(buttons, datasetKey, activeValue) {
  buttons.forEach((btn) => {
    const isActive = btn.dataset[datasetKey] === activeValue;
    btn.classList.toggle('bg-emerald-500', isActive);
    btn.classList.toggle('text-emerald-950', isActive);
    btn.classList.toggle('text-slate-300', !isActive);
  });
}

function parseNumber(value) {
  const num = parseFloat(value);
  return Number.isFinite(num) ? num : 0;
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
