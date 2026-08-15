/* ============================================================
   CLEARGAS — Shared helpers (toast, clock, PIN gate)
   ============================================================ */

const CLEARGAS = {
  STORAGE_KEYS: {
    clients: 'cleargas_clients',
    session: 'cleargas_session'
  }
};

/* ---------- Toast ---------- */
function cgToast(message, type = 'default') {
  let el = document.getElementById('cg-toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'cg-toast';
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.className = 'toast show' + (type !== 'default' ? ' ' + type : '');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 2600);
}

/* ---------- Live clock for lock screens ---------- */
function cgStartClock(clockEl, dateEl) {
  const jou = ['Dimanch', 'Lendi', 'Madi', 'Mèkredi', 'Jedi', 'Vandredi', 'Samdi'];
  const mwa = ['Janvye', 'Fevriye', 'Mas', 'Avril', 'Me', 'Jen', 'Jiyè', 'Out', 'Septanm', 'Oktòb', 'Novanm', 'Desanm'];
  function tick() {
    const d = new Date();
    let h = d.getHours(), m = d.getMinutes();
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12; if (h === 0) h = 12;
    if (clockEl) clockEl.textContent = `${h}:${String(m).padStart(2,'0')} ${ampm}`;
    if (dateEl) dateEl.textContent = `${jou[d.getDay()]}, ${d.getDate()} ${mwa[d.getMonth()]} ${d.getFullYear()}`;
  }
  tick();
  setInterval(tick, 1000 * 15);
}

/* ---------- Reusable PIN gate ----------
   Usage: CGPinGate.init({
     code: '2000',
     name: 'Livrè',
     roleTag: 'Espas Teren',
     redirectTo: 'index.html' (page to show after unlock, defaults to reveal #app-content)
   });
*/
const CGPinGate = (() => {
  let entered = '';
  let opts = {};

  function render() {
    const dotsWrap = document.getElementById('pinDots');
    dotsWrap.innerHTML = '';
    for (let i = 0; i < opts.code.length; i++) {
      const s = document.createElement('span');
      if (i < entered.length) s.className = 'filled';
      dotsWrap.appendChild(s);
    }
  }

  function fail() {
    const dotsWrap = document.getElementById('pinDots');
    dotsWrap.classList.add('shake', 'error');
    if (navigator.vibrate) navigator.vibrate(120);
    setTimeout(() => {
      entered = '';
      dotsWrap.classList.remove('shake', 'error');
      render();
    }, 320);
  }

  function success() {
    sessionStorage.setItem(CLEARGAS.STORAGE_KEYS.session, opts.role);
    const screen = document.getElementById('pinScreen');
    if (screen) screen.style.opacity = '0';
    setTimeout(() => {
      const content = document.getElementById('app-content');
      if (content) {
        document.getElementById('pinScreen').style.display = 'none';
        content.style.display = 'block';
      } else if (opts.redirectTo) {
        window.location.href = opts.redirectTo;
      }
    }, 200);
  }

  function press(val) {
    if (entered.length >= opts.code.length) return;
    entered += val;
    render();
    if (entered.length === opts.code.length) {
      setTimeout(() => {
        if (entered === opts.code) success();
        else fail();
      }, 120);
    }
  }

  function backspace() {
    entered = entered.slice(0, -1);
    render();
  }

  function init(options) {
    opts = options;
    render();
    document.querySelectorAll('[data-key]').forEach(btn => {
      btn.addEventListener('click', () => {
        const k = btn.getAttribute('data-key');
        if (k === 'back') backspace();
        else press(k);
      });
    });
    const clockEl = document.getElementById('pinClock');
    const dateEl = document.getElementById('pinDate');
    cgStartClock(clockEl, dateEl);

    // Already-unlocked session on this device keeps working within the tab
    if (sessionStorage.getItem(CLEARGAS.STORAGE_KEYS.session) === opts.role && opts.skipIfSession) {
      success();
    }
  }

  return { init };
})();

function cgLogout() {
  sessionStorage.removeItem(CLEARGAS.STORAGE_KEYS.session);
  window.location.href = 'index.html';
}

/* ---------- Small utils ---------- */
function cgUid() {
  return 'c_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
function cgFormatDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  const mwa = ['Jan','Fev','Mas','Avr','Me','Jen','Jiy','Out','Sep','Okt','Nov','Des'];
  return `${d.getDate()} ${mwa[d.getMonth()]} ${d.getFullYear()}`;
}

/* ============================================================
   Kliyan · Istorik acha, pri, ak sik remiz bonbòn
   ============================================================ */

const CG_CYCLE_DAYS = { '25': 30, '50': 70, '100': 140 };

// Pri ofisyèl: 25 lb = 2500 HTG. Pri 50 lb ak 100 lb kalkile
// pwopòsyonèlman (100 HTG/liv) — ajiste isit si gen yon lòt tarif.
const CG_BOTTLE_PRICE = { '25': 2500, '50': 5000, '100': 10000 };

/** Kalkile pri total pou yon acha */
function cgPurchaseTotal(bottleSize, quantity) {
  return (CG_BOTTLE_PRICE[String(bottleSize)] || 0) * (Number(quantity) || 0);
}

/** Kalkile dat limit remiz la apati yon dat acha + kapasite bonbòn */
function cgRemiseDate(dateISO, bottleSize) {
  if (!dateISO) return null;
  const days = CG_CYCLE_DAYS[String(bottleSize)] || 30;
  const d = new Date(dateISO);
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

/** Konbyen jou ki rete (negatif = anreta) */
function cgDaysUntil(iso) {
  if (!iso) return null;
  const now = new Date(); now.setHours(0,0,0,0);
  const target = new Date(iso); target.setHours(0,0,0,0);
  return Math.round((target - now) / 86400000);
}

/** Detèmine si yon pwofil kliyan konplè.
    WhatsApp rete OBLIGATWA (se li ki pi enpòtan pou kontakte kliyan).
    Telefòn (òdinè) ak NIF se OPSYONÈL — yo pa anpeche pwofil la konplè. */
function cgIsProfileComplete(c) {
  return !!(c.fullName && c.whatsapp && c.gpsLink && c.photo);
}

/** Achat ki pi resan an (pou kalkile pwochen dat remiz) */
function cgLatestPurchase(client) {
  const list = client.purchases || [];
  if (!list.length) return null;
  return [...list].sort((a, b) => new Date(b.date) - new Date(a.date))[0];
}

/** Pwochen dat remiz kliyan an, baze sou dènye acha a */
function cgClientRemiseDate(client) {
  const p = cgLatestPurchase(client);
  if (!p) return null;
  return cgRemiseDate(p.date, p.bottleSize);
}

/** Estati remiz: 'overdue' | 'due-soon' (≤5 jou) | 'ok' | null (pa gen acha) */
function cgRemiseStatus(client) {
  const remise = cgClientRemiseDate(client);
  if (!remise) return null;
  const days = cgDaysUntil(remise);
  if (days === null) return null;
  if (days <= 0) return 'overdue';
  if (days <= 5) return 'due-soon';
  return 'ok';
}

/** Total bonbòn ak lajan depanse pou yon kliyan */
function cgClientTotals(client) {
  const list = client.purchases || [];
  return {
    totalBottles: list.reduce((s, p) => s + (Number(p.quantity) || 0), 0),
    totalSpent: list.reduce((s, p) => s + (Number(p.total) || 0), 0),
    purchaseCount: list.length
  };
}

/** Anrejistre yon nouvo acha pou yon kliyan (dat la kaptire otomatikman) */
function cgAddPurchase(clientId, { bottleSize, quantity, date }) {
  const list = cgGetClients();
  const c = list.find(x => x.id === clientId);
  if (!c) return null;
  if (!c.purchases) c.purchases = [];
  const purchase = {
    id: cgUid(),
    date: date || new Date().toISOString(),
    bottleSize: String(bottleSize),
    quantity: Number(quantity) || 1,
    unitPrice: CG_BOTTLE_PRICE[String(bottleSize)] || 0,
    total: cgPurchaseTotal(bottleSize, quantity),
    remisDone: false
  };
  c.purchases.unshift(purchase);
  c.updatedAt = new Date().toISOString();
  cgSaveClients(list);
  return purchase;
}

/** Koche/dekoche "bonbòn remèt" pou yon acha espesifik */
function cgToggleRemise(clientId, purchaseId) {
  const list = cgGetClients();
  const c = list.find(x => x.id === clientId);
  if (!c || !c.purchases) return;
  const p = c.purchases.find(pp => pp.id === purchaseId);
  if (p) p.remisDone = !p.remisDone;
  cgSaveClients(list);
}

/** Total lavant mwa aktyèl la (an HTG), pou TOUT kliyan konfonn.
    Kalkile an dirèk apati istorik acha yo — donk li "reyinisyalize"
    otomatikman li menm chak fwa yon nouvo mwa kòmanse. */
function cgMonthlySales() {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  let total = 0;
  cgGetClients().forEach(c => {
    (c.purchases || []).forEach(p => {
      const d = new Date(p.date);
      if (d.getFullYear() === y && d.getMonth() === m) total += Number(p.total) || 0;
    });
  });
  return total;
}

function cgGetClients() {
  return JSON.parse(localStorage.getItem(CLEARGAS.STORAGE_KEYS.clients) || '[]');
}
function cgSaveClients(list) {
  try {
    localStorage.setItem(CLEARGAS.STORAGE_KEYS.clients, JSON.stringify(list));
    return true;
  } catch (e) {
    console.error('cgSaveClients failed:', e);
    return false;
  }
}
function cgUpsertClient(client) {
  const list = cgGetClients();
  const i = list.findIndex(c => c.id === client.id);
  client.updatedAt = new Date().toISOString();
  if (i >= 0) list[i] = client; else { client.createdAt = client.createdAt || client.updatedAt; list.push(client); }
  const ok = cgSaveClients(list);
  if (!ok) return null; // plen memwa (localStorage) — sonje konprese foto anvan
  return client;
}
function cgDeleteClient(id) {
  cgSaveClients(cgGetClients().filter(c => c.id !== id));
}

/** Konprese/redimansyone yon imaj (dataURL) anvan nou anrejistre l nan
    localStorage — sa anpeche foto kamera a (souvan 3-5 Mo) plen espas
    5 Mo browser la bay san mesaj erè. Retounen yon Promise<dataURL>. */
function cgCompressImage(dataUrl, maxDim = 900, quality = 0.72) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width > height) { height = Math.round(height * (maxDim / width)); width = maxDim; }
        else { width = Math.round(width * (maxDim / height)); height = maxDim; }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve(dataUrl); // si sa echwe, itilize orijinal la
    img.src = dataUrl;
  });
}

/** Netwaye yon nimewo telefòn pou fòma entènasyonal WhatsApp (default Ayiti +509) */
function cgWhatsappNumber(phone) {
  let digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 8) digits = '509' + digits; // nimewo lokal 8 chif san kòd peyi
  return digits;
}
function cgWhatsappLink(phone, text) {
  const num = cgWhatsappNumber(phone);
  const t = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${num}${t}`;
}

/* ============================================================
   Popup "enstale" aplikasyon an — parèt YON SÈL FWA (rekòd nan
   localStorage), epi voye dirèkteman sou secretaire.html apre.
   Rele cgInstallGate() sèlman sou paj dakèy la (index.html).
   ============================================================ */
const CG_INSTALL_SEEN_KEY = 'cleargas_install_seen';

function cgInstallGate() {
  const overlay = document.getElementById('installOverlay');
  if (!overlay) return;

  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const alreadySeen = localStorage.getItem(CG_INSTALL_SEEN_KEY) === '1';

  if (isStandalone || alreadySeen) {
    window.location.replace('secretaire.html');
    return;
  }

  // Enrejistre service worker la — Chrome/Android bezwen sa pou l konsidere
  // aplikasyon an "enstalab" e pou l deklanche demand enstalasyon reyèl la.
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  overlay.style.display = 'flex';
  let deferredPrompt = null;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
  });
  window.addEventListener('appinstalled', () => {
    localStorage.setItem(CG_INSTALL_SEEN_KEY, '1');
  });

  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isAndroid = /android/i.test(navigator.userAgent);

  const installBtn = document.getElementById('installBtn');
  const manualBox = document.getElementById('installManual');
  const manualText = document.getElementById('installManualText');
  const manualContinue = document.getElementById('installManualContinue');

  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      if (deferredPrompt) {
        // Chrome/Android — fenèt reyèl Google a
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        deferredPrompt = null;
        localStorage.setItem(CG_INSTALL_SEEN_KEY, '1');
        window.location.href = 'secretaire.html';
        return;
      }

      // Pa gen demand otomatik disponib (iOS, oswa Chrome poko fin evalye
      // aplikasyon an "enstalab"). Montre etap manyèl yo apwopriye a platfòm nan.
      installBtn.style.display = 'none';
      manualBox.style.display = 'flex';
      if (isIOS) {
        manualText.innerHTML = '1. Peze bouton <b>Pataje</b> ⬆️ anba nan Safari<br>2. Chwazi <b>"Ajoute sou ekran dakèy"</b><br>3. Peze <b>Ajoute</b> anwo dwat la';
      } else if (isAndroid) {
        manualText.innerHTML = '1. Peze meni ⋮ navigatè a (anwo dwat)<br>2. Chwazi <b>"Enstale app"</b> oswa <b>"Ajoute sou ekran dakèy"</b><br>3. Konfime enstalasyon an';
      } else {
        manualText.innerHTML = 'Louvri paj sa a sou telefòn ou (Chrome sou Android, oswa Safari sou iPhone) pou w ka enstale l tankou yon app.';
      }
    });
  }

  if (manualContinue) {
    manualContinue.addEventListener('click', () => {
      localStorage.setItem(CG_INSTALL_SEEN_KEY, '1');
      window.location.href = 'secretaire.html';
    });
  }
}

