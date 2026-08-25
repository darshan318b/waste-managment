# 🗑️ EcoPulse — Smart Waste Management IoT Dashboard

A responsive, modern, hackathon-ready **Smart Waste Management System** built with **HTML5, CSS3, and JavaScript**. Integrates in real-time with **Firebase Realtime Database** to track IoT ultrasonic sensor telemetry, dynamic fill capacities, smart routing, and threshold alerts.

---

## 🌟 Key Features

1. **📊 Summary KPI Cards**:
   - **Total Bins**: Active nodes count, average fill %, total capacity in Liters.
   - **Normal Bins (🟢 Green)**: Fill level $\le 60\%$.
   - **Almost Full Bins (🟡 Yellow)**: Fill level $61\% - 85\%$.
   - **Overflowing Bins (🔴 Red)**: Fill level $> 85\%$ with glowing pulse indicator & critical alarm.

2. **📈 Dynamic Visualizations (Chart.js)**:
   - **Live Waste Level Chart**: Real-time bar chart showing capacity percentage per bin with color-coded thresholds.
   - **Status Breakdown**: Interactive doughnut chart highlighting normal vs. warning vs. overflowing proportions.
   - **Real-Time Telemetry Feed**: Live event logging of sensor pings, overflow breaches, and truck dispatches.

3. **📋 Interactive Bins Table**:
   - Columns: `Bin ID`, `Location & Zone`, `Waste Type`, `Waste Level (%)` (animated progress bar), `Status Indicator`, `Collection Status`, `Battery`, and `Actions`.
   - Real-time search (ID, Location, Type) and 1-click status filtering pills.
   - Sorting by Level, Location, Status, and ID.
   - Row actions: **Empty Bin (Simulate Collection)**, **Simulate Waste Deposit (+15%)**, and **Delete Bin**.

4. **⚡ Firebase Realtime Database Auto-Sync**:
   - Seamless two-way data sync via Firebase Realtime Database.
   - **Zero Configuration Fallback**: If Firebase is not configured, the dashboard automatically runs in **Mock Data Mode** with realistic campus smart bins.
   - In-app **Firebase Setup Modal** to enter your Firebase credentials anytime.

5. **🚀 College Hackathon Showcase Suite**:
   - **Live Sensor Telemetry Toggle**: Simulates real-time sensor updates every 3.5 seconds directly in the browser.
   - **Trigger Overflow Demo Button**: Instantly spikes a bin above 85% to demonstrate emergency alerts.
   - **Dispatch & Empty Button**: Empties all critical bins to demonstrate collection workflows.
   - **Web Audio Alert Synthesizer**: Plays audio alert chimes when overflow thresholds are breached.
   - **Export to CSV**: Generates instant downloadable audit reports.

---

## 🚀 Quick Start

### Option 1: Open Directly in Browser
Simply double-click or open `index.html` in Google Chrome, Microsoft Edge, Firefox, or Safari:
```bash
# On Windows PowerShell:
Start-Process "index.html"
```

### Option 2: Run with Local Web Server
```powershell
# Using Python:
python -m http.server 8080

# Or using Node.js:
npx serve .
```
Then navigate to `http://localhost:8080` in your web browser.

---

## ☁️ Firebase Realtime Database Setup (Optional)

If you'd like to link a live Firebase cloud database:

1. Go to the [Firebase Console](https://console.firebase.google.com/) and create a new project.
2. Under **Build**, select **Realtime Database** and click **Create Database**.
3. In the **Rules** tab, set public read/write for testing:
   ```json
   {
     "rules": {
       ".read": true,
       ".write": true
     }
   }
   ```
4. Copy your **Database URL** (e.g. `https://your-project-default-rtdb.firebaseio.com`) and your **API Key** from Project Settings.
5. In the dashboard, click **Firebase Setup** in the top navbar, paste your credentials, and click **Save & Connect**.

---

## 📡 IoT Hardware Sensor Companion (ESP32 / Python)

### 1. Python Sensor Simulator
Run the included `iot_simulator.py` script to simulate microcontrollers sending telemetry to Firebase:
```powershell
# Run in console mode:
python iot_simulator.py

# Or publish live to your Firebase RTDB:
python iot_simulator.py --db-url "https://YOUR-PROJECT.firebaseio.com"
```

### 2. ESP32 Arduino C++ Code Snippet (HC-SR04 Ultrasonic Sensor)
```cpp
#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

const char* ssid = "WIFI_SSID";
const char* password = "WIFI_PASSWORD";
const char* firebase_url = "https://YOUR-PROJECT.firebaseio.com/bins/BIN-101.json";

const int TRIG_PIN = 5;
const int ECHO_PIN = 18;
const float BIN_HEIGHT_CM = 100.0;

void setup() {
  Serial.begin(115200);
  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);
  WiFi.begin(ssid, password);
  while (WiFi.status() != WL_CONNECTED) delay(500);
}

void loop() {
  digitalWrite(TRIG_PIN, LOW); delayMicroseconds(2);
  digitalWrite(TRIG_PIN, HIGH); delayMicroseconds(10);
  digitalWrite(TRIG_PIN, LOW);
  
  long duration = pulseIn(ECHO_PIN, HIGH);
  float distanceCm = duration * 0.034 / 2;
  int level = constrain((int)((BIN_HEIGHT_CM - distanceCm) / BIN_HEIGHT_CM * 100), 0, 100);

  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(firebase_url);
    http.addHeader("Content-Type", "application/json");
    
    StaticJsonDocument<200> doc;
    doc["id"] = "BIN-101";
    doc["level"] = level;
    doc["status"] = level > 85 ? "Overflowing" : (level > 60 ? "Almost Full" : "Normal");
    doc["lastUpdated"] = "2026-08-25T13:30:00Z";
    
    String payload;
    serializeJson(doc, payload);
    http.PATCH(payload);
    http.end();
  }
  delay(5000);
}
```

---

## 🎨 Color Coding Guidelines

| Status | Level Range | Badge Color | Meaning & Action Required |
| :--- | :--- | :--- | :--- |
| **Normal** | $0\% - 60\%$ | 🟢 **Green** (`#10B981`) | Optimal capacity. No immediate action needed. |
| **Almost Full** | $61\% - 85\%$ | 🟡 **Yellow** (`#F59E0B`) | Attention required. Schedule collection route. |
| **Overflowing** | $> 85\%$ | 🔴 **Red** (`#EF4444`) | Critical priority. Immediate collection dispatch triggered. |

---

## 📁 Project Structure

```
smart-waste-dashboard/
├── index.html            # Semantic layout (Cards, Charts, Table, Modals)
├── styles.css            # Modern glassmorphism & responsive CSS styling
├── app.js                # State management, Chart.js logic, Audio synthesis, and UI reactivity
├── firebase-config.js    # Firebase Realtime Database SDK bridge & fallback mock engine
├── iot_simulator.py      # Python IoT telemetry generator for hardware demo
└── README.md             # Project documentation & presentation guide
```
