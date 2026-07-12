/**
 * app.js — точка входу застосунку.
 *
 * Єдина відповідальність: створити StorageService, передати його в UI
 * та зареєструвати service worker для офлайн-роботи.
 */

import { StorageService } from './storage.js';
import { initUI } from './ui.js';

document.addEventListener('DOMContentLoaded', () => {
  const storage = new StorageService();
  initUI(storage);
});

registerServiceWorker();

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  // file:// має інший protocol — реєстрація SW там не підтримується браузерами.
  if (window.location.protocol === 'file:') return;

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch((err) => {
      console.error('Service worker registration failed:', err);
    });
  });
}
