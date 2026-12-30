// ==========================================
// game.js - Utama (Sudah Dioptimasi: Hemat Firebase, AFK Akurat, Canvas Ringan & Preload Aset Penuh)
// Terhubung ke index.html, login.js, sekolah.js & npc.js
// ==========================================
// LINK GOOGLE APPS SCRIPT
const APPS_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbztvCaoz9VoBwjNPUjzf_k_CMbqy9ICOhjT45WLKzmmUIw4aTIEiOaIm00mT-ylgn9o/exec";

// ==========================================
// CONFIGURATION, DATABASE & MAIN GAME LOOP
// ==========================================
const SPREADSHEET_ID = "1J4ePsSEV8xE3VCR-10Avf3W8FOQ-R1xSqWO-4IMzyWc", SHEET_NAME = "Login";
const CSV_URL = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(SHEET_NAME)}`;

function getSheetCsvUrl(sheetTitle) {
    return `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetTitle)}`;
}

const firebaseConfig = {
  apiKey: "AIzaSyDDPcwN1blpYQ6fsknQbZMsort-bAOASW8",
  authDomain: "sd-ku-fa156.firebaseapp.com",
  databaseURL: "https://sd-ku-fa156-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "sd-ku-fa156",
  storageBucket: "sd-ku-fa156.firebaseapp.com",
  messagingSenderId: "504435998356",
  appId: "1:504435998356:web:ea0bd8ce43a4dba0913e81"
};

let db = null;
let myPlayerRef = null;
let chatRefQuery = null;
window.otherPlayers = {};
window.myActiveNpc = "";

// Variabel Optimasi Sinkronisasi Firebase
let lastFirebaseSentState = "";
let lastFirebaseSentTime = 0;
const FIREBASE_SYNC_INTERVAL_MS = 120; // Kirim maks ~8x per detik saat bergerak (0x saat diam)

if (typeof firebase !== 'undefined' && !firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
    db = firebase.database();
} else if (typeof firebase !== 'undefined') {
    db = firebase.database();
}

let USER_DATABASE = [
    { name: "Admin", gender: "A", role: "ADMIN", status: "Full", points: 100, tickets: 10, password: "123", hasFullCostumes: true, ownedCostumes: [], equippedCostume: "", equippedPet: "" }, 
    { name: "Ali", gender: "L", role: "SISWA", status: "Full", points: 50, tickets: 3, password: "123", hasFullCostumes: false, ownedCostumes: [], equippedCostume: "", equippedPet: "" }, 
    { name: "Aisyah", gender: "P", role: "SISWI", status: "User", points: 50, tickets: 3, password: "123", hasFullCostumes: false, ownedCostumes: [], equippedCostume: "", equippedPet: "" }
];

// Muat cache database dari localStorage agar pengecekan akun cepat
try {
    const cachedUsersRaw = localStorage.getItem('openworld_users_cache');
    if (cachedUsersRaw) {
        const parsedCache = JSON.parse(cachedUsersRaw);
        if (Array.isArray(parsedCache) && parsedCache.length > 0) {
            USER_DATABASE = parsedCache;
        }
    }
} catch (e) {}

let isDatabaseReady = false;
let activeFetchUsersPromise = null;
let playerPoints = 0;
let playerTickets = 0;

// ==========================================
// JEMBATAN UNTUK login.js
// ==========================================
window.verifyUserFromDatabase = async function(username, password) {
    const cleanInput = username.replace(/\s+/g, ' ').toLowerCase();
    let matchedUser = USER_DATABASE.find(user => user.name.trim().replace(/\s+/g, ' ').toLowerCase() === cleanInput);

    // Jika akun belum ada di cache atau database belum selesai diunduh, sinkronkan dulu
    if (!isDatabaseReady && (!matchedUser || String(matchedUser.password).trim() !== password)) {
        await fetchSpreadsheetUsers(false);
        matchedUser = USER_DATABASE.find(user => user.name.trim().replace(/\s+/g, ' ').toLowerCase() === cleanInput);
    }

    if (!matchedUser) return null;
    if (String(matchedUser.password).trim() !== password) return null;

    // Tunggu gambar peta & bangunan lokasi awal selesai dimuat (batas pengaman 30 detik)
    await preloadLocationAssets(1, 30000);
    return matchedUser;
};

window.onLoginSuccess = function(userData) {
    startGameSession(userData, null, false);
};

window.cleanupOnLogout = function() {
    isGameStarted = false; 
    equippedAccessory = "";
    ownedAccessories = [];
    window.myActiveNpc = "";
    lastFirebaseSentState = "";
    lastFirebaseSentTime = 0;
    sessionStorage.removeItem('activeUserSession');
    sessionStorage.removeItem('savedPlayerPosition');
    try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) {}
    if (typeof closeEditCharacterModal === 'function') closeEditCharacterModal();
    if (typeof closeOnlinePlayersModal === 'function') closeOnlinePlayersModal();
    if (typeof closeModal === 'function') closeModal();
    if (typeof closeKickConfirmModal === 'function') closeKickConfirmModal();
    if (typeof closeBuyConfirmModal === 'function') closeBuyConfirmModal();
    if (myPlayerRef) { myPlayerRef.remove(); myPlayerRef = null; }
    if (db) db.ref('lastActiveTime').set(Date.now());
    if (chatRefQuery) { chatRefQuery.off(); chatRefQuery = null; }
    if (idleTimer) clearTimeout(idleTimer);
    if (dialogAutoCloseTimer) clearTimeout(dialogAutoCloseTimer);
    if (uiAutoCloseTimer) clearTimeout(uiAutoCloseTimer);
    window.activeChatBubbles = {};
    const accOverlayLayer = document.getElementById('playerAccessoryOverlayLayer');
    if (accOverlayLayer) accOverlayLayer.innerHTML = '';
    if (typeof otherPlayersPetState !== 'undefined') {
        Object.keys(otherPlayersPetState).forEach(k => delete otherPlayersPetState[k]);
    }
};

// ==========================================
// PRELOAD ASET BANGUNAN & PETA SAAT LOGIN
// ==========================================
function preloadLocationAssets(targetLocId = 1, maxWaitMs = 30000) {
    if (typeof ASSETS === 'undefined' || typeof assetsLoaded === 'undefined') {
        return Promise.resolve();
    }

    const keysByLocation = {
        1: ['rumput_bg', 'kelas', 'perpus', 'gor', 'warung', 'mading', 'taman', 'bis', 'tree', 'male_sprite', 'female_sprite', 'admin_sprite'],
        2: ['beach_bg', 'toko_ikan', 'bis', 'kelapa', 'male_sprite', 'female_sprite', 'admin_sprite'],
        3: ['kelas_inside', 'male_sprite', 'female_sprite', 'admin_sprite'],
        4: ['gunung_bg', 'pinus', 'bis', 'male_sprite', 'female_sprite', 'admin_sprite'],
        5: ['sawah_bg', 'kebunku', 'peternakan', 'bis', 'male_sprite', 'female_sprite', 'admin_sprite']
    };

    const assetKeys = keysByLocation[targetLocId] || keysByLocation[1];

    const waitSingleImage = (key) => new Promise((resolve) => {
        if (assetsLoaded[key]) return resolve();
        const img = ASSETS[key];
        if (!img) return resolve();
        if (img.complete) {
            if (img.naturalWidth > 0) assetsLoaded[key] = true;
            return resolve();
        }
        img.addEventListener('load', () => {
            assetsLoaded[key] = true;
            resolve();
        }, { once: true });
        img.addEventListener('error', () => resolve(), { once: true });
    });

    const maxTimeout = new Promise(resolve => setTimeout(resolve, maxWaitMs));
    const allAssetsReady = Promise.all(assetKeys.map(waitSingleImage));

    return Promise.race([allAssetsReady, maxTimeout]);
}

// ==========================================
// SINKRONISASI POIN (KOLOM E) & TIKET (KOLOM G)
// ==========================================
function updatePointsDisplay() {
    const headerPoin = document.getElementById('headerPoinDisplay');
    const modalPoin = document.getElementById('modalPoinDisplay');
    const shopPoin = document.getElementById('shopPoinBalance');
    const modalTiket = document.getElementById('modalTiketDisplay');
    const shopTiket = document.getElementById('shopTiketBalance');

    if (headerPoin) headerPoin.innerText = playerPoints;
    if (modalPoin) modalPoin.innerText = playerPoints;
    if (shopPoin) shopPoin.innerText = playerPoints;
    if (modalTiket) modalTiket.innerText = playerTickets;
    if (shopTiket) shopTiket.innerText = playerTickets;
}

async function initPlayerPointsSync(sheetDefaultPoints, sheetDefaultTickets = 0) {
    playerPoints = parseInt(sheetDefaultPoints, 10) || 0;
    playerTickets = parseInt(sheetDefaultTickets, 10) || 0;
    updatePointsDisplay();

    if (typeof APPS_SCRIPT_URL !== 'undefined' && APPS_SCRIPT_URL && APPS_SCRIPT_URL.startsWith('http') && playerCustomName) {
        try {
            const [resPoin, resTiket] = await Promise.all([
                fetch(`${APPS_SCRIPT_URL}?action=getPlayerPoints&player=${encodeURIComponent(playerCustomName)}`),
                fetch(`${APPS_SCRIPT_URL}?action=getPlayerTickets&player=${encodeURIComponent(playerCustomName)}`)
            ]);
            const dataPoin = await resPoin.json();
            const dataTiket = await resTiket.json();

            if (dataPoin && dataPoin.status === 'success' && typeof dataPoin.points === 'number') {
                playerPoints = dataPoin.points;
            }
            if (dataTiket && dataTiket.status === 'success' && typeof dataTiket.tickets === 'number') {
                playerTickets = dataTiket.tickets;
            }
            updatePointsDisplay();
            if (currentUserAccount) {
                currentUserAccount.points = playerPoints;
                currentUserAccount.tickets = playerTickets;
                sessionStorage.setItem('activeUserSession', JSON.stringify(currentUserAccount));
            }
        } catch (err) {}
    }
}

function savePlayerPointsToFirebase() {
    updatePointsDisplay();
    if (!playerCustomName) return;

    if (currentUserAccount) {
        currentUserAccount.points = playerPoints;
        currentUserAccount.tickets = playerTickets;
        sessionStorage.setItem('activeUserSession', JSON.stringify(currentUserAccount));
    }

    if (typeof APPS_SCRIPT_URL !== 'undefined' && APPS_SCRIPT_URL && APPS_SCRIPT_URL.startsWith('http')) {
        fetch(APPS_SCRIPT_URL, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({
                action: 'updatePoints',
                player: playerCustomName,
                points: playerPoints,
                tickets: playerTickets,
                updatedAt: Date.now()
            })
        }).catch(() => {});
    }
}

window.navigateToLocalHtml = function(targetHtmlUrl) {
    if (!targetHtmlUrl) return;
    if (currentUserAccount) {
        const updatedSession = {
            ...currentUserAccount,
            name: playerCustomName,
            points: playerPoints,
            tickets: playerTickets,
            hasFullCostumes: hasFullCostumes,
            ownedCostumes: ownedCostumes,
            equippedCostume: equippedCostume,
            equippedAccessory: equippedAccessory || "",
            equippedPet: (typeof equippedPet !== 'undefined') ? equippedPet : ""
        };
        sessionStorage.setItem('activeUserSession', JSON.stringify(updatedSession));
        sessionStorage.setItem('savedPlayerPosition', JSON.stringify({
            x: player.x,
            y: player.y,
            location: currentWorldLocation,
            activeSpriteGender: selectedGender
        }));
    }
    window.location.href = targetHtmlUrl;
};

function fetchSpreadsheetUsers(showOverlay = false) {
    if (activeFetchUsersPromise) return activeFetchUsersPromise;

    const errorMsg = document.getElementById('loginErrorMsg');
    if (errorMsg) errorMsg.classList.add('hidden');
    if (showOverlay && typeof showLoginLoading === 'function') showLoginLoading("Memeriksa data akun...");

    activeFetchUsersPromise = (async () => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 7000);

        try {
            const response = await fetch(`${CSV_URL}&_t=${Date.now()}`, { signal: controller.signal });
            clearTimeout(timeoutId);
            if (!response.ok) throw new Error("Gagal mengunduh CSV");
            
            const csvText = await response.text(); 
            const lines = csvText.split('\n').map(l => l.trim()).filter(l => l.length > 0);
            
            if (lines.length > 1) {
                const fetchedUsers = [];
                for (let i = 1; i < lines.length; i++) {
                    const cols = lines[i].split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(cell => cell.replace(/^"|"$/g, '').trim());
                    if (cols[0] && cols[0].toLowerCase() !== "nama") {
                        const gCode = (cols[1] || "L").toUpperCase();
                        const parsedPoints = parseInt((cols[4] || "0").replace(/[^0-9-]/g, ''), 10);
                        const parsedTickets = parseInt((cols[6] || "0").replace(/[^0-9-]/g, ''), 10);
                        const rawColH = (cols[7] || "").trim();
                        const rawColI = (cols[8] || "").trim();
                        const rawColJ = (cols[9] || "").trim();

                        const isFullCostume = (gCode === 'A') || (rawColH.toLowerCase() === 'full');

                        fetchedUsers.push({ 
                            name: cols[0], 
                            gender: gCode,
                            role: (cols[2] || "SISWA").toUpperCase(),
                            status: cols[3] || "User",
                            points: isNaN(parsedPoints) ? 0 : parsedPoints,
                            password: cols[5] || "",
                            tickets: isNaN(parsedTickets) ? 0 : parsedTickets,
                            hasFullCostumes: isFullCostume,
                            ownedCostumes: isFullCostume 
                                ? [] 
                                : rawColH.split(',').map(s => s.trim()).filter(Boolean),
                            equippedCostume: rawColI,
                            equippedPet: rawColJ
                        });
                    }
                }
                if (fetchedUsers.length > 0) {
                    USER_DATABASE = fetchedUsers;
                    try {
                        localStorage.setItem('openworld_users_cache', JSON.stringify(fetchedUsers));
                    } catch (e) {}
                }
            }
        } catch (err) {
            clearTimeout(timeoutId);
        } finally {
            isDatabaseReady = true;
            activeFetchUsersPromise = null;
            if (showOverlay && typeof hideLoginLoading === 'function') hideLoginLoading();
        }
    })();

    return activeFetchUsersPromise;
}

// Mulai tarik data akun segera di latar belakang
fetchSpreadsheetUsers(false);

let currentUserAccount = null, selectedGender = 'male', playerCustomName = "", playerRole = "", isAdminUser = false;
window.walkTimer = 0; let tempModalGender = null, nearbyBuilding = null, isGameStarted = false, currentWorldLocation = 1;

// ==========================================
// SISTEM AKSESORIS DARI SHEET "PRESTASI"
// ==========================================
let ownedAccessories = [];
let equippedAccessory = "";

function getAccessoryStorageKey() {
    return `openworld_equipped_acc_${(playerCustomName || 'guest').trim().toLowerCase()}`;
}

window.fetchPlayerAccessories = async function(forceRefresh = false) {
    if (!playerCustomName) return;

    const savedAcc = localStorage.getItem(getAccessoryStorageKey());
    if (savedAcc !== null && !forceRefresh && equippedAccessory === "") {
        equippedAccessory = savedAcc;
    }

    const container = document.getElementById('profileAccessoryWardrobe');
    if (forceRefresh && container) {
        container.innerHTML = `<div class="col-span-2 text-center text-xs text-slate-400 py-4">Memuat daftar aksesoris prestasi...</div>`;
    }

    try {
        const res = await fetch(`${getSheetCsvUrl('Prestasi')}&_t=${Date.now()}`);
        if (!res.ok) throw new Error("Gagal memuat sheet Prestasi");
        const csvText = await res.text();
        const lines = csvText.split('\n').map(l => l.trim()).filter(l => l.length > 0);

        const targetName = playerCustomName.trim().replace(/\s+/g, ' ').toLowerCase();
        const items = [];

        for (let i = 1; i < lines.length; i++) {
            const cols = lines[i].split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(c => c.replace(/^"|"$/g, '').trim());
            const rowNama = (cols[0] || "").replace(/\s+/g, ' ').toLowerCase();
            const rowKelas = cols[1] || "";
            const rowAksesoris = cols[2] || "";

            if (rowNama === targetName && rowAksesoris) {
                items.push({
                    id: `acc_${i}_${rowAksesoris}`,
                    nama: cols[0],
                    kelas: rowKelas,
                    value: rowAksesoris
                });
            }
        }

        ownedAccessories = items;

        if (equippedAccessory && !ownedAccessories.some(a => a.value === equippedAccessory)) {
            equippedAccessory = "";
            localStorage.removeItem(getAccessoryStorageKey());
        }

        renderProfileAccessoryWardrobe();
        if (typeof updateMyPositionToFirebase === 'function') updateMyPositionToFirebase(true);
    } catch (err) {
        renderProfileAccessoryWardrobe();
    }
};

window.equipPlayerAccessory = function(accValue) {
    equippedAccessory = (equippedAccessory === accValue) ? "" : accValue;
    localStorage.setItem(getAccessoryStorageKey(), equippedAccessory);
    if (currentUserAccount) {
        currentUserAccount.equippedAccessory = equippedAccessory;
        sessionStorage.setItem('activeUserSession', JSON.stringify(currentUserAccount));
    }
    renderProfileAccessoryWardrobe();
    if (typeof updateMyPositionToFirebase === 'function') updateMyPositionToFirebase(true);
};

window.renderProfileAccessoryWardrobe = function() {
    const container = document.getElementById('profileAccessoryWardrobe');
    if (!container) return;

    if (!ownedAccessories || ownedAccessories.length === 0) {
        container.innerHTML = `
            <div class="col-span-2 text-center text-xs text-slate-400 p-3">
                Belum ada aksesoris prestasi untuk <strong class="text-yellow-400">${playerCustomName}</strong>.
            </div>
        `;
        return;
    }

    let html = '';
    ownedAccessories.forEach(item => {
        const isEquipped = (equippedAccessory === item.value);
        const isMedia = (typeof isAccessoryMediaFile === 'function') && isAccessoryMediaFile(item.value);
        const mediaSrc = (typeof resolveAccessoryMediaUrl === 'function') ? resolveAccessoryMediaUrl(item.value) : item.value;

        const previewHTML = isMedia
            ? `<img src="${mediaSrc}" alt="Aksesoris" class="w-9 h-9 object-contain mb-1" />`
            : `<span class="text-2xl leading-none mb-1">${item.value}</span>`;

        const safeVal = item.value.replace(/'/g, "\\'");
        html += `
            <button type="button" onclick="equipPlayerAccessory('${safeVal}')" class="flex flex-col items-center justify-center p-2.5 rounded-xl border ${isEquipped ? 'border-yellow-400 bg-slate-800 shadow' : 'border-slate-700 bg-slate-900 hover:bg-slate-800'} transition">
                ${previewHTML}
                <span class="text-[10px] font-bold text-white truncate w-full text-center">${item.kelas || 'Prestasi'}</span>
                <span class="text-[9px] font-extrabold ${isEquipped ? 'text-emerald-400' : 'text-yellow-400'}">${isEquipped ? '✔ Dipakai' : 'Pakai'}</span>
            </button>
        `;
    });

    container.innerHTML = html;
};

// ==========================================
// SISTEM AFK BERBASIS WAKTU NYATA (AUTO LOGOUT 5 MENIT DIAM)
// Kebal terhadap tab di-minimize / layar HP mati
// ==========================================
let idleTimer = null;
let lastActivityTime = Date.now();
const IDLE_TIMEOUT_MS = 5 * 60 * 1000;
let isInactivityListenerRegistered = false;

function checkAfkTimeout() {
    if (!isGameStarted) return false;
    if (Date.now() - lastActivityTime >= IDLE_TIMEOUT_MS) {
        triggerAutoLogout();
        return true;
    }
    return false;
}

function resetIdleTimer() {
    if (!isGameStarted) return;
    // Jika ternyata sudah melewati batas AFK (misal baru balik dari sleep/pindah tab), langsung logout
    if (Date.now() - lastActivityTime >= IDLE_TIMEOUT_MS) {
        triggerAutoLogout();
        return;
    }
    lastActivityTime = Date.now();
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => { checkAfkTimeout(); }, IDLE_TIMEOUT_MS);
}

function triggerAutoLogout() {
    if (!isGameStarted) return;
    if (typeof handleLogout === 'function') handleLogout();
    const errorMsg = document.getElementById('loginErrorMsg');
    if (errorMsg) { 
        errorMsg.innerText = "AFK selama 5 menit karena tidak ada aktivitas. Silakan login kembali."; 
        errorMsg.classList.remove('hidden'); 
    }
}

function setupInactivityListeners() {
    if (isInactivityListenerRegistered) return;
    isInactivityListenerRegistered = true;

    // Hanya dengarkan interaksi nyata (hapus scroll & mousemove agar tidak mudah ter-reset sendiri)
    ['mousedown', 'keydown', 'touchstart', 'touchmove', 'click', 'input'].forEach(ev => {
        window.addEventListener(ev, () => { resetIdleTimer(); }, { passive: true });
    });

    // Cek otomatis saat pemain kembali membuka tab / menyalakan layar HP
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) checkAfkTimeout();
    });
    window.addEventListener('focus', () => checkAfkTimeout());
}

// ==========================================
// AUTO-CLOSE POP-UP BANGUNAN (30 DETIK), CHAT & PETA (5 DETIK)
// ==========================================
let dialogAutoCloseTimer = null;
const DIALOG_AUTO_CLOSE_MS = 30 * 1000;

window.resetDialogAutoCloseTimer = function() {
    if (dialogAutoCloseTimer) clearTimeout(dialogAutoCloseTimer);
    const dialogModal = document.getElementById('dialogModal');
    const dialogBox = document.getElementById('dialogModalBox');
    if (!dialogModal || dialogModal.classList.contains('hidden')) return;
    if (dialogBox && dialogBox.classList.contains('w-screen')) return;

    dialogAutoCloseTimer = setTimeout(() => {
        const buyModal = document.getElementById('buyConfirmModal');
        if (buyModal && !buyModal.classList.contains('hidden')) {
            closeBuyConfirmModal();
        }
        closeModal();
    }, DIALOG_AUTO_CLOSE_MS);
};

let uiAutoCloseTimer = null;
const UI_AUTO_CLOSE_DELAY_MS = 5 * 1000;

window.resetUIAutoCloseTimer = function() {
    if (uiAutoCloseTimer) clearTimeout(uiAutoCloseTimer);
    uiAutoCloseTimer = setTimeout(() => {
        if (isMiniMapOpen && typeof closeMiniMap === 'function') {
            closeMiniMap();
        }
        const chatInput = document.getElementById('chatInput');
        const isTypingChat = (document.activeElement === chatInput);
        if (window.isChatOpen && !isTypingChat && typeof toggleChat === 'function') {
            toggleChat();
        }
    }, UI_AUTO_CLOSE_DELAY_MS);
};

function initFirebaseSync() {
    if (!db || !playerCustomName) return;
    const safeKey = playerCustomName.replace(/[.#$\[\]]/g, "_");
    myPlayerRef = db.ref('players/' + safeKey);

    myPlayerRef.onDisconnect().remove();
    db.ref('lastActiveTime').onDisconnect().set(Date.now());

    const myKickRef = db.ref('kickedPlayers/' + safeKey);
    myKickRef.remove().then(() => {
        myKickRef.on('value', (snapshot) => {
            if (isGameStarted && snapshot.exists() && snapshot.val() === true) {
                myKickRef.remove();
                if (typeof handleLogout === 'function') handleLogout();
                showKickedInfoModal("Anda telah dikeluarkan dari permainan oleh Admin.");
            }
        });
    }).catch(() => {});

    db.ref('players').on('value', (snapshot) => {
        const data = snapshot.val() || {};
        delete data[safeKey]; 
        window.otherPlayers = data;
        updateOnlinePlayersList(data);
    });
}

// ==========================================
// SISTEM OBROLAN (KOTAK CHAT + BALON DI ATAS KEPALA PLAYER)
// ==========================================
window.activeChatBubbles = window.activeChatBubbles || {};

function triggerPlayerChatBubble(senderName, messageText) {
    if (!senderName || !messageText) return;
    window.activeChatBubbles[senderName] = {
        text: messageText,
        expiresAt: Date.now() + 5000
    };
}

function drawActiveChatBubblesOnCanvas(ctx, cameraX, cameraY, zoomScale) {
    if (!window.activeChatBubbles) return;
    const now = Date.now();

    Object.keys(window.activeChatBubbles).forEach(senderName => {
        const bubble = window.activeChatBubbles[senderName];
        if (!bubble || now >= bubble.expiresAt || !bubble.text) {
            delete window.activeChatBubbles[senderName];
            return;
        }

        let targetX = null;
        let targetY = null;

        if (senderName === playerCustomName) {
            targetX = player.x;
            targetY = player.y;
        } else if (window.otherPlayers) {
            const other = Object.values(window.otherPlayers).find(p => p && p.name === senderName && (p.location || 1) === currentWorldLocation);
            if (other) {
                targetX = other.x;
                targetY = other.y;
            }
        }

        if (targetX === null || targetY === null) return;

        ctx.save();
        ctx.scale(zoomScale, zoomScale);
        ctx.font = 'bold 11px Fredoka, sans-serif';
        const displayText = bubble.text.length > 34 ? bubble.text.substring(0, 34) + '...' : bubble.text;
        const textW = ctx.measureText(displayText).width;
        const padX = 10;
        const boxW = Math.max(46, textW + padX * 2);
        const boxH = 22;

        const screenCenterX = targetX - cameraX;
        const screenTopY = (targetY - cameraY) - (player.height / 2) - 44;
        const boxX = screenCenterX - boxW / 2;
        const boxY = screenTopY - boxH;

        ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
        ctx.strokeStyle = '#4f46e5';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        if (ctx.roundRect) {
            ctx.roundRect(boxX, boxY, boxW, boxH, 8);
        } else {
            ctx.rect(boxX, boxY, boxW, boxH);
        }
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(screenCenterX - 4, boxY + boxH);
        ctx.lineTo(screenCenterX + 4, boxY + boxH);
        ctx.lineTo(screenCenterX, boxY + boxH + 5);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#0f172a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(displayText, screenCenterX, boxY + boxH / 2);
        ctx.restore();
    });
}

function addChatMessage(sender, text, isSelf) {
    const container = document.getElementById('chatMessages');
    if (!container) return;
    const line = document.createElement('div');
    line.className = 'leading-snug break-words text-white bg-slate-800/90 px-2.5 py-1.5 rounded-xl border border-slate-700/80';
    const nameColor = isSelf ? 'text-yellow-400' : (sender === 'Sistem' || sender === 'Ruang Kelas' || sender === 'Warung' ? 'text-emerald-400' : 'text-sky-300');

    const nameEl = document.createElement('strong');
    nameEl.className = nameColor;
    nameEl.textContent = `${sender}: `;

    const textEl = document.createElement('span');
    textEl.className = 'text-slate-100 font-normal';
    textEl.textContent = text;

    line.appendChild(nameEl);
    line.appendChild(textEl);
    container.appendChild(line);
    container.scrollTop = container.scrollHeight;
}

window.handleChatSubmit = function(e) {
    if (e && e.preventDefault) e.preventDefault();
    const input = document.getElementById('chatInput');
    if (!input) return;
    const msg = input.value.trim();
    if (!msg) return;
    input.value = '';
    window.sendFirebaseChat(playerCustomName, msg);
    resetUIAutoCloseTimer();
};

function sendChatMessage() {
    handleChatSubmit();
}

window.isChatOpen = false;
window.toggleChat = function() {
    const box = document.getElementById('chatBoxPopup');
    const badge = document.getElementById('chatBadge');
    if (!box) return;
    window.isChatOpen = !window.isChatOpen;
    if (window.isChatOpen) {
        box.classList.remove('hidden');
        if (badge) { badge.innerText = '0'; badge.classList.add('hidden'); }
        resetUIAutoCloseTimer();
    } else {
        box.classList.add('hidden');
    }
};

function initFirebaseChatSync() {
    if (!db) return;
    const chatMessagesContainer = document.getElementById('chatMessages');
    if (chatMessagesContainer) chatMessagesContainer.innerHTML = '';

    const otherList = Object.values(window.otherPlayers || {});
    if (otherList.length === 0) {
        db.ref('lastActiveTime').once('value', (snapshot) => {
            const lastActive = snapshot.val();
            if (lastActive && (Date.now() - lastActive > 10 * 60 * 1000)) {
                db.ref('chats').remove();
            }
            startListeningChat();
        });
    } else {
        startListeningChat();
    }
}

function startListeningChat() {
    if (chatRefQuery) chatRefQuery.off();
    const loginTimestamp = Date.now() - 1000;
    chatRefQuery = db.ref('chats').orderByChild('timestamp').startAt(loginTimestamp);
    chatRefQuery.on('child_added', (snapshot) => {
        const msgData = snapshot.val();
        if (!msgData || !msgData.sender) return;

        const chatBody = msgData.text || msgData.message || "";
        if (!chatBody) return;

        addChatMessage(msgData.sender, chatBody, msgData.sender === playerCustomName);
        triggerPlayerChatBubble(msgData.sender, chatBody);

        if (msgData.giftReceiver && msgData.giftReceiver.toLowerCase() === playerCustomName.toLowerCase()) {
            const added = parseInt(msgData.giftAmount, 10) || 0;
            if (added > 0) {
                playerTickets += added;
                if (currentUserAccount) {
                    currentUserAccount.tickets = playerTickets;
                    sessionStorage.setItem('activeUserSession', JSON.stringify(currentUserAccount));
                }
                updatePointsDisplay();
            }
        }

        if (!window.isChatOpen && msgData.sender !== playerCustomName) {
            const badge = document.getElementById('chatBadge');
            if (badge) {
                const count = (parseInt(badge.innerText, 10) || 0) + 1;
                badge.innerText = count;
                badge.classList.remove('hidden');
            }
        }
    });
}

window.sendFirebaseChat = function(senderName, messageText, extraData = {}) {
    if (!db || !messageText) return;
    db.ref('chats').push({
        sender: senderName || playerCustomName || "Anonim",
        text: messageText,
        message: messageText,
        timestamp: Date.now(),
        ...extraData
    });
};

// ==========================================
// DAFTAR PEMAIN ONLINE
// ==========================================
function updateOnlinePlayersList(otherPlayersData) {
    const listElem = document.getElementById('onlinePlayersList');
    const onlineCountText = document.getElementById('onlineCountText');
    if (!listElem) return;

    const otherList = Object.values(otherPlayersData || {});
    if (onlineCountText) onlineCountText.innerText = `${otherList.length + 1} Online`;

    listElem.innerHTML = '';
    const selfBadge = selectedGender === 'admin' ? '👑' : (selectedGender === 'female' ? '🧕' : '👦');
    const selfLocName = (typeof MAP_CONFIGS !== 'undefined' && MAP_CONFIGS[currentWorldLocation])
        ? MAP_CONFIGS[currentWorldLocation].name.replace('Lokasi : ', '')
        : 'Sekolah';

    const selfItem = document.createElement('div');
    selfItem.className = 'flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-800 border border-yellow-400/50';
    selfItem.innerHTML = `
        <div class="flex items-center gap-2 min-w-0">
            <span class="text-base shrink-0">${selfBadge}</span>
            <div class="min-w-0">
                <div class="text-xs font-bold text-yellow-400 truncate">${playerCustomName} <span class="text-[9px] text-slate-400">(Anda ${isAdminUser ? '- ADMIN' : ''})</span></div>
                <div class="text-[10px] text-slate-300 truncate">${playerRole} • <span class="text-indigo-300">📍 ${selfLocName}</span></div>
            </div>
        </div>
        <span class="text-[10px] px-2.5 py-1 rounded-full bg-emerald-950 text-emerald-400 border border-emerald-500/40 shrink-0">Aktif</span>
    `;
    listElem.appendChild(selfItem);

    otherList.forEach(p => {
        const item = document.createElement('div');
        item.className = 'flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-800/80 border border-slate-700';
        const locName = (typeof MAP_CONFIGS !== 'undefined' && MAP_CONFIGS[p.location]) 
            ? MAP_CONFIGS[p.location].name.replace('Lokasi : ', '') 
            : 'Sekolah';
        const pBadge = p.gender === 'admin' ? '👑' : (p.gender === 'female' ? '🧕' : '👦');
        
        const rightActionHTML = isAdminUser 
            ? `<button type="button" onclick="kickPlayerByAdmin('${p.name.replace(/'/g, "\\'")}')" class="px-2.5 py-1.5 bg-red-600 hover:bg-red-700 active:scale-95 text-white text-[10px] font-bold rounded-lg transition flex items-center gap-1 shadow shrink-0"><i class="fas fa-user-xmark"></i> Kick</button>`
            : `<span class="text-[10px] px-2 py-0.5 rounded-md bg-slate-900 text-slate-300 border border-slate-700 shrink-0">📍 ${locName}</span>`;

        item.innerHTML = `
            <div class="flex items-center gap-2 min-w-0">
                <span class="text-base shrink-0">${pBadge}</span>
                <div class="min-w-0">
                    <div class="text-xs font-bold text-white truncate">${p.name}</div>
                    <div class="text-[10px] text-slate-400 truncate">${p.role || 'SISWA'} • <span class="text-indigo-300">📍 ${locName}</span></div>
                </div>
            </div>
            ${rightActionHTML}
        `;
        listElem.appendChild(item);
    });
}

let pendingKickTargetName = null;
window.kickPlayerByAdmin = function(targetPlayerName) {
    if (!isAdminUser || !db || !targetPlayerName) return;
    pendingKickTargetName = targetPlayerName;
    const textElem = document.getElementById('kickConfirmText');
    if (textElem) textElem.innerHTML = `Apakah Anda yakin ingin mengeluarkan <strong class="text-yellow-400">${targetPlayerName}</strong> dari game?`;
    const modal = document.getElementById('kickConfirmModal');
    if (modal) modal.classList.remove('hidden');
};
window.closeKickConfirmModal = function() {
    pendingKickTargetName = null;
    const modal = document.getElementById('kickConfirmModal');
    if (modal) modal.classList.add('hidden');
};
window.executeKickPlayer = function() {
    if (!isAdminUser || !db || !pendingKickTargetName) return;
    const targetPlayerName = pendingKickTargetName;
    closeKickConfirmModal();
    const safeKey = targetPlayerName.replace(/[.#$\[\]]/g, "_");
    db.ref('kickedPlayers/' + safeKey).set(true);
    db.ref('players/' + safeKey).remove();
    if (typeof window.sendFirebaseChat === 'function') {
        window.sendFirebaseChat("Sistem", `📢 ${targetPlayerName} telah dikeluarkan dari game oleh Admin ${playerCustomName}.`);
    }
};
function showKickedInfoModal(message) {
    const textElem = document.getElementById('kickedInfoText');
    if (textElem && message) textElem.innerText = message;
    const modal = document.getElementById('kickedInfoModal');
    if (modal) modal.classList.remove('hidden');
}
window.closeKickedInfoModal = function() {
    const modal = document.getElementById('kickedInfoModal');
    if (modal) modal.classList.add('hidden');
};

// ==========================================
// SINKRONISASI POSISI KE FIREBASE (DENGAN THROTTLE & CEK PERUBAHAN)
// ==========================================
function updateMyPositionToFirebase(force = false) {
    if (!myPlayerRef || !isGameStarted) return;

    const now = Date.now();
    // Jika tidak dipaksa (force = true), batasi jeda pengiriman minimal 120ms
    if (!force && (now - lastFirebaseSentTime < FIREBASE_SYNC_INTERVAL_MS)) return;

    const rx = Math.round(player.x);
    const ry = Math.round(player.y);
    const activePet = (typeof equippedPet !== 'undefined' && equippedPet) ? equippedPet : "";
    const activeNpc = window.myActiveNpc || "";

    // Cek apakah ada perubahan posisi atau status dibandingkan pengiriman terakhir
    const currentStateKey = `${rx}|${ry}|${selectedGender}|${equippedCostume || ""}|${equippedAccessory || ""}|${activePet}|${player.direction}|${currentWorldLocation}|${playerRole}|${activeNpc}`;

    // Jika pemain diam & tidak ada yang berubah, JANGAN kirim ke Firebase (0 tulis / 0 beban)
    if (!force && currentStateKey === lastFirebaseSentState) return;

    lastFirebaseSentState = currentStateKey;
    lastFirebaseSentTime = now;

    myPlayerRef.set({
        name: playerCustomName,
        x: rx,
        y: ry,
        gender: selectedGender,
        costume: equippedCostume || "",
        accessory: equippedAccessory || "",
        pet: activePet,
        direction: player.direction,
        location: currentWorldLocation,
        role: playerRole,
        talkingToNpc: activeNpc,
        lastUpdated: now
    });
}

function startGameSession(matchedUser, savedPosition = null, isResume = false) {
    currentUserAccount = matchedUser; 
    playerCustomName = matchedUser.name;

    const accountGenderCode = (matchedUser.gender || 'L').toUpperCase().trim();
    const isAccountTypeA = (accountGenderCode === 'A');

    if (savedPosition && savedPosition.activeSpriteGender) {
        selectedGender = savedPosition.activeSpriteGender;
    } else if (isAccountTypeA) {
        selectedGender = 'admin';
    } else if (accountGenderCode === 'P') {
        selectedGender = 'female';
    } else {
        selectedGender = 'male';
    }

    playerRole = matchedUser.role || 'SISWA';
    isAdminUser = (isAccountTypeA || matchedUser.role === 'ADMIN' || (matchedUser.status || "").toLowerCase().trim() === 'full' || (matchedUser.status || "").toLowerCase().trim() === 'admin');

    hasFullCostumes = isAccountTypeA || Boolean(matchedUser.hasFullCostumes);
    ownedCostumes = Array.isArray(matchedUser.ownedCostumes) ? [...matchedUser.ownedCostumes] : [];
    equippedCostume = (matchedUser.equippedCostume || "").trim();

    if (equippedCostume && !equippedCostume.toLowerCase().endsWith('.png')) {
        equippedCostume += '.png';
    }

    equippedAccessory = (matchedUser.equippedAccessory || localStorage.getItem(getAccessoryStorageKey()) || "").trim();

    sessionStorage.setItem('activeUserSession', JSON.stringify(matchedUser));
    initPlayerPointsSync(matchedUser.points, matchedUser.tickets || 0);
    fetchPlayerAccessories(false);

    if (typeof ensureShopCatalogLoaded === 'function') {
        ensureShopCatalogLoaded(false);
    }

    document.body.classList.add('game-active');
    document.getElementById('loginScreen').classList.add('hidden');
    document.getElementById('gameContainer').classList.remove('hidden');
    document.getElementById('charNameDisplay').innerText = playerCustomName;
    document.getElementById('charRoleDisplay').innerText = playerRole;
    const avatarEmojiMap = {
        admin: '👑', female: '🧕', male: '👦',
        npc_paman: '🧹', npc_warung: '🧕', npc_pentol: '🍢', npc_ustad: '🕌'
    };
    document.getElementById('avatarBadge').innerText = avatarEmojiMap[selectedGender] || '👦';

    const targetLoc = (savedPosition && savedPosition.location) ? savedPosition.location : 1;
    switchWorldLocation(targetLoc);

    if (savedPosition && typeof savedPosition.x === 'number' && typeof savedPosition.y === 'number') {
        player.x = savedPosition.x;
        player.y = savedPosition.y;
    }

    if (typeof initPlayerPetFromAccount === 'function') {
        initPlayerPetFromAccount(matchedUser);
    }

    if (typeof generateTrees === 'function') generateTrees();
    
    isGameStarted = true;
    lastActivityTime = Date.now();
    initFirebaseSync();
    initFirebaseChatSync();
    requestAnimationFrame(gameLoop);

    setupGameEvents();
    resetIdleTimer();

    if (!isResume && typeof window.sendFirebaseChat === 'function') {
        window.sendFirebaseChat(playerCustomName, `Halo semuanya, ${playerCustomName} baru saja online!`);
    }
}

function switchWorldLocation(targetLocId) {
    currentWorldLocation = targetLocId;
    window.myActiveNpc = "";

    if (typeof MAP_CONFIGS !== 'undefined') {
        if (!MAP_CONFIGS[5] && typeof SAWAH_CONFIG !== 'undefined') {
            MAP_CONFIGS[5] = SAWAH_CONFIG;
        }
        if (!MAP_CONFIGS[2] && typeof PANTAI_CONFIG !== 'undefined') {
            MAP_CONFIGS[2] = PANTAI_CONFIG;
        }
        if (!MAP_CONFIGS[4] && typeof GUNUNG_CONFIG !== 'undefined') {
            MAP_CONFIGS[4] = GUNUNG_CONFIG;
        }
    }

    if (typeof MAP_CONFIGS !== 'undefined' && MAP_CONFIGS[targetLocId]) {
        currentBuildings = MAP_CONFIGS[targetLocId].buildings;
        MAP_WIDTH = MAP_CONFIGS[targetLocId].width || 2000;
        MAP_HEIGHT = MAP_CONFIGS[targetLocId].height || 1200;
        const locationIndicatorBadge = document.getElementById('locationIndicatorBadge');
        if (locationIndicatorBadge) {
            const pinColor = targetLocId === 1 ? 'indigo' : (targetLocId === 2 ? 'cyan' : 'emerald');
            locationIndicatorBadge.innerHTML = `<i class="fas fa-map-pin text-${pinColor}-400"></i> <span id="currentLocationNameText">${MAP_CONFIGS[targetLocId].name}</span>`;
        }
    } else if (targetLocId === 1 && typeof SEKOLAH_MAP !== 'undefined') {
        // Fallback ke sekolah.js jika MAP_CONFIGS[1] belum tersedia
        MAP_WIDTH = SEKOLAH_MAP.width || 1600;
        MAP_HEIGHT = SEKOLAH_MAP.height || 1000;
        const locationIndicatorBadge = document.getElementById('locationIndicatorBadge');
        if (locationIndicatorBadge) {
            locationIndicatorBadge.innerHTML = `<i class="fas fa-map-pin text-indigo-400"></i> <span id="currentLocationNameText">${SEKOLAH_MAP.name}</span>`;
        }
    }

    if (targetLocId === 3 && typeof initKelasSpawn === 'function') {
        initKelasSpawn(player);
    } else if (targetLocId === 2 && typeof initPantaiSpawn === 'function') {
        initPantaiSpawn(player);
    } else if (targetLocId === 2) {
        player.x = 240; player.y = 240;
    } else if (targetLocId === 4 && typeof initGunungSpawn === 'function') {
        initGunungSpawn(player);
    } else if (targetLocId === 4) {
        player.x = 240; player.y = 240;
    } else if (targetLocId === 5 && typeof initSawahSpawn === 'function') {
        initSawahSpawn(player);
    } else if (targetLocId === 5) {
        player.x = 240; player.y = 240;
    } else if (typeof initSekolahSpawn === 'function') {
        initSekolahSpawn(player);
    } else if (typeof SEKOLAH_MAP !== 'undefined') {
        player.x = SEKOLAH_MAP.spawnX;
        player.y = SEKOLAH_MAP.spawnY;
    } else {
        player.x = 740; player.y = 880;
    }

    player.targetX = null; player.targetY = null; player.isMovingToTarget = false;
    if (typeof syncPetToPlayerPosition === 'function') syncPetToPlayerPosition();
    if (typeof generateTrees === 'function') generateTrees();
    updateMyPositionToFirebase(true);
}

let isCanvasListenerAdded = false;
function setupGameEvents() {
    window.addEventListener('keydown', (e) => {
        if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) return;
        if (e.code === 'Space' || e.key === ' ') {
            e.preventDefault();
            if (nearbyBuilding || (typeof nearbyNpc !== 'undefined' && nearbyNpc)) triggerInteraction();
        }
        else if (keys.hasOwnProperty(e.key)) { keys[e.key] = true; player.isMovingToTarget = false; }
    });
    window.addEventListener('keyup', (e) => { if (keys.hasOwnProperty(e.key)) keys[e.key] = false; });
    
    const gameCanvasElem = document.getElementById('gameCanvas');
    if (gameCanvasElem && !isCanvasListenerAdded) {
        isCanvasListenerAdded = true;
        gameCanvasElem.addEventListener('click', (e) => {
            if (!isGameStarted) return;
            const isAnyModalOpen = !document.getElementById('dialogModal')?.classList.contains('hidden') ||
                                   !document.getElementById('editCharModal')?.classList.contains('hidden') ||
                                   !document.getElementById('onlinePlayersModal')?.classList.contains('hidden');
            if (isAnyModalOpen) return;

            if (e.target.closest('#psAnalogStick') || e.target.closest('#btnInteract') || e.target.closest('#miniMapBtn')) return;
            const rect = gameCanvasElem.getBoundingClientRect();
            const currentZoom = getAdaptiveZoom();
            const viewW = gameCanvasElem.width / currentZoom;
            const viewH = gameCanvasElem.height / currentZoom;
            const camX = Math.max(0, Math.min(MAP_WIDTH - viewW, player.x - viewW / 2));
            const camY = Math.max(0, Math.min(MAP_HEIGHT - viewH, player.y - viewH / 2));

            player.targetX = camX + ((e.clientX - rect.left) / currentZoom);
            player.targetY = camY + ((e.clientY - rect.top) / currentZoom);
            player.isMovingToTarget = true;
            resetUIAutoCloseTimer();
        });
    }

    const chatInputElem = document.getElementById('chatInput');
    if (chatInputElem) {
        chatInputElem.addEventListener('input', () => resetUIAutoCloseTimer());
        chatInputElem.addEventListener('focus', () => resetUIAutoCloseTimer());
        chatInputElem.addEventListener('blur', () => resetUIAutoCloseTimer());
    }

    setupTouchAnalogStick(); 
    setupInactivityListeners(); 
}

let isMiniMapOpen = false, userZoomModifier = 0;
let MAP_WIDTH = 2000, MAP_HEIGHT = 1200;

window.changeZoom = function(delta) { userZoomModifier = Math.max(-0.4, Math.min(0.8, userZoomModifier + delta)); };
function getAdaptiveZoom() {
    const screenW = window.innerWidth, screenH = window.innerHeight;
    let baseZoom = (screenW < 900 || screenH < 500) ? Math.max(0.6, Math.min(0.8, screenW / 1150)) : 1.25;
    return Math.max(0.4, Math.min(2.2, baseZoom + userZoomModifier));
}

function gameLoop() {
    if (!isGameStarted) return;
    if (checkAfkTimeout()) return;

    const canvas = document.getElementById('gameCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    // Optimasi: Ubah ukuran kanvas HANYA jika ukuran layar benar-benar berubah
    const targetW = (canvas.parentElement && canvas.parentElement.clientWidth) ? canvas.parentElement.clientWidth : window.innerWidth;
    const targetH = (canvas.parentElement && canvas.parentElement.clientHeight) ? canvas.parentElement.clientHeight : window.innerHeight;
    if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
    }

    const prevX = player.x;
    const prevY = player.y;

    updateGame();

    // Update NPC & deteksi jarak interaksi NPC
    if (typeof updateNPCs === 'function') updateNPCs();
    if (typeof getNearbyNpc === 'function') {
        const nearNpc = getNearbyNpc(player.x, player.y);
        const actionBtn = document.getElementById('btnInteract');
        if (actionBtn) {
            if (nearNpc || nearbyBuilding) actionBtn.classList.add('btn-action-highlight');
            else actionBtn.classList.remove('btn-action-highlight');
        }
    }

    if (typeof isCollidingWithMap === 'function') {
        const nextX = player.x, nextY = player.y;
        if (isCollidingWithMap(nextX, prevY)) { player.x = prevX; player.isMovingToTarget = false; }
        if (isCollidingWithMap(player.x, nextY)) { player.y = prevY; player.isMovingToTarget = false; }
    }

    // Sekarang aman dipanggil di gameLoop karena sudah di-throttle & cek perubahan
    updateMyPositionToFirebase(false);
    
    const currentZoomScale = getAdaptiveZoom();
    const viewWidth = canvas.width / currentZoomScale;
    const viewHeight = canvas.height / currentZoomScale;

    let cameraX = Math.round(Math.max(0, Math.min(MAP_WIDTH - viewWidth, player.x - viewWidth / 2)));
    let cameraY = Math.round(Math.max(0, Math.min(MAP_HEIGHT - viewHeight, player.y - viewHeight / 2)));

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Hubungkan ke sekolah.js jika lokasi = 1 dan drawSekolahMap tersedia
    if (typeof drawMap === 'function') {
        drawMap(cameraX, cameraY, currentZoomScale);
    } else if (currentWorldLocation === 1 && typeof drawSekolahMap === 'function') {
        ctx.save();
        ctx.scale(currentZoomScale, currentZoomScale);
        ctx.translate(-cameraX, -cameraY);
        drawSekolahMap(ctx);
        ctx.restore();
    } else {
        ctx.fillStyle = '#15803d';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    if (typeof drawCollisionDebug === 'function') drawCollisionDebug(ctx, cameraX, cameraY, currentZoomScale);

    const activeWalkTimer = window.walkTimer || 0;

    if (window.otherPlayers) {
        Object.keys(window.otherPlayers).forEach(id => {
            const pData = window.otherPlayers[id];
            if (!pData || (pData.location || 1) !== currentWorldLocation) return;

            if (pData.pet && typeof drawOtherPlayerPet === 'function') {
                drawOtherPlayerPet(ctx, id, pData, cameraX, cameraY, currentZoomScale);
            }

            ctx.save(); ctx.scale(currentZoomScale, currentZoomScale);
            drawCharacterSprite(
                ctx, 
                pData.x - cameraX - player.width / 2, 
                pData.y - cameraY - player.height / 2, 
                player.width, 
                player.height, 
                pData.gender || 'male', 
                pData.direction || 'down', 
                activeWalkTimer, 
                pData.name, 
                pData.role,
                pData.costume || ""
            );
            ctx.restore();

            if (pData.talkingToNpc) {
                ctx.save();
                ctx.scale(currentZoomScale, currentZoomScale);
                ctx.font = 'bold 11px Fredoka, sans-serif';
                ctx.textAlign = 'center';
                ctx.fillStyle = '#fde047';
                ctx.fillText(`💬 Ngobrol dgn ${pData.talkingToNpc}`, pData.x - cameraX, pData.y - cameraY - player.height / 2 - 22);
                ctx.restore();
            }
        });
    }

    if (typeof trees !== 'undefined' && typeof drawTree === 'function') {
        trees.forEach(tree => { if (tree.y <= player.y) drawTree(tree, cameraX, cameraY, currentZoomScale); });
    }

    // Gambar NPC
    if (typeof drawNPCs === 'function') {
        drawNPCs(ctx, cameraX, cameraY, currentZoomScale);
    }

    if (typeof drawMyPlayerPet === 'function') {
        drawMyPlayerPet(ctx, cameraX, cameraY, currentZoomScale);
    }

    ctx.save(); ctx.scale(currentZoomScale, currentZoomScale);
    drawCharacterSprite(
        ctx, 
        player.x - cameraX - player.width / 2, 
        player.y - cameraY - player.height / 2, 
        player.width, 
        player.height, 
        selectedGender, 
        player.direction, 
        activeWalkTimer, 
        playerCustomName, 
        playerRole,
        equippedCostume
    );
    ctx.restore();

    if (typeof trees !== 'undefined' && typeof drawTree === 'function') {
        trees.forEach(tree => { if (tree.y > player.y) drawTree(tree, cameraX, cameraY, currentZoomScale); });
    }

    drawActiveChatBubblesOnCanvas(ctx, cameraX, cameraY, currentZoomScale);

    if (typeof drawAllPlayerAccessoriesOverlay === 'function') {
        drawAllPlayerAccessoriesOverlay(ctx, cameraX, cameraY, currentZoomScale);
    }

    if (isMiniMapOpen) renderMiniMap();
    requestAnimationFrame(gameLoop);
}

function setupTouchAnalogStick() {
    const stick = document.getElementById('psAnalogStick'), knob = document.getElementById('analogKnob');
    if (!stick || !knob) return;
    let isDragging = false, centerPos = { x: 0, y: 0 }, maxRadius = 35;

    const handleStart = (e) => { 
        e.preventDefault(); isDragging = true; 
        const rect = stick.getBoundingClientRect(); 
        centerPos = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }; 
        maxRadius = rect.width * 0.36;
        handleMove(e); 
    };
    const handleMove = (e) => {
        if (!isDragging) return;
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        let deltaX = clientX - centerPos.x, deltaY = clientY - centerPos.y, dist = Math.hypot(deltaX, deltaY);
        if (dist > maxRadius) { deltaX = (deltaX / dist) * maxRadius; deltaY = (deltaY / dist) * maxRadius; }
        knob.style.transform = `translate(${deltaX}px, ${deltaY}px)`;
        keys.ArrowLeft = deltaX < -6; keys.ArrowRight = deltaX > 6; 
        keys.ArrowUp = deltaY < -6; keys.ArrowDown = deltaY > 6;
        player.isMovingToTarget = false;
        resetUIAutoCloseTimer();
    };
    const handleEnd = () => { 
        if (!isDragging) return; isDragging = false; 
        knob.style.transform = `translate(0px, 0px)`; 
        keys.ArrowLeft = false; keys.ArrowRight = false; keys.ArrowUp = false; keys.ArrowDown = false; 
    };

    stick.addEventListener('touchstart', handleStart, { passive: false }); 
    stick.addEventListener('mousedown', handleStart); 
    window.addEventListener('touchmove', handleMove, { passive: false }); 
    window.addEventListener('mousemove', handleMove); 
    window.addEventListener('touchend', handleEnd); 
    window.addEventListener('mouseup', handleEnd);
}

// ==========================================
// INTERAKSI NPC & BANGUNAN (AUTO-CLOSE 30 DETIK)
// ==========================================
window.triggerInteraction = async function() {
    // Prioritaskan interaksi NPC jika berada di dekat NPC
    if (typeof getNearbyNpc === 'function') {
        const nearNpc = getNearbyNpc(player.x, player.y);
        if (nearNpc && typeof triggerNpcInteraction === 'function') {
            triggerNpcInteraction(nearNpc);
            return;
        }
    }

    if (!nearbyBuilding && currentWorldLocation === 1 && typeof getNearbySekolahBuilding === 'function') {
        nearbyBuilding = getNearbySekolahBuilding(player.x, player.y);
    }
    if (!nearbyBuilding) return;

    if (typeof setKelasModalFullscreen === 'function') setKelasModalFullscreen(false);
    if (nearbyBuilding.customBusMenu && typeof openBusDestinationModal === 'function') { openBusDestinationModal(); return; }
    if (nearbyBuilding.customTamanAction && typeof openTamanModal === 'function') { openTamanModal(); return; }
    if (currentWorldLocation === 3 && typeof handleKelasInteraction === 'function' && handleKelasInteraction(nearbyBuilding)) return;
    if (currentWorldLocation === 2 && typeof handlePantaiInteraction === 'function' && handlePantaiInteraction(nearbyBuilding)) return;
    if (currentWorldLocation === 4 && typeof handleGunungInteraction === 'function' && handleGunungInteraction(nearbyBuilding)) return;
    if (currentWorldLocation === 5 && typeof handleSawahInteraction === 'function' && handleSawahInteraction(nearbyBuilding)) return;
    if (nearbyBuilding.targetUrl) { navigateToLocalHtml(nearbyBuilding.targetUrl); return; }
    if (nearbyBuilding.isPortal) { switchWorldLocation(nearbyBuilding.targetLocation); return; }

    const modalTitle = document.getElementById('modalTitle');
    const modalContent = document.getElementById('modalContent');
    const modalActions = document.getElementById('modalActions');

    modalTitle.innerHTML = `${nearbyBuilding.icon || '📍'} ${nearbyBuilding.dialogTitle || nearbyBuilding.label || nearbyBuilding.name}`;
    modalContent.innerHTML = `<div class="flex flex-col items-center justify-center p-4"><img src="assets/loading.gif" alt="Loading..." class="w-8 h-8 mb-2" /><span class="text-xs text-slate-300">Memuat data ${nearbyBuilding.name || nearbyBuilding.label}...</span></div>`;
    modalActions.innerHTML = `<button type="button" onclick="closeModal()" class="px-5 py-2 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl text-xs transition">Tutup</button>`;
    document.getElementById('dialogModal').classList.remove('hidden');
    resetDialogAutoCloseTimer();

    if (!nearbyBuilding.sheetName) {
        modalContent.innerText = nearbyBuilding.dialogText || nearbyBuilding.description || "Tidak ada informasi.";
        resetDialogAutoCloseTimer();
        return;
    }

    try {
        if (nearbyBuilding.sheetName === 'Toko') {
            if (typeof ensureShopCatalogLoaded === 'function') {
                await ensureShopCatalogLoaded(true);
            }
            if (typeof renderShopItemsList === 'function') {
                renderShopItemsList();
            }
            resetDialogAutoCloseTimer();
            return;
        }

        const response = await fetch(getSheetCsvUrl(nearbyBuilding.sheetName));
        if (!response.ok) throw new Error("Gagal mengambil sheet");
        const csvText = await response.text();
        const lines = csvText.split('\n').map(l => l.trim()).filter(l => l.length > 0);

        if (nearbyBuilding.sheetName === 'PJOK') {
            let htmlList = `<div class="flex flex-col gap-2 w-full text-left">`;
            let hasItems = false;
            for (let i = 1; i < lines.length; i++) {
                const cols = lines[i].split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(c => c.replace(/^"|"$/g, '').trim());
                if (cols[0] && cols[1]) {
                    hasItems = true;
                    let targetLink = cols[1].trim();
                    const isExternalUrl = /^https?:\/\//i.test(targetLink);

                    if (isExternalUrl) {
                        htmlList += `
                            <a href="${targetLink}" target="_blank" rel="noopener noreferrer" class="flex items-center justify-between p-3 bg-slate-800 hover:bg-slate-700 border border-sky-500/40 hover:border-sky-400 rounded-xl text-sky-300 font-bold text-xs transition cursor-pointer w-full text-left active:scale-95">
                                <span>🌐 ${cols[0]}</span>
                                <span class="px-2.5 py-1 bg-sky-500/20 text-sky-300 rounded-lg text-[10px] flex items-center gap-1 shrink-0">Buka Link <i class="fas fa-external-link-alt text-[9px]"></i></span>
                            </a>
                        `;
                    } else {
                        if (!targetLink.toLowerCase().endsWith('.html')) targetLink += '.html';
                        htmlList += `
                            <button type="button" onclick="navigateToLocalHtml('${targetLink.replace(/'/g, "\\'")}')" class="flex items-center justify-between p-3 bg-slate-800 hover:bg-slate-700 border border-orange-500/40 hover:border-yellow-400 rounded-xl text-yellow-400 font-bold text-xs transition cursor-pointer w-full text-left active:scale-95">
                                <span>🏀 ${cols[0]}</span>
                                <span class="px-2.5 py-1 bg-orange-500/20 text-orange-300 rounded-lg text-[10px] flex items-center gap-1 shrink-0">Mainkan <i class="fas fa-play text-[9px]"></i></span>
                            </button>
                        `;
                    }
                }
            }
            htmlList += `</div>`;
            modalContent.innerHTML = hasItems ? htmlList : `<div class="text-center text-xs text-slate-400 p-3">Belum ada kegiatan / permainan PJOK tersedia saat ini.</div>`;
        } else if (nearbyBuilding.sheetName === 'Perpus') {
            let htmlHTML = `<div class="flex flex-col gap-2 w-full text-left">`;
            let hasItems = false;
            for (let i = 1; i < lines.length; i++) {
                const cols = lines[i].split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(c => c.replace(/^"|"$/g, '').trim());
                if (cols[0]) {
                    hasItems = true;
                    htmlHTML += `<a href="${cols[1] || "#"}" target="_blank" class="flex items-center justify-between p-3 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-yellow-400 font-semibold text-xs transition"><span>📖 ${cols[0]}</span><i class="fas fa-external-link-alt text-[10px] text-slate-400"></i></a>`;
                }
            }
            htmlHTML += `</div>`;
            modalContent.innerHTML = hasItems ? htmlHTML : `<div class="text-center text-xs text-slate-400 p-2">Belum ada koleksi buku / link kelas di Perpustakaan.</div>`;
        } else {
            let hasItems = false;
            let htmlHTML = `<div class="flex flex-col gap-2 w-full text-left">`;
            for (let i = 1; i < lines.length; i++) {
                const cols = lines[i].split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(c => c.replace(/^"|"$/g, '').trim());
                if (cols[0]) {
                    hasItems = true;
                    htmlHTML += `<div class="p-3 bg-slate-800 border border-slate-700 rounded-xl text-slate-200 text-xs leading-relaxed">📌 ${cols[0]}</div>`;
                }
            }
            htmlHTML += `</div>`;
            modalContent.innerHTML = hasItems ? htmlHTML : `<div class="text-center text-xs text-slate-400 p-2">Belum ada informasi baru.</div>`;
        }
        resetDialogAutoCloseTimer();
    } catch (err) {
        modalContent.innerHTML = `<div class="text-center text-xs text-slate-400 p-3">Belum ada informasi / konten tersedia saat ini.</div>`;
        resetDialogAutoCloseTimer();
    }
};

window.toggleMiniMap = function() { if (isMiniMapOpen) closeMiniMap(); else openMiniMap(); };
function openMiniMap() { isMiniMapOpen = true; const p = document.getElementById('miniMapPopup'); if (p) p.classList.remove('hidden'); resetUIAutoCloseTimer(); }
window.closeMiniMap = function() { isMiniMapOpen = false; const p = document.getElementById('miniMapPopup'); if (p) p.classList.add('hidden'); };

function renderMiniMap() {
    const largeMapCanvas = document.getElementById('largeMapCanvas');
    if (!largeMapCanvas) return;
    const mCtx = largeMapCanvas.getContext('2d');
    largeMapCanvas.width = 400; 
    largeMapCanvas.height = 240;

    if (currentWorldLocation === 1 && typeof assetsLoaded !== 'undefined' && assetsLoaded.rumput_bg && ASSETS.rumput_bg) {
        mCtx.drawImage(ASSETS.rumput_bg, 0, 0, largeMapCanvas.width, largeMapCanvas.height);
    } else if (currentWorldLocation === 2 && typeof assetsLoaded !== 'undefined' && assetsLoaded.beach_bg && ASSETS.beach_bg) {
        mCtx.drawImage(ASSETS.beach_bg, 0, 0, largeMapCanvas.width, largeMapCanvas.height);
    } else if (currentWorldLocation === 3 && typeof assetsLoaded !== 'undefined' && assetsLoaded.kelas_inside && ASSETS.kelas_inside) {
        mCtx.drawImage(ASSETS.kelas_inside, 0, 0, largeMapCanvas.width, largeMapCanvas.height);
    } else if (currentWorldLocation === 4 && typeof assetsLoaded !== 'undefined' && assetsLoaded.gunung_bg && ASSETS.gunung_bg) {
        mCtx.drawImage(ASSETS.gunung_bg, 0, 0, largeMapCanvas.width, largeMapCanvas.height);
    } else if (currentWorldLocation === 4 && typeof assetsLoaded !== 'undefined' && assetsLoaded.rumput_bg && ASSETS.rumput_bg) {
        mCtx.drawImage(ASSETS.rumput_bg, 0, 0, largeMapCanvas.width, largeMapCanvas.height);
    } else {
        mCtx.fillStyle = (currentWorldLocation === 3 || currentWorldLocation === 4) ? '#166534' : ((currentWorldLocation === 2) ? '#0284c7' : '#15803d');
        mCtx.fillRect(0, 0, largeMapCanvas.width, largeMapCanvas.height);
    }

    if (currentWorldLocation === 5 && typeof assetsLoaded !== 'undefined' && assetsLoaded.sawah_bg && ASSETS.sawah_bg) {
        mCtx.drawImage(ASSETS.sawah_bg, 0, 0, largeMapCanvas.width, largeMapCanvas.height);
    }

    const scaleX = largeMapCanvas.width / MAP_WIDTH;
    const scaleY = largeMapCanvas.height / MAP_HEIGHT;

    if (typeof currentBuildings !== 'undefined') {
        currentBuildings.forEach(b => {
            if (b.isSilentZone) return;
            const bx = b.x * scaleX;
            const by = b.y * scaleY;
            const bw = Math.max(14, b.width * scaleX);
            const bh = Math.max(12, b.height * scaleY);

            mCtx.fillStyle = b.roofColor || '#fde047';
            mCtx.fillRect(bx, by, bw, bh);
            mCtx.strokeStyle = '#ffffff';
            mCtx.lineWidth = 1.2;
            mCtx.strokeRect(bx, by, bw, bh);
        });

        currentBuildings.forEach(b => {
            if (b.isSilentZone) return;
            const bx = b.x * scaleX;
            const by = b.y * scaleY;
            const bw = Math.max(14, b.width * scaleX);
            const bh = Math.max(12, b.height * scaleY);

            const shortName = (b.name || '').replace(/\s*\(.*?\)\s*/g, '').trim();
            const label = `${b.icon || '📍'} ${shortName}`;

            mCtx.font = 'bold 9px Fredoka, sans-serif';
            const textW = mCtx.measureText(label).width;
            const padX = 4;
            const boxW = textW + padX * 2;
            const boxH = 13;

            let centerX = bx + bw / 2;
            centerX = Math.max(boxW / 2 + 2, Math.min(largeMapCanvas.width - boxW / 2 - 2, centerX));
            let labelY = by - 8;
            if (labelY - boxH / 2 < 2) {
                labelY = by + bh + 8;
            }

            mCtx.fillStyle = 'rgba(15, 23, 42, 0.88)';
            mCtx.fillRect(centerX - boxW / 2, labelY - boxH / 2, boxW, boxH);
            mCtx.strokeStyle = '#facc15';
            mCtx.lineWidth = 0.8;
            mCtx.strokeRect(centerX - boxW / 2, labelY - boxH / 2, boxW, boxH);

            mCtx.fillStyle = '#ffffff';
            mCtx.textAlign = 'center';
            mCtx.textBaseline = 'middle';
            mCtx.fillText(label, centerX, labelY);
        });
    }

    const px = player.x * scaleX;
    const py = player.y * scaleY;
    mCtx.fillStyle = '#ef4444';
    mCtx.beginPath();
    mCtx.arc(px, py, 5.5, 0, Math.PI * 2);
    mCtx.fill();
    mCtx.strokeStyle = '#ffffff';
    mCtx.lineWidth = 1.8;
    mCtx.stroke();

    mCtx.font = 'bold 9px Fredoka, sans-serif';
    mCtx.fillStyle = '#fde047';
    mCtx.textAlign = 'center';
    mCtx.fillText('Anda', px, py + 12);
}

// ==========================================
// PERPINDAHAN 4 TAB MENU DI PROFIL (AKUN, KOSTUM, AKSESORIS, PET)
// ==========================================
window.switchProfileTab = function(tabName) {
    const menuPoin = document.getElementById('profileMenuPoin');
    const menuKostum = document.getElementById('profileMenuKostum');
    const menuAksesoris = document.getElementById('profileMenuAksesoris');
    const menuPet = document.getElementById('profileMenuPet');
    const btnPoin = document.getElementById('profileTabBtnPoin');
    const btnKostum = document.getElementById('profileTabBtnKostum');
    const btnAksesoris = document.getElementById('profileTabBtnAksesoris');
    const btnPet = document.getElementById('profileTabBtnPet');

    if (!menuPoin || !menuKostum || !btnPoin || !btnKostum) return;

    const activeCls = ['bg-yellow-400', 'text-slate-950', 'font-extrabold', 'shadow'];
    const inactiveCls = ['text-slate-300', 'hover:text-white', 'hover:bg-slate-800', 'font-bold'];

    [menuPoin, menuKostum, menuAksesoris, menuPet].forEach(m => { if (m) m.classList.add('hidden'); });
    [btnPoin, btnKostum, btnAksesoris, btnPet].forEach(b => {
        if (!b) return;
        b.classList.remove(...activeCls);
        b.classList.add(...inactiveCls);
    });

    if (tabName === 'kostum') {
        menuKostum.classList.remove('hidden');
        btnKostum.classList.remove(...inactiveCls);
        btnKostum.classList.add(...activeCls);
        if (typeof renderProfileCostumeWardrobe === 'function') {
            renderProfileCostumeWardrobe();
        }
    } else if (tabName === 'aksesoris' && menuAksesoris && btnAksesoris) {
        menuAksesoris.classList.remove('hidden');
        btnAksesoris.classList.remove(...inactiveCls);
        btnAksesoris.classList.add(...activeCls);
        fetchPlayerAccessories(false);
    } else if (tabName === 'pet' && menuPet && btnPet) {
        menuPet.classList.remove('hidden');
        btnPet.classList.remove(...inactiveCls);
        btnPet.classList.add(...activeCls);
        if (typeof renderProfilePetWardrobe === 'function') {
            renderProfilePetWardrobe();
        }
    } else {
        menuPoin.classList.remove('hidden');
        btnPoin.classList.remove(...inactiveCls);
        btnPoin.classList.add(...activeCls);
    }
};

window.openEditCharacterModal = function() {
    tempModalGender = selectedGender;
    const nameInput = document.getElementById('editNameInput');
    if (nameInput) nameInput.value = playerCustomName;

    const adminContainer = document.getElementById('adminSettingsContainer');
    const colDStatus = (currentUserAccount && currentUserAccount.status) ? currentUserAccount.status.trim().toLowerCase() : '';
    const isAccountTypeA = (currentUserAccount && (currentUserAccount.gender || '').toUpperCase().trim() === 'A');

    const canEditFullProfile = isAccountTypeA || (colDStatus === 'full');

    if (adminContainer) {
        if (canEditFullProfile) {
            adminContainer.classList.remove('hidden');
        } else {
            adminContainer.classList.add('hidden');
        }
    }

    const giftSection = document.getElementById('giftTicketSection');
    const giftSelect = document.getElementById('giftTargetPlayerSelect');
    const giftFeedback = document.getElementById('giftTicketFeedback');
    if (giftFeedback) giftFeedback.classList.add('hidden');

    if (giftSection && giftSelect) {
        if (colDStatus === 'full') {
            giftSection.classList.remove('hidden');
            const otherUsers = (USER_DATABASE || []).filter(u => u.name && u.name.trim().toLowerCase() !== playerCustomName.trim().toLowerCase());
            giftSelect.innerHTML = `<option value="">-- Pilih Pemain --</option>` +
                otherUsers.map(u => `<option value="${u.name}">${u.name} (${u.role})</option>`).join('');
        } else {
            giftSection.classList.add('hidden');
        }
    }

    updatePointsDisplay();
    selectModalGender(selectedGender);
    switchProfileTab('poin');
    document.getElementById('editCharModal').classList.remove('hidden');
};

window.handleGiftTickets = function() {
    const colDStatus = (currentUserAccount && currentUserAccount.status) ? currentUserAccount.status.trim().toLowerCase() : '';
    if (colDStatus !== 'full') return;

    const selectEl = document.getElementById('giftTargetPlayerSelect');
    const amountEl = document.getElementById('giftTicketAmountInput');
    const feedbackEl = document.getElementById('giftTicketFeedback');
    if (!selectEl || !amountEl || !feedbackEl) return;

    const targetName = selectEl.value.trim();
    const amount = parseInt(amountEl.value, 10) || 0;

    const showFeedback = (msg, isOk) => {
        feedbackEl.className = `mt-1.5 text-[10px] font-bold text-center px-2 py-1 rounded-lg ${isOk ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40' : 'bg-red-950 text-red-300 border border-red-500/40'}`;
        feedbackEl.innerText = msg;
        feedbackEl.classList.remove('hidden');
    };

    if (!targetName) {
        showFeedback("Pilih pemain penerima terlebih dahulu!", false);
        return;
    }
    if (amount < 1 || amount > 5) {
        showFeedback("Jumlah gift minimal 1 dan maksimal 5 tiket!", false);
        return;
    }
    if (playerTickets < amount) {
        showFeedback(`Tiket Anda tidak cukup (sisa ${playerTickets} tiket).`, false);
        return;
    }

    playerTickets -= amount;
    const targetUserObj = USER_DATABASE.find(u => u.name.trim().toLowerCase() === targetName.toLowerCase());
    if (targetUserObj) {
        targetUserObj.tickets = (targetUserObj.tickets || 0) + amount;
    }

    if (currentUserAccount) {
        currentUserAccount.tickets = playerTickets;
        sessionStorage.setItem('activeUserSession', JSON.stringify(currentUserAccount));
    }

    updatePointsDisplay();
    showFeedback(`✅ Berhasil mengirim ${amount} Tiket ke ${targetName}!`, true);

    if (typeof APPS_SCRIPT_URL !== 'undefined' && APPS_SCRIPT_URL && APPS_SCRIPT_URL.startsWith('http')) {
        fetch(APPS_SCRIPT_URL, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({
                action: 'giftTickets',
                sender: playerCustomName,
                receiver: targetName,
                amount: amount,
                timestamp: Date.now()
            })
        }).catch(() => {});
    }

    if (typeof window.sendFirebaseChat === 'function') {
        window.sendFirebaseChat(
            "Sistem",
            `🎁 ${playerCustomName} baru saja menghadiahkan ${amount} Tiket kepada ${targetName}!`,
            { giftReceiver: targetName, giftAmount: amount }
        );
    }
};

window.closeEditCharacterModal = function() { document.getElementById('editCharModal').classList.add('hidden'); };

window.selectModalGender = function(g) {
    tempModalGender = g;
    const optF = document.getElementById('selectOptionFemale');
    const optM = document.getElementById('selectOptionMale');
    const optA = document.getElementById('selectOptionAdmin');
    const optPaman = document.getElementById('selectOptionPaman');
    const optWarung = document.getElementById('selectOptionWarung');
    const optPentol = document.getElementById('selectOptionPentol');
    const optUstad = document.getElementById('selectOptionUstad');
    const grid = document.getElementById('genderChoiceGrid');

    const isAccountTypeA = (currentUserAccount && (currentUserAccount.gender || '').toUpperCase().trim() === 'A');
    const adminOnlyOpts = [optA, optPaman, optWarung, optPentol, optUstad];

    if (grid) {
        if (isAccountTypeA) {
            adminOnlyOpts.forEach(el => { if (el) el.classList.remove('hidden'); });
            grid.classList.remove('grid-cols-2');
            grid.classList.add('grid-cols-3');
        } else {
            adminOnlyOpts.forEach(el => { if (el) el.classList.add('hidden'); });
            grid.classList.remove('grid-cols-3');
            grid.classList.add('grid-cols-2');
        }
    }

    const allOpts = [optF, optM, ...adminOnlyOpts];
    allOpts.forEach(el => {
        if (!el) return;
        el.classList.remove('border-yellow-400', 'bg-slate-700');
        el.classList.add('border-transparent');
    });

    const mapOpt = {
        female: optF,
        male: optM,
        admin: optA,
        npc_paman: optPaman,
        npc_warung: optWarung,
        npc_pentol: optPentol,
        npc_ustad: optUstad
    };

    const activeEl = mapOpt[g] || optM;
    if (activeEl) {
        activeEl.classList.add('border-yellow-400', 'bg-slate-700');
        activeEl.classList.remove('border-transparent');
    }
};

window.saveCharacterEdits = function() {
    const colDStatus = (currentUserAccount && currentUserAccount.status) ? currentUserAccount.status.trim().toLowerCase() : '';
    const isAccountTypeA = (currentUserAccount && (currentUserAccount.gender || '').toUpperCase().trim() === 'A');

    if (!isAccountTypeA && colDStatus !== 'full') {
        closeEditCharacterModal();
        return;
    }

    const newName = document.getElementById('editNameInput').value.trim();
    if (newName) playerCustomName = newName;
    if (tempModalGender) selectedGender = tempModalGender;

    if (currentUserAccount) {
        currentUserAccount.name = playerCustomName;
        if (!isAccountTypeA) {
            currentUserAccount.gender = (selectedGender === 'female') ? 'P' : 'L';
        }
        sessionStorage.setItem('activeUserSession', JSON.stringify(currentUserAccount));
    }

    document.getElementById('charNameDisplay').innerText = playerCustomName;
    const avatarEmojiMap = {
        admin: '👑', female: '🧕', male: '👦',
        npc_paman: '🧹', npc_warung: '🧕', npc_pentol: '🍢', npc_ustad: '🕌'
    };
    document.getElementById('avatarBadge').innerText = avatarEmojiMap[selectedGender] || '👦';
    closeEditCharacterModal();
    updateMyPositionToFirebase(true);
};

window.openOnlinePlayersModal = function() { document.getElementById('onlinePlayersModal').classList.remove('hidden'); };
window.closeOnlinePlayersModal = function() { document.getElementById('onlinePlayersModal').classList.add('hidden'); };

window.closeModal = function() {
    window.myActiveNpc = "";
    if (dialogAutoCloseTimer) clearTimeout(dialogAutoCloseTimer);
    if (typeof setKelasModalFullscreen === 'function') setKelasModalFullscreen(false);
    const modal = document.getElementById('dialogModal');
    if (modal) modal.classList.add('hidden');
};

window.addEventListener('DOMContentLoaded', async function() { 
    const savedSessionRaw = sessionStorage.getItem('activeUserSession');
    if (savedSessionRaw) {
        try {
            const savedUser = JSON.parse(savedSessionRaw);
            const savedPosRaw = sessionStorage.getItem('savedPlayerPosition');
            const savedPos = savedPosRaw ? JSON.parse(savedPosRaw) : null;
            sessionStorage.removeItem('savedPlayerPosition');
            if (savedUser && savedUser.name) {
                const targetLoc = (savedPos && savedPos.location) ? savedPos.location : 1;
                await preloadLocationAssets(targetLoc, 30000);
                startGameSession(savedUser, savedPos, true);
            }
        } catch (err) {}
    }
});
