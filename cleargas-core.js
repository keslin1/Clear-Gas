/* ============================================================
   CLEARGAS — Shared helpers (toast, clock, PIN gate)
   ============================================================ */

const CLEARGAS = {
  SECRETARY_WHATSAPP: '50932328311', // +509 32 32 8311 (san + ak espas)
  STORAGE_KEYS: {
    clients: 'cleargas_clients',
    terrain: 'cleargas_terrain_entries',
    session: 'cleargas_session',
    validations: 'cleargas_validations'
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

/** Detèmine si yon pwofil kliyan konplè (non, tel, whatsapp, nif, GPS, foto) */
function cgIsProfileComplete(c) {
  return !!(c.fullName && c.phone && c.whatsapp && c.nif && c.gps && c.gps.lat && c.photo);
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

function cgGetClients() {
  return JSON.parse(localStorage.getItem(CLEARGAS.STORAGE_KEYS.clients) || '[]');
}
function cgSaveClients(list) {
  localStorage.setItem(CLEARGAS.STORAGE_KEYS.clients, JSON.stringify(list));
}
function cgUpsertClient(client) {
  const list = cgGetClients();
  const i = list.findIndex(c => c.id === client.id);
  client.updatedAt = new Date().toISOString();
  if (i >= 0) list[i] = client; else { client.createdAt = client.createdAt || client.updatedAt; list.push(client); }
  cgSaveClients(list);
  return client;
}
function cgDeleteClient(id) {
  cgSaveClients(cgGetClients().filter(c => c.id !== id));
}

function cgGetTerrainEntries() {
  return JSON.parse(localStorage.getItem(CLEARGAS.STORAGE_KEYS.terrain) || '[]');
}
function cgSaveTerrainEntries(list) {
  localStorage.setItem(CLEARGAS.STORAGE_KEYS.terrain, JSON.stringify(list));
}
function cgRemoveTerrainEntry(id) {
  cgSaveTerrainEntries(cgGetTerrainEntries().filter(e => e.id !== id));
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
   Popup obligatwa pou "enstale" aplikasyon an (tankou yon app natif)
   Rele cgInstallGate() sèlman sou paj dakèy la (index.html).
   ============================================================ */
function cgInstallGate() {
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const overlay = document.getElementById('installOverlay');
  if (!overlay) return;
  if (isStandalone) { overlay.style.display = 'none'; return; }

  overlay.style.display = 'flex';
  let deferredPrompt = null;
  const nativeBtn = document.getElementById('installBtnNative');
  const manualBtn = document.getElementById('installBtnManual');
  const iosSteps = document.getElementById('installStepsIOS');
  const androidSteps = document.getElementById('installStepsAndroid');

  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (isIOS && iosSteps) iosSteps.style.display = 'block';
  else if (androidSteps) androidSteps.style.display = 'block';

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (nativeBtn) nativeBtn.style.display = 'flex';
  });

  if (nativeBtn) {
    nativeBtn.addEventListener('click', async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null;
    });
  }

  window.addEventListener('appinstalled', () => { overlay.style.display = 'none'; });

  if (manualBtn) {
    manualBtn.addEventListener('click', () => { overlay.style.display = 'none'; });
  }
}

/* ---------- Validations (Manajè) ---------- */
function cgGetValidations() {
  return JSON.parse(localStorage.getItem(CLEARGAS.STORAGE_KEYS.validations) || '[]');
}
function cgAddValidation(record) {
  const list = cgGetValidations();
  list.unshift(record);
  localStorage.setItem(CLEARGAS.STORAGE_KEYS.validations, JSON.stringify(list));
  return record;
}
