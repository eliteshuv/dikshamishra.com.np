/**
 * OmniCast Application Frontend Engine
 * Controls Radar Scanner, Device Discovery, Broadcaster Dispatch,
 * OS Native Web Notifications, Audio Chimes, and WebSocket Live Feed.
 */

document.addEventListener('DOMContentLoaded', () => {

  // DOM References
  const hostIpEl = document.getElementById('host-ip');
  const broadcastIpEl = document.getElementById('broadcast-ip');
  const wsStatusEl = document.getElementById('ws-status');
  const deviceListEl = document.getElementById('device-list');
  const deviceCountEl = document.getElementById('device-count');
  const radarBlipsContainer = document.getElementById('radar-blips-container');
  const scanBtn = document.getElementById('btn-scan');
  const scanIcon = document.getElementById('scan-icon');

  const broadcastForm = document.getElementById('broadcast-form');
  const senderInput = document.getElementById('sender-name');
  const alertTitleInput = document.getElementById('alert-title');
  const alertMsgInput = document.getElementById('alert-message');
  const alertLevelSelect = document.getElementById('alert-level');
  const soundToggle = document.getElementById('sound-toggle');

  const feedContainer = document.getElementById('feed-container');
  const emptyFeedEl = document.getElementById('empty-feed');
  const consoleBox = document.getElementById('console-box');
  const btnClearLogs = document.getElementById('btn-clear-logs');
  const btnEnableNotifications = document.getElementById('btn-enable-notifications');

  const qrModal = document.getElementById('qr-modal');
  const btnQrModal = document.getElementById('btn-qr-modal');
  const btnCloseModal = document.getElementById('btn-close-modal');
  const qrImg = document.getElementById('qr-img');
  const qrUrlText = document.getElementById('qr-url-text');
  const btnCopyUrl = document.getElementById('btn-copy-url');

  const alertAudio = document.getElementById('alert-audio');

  let wsSocket = null;
  let networkInfo = null;

  // Initialize Network Info & QR Code
  async function initNetworkInfo() {
    try {
      const res = await fetch('/api/network-info');
      networkInfo = await res.json();

      hostIpEl.textContent = networkInfo.localIp;
      broadcastIpEl.textContent = `${networkInfo.broadcastIp}:${networkInfo.udpPort}`;

      appendLog(`Server network host established: ${networkInfo.localIp}`, 'out');
    } catch (err) {
      appendLog(`Failed to fetch network info: ${err.message}`, 'err');
    }
  }

  // Connect WebSocket Stream
  function connectWebSocket() {
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${location.host}`;

    wsSocket = new WebSocket(wsUrl);

    wsSocket.onopen = () => {
      wsStatusEl.textContent = 'WebSocket Active';
      wsStatusEl.parentElement.classList.add('live-badge');
      appendLog(`Connected to live WebSocket broadcast hub (${wsUrl})`, 'out');
    };

    wsSocket.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);

        if (payload.type === 'WELCOME') {
          appendLog(`WS Handshake ACK: Client IP ${payload.data.clientIp}`, 'sys');
        } else if (payload.type === 'SYSTEM_ALERT') {
          handleIncomingAlert(payload.alert);
        }
      } catch (e) {}
    };

    wsSocket.onclose = () => {
      wsStatusEl.textContent = 'Disconnected';
      wsStatusEl.parentElement.classList.remove('live-badge');
      appendLog(`WebSocket disconnected. Reconnecting in 3s...`, 'err');
      setTimeout(connectWebSocket, 3000);
    };
  }

  // Handle Incoming Alert Packet
  function handleIncomingAlert(alertData) {
    appendLog(`[ALERT RECV] ${alertData.sender}: "${alertData.title}" -> ${alertData.message}`, 'out');

    // 1. Play Audio Chime if enabled
    if (soundToggle.checked && alertAudio) {
      alertAudio.currentTime = 0;
      alertAudio.play().catch(() => {});
    }

    // 2. Render System Alert Banner in Feed
    if (emptyFeedEl) emptyFeedEl.style.display = 'none';

    const banner = document.createElement('div');
    banner.className = `alert-banner ${alertData.level || 'info'}`;
    banner.innerHTML = `
      <div class="alert-banner-header">
        <div>
          <span class="alert-sender-tag"><i class="fa-solid fa-satellite-dish"></i> ${alertData.sender}</span>
          <strong class="alert-banner-title" style="margin-left: 8px;">${escapeHtml(alertData.title)}</strong>
        </div>
        <span class="alert-banner-time">${alertData.timestamp}</span>
      </div>
      <div class="alert-banner-body">
        ${escapeHtml(alertData.message)}
      </div>
    `;

    feedContainer.prepend(banner);

    // 3. Trigger Native OS System Notification (Desktop / Mobile Banner)
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(`[${alertData.sender}] ${alertData.title}`, {
          body: alertData.message,
          icon: 'https://cdn-icons-png.flaticon.com/512/1827/1827349.png',
          tag: alertData.id || 'omnicast-alert',
          renotify: true
        });
      } catch (err) {}
    }
  }

  // Request Native OS Notification Permission
  btnEnableNotifications.addEventListener('click', async () => {
    if (!('Notification' in window)) {
      alert('This browser does not support native OS notifications.');
      return;
    }

    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      btnEnableNotifications.innerHTML = '<i class="fa-solid fa-check"></i> OS Banners Active';
      btnEnableNotifications.classList.remove('btn-secondary');
      btnEnableNotifications.classList.add('btn-primary');
      appendLog('Native OS System Notifications permission granted!', 'sys');
      
      new Notification('OmniCast Active', {
        body: 'You will now receive native OS system notifications from nearby devices.',
        icon: 'https://cdn-icons-png.flaticon.com/512/1827/1827349.png'
      });
    } else {
      alert('Notification permission was denied. You can still view live alerts inside this dashboard feed.');
    }
  });

  // Fetch & Render Discovered Local Devices
  async function fetchDevices() {
    scanIcon.classList.add('fa-spin');
    appendLog('Initiating ARP & Subnet Ping Sweep...', 'sys');

    try {
      const res = await fetch('/api/devices');
      const data = await res.json();

      deviceCountEl.textContent = data.count;
      renderDeviceList(data.devices);
      renderRadarBlips(data.devices);

      appendLog(`Scan complete. Found ${data.count} active target nodes on subnet.`, 'out');
    } catch (err) {
      appendLog(`Device scan failed: ${err.message}`, 'err');
    } finally {
      scanIcon.classList.remove('fa-spin');
    }
  }

  // Render Device List
  function renderDeviceList(devices) {
    deviceListEl.innerHTML = '';
    devices.forEach((dev) => {
      const item = document.createElement('div');
      item.className = 'device-item';
      
      let iconClass = 'fa-laptop';
      if (dev.icon === 'apple') iconClass = 'fa-apple';
      else if (dev.icon === 'smartphone') iconClass = 'fa-mobile-screen-button';
      else if (dev.icon === 'monitor') iconClass = 'fa-desktop';
      else if (dev.icon === 'wifi') iconClass = 'fa-wifi';

      item.innerHTML = `
        <div class="device-info">
          <div class="device-icon-box">
            <i class="fa-solid ${iconClass}"></i>
          </div>
          <div>
            <div class="device-name">${escapeHtml(dev.type)} (${escapeHtml(dev.hostname)})</div>
            <div class="device-meta">IP: ${dev.ip} | MAC: ${dev.mac}</div>
          </div>
        </div>
        <div class="device-tag">
          <i class="fa-solid fa-circle-check"></i> ${dev.status}
        </div>
      `;
      deviceListEl.appendChild(item);
    });
  }

  // Render Radar Blips
  function renderRadarBlips(devices) {
    radarBlipsContainer.innerHTML = '';
    devices.forEach((dev, index) => {
      // Generate pseudo-polar coordinates for blips
      const angle = (index * 137.5) * (Math.PI / 180);
      const distance = 30 + ((index * 35) % 70);
      
      const centerX = 110;
      const centerY = 110;
      
      const x = centerX + distance * Math.cos(angle);
      const y = centerY + distance * Math.sin(angle);

      const blip = document.createElement('div');
      blip.className = 'radar-blip';
      blip.style.left = `${x}px`;
      blip.style.top = `${y}px`;
      blip.title = `${dev.type} - ${dev.ip}`;
      radarBlipsContainer.appendChild(blip);
    });
  }

  // Preset Buttons Handling
  document.querySelectorAll('.btn-preset').forEach((btn) => {
    btn.addEventListener('click', () => {
      senderInput.value = btn.dataset.sender;
      alertTitleInput.value = btn.dataset.title;
      alertMsgInput.value = btn.dataset.msg;
      alertLevelSelect.value = btn.dataset.level;

      // Pulse highlight effect
      broadcastForm.style.transition = 'outline 0.2s ease';
      broadcastForm.style.outline = '2px solid var(--primary-cyan)';
      setTimeout(() => { broadcastForm.style.outline = 'none'; }, 400);
    });
  });

  // Submit Broadcast Form
  broadcastForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const payload = {
      sender: senderInput.value.trim(),
      title: alertTitleInput.value.trim(),
      message: alertMsgInput.value.trim(),
      level: alertLevelSelect.value
    };

    appendLog(`Dispatched Broadcast Packet: [${payload.sender}] "${payload.title}"`, 'out');

    try {
      const res = await fetch('/api/broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (data.success) {
        appendLog(`[BROADCAST CONFIRMED] UDP Dispatched to ${networkInfo ? networkInfo.broadcastIp : '255.255.255.255'}, mDNS Multicast & WebSocket Active`, 'out');
      } else {
        appendLog(`Broadcast error: ${data.error}`, 'err');
      }
    } catch (err) {
      appendLog(`Failed to send broadcast request: ${err.message}`, 'err');
    }
  });

  // QR Code Modal Setup
  btnQrModal.addEventListener('click', async () => {
    try {
      const res = await fetch('/api/qr');
      const data = await res.json();

      qrImg.src = data.qr;
      qrUrlText.textContent = data.url;
      qrModal.classList.add('active');
    } catch (e) {
      alert('Failed to generate QR code.');
    }
  });

  btnCloseModal.addEventListener('click', () => qrModal.classList.remove('active'));
  qrModal.addEventListener('click', (e) => {
    if (e.target === qrModal) qrModal.classList.remove('active');
  });

  btnCopyUrl.addEventListener('click', () => {
    navigator.clipboard.writeText(qrUrlText.textContent);
    btnCopyUrl.innerHTML = '<i class="fa-solid fa-check"></i> Copied!';
    setTimeout(() => { btnCopyUrl.innerHTML = '<i class="fa-solid fa-copy"></i> Copy'; }, 2000);
  });

  // Console Utilities
  function appendLog(text, type = 'sys') {
    const timeStr = new Date().toLocaleTimeString();
    const line = document.createElement('div');
    line.className = `log-line ${type}`;
    line.innerHTML = `<span class="log-time">[${timeStr}]</span> ${escapeHtml(text)}`;
    consoleBox.appendChild(line);
    consoleBox.scrollTop = consoleBox.scrollHeight;
  }

  btnClearLogs.addEventListener('click', () => {
    consoleBox.innerHTML = '';
    appendLog('Console cleared.', 'sys');
  });

  scanBtn.addEventListener('click', fetchDevices);

  function escapeHtml(str) {
    return (str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // Run Startup Tasks
  initNetworkInfo();
  connectWebSocket();
  fetchDevices();

  // Check if browser already has notification granted
  if ('Notification' in window && Notification.permission === 'granted') {
    btnEnableNotifications.innerHTML = '<i class="fa-solid fa-check"></i> OS Banners Active';
    btnEnableNotifications.classList.remove('btn-secondary');
    btnEnableNotifications.classList.add('btn-primary');
  }
});
