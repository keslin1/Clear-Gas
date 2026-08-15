/* ============================================================
   CLEARGAS — Espas Sekretè (Biwo)
   ============================================================ */

CGPinGate.init({ code: '2018', role: 'secretaire', skipIfSession: true });

let currentFilter = 'all';
let currentSearch = '';
let editingClientId = null;

document.addEventListener('DOMContentLoaded', renderAll);
renderAll();

function renderAll() {
  renderStats();
  renderDueBanner();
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
  document.getElementById('salesAmount').textContent = cgMonthlySales().toLocaleString('fr-FR') + ' HTG';
}

function renderDueBanner() {
  const clients = cgGetClients();
  const due = clients
    .map(c => ({ c, status: cgRemiseStatus(c), days: cgDaysUntil(cgClientRemiseDate(c)) }))
    .filter(x => x.status === 'overdue' || x.status === 'due-soon')
    .sort((a, b) => a.days - b.days);

  const banner = document.getElementById('dueBanner');
  const list = document.getElementById('dueList');
  if (!due.length) { banner.style.display = 'none'; return; }
  banner.style.display = 'block';
  list.innerHTML = due.map(({ c, days }) => {
    const p = cgLatestPurchase(c);
    return `
    <div class="due-item">
      <span>👤 <b>${escapeHtml(c.fullName || 'Kliyan san non')}</b> · ${p ? p.bottleSize + ' lb' : ''}</span>
      <span class="due-tag">${days <= 0 ? `Anreta ${Math.abs(days)}j` : `Nan ${days}j`}</span>
    </div>`;
  }).join('');
  list.querySelectorAll('.due-item').forEach((el, i) => {
    el.style.cursor = 'pointer';
    el.addEventListener('click', () => openClientSheet(due[i].c.id));
  });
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
    const p = cgLatestPurchase(c);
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
          <div class="cmeta">${statusBadge}${dueBadge}<span>${p ? p.bottleSize + ' lb' : ''}</span></div>
        </div>
        <div class="client-actions">
          ${(c.whatsapp || c.phone) ? `<button class="wa-btn" data-wa="${c.id}">🟢</button>` : ''}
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
  openSheet({ id: editingClientId, purchases: [] }, 'Nouvo kliyan', false);
});

/* ---------- Photo upload (fichye telefòn nan) ---------- */
document.getElementById('photoUploadTrigger').addEventListener('click', () => {
  document.getElementById('sfPhotoInput').click();
});
document.getElementById('sfPhotoInput').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async (ev) => {
    const compressed = await cgCompressImage(ev.target.result, 900, 0.72);
    window._sheetPhoto = compressed;
    const img = document.getElementById('sheetPhoto');
    img.src = window._sheetPhoto;
    img.style.display = 'block';
    document.getElementById('sheetPhotoEmpty').style.display = 'none';

    // Si w ap modifye yon kliyan ki deja anrejistre, sove foto a IMEDYATMAN
    // (menm jan ak acha yo) — konsa li pa depann de bouton "Anrejistre" a
    // e li pa ka pèdi si sekretè a sòti san l pa peze l.
    const existing = cgGetClients().find(x => x.id === editingClientId);
    if (existing) {
      existing.photo = compressed;
      const saved = cgUpsertClient(existing);
      if (!saved) {
        cgToast('Pa gen ase espas pou anrejistre — foto a twò gwo. Eseye yon lòt foto.', 'error');
        return;
      }
      renderAll();
      cgToast('Foto mete ajou ✓', 'success');
    } else {
      cgToast('Foto ajoute — peze "Anrejistre" pou konfime pwofil la ✓', 'default');
    }
  };
  reader.readAsDataURL(file);
});

function openClientSheet(id) {
  const c = cgGetClients().find(x => x.id === id);
  if (!c) return;
  editingClientId = id;
  openSheet(c, 'Pwofil kliyan', true);
}

function openSheet(c, title, persisted) {
  document.getElementById('sheetTitle').textContent = title;
  document.getElementById('sfFullName').value = c.fullName || '';
  document.getElementById('sfPhone').value = c.phone || '';
  document.getElementById('sfWhatsapp').value = c.whatsapp || '';
  document.getElementById('sfNif').value = c.nif || '';
  document.getElementById('sfNote').value = c.note || '';

  const photoImg = document.getElementById('sheetPhoto');
  const photoEmpty = document.getElementById('sheetPhotoEmpty');
  if (c.photo) { photoImg.src = c.photo; photoImg.style.display = 'block'; photoEmpty.style.display = 'none'; }
  else { photoImg.style.display = 'none'; photoEmpty.style.display = 'flex'; }

  const gpsInput = document.getElementById('sfGpsLink');
  const gpsOpenLink = document.getElementById('sfGpsLinkOpen');
  gpsInput.value = c.gpsLink || '';
  updateGpsLinkButton();

  window._sheetPhoto = c.photo || null;
  window._sheetPersisted = persisted;

  document.getElementById('purchaseForm').style.display = 'none';
  renderPurchaseSection(c);
  overlay.style.display = 'flex';
}

function updateGpsLinkButton() {
  const val = document.getElementById('sfGpsLink').value.trim();
  const link = document.getElementById('sfGpsLinkOpen');
  if (val) { link.href = val; link.style.display = 'inline-block'; }
  else { link.style.display = 'none'; }
}
document.getElementById('sfGpsLink').addEventListener('input', updateGpsLinkButton);

function closeSheet() {
  overlay.style.display = 'none';
  editingClientId = null;
}
document.getElementById('sheetClose').addEventListener('click', closeSheet);
overlay.addEventListener('click', (e) => { if (e.target === overlay) closeSheet(); });

/* ---------- Purchase history rendering ---------- */
function renderPurchaseSection(c) {
  const purchases = [...(c.purchases || [])].sort((a,b) => new Date(b.date) - new Date(a.date));
  document.getElementById('purchaseCount').textContent = purchases.length;

  // Remise info
  const remiseBox = document.getElementById('remiseInfo');
  const latest = purchases[0];
  if (!latest) {
    remiseBox.style.display = 'none';
  } else {
    const remise = cgRemiseDate(latest.date, latest.bottleSize);
    const days = cgDaysUntil(remise);
    remiseBox.style.display = 'block';
    let bg = 'rgba(31,130,72,.08)', border = 'rgba(31,130,72,.3)', label = `✓ Pwochen remiz: ${cgFormatDate(remise)} (nan ${days} jou)`;
    if (days <= 0) { bg = 'rgba(196,57,47,.08)'; border = 'rgba(196,57,47,.35)'; label = `⏰ Dat remiz depase depi ${Math.abs(days)} jou (${cgFormatDate(remise)})`; }
    else if (days <= 5) { bg = 'rgba(180,121,15,.08)'; border = 'rgba(180,121,15,.35)'; label = `🔔 Pwochen remiz byento: ${cgFormatDate(remise)} (nan ${days} jou)`; }
    remiseBox.style.background = bg;
    remiseBox.style.borderColor = border;
    remiseBox.textContent = label;
  }

  // Totals
  const totalsBox = document.getElementById('purchaseTotals');
  if (!purchases.length) {
    totalsBox.style.display = 'none';
  } else {
    const totalBottles = purchases.reduce((s,p) => s + (Number(p.quantity)||0), 0);
    const totalSpent = purchases.reduce((s,p) => s + (Number(p.total)||0), 0);
    totalsBox.style.display = 'block';
    totalsBox.textContent = `${totalBottles} bonbòn total · ${totalSpent.toLocaleString('fr-FR')} HTG depanse`;
  }

  // List
  const listEl = document.getElementById('purchaseList');
  const emptyEl = document.getElementById('purchaseEmpty');
  if (!purchases.length) {
    listEl.innerHTML = '';
    emptyEl.style.display = 'block';
  } else {
    emptyEl.style.display = 'none';
    listEl.innerHTML = purchases.map(p => `
      <div class="purchase-row" data-pid="${p.id}">
        <div class="pinfo">
          <b>${p.bottleSize} lb × ${p.quantity} — ${Number(p.total).toLocaleString('fr-FR')} HTG</b>
          <span>${cgFormatDate(p.date)}${p.remisDone ? ' · Bonbòn remèt ✓' : ''}</span>
        </div>
        <button class="pcheck ${p.remisDone ? 'done' : ''}" data-toggle="${p.id}" title="Koche lè bonbòn la remèt">✓</button>
      </div>
    `).join('');
    listEl.querySelectorAll('[data-toggle]').forEach(btn => {
      btn.addEventListener('click', () => {
        cgToggleRemise(editingClientId, btn.getAttribute('data-toggle'));
        const fresh = cgGetClients().find(x => x.id === editingClientId);
        if (fresh) renderPurchaseSection(fresh);
        renderAll();
      });
    });
  }

  // Lock the "new purchase" form until the profile has been saved at least once
  const lockedMsg = document.getElementById('purchaseLocked');
  const newBtn = document.getElementById('btnNewPurchase');
  const stillPersisted = cgGetClients().some(x => x.id === editingClientId);
  window._sheetPersisted = stillPersisted;
  if (!stillPersisted) {
    lockedMsg.style.display = 'block';
    newBtn.style.display = 'none';
  } else {
    lockedMsg.style.display = 'none';
    newBtn.style.display = 'flex';
  }
}

/* ---------- New purchase inline form ---------- */
function updatePurchasePreview() {
  const size = document.getElementById('pfBottleSize').value;
  const qty = Math.max(1, parseInt(document.getElementById('pfQuantity').value, 10) || 1);
  document.getElementById('pfAmountPreview').textContent =
    `Total: ${cgPurchaseTotal(size, qty).toLocaleString('fr-FR')} HTG (${size} lb × ${qty})`;
}
document.getElementById('pfBottleSize').addEventListener('change', updatePurchasePreview);
document.getElementById('pfQuantity').addEventListener('input', updatePurchasePreview);

document.getElementById('btnNewPurchase').addEventListener('click', () => {
  updatePurchasePreview();
  document.getElementById('purchaseForm').style.display = 'block';
});
document.getElementById('pfCancel').addEventListener('click', () => {
  document.getElementById('purchaseForm').style.display = 'none';
});
document.getElementById('pfConfirm').addEventListener('click', () => {
  if (!editingClientId) return;
  const size = document.getElementById('pfBottleSize').value;
  const qty = Math.max(1, parseInt(document.getElementById('pfQuantity').value, 10) || 1);
  const purchase = cgAddPurchase(editingClientId, { bottleSize: size, quantity: qty });
  if (!purchase) { cgToast('Anrejistre pwofil la anvan', 'error'); return; }
  document.getElementById('purchaseForm').style.display = 'none';
  document.getElementById('pfQuantity').value = '1';
  const fresh = cgGetClients().find(x => x.id === editingClientId);
  if (fresh) renderPurchaseSection(fresh);
  renderAll();
  cgToast(`Acha anrejistre — ${purchase.total.toLocaleString('fr-FR')} HTG ✓`, 'success');
});

/* ---------- Save profile fields ---------- */
document.getElementById('sheetSave').addEventListener('click', () => {
  const fullName = document.getElementById('sfFullName').value.trim();
  if (!fullName) { cgToast('Antre non kliyan an', 'error'); return; }

  const existing = cgGetClients().find(x => x.id === editingClientId);
  const client = {
    id: editingClientId,
    fullName,
    phone: document.getElementById('sfPhone').value.trim(),
    whatsapp: document.getElementById('sfWhatsapp').value.trim(),
    nif: document.getElementById('sfNif').value.trim(),
    note: document.getElementById('sfNote').value.trim(),
    gpsLink: document.getElementById('sfGpsLink').value.trim(),
    photo: window._sheetPhoto || null,
    purchases: existing ? existing.purchases : []
  };
  const saved = cgUpsertClient(client);
  if (!saved) {
    cgToast('Pa gen ase espas pou anrejistre — foto a twò gwo. Eseye yon lòt foto.', 'error');
    return;
  }
  closeSheet();
  renderAll();
  cgToast('Pwofil kliyan anrejistre ✓', 'success');
});

document.getElementById('sheetDelete').addEventListener('click', () => {
  if (!editingClientId) return;
  if (!cgGetClients().find(c => c.id === editingClientId)) { closeSheet(); return; }
  if (confirm('Efase pwofil kliyan sa a nèt? Sa ap efase istorik acha li tou.')) {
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
      doc.setFillColor(31, 130, 72);
      doc.rect(0, 0, pageW, 86, 'F');
      doc.setTextColor(255,255,255);
      doc.setFontSize(18);
      doc.text('ClearGas — Fich Kliyan', 40, 48);
      doc.setFontSize(9);
      doc.text('Rue du Vivier Hall #66 · Distribisyon Gaz Propàn, Sid', 40, 64);

      let y = 118;
      doc.setTextColor(20,20,20);
      doc.setFontSize(12);
      const row = (label, value) => {
        doc.setFont(undefined, 'bold'); doc.text(label, 40, y);
        doc.setFont(undefined, 'normal'); doc.text(String(value || '—'), 190, y);
        y += 22;
      };
      const totals = cgClientTotals(c);
      const latest = cgLatestPurchase(c);
      row('Non konplè:', c.fullName);
      row('Telefòn:', c.phone);
      row('WhatsApp:', c.whatsapp);
      row('NIF:', c.nif);
      row('Total bonbòn achte:', totals.totalBottles);
      row('Total depanse:', totals.totalSpent.toLocaleString('fr-FR') + ' HTG');
      if (latest) {
        row('Dènye acha:', `${cgFormatDate(latest.date)} — ${latest.bottleSize} lb × ${latest.quantity}`);
        row('Pwochen remiz:', cgFormatDate(cgRemiseDate(latest.date, latest.bottleSize)));
      }
      row('GPS:', c.gpsLink || null);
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
