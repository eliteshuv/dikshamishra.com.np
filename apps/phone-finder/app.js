/* app.js — OmniBeacon Commander Frontend Logic */

const API = location.origin;
let ws = null;
let selectedPreset = 'custom_name';
let selectedDuration = 30;
let networkInfo = null;
let activeBroadcast = null;
let allDevices = { bluetooth: [], wifi: [] };

/* ── DOM Refs ── */
const statusDot           = document.getElementById('status-dot');
const statusText          = document.getElementById('status-text');
const deviceList          = document.getElementById('device-list');
const deviceCountEl       = document.getElementById('device-count');
const scanBtn             = document.getElementById('scan-btn');
const presetGrid          = document.getElementById('preset-grid');
const msgText             = document.getElementById('msg-text');
const msgLevel            = document.getElementById('msg-level');
const msgSender           = document.getElementById('msg-sender');
const broadcastSendBtn    = document.getElementById('broadcast-send-btn');
const broadcastStopBtn    = document.getElementById('broadcast-stop-btn');
const broadcastBar        = document.getElementById('broadcast-status');
const broadcastMsg        = document.getElementById('broadcast-msg');
const activeBroadcastTag  = document.getElementById('active-broadcast-tag');
const connectedBadge      = document.getElementById('connected-receivers-badge');
const statusBleVal        = document.getElementById('status-ble-val');
const statusMdnsVal       = document.getElementById('status-mdns-val');
const statusClientsVal    = document.getElementById('status-clients-val');
const receiverLinkBtn     = document.getElementById('receiverLinkBtn');
const qrModal             = document.getElementById('qr-modal');
const qrUrlText           = document.getElementById('qr-url-text');
const toastWrap           = document.getElementById('toast-wrap');

/* ── Preset helpers ── */
function setMessage(txt) {
  msgText.value = txt;
}

/* Load Network Info */
async function loadNetworkInfo() {
  try {
    const res = await fetch(`${API}/api/network/info`);
    networkInfo = await res.json();
    if (receiverLinkBtn && networkInfo.receiver_url) {
      receiverLinkBtn.href = networkInfo.receiver_url;
    }
    const qrText = document.getElementById('qrUrlText');
    if (qrText && networkInfo.receiver_url) {
      qrText.innerText = networkInfo.receiver_url;
    }
  } catch (e) {
    console.warn('Network info error:', e);
  }
}

/* Load Vector Presets */
async function loadPresets() {
  try {
    const res = await fetch(`${API}/api/message/presets`);
    const data = await res.json();
    renderPresets(data.presets || []);
  } catch (e) {
    if (presetGrid) {
      presetGrid.innerHTML = '<div class="empty-state">⚠️ Backend offline — start main.py</div>';
    }
  }
}

function renderPresets(presets) {
  if (!presetGrid) return;
  presetGrid.innerHTML = presets.map(p => {
    const isSelected = p.key === selectedPreset;
    return `
      <div class="preset-card ${isSelected ? 'selected' : ''}"
           id="preset-${p.key}"
           onclick="selectPreset('${p.key}')"
           title="${p.description}">
        <div class="preset-label">${p.label}</div>
        <div class="preset-platform">${p.platform}</div>
      </div>`;
  }).join('');
}

function selectPreset(key) {
  selectedPreset = key;
  document.querySelectorAll('.preset-card').forEach(c => c.classList.remove('selected'));
  const card = document.getElementById(`preset-${key}`);
  if (card) card.classList.add('selected');
}

/* Duration chips */
document.addEventListener('click', e => {
  if (e.target.classList.contains('dur-chip')) {
    document.querySelectorAll('.dur-chip').forEach(c => c.classList.remove('selected'));
    e.target.classList.add('selected');
    selectedDuration = parseInt(e.target.dataset.sec, 10);
  }
});

/* Send Multi-Vector Broadcast */
async function sendBroadcast() {
  const message = msgText.value.trim() || 'Hello Nearby Devices!';
  const level = msgLevel.value;
  const sender_name = msgSender.value.trim() || 'OmniBeacon Host';
  const use_ble = document.getElementById('toggle-ble').checked;
  const use_mdns = document.getElementById('toggle-mdns').checked;
  const use_web_push = document.getElementById('toggle-webpush').checked;

  broadcastSendBtn.disabled = true;
  broadcastSendBtn.innerHTML = '<span class="spinner"></span> Broadcasting…';

  try {
    const payload = {
      preset_key: selectedPreset,
      message: message,
      level: level,
      sender_name: sender_name,
      use_ble: use_ble,
      use_mdns: use_mdns,
      use_web_push: use_web_push,
      duration: selectedDuration
    };

    const res = await fetch(`${API}/api/broadcast/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await res.json();
    if (data.ok) {
      activeBroadcast = data.broadcast;
      updateBroadcastStatusUI(true, `Broadcasting "${message}" across selected vectors for ${selectedDuration}s`);
      toast(`📡 Broadcast active! Sent to nearby devices & connected clients.`, 'success');
    } else {
      toast(`❌ Broadcast failed: ${data.message || 'Unknown error'}`, 'error');
    }
  } catch (e) {
    toast(`❌ Failed to reach backend`, 'error');
  } finally {
    broadcastSendBtn.disabled = false;
    broadcastSendBtn.innerHTML = '📡 Broadcast to Nearby Devices';
  }
}

async function stopBroadcast() {
  try {
    await fetch(`${API}/api/broadcast/stop`, { method: 'POST' });
    activeBroadcast = null;
    updateBroadcastStatusUI(false, 'Broadcast stopped');
    toast('⏹ Broadcast stopped.', 'info');
  } catch (e) {
    console.error(e);
  }
}

function updateBroadcastStatusUI(isActive, msg) {
  if (broadcastBar) {
    if (isActive) {
      broadcastBar.classList.remove('hidden');
      broadcastMsg.innerText = msg;
      activeBroadcastTag.className = 'badge badge-active';
      activeBroadcastTag.innerText = 'BROADCASTING';
    } else {
      broadcastBar.classList.add('hidden');
      activeBroadcastTag.className = 'badge badge-idle';
      activeBroadcastTag.innerText = 'IDLE';
    }
  }
}

/* Render Devices Table & Radar Blips */
function renderDevices(bt, wifi) {
  allDevices = { bluetooth: bt || [], wifi: wifi || [] };
  const combined = [
    ...bt.map(d => ({ ...d, _source: 'bt' })),
    ...wifi.map(n => ({
      address: n.bssid || 'wifi',
      name: n.ssid || 'Hidden Network',
      rssi: n.rssi,
      type: 'WiFi',
      vendor: 'Wi-Fi Network',
      category: 'Router / AP',
      _source: 'wifi'
    }))
  ].sort((a, b) => (b.rssi ?? -999) - (a.rssi ?? -999));

  if (deviceCountEl) {
    deviceCountEl.innerText = combined.length;
  }

  if (!deviceList) return;

  if (combined.length === 0) {
    deviceList.innerHTML = `<div class="empty-state">No nearby devices detected yet. Scanning...</div>`;
    return;
  }

  deviceList.innerHTML = combined.map(d => {
    const icon = getDeviceIcon(d);
    const name = d.name && d.name !== 'Unknown' ? escHtml(d.name) : '<span style="color:var(--text-3);font-style:italic">Unknown Device</span>';
    const addr = (d.address || '').substring(0, 17);
    const rssiTxt = d.rssi ? `${d.rssi} dBm` : 'N/A';

    return `
      <div class="device-card">
        <div class="device-main">
          <span class="device-icon">${icon}</span>
          <div>
            <div class="device-name">${name}</div>
            <div class="device-sub">${d.category || d.vendor || d.type} • ${escHtml(addr)}</div>
          </div>
        </div>
        <div class="device-right">
          <div class="device-rssi">${rssiTxt}</div>
        </div>
      </div>`;
  }).join('');

  updateRadarBlips(combined);
}

function getDeviceIcon(d) {
  const cat = (d.category || '').toLowerCase();
  const name = (d.name || '').toLowerCase();

  if (cat.includes('iphone') || name.includes('iphone')) return '📱';
  if (cat.includes('mac') || name.includes('mac')) return '💻';
  if (cat.includes('airpods') || name.includes('airpods')) return '🎧';
  if (cat.includes('watch') || name.includes('watch')) return '⌚';
  if (cat.includes('pixel') || cat.includes('android') || name.includes('galaxy')) return '🤖';
  if (d.type === 'WiFi') return '📶';
  return '📡';
}

function updateRadarBlips(devices) {
  const group = document.getElementById('radar-blips-group');
  if (!group) return;

  group.innerHTML = '';
  // Top 8 closest devices on radar
  const closest = devices.slice(0, 8);

  closest.forEach((d, idx) => {
    if (d.rssi == null) return;
    // Map RSSI (-100 to -30) to radius (120 to 20)
    const pct = Math.max(0, Math.min(1, (d.rssi + 100) / 70));
    const radius = 120 - pct * 100;
    const angle = (idx / closest.length) * Math.PI * 2 + (Date.now() / 8000);
    const cx = 140 + Math.cos(angle) * radius;
    const cy = 140 + Math.sin(angle) * radius;

    const color = d.rssi >= -65 ? '#10b981' : d.rssi >= -80 ? '#f59e0b' : '#00f0ff';

    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', cx);
    circle.setAttribute('cy', cy);
    circle.setAttribute('r', 5);
    circle.setAttribute('fill', color);
    circle.setAttribute('opacity', 0.9);

    const title = document.createElementNS('http://www.w3.org/2000/svg', 'title');
    title.textContent = `${d.name || 'Device'} (${d.rssi} dBm)`;
    circle.appendChild(title);

    group.appendChild(circle);
  });
}

function escHtml(s) {
  return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

/* Refresh Scanner */
async function triggerScan() {
  if (scanBtn) {
    scanBtn.disabled = true;
    scanBtn.innerText = 'Scanning…';
  }
  try {
    const res = await fetch(`${API}/api/devices`);
    const data = await res.json();
    renderDevices(data.bluetooth || [], data.wifi || []);
  } catch (e) {
    console.error(e);
  } finally {
    if (scanBtn) {
      scanBtn.disabled = false;
      scanBtn.innerText = '🔄 Refresh Scanner';
    }
  }
}

/* Modal functions */
function openQRModal() {
  loadNetworkInfo();
  if (qrModal) qrModal.classList.remove('hidden');
}

function closeQRModal() {
  if (qrModal) qrModal.classList.add('hidden');
}

function copyReceiverURL() {
  if (networkInfo && networkInfo.receiver_url) {
    navigator.clipboard.writeText(networkInfo.receiver_url);
    toast('📋 Receiver link copied to clipboard!', 'info');
  }
}

/* WebSockets connection */
function connectWS() {
  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(`${protocol}//${location.host}/ws`);

  ws.onopen = () => {
    if (statusDot) statusDot.className = 'status-dot online';
    if (statusText) statusText.innerText = 'Commander Connected';
  };

  ws.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      if (data.type === 'telemetry' || data.type === 'init') {
        renderDevices(data.bt_devices || [], data.wifi_networks || []);
        if (data.active_broadcast) {
          updateBroadcastStatusUI(true, `Active Broadcast: "${data.active_broadcast.message}"`);
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  ws.onclose = () => {
    if (statusDot) statusDot.className = 'status-dot';
    if (statusText) statusText.innerText = 'Reconnecting…';
    setTimeout(connectWS, 3000);
  };
}

/* System Status Polling */
function startStatusPoll() {
  setInterval(async () => {
    try {
      const res = await fetch(`${API}/api/status`);
      const data = await res.json();
      if (statusBleVal) statusBleVal.innerText = data.advertisement.active ? 'Broadcasting' : 'Ready';
      if (statusMdnsVal) statusMdnsVal.innerText = data.mdns.active ? 'Active' : 'Standby';
      if (statusClientsVal) statusClientsVal.innerText = `${data.connected_ws_clients} Connected`;
      if (connectedBadge) connectedBadge.innerText = `${data.connected_ws_clients} Connected Receivers`;
    } catch (e) {}
  }, 4000);
}

/* Toast */
function toast(msg, type = 'info') {
  if (!toastWrap) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = msg;
  toastWrap.appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

/* Initialize */
window.addEventListener('load', () => {
  loadNetworkInfo();
  loadPresets();
  connectWS();
  triggerScan();
  startStatusPoll();
});
