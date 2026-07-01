/**
 * RailGuard SL — Software Simulator (Node.js)
 * Simulates sensor pipeline and pushes to Supabase.
 * 
 * Usage:
 *   node simulator_server.js
 *   node simulator_server.js --url YOUR_URL --key YOUR_KEY
 */

const args = process.argv.slice(2);
const getArg = (n, d='') => { const i = args.indexOf(`--${n}`); return (i>=0 && args[i+1]) ? args[i+1] : d; };

const SUPABASE_URL = getArg('url');
const SUPABASE_KEY = getArg('key');
const INTERVAL = parseInt(getArg('interval', '15000'));

const LOCATIONS = [
  { lat: 7.9833, lng: 80.7500, name: 'Habarana — Elephant Corridor' },
  { lat: 7.3256, lng: 80.3964, name: 'Rambukkana Level Crossing' },
  { lat: 7.2649, lng: 80.5952, name: 'Peradeniya Junction — Track B' },
  { lat: 7.2906, lng: 80.6337, name: 'Kandy Station Approach' },
  { lat: 7.0739, lng: 80.0995, name: 'Veyangoda Station Area' },
  { lat: 6.9344, lng: 79.8503, name: 'Colombo Fort Railway Yard' },
  { lat: 8.3114, lng: 80.4037, name: 'Anuradhapura Ancient City Line' },
];

const SCENARIOS = [
  {
    name: 'Elephant Crossing', type: 'Wildlife Intrusion',
    radar: () => ({ distance_m: 80+Math.random()*200, velocity_kmph: 3+Math.random()*8, rcs: 18+Math.random()*15, confidence: 0.82+Math.random()*0.15 }),
    thermal: () => ({ detected_life: true, temperature_c: 36+Math.random()*3, life_count: 1+Math.floor(Math.random()*4), confidence: 0.85+Math.random()*0.13 }),
    rgb: () => ({ object_class: 'elephant', confidence: 0.88+Math.random()*0.11 }),
    desc: 'Elephant herd detected crossing tracks. Multiple sensors confirm large animals.',
  },
  {
    name: 'Vehicle Stalled', type: 'Vehicle on Tracks',
    radar: () => ({ distance_m: 30+Math.random()*100, velocity_kmph: Math.random()*2, rcs: 30+Math.random()*20, confidence: 0.90+Math.random()*0.08 }),
    thermal: () => ({ detected_life: false, temperature_c: 40+Math.random()*15, life_count: 0, confidence: 0.20+Math.random()*0.30 }),
    rgb: () => ({ object_class: ['truck','car','bus'][Math.floor(Math.random()*3)], confidence: 0.85+Math.random()*0.13 }),
    desc: 'Vehicle detected stationary on level crossing. Radar confirms metallic object.',
  },
  {
    name: 'Trespasser Walking', type: 'Trespasser',
    radar: () => ({ distance_m: 100+Math.random()*200, velocity_kmph: 3+Math.random()*5, rcs: 2+Math.random()*4, confidence: 0.60+Math.random()*0.25 }),
    thermal: () => ({ detected_life: true, temperature_c: 36+Math.random()*2, life_count: 1, confidence: 0.80+Math.random()*0.15 }),
    rgb: () => ({ object_class: 'person', confidence: 0.82+Math.random()*0.16 }),
    desc: 'Unauthorized person detected on tracks. Thermal confirms human heat signature.',
  },
  {
    name: 'Track Obstruction', type: 'Obstruction',
    radar: () => ({ distance_m: 50+Math.random()*150, velocity_kmph: 0, rcs: 5+Math.random()*10, confidence: 0.70+Math.random()*0.20 }),
    thermal: () => ({ detected_life: false, temperature_c: 25+Math.random()*5, life_count: 0, confidence: 0.10+Math.random()*0.15 }),
    rgb: () => ({ object_class: ['tree','debris','rock'][Math.floor(Math.random()*3)], confidence: 0.70+Math.random()*0.20 }),
    desc: 'Stationary obstruction detected on track. RGB confirms debris/vegetation.',
  },
];

function getSeverity(c) { return c>=0.90?'CRITICAL':c>=0.75?'HIGH':c>=0.50?'MEDIUM':'LOW'; }

async function push(table, data) {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.log(`  [dry-run] ${table}:`, JSON.stringify(data).slice(0,100));
    return;
  }
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
      method: 'POST',
      headers: { 'apikey': SUPABASE_KEY, 'Authorization': `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' },
      body: JSON.stringify(data),
    });
    console.log(r.ok ? `  ✅ ${table}` : `  ❌ ${table}: ${await r.text()}`);
  } catch(e) { console.error(`  ❌ ${e.message}`); }
}

let cycle = 0;
async function run() {
  cycle++;
  const sc = SCENARIOS[Math.floor(Math.random()*SCENARIOS.length)];
  const loc = LOCATIONS[Math.floor(Math.random()*LOCATIONS.length)];
  const radar = sc.radar(), thermal = sc.thermal(), rgb = sc.rgb();
  
  const sensors = [];
  if (radar.confidence > 0.1) sensors.push('radar');
  if (thermal.confidence > 0.1) sensors.push('thermal');
  if (rgb.confidence > 0.1) sensors.push('rgb');
  const avg = sensors.reduce((s,k) => s+({radar:radar.confidence,thermal:thermal.confidence,rgb:rgb.confidence}[k]||0),0) / sensors.length;
  const conf = Math.min(1, avg + sensors.length * 0.05);
  const sev = getSeverity(conf);

  console.log(`\n━━━ #${cycle} | ${sc.name} @ ${loc.name} ━━━`);
  console.log(`  🎯 ${sc.type} | ${sev} | ${(conf*100).toFixed(1)}%`);

  const ts = new Date().toISOString();
  await push('simulated_sensor_readings', { sensor_type:'radar', timestamp:ts, payload:radar, distance_m:radar.distance_m, velocity_kmph:radar.velocity_kmph, detection_confidence:radar.confidence, latitude:loc.lat, longitude:loc.lng });
  await push('simulated_sensor_readings', { sensor_type:'thermal', timestamp:ts, payload:thermal, detected_life:thermal.detected_life, temperature_c:thermal.temperature_c, detection_confidence:thermal.confidence, latitude:loc.lat, longitude:loc.lng });
  await push('simulated_sensor_readings', { sensor_type:'rgb', timestamp:ts, payload:rgb, object_class:rgb.object_class, detection_confidence:rgb.confidence, latitude:loc.lat, longitude:loc.lng });

  if (conf >= 0.35) {
    await push('alerts', {
      hazard_type: sc.type, description: sc.desc,
      latitude: loc.lat, longitude: loc.lng, location_name: loc.name,
      confidence_score: Math.round(conf*10000)/10000, severity: sev,
      sensor_sources: sensors,
      radar_confidence: radar.confidence > 0.1 ? Math.round(radar.confidence*1000)/1000 : null,
      thermal_confidence: thermal.confidence > 0.1 ? Math.round(thermal.confidence*1000)/1000 : null,
      rgb_confidence: rgb.confidence > 0.1 ? Math.round(rgb.confidence*1000)/1000 : null,
      is_resolved: false, scenario_name: sc.name,
    });
  }
}

console.log('══════════════════════════════════════════');
console.log('  RailGuard SL — Software Simulator');
console.log('══════════════════════════════════════════');
console.log(`  Supabase: ${SUPABASE_URL || 'Not configured (dry-run)'}`);
console.log(`  Interval: ${INTERVAL/1000}s`);
console.log('══════════════════════════════════════════\n');

run().then(() => setInterval(() => run().catch(console.error), INTERVAL));
