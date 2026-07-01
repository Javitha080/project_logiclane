// ============================================================
// RailGuard SL — Configuration & Constants
// ============================================================

// ---- Supabase Settings (loaded from localStorage) ----
const STORAGE_KEY = 'railguard_settings';

function loadSettings() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

function saveSettings(settings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

export function getSupabaseConfig() {
  const s = loadSettings();
  return {
    url: s.supabaseUrl || '',
    key: s.supabaseKey || '',
    soundEnabled: s.soundEnabled !== false,
  };
}

export function setSupabaseConfig({ url, key, soundEnabled }) {
  saveSettings({ supabaseUrl: url, supabaseKey: key, soundEnabled });
}

export function isSupabaseConfigured() {
  const { url, key } = getSupabaseConfig();
  return url.length > 10 && key.length > 10;
}

// ---- Sri Lankan Railway Stations ----
export const STATIONS = [
  { name: 'Colombo Fort', lat: 6.9344, lng: 79.8503 },
  { name: 'Maradana', lat: 6.9289, lng: 79.8638 },
  { name: 'Ragama', lat: 7.0269, lng: 79.9204 },
  { name: 'Veyangoda', lat: 7.0739, lng: 80.0995 },
  { name: 'Mirigama', lat: 7.2300, lng: 80.1230 },
  { name: 'Polgahawela', lat: 7.3347, lng: 80.3016 },
  { name: 'Rambukkana', lat: 7.3256, lng: 80.3964 },
  { name: 'Kadugannawa', lat: 7.2543, lng: 80.5203 },
  { name: 'Peradeniya Jn', lat: 7.2649, lng: 80.5952 },
  { name: 'Kandy', lat: 7.2906, lng: 80.6337 },
  { name: 'Galle', lat: 6.0329, lng: 80.2168 },
  { name: 'Matara', lat: 5.9485, lng: 80.5350 },
  { name: 'Hikkaduwa', lat: 6.1400, lng: 80.1000 },
  { name: 'Habarana', lat: 7.9833, lng: 80.7500 },
  { name: 'Anuradhapura', lat: 8.3114, lng: 80.4037 },
];

// ---- Railway Line Polylines ----
export const RAILWAY_LINES = {
  mainLine: {
    name: 'Main Line (Colombo → Kandy)',
    color: '#22d3ee',
    coords: [
      [6.9344, 79.8503], [6.9289, 79.8638], [7.0269, 79.9204],
      [7.0739, 80.0995], [7.2300, 80.1230], [7.3347, 80.3016],
      [7.3256, 80.3964], [7.2543, 80.5203], [7.2649, 80.5952],
      [7.2906, 80.6337],
    ]
  },
  coastalLine: {
    name: 'Coastal Line (Colombo → Matara)',
    color: '#6366f1',
    coords: [
      [6.9344, 79.8503], [6.8200, 79.8700], [6.5800, 80.0300],
      [6.3500, 80.1200], [6.1400, 80.1000], [6.0329, 80.2168],
      [5.9485, 80.5350],
    ]
  },
  northernLine: {
    name: 'Northern Line (Colombo → Anuradhapura)',
    color: '#a855f7',
    coords: [
      [6.9344, 79.8503], [7.0269, 79.9204], [7.2300, 80.1230],
      [7.3347, 80.3016], [7.6500, 80.4500], [7.9833, 80.7500],
      [8.3114, 80.4037],
    ]
  },
};

// ---- Map Defaults ----
export const MAP_CENTER = [7.8731, 80.7718]; // Center of Sri Lanka
export const MAP_ZOOM = 8;
export const MAP_TILE_URL = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
export const MAP_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/">CARTO</a>';

// ---- Severity Thresholds ----
export const SEVERITY_THRESHOLDS = {
  CRITICAL: 0.90,
  HIGH: 0.75,
  MEDIUM: 0.50,
  LOW: 0.0,
};

export function getSeverity(confidence) {
  if (confidence >= SEVERITY_THRESHOLDS.CRITICAL) return 'CRITICAL';
  if (confidence >= SEVERITY_THRESHOLDS.HIGH) return 'HIGH';
  if (confidence >= SEVERITY_THRESHOLDS.MEDIUM) return 'MEDIUM';
  return 'LOW';
}

// ---- Hazard Types ----
export const HAZARD_TYPES = [
  'Wildlife Intrusion',
  'Vehicle on Tracks',
  'Trespasser',
  'Obstruction',
];

export const HAZARD_EMOJIS = {
  'Wildlife Intrusion': '🐘',
  'Vehicle on Tracks': '🚗',
  'Trespasser': '🚶',
  'Obstruction': '🪨',
  'Unknown Hazard': '⚠️',
};

export const SEVERITY_COLORS = {
  CRITICAL: '#ef4444',
  HIGH: '#f59e0b',
  MEDIUM: '#3b82f6',
  LOW: '#10b981',
};

// ---- Scenario Definitions ----
export const SCENARIOS = {
  elephant: {
    name: 'Elephant Crossing',
    description: 'Herd of elephants detected crossing tracks near Habarana corridor.',
    hazardType: 'Wildlife Intrusion',
    location: { lat: 7.9833, lng: 80.7500, name: 'Near Habarana - Elephant Corridor' },
    radar: { distance_m: 150.5, velocity_kmph: 5.2, rcs: 25.3, num_detections: 3, confidence: 0.92 },
    thermal: { detected_life: true, temperature_c: 38.0, life_count: 3, confidence: 0.95 },
    rgb: { object_class: 'elephant', confidence: 0.98, detection_count: 2 },
  },
  vehicle: {
    name: 'Vehicle on Tracks',
    description: 'Truck detected stationary on level crossing near Rambukkana.',
    hazardType: 'Vehicle on Tracks',
    location: { lat: 7.3256, lng: 80.3964, name: 'Rambukkana Level Crossing' },
    radar: { distance_m: 85.0, velocity_kmph: 0, rcs: 40.2, num_detections: 1, confidence: 0.96 },
    thermal: { detected_life: false, temperature_c: 45.0, life_count: 0, confidence: 0.30 },
    rgb: { object_class: 'truck', confidence: 0.91, detection_count: 1 },
  },
  trespasser: {
    name: 'Trespasser',
    description: 'Single person detected walking along tracks near Peradeniya.',
    hazardType: 'Trespasser',
    location: { lat: 7.2649, lng: 80.5952, name: 'Peradeniya Junction - Track Section B' },
    radar: { distance_m: 200.0, velocity_kmph: 4.5, rcs: 3.2, num_detections: 1, confidence: 0.70 },
    thermal: { detected_life: true, temperature_c: 37.2, life_count: 1, confidence: 0.88 },
    rgb: { object_class: 'person', confidence: 0.90, detection_count: 1 },
  },
  false_alarm: {
    name: 'False Alarm Test',
    description: 'Shadow on RGB camera — fusion should reject this as a false positive.',
    hazardType: 'Unknown Hazard',
    location: { lat: 7.0739, lng: 80.0995, name: 'Near Veyangoda Station' },
    radar: { distance_m: 0, velocity_kmph: 0, rcs: 0.5, num_detections: 0, confidence: 0.05 },
    thermal: { detected_life: false, temperature_c: 28.0, life_count: 0, confidence: 0.08 },
    rgb: { object_class: 'shadow', confidence: 0.35, detection_count: 1 },
  },
};

// ---- Demo Seed Alerts ----
export const SEED_ALERTS = [
  {
    id: crypto.randomUUID(),
    created_at: new Date(Date.now() - 3600000).toISOString(),
    hazard_type: 'Wildlife Intrusion',
    description: 'Herd of 3 elephants detected crossing tracks. Radar confirmed multiple large moving objects. Thermal confirmed biological entities. RGB identified as Asian elephants.',
    latitude: 7.9833, longitude: 80.7500,
    location_name: 'Near Habarana - Elephant Corridor',
    confidence_score: 0.97, severity: 'CRITICAL',
    sensor_sources: ['radar', 'thermal', 'rgb'],
    radar_confidence: 0.92, thermal_confidence: 0.95, rgb_confidence: 0.98,
    is_resolved: false, resolved_at: null,
    scenario_name: 'elephant_crossing',
  },
  {
    id: crypto.randomUUID(),
    created_at: new Date(Date.now() - 7200000).toISOString(),
    hazard_type: 'Vehicle on Tracks',
    description: 'Truck detected stationary on level crossing. Radar confirmed metallic object with zero velocity.',
    latitude: 7.3256, longitude: 80.3964,
    location_name: 'Rambukkana Level Crossing',
    confidence_score: 0.94, severity: 'CRITICAL',
    sensor_sources: ['radar', 'rgb'],
    radar_confidence: 0.96, thermal_confidence: null, rgb_confidence: 0.91,
    is_resolved: false, resolved_at: null,
    scenario_name: 'vehicle_crossing',
  },
  {
    id: crypto.randomUUID(),
    created_at: new Date(Date.now() - 10800000).toISOString(),
    hazard_type: 'Trespasser',
    description: 'Single person detected walking along tracks. Thermal confirmed human heat signature.',
    latitude: 7.2649, longitude: 80.5952,
    location_name: 'Peradeniya Junction - Track Section B',
    confidence_score: 0.89, severity: 'HIGH',
    sensor_sources: ['thermal', 'rgb'],
    radar_confidence: null, thermal_confidence: 0.88, rgb_confidence: 0.90,
    is_resolved: false, resolved_at: null,
    scenario_name: 'trespasser_walking',
  },
  {
    id: crypto.randomUUID(),
    created_at: new Date(Date.now() - 14400000).toISOString(),
    hazard_type: 'Vehicle on Tracks',
    description: 'Three-wheeler stopped on level crossing. Alert resolved — vehicle moved after warning.',
    latitude: 7.2906, longitude: 80.6337,
    location_name: 'Kandy Station Approach',
    confidence_score: 0.91, severity: 'MEDIUM',
    sensor_sources: ['radar', 'rgb'],
    radar_confidence: 0.89, thermal_confidence: null, rgb_confidence: 0.93,
    is_resolved: true, resolved_at: new Date(Date.now() - 12600000).toISOString(),
    scenario_name: 'vehicle_resolved',
  },
  {
    id: crypto.randomUUID(),
    created_at: new Date(Date.now() - 18000000).toISOString(),
    hazard_type: 'Obstruction',
    description: 'Fallen tree branch detected on track. Radar shows stationary object. RGB confirms vegetation debris.',
    latitude: 6.9000, longitude: 80.1000,
    location_name: 'Between Veyangoda and Mirigama',
    confidence_score: 0.86, severity: 'HIGH',
    sensor_sources: ['radar', 'rgb'],
    radar_confidence: 0.90, thermal_confidence: 0.10, rgb_confidence: 0.82,
    is_resolved: false, resolved_at: null,
    scenario_name: 'obstruction_tree',
  },
];
