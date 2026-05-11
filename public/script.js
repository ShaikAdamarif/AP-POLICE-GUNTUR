// AP Police Portal — client
(function (global) {
  const SESSION_KEY = 'pp_station_v2';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c =>
      ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
  }

  async function api(path, opts) {
    const res = await fetch(path, Object.assign({ headers: { 'Content-Type': 'application/json' } }, opts || {}));
    if (!res.ok) {
      let msg = 'Request failed';
      try { msg = (await res.json()).error || msg; } catch (_) {}
      throw new Error(msg);
    }
    return res.json();
  }

  function fileToDataURL(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  }

  function initLogin() {
    const form = document.getElementById('loginForm');
    const err = document.getElementById('err');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      err.textContent = '';
      const code = document.getElementById('stationCode').value.trim();
      try {
        const r = await api('/api/login', { method: 'POST', body: JSON.stringify({ code }) });
        sessionStorage.setItem(SESSION_KEY, r.station);
        location.href = '/dashboard';
      } catch (e2) { err.textContent = e2.message; }
    });
  }

  function initDashboard() {
    const station = sessionStorage.getItem(SESSION_KEY);
    if (!station) { location.href = '/'; return; }
    document.getElementById('stationLabel').textContent = 'Station: ' + station;
    document.getElementById('logoutBtn').addEventListener('click', () => {
      sessionStorage.removeItem(SESSION_KEY);
      location.href = '/';
    });

    const list = document.getElementById('list');
    const countLabel = document.getElementById('countLabel');
    const addForm = document.getElementById('addForm');
    const addErr = document.getElementById('addErr');
    const syncBtn = document.getElementById('syncBtn');
    const syncToast = document.getElementById('syncToast');
    const tabAdd = document.getElementById('tabAdd');
    const tabSaved = document.getElementById('tabSaved');
    const addSection = document.getElementById('addSection');
    const savedSection = document.getElementById('savedSection');
    const qrUpload = document.getElementById('qrUpload');
    const qrPreview = document.getElementById('qrPreview');
    const qrPreviewWrap = document.getElementById('qrPreviewWrap');
    const qrClear = document.getElementById('qrClear');
    let uploadedQR = '';

    function showTab(which) {
      const isAdd = which === 'add';
      tabAdd.classList.toggle('active', isAdd);
      tabSaved.classList.toggle('active', !isAdd);
      addSection.style.display = isAdd ? '' : 'none';
      savedSection.style.display = isAdd ? 'none' : '';
      if (!isAdd) sync(true);
    }
    tabAdd.addEventListener('click', () => showTab('add'));
    tabSaved.addEventListener('click', () => showTab('saved'));

    qrUpload.addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      uploadedQR = await fileToDataURL(f);
      qrPreview.src = uploadedQR;
      qrPreviewWrap.style.display = '';
    });
    qrClear.addEventListener('click', () => {
      uploadedQR = ''; qrUpload.value = ''; qrPreviewWrap.style.display = 'none';
    });

    function renderList(items) {
      countLabel.textContent = items.length + ' record' + (items.length === 1 ? '' : 's');
      if (!items.length) { list.innerHTML = '<p class="muted small">No records yet. Add one from the "Add QR Code" tab.</p>'; return; }
      list.innerHTML = '';
      const origin = location.origin;
      for (const it of items) {
        const scanUrl = origin + '/view/' + it.id;
        const card = document.createElement('div');
        card.className = 'person';
        const qrInner = it.qrImage
          ? `<img src="${esc(it.qrImage)}" class="qr-img" alt="QR" />`
          : `<canvas class="qrcanvas"></canvas>`;
        card.innerHTML = `
          <h3>${esc(it.name)}</h3>
          <div class="small"><strong>Mobile:</strong> ${esc(it.phone) || '-'}</div>
          <div class="small"><strong>Age / Gender:</strong> ${esc(it.age) || '-'} / ${esc(it.gender) || '-'}</div>
          <div class="small"><strong>Area:</strong> ${esc(it.area) || '-'}</div>
          <div class="qr-wrap">
            <a href="${esc(scanUrl)}" target="_blank" rel="noopener" title="Open profile">
              ${qrInner}
            </a>
          </div>
          <div class="small muted" style="text-align:center">Scan or tap the QR → opens profile</div>
          <div class="actions">
            <a class="btn primary" target="_blank" rel="noopener" href="${origin}/p/${esc(it.id)}">Open Profile</a>
            <a class="btn ghost" target="_blank" rel="noopener" href="${esc(it.mapsLink)}">Maps</a>
            <button class="btn danger" data-del="${esc(it.id)}">Delete</button>
          </div>`;
        list.appendChild(card);
        if (!it.qrImage) {
          const canvas = card.querySelector('.qrcanvas');
          if (global.QRCode) {
            QRCode.toCanvas(canvas, scanUrl, { width: 220, margin: 1, color: { dark: '#3a1a04', light: '#ffffff' } });
          }
        }
      }
      list.querySelectorAll('button[data-del]').forEach(b => {
        b.addEventListener('click', async () => {
          if (!confirm('Delete this record?')) return;
          try { await api('/api/persons/' + b.dataset.del, { method: 'DELETE' }); await sync(true); }
          catch (e) { alert(e.message); }
        });
      });
    }

    async function sync(silent) {
      syncBtn.classList.add('syncing');
      try {
        const items = await api('/api/persons');
        renderList(items);
        if (!silent) {
          syncToast.classList.add('show');
          setTimeout(() => syncToast.classList.remove('show'), 1400);
        }
      } catch (e) { addErr.textContent = 'Sync failed: ' + e.message; }
      finally { syncBtn.classList.remove('syncing'); }
    }

    syncBtn.addEventListener('click', () => sync(false));

    addForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      addErr.textContent = '';
      const payload = {
        name: document.getElementById('name').value.trim(),
        phone: document.getElementById('phone').value.trim(),
        age: document.getElementById('age').value.trim(),
        gender: document.getElementById('gender').value,
        address: document.getElementById('address').value.trim(),
        area: document.getElementById('area').value.trim(),
        details: document.getElementById('details').value.trim(),
        mapsLink: document.getElementById('mapsLink').value.trim(),
        qrImage: uploadedQR,
      };
      if (!payload.name) { addErr.textContent = 'Name is required'; return; }
      try {
        await api('/api/persons', { method: 'POST', body: JSON.stringify(payload) });
        addForm.reset();
        uploadedQR = ''; qrPreviewWrap.style.display = 'none';
        await sync(true);
        showTab('saved');
      } catch (err) { addErr.textContent = err.message; }
    });

    sync(true);
    setInterval(() => { if (savedSection.style.display !== 'none') sync(true); }, 20000);
  }

  global.PolicePortal = { initLogin, initDashboard };
})(window);
