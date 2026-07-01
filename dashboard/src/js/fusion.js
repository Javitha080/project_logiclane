// ============================================================
// RailGuard SL — Bayesian AI Fusion Pipeline (Simulated)
// ============================================================

import { getSeverity, HAZARD_TYPES } from './config.js';

/**
 * Prior probabilities for each hazard type.
 * Based on Sri Lankan railway statistics:
 * - Wildlife intrusion is most common (elephants, cattle)
 * - Vehicle on tracks at level crossings
 * - Trespasser (pedestrians on tracks)
 * - Obstruction (fallen trees, debris)
 */
const PRIORS = {
  'Wildlife Intrusion': 0.35,
  'Vehicle on Tracks': 0.25,
  'Trespasser': 0.25,
  'Obstruction': 0.15,
};

/**
 * Likelihood functions for each sensor given hazard type.
 * P(sensor_detection | hazard_type)
 */
const LIKELIHOODS = {
  radar: {
    'Wildlife Intrusion': (data) => {
      // Large RCS + slow speed = likely animal
      const rcs = data.rcs || 0;
      const vel = data.velocity_kmph || 0;
      if (rcs > 15 && vel < 20) return 0.85;
      if (rcs > 5) return 0.6;
      return 0.2;
    },
    'Vehicle on Tracks': (data) => {
      // Very large RCS + possibly stationary
      const rcs = data.rcs || 0;
      if (rcs > 30) return 0.9;
      if (rcs > 15) return 0.7;
      return 0.3;
    },
    'Trespasser': (data) => {
      // Small RCS + walking speed
      const rcs = data.rcs || 0;
      const vel = data.velocity_kmph || 0;
      if (rcs < 5 && vel > 0 && vel < 10) return 0.75;
      if (rcs < 10) return 0.5;
      return 0.2;
    },
    'Obstruction': (data) => {
      // Stationary object
      const vel = data.velocity_kmph || 0;
      if (vel === 0 && (data.rcs || 0) > 3) return 0.8;
      return 0.3;
    },
  },
  thermal: {
    'Wildlife Intrusion': (data) => {
      // Life detected + warm body
      if (data.detected_life && data.temperature_c > 35) return 0.9;
      if (data.detected_life) return 0.7;
      return 0.1;
    },
    'Vehicle on Tracks': (data) => {
      // Vehicles can have warm engines but usually no "life"
      if (!data.detected_life && data.temperature_c > 40) return 0.6;
      return 0.2;
    },
    'Trespasser': (data) => {
      // Human body temperature ~37°C
      if (data.detected_life && data.temperature_c > 35 && data.temperature_c < 40) return 0.85;
      if (data.detected_life) return 0.6;
      return 0.1;
    },
    'Obstruction': (data) => {
      // No life, ambient temp
      if (!data.detected_life) return 0.7;
      return 0.15;
    },
  },
  rgb: {
    'Wildlife Intrusion': (data) => {
      const cls = (data.object_class || '').toLowerCase();
      if (['elephant', 'deer', 'cow', 'buffalo', 'animal'].includes(cls)) return 0.95;
      return 0.1;
    },
    'Vehicle on Tracks': (data) => {
      const cls = (data.object_class || '').toLowerCase();
      if (['truck', 'car', 'vehicle', 'three-wheeler', 'bus', 'tractor'].includes(cls)) return 0.95;
      return 0.1;
    },
    'Trespasser': (data) => {
      const cls = (data.object_class || '').toLowerCase();
      if (['person', 'human', 'pedestrian'].includes(cls)) return 0.9;
      return 0.1;
    },
    'Obstruction': (data) => {
      const cls = (data.object_class || '').toLowerCase();
      if (['tree', 'branch', 'rock', 'debris', 'boulder'].includes(cls)) return 0.85;
      if (cls === 'shadow' || cls === 'unknown') return 0.2;
      return 0.15;
    },
  },
};

/**
 * Compute Bayesian posterior for each hazard type given sensor data.
 * 
 * P(H|D) = P(D|H) * P(H) / P(D)
 * Where P(D) = Σ P(D|Hi) * P(Hi) for all Hi
 *
 * @param {object} sensorData - { radar: {...}, thermal: {...}, rgb: {...} }
 * @returns {object[]} Sorted array of { hazardType, posterior }
 */
function computePosteriors(sensorData) {
  const activeSensors = Object.keys(sensorData).filter(k => sensorData[k] != null);
  
  if (activeSensors.length === 0) {
    return HAZARD_TYPES.map(h => ({ hazardType: h, posterior: 0 }));
  }

  // Compute joint likelihoods for each hazard type
  const posteriors = {};
  let evidence = 0; // normalization constant P(D)

  for (const hazard of HAZARD_TYPES) {
    let jointLikelihood = PRIORS[hazard];

    for (const sensor of activeSensors) {
      const likelihoodFn = LIKELIHOODS[sensor]?.[hazard];
      if (likelihoodFn) {
        jointLikelihood *= likelihoodFn(sensorData[sensor]);
      }
    }

    posteriors[hazard] = jointLikelihood;
    evidence += jointLikelihood;
  }

  // Normalize
  const result = [];
  for (const hazard of HAZARD_TYPES) {
    result.push({
      hazardType: hazard,
      posterior: evidence > 0 ? posteriors[hazard] / evidence : 0,
    });
  }

  // Sort by posterior descending
  result.sort((a, b) => b.posterior - a.posterior);
  return result;
}

/**
 * Multi-sensor fusion: combine radar, thermal, and RGB data.
 * Returns the final alert decision.
 *
 * @param {object} radarData - Radar sensor data
 * @param {object} thermalData - Thermal sensor data
 * @param {object} rgbData - RGB camera data
 * @returns {object} { hazardType, confidence, severity, sensorSources, posteriors, isRejected, rejectionReason }
 */
export function fuseReadings(radarData, thermalData, rgbData) {
  const sensorData = {};
  const sensorSources = [];
  const sensorConfidences = {};

  // Determine which sensors have meaningful data
  if (radarData && radarData.confidence > 0.1) {
    sensorData.radar = radarData;
    sensorSources.push('radar');
    sensorConfidences.radar = radarData.confidence;
  }
  if (thermalData && thermalData.confidence > 0.1) {
    sensorData.thermal = thermalData;
    sensorSources.push('thermal');
    sensorConfidences.thermal = thermalData.confidence;
  }
  if (rgbData && rgbData.confidence > 0.1) {
    sensorData.rgb = rgbData;
    sensorSources.push('rgb');
    sensorConfidences.rgb = rgbData.confidence;
  }

  // Compute posteriors
  const posteriors = computePosteriors(sensorData);
  const topResult = posteriors[0];

  // Compute overall confidence as weighted average
  // Weight = individual sensor confidence × posterior support
  let weightedSum = 0;
  let weightTotal = 0;
  for (const sensor of sensorSources) {
    const conf = sensorConfidences[sensor] || 0;
    weightedSum += conf;
    weightTotal += 1;
  }
  const avgSensorConf = weightTotal > 0 ? weightedSum / weightTotal : 0;

  // Final confidence = posterior × average sensor confidence
  // Boost for multi-sensor agreement
  const sensorBonus = Math.min(sensorSources.length * 0.05, 0.15);
  const confidence = Math.min(1, topResult.posterior * avgSensorConf + sensorBonus);

  // ---- False Alarm Rejection Logic ----
  let isRejected = false;
  let rejectionReason = '';

  // Rule 1: Very low overall confidence
  if (confidence < 0.35) {
    isRejected = true;
    rejectionReason = `Confidence too low (${(confidence * 100).toFixed(1)}% < 35% threshold)`;
  }

  // Rule 2: Only one sensor with low confidence
  if (sensorSources.length === 1 && avgSensorConf < 0.5) {
    isRejected = true;
    rejectionReason = `Single sensor (${sensorSources[0]}) with low confidence — requires multi-sensor confirmation`;
  }

  // Rule 3: RGB only detects shadow/unknown with no other sensor backup
  if (sensorSources.length === 1 && sensorSources[0] === 'rgb') {
    const cls = (rgbData?.object_class || '').toLowerCase();
    if (['shadow', 'unknown', ''].includes(cls)) {
      isRejected = true;
      rejectionReason = `RGB detected "${cls}" with no corroborating sensor data — likely false positive`;
    }
  }

  const severity = getSeverity(confidence);

  return {
    hazardType: topResult.hazardType,
    confidence,
    severity,
    sensorSources,
    sensorConfidences,
    posteriors,
    isRejected,
    rejectionReason,
    radarConfidence: sensorConfidences.radar || null,
    thermalConfidence: sensorConfidences.thermal || null,
    rgbConfidence: sensorConfidences.rgb || null,
  };
}

// Track fusion stats
let fusionCount = 0;
let totalConfidence = 0;
let falseAlarmCount = 0;

export function recordFusion(result) {
  fusionCount++;
  totalConfidence += result.confidence;
  if (result.isRejected) falseAlarmCount++;
}

export function getFusionStats() {
  return {
    count: fusionCount,
    avgConfidence: fusionCount > 0 ? totalConfidence / fusionCount : 0,
    falseAlarms: falseAlarmCount,
  };
}
