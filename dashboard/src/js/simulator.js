// ============================================================
// RailGuard SL — Simulation Engine
// ============================================================

import { SCENARIOS } from './config.js';
import { fuseReadings, recordFusion } from './fusion.js';
import { updateRadar, updateThermal, updateRGB, resetSensors } from './sensors.js';
import { addAlert } from './alerts.js';
import { showToast } from './toast.js';
import { sleep, uuid } from './utils.js';
import { insertAlert as supabaseInsertAlert } from './supabase.js';

let isRunning = false;

/**
 * Check if a simulation is currently running.
 */
export function isSimulationRunning() {
  return isRunning;
}

/**
 * Run a named simulation scenario.
 * Phases:
 *  1. Radar detection (sensor card updates)
 *  2. Thermal detection
 *  3. RGB detection
 *  4. AI Fusion computation
 *  5. Alert creation (if not rejected)
 *
 * @param {string} scenarioKey - Key from SCENARIOS config
 */
export async function runScenario(scenarioKey) {
  if (isRunning) {
    showToast({
      title: 'Simulation Busy',
      message: 'A simulation is already running. Please wait.',
      type: 'info',
    });
    return;
  }

  const scenario = SCENARIOS[scenarioKey];
  if (!scenario) {
    console.error(`[Simulator] Unknown scenario: ${scenarioKey}`);
    return;
  }

  isRunning = true;

  try {
    // Notify start
    showToast({
      title: `Simulating: ${scenario.name}`,
      message: 'Sensor data generation in progress…',
      type: 'info',
      emoji: '🔄',
      duration: 3000,
    });

    // ---- Phase 1: Radar ----
    await sleep(600);
    updateRadar(scenario.radar);
    highlightSensorCard('sensor-radar');

    // ---- Phase 2: Thermal ----
    await sleep(800);
    updateThermal(scenario.thermal);
    highlightSensorCard('sensor-thermal');

    // ---- Phase 3: RGB ----
    await sleep(800);
    updateRGB(scenario.rgb);
    highlightSensorCard('sensor-rgb');

    // ---- Phase 4: AI Fusion ----
    await sleep(600);

    const fusionResult = fuseReadings(
      scenario.radar,
      scenario.thermal,
      scenario.rgb
    );
    recordFusion(fusionResult);

    // ---- Phase 5: Result ----
    if (fusionResult.isRejected) {
      // False alarm rejected
      showToast({
        title: 'False Alarm Rejected',
        message: fusionResult.rejectionReason,
        type: 'success',
        emoji: '✅',
        duration: 6000,
      });

      // Reset sensors after a moment
      await sleep(2000);
      resetSensors();
    } else {
      // Create alert
      const alert = {
        id: uuid(),
        created_at: new Date().toISOString(),
        hazard_type: fusionResult.hazardType,
        description: scenario.description,
        latitude: scenario.location.lat,
        longitude: scenario.location.lng,
        location_name: scenario.location.name,
        confidence_score: fusionResult.confidence,
        severity: fusionResult.severity,
        sensor_sources: fusionResult.sensorSources,
        radar_confidence: fusionResult.radarConfidence,
        thermal_confidence: fusionResult.thermalConfidence,
        rgb_confidence: fusionResult.rgbConfidence,
        is_resolved: false,
        resolved_at: null,
        scenario_name: scenarioKey,
      };

      // Add to local store (this triggers toast + map marker)
      addAlert(alert);

      // Also insert into Supabase if connected
      await supabaseInsertAlert(alert);

      // Reset sensors after a delay
      await sleep(5000);
      resetSensors();
    }
  } catch (err) {
    console.error('[Simulator] Error:', err);
    showToast({
      title: 'Simulation Error',
      message: err.message || 'Unknown error',
      type: 'critical',
    });
  } finally {
    isRunning = false;
  }
}

/**
 * Run a random scenario (for demo mode auto-run).
 */
export async function runRandomScenario() {
  const keys = Object.keys(SCENARIOS);
  const key = keys[Math.floor(Math.random() * keys.length)];
  await runScenario(key);
}

/**
 * Flash a sensor card to indicate activity.
 */
function highlightSensorCard(cardId) {
  const card = document.getElementById(cardId);
  if (!card) return;

  card.classList.add('sensor-card--active');
  setTimeout(() => {
    card.classList.remove('sensor-card--active');
  }, 1200);
}

/**
 * Initialize simulation modal button handlers.
 */
export function initSimulatorUI() {
  const modal = document.getElementById('sim-modal');
  const openBtn = document.getElementById('btn-simulate');
  const closeBtn = document.getElementById('btn-close-modal');
  const scenarioBtns = document.querySelectorAll('.scenario-btn');

  if (!modal) return;

  // Open modal
  if (openBtn) {
    openBtn.addEventListener('click', () => {
      modal.style.display = 'flex';
      requestAnimationFrame(() => modal.classList.add('modal-overlay--visible'));
    });
  }

  // Close modal
  function closeModal() {
    modal.classList.remove('modal-overlay--visible');
    setTimeout(() => { modal.style.display = 'none'; }, 300);
  }

  if (closeBtn) closeBtn.addEventListener('click', closeModal);

  // Click overlay to close
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  // Scenario buttons
  for (const btn of scenarioBtns) {
    btn.addEventListener('click', () => {
      const key = btn.dataset.scenario;
      closeModal();
      setTimeout(() => runScenario(key), 200);
    });
  }
}
