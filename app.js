/**
 * EcoPulse - Smart Waste Management IoT Dashboard
 * Application Controller & Visualizations
 */

document.addEventListener("DOMContentLoaded", () => {
  // App State
  let binsData = [];
  let currentFilter = "all";
  let searchQuery = "";
  let sortColumn = "level";
  let sortDirection = "desc";
  let liveSimInterval = null;
  let audioAlertsEnabled = true;
  let wasteChart = null;
  let statusDonutChart = null;
  const recentAlertsSet = new Set();

  // DOM Elements
  const totalBinsCountEl = document.getElementById("totalBinsCount");
  const activeNodesRatioEl = document.getElementById("activeNodesRatio");
  const avgFillPercentEl = document.getElementById("avgFillPercent");
  const totalCapacityTextEl = document.getElementById("totalCapacityText");

  const normalBinsCountEl = document.getElementById("normalBinsCount");
  const normalBinsPercentEl = document.getElementById("normalBinsPercent");

  const warningBinsCountEl = document.getElementById("warningBinsCount");
  const warningBinsPercentEl = document.getElementById("warningBinsPercent");

  const overflowBinsCountEl = document.getElementById("overflowBinsCount");
  const overflowBinsPercentEl = document.getElementById("overflowBinsPercent");

  const binsTableBodyEl = document.getElementById("binsTableBody");
  const binSearchInputEl = document.getElementById("binSearchInput");
  const filterBtns = document.querySelectorAll(".filter-btn");
  const activityFeedListEl = document.getElementById("activityFeedList");
  const lastEventTimeEl = document.getElementById("lastEventTime");

  const connectionStatusPill = document.getElementById("connectionStatusPill");
  const connectionStatusText = document.getElementById("connectionStatusText");

  const liveSimToggle = document.getElementById("liveSimToggle");
  const simToggleLabel = document.getElementById("simToggleLabel");
  const triggerOverflowBtn = document.getElementById("triggerOverflowBtn");
  const dispatchTrucksBtn = document.getElementById("dispatchTrucksBtn");
  const resetDataBtn = document.getElementById("resetDataBtn");
  const exportCsvBtn = document.getElementById("exportCsvBtn");
  const audioAlertBtn = document.getElementById("audioAlertBtn");
  const audioIcon = document.getElementById("audioIcon");

  // Modals
  const firebaseConfigModal = document.getElementById("firebaseConfigModal");
  const openConfigBtn = document.getElementById("openConfigBtn");
  const closeConfigModalBtn = document.getElementById("closeConfigModalBtn");
  const saveFbConfigBtn = document.getElementById("saveFbConfigBtn");
  const disconnectFbBtn = document.getElementById("disconnectFbBtn");
  const fbDbUrlInput = document.getElementById("fbDbUrlInput");
  const fbApiKeyInput = document.getElementById("fbApiKeyInput");
  const fbProjectIdInput = document.getElementById("fbProjectIdInput");
  const fbStorageBucketInput = document.getElementById("fbStorageBucketInput");

  const addBinModal = document.getElementById("addBinModal");
  const openAddBinBtn = document.getElementById("openAddBinBtn");
  const closeAddBinModalBtn = document.getElementById("closeAddBinModalBtn");
  const cancelAddBinBtn = document.getElementById("cancelAddBinBtn");
  const submitAddBinBtn = document.getElementById("submitAddBinBtn");

  // Toast Container
  const toastContainer = document.getElementById("toastContainer");

  // -------------------------------------------------------------
  // Web Audio Alert Synthesizer (No external MP3 required)
  // -------------------------------------------------------------
  function playAlertBeep(isEmergency = false) {
    if (!audioAlertsEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = isEmergency ? "sawtooth" : "sine";
      osc.frequency.setValueAtTime(isEmergency ? 880 : 587.33, ctx.currentTime);
      if (isEmergency) {
        osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.35);
      }

      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + (isEmergency ? 0.4 : 0.25));

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + (isEmergency ? 0.4 : 0.25));
    } catch (e) {
      console.warn("Audio playback not allowed yet without user gesture", e);
    }
  }

  // -------------------------------------------------------------
  // Toast Notification System
  // -------------------------------------------------------------
  function showToast(message, type = "info", icon = "fa-circle-info") {
    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.innerHTML = `
      <i class="fa-solid ${icon}"></i>
      <div style="flex: 1;">${message}</div>
    `;

    toastContainer.appendChild(toast);
    setTimeout(() => toast.classList.add("show"), 10);

    setTimeout(() => {
      toast.classList.remove("show");
      setTimeout(() => toast.remove(), 350);
    }, 4500);
  }

  // -------------------------------------------------------------
  // Activity Feed Logging
  // -------------------------------------------------------------
  function addActivityLog(text, type = "info", icon = "fa-circle-info") {
    const item = document.createElement("div");
    item.className = `feed-item ${type}`;

    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    item.innerHTML = `
      <div class="feed-icon"><i class="fa-solid ${icon}"></i></div>
      <div class="feed-content">
        <div class="feed-text">${text}</div>
        <div class="feed-time">${timeStr}</div>
      </div>
    `;

    if (activityFeedListEl.firstChild) {
      activityFeedListEl.insertBefore(item, activityFeedListEl.firstChild);
    } else {
      activityFeedListEl.appendChild(item);
    }

    // Keep feed to max 25 items
    while (activityFeedListEl.children.length > 25) {
      activityFeedListEl.removeChild(activityFeedListEl.lastChild);
    }

    if (lastEventTimeEl) {
      lastEventTimeEl.textContent = `Updated ${timeStr}`;
    }
  }

  // -------------------------------------------------------------
  // Initialize Chart.js
  // -------------------------------------------------------------
  function initCharts() {
    // 1. Waste Levels Bar Chart
    const barCtx = document.getElementById("wasteLevelsChart").getContext("2d");
    wasteChart = new Chart(barCtx, {
      type: "bar",
      data: {
        labels: [],
        datasets: [{
          label: "Fill Capacity (%)",
          data: [],
          backgroundColor: [],
          borderColor: [],
          borderWidth: 1.5,
          borderRadius: 6,
          borderSkipped: false
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: {
          duration: 600
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "#1e293b",
            titleColor: "#f8fafc",
            bodyColor: "#94a3b8",
            borderColor: "rgba(255,255,255,0.1)",
            borderWidth: 1,
            padding: 10,
            callbacks: {
              label: function (context) {
                const bin = binsData[context.dataIndex];
                return [
                  ` Fill Level: ${context.parsed.y}%`,
                  ` Status: ${bin ? bin.status : ''}`,
                  ` Type: ${bin ? bin.type : ''}`
                ];
              }
            }
          }
        },
        scales: {
          x: {
            grid: { color: "rgba(255, 255, 255, 0.05)" },
            ticks: {
              color: "#94a3b8",
              font: { family: "Inter", size: 11 }
            }
          },
          y: {
            min: 0,
            max: 100,
            grid: { color: "rgba(255, 255, 255, 0.07)" },
            ticks: {
              color: "#94a3b8",
              font: { family: "Inter", size: 11 },
              callback: (val) => `${val}%`
            }
          }
        }
      }
    });

    // 2. Status Breakdown Donut Chart
    const donutCtx = document.getElementById("statusDonutChart").getContext("2d");
    statusDonutChart = new Chart(donutCtx, {
      type: "doughnut",
      data: {
        labels: ["Normal (<=60%)", "Almost Full (61-85%)", "Overflowing (>85%)"],
        datasets: [{
          data: [0, 0, 0],
          backgroundColor: [
            "rgba(16, 185, 129, 0.85)",  // Green
            "rgba(245, 158, 11, 0.85)",  // Yellow
            "rgba(239, 68, 68, 0.85)"    // Red
          ],
          borderColor: ["#10b981", "#f59e0b", "#ef4444"],
          borderWidth: 1.5,
          hoverOffset: 6
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "right",
            labels: {
              color: "#94a3b8",
              font: { family: "Inter", size: 10 },
              boxWidth: 12,
              padding: 10
            }
          }
        },
        cutout: "68%"
      }
    });
  }

  // -------------------------------------------------------------
  // Update Charts with Fresh Data
  // -------------------------------------------------------------
  function updateCharts(bins) {
    if (!wasteChart || !statusDonutChart) return;

    // Bar Chart Data
    const labels = bins.map(b => b.id);
    const data = bins.map(b => b.level);
    const bgColors = bins.map(b => {
      if (b.level > 85) return "rgba(239, 68, 68, 0.85)";  // Red
      if (b.level > 60) return "rgba(245, 158, 11, 0.85)"; // Yellow
      return "rgba(16, 185, 129, 0.85)";                  // Green
    });
    const borderColors = bins.map(b => {
      if (b.level > 85) return "#ef4444";
      if (b.level > 60) return "#f59e0b";
      return "#10b981";
    });

    wasteChart.data.labels = labels;
    wasteChart.data.datasets[0].data = data;
    wasteChart.data.datasets[0].backgroundColor = bgColors;
    wasteChart.data.datasets[0].borderColor = borderColors;
    wasteChart.update();

    // Donut Chart Data
    const normalCount = bins.filter(b => b.level <= 60).length;
    const warningCount = bins.filter(b => b.level > 60 && b.level <= 85).length;
    const overflowCount = bins.filter(b => b.level > 85).length;

    statusDonutChart.data.datasets[0].data = [normalCount, warningCount, overflowCount];
    statusDonutChart.update();
  }

  // -------------------------------------------------------------
  // Update Summary KPI Cards
  // -------------------------------------------------------------
  function updateKpiCards(bins) {
    const total = bins.length;
    const normalBins = bins.filter(b => b.level <= 60);
    const warningBins = bins.filter(b => b.level > 60 && b.level <= 85);
    const overflowBins = bins.filter(b => b.level > 85);

    const normalCount = normalBins.length;
    const warningCount = warningBins.length;
    const overflowCount = overflowBins.length;

    const normalPct = total > 0 ? Math.round((normalCount / total) * 100) : 0;
    const warningPct = total > 0 ? Math.round((warningCount / total) * 100) : 0;
    const overflowPct = total > 0 ? Math.round((overflowCount / total) * 100) : 0;

    const avgLevel = total > 0 ? Math.round(bins.reduce((sum, b) => sum + b.level, 0) / total) : 0;
    const totalCapacity = bins.reduce((sum, b) => sum + (Number(b.capacityLiters) || 120), 0);

    // Update Top Card: Total Bins
    totalBinsCountEl.textContent = total;
    activeNodesRatioEl.textContent = "100% Active";
    avgFillPercentEl.textContent = `${avgLevel}%`;
    totalCapacityTextEl.textContent = `${totalCapacity.toLocaleString()} Liters Total`;

    // Normal Bins Card (Green)
    normalBinsCountEl.textContent = normalCount;
    normalBinsPercentEl.textContent = `${normalPct}%`;

    // Almost Full Card (Yellow)
    warningBinsCountEl.textContent = warningCount;
    warningBinsPercentEl.textContent = `${warningPct}%`;

    // Overflowing Card (Red)
    overflowBinsCountEl.textContent = overflowCount;
    overflowBinsPercentEl.textContent = `${overflowPct}%`;

    // Check for new critical overflow to trigger audio / toast alert
    overflowBins.forEach(b => {
      if (!recentAlertsSet.has(b.id)) {
        recentAlertsSet.add(b.id);
        playAlertBeep(true);
        showToast(`🚨 <strong>CRITICAL ALERT</strong>: ${b.id} at ${b.location} is overflowing (${b.level}%)!`, "danger", "fa-triangle-exclamation");
        addActivityLog(`🚨 Alert: ${b.id} (${b.location}) crossed overflow limit (${b.level}%)`, "danger", "fa-triangle-exclamation");
      }
    });

    // Clean up bins that returned to normal from recent alerts set
    bins.forEach(b => {
      if (b.level <= 85 && recentAlertsSet.has(b.id)) {
        recentAlertsSet.delete(b.id);
      }
    });
  }

  // -------------------------------------------------------------
  // Render Smart Bins Data Table
  // -------------------------------------------------------------
  function renderBinsTable() {
    // 1. Filter
    let filtered = binsData.filter(bin => {
      const matchesSearch = 
        bin.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        bin.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (bin.zone && bin.zone.toLowerCase().includes(searchQuery.toLowerCase())) ||
        bin.type.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus = 
        currentFilter === "all" ||
        bin.status.toLowerCase() === currentFilter.toLowerCase();

      return matchesSearch && matchesStatus;
    });

    // 2. Sort
    filtered.sort((a, b) => {
      let valA = a[sortColumn];
      let valB = b[sortColumn];

      if (sortColumn === "level" || sortColumn === "capacityLiters" || sortColumn === "battery") {
        valA = Number(valA) || 0;
        valB = Number(valB) || 0;
      } else {
        valA = String(valA || "").toLowerCase();
        valB = String(valB || "").toLowerCase();
      }

      if (valA < valB) return sortDirection === "asc" ? -1 : 1;
      if (valA > valB) return sortDirection === "asc" ? 1 : -1;
      return 0;
    });

    // 3. Render Rows
    if (filtered.length === 0) {
      binsTableBodyEl.innerHTML = `
        <tr>
          <td colspan="8" style="text-align: center; padding: 2.5rem; color: var(--text-muted);">
            <i class="fa-solid fa-filter" style="font-size: 1.5rem; margin-bottom: 0.5rem; display: block;"></i>
            No smart bins match the current search & filter criteria.
          </td>
        </tr>
      `;
      return;
    }

    binsTableBodyEl.innerHTML = filtered.map(bin => {
      // Determine CSS classes for Level & Status
      let statusClass = "normal";
      let statusText = "Normal";
      let statusColor = "#34d399";
      let progressClass = "normal";

      if (bin.level > 85) {
        statusClass = "overflowing";
        statusText = "Overflowing";
        statusColor = "#f87171";
        progressClass = "overflowing";
      } else if (bin.level > 60) {
        statusClass = "almost-full";
        statusText = "Almost Full";
        statusColor = "#fbbf24";
        progressClass = "almost-full";
      }

      // Determine Collection Status Pill
      const coll = (bin.collectionStatus || "Scheduled").toLowerCase();
      let collClass = "scheduled";
      let collIcon = "fa-clock";

      if (coll.includes("pickup") || coll.includes("need")) {
        collClass = "needs-pickup";
        collIcon = "fa-triangle-exclamation";
      } else if (coll.includes("route") || coll.includes("progress")) {
        collClass = "en-route";
        collIcon = "fa-truck-fast";
      } else if (coll.includes("collected") || coll.includes("empty")) {
        collClass = "collected";
        collIcon = "fa-circle-check";
      }

      // Battery color
      const battery = bin.battery !== undefined ? bin.battery : 95;
      const batteryColor = battery > 50 ? "#34d399" : (battery > 20 ? "#fbbf24" : "#f87171");

      return `
        <tr data-bin-id="${bin.id}">
          <td>
            <span class="bin-id-pill">${bin.id}</span>
          </td>
          <td>
            <div class="location-cell">
              <span class="location-name">${bin.location}</span>
              <span class="location-zone">${bin.zone || 'Campus Zone'}</span>
            </div>
          </td>
          <td>
            <span class="type-badge">
              <i class="fa-solid fa-recycle"></i> ${bin.type}
            </span>
          </td>
          <td>
            <div class="waste-level-cell">
              <div class="level-number-row">
                <span style="color: ${statusColor};">${bin.level}%</span>
                <span style="font-size: 0.72rem; color: var(--text-muted);">${bin.capacityLiters || 120}L</span>
              </div>
              <div class="progress-track">
                <div class="progress-fill ${progressClass}" style="width: ${bin.level}%;"></div>
              </div>
            </div>
          </td>
          <td>
            <span class="status-badge ${statusClass}">
              <span class="status-dot"></span>
              <span>${statusText}</span>
            </span>
          </td>
          <td>
            <span class="collection-pill ${collClass}">
              <i class="fa-solid ${collIcon}"></i> ${bin.collectionStatus || 'Scheduled'}
            </span>
          </td>
          <td>
            <span style="font-size: 0.8rem; color: ${batteryColor}; display: inline-flex; align-items: center; gap: 4px;">
              <i class="fa-solid fa-battery-three-quarters"></i> ${battery}%
            </span>
          </td>
          <td>
            <div class="action-buttons">
              <!-- Quick Empty / Collect Button -->
              <button class="btn btn-secondary btn-sm btn-empty-bin" data-id="${bin.id}" title="Empty Bin (Simulate Collection)">
                <i class="fa-solid fa-broom" style="color: #34d399;"></i>
              </button>
              
              <!-- Quick Spike Level +15% Button -->
              <button class="btn btn-secondary btn-sm btn-spike-bin" data-id="${bin.id}" title="Simulate Trash Deposition (+15%)">
                <i class="fa-solid fa-arrow-up" style="color: #f59e0b;"></i>
              </button>

              <!-- Delete Bin -->
              <button class="btn btn-secondary btn-sm btn-delete-bin" data-id="${bin.id}" title="Remove Smart Bin">
                <i class="fa-solid fa-trash" style="color: #94a3b8;"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join("");

    // Attach Row Action Listeners
    document.querySelectorAll(".btn-empty-bin").forEach(btn => {
      btn.addEventListener("click", (e) => {
        const id = e.currentTarget.getAttribute("data-id");
        window.wasteDataService.updateBin(id, {
          level: Math.floor(Math.random() * 8) + 2, // 2-9%
          collectionStatus: "Collected"
        });
        playAlertBeep(false);
        showToast(`🧹 Bin <strong>${id}</strong> emptied and marked Collected.`, "success", "fa-circle-check");
        addActivityLog(`🧹 Collection completed: ${id} emptied to 5%`, "normal", "fa-circle-check");
      });
    });

    document.querySelectorAll(".btn-spike-bin").forEach(btn => {
      btn.addEventListener("click", (e) => {
        const id = e.currentTarget.getAttribute("data-id");
        const current = window.wasteDataService.getBinById(id);
        if (current) {
          const newLvl = Math.min(100, current.level + 15);
          window.wasteDataService.updateBin(id, { level: newLvl });
          showToast(`📈 Trash deposited in <strong>${id}</strong> (Now ${newLvl}%).`, "info", "fa-arrow-trend-up");
          addActivityLog(`📈 Level increased: ${id} is now ${newLvl}%`, newLvl > 85 ? "danger" : "warning", "fa-arrow-trend-up");
        }
      });
    });

    document.querySelectorAll(".btn-delete-bin").forEach(btn => {
      btn.addEventListener("click", (e) => {
        const id = e.currentTarget.getAttribute("data-id");
        if (confirm(`Remove Smart Bin node ${id} from dashboard?`)) {
          window.wasteDataService.deleteBin(id);
          showToast(`🗑️ Smart Bin ${id} removed.`, "info", "fa-trash");
          addActivityLog(`Node removed: ${id}`, "info", "fa-trash");
        }
      });
    });
  }

  // -------------------------------------------------------------
  // Data Flow & Service Subscriptions
  // -------------------------------------------------------------
  window.wasteDataService.onDataChange((allBins) => {
    binsData = allBins;
    updateKpiCards(binsData);
    updateCharts(binsData);
    renderBinsTable();
  });

  window.wasteDataService.onConnectionChange((status) => {
    connectionStatusPill.className = `connection-pill ${status.mode}`;
    if (status.mode === "firebase") {
      connectionStatusText.textContent = "Firebase Live RTDB";
      showToast("🟢 Connected to Firebase Realtime Database.", "success", "fa-cloud-bolt");
      addActivityLog("🟢 Firebase Realtime Database Synced", "info", "fa-cloud-bolt");
    } else if (status.mode === "offline") {
      connectionStatusText.textContent = "Offline";
    } else {
      connectionStatusText.textContent = "Demo Mode (Mock Data)";
    }
  });

  // Initialize service
  window.wasteDataService.init();
  initCharts();
  addActivityLog("🚀 Smart Waste Monitoring Dashboard Initialized", "info", "fa-satellite-dish");

  // -------------------------------------------------------------
  // UI Interactions & Event Listeners
  // -------------------------------------------------------------

  // Search Input
  binSearchInputEl.addEventListener("input", (e) => {
    searchQuery = e.target.value.trim();
    renderBinsTable();
  });

  // Filter Buttons
  filterBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      filterBtns.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      currentFilter = btn.getAttribute("data-filter");
      renderBinsTable();
    });
  });

  // Table Column Header Sorting
  document.querySelectorAll(".bins-table th.sortable").forEach(th => {
    th.addEventListener("click", () => {
      const col = th.getAttribute("data-sort");
      if (sortColumn === col) {
        sortDirection = sortDirection === "asc" ? "desc" : "asc";
      } else {
        sortColumn = col;
        sortDirection = "desc";
      }
      renderBinsTable();
    });
  });

  // Hackathon Live Telemetry Simulator Toggle
  liveSimToggle.addEventListener("change", (e) => {
    if (e.target.checked) {
      simToggleLabel.innerHTML = `Live Sensor Stream: <strong style="color: #34d399;">ON (3.5s)</strong>`;
      showToast("⚡ IoT Sensor simulation started (telemetry every 3.5s)", "info", "fa-microchip");
      addActivityLog("⚡ Live IoT Telemetry Simulator Started", "info", "fa-microchip");

      liveSimInterval = setInterval(() => {
        const updated = window.wasteDataService.simulateLiveSensorTick();
        if (updated && updated.length > 0) {
          const sample = updated[0];
          if (Math.random() > 0.4) {
            addActivityLog(`📡 Sensor ping: ${sample.id} level at ${sample.level}% (${sample.status})`, sample.level > 85 ? "danger" : "normal", "fa-wifi");
          }
        }
      }, 3500);
    } else {
      simToggleLabel.innerHTML = `Live Sensor Stream: <strong>OFF</strong>`;
      if (liveSimInterval) {
        clearInterval(liveSimInterval);
        liveSimInterval = null;
      }
      showToast("IoT Sensor simulation paused.", "info", "fa-pause");
      addActivityLog("⏸️ Sensor Simulation Paused", "info", "fa-pause");
    }
  });

  // Demo Button: Trigger Emergency Overflow
  triggerOverflowBtn.addEventListener("click", () => {
    // Pick any bin with level <= 80
    const nonOverflowing = binsData.filter(b => b.level <= 85);
    const target = nonOverflowing.length > 0 ? nonOverflowing[Math.floor(Math.random() * nonOverflowing.length)] : binsData[0];
    
    if (target) {
      const spikeLevel = Math.floor(Math.random() * 10) + 89; // 89-98%
      window.wasteDataService.updateBin(target.id, {
        level: spikeLevel,
        collectionStatus: "Needs Pickup"
      });
      playAlertBeep(true);
      showToast(`🚨 DEMO OVERFLOW TRIGGERED: <strong>${target.id}</strong> reached ${spikeLevel}%!`, "danger", "fa-triangle-exclamation");
      addActivityLog(`🚨 Urgent: ${target.id} at ${target.location} reached ${spikeLevel}%!`, "danger", "fa-bell");
    }
  });

  // Demo Button: Dispatch & Empty All Critical Bins
  dispatchTrucksBtn.addEventListener("click", () => {
    const critical = binsData.filter(b => b.level > 60);
    if (critical.length === 0) {
      showToast("All bins are already in optimal (normal) condition!", "info", "fa-shield-halved");
      return;
    }

    critical.forEach(b => {
      window.wasteDataService.updateBin(b.id, {
        level: Math.floor(Math.random() * 6) + 4, // 4-9%
        collectionStatus: "Collected"
      });
    });

    playAlertBeep(false);
    showToast(`🚛 Route completed: ${critical.length} bins emptied successfully!`, "success", "fa-truck-fast");
    addActivityLog(`🚛 Garbage collection trucks completed route for ${critical.length} bins.`, "normal", "fa-truck-fast");
  });

  // Demo Button: Reset Data
  resetDataBtn.addEventListener("click", () => {
    if (confirm("Reset all bins data back to the default campus hackathon sample dataset?")) {
      window.wasteDataService.resetToSampleData();
      showToast("Data reset to default campus dataset.", "info", "fa-rotate-left");
      addActivityLog("🔄 Database reset to sample initial state", "info", "fa-rotate-left");
    }
  });

  // Audio Alert Toggle
  audioAlertBtn.addEventListener("click", () => {
    audioAlertsEnabled = !audioAlertsEnabled;
    if (audioAlertsEnabled) {
      audioIcon.className = "fa-solid fa-volume-high";
      audioAlertBtn.style.color = "#34d399";
      showToast("Audio alerts enabled for overflow events.", "info", "fa-volume-high");
    } else {
      audioIcon.className = "fa-solid fa-volume-xmark";
      audioAlertBtn.style.color = "#94a3b8";
      showToast("Audio alerts muted.", "info", "fa-volume-xmark");
    }
  });

  // Export to CSV
  exportCsvBtn.addEventListener("click", () => {
    if (binsData.length === 0) {
      showToast("No data available to export.", "info", "fa-circle-exclamation");
      return;
    }

    const headers = ["Bin ID", "Location", "Zone", "Waste Type", "Waste Level (%)", "Capacity (L)", "Status", "Collection Status", "Battery (%)", "Last Updated"];
    const rows = binsData.map(b => [
      `"${b.id}"`,
      `"${b.location}"`,
      `"${b.zone || ''}"`,
      `"${b.type}"`,
      b.level,
      b.capacityLiters || 120,
      `"${b.status}"`,
      `"${b.collectionStatus || 'Scheduled'}"`,
      b.battery || 100,
      `"${b.lastUpdated || ''}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `smart_waste_report_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    showToast("📄 CSV report exported successfully.", "success", "fa-file-csv");
    addActivityLog("📄 Exported smart bins report to CSV", "info", "fa-file-csv");
  });

  // -------------------------------------------------------------
  // Modals Controller
  // -------------------------------------------------------------

  // Firebase Settings Modal
  openConfigBtn.addEventListener("click", () => {
    const cfg = window.wasteDataService.getFirebaseConfig() || {};
    fbDbUrlInput.value = cfg.databaseURL || "";
    fbApiKeyInput.value = cfg.apiKey || "";
    fbProjectIdInput.value = cfg.projectId || "";
    fbStorageBucketInput.value = cfg.storageBucket || "";
    firebaseConfigModal.classList.add("active");
  });

  closeConfigModalBtn.addEventListener("click", () => {
    firebaseConfigModal.classList.remove("active");
  });

  saveFbConfigBtn.addEventListener("click", async () => {
    const dbUrl = fbDbUrlInput.value.trim();
    const apiKey = fbApiKeyInput.value.trim();
    const projectId = fbProjectIdInput.value.trim();
    const storageBucket = fbStorageBucketInput.value.trim();

    if (!dbUrl || !apiKey) {
      alert("Please provide both Database URL and API Key.");
      return;
    }

    const config = {
      apiKey: apiKey,
      databaseURL: dbUrl,
      projectId: projectId || "smart-waste-db",
      storageBucket: storageBucket || ""
    };

    saveFbConfigBtn.disabled = true;
    saveFbConfigBtn.textContent = "Connecting...";

    try {
      await window.wasteDataService.connectFirebase(config);
      firebaseConfigModal.classList.remove("active");
      showToast("Connected to Firebase Realtime Database!", "success", "fa-fire");
    } catch (err) {
      alert(`Firebase connection error: ${err.message}\nMake sure your Firebase Realtime Database rules allow Read/Write.`);
    } finally {
      saveFbConfigBtn.disabled = false;
      saveFbConfigBtn.textContent = "Save & Connect";
    }
  });

  disconnectFbBtn.addEventListener("click", () => {
    window.wasteDataService.disconnectFirebase();
    firebaseConfigModal.classList.remove("active");
    showToast("Switched back to Mock Demo Data mode.", "info", "fa-toggle-off");
  });

  // Add Smart Bin Modal
  openAddBinBtn.addEventListener("click", () => {
    // Generate next bin ID recommendation
    const nextNum = binsData.length + 101;
    document.getElementById("newBinId").value = `BIN-${nextNum}`;
    document.getElementById("newBinLocation").value = "";
    document.getElementById("newBinZone").value = "Campus Zone";
    document.getElementById("newBinLevel").value = "30";
    addBinModal.classList.add("active");
  });

  function closeAddBinModal() {
    addBinModal.classList.remove("active");
  }

  closeAddBinModalBtn.addEventListener("click", closeAddBinModal);
  cancelAddBinBtn.addEventListener("click", closeAddBinModal);

  submitAddBinBtn.addEventListener("click", () => {
    const id = document.getElementById("newBinId").value.trim();
    const location = document.getElementById("newBinLocation").value.trim();
    const zone = document.getElementById("newBinZone").value.trim();
    const type = document.getElementById("newBinType").value;
    const capacity = Number(document.getElementById("newBinCapacity").value) || 120;
    const level = Number(document.getElementById("newBinLevel").value) || 0;
    const battery = Number(document.getElementById("newBinBattery").value) || 100;

    if (!id || !location) {
      alert("Please provide Bin ID and Location Name.");
      return;
    }

    window.wasteDataService.addBin({
      id: id,
      location: location,
      zone: zone || "General Zone",
      type: type,
      capacityLiters: capacity,
      level: level,
      battery: battery
    });

    closeAddBinModal();
    showToast(`✅ Smart Bin <strong>${id}</strong> deployed successfully!`, "success", "fa-check");
    addActivityLog(`Deployed new smart bin: ${id} at ${location}`, "normal", "fa-plus-circle");
  });

  // Close modals on overlay backdrop click
  [firebaseConfigModal, addBinModal].forEach(modal => {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) {
        modal.classList.remove("active");
      }
    });
  });

});
