# 🚂 RailGuard SL — Intelligent Railway Hazard Detection System

> An end-to-end prototype for proactive railway safety in Sri Lanka using multi-sensor AI fusion.

[![License](https://img.shields.io/badge/license-MIT-blue.svg)]()
[![Node.js](https://img.shields.io/badge/node-%3E%3D18-green.svg)]()
[![Vite](https://img.shields.io/badge/vite-8.x-purple.svg)]()

## 📋 Overview

RailGuard SL is an Intelligent Railway Hazard Detection System that combines:
- **mmWave Radar** (Arduino simulation) for object detection
- **Thermal Camera** for biological life detection
- **RGB Camera** (ESP32-CAM / webcam) with YOLOv8 object recognition
- **Bayesian AI Fusion Pipeline** that combines multi-sensor data for accurate threat classification
- **Real-time Web Dashboard** with live monitoring, alerts, and analytics
- **Supabase** cloud backend for data persistence and realtime updates

### Hazard Types Detected
| Type | Example | Sensors |
|------|---------|---------|
| 🐘 Wildlife Intrusion | Elephants crossing tracks | Radar + Thermal + RGB |
| 🚗 Vehicle on Tracks | Truck at level crossing | Radar + RGB |
| 🚶 Trespasser | Person walking on tracks | Thermal + RGB |
| 🪨 Obstruction | Fallen tree on rail | Radar + RGB |

---

## 🏗️ Architecture

```
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│   Arduino    │    │  ESP32-CAM   │    │  Laptop/PC   │
│ Radar Sim    │    │  RGB Stream  │    │  Edge AI     │
│ (Button=     │    │  (WiFi       │    │  YOLOv8      │
│  Motion)     │    │   MJPEG)     │    │  Detection   │
└──────┬───────┘    └──────┬───────┘    └──────┬───────┘
       │ Serial            │ HTTP              │
       └───────────────────┼──────────────────┘
                           │
                    ┌──────▼───────┐
                    │  Supabase    │
                    │  PostgreSQL  │
                    │  + Realtime  │
                    └──────┬───────┘
                           │
                    ┌──────▼───────┐
                    │  Web         │
                    │  Dashboard   │
                    │  (Vite+JS)   │
                    └──────────────┘
```

---

## 🚀 Quick Start

### 1. Dashboard (Web App)

```bash
cd dashboard
npm install
npm run dev
```

Open **http://localhost:5173** in your browser. The dashboard runs in **Demo Mode** automatically with simulated data.

### 2. Supabase Setup (Optional — for persistent data)

1. Go to [supabase.com](https://supabase.com) and create a free project
2. Open **SQL Editor** and run the contents of `supabase/schema.sql`
3. Run `supabase/seed.sql` for sample data
4. Copy your **Project URL** and **anon key** from Settings → API
5. In the dashboard, click ⚙️ Settings and paste your URL + key

### 3. Software Simulator (Optional — demo without hardware)

```bash
cd dashboard
node simulator_server.js --url YOUR_SUPABASE_URL --key YOUR_ANON_KEY
```

This generates realistic sensor data every 15 seconds and pushes to Supabase.

### 4. Edge AI with YOLOv8 (Optional — real camera detection)

```bash
cd edge_ai
pip install -r requirements.txt
python yolo_node.py                    # Laptop webcam
python yolo_node.py --source "http://ESP32_IP/stream"  # ESP32-CAM
python yolo_node.py --arduino COM3     # With Arduino radar
```

### 5. Arduino Radar Simulator (Optional)

1. Open `hardware/arduino_radar_sim/arduino_radar_sim.ino` in Arduino IDE
2. Upload to Arduino board
3. Connect button between Pin 2 and GND
4. Press button = "Motion Detected" event

### 6. ESP32-CAM Streaming (Optional)

1. Open `hardware/esp32_cam_stream/esp32_cam_stream.ino` in Arduino IDE
2. Set your WiFi SSID and password
3. Upload to ESP32-CAM
4. Note the IP address from Serial Monitor
5. Use that IP in the Edge AI node

---

## 📁 Project Structure

```
project_logiclane/
├── dashboard/                  # Web Dashboard (Vite + Vanilla JS)
│   ├── index.html              # Main HTML with all 4 views
│   ├── vite.config.js          # Vite configuration
│   ├── package.json            # Dependencies
│   ├── simulator_server.js     # Node.js software simulator
│   └── src/
│       ├── css/index.css       # Complete design system (1098 lines)
│       └── js/
│           ├── main.js         # App bootstrapper + navigation
│           ├── config.js       # Stations, scenarios, constants
│           ├── utils.js        # DOM helpers, formatters, UUID
│           ├── map.js          # Leaflet map with railway lines
│           ├── alerts.js       # Alert system (store, UI, filters)
│           ├── sensors.js      # Sensor cards with canvas gauges
│           ├── fusion.js       # Bayesian AI fusion pipeline
│           ├── simulator.js    # Simulation engine (4 scenarios)
│           ├── analytics.js    # Canvas 2D charts
│           ├── supabase.js     # Supabase client + realtime
│           └── toast.js        # Toast notification system
├── supabase/
│   ├── schema.sql              # Database schema + RLS policies
│   └── seed.sql                # Sample data
├── hardware/
│   ├── arduino_radar_sim/      # Arduino radar button simulator
│   └── esp32_cam_stream/       # ESP32-CAM MJPEG streaming
├── edge_ai/
│   ├── yolo_node.py            # YOLOv8 detection + stream server
│   └── requirements.txt        # Python dependencies
└── README.md                   # This file
```

---

## 🎮 Dashboard Features

| View | Description |
|------|-------------|
| **Dashboard** | Stats cards, live Leaflet map with alert markers, alert feed, sensor cards with gauges, live video feed |
| **Alerts** | Full alert history with severity/type filters, resolve buttons, map navigation |
| **Sensors** | Detailed sensor status for Radar, Thermal, RGB camera + AI Fusion Engine stats |
| **Analytics** | Donut chart (hazard distribution), bar chart (7-day timeline), histogram (confidence), sensor contribution |

### Keyboard Shortcuts
- `1` — Dashboard view
- `2` — Alerts view
- `3` — Sensors view
- `4` — Analytics view
- `Esc` — Close modals

---

## 🧠 AI Fusion Pipeline

The system uses **Bayesian inference** for multi-sensor fusion:

```
P(Hazard | SensorData) = P(SensorData | Hazard) × P(Hazard) / P(SensorData)
```

- **Prior Probabilities**: Based on Sri Lankan railway statistics
- **Likelihood Functions**: Sensor-specific probability models
- **False Alarm Rejection**: 3-rule system (low confidence, single-sensor, shadow detection)
- **Sensor Bonus**: Multi-sensor agreement boosts confidence (+5% per sensor)

---

## 🔧 Tech Stack

| Component | Technology |
|-----------|-----------|
| Frontend | Vanilla JavaScript (ES Modules) |
| Bundler | Vite 8.x |
| Map | Leaflet + CARTO Dark Tiles |
| Charts | Canvas 2D API (no Chart.js dependency) |
| Styling | Custom CSS with glassmorphism design |
| Backend | Supabase (PostgreSQL + Realtime) |
| AI Model | YOLOv8 Nano (ultralytics) |
| Hardware | Arduino, ESP32-CAM |
| Fonts | Inter, JetBrains Mono |

---

## 📄 License

This project is part of an academic research prototype for railway safety in Sri Lanka.
