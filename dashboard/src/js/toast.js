// ============================================================
// RailGuard SL — Toast Notification System
// ============================================================

import { $, el } from './utils.js';
import { HAZARD_EMOJIS } from './config.js';

const MAX_TOASTS = 4;
const DEFAULT_DURATION = 5000;

let container = null;
const activeToasts = [];

function getContainer() {
  if (!container) {
    container = $('#toast-container');
  }
  return container;
}

/**
 * Show a toast notification.
 * @param {object} opts 
 * @param {string} opts.title - Toast title
 * @param {string} opts.message - Toast message
 * @param {'critical'|'success'|'info'} opts.type - Toast type
 * @param {string} [opts.emoji] - Optional emoji icon
 * @param {number} [opts.duration] - Auto-dismiss ms (0 = no auto-dismiss)
 */
export function showToast({ title, message, type = 'info', emoji = '', duration = DEFAULT_DURATION }) {
  const c = getContainer();

  // Remove oldest if at max
  while (activeToasts.length >= MAX_TOASTS) {
    dismissToast(activeToasts[0]);
  }

  const icon = emoji || (type === 'critical' ? '🚨' : type === 'success' ? '✅' : 'ℹ️');

  const toast = el('div', {
    className: `toast toast--${type}`,
    html: `
      <span class="toast__icon">${icon}</span>
      <div class="toast__content">
        <div class="toast__title">${title}</div>
        <div class="toast__message">${message}</div>
      </div>
    `,
  });

  c.appendChild(toast);
  activeToasts.push(toast);

  // Auto-dismiss
  if (duration > 0) {
    toast._timeout = setTimeout(() => dismissToast(toast), duration);
  }

  // Click to dismiss
  toast.addEventListener('click', () => dismissToast(toast));

  return toast;
}

/**
 * Dismiss a toast with animation.
 */
function dismissToast(toast) {
  if (!toast || !toast.parentNode) return;

  clearTimeout(toast._timeout);
  toast.classList.add('toast--out');

  const idx = activeToasts.indexOf(toast);
  if (idx > -1) activeToasts.splice(idx, 1);

  setTimeout(() => {
    if (toast.parentNode) toast.parentNode.removeChild(toast);
  }, 300);
}

/**
 * Show an alert toast based on a hazard alert object.
 */
export function showAlertToast(alert) {
  const emoji = HAZARD_EMOJIS[alert.hazard_type] || '⚠️';
  const sev = alert.severity || 'LOW';
  const type = (sev === 'CRITICAL' || sev === 'HIGH') ? 'critical' : 'info';

  showToast({
    title: `${sev} — ${alert.hazard_type}`,
    message: alert.location_name || 'Unknown location',
    type,
    emoji,
    duration: sev === 'CRITICAL' ? 8000 : 5000,
  });
}
