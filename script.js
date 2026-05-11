// Police Portal — static, browser-only version.
// Data is stored in localStorage so nothing is lost between visits on the same device.
(function (global) {
  const STATION_CODE = 'old guntur'; // accepted login code (case-insensitive)
  const STORAGE_KEY = 'pp_persons_v1';
  const SESSION_KEY = 'pp_station';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function load() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
    catch { return []; }
  }
  function save(list) { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function buildQrPayload(it) {
    return [
      'POLICE PORTAL RECORD',
      '--------------------',
      'Name   : ' + (it.name || ''),
      'Phone  : ' + (it.phone || ''),
      'Details: ' + (it.details || '-'),
      '',
      'Location (Google Maps):',
      it.mapsLink || ''
    ].join('\n');
  }

  function initLogin() {
    const form = document.getElementById('loginForm');
    const err = document.getElementById('err');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      err.textContent = '';
      const code = document.getElementById('stationCode').value.trim();
      if (code.toLowerCase() !== STATION_CODE) {
        err.textContent = 'Invalid station code';
        return;
      }
      sessionStorage.setItem(SESSION_KEY, code);
      location.href = 'dashboard.html';
    });
  }

  function initDashboard() {
    const station = sessionStorage.getItem(SESSION_KEY);
    if (!station) { location.href = 'index.html'; return; }
    document.getElementById('stationLabel').textContent = 'Station: ' + station;
    document.getElementById('logoutBtn').addEventListener('click', () => {
      sessionStorage.removeItem(SESSION_KEY);
      location.href = 'index.html';
    });

    const list = document.getElementById('list');
    const addForm = document.getElementById('addForm');
    const addErr = document.getElementById('addErr');

    function render() {
      const items = load();
      if (!items.length) { list.innerHTML = '<p class="muted small">No records yet.</p>'; return; }
      list.innerHTML = '';
      for (const it of items) {
        const card = document.createElement('div');
        card.className = 'person';
        card.innerHTML = `
          <h3>${esc(it.name)}</h3>
          <div class="small"><strong>Phone:</strong> ${esc(it.phone)}</div>
          <div class="small"><strong>Maps:</strong> <a href="${esc(it.mapsLink)}" target="_blank" rel="noopener">open</a></div>
          ${it.details ? `<div class="small"><strong>Details:</strong> ${esc(it.details)}</div>` : ''}
          <canvas class="qrcanvas"></canvas>
          <div class="small muted">QR contains all the details above.</div>
          <div class="actions">
            <a class="btn primary" target="_blank" rel="noopener" href="${esc(it.mapsLink)}">Open Maps</a>
            <button class="btn ghost" data-copy="${esc(it.mapsLink)}">Copy Link</button>
            <button class="btn danger" data-del="${esc(it.id)}">Delete</button>
          </div>
        `;
        list.appendChild(card);
        const canvas = card.querySelector('.qrcanvas');
        QRCode.toCanvas(canvas, buildQrPayload(it), { width: 220, margin: 1, errorCorrectionLevel: 'M' }, () => {});
      }
    }

    addForm.addEventListener('submit', (e) => {
      e.preventDefault();
      addErr.textContent = '';
      const it = {
        id: uid(),
        name: document.getElementById('name').value.trim(),
        phone: document.getElementById('phone').value.trim(),
        mapsLink: document.getElementById('mapsLink').value.trim(),
        details: document.getElementById('details').value.trim(),
        createdAt: new Date().toISOString()
      };
      if (!it.name || !it.phone || !it.mapsLink) { addErr.textContent = 'Please fill all required fields'; return; }
      const items = load();
      items.unshift(it);
      save(items);
      addForm.reset();
      render();
    });

    list.addEventListener('click', async (e) => {
      const copy = e.target.getAttribute('data-copy');
      const del = e.target.getAttribute('data-del');
      if (copy) {
        try { await navigator.clipboard.writeText(copy); e.target.textContent = 'Copied!'; setTimeout(() => e.target.textContent = 'Copy Link', 1200); }
        catch { alert(copy); }
      }
      if (del) {
        if (!confirm('Delete this record?')) return;
        save(load().filter(x => x.id !== del));
        render();
      }
    });

    document.getElementById('refreshBtn').addEventListener('click', render);
    render();
  }

  global.PolicePortal = { initLogin, initDashboard };
})(window);
