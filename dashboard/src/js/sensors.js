// ============================================================
// RailGuard SL — Sensor Card Updates & Canvas Visualizations
// ============================================================

import { $, formatNum } from './utils.js';

// ---- Radar Gauge Canvas ----

let radarAnimFrame = null;
let radarAngle = 0;

/**
 * Update the radar sensor card with new data.
 */
export function updateRadar(data) {
  const distEl = $('#radar-distance');
  const velEl = $('#radar-velocity');
  
  if (distEl) distEl.textContent = formatNum(data.distance_m);
  if (velEl) velEl.textContent = formatNum(data.velocity_kmph);

  drawRadarGauge(data.distance_m, data.velocity_kmph);
}

/**
 * Draw the radar half-circle gauge with sweep animation.
 */
function drawRadarGauge(distance, velocity) {
  const canvas = $('#radar-canvas');
  if (!canvas) return;
  
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2;
  const cy = h - 4;
  const radius = Math.min(cx, h) - 8;

  ctx.clearRect(0, 0, w, h);

  // Background arc
  ctx.beginPath();
  ctx.arc(cx, cy, radius, Math.PI, 0, false);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
  ctx.lineWidth = 6;
  ctx.stroke();

  // Value arc (distance mapped to 0-500m range)
  const pct = Math.min((distance || 0) / 500, 1);
  const endAngle = Math.PI + pct * Math.PI;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, Math.PI, endAngle, false);
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#22d3ee');
  grad.addColorStop(1, '#6366f1');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Sweep line
  radarAngle += 0.03;
  const sweepAngle = Math.PI + (Math.sin(radarAngle) * 0.5 + 0.5) * Math.PI;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + radius * Math.cos(sweepAngle), cy + radius * Math.sin(sweepAngle));
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Center dot
  ctx.beginPath();
  ctx.arc(cx, cy, 3, 0, Math.PI * 2);
  ctx.fillStyle = '#22d3ee';
  ctx.fill();

  // Distance label
  ctx.fillStyle = 'rgba(148, 163, 184, 0.6)';
  ctx.font = '9px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${formatNum(distance)}m`, cx, cy - radius - 4);
}

// ---- Thermal Heatmap Canvas ----

let thermalData = null;

/**
 * Update the thermal sensor card with new data.
 */
export function updateThermal(data) {
  const lifeEl = $('#thermal-life');
  const tempEl = $('#thermal-temp');

  if (lifeEl) {
    lifeEl.textContent = data.detected_life ? 'YES' : 'NO';
    lifeEl.style.color = data.detected_life ? '#ef4444' : '#10b981';
  }
  if (tempEl) tempEl.textContent = formatNum(data.temperature_c);

  thermalData = data;
  drawThermalHeatmap(data);
}

/**
 * Draw a thermal heatmap grid on the canvas.
 */
function drawThermalHeatmap(data) {
  const canvas = $('#thermal-canvas');
  if (!canvas) return;
  
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  
  ctx.clearRect(0, 0, w, h);

  const cols = 6;
  const rows = 3;
  const cellW = w / cols;
  const cellH = h / rows;

  const baseTemp = data.temperature_c || 28;
  const hasLife = data.detected_life;

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      // Generate a heat value
      let temp;
      if (hasLife && row === 1 && (col === 2 || col === 3)) {
        // Hot spot where life is detected
        temp = baseTemp + Math.random() * 3;
      } else {
        temp = 22 + Math.random() * 8;
      }

      // Map temp to color (cool blue → hot red)
      const t = Math.min(1, Math.max(0, (temp - 20) / 20));
      const r = Math.round(t * 255);
      const g = Math.round((1 - Math.abs(t - 0.5) * 2) * 100);
      const b = Math.round((1 - t) * 255);

      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.7)`;
      ctx.fillRect(
        col * cellW + 1,
        row * cellH + 1,
        cellW - 2,
        cellH - 2
      );

      // Round corners
      ctx.strokeStyle = 'rgba(0,0,0,0.3)';
      ctx.lineWidth = 0.5;
      ctx.strokeRect(col * cellW + 1, row * cellH + 1, cellW - 2, cellH - 2);
    }
  }
}

// ---- RGB Camera ----

/**
 * Update the RGB camera sensor card.
 */
export function updateRGB(data) {
  const classEl = $('#rgb-class');
  const confEl = $('#rgb-confidence');
  const barEl = $('#rgb-bar');

  if (classEl) {
    classEl.textContent = data.object_class || '--';
    classEl.style.textTransform = 'capitalize';
  }
  if (confEl) confEl.textContent = formatNum(data.confidence * 100, 0);
  if (barEl) barEl.style.width = `${(data.confidence || 0) * 100}%`;
}

// ---- Sensor Detail View (Sensors Tab) ----

/**
 * Build the sensor detail cards for the Sensors view.
 */
export function buildSensorDetailView() {
  const grid = $('#sensors-detail-grid');
  if (!grid) return;

  grid.innerHTML = `
    <!-- Radar Detail -->
    <div class="card">
      <div class="card__header">
        <h2 class="card__title">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
          mmWave Radar — Detailed View
        </h2>
        <div class="sensor-card__indicator sensor-card__indicator--online"></div>
      </div>
      <div class="card__body">
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px;">
          <div>
            <div class="sensor-card__metric">
              <span class="sensor-card__metric-label">Status</span>
              <span class="sensor-card__metric-value" style="color: #10b981; font-size: 1rem;">● Online</span>
            </div>
            <div class="sensor-card__metric">
              <span class="sensor-card__metric-label">Type</span>
              <span class="sensor-card__metric-value" style="font-size: 0.9rem;">IWR1443 mmWave</span>
            </div>
            <div class="sensor-card__metric">
              <span class="sensor-card__metric-label">Range</span>
              <span class="sensor-card__metric-value" style="font-size: 0.9rem;">0 – 500m</span>
            </div>
          </div>
          <div>
            <div class="sensor-card__metric">
              <span class="sensor-card__metric-label">Distance</span>
              <span class="sensor-card__metric-value" id="radar-distance-detail">--</span>
              <span class="sensor-card__metric-unit">m</span>
            </div>
            <div class="sensor-card__metric">
              <span class="sensor-card__metric-label">Velocity</span>
              <span class="sensor-card__metric-value" id="radar-velocity-detail">--</span>
              <span class="sensor-card__metric-unit">km/h</span>
            </div>
            <div class="sensor-card__metric">
              <span class="sensor-card__metric-label">Detections</span>
              <span class="sensor-card__metric-value" id="radar-detections-detail">0</span>
            </div>
          </div>
        </div>
        <canvas id="radar-detail-canvas" width="400" height="120" style="width: 100%;"></canvas>
      </div>
    </div>

    <!-- Thermal Detail -->
    <div class="card">
      <div class="card__header">
        <h2 class="card__title">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7z"/></svg>
          Thermal Camera — Detailed View
        </h2>
        <div class="sensor-card__indicator sensor-card__indicator--online"></div>
      </div>
      <div class="card__body">
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px;">
          <div>
            <div class="sensor-card__metric">
              <span class="sensor-card__metric-label">Status</span>
              <span class="sensor-card__metric-value" style="color: #10b981; font-size: 1rem;">● Online</span>
            </div>
            <div class="sensor-card__metric">
              <span class="sensor-card__metric-label">Type</span>
              <span class="sensor-card__metric-value" style="font-size: 0.9rem;">FLIR Lepton 3.5</span>
            </div>
            <div class="sensor-card__metric">
              <span class="sensor-card__metric-label">Resolution</span>
              <span class="sensor-card__metric-value" style="font-size: 0.9rem;">160×120 px</span>
            </div>
          </div>
          <div>
            <div class="sensor-card__metric">
              <span class="sensor-card__metric-label">Life Detected</span>
              <span class="sensor-card__metric-value" id="thermal-life-detail" style="color: #10b981;">--</span>
            </div>
            <div class="sensor-card__metric">
              <span class="sensor-card__metric-label">Max Temp</span>
              <span class="sensor-card__metric-value" id="thermal-temp-detail">--</span>
              <span class="sensor-card__metric-unit">°C</span>
            </div>
            <div class="sensor-card__metric">
              <span class="sensor-card__metric-label">Life Count</span>
              <span class="sensor-card__metric-value" id="thermal-count-detail">0</span>
            </div>
          </div>
        </div>
        <canvas id="thermal-detail-canvas" width="400" height="120" style="width: 100%;"></canvas>
      </div>
    </div>

    <!-- RGB Camera Detail -->
    <div class="card">
      <div class="card__header">
        <h2 class="card__title">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>
          RGB Camera (ESP32-CAM) — Detailed View
        </h2>
        <div class="sensor-card__indicator sensor-card__indicator--online"></div>
      </div>
      <div class="card__body">
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 16px;">
          <div>
            <div class="sensor-card__metric">
              <span class="sensor-card__metric-label">Status</span>
              <span class="sensor-card__metric-value" style="color: #10b981; font-size: 1rem;">● Online</span>
            </div>
            <div class="sensor-card__metric">
              <span class="sensor-card__metric-label">Module</span>
              <span class="sensor-card__metric-value" style="font-size: 0.9rem;">ESP32-S CAM</span>
            </div>
            <div class="sensor-card__metric">
              <span class="sensor-card__metric-label">Resolution</span>
              <span class="sensor-card__metric-value" style="font-size: 0.9rem;">640×480 px</span>
            </div>
          </div>
          <div>
            <div class="sensor-card__metric">
              <span class="sensor-card__metric-label">Object Class</span>
              <span class="sensor-card__metric-value" id="rgb-class-detail" style="text-transform: capitalize;">--</span>
            </div>
            <div class="sensor-card__metric">
              <span class="sensor-card__metric-label">Confidence</span>
              <span class="sensor-card__metric-value" id="rgb-conf-detail">--</span>
              <span class="sensor-card__metric-unit">%</span>
            </div>
            <div class="sensor-card__metric">
              <span class="sensor-card__metric-label">FPS</span>
              <span class="sensor-card__metric-value" id="rgb-fps-detail">15</span>
            </div>
          </div>
        </div>
        <div style="height: 80px; border-radius: 8px; overflow: hidden; background: rgba(255,255,255,0.03); display: flex; align-items: center; justify-content: center; border: 1px solid rgba(148,163,184,0.1);">
          <div id="rgb-preview-detail" style="font-family: 'JetBrains Mono', monospace; font-size: 11px; color: #64748b; text-align: center;">
            📷 Live feed preview requires ESP32-CAM connection
          </div>
        </div>
      </div>
    </div>

    <!-- AI Fusion Engine Status -->
    <div class="card">
      <div class="card__header">
        <h2 class="card__title">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
          AI Fusion Engine
        </h2>
        <div class="sensor-card__indicator sensor-card__indicator--online"></div>
      </div>
      <div class="card__body">
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 16px;">
          <div>
            <div class="sensor-card__metric">
              <span class="sensor-card__metric-label">Status</span>
              <span class="sensor-card__metric-value" style="color: #10b981; font-size: 1rem;">● Active</span>
            </div>
            <div class="sensor-card__metric">
              <span class="sensor-card__metric-label">Method</span>
              <span class="sensor-card__metric-value" style="font-size: 0.9rem;">Bayesian Fusion</span>
            </div>
            <div class="sensor-card__metric">
              <span class="sensor-card__metric-label">Strategy</span>
              <span class="sensor-card__metric-value" style="font-size: 0.9rem;">Middle-Level</span>
            </div>
          </div>
          <div>
            <div class="sensor-card__metric">
              <span class="sensor-card__metric-label">Total Fusions</span>
              <span class="sensor-card__metric-value" id="fusion-count-detail">0</span>
            </div>
            <div class="sensor-card__metric">
              <span class="sensor-card__metric-label">Avg Confidence</span>
              <span class="sensor-card__metric-value" id="fusion-avg-detail">--</span>
              <span class="sensor-card__metric-unit">%</span>
            </div>
            <div class="sensor-card__metric">
              <span class="sensor-card__metric-label">False Alarms</span>
              <span class="sensor-card__metric-value" id="fusion-false-detail">0</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

/**
 * Start the radar gauge animation loop.
 */
export function startRadarAnimation() {
  function loop() {
    drawRadarGauge(
      parseFloat($('#radar-distance')?.textContent) || 0,
      parseFloat($('#radar-velocity')?.textContent) || 0
    );
    radarAnimFrame = requestAnimationFrame(loop);
  }
  loop();
}

/**
 * Stop the radar animation loop.
 */
export function stopRadarAnimation() {
  if (radarAnimFrame) {
    cancelAnimationFrame(radarAnimFrame);
    radarAnimFrame = null;
  }
}

/**
 * Reset all sensor cards to default state.
 */
export function resetSensors() {
  updateRadar({ distance_m: 0, velocity_kmph: 0 });
  updateThermal({ detected_life: false, temperature_c: 25, life_count: 0 });
  updateRGB({ object_class: '--', confidence: 0 });
}
