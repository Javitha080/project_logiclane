// ============================================================
// RailGuard SL — Analytics Charts (Canvas 2D)
// ============================================================

import { getAlerts } from './alerts.js';
import { SEVERITY_COLORS, HAZARD_EMOJIS } from './config.js';

const CHART_COLORS = ['#22d3ee', '#6366f1', '#f59e0b', '#ef4444', '#10b981', '#a855f7'];
const CHART_BG = 'rgba(148, 163, 184, 0.06)';
const CHART_TEXT = 'rgba(148, 163, 184, 0.8)';
const CHART_GRID = 'rgba(148, 163, 184, 0.08)';

/**
 * Refresh all analytics charts from current alert data.
 */
export function refreshCharts() {
  const alerts = getAlerts();
  drawDonutChart(alerts);
  drawBarChart(alerts);
  drawHistogram(alerts);
  drawSensorContributionChart(alerts);
}

// ---- Donut Chart: Hazard Type Distribution ----

function drawDonutChart(alerts) {
  const canvas = document.getElementById('chart-donut');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const outerR = Math.min(cx, cy) - 30;
  const innerR = outerR * 0.55;

  ctx.clearRect(0, 0, w, h);

  // Count by hazard type
  const counts = {};
  for (const a of alerts) {
    counts[a.hazard_type] = (counts[a.hazard_type] || 0) + 1;
  }

  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const total = alerts.length;

  if (total === 0) {
    drawEmptyState(ctx, w, h, 'No alert data yet');
    return;
  }

  let startAngle = -Math.PI / 2;

  entries.forEach(([type, count], i) => {
    const sliceAngle = (count / total) * Math.PI * 2;
    const endAngle = startAngle + sliceAngle;
    const color = CHART_COLORS[i % CHART_COLORS.length];

    // Draw slice
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, startAngle, endAngle);
    ctx.arc(cx, cy, innerR, endAngle, startAngle, true);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();

    // Gap between slices
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, startAngle, endAngle);
    ctx.arc(cx, cy, innerR, endAngle, startAngle, true);
    ctx.closePath();
    ctx.strokeStyle = '#0a0e1a';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Label
    const midAngle = startAngle + sliceAngle / 2;
    const labelR = outerR + 18;
    const lx = cx + labelR * Math.cos(midAngle);
    const ly = cy + labelR * Math.sin(midAngle);

    ctx.fillStyle = CHART_TEXT;
    ctx.font = '11px Inter, sans-serif';
    ctx.textAlign = midAngle > Math.PI / 2 && midAngle < Math.PI * 1.5 ? 'right' : 'left';
    ctx.textBaseline = 'middle';

    const emoji = HAZARD_EMOJIS[type] || '';
    const pct = ((count / total) * 100).toFixed(0);
    ctx.fillText(`${emoji} ${pct}%`, lx, ly);

    startAngle = endAngle;
  });

  // Center text
  ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.font = 'bold 28px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(total, cx, cy - 6);
  ctx.fillStyle = CHART_TEXT;
  ctx.font = '11px Inter, sans-serif';
  ctx.fillText('Total Alerts', cx, cy + 16);
}

// ---- Bar Chart: Alerts per Day (Last 7 Days) ----

function drawBarChart(alerts) {
  const canvas = document.getElementById('chart-bar');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const padding = { top: 20, right: 20, bottom: 40, left: 40 };

  ctx.clearRect(0, 0, w, h);

  // Bucket alerts into last 7 days
  const now = new Date();
  const days = [];
  const dayCounts = [];
  const dayLabels = [];

  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    d.setHours(0, 0, 0, 0);
    days.push(d);
    dayLabels.push(d.toLocaleDateString('en-US', { weekday: 'short' }));
    dayCounts.push(0);
  }

  for (const a of alerts) {
    const created = new Date(a.created_at);
    for (let i = 0; i < days.length; i++) {
      const dayStart = days[i];
      const dayEnd = new Date(dayStart);
      dayEnd.setDate(dayEnd.getDate() + 1);
      if (created >= dayStart && created < dayEnd) {
        dayCounts[i]++;
        break;
      }
    }
  }

  const maxCount = Math.max(...dayCounts, 1);
  const chartW = w - padding.left - padding.right;
  const chartH = h - padding.top - padding.bottom;
  const barW = chartW / days.length * 0.6;
  const gap = chartW / days.length;

  // Grid lines
  ctx.strokeStyle = CHART_GRID;
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
    const y = padding.top + (chartH / 4) * i;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(w - padding.right, y);
    ctx.stroke();
  }

  // Bars
  for (let i = 0; i < dayCounts.length; i++) {
    const x = padding.left + i * gap + (gap - barW) / 2;
    const barH = (dayCounts[i] / maxCount) * chartH;
    const y = padding.top + chartH - barH;

    // Bar gradient
    const grad = ctx.createLinearGradient(x, y, x, padding.top + chartH);
    grad.addColorStop(0, '#22d3ee');
    grad.addColorStop(1, '#6366f180');
    ctx.fillStyle = grad;

    roundRect(ctx, x, y, barW, barH, 4);

    // Count label on top
    if (dayCounts[i] > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.font = 'bold 11px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(dayCounts[i], x + barW / 2, y - 4);
    }

    // Day label
    ctx.fillStyle = CHART_TEXT;
    ctx.font = '10px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(dayLabels[i], x + barW / 2, padding.top + chartH + 8);
  }

  // Y-axis labels
  ctx.fillStyle = CHART_TEXT;
  ctx.font = '10px Inter, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= 4; i++) {
    const val = Math.round((maxCount / 4) * (4 - i));
    const y = padding.top + (chartH / 4) * i;
    ctx.fillText(val, padding.left - 6, y);
  }
}

// ---- Histogram: Fusion Confidence Distribution ----

function drawHistogram(alerts) {
  const canvas = document.getElementById('chart-histogram');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const padding = { top: 20, right: 20, bottom: 40, left: 40 };

  ctx.clearRect(0, 0, w, h);

  if (alerts.length === 0) {
    drawEmptyState(ctx, w, h, 'No confidence data');
    return;
  }

  // 10 bins: 0-10%, 10-20%, ... 90-100%
  const bins = new Array(10).fill(0);
  for (const a of alerts) {
    const conf = a.confidence_score || 0;
    const idx = Math.min(9, Math.floor(conf * 10));
    bins[idx]++;
  }

  const maxBin = Math.max(...bins, 1);
  const chartW = w - padding.left - padding.right;
  const chartH = h - padding.top - padding.bottom;
  const barW = chartW / 10 * 0.8;
  const gap = chartW / 10;

  // Grid
  ctx.strokeStyle = CHART_GRID;
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= 4; i++) {
    const y = padding.top + (chartH / 4) * i;
    ctx.beginPath();
    ctx.moveTo(padding.left, y);
    ctx.lineTo(w - padding.right, y);
    ctx.stroke();
  }

  // Bars
  const binLabels = ['0-10', '10-20', '20-30', '30-40', '40-50', '50-60', '60-70', '70-80', '80-90', '90-100'];
  for (let i = 0; i < 10; i++) {
    const x = padding.left + i * gap + (gap - barW) / 2;
    const barH = (bins[i] / maxBin) * chartH;
    const y = padding.top + chartH - barH;

    // Color gradient based on confidence level
    const t = i / 9;
    const r = Math.round(239 * (1 - t) + 16 * t);
    const g = Math.round(68 * (1 - t) + 185 * t);
    const b = Math.round(68 * (1 - t) + 129 * t);
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.8)`;

    roundRect(ctx, x, y, barW, barH, 3);

    // Label
    ctx.fillStyle = CHART_TEXT;
    ctx.font = '8px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`${binLabels[i]}%`, x + barW / 2, padding.top + chartH + 6);
  }

  // Y-axis
  ctx.fillStyle = CHART_TEXT;
  ctx.font = '10px Inter, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= 4; i++) {
    const val = Math.round((maxBin / 4) * (4 - i));
    const y = padding.top + (chartH / 4) * i;
    ctx.fillText(val, padding.left - 6, y);
  }
}

// ---- Horizontal Bar: Sensor Contribution ----

function drawSensorContributionChart(alerts) {
  const canvas = document.getElementById('chart-sensor-bar');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const padding = { top: 30, right: 30, bottom: 30, left: 80 };

  ctx.clearRect(0, 0, w, h);

  if (alerts.length === 0) {
    drawEmptyState(ctx, w, h, 'No sensor data');
    return;
  }

  // Count sensor involvement
  const sensorCounts = { radar: 0, thermal: 0, rgb: 0 };
  for (const a of alerts) {
    for (const s of (a.sensor_sources || [])) {
      if (sensorCounts[s] !== undefined) sensorCounts[s]++;
    }
  }

  const sensors = [
    { name: 'mmWave Radar', key: 'radar', color: '#22d3ee' },
    { name: 'Thermal Cam', key: 'thermal', color: '#ef4444' },
    { name: 'RGB Camera', key: 'rgb', color: '#6366f1' },
  ];

  const maxCount = Math.max(...Object.values(sensorCounts), 1);
  const chartW = w - padding.left - padding.right;
  const chartH = h - padding.top - padding.bottom;
  const barH = chartH / sensors.length * 0.6;
  const gapH = chartH / sensors.length;

  for (let i = 0; i < sensors.length; i++) {
    const s = sensors[i];
    const count = sensorCounts[s.key];
    const y = padding.top + i * gapH + (gapH - barH) / 2;
    const bw = (count / maxCount) * chartW;

    // Bar
    const grad = ctx.createLinearGradient(padding.left, 0, padding.left + bw, 0);
    grad.addColorStop(0, s.color);
    grad.addColorStop(1, s.color + '60');
    ctx.fillStyle = grad;
    roundRect(ctx, padding.left, y, bw, barH, 4);

    // Label left
    ctx.fillStyle = CHART_TEXT;
    ctx.font = '11px Inter, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(s.name, padding.left - 8, y + barH / 2);

    // Count right
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = 'bold 12px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${count} alerts`, padding.left + bw + 8, y + barH / 2);
  }
}

// ---- Helpers ----

function roundRect(ctx, x, y, w, h, r) {
  if (h <= 0) return;
  r = Math.min(r, h / 2, w / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fill();
}

function drawEmptyState(ctx, w, h, msg) {
  ctx.fillStyle = 'rgba(148, 163, 184, 0.3)';
  ctx.font = '13px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(msg, w / 2, h / 2);
}
