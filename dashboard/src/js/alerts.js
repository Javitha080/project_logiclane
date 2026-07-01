// ============================================================
// RailGuard SL — Alert System
// ============================================================

import { $, $$, el, timeAgo, formatTime, formatDate, formatConfidence, uuid } from './utils.js';
import { SEVERITY_COLORS, HAZARD_EMOJIS } from './config.js';
import { addAlertMarker, removeAlertMarker, centerOnAlert } from './map.js';
import { showAlertToast } from './toast.js';
import { updateAlert as supabaseUpdateAlert } from './supabase.js';

// ---- In-memory alert store ----
let alerts = [];
let onChangeCallbacks = [];

/**
 * Register a callback that fires whenever the alert list changes.
 */
export function onAlertsChange(cb) {
  onChangeCallbacks.push(cb);
}

function notifyChange() {
  for (const cb of onChangeCallbacks) {
    try { cb(alerts); } catch (e) { console.error('[Alerts] onChange error:', e); }
  }
}

/**
 * Get all alerts (newest first).
 */
export function getAlerts() {
  return alerts;
}

/**
 * Get active (unresolved) alerts.
 */
export function getActiveAlerts() {
  return alerts.filter(a => !a.is_resolved);
}

/**
 * Get alerts matching current filter state.
 */
export function getFilteredAlerts() {
  const sevFilter = $('#filter-severity')?.value || 'all';
  const typeFilter = $('#filter-type')?.value || 'all';
  const unresolvedOnly = $('#filter-unresolved')?.checked ?? true;

  return alerts.filter(a => {
    if (sevFilter !== 'all' && a.severity !== sevFilter) return false;
    if (typeFilter !== 'all' && a.hazard_type !== typeFilter) return false;
    if (unresolvedOnly && a.is_resolved) return false;
    return true;
  });
}

// ---- Stats ----

function updateStats() {
  const active = getActiveAlerts();
  const critical = active.filter(a => a.severity === 'CRITICAL');

  const valAlerts = $('#stat-value-alerts');
  const valCritical = $('#stat-value-critical');
  if (valAlerts) valAlerts.textContent = active.length;
  if (valCritical) valCritical.textContent = critical.length;

  // Badge on nav tab
  const badge = $('#alerts-badge');
  if (badge) {
    if (active.length > 0) {
      badge.style.display = '';
      badge.textContent = active.length;
    } else {
      badge.style.display = 'none';
    }
  }

  // Badge on feed card
  const countBadge = $('#alert-count-badge');
  if (countBadge) countBadge.textContent = active.length;
}

// ---- Feed Rendering (Dashboard sidebar) ----

/**
 * Render a single alert as a compact feed item.
 */
function renderFeedItem(alert) {
  const emoji = HAZARD_EMOJIS[alert.hazard_type] || '⚠️';
  const color = SEVERITY_COLORS[alert.severity] || '#f59e0b';

  const item = el('div', {
    className: `alert-feed-item ${alert.is_resolved ? 'alert-feed-item--resolved' : ''}`,
    html: `
      <div class="alert-feed-item__left">
        <span class="alert-feed-item__emoji">${emoji}</span>
        <div class="alert-feed-item__dot" style="background: ${color};"></div>
      </div>
      <div class="alert-feed-item__content">
        <div class="alert-feed-item__top">
          <span class="alert-feed-item__type">${alert.hazard_type}</span>
          <span class="alert-feed-item__time">${timeAgo(alert.created_at)}</span>
        </div>
        <div class="alert-feed-item__location">${alert.location_name || 'Unknown location'}</div>
        <div class="alert-feed-item__meta">
          <span class="alert-feed-item__severity" style="color: ${color};">${alert.severity}</span>
          <span class="alert-feed-item__conf">Conf: ${formatConfidence(alert.confidence_score)}</span>
        </div>
      </div>
    `,
  });

  // Click to center map on this alert
  item.addEventListener('click', () => {
    centerOnAlert(alert);
  });

  return item;
}

/**
 * Re-render the dashboard alert feed.
 */
export function renderFeed() {
  const feed = $('#alerts-feed');
  const empty = $('#alerts-empty');
  if (!feed) return;

  const active = getActiveAlerts();

  if (active.length === 0) {
    feed.innerHTML = '';
    if (empty) {
      empty.style.display = '';
      feed.appendChild(empty);
    }
    return;
  }

  if (empty) empty.style.display = 'none';

  // Only keep up to 20 in the feed
  const toShow = active.slice(0, 20);
  feed.innerHTML = '';
  for (const alert of toShow) {
    feed.appendChild(renderFeedItem(alert));
  }
}

// ---- Alerts View (Full detail cards) ----

/**
 * Render a full detail card for the Alerts view.
 */
function renderDetailCard(alert) {
  const emoji = HAZARD_EMOJIS[alert.hazard_type] || '⚠️';
  const color = SEVERITY_COLORS[alert.severity] || '#f59e0b';
  const sensors = (alert.sensor_sources || []).join(', ');
  const resolved = alert.is_resolved;

  const card = el('div', {
    className: `card alert-detail-card ${resolved ? 'alert-detail-card--resolved' : ''}`,
    html: `
      <div class="alert-detail-card__header" style="border-left: 3px solid ${color};">
        <div class="alert-detail-card__title-row">
          <span class="alert-detail-card__emoji">${emoji}</span>
          <div>
            <div class="alert-detail-card__type">${alert.hazard_type}</div>
            <div class="alert-detail-card__location">${alert.location_name || 'Unknown'}</div>
          </div>
          <span class="alert-detail-card__severity" style="background: ${color}20; color: ${color};">
            ${alert.severity}
          </span>
        </div>
      </div>
      <div class="alert-detail-card__body">
        <p class="alert-detail-card__desc">${alert.description || ''}</p>
        <div class="alert-detail-card__meta-grid">
          <div class="alert-detail-card__meta-item">
            <span class="alert-detail-card__meta-label">Confidence</span>
            <span class="alert-detail-card__meta-value">${formatConfidence(alert.confidence_score)}</span>
          </div>
          <div class="alert-detail-card__meta-item">
            <span class="alert-detail-card__meta-label">Sensors</span>
            <span class="alert-detail-card__meta-value">${sensors || '—'}</span>
          </div>
          <div class="alert-detail-card__meta-item">
            <span class="alert-detail-card__meta-label">Time</span>
            <span class="alert-detail-card__meta-value">${formatTime(alert.created_at)}</span>
          </div>
          <div class="alert-detail-card__meta-item">
            <span class="alert-detail-card__meta-label">Date</span>
            <span class="alert-detail-card__meta-value">${formatDate(alert.created_at)}</span>
          </div>
          <div class="alert-detail-card__meta-item">
            <span class="alert-detail-card__meta-label">Coordinates</span>
            <span class="alert-detail-card__meta-value">${alert.latitude?.toFixed(4)}, ${alert.longitude?.toFixed(4)}</span>
          </div>
          <div class="alert-detail-card__meta-item">
            <span class="alert-detail-card__meta-label">Status</span>
            <span class="alert-detail-card__meta-value" style="color: ${resolved ? '#10b981' : color}">
              ${resolved ? '✓ Resolved' : '● Active'}
            </span>
          </div>
        </div>
        ${!resolved ? `
          <div class="alert-detail-card__actions">
            <button class="btn btn--sm btn--primary alert-resolve-btn" data-alert-id="${alert.id}">Mark Resolved</button>
            <button class="btn btn--sm btn--ghost alert-locate-btn" data-alert-id="${alert.id}">Show on Map</button>
          </div>
        ` : `
          <div class="alert-detail-card__resolved-info">
            Resolved at ${alert.resolved_at ? formatTime(alert.resolved_at) : 'N/A'}
          </div>
        `}
      </div>
    `,
  });

  return card;
}

/**
 * Re-render the full Alerts view list.
 */
export function renderAlertsList() {
  const list = $('#alerts-full-list');
  if (!list) return;

  const filtered = getFilteredAlerts();
  list.innerHTML = '';

  if (filtered.length === 0) {
    list.innerHTML = `
      <div class="empty-state" style="padding: 60px 20px;">
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" opacity="0.3">
          <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/>
          <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
        </svg>
        <p>No alerts match the current filters.</p>
      </div>
    `;
    return;
  }

  for (const alert of filtered) {
    list.appendChild(renderDetailCard(alert));
  }

  // Wire up resolve + locate buttons
  for (const btn of $$('.alert-resolve-btn', list)) {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      resolveAlert(btn.dataset.alertId);
    });
  }
  for (const btn of $$('.alert-locate-btn', list)) {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const alert = alerts.find(a => a.id === btn.dataset.alertId);
      if (alert) {
        // Switch to dashboard view and center on alert
        document.querySelector('[data-view="dashboard"]')?.click();
        setTimeout(() => centerOnAlert(alert), 300);
      }
    });
  }
}

// ---- Core Operations ----

/**
 * Add a new alert to the store.
 */
export function addAlert(alert) {
  // Ensure it has an id
  if (!alert.id) alert.id = uuid();
  if (!alert.created_at) alert.created_at = new Date().toISOString();

  // Add to front
  alerts.unshift(alert);

  // Update UI
  updateStats();
  renderFeed();

  // Add map marker
  addAlertMarker(alert);

  // Show toast
  showAlertToast(alert);

  // Play sound for critical alerts
  if (alert.severity === 'CRITICAL') {
    playAlertSound();
  }

  notifyChange();
}

/**
 * Resolve an alert by ID.
 */
export async function resolveAlert(id) {
  const alert = alerts.find(a => a.id === id);
  if (!alert || alert.is_resolved) return;

  alert.is_resolved = true;
  alert.resolved_at = new Date().toISOString();

  // Update in Supabase if connected
  await supabaseUpdateAlert(id, {
    is_resolved: true,
    resolved_at: alert.resolved_at,
  });

  // Remove map marker
  removeAlertMarker(id);

  // Update UI
  updateStats();
  renderFeed();
  renderAlertsList();

  notifyChange();
}

/**
 * Load initial alerts (seed data or from Supabase).
 */
export function loadAlerts(initialAlerts) {
  alerts = [...initialAlerts].sort((a, b) =>
    new Date(b.created_at) - new Date(a.created_at)
  );

  // Add markers for all active alerts
  for (const alert of alerts) {
    if (!alert.is_resolved) {
      addAlertMarker(alert);
    }
  }

  updateStats();
  renderFeed();
  notifyChange();
}

/**
 * Initialize filter event listeners.
 */
export function initFilters() {
  const sevFilter = $('#filter-severity');
  const typeFilter = $('#filter-type');
  const unresolvedFilter = $('#filter-unresolved');

  if (sevFilter) sevFilter.addEventListener('change', renderAlertsList);
  if (typeFilter) typeFilter.addEventListener('change', renderAlertsList);
  if (unresolvedFilter) unresolvedFilter.addEventListener('change', renderAlertsList);
}

// ---- Alert Sound ----

function playAlertSound() {
  try {
    // Use Web Audio API for a reliable alert beep
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(660, ctx.currentTime + 0.15);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.3);

    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);

    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.5);
  } catch (e) {
    // Fallback to audio element
    const audio = $('#alert-sound');
    if (audio) {
      audio.currentTime = 0;
      audio.play().catch(() => {});
    }
  }
}
