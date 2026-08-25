/**
 * Firebase Realtime Database Integration & Mock Data Engine
 * Smart Waste Management IoT Dashboard
 */

// Initial Sample / Mock Data
const INITIAL_MOCK_BINS = {
  "BIN-101": {
    id: "BIN-101",
    location: "Campus Main Library - North Gate",
    zone: "Academic Zone",
    type: "General Waste",
    level: 42,
    capacityLiters: 120,
    status: "Normal",
    collectionStatus: "Scheduled",
    battery: 94,
    lastUpdated: new Date(Date.now() - 4 * 60 * 1000).toISOString(),
    latitude: 12.9716,
    longitude: 77.5946
  },
  "BIN-102": {
    id: "BIN-102",
    location: "Food Court / Central Cafeteria",
    zone: "Dining Zone",
    type: "Organic Waste",
    level: 92,
    capacityLiters: 240,
    status: "Overflowing",
    collectionStatus: "Needs Pickup",
    battery: 88,
    lastUpdated: new Date(Date.now() - 1 * 60 * 1000).toISOString(),
    latitude: 12.9722,
    longitude: 77.5955
  },
  "BIN-103": {
    id: "BIN-103",
    location: "Engineering Block - Level 1",
    zone: "Academic Zone",
    type: "Recyclable",
    level: 74,
    capacityLiters: 120,
    status: "Almost Full",
    collectionStatus: "En Route",
    battery: 98,
    lastUpdated: new Date(Date.now() - 7 * 60 * 1000).toISOString(),
    latitude: 12.9730,
    longitude: 77.5940
  },
  "BIN-104": {
    id: "BIN-104",
    location: "Student Hostel Block C Entrance",
    zone: "Residential Zone",
    type: "General Waste",
    level: 35,
    capacityLiters: 180,
    status: "Normal",
    collectionStatus: "Collected",
    battery: 82,
    lastUpdated: new Date(Date.now() - 15 * 60 * 1000).toISOString(),
    latitude: 12.9705,
    longitude: 77.5960
  },
  "BIN-105": {
    id: "BIN-105",
    location: "Innovation Hub & Robotics Lab",
    zone: "R&D Zone",
    type: "E-Waste",
    level: 68,
    capacityLiters: 80,
    status: "Almost Full",
    collectionStatus: "Needs Pickup",
    battery: 91,
    lastUpdated: new Date(Date.now() - 2 * 60 * 1000).toISOString(),
    latitude: 12.9741,
    longitude: 77.5935
  },
  "BIN-106": {
    id: "BIN-106",
    location: "Sports Complex & Gymnasium",
    zone: "Recreation Zone",
    type: "Recyclable",
    level: 89,
    capacityLiters: 150,
    status: "Overflowing",
    collectionStatus: "Needs Pickup",
    battery: 76,
    lastUpdated: new Date(Date.now() - 3 * 60 * 1000).toISOString(),
    latitude: 12.9698,
    longitude: 77.5925
  },
  "BIN-107": {
    id: "BIN-107",
    location: "Auditorium & Event Hall",
    zone: "Events Zone",
    type: "General Waste",
    level: 28,
    capacityLiters: 200,
    status: "Normal",
    collectionStatus: "Collected",
    battery: 95,
    lastUpdated: new Date(Date.now() - 25 * 60 * 1000).toISOString(),
    latitude: 12.9712,
    longitude: 77.5972
  },
  "BIN-108": {
    id: "BIN-108",
    location: "Medical Center & First Aid",
    zone: "Health Zone",
    type: "Hazardous / Bio",
    level: 55,
    capacityLiters: 60,
    status: "Normal",
    collectionStatus: "Scheduled",
    battery: 89,
    lastUpdated: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    latitude: 12.9735,
    longitude: 77.5980
  }
};

class WasteDataService {
  constructor() {
    this.firebaseApp = null;
    this.firebaseDb = null;
    this.binsRef = null;
    this.isFirebaseConnected = false;
    this.dataListeners = [];
    this.connectionListeners = [];
    this.storageKey = "smart_waste_bins_data";
    this.configStorageKey = "smart_waste_firebase_config";
    this.localBins = this.loadLocalBins();
  }

  // Determine status based on level percentage
  static calculateStatus(level) {
    const num = Math.min(100, Math.max(0, Number(level) || 0));
    if (num > 85) return "Overflowing";
    if (num > 60) return "Almost Full";
    return "Normal";
  }

  loadLocalBins() {
    try {
      const stored = localStorage.getItem("smart_waste_bins_data");
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn("Could not read localStorage for bins", e);
    }
    return JSON.parse(JSON.stringify(INITIAL_MOCK_BINS));
  }

  saveLocalBins() {
    try {
      localStorage.setItem("smart_waste_bins_data", JSON.stringify(this.localBins));
    } catch (e) {
      console.warn("Could not write to localStorage", e);
    }
  }

  getFirebaseConfig() {
    try {
      const stored = localStorage.getItem(this.configStorageKey);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn("Error reading firebase config from storage", e);
    }
    return null;
  }

  saveFirebaseConfig(config) {
    try {
      if (!config) {
        localStorage.removeItem(this.configStorageKey);
      } else {
        localStorage.setItem(this.configStorageKey, JSON.stringify(config));
      }
    } catch (e) {
      console.error("Error saving Firebase config", e);
    }
  }

  onDataChange(callback) {
    this.dataListeners.push(callback);
    // Send initial data immediately
    callback(this.getAllBins());
  }

  onConnectionChange(callback) {
    this.connectionListeners.push(callback);
    callback({
      isConnected: this.isFirebaseConnected,
      mode: this.isFirebaseConnected ? "firebase" : "mock"
    });
  }

  notifyDataListeners() {
    const data = this.getAllBins();
    this.dataListeners.forEach(cb => {
      try { cb(data); } catch (e) { console.error("Error in data listener callback:", e); }
    });
  }

  notifyConnectionListeners(modeInfo) {
    this.connectionListeners.forEach(cb => {
      try { cb(modeInfo); } catch (e) { console.error("Error in connection listener callback:", e); }
    });
  }

  getAllBins() {
    return Object.values(this.localBins);
  }

  getBinById(id) {
    return this.localBins[id] || null;
  }

  // Initialize service - tries Firebase first if config exists; otherwise gracefully falls back to mock mode
  async init() {
    const savedConfig = this.getFirebaseConfig();
    if (savedConfig && savedConfig.apiKey && savedConfig.databaseURL) {
      try {
        await this.connectFirebase(savedConfig);
        return;
      } catch (err) {
        console.warn("Firebase connection failed with saved config. Falling back to Mock Data.", err);
      }
    }

    // Default to Mock Data Mode
    this.isFirebaseConnected = false;
    this.notifyConnectionListeners({
      isConnected: false,
      mode: "mock",
      message: "Using Mock Data (Ready for demo)"
    });
    this.notifyDataListeners();
  }

  // Connect to Firebase Realtime Database
  async connectFirebase(config) {
    if (typeof firebase === "undefined") {
      throw new Error("Firebase SDK is not loaded. Check script tags in HTML.");
    }

    try {
      // Check if existing app exists
      if (firebase.apps && firebase.apps.length > 0) {
        this.firebaseApp = firebase.app();
      } else {
        this.firebaseApp = firebase.initializeApp(config);
      }

      this.firebaseDb = firebase.database();
      this.binsRef = this.firebaseDb.ref("bins");

      // Verify connection via '.info/connected'
      const connectedRef = this.firebaseDb.ref(".info/connected");
      connectedRef.on("value", (snap) => {
        if (snap.val() === true) {
          this.isFirebaseConnected = true;
          this.notifyConnectionListeners({
            isConnected: true,
            mode: "firebase",
            message: `Connected to Firebase RTDB: ${config.projectId || 'Live'}`
          });
        } else {
          this.isFirebaseConnected = false;
          this.notifyConnectionListeners({
            isConnected: false,
            mode: "offline",
            message: "Firebase connection disconnected"
          });
        }
      });

      // Listen for all realtime bin updates
      this.binsRef.on("value", (snapshot) => {
        const val = snapshot.val();
        if (val) {
          this.localBins = val;
          this.saveLocalBins();
          this.notifyDataListeners();
        } else {
          // If database is empty, seed it with sample data
          console.log("Firebase DB is empty. Seeding initial bins dataset...");
          this.binsRef.set(this.localBins);
        }
      }, (error) => {
        console.error("Firebase value listener error:", error);
      });

      this.saveFirebaseConfig(config);
      return true;
    } catch (error) {
      this.isFirebaseConnected = false;
      this.notifyConnectionListeners({
        isConnected: false,
        mode: "mock",
        error: error.message
      });
      throw error;
    }
  }

  disconnectFirebase() {
    if (this.binsRef) {
      this.binsRef.off();
      this.binsRef = null;
    }
    this.isFirebaseConnected = false;
    this.saveFirebaseConfig(null);
    this.notifyConnectionListeners({
      isConnected: false,
      mode: "mock",
      message: "Switched to Mock Demo Mode"
    });
    this.notifyDataListeners();
  }

  // Update a bin's data (Level, Collection Status, etc.)
  async updateBin(binId, updates) {
    if (!this.localBins[binId]) {
      return false;
    }

    const current = this.localBins[binId];
    const newLevel = updates.level !== undefined ? Math.min(100, Math.max(0, Number(updates.level))) : current.level;
    const newStatus = WasteDataService.calculateStatus(newLevel);

    const updatedData = {
      ...current,
      ...updates,
      level: newLevel,
      status: newStatus,
      lastUpdated: new Date().toISOString()
    };

    this.localBins[binId] = updatedData;
    this.saveLocalBins();

    if (this.isFirebaseConnected && this.binsRef) {
      try {
        await this.binsRef.child(binId).update(updatedData);
      } catch (err) {
        console.error("Error updating bin in Firebase:", err);
      }
    }

    this.notifyDataListeners();
    return updatedData;
  }

  // Add a new smart bin
  async addBin(newBinData) {
    const id = newBinData.id || `BIN-${Math.floor(100 + Math.random() * 900)}`;
    const level = Math.min(100, Math.max(0, Number(newBinData.level) || 0));
    const status = WasteDataService.calculateStatus(level);

    const binObj = {
      id: id,
      location: newBinData.location || "Campus Unassigned Area",
      zone: newBinData.zone || "General Zone",
      type: newBinData.type || "General Waste",
      level: level,
      capacityLiters: Number(newBinData.capacityLiters) || 120,
      status: status,
      collectionStatus: newBinData.collectionStatus || (level > 85 ? "Needs Pickup" : "Scheduled"),
      battery: Number(newBinData.battery) || 100,
      lastUpdated: new Date().toISOString(),
      latitude: Number(newBinData.latitude) || 12.9715,
      longitude: Number(newBinData.longitude) || 77.5945
    };

    this.localBins[id] = binObj;
    this.saveLocalBins();

    if (this.isFirebaseConnected && this.binsRef) {
      try {
        await this.binsRef.child(id).set(binObj);
      } catch (err) {
        console.error("Error writing new bin to Firebase:", err);
      }
    }

    this.notifyDataListeners();
    return binObj;
  }

  // Delete a bin
  async deleteBin(binId) {
    if (!this.localBins[binId]) return false;

    delete this.localBins[binId];
    this.saveLocalBins();

    if (this.isFirebaseConnected && this.binsRef) {
      try {
        await this.binsRef.child(binId).remove();
      } catch (err) {
        console.error("Error deleting bin from Firebase:", err);
      }
    }

    this.notifyDataListeners();
    return true;
  }

  // Reset to sample hackathon dataset
  async resetToSampleData() {
    this.localBins = JSON.parse(JSON.stringify(INITIAL_MOCK_BINS));
    this.saveLocalBins();

    if (this.isFirebaseConnected && this.binsRef) {
      try {
        await this.binsRef.set(this.localBins);
      } catch (err) {
        console.error("Error resetting data in Firebase:", err);
      }
    }

    this.notifyDataListeners();
    return true;
  }

  // Simulate realistic IoT sensor drift for hackathon live demo
  simulateLiveSensorTick() {
    const binIds = Object.keys(this.localBins);
    if (binIds.length === 0) return null;

    // Pick 1 or 2 random bins to update
    const randomCount = Math.min(binIds.length, Math.floor(Math.random() * 2) + 1);
    const updatedBins = [];

    for (let i = 0; i < randomCount; i++) {
      const randomId = binIds[Math.floor(Math.random() * binIds.length)];
      const current = this.localBins[randomId];
      if (!current) continue;

      // Realistic random delta (-2% to +7% to simulate gradual trash accumulation)
      const delta = Math.floor(Math.random() * 9) - 2;
      let newLevel = Math.min(100, Math.max(0, current.level + delta));

      // Auto update collection status if it overflowed
      let newCollectionStatus = current.collectionStatus;
      if (newLevel > 85 && current.collectionStatus === "Scheduled") {
        newCollectionStatus = "Needs Pickup";
      }

      this.updateBin(randomId, {
        level: newLevel,
        collectionStatus: newCollectionStatus
      });

      updatedBins.push({ id: randomId, level: newLevel, status: WasteDataService.calculateStatus(newLevel) });
    }

    return updatedBins;
  }
}

// Instantiate global service
window.wasteDataService = new WasteDataService();
