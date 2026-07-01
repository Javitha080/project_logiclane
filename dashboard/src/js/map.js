// ============================================================
// RailGuard SL — Leaflet Map Controller
// ============================================================

import {
  MAP_CENTER, MAP_ZOOM, MAP_TILE_URL, MAP_ATTRIBUTION,
  STATIONS, RAILWAY_LINES, SEVERITY_COLORS, HAZARD_EMOJIS
} from './config.js';
import { formatTime, formatConfidence } from './utils.js';

let map = null;
const alertMarkers = new Map(); // id → marker
let stationMarkers = [];
let railwayPolylines = [];

/**
 * Initialize the Leaflet map in the #map container.
 */
export function initMap() {
  if (map) return map;

  map = L.map('map', {
    center: MAP_CENTER,
    zoom: MAP_ZOOM,
    zoomControl: true,
    attributionControl: true,
  });

  // Dark tile layer
  L.tileLayer(MAP_TILE_URL, {
    attribution: MAP_ATTRIBUTION,
    maxZoom: 18,
    subdomains: 'abcd',
  }).addTo(map);

  // Draw railway lines
  drawRailwayLines();

  // Draw station markers
  drawStationMarkers();

  // Handle center button
  const centerBtn = document.getElementById('btn-center-map');
  if (centerBtn) {
    centerBtn.addEventListener('click', resetView);
  }

  // Fix map rendering on tab switch
  setTimeout(() => map.invalidateSize(), 200);

  return map;
}

/**
 * Draw railway line polylines on the map.
 */
function drawRailwayLines() {
  for (const [key, line] of Object.entries(RAILWAY_LINES)) {
    const polyline = L.polyline(line.coords, {
      color: line.color,
      weight: 3,
      opacity: 0.6,
      dashArray: '8 6',
      className: 'railway-line',
    }).addTo(map);

    polyline.bindTooltip(line.name, {
      permanent: false,
      direction: 'center',
      className: 'railway-tooltip',
    });

    railwayPolylines.push(polyline);
  }
}

/**
 * Draw station markers with custom icons.
 */
function drawStationMarkers() {
  const stationIcon = L.divIcon({
    className: 'station-marker',
    html: `<div style="
      width: 10px; height: 10px;
      background: #22d3ee;
      border: 2px solid rgba(34, 211, 238, 0.4);
      border-radius: 50%;
      box-shadow: 0 0 8px rgba(34, 211, 238, 0.3);
    "></div>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  });

  for (const station of STATIONS) {
    const marker = L.marker([station.lat, station.lng], { icon: stationIcon })
      .addTo(map)
      .bindTooltip(station.name, {
        permanent: false,
        direction: 'top',
        offset: [0, -8],
        className: 'station-tooltip',
      });
    stationMarkers.push(marker);
  }
}

/**
 * Create a pulsing alert marker icon.
 */
function createAlertIcon(severity, hazardType) {
  const color = SEVERITY_COLORS[severity] || '#f59e0b';
  const emoji = HAZARD_EMOJIS[hazardType] || '⚠️';
  const size = severity === 'CRITICAL' ? 40 : 32;

  return L.divIcon({
    className: 'alert-marker',
    html: `
      <div class="alert-marker__pulse" style="
        width: ${size}px; height: ${size}px;
        position: relative;
        display: flex; align-items: center; justify-content: center;
      ">
        <div style="
          position: absolute; inset: 0;
          background: ${color};
          border-radius: 50%;
          opacity: 0.25;
          animation: mapPulse 2s ease-in-out infinite;
        "></div>
        <div style="
          position: relative;
          width: ${size * 0.7}px; height: ${size * 0.7}px;
          background: rgba(0,0,0,0.7);
          border: 2px solid ${color};
          border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          font-size: ${size * 0.4}px;
          box-shadow: 0 0 12px ${color}40;
        ">${emoji}</div>
      </div>
    `,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

/**
 * Add an alert marker to the map.
 */
export function addAlertMarker(alert) {
  if (!map) return;

  // Remove existing marker for this alert
  if (alertMarkers.has(alert.id)) {
    map.removeLayer(alertMarkers.get(alert.id));
  }

  // Don't show resolved alerts
  if (alert.is_resolved) {
    alertMarkers.delete(alert.id);
    return;
  }

  const icon = createAlertIcon(alert.severity, alert.hazard_type);
  const marker = L.marker([alert.latitude, alert.longitude], { icon })
    .addTo(map);

  // Build popup content
  const popupContent = `
    <div style="min-width: 220px; font-family: 'Inter', sans-serif;">
      <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
        <span style="font-size: 20px;">${HAZARD_EMOJIS[alert.hazard_type] || '⚠️'}</span>
        <div>
          <div style="font-weight: 700; font-size: 14px;">${alert.hazard_type}</div>
          <div style="font-size: 11px; color: #94a3b8;">${alert.location_name || 'Unknown'}</div>
        </div>
      </div>
      <div style="font-size: 12px; color: #cbd5e1; margin-bottom: 8px; line-height: 1.4;">
        ${alert.description || ''}
      </div>
      <div style="display: flex; gap: 8px; font-size: 11px;">
        <span style="padding: 2px 8px; border-radius: 99px; font-weight: 700;
          background: ${SEVERITY_COLORS[alert.severity]}20; color: ${SEVERITY_COLORS[alert.severity]};">
          ${alert.severity}
        </span>
        <span style="color: #94a3b8;">
          Confidence: ${formatConfidence(alert.confidence_score)}
        </span>
      </div>
      <div style="font-size: 10px; color: #64748b; margin-top: 6px;">
        ${formatTime(alert.created_at)} · Sensors: ${(alert.sensor_sources || []).join(', ')}
      </div>
    </div>
  `;

  marker.bindPopup(popupContent, {
    maxWidth: 300,
    className: 'alert-popup',
  });

  alertMarkers.set(alert.id, marker);
}

/**
 * Remove an alert marker.
 */
export function removeAlertMarker(alertId) {
  if (alertMarkers.has(alertId)) {
    map.removeLayer(alertMarkers.get(alertId));
    alertMarkers.delete(alertId);
  }
}

/**
 * Center the map on a specific alert.
 */
export function centerOnAlert(alert) {
  if (!map) return;
  map.flyTo([alert.latitude, alert.longitude], 12, {
    duration: 1.2,
  });
  // Open the popup
  const marker = alertMarkers.get(alert.id);
  if (marker) {
    setTimeout(() => marker.openPopup(), 1300);
  }
}

/**
 * Reset view to Sri Lanka overview.
 */
export function resetView() {
  if (!map) return;
  map.flyTo(MAP_CENTER, MAP_ZOOM, { duration: 1 });
}

/**
 * Force map to recalculate its size (call after tab switch).
 */
export function invalidateMap() {
  if (map) {
    setTimeout(() => map.invalidateSize(), 100);
  }
}

/**
 * Get the map instance.
 */
export function getMap() {
  return map;
}
