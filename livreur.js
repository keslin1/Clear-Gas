/* ============================================================
   CLEARGAS — Espas Livrè (Teren)
   ============================================================ */

CGPinGate.init({ code: '2000', role: 'livreur', skipIfSession: true });

let gpsData = null;      // { lat, lng, acc, mapsLink }
let photoFile = null;    // File object
let photoDataUrl = null; // base64 preview / for PDF

/* ---------- GPS ---------- */
document.getElementById('btnGps').addEventListener('click', () => {
  const btn = document.getElementById('btnGps');
  if (!navigator.geolocation) {
    cgToast('Aparèy sa a pa sipòte GPS', 'error');
    return;
  }
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> K ap kaptire...';

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude, accuracy } = pos.coords;
      gpsData = {
        lat: latitude.toFixed(6),
        lng: longitude.toFixed(6),
        acc: Math.round(accuracy),
        mapsLink: `https://www.google.com/maps?q=${latitude},${longitude}`
      };
      document.getElementById('gpsLat').textContent = gpsData.lat;
      document.getElementById('gpsLng').textContent = gpsData.lng;
      document.getElementById('gpsAcc').textContent = `± ${gpsData.acc} m`;
      document.getElementById('gpsMapLink').href = gpsData.mapsLink;
      document.getElementById('gpsEmpty').style.display = 'none';
      document.getElementById('gpsResult').style.display = 'block';
      btn.disabled = false;
      btn.innerHTML = '📍 Kaptire pozisyon ankò';
      cgToast('Pozisyon GPS kaptire ✓', 'success');
    },
    (err) => {
      btn.disabled = false;
      btn.innerHTML = '📍 Kaptire pozisyon GPS';
      cgToast('Nou pa ka jwenn pozisyon an. Verifye otorizasyon lokalizasyon.', 'error');
    },
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
  );
});

/* ---------- Photo ---------- */
document.getElementById('btnPhoto').addEventListener('click', () => {
  document.getElementById('fPhoto').click();
});

document.getElementById('fPhoto').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  photoFile = file;
  const reader = new FileReader();
  reader.onload = (ev) => {
    photoDataUrl = ev.target.result;
    const img = document.getElementById('photoPreview');
    img.src = photoDataUrl;
    img.style.display = 'block';
    document.getElementById('photoEmpty').style.display = 'none';
    document.getElementById('btnPhoto').textContent = '📷 Chanje foto';
    cgToast('Foto ajoute ✓', 'success');
  };
  reader.readAsDataURL(file);
});

/* ---------- Validation ---------- */
function validateEntry() {
  const name = document.getElementById('fClientName').value.trim();
  const phone = document.getElementById('fClientPhone').value.trim();
  if (!name) { cgToast('Antre non kliyan an', 'error'); return false; }
  if (!phone) { cgToast('Antre nimewo telefòn kliyan an', 'error'); return false; }
  if (!gpsData) { cgToast('Kaptire pozisyon GPS anvan', 'error'); return false; }
  if (!photoDataUrl) { cgToast('Ajoute foto fasad kay la anvan', 'error'); return false; }
  return true;
}

function currentEntry() {
  return {
    id: cgUid(),
    clientName: document.getElementById('fClientName').value.trim(),
    clientPhone: document.getElementById('fClientPhone').value.trim(),
    bottleSize: document.getElementById('fBottleSize').value,
    note: document.getElementById('fNote').value.trim(),
    gps: gpsData,
    photo: photoDataUrl,
    timestamp: new Date().toISOString(),
    agent: 'Livrè Teren',
    synced: false
  };
}

function saveEntryLocally(entry) {
  const list = JSON.parse(localStorage.getItem(CLEARGAS.STORAGE_KEYS.terrain) || '[]');
  list.push(entry);
  localStorage.setItem(CLEARGAS.STORAGE_KEYS.terrain, JSON.stringify(list));
}

/* ---------- WhatsApp send ---------- */
document.getElementById('btnWhatsapp').addEventListener('click', async () => {
  if (!validateEntry()) return;
  const entry = currentEntry();
  saveEntryLocally(entry);

  const lines = [
    `*NOUVO ANTRE TEREN — CLEARGAS*`,
    `👤 Kliyan: ${entry.clientName}`,
    `📞 Telefòn: ${entry.clientPhone}`,
    `🛢️ Bonbòn: ${entry.bottleSize} lb`,
    entry.note ? `📝 Nòt: ${entry.note}` : null,
    `📍 GPS: ${entry.gps.lat}, ${entry.gps.lng} (± ${entry.gps.acc} m)`,
    `🗺️ Kat: ${entry.gps.mapsLink}`,
    `🕒 ${new Date(entry.timestamp).toLocaleString('fr-FR')}`,
    `— Voye pa Livrè Teren`
  ].filter(Boolean).join('\n');

  const url = `https://wa.me/${CLEARGAS.SECRETARY_WHATSAPP}?text=${encodeURIComponent(lines)}`;
  window.open(url, '_blank');

  // WhatsApp text links can't attach the photo automatically — offer a
  // direct share of the image right after, if the device supports it.
  setTimeout(() => tryShareImage(entry), 600);
});

async function tryShareImage(entry) {
  try {
    if (photoFile && navigator.canShare && navigator.canShare({ files: [photoFile] })) {
      await navigator.share({
        files: [photoFile],
        title: 'Foto fasad kay — ' + entry.clientName,
        text: `Foto kay ${entry.clientName} (${entry.gps.lat}, ${entry.gps.lng})`
      });
      cgToast('Foto pataje ✓', 'success');
    } else {
      cgToast('WhatsApp louvri. Pataje foto a apa si li pa t enkli otomatikman.', 'default');
    }
  } catch (e) {
    // user cancelled share — not an error
  }
}

/* ---------- PDF fallback ---------- */
document.getElementById('btnPdf').addEventListener('click', async () => {
  if (!validateEntry()) return;
  const entry = currentEntry();
  saveEntryLocally(entry);

  const btn = document.getElementById('btnPdf');
  btn.disabled = true;
  btn.textContent = 'K ap jenere PDF...';

  try {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    let y = 50;

    doc.setFillColor(1, 20, 31);
    doc.rect(0, 0, pageW, 90, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(20);
    doc.text('ClearGas — Antre Teren', 40, 50);
    doc.setFontSize(10);
    doc.setTextColor(0, 169, 199);
    doc.text('Distribisyon Gaz Propàn · Sid, Ayiti', 40, 68);

    y = 120;
    doc.setTextColor(20, 20, 20);
    doc.setFontSize(12);
    const row = (label, value) => {
      doc.setFont(undefined, 'bold');
      doc.text(label, 40, y);
      doc.setFont(undefined, 'normal');
      doc.text(String(value), 200, y);
      y += 22;
    };
    row('Non kliyan:', entry.clientName);
    row('Telefòn:', entry.clientPhone);
    row('Bonbòn:', entry.bottleSize + ' lb');
    row('Nòt:', entry.note || '—');
    row('GPS:', `${entry.gps.lat}, ${entry.gps.lng} (± ${entry.gps.acc} m)`);
    row('Lyen kat:', entry.gps.mapsLink);
    row('Dat/Lè:', new Date(entry.timestamp).toLocaleString('fr-FR'));
    row('Ajan:', entry.agent);

    y += 10;
    doc.setFont(undefined, 'bold');
    doc.text('Foto fasad kay la:', 40, y);
    y += 14;
    if (entry.photo) {
      const imgProps = doc.getImageProperties(entry.photo);
      const imgW = pageW - 80;
      const imgH = (imgProps.height * imgW) / imgProps.width;
      doc.addImage(entry.photo, 'JPEG', 40, y, imgW, Math.min(imgH, 400));
    }

    const fileName = `ClearGas_${entry.clientName.replace(/\s+/g, '_')}.pdf`;

    // Try native share first (lets the delivery agent pick WhatsApp directly)
    const pdfBlob = doc.output('blob');
    const pdfFile = new File([pdfBlob], fileName, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
      await navigator.share({ files: [pdfFile], title: 'Antre teren ClearGas', text: `Dosye ${entry.clientName}` });
      cgToast('PDF pare pou pataje ✓', 'success');
    } else {
      doc.save(fileName);
      cgToast('PDF telechaje ✓ — pataje l ak sekretè a', 'success');
    }
  } catch (err) {
    cgToast('Erè pandan jenerasyon PDF la', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = '📄 Jenere PDF (si WhatsApp pa disponib)';
  }
});

/* ---------- Reset ---------- */
document.getElementById('btnReset').addEventListener('click', () => {
  document.getElementById('fClientName').value = '';
  document.getElementById('fClientPhone').value = '';
  document.getElementById('fBottleSize').value = '25';
  document.getElementById('fNote').value = '';
  gpsData = null;
  photoFile = null;
  photoDataUrl = null;
  document.getElementById('gpsEmpty').style.display = 'block';
  document.getElementById('gpsResult').style.display = 'none';
  document.getElementById('photoEmpty').style.display = 'block';
  document.getElementById('photoPreview').style.display = 'none';
  document.getElementById('btnPhoto').textContent = '📷 Pran foto';
  cgToast('Fòm nan reyinisyalize');
});
