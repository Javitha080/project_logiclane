"""
RailGuard SL — Edge AI Node (YOLOv8 Object Detection)

This script:
1. Captures video from ESP32-CAM, IP Webcam, or laptop webcam
2. Runs YOLOv8 inference to detect threats (people, vehicles, animals)
3. Reads Arduino serial data for simulated radar detection
4. Pushes sensor readings + alerts to Supabase
5. Serves annotated frames via HTTP for the dashboard live feed

Usage:
  python yolo_node.py                    # Use laptop webcam
  python yolo_node.py --source http://192.168.1.100/stream   # ESP32-CAM
  python yolo_node.py --source http://192.168.1.101:8080/video  # IP Webcam
  python yolo_node.py --arduino COM3     # Enable Arduino radar input
"""

import cv2
import requests
import json
import time
import sys
import argparse
import threading
import uuid
from http.server import HTTPServer, BaseHTTPRequestHandler
from datetime import datetime, timezone

# Try to import optional dependencies
try:
    import serial
    HAS_SERIAL = True
except ImportError:
    HAS_SERIAL = False
    print("[INFO] pyserial not installed. Arduino integration disabled.")

try:
    from ultralytics import YOLO
    HAS_YOLO = True
except ImportError:
    HAS_YOLO = False
    print("[WARNING] ultralytics not installed. Using simulated detection mode.")
    print("  Install: pip install ultralytics")

# ==========================================
# CONFIGURATION
# ==========================================

# Parse CLI arguments
parser = argparse.ArgumentParser(description='RailGuard SL Edge AI Node')
parser.add_argument('--source', default='0', help='Video source: 0 (webcam), URL (ESP32-CAM/IP Webcam)')
parser.add_argument('--arduino', default='', help='Arduino serial port (e.g., COM3)')
parser.add_argument('--supabase-url', default='', help='Supabase project URL')
parser.add_argument('--supabase-key', default='', help='Supabase anon key')
parser.add_argument('--stream-port', type=int, default=8888, help='HTTP stream port for dashboard')
parser.add_argument('--no-display', action='store_true', help='Run headless (no cv2 window)')
args = parser.parse_args()

# Video source
VIDEO_SOURCE = int(args.source) if args.source.isdigit() else args.source

# Supabase
SUPABASE_URL = args.supabase_url
SUPABASE_KEY = args.supabase_key

# Arduino
ARDUINO_PORT = args.arduino
ARDUINO_BAUD = 115200

# Stream port
STREAM_PORT = args.stream_port

# ==========================================
# GLOBALS
# ==========================================

latest_frame = None
latest_frame_lock = threading.Lock()
radar_motion_active = False
last_alert_time = 0
detection_stats = {"total_frames": 0, "threats_detected": 0, "alerts_pushed": 0}

# Threat class IDs from COCO dataset
# 0=person, 2=car, 3=motorcycle, 5=bus, 7=truck, 15=cat, 16=dog, 17=horse, 18=sheep, 19=cow, 20=elephant
THREAT_CLASSES = {
    0: "person",
    2: "car", 
    3: "motorcycle",
    5: "bus",
    7: "truck",
    15: "cat",
    16: "dog",
    17: "horse",
    18: "sheep",
    19: "cow",
    20: "elephant",
}

# Map COCO labels to our hazard types
LABEL_TO_HAZARD = {
    "person": "Trespasser",
    "car": "Vehicle on Tracks",
    "motorcycle": "Vehicle on Tracks",
    "bus": "Vehicle on Tracks",
    "truck": "Vehicle on Tracks",
    "cat": "Wildlife Intrusion",
    "dog": "Wildlife Intrusion",
    "horse": "Wildlife Intrusion",
    "sheep": "Wildlife Intrusion",
    "cow": "Wildlife Intrusion",
    "elephant": "Wildlife Intrusion",
}

# ==========================================
# SUPABASE FUNCTIONS
# ==========================================

def supabase_headers():
    return {
        "apikey": SUPABASE_KEY,
        "Authorization": f"Bearer {SUPABASE_KEY}",
        "Content-Type": "application/json",
        "Prefer": "return=minimal",
    }

def push_sensor_reading(sensor_type, payload, confidence=0.0, object_class=None, **kwargs):
    """Push a sensor reading to the simulated_sensor_readings table."""
    if not SUPABASE_URL or not SUPABASE_KEY:
        return

    data = {
        "sensor_type": sensor_type,
        "payload": json.dumps(payload),
        "detection_confidence": confidence,
        "object_class": object_class,
        "latitude": 7.2649,   # Default: Peradeniya Junction
        "longitude": 80.5952,
    }
    data.update(kwargs)

    try:
        resp = requests.post(
            f"{SUPABASE_URL}/rest/v1/simulated_sensor_readings",
            headers=supabase_headers(),
            json=data,
            timeout=3,
        )
        if resp.status_code == 201:
            print(f"  ✅ Sensor reading pushed: {sensor_type}")
        else:
            print(f"  ❌ Sensor push error ({resp.status_code}): {resp.text[:200]}")
    except Exception as e:
        print(f"  ❌ Network error: {e}")

def push_alert(hazard_type, description, confidence, severity, sensor_sources,
               rgb_confidence=None, radar_confidence=None, thermal_confidence=None,
               lat=7.2649, lng=80.5952, location_name="Edge AI Detection Zone"):
    """Push a confirmed alert to the alerts table."""
    if not SUPABASE_URL or not SUPABASE_KEY:
        return

    data = {
        "id": str(uuid.uuid4()),
        "hazard_type": hazard_type,
        "description": description,
        "latitude": lat,
        "longitude": lng,
        "location_name": location_name,
        "confidence_score": round(confidence, 4),
        "severity": severity,
        "sensor_sources": sensor_sources,
        "radar_confidence": radar_confidence,
        "thermal_confidence": thermal_confidence,
        "rgb_confidence": rgb_confidence,
        "is_resolved": False,
        "scenario_name": "edge_ai_live",
    }

    try:
        resp = requests.post(
            f"{SUPABASE_URL}/rest/v1/alerts",
            headers=supabase_headers(),
            json=data,
            timeout=3,
        )
        if resp.status_code == 201:
            detection_stats["alerts_pushed"] += 1
            print(f"  🚨 ALERT PUSHED: {hazard_type} ({severity}) — Confidence: {confidence:.1%}")
        else:
            print(f"  ❌ Alert push error ({resp.status_code}): {resp.text[:200]}")
    except Exception as e:
        print(f"  ❌ Network error: {e}")

def get_severity(confidence):
    """Map confidence to severity level."""
    if confidence >= 0.90:
        return "CRITICAL"
    elif confidence >= 0.75:
        return "HIGH"
    elif confidence >= 0.50:
        return "MEDIUM"
    return "LOW"

# ==========================================
# ARDUINO READER
# ==========================================

def read_arduino():
    """Background thread: read serial data from Arduino radar simulator."""
    global radar_motion_active
    if not ARDUINO_PORT or not HAS_SERIAL:
        return

    try:
        ser = serial.Serial(ARDUINO_PORT, ARDUINO_BAUD, timeout=1)
        print(f"✅ Connected to Arduino on {ARDUINO_PORT}")
        while True:
            if ser.in_waiting > 0:
                line = ser.readline().decode("utf-8", errors="ignore").strip()
                if line == "MOTION_DETECTED":
                    print("⚡ RADAR: Motion Detected!")
                    radar_motion_active = True

                    # Push radar sensor reading
                    push_sensor_reading(
                        sensor_type="radar",
                        payload={"event": "motion_detected", "source": "arduino_sim"},
                        confidence=0.85,
                        distance_m=100.0,
                        velocity_kmph=5.0,
                    )

                    time.sleep(2)
                    radar_motion_active = False
    except Exception as e:
        print(f"⚠️ Arduino error: {e}")

# ==========================================
# HTTP STREAM SERVER (for dashboard live feed)
# ==========================================

class StreamHandler(BaseHTTPRequestHandler):
    """Serve the latest annotated frame as MJPEG stream."""

    def do_GET(self):
        if self.path == "/stream":
            self.send_response(200)
            self.send_header("Content-Type", "multipart/x-mixed-replace; boundary=frame")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()

            while True:
                with latest_frame_lock:
                    frame = latest_frame
                if frame is not None:
                    _, jpeg = cv2.imencode(".jpg", frame, [cv2.IMWRITE_JPEG_QUALITY, 70])
                    self.wfile.write(b"--frame\r\n")
                    self.wfile.write(b"Content-Type: image/jpeg\r\n")
                    self.wfile.write(f"Content-Length: {len(jpeg)}\r\n\r\n".encode())
                    self.wfile.write(jpeg.tobytes())
                    self.wfile.write(b"\r\n")
                time.sleep(0.066)  # ~15 FPS

        elif self.path == "/status":
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            status = {
                "running": True,
                "source": str(VIDEO_SOURCE),
                "radar_active": radar_motion_active,
                "stats": detection_stats,
            }
            self.wfile.write(json.dumps(status).encode())

        else:
            self.send_response(404)
            self.end_headers()

    def log_message(self, format, *args):
        pass  # Suppress HTTP logs

def start_stream_server():
    server = HTTPServer(("0.0.0.0", STREAM_PORT), StreamHandler)
    print(f"📡 Stream server started at http://localhost:{STREAM_PORT}/stream")
    print(f"   Dashboard can connect to this URL for live AI vision feed.")
    server.serve_forever()

# ==========================================
# MAIN DETECTION LOOP
# ==========================================

def main():
    global latest_frame, last_alert_time

    print("=" * 60)
    print("  RailGuard SL — Edge AI Node")
    print("=" * 60)
    print(f"  Video Source: {VIDEO_SOURCE}")
    print(f"  Arduino:      {ARDUINO_PORT or 'Not connected'}")
    print(f"  Supabase:     {'Configured' if SUPABASE_URL else 'Not configured (local only)'}")
    print(f"  Stream Port:  {STREAM_PORT}")
    print(f"  YOLOv8:       {'Available' if HAS_YOLO else 'Not installed (simulated mode)'}")
    print("=" * 60)

    # Start background threads
    if ARDUINO_PORT:
        threading.Thread(target=read_arduino, daemon=True).start()

    threading.Thread(target=start_stream_server, daemon=True).start()

    # Load YOLO model
    model = None
    if HAS_YOLO:
        print("Loading YOLOv8 model (yolov8n.pt)...")
        model = YOLO("yolov8n.pt")
        print("✅ Model loaded!")

    # Open video capture
    print(f"Opening video source: {VIDEO_SOURCE}")
    cap = cv2.VideoCapture(VIDEO_SOURCE)
    if not cap.isOpened():
        print("❌ Failed to open video source!")
        print("   Make sure your camera is connected or the URL is correct.")
        sys.exit(1)

    print("✅ Video capture started. Press 'q' to quit.")
    print()

    while cap.isOpened():
        ret, frame = cap.read()
        if not ret:
            print("Failed to grab frame. Retrying...")
            time.sleep(1)
            continue

        detection_stats["total_frames"] += 1
        annotated = frame.copy()
        threat_detected = False
        threat_labels = []
        max_confidence = 0.0

        # Run YOLO if available
        if model:
            results = model(frame, verbose=False)
            for r in results:
                for box in r.boxes:
                    cls = int(box.cls[0])
                    conf = float(box.conf[0])

                    if cls in THREAT_CLASSES and conf > 0.45:
                        label = THREAT_CLASSES[cls]
                        threat_detected = True
                        threat_labels.append(label)
                        max_confidence = max(max_confidence, conf)

            annotated = results[0].plot()

        # Add overlay info
        cv2.putText(annotated, "RailGuard SL - Edge AI", (10, 25),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.7, (34, 211, 238), 2)

        if radar_motion_active:
            cv2.putText(annotated, "RADAR ACTIVE", (10, 55),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 0, 255), 2)

        if threat_detected:
            detection_stats["threats_detected"] += 1
            labels_str = ", ".join(set(threat_labels))
            cv2.putText(annotated, f"THREAT: {labels_str}", (10, 85),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 255), 2)

            # Push alert with cooldown (min 5 seconds between alerts)
            current_time = time.time()
            if current_time - last_alert_time > 5:
                last_alert_time = current_time

                # Determine hazard type from the most confident detection
                primary_label = threat_labels[0]
                hazard_type = LABEL_TO_HAZARD.get(primary_label, "Unknown Hazard")

                # Boost confidence if radar also active (multi-sensor fusion)
                sensor_sources = ["rgb"]
                final_confidence = max_confidence

                if radar_motion_active:
                    sensor_sources.append("radar")
                    final_confidence = min(1.0, max_confidence * 0.6 + 0.85 * 0.4)

                severity = get_severity(final_confidence)

                desc = f"Edge AI detected: {labels_str} (YOLOv8 confidence: {max_confidence:.1%})"
                if radar_motion_active:
                    desc += " — Corroborated by radar motion sensor."

                print(f"🚨 {severity} — {hazard_type}: {labels_str} ({final_confidence:.1%})")

                # Push RGB sensor reading
                push_sensor_reading(
                    sensor_type="rgb",
                    payload={"objects": list(set(threat_labels)), "count": len(threat_labels)},
                    confidence=max_confidence,
                    object_class=primary_label,
                )

                # Push alert
                push_alert(
                    hazard_type=hazard_type,
                    description=desc,
                    confidence=final_confidence,
                    severity=severity,
                    sensor_sources=sensor_sources,
                    rgb_confidence=max_confidence,
                    radar_confidence=0.85 if radar_motion_active else None,
                )

        # Update latest frame for HTTP stream
        with latest_frame_lock:
            latest_frame = annotated

        # Display window
        if not args.no_display:
            cv2.imshow("RailGuard SL — Edge AI", annotated)
            if cv2.waitKey(1) & 0xFF == ord("q"):
                break

    cap.release()
    if not args.no_display:
        cv2.destroyAllWindows()
    print("\n✅ Edge AI Node stopped.")

if __name__ == "__main__":
    main()
