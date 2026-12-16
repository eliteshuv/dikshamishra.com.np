
(function() {
  const chan = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('omnibeacon_demo') : null;
  const sockets = [];
  const origFetch = window.fetch.bind(window);
  let activeBroadcast = null;

  const PRESETS = [
    { key: 'ios_airpods', label: '🎧 AirPods Proximity Popup', platform: 'Apple iOS (0x004C)', description: 'BLE Continuity AirPods pairing alert' },
    { key: 'ios_nearby_setup', label: '📱 Apple Nearby Setup', platform: 'Apple iOS (0x004C)', description: 'iOS Nearby Action sheet trigger' },
    { key: 'ios_handoff', label: '🔄 Apple Handoff Beacon', platform: 'macOS / iOS', description: 'Continuity Handoff advertisement' },
    { key: 'android_fastpair', label: '🤖 Android Fast Pair', platform: 'Google (0x00E0)', description: 'Fast Pair service UUID discovery' },
    { key: 'windows_swiftpair', label: '💻 Windows Swift Pair', platform: 'Microsoft (0x0006)', description: 'Windows 10/11 BLE notification toast' },
    { key: 'custom_name', label: '📡 Custom BLE + mDNS Name', platform: 'Cross-Platform', description: 'Broadcast custom beacon text over BLE & mDNS' }
  ];

  let btDevices = [
    { address: 'A4:83:E7:10:22:9F', name: 'Shuvam iPhone 16 Pro', rssi: -52, type: 'BLE', vendor: 'Apple Inc.', category: 'iPhone' },
    { address: 'BC:F5:AC:89:41:2B', name: 'Galaxy S24 Ultra', rssi: -64, type: 'BLE', vendor: 'Samsung Electronics', category: 'Android' },
    { address: '28:11:A5:77:09:C1', name: 'AirPods Pro (2nd Gen)', rssi: -47, type: 'BLE', vendor: 'Apple Inc.', category: 'AirPods' },
    { address: '9C:B6:D0:33:14:AA', name: 'MacBook Pro M3', rssi: -71, type: 'BLE', vendor: 'Apple Inc.', category: 'Mac' },
    { address: 'E4:5F:01:44:88:12', name: 'Pixel Watch 3', rssi: -78, type: 'BLE', vendor: 'Google', category: 'Watch' }
  ];
  let wifiNets = [
    { bssid: 'D8:47:32:AA:55:01', ssid: 'Lab-5GHz-Mesh', rssi: -49 },
    { bssid: 'C0:25:E9:12:44:7B', ssid: 'Campus-Eduroam', rssi: -68 },
    { bssid: 'F4:F2:6D:90:1A:3C', ssid: 'IoT-Telemetry-AP', rssi: -82 }
  ];

  function jitterDevices() {
    btDevices = btDevices.map(d => ({ ...d, rssi: Math.max(-96, Math.min(-35, d.rssi + Math.round((Math.random()-0.5)*6))) }));
    wifiNets = wifiNets.map(w => ({ ...w, rssi: Math.max(-95, Math.min(-38, w.rssi + Math.round((Math.random()-0.5)*4))) }));
  }

  function emitAll(payload) {
    const s = JSON.stringify(payload);
    sockets.forEach(ws => { if (ws.onmessage) ws.onmessage({ data: s }); });
  }
  if (chan) chan.onmessage = ev => emitAll(ev.data);

  setInterval(() => {
    jitterDevices();
    emitAll({ type: 'telemetry', bt_devices: btDevices, wifi_networks: wifiNets, active_broadcast: activeBroadcast });
  }, 3500);

  window.WebSocket = function(url) {
    const ws = { readyState: 1, url, send() {}, close() {} };
    sockets.push(ws);
    setTimeout(() => {
      if (ws.onopen) ws.onopen({});
      if (ws.onmessage) ws.onmessage({ data: JSON.stringify({ type: 'init', bt_devices: btDevices, wifi_networks: wifiNets, active_broadcast: activeBroadcast }) });
    }, 150);
    return ws;
  };

  window.fetch = async function(input, init) {
    const url = typeof input === 'string' ? input : input.url;
    const jsonRes = (o) => new Response(JSON.stringify(o), { status: 200, headers: { 'Content-Type': 'application/json' } });
    if (url.includes('/api/network/info')) {
      const receiverUrl = new URL('./receive.html', location.href).href;
      return jsonRes({ ip: '192.168.1.105', port: 8000, receiver_url: receiverUrl });
    }
    if (url.includes('/api/message/presets')) return jsonRes({ presets: PRESETS });
    if (url.includes('/api/devices')) { jitterDevices(); return jsonRes({ bluetooth: btDevices, wifi: wifiNets }); }
    if (url.includes('/api/broadcast/send')) {
      const b = JSON.parse((init && init.body) || '{}');
      activeBroadcast = { ...b, timestamp: new Date().toLocaleTimeString(), id: 'bc-' + Date.now() };
      const notif = { type: 'notification', data: activeBroadcast, message: b.message, level: b.level, sender: b.sender_name, timestamp: activeBroadcast.timestamp };
      emitAll(notif);
      if (chan) chan.postMessage(notif);
      return jsonRes({ ok: true, broadcast: activeBroadcast });
    }
    if (url.includes('/api/broadcast/stop')) {
      activeBroadcast = null;
      const stopMsg = { type: 'broadcast_stop' };
      emitAll(stopMsg);
      if (chan) chan.postMessage(stopMsg);
      return jsonRes({ ok: true });
    }
    if (url.includes('/api/status')) {
      return jsonRes({
        advertisement: { active: !!activeBroadcast },
        mdns: { active: true },
        connected_ws_clients: Math.max(2, sockets.length + 1)
      });
    }
    return origFetch(input, init);
  };
})();
