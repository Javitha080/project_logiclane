// ============================================================
// RailGuard SL — Supabase Client & Realtime
// ============================================================

import { createClient } from '@supabase/supabase-js';
import { getSupabaseConfig, isSupabaseConfigured } from './config.js';

let supabase = null;
let realtimeChannel = null;

/**
 * Initialize or re-initialize the Supabase client.
 * Returns null if not configured.
 */
export function initSupabase() {
  if (!isSupabaseConfigured()) {
    supabase = null;
    return null;
  }
  const { url, key } = getSupabaseConfig();
  supabase = createClient(url, key);
  return supabase;
}

/**
 * Get the current Supabase client (may be null in demo mode).
 */
export function getClient() {
  return supabase;
}

// ---- Alerts ----

/**
 * Fetch all alerts, ordered by created_at desc.
 */
export async function fetchAlerts(limit = 50) {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('alerts')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) { console.error('[Supabase] fetchAlerts error:', error); return []; }
  return data || [];
}

/**
 * Insert a new alert.
 */
export async function insertAlert(alert) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('alerts')
    .insert([alert])
    .select()
    .single();
  if (error) { console.error('[Supabase] insertAlert error:', error); return null; }
  return data;
}

/**
 * Update an alert (e.g., resolve it).
 */
export async function updateAlert(id, fields) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('alerts')
    .update(fields)
    .eq('id', id)
    .select()
    .single();
  if (error) { console.error('[Supabase] updateAlert error:', error); return null; }
  return data;
}

// ---- Sensor Readings ----

/**
 * Fetch recent sensor readings.
 */
export async function fetchSensorReadings(limit = 20) {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('simulated_sensor_readings')
    .select('*')
    .order('timestamp', { ascending: false })
    .limit(limit);
  if (error) { console.error('[Supabase] fetchSensorReadings error:', error); return []; }
  return data || [];
}

/**
 * Insert a new sensor reading.
 */
export async function insertSensorReading(reading) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('simulated_sensor_readings')
    .insert([reading])
    .select()
    .single();
  if (error) { console.error('[Supabase] insertSensorReading error:', error); return null; }
  return data;
}

// ---- Realtime Subscriptions ----

/**
 * Subscribe to realtime alert inserts.
 * @param {function} onInsert - Called with the new alert row
 * @param {function} onUpdate - Called with the updated alert row
 */
export function subscribeAlerts(onInsert, onUpdate) {
  if (!supabase) return null;

  // Unsubscribe previous
  if (realtimeChannel) {
    supabase.removeChannel(realtimeChannel);
  }

  realtimeChannel = supabase
    .channel('alerts-realtime')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'alerts' }, (payload) => {
      if (onInsert) onInsert(payload.new);
    })
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'alerts' }, (payload) => {
      if (onUpdate) onUpdate(payload.new);
    })
    .subscribe((status) => {
      console.log('[Supabase] Realtime status:', status);
    });

  return realtimeChannel;
}

/**
 * Unsubscribe from realtime.
 */
export function unsubscribeAll() {
  if (supabase && realtimeChannel) {
    supabase.removeChannel(realtimeChannel);
    realtimeChannel = null;
  }
}

/**
 * Test the connection by fetching 1 alert.
 * Returns true if connection works.
 */
export async function testConnection() {
  if (!supabase) return false;
  try {
    const { error } = await supabase.from('alerts').select('id').limit(1);
    return !error;
  } catch {
    return false;
  }
}
