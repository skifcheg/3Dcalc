/**
 * calculator.js — чисті функції розрахунку вартості 3D-друку.
 *
 * Жодних звернень до DOM чи localStorage. Тільки числа/об'єкти на вхід,
 * числа на вихід. Це дозволяє легко тестувати математику окремо від UI.
 */

/** Вартість пластику = (Ціна котушки / Вага котушки) * Вага деталі */
export function calcMaterialCost({ spoolPrice, spoolWeight, partWeight }) {
  if (!spoolWeight || spoolWeight <= 0) return 0;
  const pricePerGram = spoolPrice / spoolWeight;
  return pricePerGram * partWeight;
}

/** Вартість електроенергії = (Споживання принтера / 1000) * Час друку * Тариф */
export function calcElectricityCost({ printerPower, printTime, electricityRate }) {
  const kw = printerPower / 1000;
  return kw * printTime * electricityRate;
}

/** Амортизація за фіксованою сумою на годину друку. */
export function calcDepreciationFixed({ depreciationValue, printTime }) {
  return depreciationValue * printTime;
}

/**
 * Амортизація у відсотках від бази собівартості (пластик + світло).
 * Використовується, коли depreciationMode === 'percent'.
 */
export function calcDepreciationPercent({ depreciationValue, baseCost }) {
  return (baseCost * depreciationValue) / 100;
}

/** Націнка у грн (фіксована сума). */
export function calcMarkupFixed(markupValue) {
  return Number(markupValue) || 0;
}

/** Націнка у % від собівартості. */
export function calcMarkupPercent(markupValue, costPrice) {
  return (costPrice * (Number(markupValue) || 0)) / 100;
}

/**
 * Повний розрахунок вартості друку.
 *
 * @param {Object} input
 * @param {number} input.spoolPrice - Ціна котушки, грн
 * @param {number} input.spoolWeight - Вага котушки, г
 * @param {number} input.partWeight - Вага деталі, г
 * @param {number} input.printTime - Час друку, год
 * @param {number} input.electricityRate - Тариф на електроенергію, грн/кВт·год
 * @param {number} input.printerPower - Споживання принтера, Вт
 * @param {'fixed'|'percent'} input.depreciationMode - Режим амортизації
 * @param {number} input.depreciationValue - Значення амортизації (грн/год або %)
 * @param {'fixed'|'percent'} input.markupMode - Режим націнки
 * @param {number} input.markupValue - Значення націнки (грн або %)
 * @returns {{materialCost:number, electricityCost:number, depreciationCost:number, costPrice:number, markupCost:number, finalPrice:number}}
 */
export function calculatePrintCost(input) {
  const {
    spoolPrice = 0,
    spoolWeight = 0,
    partWeight = 0,
    printTime = 0,
    electricityRate = 0,
    printerPower = 0,
    depreciationMode = 'fixed',
    depreciationValue = 0,
    markupMode = 'percent',
    markupValue = 0,
  } = input;

  const materialCost = calcMaterialCost({ spoolPrice, spoolWeight, partWeight });
  const electricityCost = calcElectricityCost({ printerPower, printTime, electricityRate });

  const baseCost = materialCost + electricityCost;
  const depreciationCost =
    depreciationMode === 'percent'
      ? calcDepreciationPercent({ depreciationValue, baseCost })
      : calcDepreciationFixed({ depreciationValue, printTime });

  const costPrice = materialCost + electricityCost + depreciationCost;

  const markupCost =
    markupMode === 'percent' ? calcMarkupPercent(markupValue, costPrice) : calcMarkupFixed(markupValue);

  const finalPrice = costPrice + markupCost;

  return {
    materialCost: round2(materialCost),
    electricityCost: round2(electricityCost),
    depreciationCost: round2(depreciationCost),
    costPrice: round2(costPrice),
    markupCost: round2(markupCost),
    finalPrice: round2(finalPrice),
  };
}

function round2(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}
