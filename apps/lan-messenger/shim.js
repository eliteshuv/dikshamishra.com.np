
(function() {
  const chan = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('omnicast_lan_demo') : null;
  const sockets = [];
  const origFetch = window.fetch.bind(window);

  const DEVICES = [
    { ip: '192.168.1.101', mac: 'A4:83:E7:2F:91:0B', hostname: 'MacBook-Pro-Lab', type: 'Apple Workstation', icon: 'apple', status: 'Online (3ms)' },
    { ip: '192.168.1.108', mac: 'BC:F5:AC:44:12:9C', hostname: 'Galaxy-S24-Ultra', type: 'Android Mobile', icon: 'smartphone', status: 'Online (7ms)' },
    { ip: '192.168.1.114', mac: '3C:22:FB:88:01:4E', hostname: 'iPhone-16-Pro', type: 'Apple iOS', icon: 'apple', status: 'Online (5ms)' },
    { ip: '192.168.1.120', mac: '00:1B:63:7A:DE:10', hostname: 'Dell-Precision-Node', type: 'Windows Desktop', icon: 'monitor', status: 'Online (2ms)' },
    { ip: '192.168.1.1',   mac: 'D8:47:32:AA:55:01', hostname: 'Gateway-AX6000', type: 'Wi-Fi 6 Router', icon: 'wifi', status: 'Gateway' }
  ];

  function emitToSockets(payload) {
    const str = JSON.stringify(payload);
    sockets.forEach(s => { if (s.onmessage) s.onmessage({ data: str }); });
  }
  if (chan) {
    chan.onmessage = (ev) => emitToSockets(ev.data);
  }

  window.WebSocket = function(url) {
    const sock = { readyState: 1, url, send() {}, close() {} };
    sockets.push(sock);
    setTimeout(() => {
      if (sock.onopen) sock.onopen({});
      if (sock.onmessage) sock.onmessage({ data: JSON.stringify({ type: 'WELCOME', data: { clientIp: '192.168.1.105 (Browser Sandbox)' } }) });
    }, 150);
    return sock;
  };

  function makeQrSvgDataUrl(text) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220" viewBox="0 0 220 220"><rect width="220" height="220" fill="#ffffff"/><g fill="#0f172a"><rect x="16" y="16" width="52" height="52"/><rect x="24" y="24" width="36" height="36" fill="#fff"/><rect x="32" y="32" width="20" height="20"/><rect x="152" y="16" width="52" height="52"/><rect x="160" y="24" width="36" height="36" fill="#fff"/><rect x="168" y="32" width="20" height="20"/><rect x="16" y="152" width="52" height="52"/><rect x="24" y="160" width="36" height="36" fill="#fff"/><rect x="32" y="168" width="20" height="20"/><rect x="84" y="24" width="12" height="12"/><rect x="108" y="24" width="12" height="24"/><rect x="84" y="60" width="24" height="12"/><rect x="120" y="60" width="12" height="24"/><rect x="24" y="84" width="24" height="12"/><rect x="60" y="84" width="36" height="12"/><rect x="108" y="96" width="24" height="24"/><rect x="148" y="84" width="36" height="12"/><rect x="84" y="132" width="24" height="12"/><rect x="120" y="144" width="24" height="12"/><rect x="156" y="132" width="24" height="24"/><rect x="96" y="168" width="36" height="12"/><rect x="156" y="168" width="24" height="24"/></g><text x="110" y="212" font-size="9" text-anchor="middle" fill="#334155" font-family="monospace">OmniCast Live Sandbox</text></svg>`;
    return 'data:image/svg+xml;base64,' + btoa(svg);
  }

  window.fetch = async function(input, init) {
    const url = typeof input === 'string' ? input : input.url;
    const jsonRes = (o) => new Response(JSON.stringify(o), { status: 200, headers: { 'Content-Type': 'application/json' } });
    if (url === '/api/network-info') return jsonRes({ localIp: '192.168.1.105', broadcastIp: '192.168.1.255', udpPort: 9999, mode: 'browser-broadcastchannel' });
    if (url === '/api/devices') {
      const list = DEVICES.map(d => ({ ...d, status: `Online (${Math.floor(2 + Math.random()*12)}ms)` }));
      return jsonRes({ count: list.length, devices: list });
    }
    if (url === '/api/broadcast') {
      const b = JSON.parse((init && init.body) || '{}');
      const packet = {
        type: 'SYSTEM_ALERT',
        alert: { id: 'al-' + Date.now(), sender: b.sender || 'Host', title: b.title || 'Broadcast', message: b.message || '', level: b.level || 'info', timestamp: new Date().toLocaleTimeString() }
      };
      emitToSockets(packet);
      if (chan) chan.postMessage(packet);
      return jsonRes({ success: true, vectors: ['UDP', 'mDNS', 'WebSocket', 'BroadcastChannel'] });
    }
    if (url === '/api/qr') {
      const targetUrl = location.href;
      return jsonRes({ url: targetUrl, qr: makeQrSvgDataUrl(targetUrl) });
    }
    return origFetch(input, init);
  };
})();
