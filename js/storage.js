/**
 * storage.js — StorageService (Facade)
 *
 * Єдина точка доступу до збереження даних у застосунку.
 * Ніхто, крім цього файлу, не повинен знати про localStorage.
 * Якщо в майбутньому знадобиться перейти на IndexedDB чи REST API —
 * достатньо переписати внутрішню реалізацію нижче, публічний контракт
 * (методи класу) залишиться незмінним.
 */

const KEYS = {
  SETTINGS: '3dcalc:settings',
  MATERIALS: '3dcalc:materials',
  HISTORY: '3dcalc:history',
};

const DEFAULT_SETTINGS = {
  electricityRate: 4.5, // грн/кВт·год
  printerPower: 200, // Вт
  depreciationMode: 'fixed', // 'fixed' | 'percent'
  depreciationValue: 10, // грн/год або % від собівартості
};

function readJSON(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch (err) {
    console.error(`StorageService: failed to read "${key}"`, err);
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.error(`StorageService: failed to write "${key}"`, err);
    return false;
  }
}

function generateId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `id_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export class StorageService {
  /** Повертає глобальні налаштування, доповнені дефолтами, якщо збереження порожнє. */
  getSettings() {
    const stored = readJSON(KEYS.SETTINGS, null);
    return { ...DEFAULT_SETTINGS, ...(stored ?? {}) };
  }

  /** Зберігає глобальні налаштування (повністю або частково — мержиться з поточними). */
  saveSettings(settings) {
    const merged = { ...this.getSettings(), ...settings };
    writeJSON(KEYS.SETTINGS, merged);
    return merged;
  }

  /** Повертає список збережених пресетів пластику. */
  getMaterials() {
    return readJSON(KEYS.MATERIALS, []);
  }

  /** Повертає один пресет за id, або null. */
  getMaterialById(id) {
    return this.getMaterials().find((m) => m.id === id) ?? null;
  }

  /** Додає новий пресет пластику. Повертає створений об'єкт (з id). */
  saveMaterial(material) {
    const materials = this.getMaterials();
    const record = {
      id: generateId(),
      name: material.name,
      spoolPrice: Number(material.spoolPrice),
      spoolWeight: Number(material.spoolWeight),
      createdAt: Date.now(),
    };
    materials.push(record);
    writeJSON(KEYS.MATERIALS, materials);
    return record;
  }

  /** Видаляє пресет за id. Повертає true, якщо видалення відбулось. */
  deleteMaterial(id) {
    const materials = this.getMaterials();
    const next = materials.filter((m) => m.id !== id);
    const changed = next.length !== materials.length;
    if (changed) writeJSON(KEYS.MATERIALS, next);
    return changed;
  }

  /** Повертає історію друків, найновіші записи першими. */
  getHistory() {
    return readJSON(KEYS.HISTORY, []);
  }

  /**
   * Додає запис в історію друків.
   * @param {Object} entry
   * @param {string} entry.date - Дата друку (YYYY-MM-DD)
   * @param {string} entry.name - Назва друку
   * @param {string} entry.materialName - Назва використаного пластику
   * @param {number} entry.partWeight - Вага деталі, г
   * @param {number} entry.printTime - Час друку, год
   * @param {number} entry.costPrice - Собівартість, грн
   * @param {number} entry.finalPrice - Фінальна ціна, грн
   * @returns {Object} створений запис (з id)
   */
  saveHistoryEntry(entry) {
    const history = this.getHistory();
    const record = {
      id: generateId(),
      date: entry.date,
      name: entry.name,
      materialName: entry.materialName,
      partWeight: Number(entry.partWeight),
      printTime: Number(entry.printTime),
      costPrice: Number(entry.costPrice),
      finalPrice: Number(entry.finalPrice),
      createdAt: Date.now(),
    };
    history.unshift(record);
    writeJSON(KEYS.HISTORY, history);
    return record;
  }

  /** Видаляє запис історії за id. Повертає true, якщо видалення відбулось. */
  deleteHistoryEntry(id) {
    const history = this.getHistory();
    const next = history.filter((h) => h.id !== id);
    const changed = next.length !== history.length;
    if (changed) writeJSON(KEYS.HISTORY, next);
    return changed;
  }

  /** Повністю очищає всі дані застосунку (налаштування + матеріали + історія). */
  clearAll() {
    try {
      window.localStorage.removeItem(KEYS.SETTINGS);
      window.localStorage.removeItem(KEYS.MATERIALS);
      window.localStorage.removeItem(KEYS.HISTORY);
      return true;
    } catch (err) {
      console.error('StorageService: failed to clear storage', err);
      return false;
    }
  }
}
