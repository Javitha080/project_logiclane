-- ============================================================
-- Railway Hazard Detection System — Supabase Database Schema
-- ============================================================
-- Run this SQL in your Supabase SQL Editor after creating a project
-- at https://supabase.com
-- ============================================================

-- Enable PostGIS for geospatial support (optional, for advanced queries)
-- CREATE EXTENSION IF NOT EXISTS postgis;

-- ============================================================
-- Table: simulated_sensor_readings
-- Stores raw sensor data from Arduino/ESP32 or software simulator
-- ============================================================
CREATE TABLE IF NOT EXISTS simulated_sensor_readings (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sensor_type TEXT NOT NULL CHECK (sensor_type IN ('radar', 'thermal', 'rgb')),
  payload JSONB NOT NULL DEFAULT '{}',
  
  -- Extracted fields for quick querying
  distance_m FLOAT,
  velocity_kmph FLOAT,
  detected_life BOOLEAN,
  detection_confidence FLOAT,
  object_class TEXT,
  temperature_c FLOAT,
  
  -- Location
  latitude FLOAT NOT NULL DEFAULT 6.9271,
  longitude FLOAT NOT NULL DEFAULT 79.8612,
  
  -- Metadata
  session_id TEXT,
  scenario_name TEXT
);

-- Index for fast queries
CREATE INDEX IF NOT EXISTS idx_sensor_readings_timestamp ON simulated_sensor_readings(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_sensor_readings_type ON simulated_sensor_readings(sensor_type);
CREATE INDEX IF NOT EXISTS idx_sensor_readings_session ON simulated_sensor_readings(session_id);

-- ============================================================
-- Table: alerts
-- Stores confirmed hazard alerts after AI fusion processing
-- ============================================================
CREATE TABLE IF NOT EXISTS alerts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- Hazard details
  hazard_type TEXT NOT NULL CHECK (hazard_type IN (
    'Wildlife Intrusion',
    'Vehicle on Tracks',
    'Trespasser',
    'Obstruction',
    'Unknown Hazard'
  )),
  description TEXT,
  
  -- Location
  latitude FLOAT NOT NULL,
  longitude FLOAT NOT NULL,
  location_name TEXT, -- e.g., "Near Rambukkana Station"
  
  -- AI fusion results
  confidence_score FLOAT NOT NULL CHECK (confidence_score >= 0 AND confidence_score <= 1),
  severity TEXT NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  sensor_sources TEXT[] NOT NULL DEFAULT '{}', -- e.g., {'radar', 'thermal', 'rgb'}
  
  -- Fusion details
  radar_confidence FLOAT,
  thermal_confidence FLOAT,
  rgb_confidence FLOAT,
  fusion_method TEXT DEFAULT 'bayesian',
  
  -- Resolution
  is_resolved BOOLEAN DEFAULT FALSE,
  resolved_at TIMESTAMPTZ,
  resolved_by TEXT,
  resolution_notes TEXT,
  
  -- Metadata
  session_id TEXT,
  scenario_name TEXT
);

-- Index for fast queries
CREATE INDEX IF NOT EXISTS idx_alerts_created ON alerts(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_alerts_severity ON alerts(severity);
CREATE INDEX IF NOT EXISTS idx_alerts_resolved ON alerts(is_resolved);
CREATE INDEX IF NOT EXISTS idx_alerts_type ON alerts(hazard_type);

-- ============================================================
-- Table: system_status
-- Tracks sensor and system health
-- ============================================================
CREATE TABLE IF NOT EXISTS system_status (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  sensor_name TEXT NOT NULL,
  is_online BOOLEAN DEFAULT TRUE,
  last_reading_at TIMESTAMPTZ,
  readings_count INTEGER DEFAULT 0,
  error_count INTEGER DEFAULT 0,
  metadata JSONB DEFAULT '{}'
);

-- ============================================================
-- Enable Realtime on alerts table
-- ============================================================
ALTER PUBLICATION supabase_realtime ADD TABLE alerts;
ALTER PUBLICATION supabase_realtime ADD TABLE simulated_sensor_readings;

-- ============================================================
-- Row-Level Security (RLS)
-- ============================================================
ALTER TABLE simulated_sensor_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_status ENABLE ROW LEVEL SECURITY;

-- Allow anonymous read access (for the dashboard)
CREATE POLICY "Allow anonymous read sensor readings"
  ON simulated_sensor_readings FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Allow anonymous insert sensor readings"
  ON simulated_sensor_readings FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Allow anonymous read alerts"
  ON alerts FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Allow anonymous insert alerts"
  ON alerts FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Allow anonymous update alerts"
  ON alerts FOR UPDATE
  TO anon
  USING (true);

CREATE POLICY "Allow anonymous read system status"
  ON system_status FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Allow anonymous all system status"
  ON system_status FOR ALL
  TO anon
  USING (true);
