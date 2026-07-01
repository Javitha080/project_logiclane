-- ============================================================
-- Railway Hazard Detection System — Seed Data
-- Realistic demo data along Sri Lankan railway corridors
-- ============================================================

-- Sri Lankan Railway Coordinates Reference:
-- Colombo Fort Station: 6.9344, 79.8503
-- Kandy Station: 7.2906, 80.6337
-- Rambukkana Station: 7.3256, 80.3964
-- Matara Station: 5.9485, 80.5350
-- Galle Station: 6.0329, 80.2168
-- Peradeniya Junction: 7.2649, 80.5952
-- Kadugannawa: 7.2543, 80.5203

-- ============================================================
-- Seed: Sample Alerts (Demo data)
-- ============================================================
INSERT INTO alerts (hazard_type, description, latitude, longitude, location_name, confidence_score, severity, sensor_sources, radar_confidence, thermal_confidence, rgb_confidence, scenario_name) VALUES

-- Elephant crossing near Habarana (known elephant corridor)
('Wildlife Intrusion', 'Herd of 3 elephants detected crossing tracks. Radar confirmed multiple large moving objects. Thermal confirmed biological entities. RGB identified as Asian elephants.', 7.9833, 80.7500, 'Near Habarana - Elephant Corridor', 0.97, 'CRITICAL', ARRAY['radar', 'thermal', 'rgb'], 0.92, 0.95, 0.98, 'elephant_crossing'),

-- Vehicle at level crossing near Rambukkana
('Vehicle on Tracks', 'Truck detected stationary on level crossing. Radar confirmed metallic object with zero velocity. RGB identified as heavy goods vehicle blocking both tracks.', 7.3256, 80.3964, 'Rambukkana Level Crossing', 0.94, 'CRITICAL', ARRAY['radar', 'rgb'], 0.96, NULL, 0.91, 'vehicle_crossing'),

-- Trespasser near Peradeniya
('Trespasser', 'Single person detected walking along tracks. Thermal confirmed human heat signature. RGB confirmed pedestrian with backpack.', 7.2649, 80.5952, 'Peradeniya Junction - Track Section B', 0.89, 'HIGH', ARRAY['thermal', 'rgb'], NULL, 0.88, 0.90, 'trespasser_walking'),

-- Wildlife near Galle line
('Wildlife Intrusion', 'Large animal detected near track boundary. Radar shows slow-moving object. Thermal confirms warm body. RGB classification uncertain due to vegetation cover.', 6.1500, 80.3500, 'Between Hikkaduwa and Galle', 0.82, 'HIGH', ARRAY['radar', 'thermal'], 0.85, 0.88, 0.45, 'wildlife_boundary'),

-- Resolved alert
('Vehicle on Tracks', 'Three-wheeler stopped on level crossing. Alert resolved - vehicle moved after warning.', 7.2906, 80.6337, 'Kandy Station Approach', 0.91, 'MEDIUM', ARRAY['radar', 'rgb'], 0.89, NULL, 0.93, 'vehicle_resolved'),

-- Obstruction
('Obstruction', 'Fallen tree branch detected on track. Radar shows stationary object. No thermal signature. RGB confirms vegetation debris.', 6.9000, 80.1000, 'Between Veyangoda and Mirigama', 0.86, 'HIGH', ARRAY['radar', 'rgb'], 0.90, 0.10, 0.82, 'obstruction_tree');

-- Mark one alert as resolved
UPDATE alerts SET is_resolved = TRUE, resolved_at = NOW() - INTERVAL '2 hours', resolved_by = 'Control Room Operator', resolution_notes = 'Vehicle cleared after horn warning. Track confirmed clear.' WHERE scenario_name = 'vehicle_resolved';

-- ============================================================
-- Seed: Sample Sensor Readings
-- ============================================================
INSERT INTO simulated_sensor_readings (sensor_type, payload, distance_m, velocity_kmph, latitude, longitude, scenario_name) VALUES
('radar', '{"objects": [{"distance_m": 150.5, "velocity_kmph": 5.2, "rcs": 25.3, "azimuth_deg": 2.1}], "num_detections": 1}', 150.5, 5.2, 7.9833, 80.7500, 'elephant_crossing'),
('radar', '{"objects": [{"distance_m": 120.3, "velocity_kmph": 4.8, "rcs": 24.1, "azimuth_deg": 1.8}, {"distance_m": 122.1, "velocity_kmph": 5.0, "rcs": 22.7, "azimuth_deg": 3.2}], "num_detections": 2}', 120.3, 4.8, 7.9833, 80.7500, 'elephant_crossing');

INSERT INTO simulated_sensor_readings (sensor_type, payload, detected_life, temperature_c, latitude, longitude, scenario_name) VALUES
('thermal', '{"grid": [[36.5, 37.1, 36.8], [37.2, 38.0, 37.5]], "max_temp_c": 38.0, "detected_life": true, "life_count": 3}', TRUE, 38.0, 7.9833, 80.7500, 'elephant_crossing');

INSERT INTO simulated_sensor_readings (sensor_type, payload, detection_confidence, object_class, latitude, longitude, scenario_name) VALUES
('rgb', '{"detections": [{"class": "elephant", "confidence": 0.98, "bbox": [120, 80, 340, 290]}, {"class": "elephant", "confidence": 0.95, "bbox": [380, 90, 560, 280]}], "image_id": "frame_00142"}', 0.98, 'elephant', 7.9833, 80.7500, 'elephant_crossing');

-- ============================================================
-- Seed: System Status
-- ============================================================
INSERT INTO system_status (sensor_name, is_online, last_reading_at, readings_count) VALUES
('mmWave Radar Unit 1', TRUE, NOW(), 1247),
('Thermal Camera Unit 1', TRUE, NOW(), 1245),
('RGB Camera (ESP32-CAM)', TRUE, NOW(), 1243),
('MQTT Broker', TRUE, NOW(), 3735),
('AI Fusion Engine', TRUE, NOW(), 415);
