// ============================================================
// RailGuard SL — App Bootstrapper
// ============================================================

import '../css/index.css';

import {
  getSupabaseConfig, setSupabaseConfig, isSupabaseConfigured,
  SEED_ALERTS,
} from './config.js';
import { $ } from './utils.js';
import { initMap, invalidateMap } from './map.js';
import {
  loadAlerts, initFilters, renderAlertsList,
  onAlertsChange,
} from './alerts.js';
import {
  buildSensorDetailView, startRadarAnimation, resetSensors,
} from './sensors.js';
import { getFusionStats } from './fusion.js';
import { initSimulatorUI, runRandomScenario } from './simulator.js';
import { refreshCharts } from './analytics.js';
import {
  initSupabase, fetchAlerts, subscribeAlerts, testConnection,
} from './supabase.js';
import { showToast } from './toast.js';

let demoTimer = null;
let currentView = 'dashboard';

// ============================================================
// Init
// ============================================================

document.addEventListener('DOMContentLoaded', async () => {
  console.log('[RailGuard SL] Initializing…');

  // 1. Initialize map
  initMap();

  // 2. Build sensor detail view
  buildSensorDetailView();

  // 3. Setup navigation
  initNavigation();

  // 4. Setup simulation modal
  initSimulatorUI();

  // 5. Setup settings modal
  initSettingsModal();

  // 6. Setup alert filters
  initFilters();

  // 7. Listen for alert changes to refresh charts
  onAlertsChange(() => {
    if (currentView === 'analytics') {
      refreshCharts();
    }
    updateFusionDetailStats();
  });

  // 8. Keyboard shortcuts
  initKeyboardShortcuts();

  // 9. Connect to Supabase or start demo mode
  await connectOrDemo();

  // 10. Start radar animation
  startRadarAnimation();

  // 11. Try connecting to Edge AI live feed
  initLiveVideoFeed();

  console.log('[RailGuard SL] Ready.');
});

// ============================================================
// Navigation
// ============================================================

function initNavigation() {
  const tabs = document.querySelectorAll('.nav-tab');
  const views = document.querySelectorAll('.view');

  for (const tab of tabs) {
    tab.addEventListener('click', () => {
      const viewName = tab.dataset.view;
      switchView(viewName, tabs, views);
    });
  }
}

function switchView(viewName, tabs, views) {
  if (!tabs) tabs = document.querySelectorAll('.nav-tab');
  if (!views) views = document.querySelectorAll('.view');

  currentView = viewName;

  // Update active tab
  for (const t of tabs) {
    t.classList.toggle('active', t.dataset.view === viewName);
  }

  // Show correct view
  for (const v of views) {
    v.classList.toggle('active', v.id === `view-${viewName}`);
  }

  // Post-switch hooks
  if (viewName === 'dashboard') {
    invalidateMap();
  } else if (viewName === 'alerts') {
    renderAlertsList();
  } else if (viewName === 'analytics') {
    refreshCharts();
  } else if (viewName === 'sensors') {
    updateFusionDetailStats();
  }
}

// ============================================================
// Settings Modal
// ============================================================

function initSettingsModal() {
  const modal = $('#settings-modal');
  const openBtn = $('#btn-settings');
  const closeBtn = $('#btn-close-settings');
  const saveBtn = $('#btn-save-settings');

  if (!modal) return;

  // Load current values
  const config = getSupabaseConfig();
  const urlInput = $('#setting-supabase-url');
  const keyInput = $('#setting-supabase-key');
  const soundCheck = $('#setting-sound');

  if (urlInput) urlInput.value = config.url;
  if (keyInput) keyInput.value = config.key;
  if (soundCheck) soundCheck.checked = config.soundEnabled;

  // Open
  if (openBtn) {
    openBtn.addEventListener('click', () => {
      modal.style.display = 'flex';
      requestAnimationFrame(() => modal.classList.add('modal-overlay--visible'));
    });
  }

  // Close
  function closeModal() {
    modal.classList.remove('modal-overlay--visible');
    setTimeout(() => { modal.style.display = 'none'; }, 300);
  }

  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  // Save
  if (saveBtn) {
    saveBtn.addEventListener('click', async () => {
      const url = urlInput?.value.trim() || '';
      const key = keyInput?.value.trim() || '';
      const sound = soundCheck?.checked ?? true;

      setSupabaseConfig({ url, key, soundEnabled: sound });
      closeModal();

      // Reconnect
      await connectOrDemo();
    });
  }
}

// ============================================================
// Connection / Demo Mode
// ============================================================

async function connectOrDemo() {
  const statusEl = $('#connection-status');

  // Clear any existing demo timer
  if (demoTimer) {
    clearInterval(demoTimer);
    demoTimer = null;
  }

  if (isSupabaseConfigured()) {
    // Try connecting to Supabase
    updateConnectionStatus(statusEl, 'connecting');
    const client = initSupabase();

    if (client) {
      const ok = await testConnection();
      if (ok) {
        updateConnectionStatus(statusEl, 'online');

        // Load alerts from Supabase
        const alerts = await fetchAlerts();
        loadAlerts(alerts);

        // Subscribe to realtime
        subscribeAlerts(
          (newAlert) => {
            // Imported addAlert from alerts module
            import('./alerts.js').then(m => m.addAlert(newAlert));
          },
          (updatedAlert) => {
            // Handle update (resolve, etc.)
            console.log('[Realtime] Alert updated:', updatedAlert.id);
          }
        );

        showToast({
          title: 'Connected to Supabase',
          message: `Loaded ${alerts.length} alerts. Realtime active.`,
          type: 'success',
          emoji: '🟢',
        });
        return;
      }
    }

    // Connection failed
    updateConnectionStatus(statusEl, 'offline');
    showToast({
      title: 'Connection Failed',
      message: 'Could not connect to Supabase. Running in Demo Mode.',
      type: 'critical',
    });
  }

  // Demo mode
  updateConnectionStatus(statusEl, 'demo');
  startDemoMode();
}

function updateConnectionStatus(el, mode) {
  if (!el) return;
  const dot = el.querySelector('.status-dot');
  const text = el.querySelector('.status-text');

  // Remove all mode classes
  if (dot) {
    dot.className = 'status-dot';
    dot.classList.add(`status-dot--${mode}`);
  }

  const labels = {
    demo: 'Demo Mode',
    online: 'Live — Connected',
    offline: 'Offline',
    connecting: 'Connecting…',
  };

  if (text) text.textContent = labels[mode] || mode;
}

function startDemoMode() {
  console.log('[RailGuard SL] Starting demo mode…');

  // Load seed alerts
  loadAlerts([...SEED_ALERTS]);

  // Auto-run a random scenario every 30 seconds
  demoTimer = setInterval(() => {
    runRandomScenario();
  }, 30000);
}

// ============================================================
// Fusion Detail Stats (Sensors View)
// ============================================================

function updateFusionDetailStats() {
  const stats = getFusionStats();
  const countEl = $('#fusion-count-detail');
  const avgEl = $('#fusion-avg-detail');
  const falseEl = $('#fusion-false-detail');

  if (countEl) countEl.textContent = stats.count;
  if (avgEl) avgEl.textContent = stats.avgConfidence > 0
    ? (stats.avgConfidence * 100).toFixed(1)
    : '--';
  if (falseEl) falseEl.textContent = stats.falseAlarms;
}

// ============================================================
// Keyboard Shortcuts
// ============================================================

function initKeyboardShortcuts() {
  document.addEventListener('keydown', (e) => {
    // Don't intercept when typing in inputs
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    switch (e.key) {
      case '1': switchView('dashboard'); break;
      case '2': switchView('alerts'); break;
      case '3': switchView('sensors'); break;
      case '4': switchView('analytics'); break;
      case 'Escape':
        // Close any open modal
        document.querySelectorAll('.modal-overlay').forEach(m => {
          m.classList.remove('modal-overlay--visible');
          setTimeout(() => { m.style.display = 'none'; }, 300);
        });
        break;
    }
  });
}

// ============================================================
// Live Video Feed (Edge AI MJPEG Stream)
// ============================================================

const EDGE_AI_STREAM_URL = 'http://localhost:8888/stream';
const EDGE_AI_STATUS_URL = 'http://localhost:8888/status';
let videoCheckTimer = null;
let videoConnected = false;

function initLiveVideoFeed() {
  const img = $('#live-video-stream');
  const overlay = $('#video-overlay-text');
  if (!img) return;

  // Check for Edge AI stream every 5 seconds
  checkEdgeAI(img, overlay);
  videoCheckTimer = setInterval(() => {
    if (!videoConnected) {
      checkEdgeAI(img, overlay);
    }
  }, 5000);
}

async function checkEdgeAI(img, overlay) {
  try {
    const resp = await fetch(EDGE_AI_STATUS_URL, { signal: AbortSignal.timeout(2000) });
    if (resp.ok) {
      const status = await resp.json();
      if (status.running) {
        // Connect to MJPEG stream
        img.src = EDGE_AI_STREAM_URL;
        img.style.display = 'block';
        if (overlay) overlay.style.display = 'none';
        videoConnected = true;

        // Handle stream errors (e.g., Edge AI stops)
        img.onerror = () => {
          videoConnected = false;
          img.style.display = 'none';
          if (overlay) {
            overlay.style.display = '';
            overlay.innerHTML = `
              Stream disconnected. Reconnecting…<br>
              <span style="font-size: 12px; color: #888; display: block; margin-top: 8px;">
                Restart <code>python edge_ai/yolo_node.py</code> to resume.
              </span>
            `;
          }
        };

        showToast({
          title: 'Edge AI Connected',
          message: `Live video stream active (source: ${status.source || 'webcam'})`,
          type: 'success',
          emoji: '📡',
        });
      }
    }
  } catch {
    // Edge AI not running — expected in demo mode
  }
}

