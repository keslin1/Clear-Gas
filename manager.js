/* ============================================================
   CLEARGAS — Espas Manajè (Sipèvizyon)
   ============================================================ */

CGPinGate.init({ code: '5666', role: 'manager', skipIfSession: true });

const VALIDATION_KEY = 'cleargas_last_validation';

document.addEventListener('DOMContentLoaded', renderAll);
renderAll();

function renderAll() {
  const clients = cgGetClients();
  renderStats(clients);
  renderValidationInfo();
  renderTerrainSection();
  renderIncomplete(clients);
  renderDue(clients);
  renderAllClients(clients);
}

/* ---------- Stats ---------- */
function renderStats(clients) {
  const complete = clients.filter(cgIsProfileComplete).length;
  const due = clients.filter(c => ['overdue','due-soon'].includes(cgRemiseStatus(c))).length;
  document.getElementById('statTotal').textContent = clients.length;
  document.getElementById('statComplete').textContent = complete;
  document.getElementById('statIncomplete').textContent = clients.length - complete;
  document.getElementById('statDue').textContent = due;
}

/* ---------- Last validation info ---------- */
function renderValidationInfo() {
  const el = document.getElementById('lastValidation');
  const last = localStorage.getItem(VALIDATION_KEY);
  if (!last) { el.classList.remove('show'); return; }
  const d = new Date(last);
  el.textContent = `Dènye validasyon: ${d.toLocaleDateString('fr-FR')} à ${d.toLocaleTimeString('fr-FR', { hour:'2-digit', minute:'2-digit' })}`;
  el.classList.add('show');
}

/* ---------- Terrain entries pending (visibility only) ---------- */
function renderTerrainSection() {
  const entries = cgGetTerrainEntries();
  const section = document.getElementById('terrainSection');
  const list = document.getElementById('terrainList');
  document.getElementById('terrainCount').textContent = entries.length;
  if (!entries.length) { section.style.display = 'none'; return; }
  section.style.display = 'block';
  list.innerHTML = entries.map(e => `
    <div class="terrain-card">
      <img src="${e.photo}" alt="">
      <div class="info">
        <b>${escapeHtml(e.clientName)}</b>
        <span>${escapeHtml(e.clientPhone)} · ${e.bottleSize} lb · ${cgFormatDate(e.timestamp)} · ap tann sekretè a kreye pwofil</span>
      </div>
    </div>
  `).join('');
}

/* ---------- Incomplete profiles ---------- */
function renderIncomplete(clients) {
  const incomplete = clients.filter(c => !cgIsProfileComplete(c));
  const section = document.getElementById('incompleteSection');
  document.getElementById('incompleteCount').textContent = incomplete.length;
  if (!incomplete.length) { section.style.display = 'none'; return; }
  section.style.display = 'block';
  document.getElementById('incompleteList').innerHTML = incomplete.map(c => mgrCard(c)).join('');
}

/* ---------- Due for remise ---------- */
function renderDue(clients) {
  const due = clients
    .filter(c => ['overdue','due-soon'].includes(cgRemiseStatus(c)))
    .sort((a,b) => cgDaysUntil(cgRemiseDate(a.lastPurchaseDate,a.bottleSize)) - cgDaysUntil(cgRemiseDate(b.lastPurchaseDate,b.bottleSize)));
  const section = document.getElementById('dueSection');
  document.getElementById('dueCount').textContent = due.length;
  if (!due.length) { section.style.display = 'none'; return; }
  section.style.display = 'block';
  document.getElementById('dueList').innerHTML = due.map(c => mgrCard(c)).join('');
}

/* ---------- All clients ---------- */
function renderAllClients(clients) {
  const sorted = [...clients].sort((a,b) => (a.fullName||'').localeCompare(b.fullName||''));
  document.getElementById('allCount').textContent = sorted.length;
  const listEl = document.getElementById('allList');
  const emptyEl = document.getElementById('emptyState');
  if (!sorted.length) { listEl.innerHTML=''; emptyEl.style.display='block'; return; }
  emptyEl.style.display = 'none';
  listEl.innerHTML = sorted.map(c => mgrCard(c)).join('');
}

function mgrCard(c) {
  const complete = cgIsProfileComplete(c);
  const status = cgRemiseStatus(c);
  const initials = (c.fullName || '?').trim().split(/\s+/).map(w => w[0]).slice(0,2).join('').toUpperCase();
  const avatar = c.photo
    ? `<img class="mgr-avatar" src="${c.photo}" alt="">`
    : `<div class="mgr-avatar">${initials}</div>`;
  let statusBadge = complete ? `<span class="badge badge-green">✓ Konplè</span>` : `<span class="badge badge-warn">Enkonplè</span>`;
  let dueBadge = '';
  if (status === 'overdue') dueBadge = `<span class="badge badge-danger">⏰ Anreta</span>`;
  else if (status === 'due-soon') dueBadge = `<span class="badge badge-warn">🔔 Byento</span>`;
  return `
    <div class="mgr-card">
      ${avatar}
      <div class="mgr-info">
        <div class="cname">${escapeHtml(c.fullName || 'Kliyan san non')}</div>
        <div class="cmeta">${statusBadge}${dueBadge}<span>${c.bottleSize ? c.bottleSize + ' lb' : ''}</span></div>
      </div>
    </div>
  `;
}

/* ---------- Validate & export final consolidated PDF ---------- */
document.getElementById('btnValidate').addEventListener('click', async () => {
  const clients = cgGetClients();
  if (!clients.length) { cgToast('Pa gen kliyan pou valide', 'error'); return; }

  const btn = document.getElementById('btnValidate');
  btn.disabled = true;
  btn.textContent = 'K ap jenere dosye final...';

  try {
    const complete = clients.filter(cgIsProfileComplete);
    const incomplete = clients.filter(c => !cgIsProfileComplete(c));

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const now = new Date();

    // --- Cover / summary page ---
    doc.setFillColor(1, 20, 31);
    doc.rect(0, 0, pageW, doc.internal.pageSize.getHeight(), 'F');
    doc.setTextColor(255,255,255);
    doc.setFontSize(24);
    doc.text('ClearGas', 40, 90);
    doc.setFontSize(13);
    doc.setTextColor(0,169,199);
    doc.text('Dosye Kliyan Final — Konsolide', 40, 116);
    doc.setTextColor(255,255,255);
    doc.setFontSize(10);
    doc.text('Rue du Vivier Hall #66 · Distribisyon Gaz Propàn, Sid, Ayiti', 40, 136);

    let y = 190;
    doc.setFontSize(12);
    const sumRow = (label, value) => {
      doc.setFont(undefined,'bold'); doc.text(label, 40, y);
      doc.setFont(undefined,'normal'); doc.text(String(value), 260, y);
      y += 24;
    };
    sumRow('Dat validasyon:', now.toLocaleDateString('fr-FR') + ' à ' + now.toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'}));
    sumRow('Valide pa:', 'Manajè ClearGas');
    sumRow('Total kliyan:', clients.length);
    sumRow('Pwofil konplè:', complete.length);
    sumRow('Pwofil enkonplè:', incomplete.length);
    sumRow('Pou remiz (byento/anreta):', clients.filter(c => ['overdue','due-soon'].includes(cgRemiseStatus(c))).length);

    if (incomplete.length) {
      y += 10;
      doc.setTextColor(224,166,58);
      doc.setFont(undefined,'bold');
      doc.text('⚠ Pwofil enkonplè (pa enkli nan paj detaye yo):', 40, y);
      y += 20;
      doc.setTextColor(255,255,255);
      doc.setFont(undefined,'normal');
      doc.setFontSize(10.5);
      incomplete.forEach(c => {
        if (y > 780) { doc.addPage(); doc.setFillColor(1,20,31); doc.rect(0,0,pageW,doc.internal.pageSize.getHeight(),'F'); doc.setTextColor(255,255,255); y = 50; }
        doc.text(`• ${c.fullName || 'San non'} — ${c.phone || 'san telefòn'}`, 50, y);
        y += 16;
      });
    }

    // --- One page per complete client ---
    complete.forEach(c => {
      doc.addPage();
      doc.setFillColor(1, 20, 31);
      doc.rect(0, 0, pageW, 86, 'F');
      doc.setTextColor(255,255,255);
      doc.setFontSize(18);
      doc.text('ClearGas — Fich Kliyan (Valide)', 40, 48);
      doc.setFontSize(9);
      doc.setTextColor(0,169,199);
      doc.text('Rue du Vivier Hall #66 · Distribisyon Gaz Propàn, Sid', 40, 64);

      let yy = 118;
      doc.setTextColor(20,20,20);
      doc.setFontSize(12);
      const row = (label, value) => {
        doc.setFont(undefined, 'bold'); doc.text(label, 40, yy);
        doc.setFont(undefined, 'normal'); doc.text(String(value || '—'), 190, yy);
        yy += 22;
      };
      row('Non konplè:', c.fullName);
      row('Telefòn:', c.phone);
      row('WhatsApp:', c.whatsapp);
      row('NIF:', c.nif);
      row('Bonbòn:', c.bottleSize + ' lb');
      row('Dènye acha:', c.lastPurchaseDate ? cgFormatDate(c.lastPurchaseDate) : '—');
      if (c.lastPurchaseDate) row('Pwochen remiz:', cgFormatDate(cgRemiseDate(c.lastPurchaseDate, c.bottleSize)));
      row('GPS:', c.gps ? `${c.gps.lat}, ${c.gps.lng}` : '—');
      row('Nòt:', c.note);

      if (c.photo) {
        yy += 8;
        try {
          const props = doc.getImageProperties(c.photo);
          const w = 200, h = (props.height * w) / props.width;
          doc.addImage(c.photo, 'JPEG', 40, yy, w, Math.min(h, 260));
        } catch (e) {}
      }
    });

    doc.save(`ClearGas_Dosye_Final_${now.toISOString().slice(0,10)}.pdf`);
    localStorage.setItem(VALIDATION_KEY, now.toISOString());
    renderValidationInfo();
    cgToast('Dosye final validé & telechaje ✓', 'success');
  } catch (err) {
    cgToast('Erè pandan jenerasyon dosye a', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = '✅ Valide & telechaje dosye final';
  }
});

/* ---------- utils ---------- */
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
}
