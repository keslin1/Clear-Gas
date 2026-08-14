/* ============================================================
   CLEARGAS — Espas Sekretè (Biwo)
   ============================================================ */

CGPinGate.init({ code: '2018', role: 'secretaire', skipIfSession: true });

let currentFilter = 'all';
let currentSearch = '';
let editingClientId = null;
let editingFromTerrainId = null;

/* ---------- Boot ---------- */
document.addEventListener('DOMContentLoaded', renderAll);
// Also render once immediately in case DOMContentLoaded already fired (script at end of body)
renderAll();

function renderAll() {
  renderStats();
  renderDueBanner();
  renderTerrainInbox();
  renderClientList();
}

/* ---------- Stats + due banner ---------- */
function renderStats() {
  const clients = cgGetClients();
  const complete = clients.filter(cgIsProfileComplete).length;
  const due = clients.filter(c => ['overdue','due-soon'].includes(cgRemiseStatus(c))).length;
  document.getElementById('statTotal').textContent = clients.length;
  document.getElementById('statComplete').textContent = complete;
  document.getElementById('statIncomplete').textContent = clients.length - complete;
  document.getElementById('statDue').textContent = due;
}

function renderDueBanner() {
  const clients = cgGetClients();
  const due = clients
    .map(c => ({ c, status: cgRemiseStatus(c), days: cgDaysUntil(cgRemiseDate(c.lastPurchaseDate, c.bottleSize)) }))
    .filter(x => x.status === 'overdue' || x.status === 'due-soon')
    .sort((a, b) => a.days - b.days);

  const banner = document.getElementById('dueBanner');
  const list = document.getElementById('dueList');
  if (!due.length) { banner.style.display = 'none'; return; }
  banner.style.display = 'block';
  list.innerHTML = due.map(({ c, days }) => `
    <div class="due-item">
      <span>👤 <b>${escapeHtml(c.fullName || 'Kliyan san non')}</b> · ${c.bottleSize} lb</span>
      <span class="due-tag">${days <= 0 ? `Anreta ${Math.abs(days)}j` : `Nan ${days}j`}</span>
    </div>
  `).join('');
  list.querySelectorAll('.due-item').forEach((el, i) => {
    el.style.cursor = 'pointer';
    el.addEventListener('click', () => openClientSheet(due[i].c.id));
  });
}

/* ---------- Terrain inbox ---------- */
function renderTerrainInbox() {
  const entries = cgGetTerrainEntries();
  const wrap = document.getElementById('terrainInbox');
  const list = document.getElementById('terrainList');
  document.getElementById('terrainCount').textContent = entries.length;
  if (!entries.length) { wrap.style.display = 'none'; return; }
  wrap.style.display = 'block';
  list.innerHTML = entries.map(e => `
    <div class="terrain-card" data-id="${e.id}">
      <img src="${e.photo}" alt="">
      <div class="info">
        <b>${escapeHtml(e.clientName)}</b>
        <span>${escapeHtml(e.clientPhone)} · ${e.bottleSize} lb · ${cgFormatDate(e.timestamp)}</span>
      </div>
      <button data-convert="${e.id}">Kreye pwofil</button>
    </div>
  `).join('');
  list.querySelectorAll('[data-convert]').forEach(btn => {
    btn.addEventListener('click', () => convertTerrainEntry(btn.getAttribute('data-convert')));
  });
}

function convertTerrainEntry(id) {
  const entry = cgGetTerrainEntries().find(e => e.id === id);
  if (!entry) return;
  editingClientId = cgUid();
  editingFromTerrainId = id;
  openSheet({
    id: editingClientId,
    fullName: entry.clientName,
    phone: entry.clientPhone,
    whatsapp: entry.clientPhone,
    nif: '',
    bottleSize: entry.bottleSize,
    lastPurchaseDate: entry.timestamp.slice(0, 10),
    gps: entry.gps,
    photo: entry.photo,
    note: entry.note || ''
  }, 'Kreye pwofil apati teren');
}

/* ---------- Search / autocomplete ---------- */
const searchInput = document.getElementById('searchInput');
const suggBox = document.getElementById('searchSuggestions');

searchInput.addEventListener('input', () => {
  currentSearch = searchInput.value.trim().toLowerCase();
  renderClientList();
  if (currentSearch.length >= 1) {
    const matches = cgGetClients().filter(c =>
      (c.fullName || '').toLowerCase().includes(currentSearch) ||
      (c.phone || '').includes(currentSearch)
    ).slice(0, 6);
    if (matches.length) {
      suggBox.innerHTML = matches.map(c => `
        <div class="sugg-item" data-id="${c.id}">
          ${highlightMatch(c.fullName || 'Kliyan san non', currentSearch)}
          <span>${escapeHtml(c.phone || '—')}</span>
        </div>
      `).join('');
      suggBox.classList.add('show');
      suggBox.querySelectorAll('.sugg-item').forEach(item => {
        item.addEventListener('click', () => {
          openClientSheet(item.getAttribute('data-id'));
          suggBox.classList.remove('show');
        });
      });
    } else {
      suggBox.classList.remove('show');
    }
  } else {
    suggBox.classList.remove('show');
  }
});
document.addEventListener('click', (e) => {
  if (!suggBox.contains(e.target) && e.target !== searchInput) suggBox.classList.remove('show');
});

function highlightMatch(text, term) {
  const idx = text.toLowerCase().indexOf(term);
  if (idx === -1) return escapeHtml(text);
  return escapeHtml(text.slice(0, idx)) + '<mark>' + escapeHtml(text.slice(idx, idx + term.length)) + '</mark>' + escapeHtml(text.slice(idx + term.length));
}

/* ---------- Filters ---------- */
document.querySelectorAll('.filter-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    currentFilter = tab.getAttribute('data-filter');
    renderClientList();
  });
});

/* ---------- Client list ---------- */
function renderClientList() {
  let clients = cgGetClients();

  if (currentSearch) {
    clients = clients.filter(c =>
      (c.fullName || '').toLowerCase().includes(currentSearch) ||
      (c.phone || '').includes(currentSearch)
    );
  }
  if (currentFilter === 'complete') clients = clients.filter(cgIsProfileComplete);
  if (currentFilter === 'incomplete') clients = clients.filter(c => !cgIsProfileComplete(c));
  if (currentFilter === 'due') clients = clients.filter(c => ['overdue','due-soon'].includes(cgRemiseStatus(c)));

  clients.sort((a, b) => (a.fullName || '').localeCompare(b.fullName || ''));

  document.getElementById('clientCount').textContent = clients.length;
  const listEl = document.getElementById('clientList');
  const emptyEl = document.getElementById('emptyState');

  if (!clients.length) {
    listEl.innerHTML = '';
    emptyEl.style.display = 'block';
    return;
  }
  emptyEl.style.display = 'none';

  listEl.innerHTML = clients.map(c => {
    const complete = cgIsProfileComplete(c);
    const status = cgRemiseStatus(c);
    const initials = (c.fullName || '?').trim().split(/\s+/).map(w => w[0]).slice(0,2).join('').toUpperCase();
    const avatar = c.photo
      ? `<img class="client-avatar" src="${c.photo}" alt="">`
      : `<div class="client-avatar">${initials}</div>`;
    let statusBadge = complete
      ? `<span class="badge badge-green">✓ Konplè</span>`
      : `<span class="badge badge-warn">Enkonplè</span>`;
    let dueBadge = '';
    if (status === 'overdue') dueBadge = `<span class="badge badge-danger">⏰ Anreta</span>`;
    else if (status === 'due-soon') dueBadge = `<span class="badge badge-warn">🔔 Byento</span>`;

    return `
      <div class="client-card" data-id="${c.id}">
        ${avatar}
        <div class="client-info">
          <div class="cname">${escapeHtml(c.fullName || 'Kliyan san non')}</div>
          <div class="cmeta">${statusBadge}${dueBadge}<span>${c.bottleSize ? c.bottleSize + ' lb' : ''}</span></div>
        </div>
        <div class="client-actions">
          ${c.phone ? `<button class="wa-btn" data-wa="${c.id}">🟢</button>` : ''}
        </div>
      </div>
    `;
  }).join('');

  listEl.querySelectorAll('.client-card').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('.wa-btn')) return;
      openClientSheet(card.getAttribute('data-id'));
    });
  });
  listEl.querySelectorAll('.wa-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const c = cgGetClients().find(x => x.id === btn.getAttribute('data-wa'));
      if (c) openWhatsapp(c);
    });
  });
}

function openWhatsapp(c) {
  const phone = c.whatsapp || c.phone;
  const msg = `Bonjou ${c.fullName || ''}, se ClearGas. `;
  window.open(cgWhatsappLink(phone, msg), '_blank');
}

/* ---------- Sheet (add / edit) ---------- */
const overlay = document.getElementById('sheetOverlay');

document.getElementById('btnAddClient').addEventListener('click', () => {
  editingClientId = cgUid();
  editingFromTerrainId = null;
  openSheet({ id: editingClientId }, 'Nouvo kliyan');
});

function openClientSheet(id) {
  const c = cgGetClients().find(x => x.id === id);
  if (!c) return;
  editingClientId = id;
  editingFromTerrainId = null;
  openSheet(c, 'Pwofil kliyan');
}

function openSheet(c, title) {
  document.getElementById('sheetTitle').textContent = title;
  document.getElementById('sfFullName').value = c.fullName || '';
  document.getElementById('sfPhone').value = c.phone || '';
  document.getElementById('sfWhatsapp').value = c.whatsapp || '';
  document.getElementById('sfNif').value = c.nif || '';
  document.getElementById('sfBottleSize').value = c.bottleSize || '25';
  document.getElementById('sfLastPurchase').value = c.lastPurchaseDate ? c.lastPurchaseDate.slice(0,10) : '';
  document.getElementById('sfNote').value = c.note || '';

  const photoImg = document.getElementById('sheetPhoto');
  const photoEmpty = document.getElementById('sheetPhotoEmpty');
  if (c.photo) { photoImg.src = c.photo; photoImg.style.display = 'block'; photoEmpty.style.display = 'none'; }
  else { photoImg.style.display = 'none'; photoEmpty.style.display = 'flex'; }

  const gpsWrap = document.getElementById('sfGpsDisplay');
  if (c.gps && c.gps.lat) {
    gpsWrap.innerHTML = `<span>${c.gps.lat}, ${c.gps.lng}</span><a href="${c.gps.mapsLink}" target="_blank" style="color:var(--green-300); font-weight:700; font-size:12px;">Kat ↗</a>`;
  } else {
    gpsWrap.innerHTML = `<span>Pa kaptire nan teren ankò</span>`;
  }
  window._sheetGps = c.gps || null;
  window._sheetPhoto = c.photo || null;

  updateRemiseInfo();
  overlay.style.display = 'flex';
}

function closeSheet() {
  overlay.style.display = 'none';
  editingClientId = null;
  editingFromTerrainId = null;
}
document.getElementById('sheetClose').addEventListener('click', closeSheet);
overlay.addEventListener('click', (e) => { if (e.target === overlay) closeSheet(); });

function updateRemiseInfo() {
  const size = document.getElementById('sfBottleSize').value;
  const last = document.getElementById('sfLastPurchase').value;
  const box = document.getElementById('remiseInfo');
  if (!last) { box.style.display = 'none'; return; }
  const remise = cgRemiseDate(last, size);
  const days = cgDaysUntil(remise);
  box.style.display = 'block';
  let tone = 'rgba(46,158,91,.15)', border = 'rgba(46,158,91,.35)', label = `✓ Pwochen remiz: ${cgFormatDate(remise)} (nan ${days} jou)`;
  if (days <= 0) { tone = 'rgba(225,82,82,.15)'; border='rgba(225,82,82,.4)'; label = `⏰ Dat remiz depase depi ${Math.abs(days)} jou (${cgFormatDate(remise)})`; }
  else if (days <= 5) { tone = 'rgba(224,166,58,.15)'; border='rgba(224,166,58,.4)'; label = `🔔 Pwochen remiz byento: ${cgFormatDate(remise)} (nan ${days} jou)`; }
  box.style.background = tone;
  box.style.borderColor = border;
  box.textContent = label;
}
document.getElementById('sfBottleSize').addEventListener('change', updateRemiseInfo);
document.getElementById('sfLastPurchase').addEventListener('change', updateRemiseInfo);

document.getElementById('sheetSave').addEventListener('click', () => {
  const fullName = document.getElementById('sfFullName').value.trim();
  if (!fullName) { cgToast('Antre non kliyan an', 'error'); return; }

  const client = {
    id: editingClientId,
    fullName,
    phone: document.getElementById('sfPhone').value.trim(),
    whatsapp: document.getElementById('sfWhatsapp').value.trim(),
    nif: document.getElementById('sfNif').value.trim(),
    bottleSize: document.getElementById('sfBottleSize').value,
    lastPurchaseDate: document.getElementById('sfLastPurchase').value || null,
    note: document.getElementById('sfNote').value.trim(),
    gps: window._sheetGps || null,
    photo: window._sheetPhoto || null
  };
  cgUpsertClient(client);
  if (editingFromTerrainId) cgRemoveTerrainEntry(editingFromTerrainId);
  closeSheet();
  renderAll();
  cgToast('Pwofil kliyan anrejistre ✓', 'success');
});

document.getElementById('sheetDelete').addEventListener('click', () => {
  if (!editingClientId) return;
  if (!cgGetClients().find(c => c.id === editingClientId)) { closeSheet(); return; }
  if (confirm('Efase pwofil kliyan sa a nèt?')) {
    cgDeleteClient(editingClientId);
    closeSheet();
    renderAll();
    cgToast('Pwofil efase');
  }
});

document.getElementById('sheetWhatsapp').addEventListener('click', () => {
  const phone = document.getElementById('sfWhatsapp').value.trim() || document.getElementById('sfPhone').value.trim();
  if (!phone) { cgToast('Pa gen nimewo telefòn', 'error'); return; }
  const name = document.getElementById('sfFullName').value.trim();
  window.open(cgWhatsappLink(phone, `Bonjou ${name}, se ClearGas.`), '_blank');
});

/* ---------- PDF export: one page per client ---------- */
document.getElementById('btnExportPdf').addEventListener('click', async () => {
  const clients = cgGetClients();
  if (!clients.length) { cgToast('Pa gen kliyan pou ekspòte', 'error'); return; }
  const btn = document.getElementById('btnExportPdf');
  btn.disabled = true;
  btn.textContent = 'K ap jenere PDF...';

  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();

    clients.forEach((c, idx) => {
      if (idx > 0) doc.addPage();
      doc.setFillColor(1, 20, 31);
      doc.rect(0, 0, pageW, 86, 'F');
      doc.setTextColor(255,255,255);
      doc.setFontSize(18);
      doc.text('ClearGas — Fich Kliyan', 40, 48);
      doc.setFontSize(9);
      doc.setTextColor(0,169,199);
      doc.text('Rue du Vivier Hall #66 · Distribisyon Gaz Propàn, Sid', 40, 64);

      let y = 118;
      doc.setTextColor(20,20,20);
      doc.setFontSize(12);
      const row = (label, value) => {
        doc.setFont(undefined, 'bold'); doc.text(label, 40, y);
        doc.setFont(undefined, 'normal'); doc.text(String(value || '—'), 190, y);
        y += 22;
      };
      row('Non konplè:', c.fullName);
      row('Telefòn:', c.phone);
      row('WhatsApp:', c.whatsapp);
      row('NIF:', c.nif);
      row('Bonbòn:', c.bottleSize ? c.bottleSize + ' lb' : null);
      row('Dènye acha:', c.lastPurchaseDate ? cgFormatDate(c.lastPurchaseDate) : null);
      if (c.lastPurchaseDate) row('Pwochen remiz:', cgFormatDate(cgRemiseDate(c.lastPurchaseDate, c.bottleSize)));
      row('GPS:', c.gps ? `${c.gps.lat}, ${c.gps.lng}` : null);
      row('Statiti pwofil:', cgIsProfileComplete(c) ? 'Konplè' : 'Enkonplè');
      row('Nòt:', c.note);

      if (c.photo) {
        y += 8;
        try {
          const props = doc.getImageProperties(c.photo);
          const w = 200, h = (props.height * w) / props.width;
          doc.addImage(c.photo, 'JPEG', 40, y, w, Math.min(h, 260));
        } catch (e) {}
      }
    });

    doc.save('ClearGas_Kliyan_Tout.pdf');
    cgToast('PDF telechaje ✓', 'success');
  } catch (err) {
    cgToast('Erè pandan jenerasyon PDF la', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = '📄 Telechaje PDF tout kliyan yo';
  }
});

/* ---------- utils ---------- */
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}
