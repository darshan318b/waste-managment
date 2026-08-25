"""
=============================================================================
EcoPulse Smart Waste Management - IoT Hardware Sensor Simulator (Python)
=============================================================================
This script simulates ultrasonic distance sensors (e.g. HC-SR04 on ESP32/Arduino)
measuring waste levels in real-time and publishing telemetry packets to the
Firebase Realtime Database REST API.

Run:
    python iot_simulator.py --db-url "https://YOUR-PROJECT-ID.firebaseio.com"

If no database URL is provided, it simulates in local print mode.
=============================================================================
"""

import sys
import time
import json
import random
import urllib.request
import urllib.error

# Sample Smart Bin Nodes deployed across Campus / Smart City
BINS = [
    {"id": "BIN-101", "location": "Campus Main Library - North Gate", "zone": "Academic Zone", "type": "General Waste", "level": 45, "capacityLiters": 120},
    {"id": "BIN-102", "location": "Food Court / Central Cafeteria", "zone": "Dining Zone", "type": "Organic Waste", "level": 82, "capacityLiters": 240},
    {"id": "BIN-103", "location": "Engineering Block - Level 1", "zone": "Academic Zone", "type": "Recyclable", "level": 70, "capacityLiters": 120},
    {"id": "BIN-104", "location": "Student Hostel Block C Entrance", "zone": "Residential Zone", "type": "General Waste", "level": 30, "capacityLiters": 180},
    {"id": "BIN-105", "location": "Innovation Hub & Robotics Lab", "zone": "R&D Zone", "type": "E-Waste", "level": 65, "capacityLiters": 80},
    {"id": "BIN-106", "location": "Sports Complex & Gymnasium", "zone": "Recreation Zone", "type": "Recyclable", "level": 88, "capacityLiters": 150}
]

def calculate_status(level):
    if level > 85:
        return "Overflowing"
    elif level > 60:
        return "Almost Full"
    return "Normal"

def get_collection_status(level, current_coll):
    if level > 85:
        return "Needs Pickup"
    elif level < 15:
        return "Collected"
    return current_coll or "Scheduled"

def push_to_firebase(db_url, bin_data):
    """Sends HTTP PATCH or PUT to Firebase Realtime Database REST API"""
    if not db_url:
        return True
        
    url = f"{db_url.rstrip('/')}/bins/{bin_data['id']}.json"
    payload = json.dumps(bin_data).encode("utf-8")
    req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"}, method="PATCH")
    
    try:
        with urllib.request.urlopen(req, timeout=5) as response:
            return response.status == 200
    except urllib.error.URLError as e:
        print(f"[!] Firebase HTTP Error for {bin_data['id']}: {e}")
        return False

def main():
    db_url = None
    if len(sys.argv) > 1:
        for i, arg in enumerate(sys.argv):
            if arg in ("--db-url", "-u") and i + 1 < len(sys.argv):
                db_url = sys.argv[i + 1]

    print("=" * 70)
    print("  🌱 EcoPulse Smart Waste - IoT Sensor Simulator")
    print("=" * 70)
    if db_url:
        print(f"[*] Target Firebase RTDB: {db_url}")
    else:
        print("[i] Running in Standalone Console Mode (Use --db-url to sync with Firebase)")
    print("[*] Press Ctrl+C to stop simulation.\n")

    bins_state = {b["id"]: dict(b) for b in BINS}

    try:
        cycle = 1
        while True:
            # Pick 1-3 random bins to simulate waste deposit or sensor fluctuation
            target_ids = random.sample(list(bins_state.keys()), k=random.randint(1, 2))
            
            print(f"\n--- [Telemetry Cycle #{cycle}] ---")
            for bin_id in target_ids:
                bin_obj = bins_state[bin_id]
                
                # Delta between -1% (compaction/drift) and +8% (new disposal)
                delta = random.choice([-1, 0, 2, 3, 5, 8])
                new_level = min(100, max(0, bin_obj["level"] + delta))
                
                # If it exceeds 98%, simulate an automatic waste collection emptying it back down!
                if new_level >= 98:
                    print(f"  🚨 [CRITICAL ALERT] {bin_id} at '{bin_obj['location']}' is OVERFLOWING ({new_level}%)! Dispatched collection truck.")
                    time.sleep(1)
                    new_level = random.randint(3, 8)
                    bin_obj["collectionStatus"] = "Collected"
                    print(f"  ✨ [CLEARED] {bin_id} has been emptied to {new_level}%.")
                else:
                    bin_obj["collectionStatus"] = get_collection_status(new_level, bin_obj.get("collectionStatus"))

                bin_obj["level"] = new_level
                bin_obj["status"] = calculate_status(new_level)
                bin_obj["battery"] = max(15, bin_obj.get("battery", 100) - random.choice([0, 0, 0, 1]))
                bin_obj["lastUpdated"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())

                # Color emoji
                indicator = "🟢" if bin_obj["status"] == "Normal" else ("🟡" if bin_obj["status"] == "Almost Full" else "🔴")
                print(f"  {indicator} [{bin_id}] Level: {bin_obj['level']}% | Status: {bin_obj['status']} | Collection: {bin_obj['collectionStatus']} | {bin_obj['location']}")

                if db_url:
                    push_to_firebase(db_url, bin_obj)

            cycle += 1
            time.sleep(3.5)

    except KeyboardInterrupt:
        print("\n[*] Simulation stopped by user.")

if __name__ == "__main__":
    main()
