// ==========================================
// KONFIGURASI, VISUAL & INTERAKSI KHUSUS LOKASI 2 (PANTAI)
// Satu Sheet "pantai": Kolom A-D = Toko | Kolom E-J = Data Pemain
// ==========================================

const PANTAI_APPS_SCRIPT_URL = (typeof APPS_SCRIPT_URL !== 'undefined' && APPS_SCRIPT_URL && APPS_SCRIPT_URL.startsWith('http'))
    ? APPS_SCRIPT_URL
    : "https://script.google.com/macros/s/AKfycbztvCaoz9VoBwjNPUjzf_k_CMbqy9ICOhjT45WLKzmmUIw4aTIEiOaIm00mT-ylgn9o/exec";

const PANTAI_CONFIG = {
    id: 2,
    name: "Lokasi : Pantai",
    themeColor: "#38bdf8",
    spawnPoint: { x: 240, y: 240 },
    buildings: [
        { 
            id: 'bis_kembali', 
            name: 'Bis Sekolah (Ke Sekolah)', 
            icon: '🚌', 
            x: 80, 
            y: 160, 
            width: 140, 
            height: 90, 
            isPortal: true, 
            targetLocation: 1, 
            dialogTitle: 'Bis Sekolah di Parkiran', 
            dialogText: 'Terparkir rapi di parkiran. Siap kembali ke Sekolah.', 
            actionLabel: 'Naik Bis ke Sekolah' 
        },
        { 
            id: 'toko_ikan', 
            name: 'Pasar Ikan Pantai', 
            icon: '🏪', 
            x: 560, 
            y: 220, 
            width: 220, 
            height: 140, 
            roofColor: '#0284c7',
            customPantaiAction: 'toko_ikan', 
            dialogTitle: 'Pasar Ikan & Perlengkapan', 
            actionLabel: 'Buka Pasar Ikan' 
        },
        { 
            id: 'dermaga_pancing', 
            name: 'Spot Memancing', 
            icon: '🎣', 
            x: 1120, 
            y: 720, 
            width: 240, 
            height: 150, 
            roofColor: '#0369a1',
            customPantaiAction: 'memancing', 
            dialogTitle: 'Dermaga Memancing Pantai', 
            actionLabel: 'Mulai Memancing' 
        }
    ]
};

if (typeof MAP_CONFIGS !== 'undefined') {
    MAP_CONFIGS[2] = PANTAI_CONFIG;
}

// ==========================================
// KATALOG TANGKAPAN & HARGA DINAMIS DARI SHEET "pantai" (KOLOM A - D)
// ==========================================
const PANTAI_FISH_CATALOG = [
    { id: 'botol_bekas', name: 'Botol Plastik Bekas', icon: '🧴', price: 1, rarity: 'Sampah', minRodLv: 0, maxRodLv: 6, baseWeight: 38 },
    { id: 'sandal_hanyut', name: 'Sandal Jepit Hanyut', icon: '🩴', price: 1, rarity: 'Sampah', minRodLv: 0, maxRodLv: 5, baseWeight: 32 },
    { id: 'kaleng_karat', name: 'Kaleng Karat', icon: '🥫', price: 2, rarity: 'Sampah', minRodLv: 0, maxRodLv: 7, baseWeight: 26 },
    { id: 'ikan_teri', name: 'Ikan Teri Kecil', icon: '🐟', price: 4, rarity: 'Ikan Kecil', minRodLv: 0, maxRodLv: 10, baseWeight: 35 },
    { id: 'udang_kecil', name: 'Udang Pasir Kecil', icon: '🦐', price: 5, rarity: 'Ikan Kecil', minRodLv: 0, maxRodLv: 10, baseWeight: 30 },

    { id: 'kepiting', name: 'Kepiting Pasir', icon: '🦀', price: 9, rarity: 'Sedang', minRodLv: 1, maxRodLv: 10, baseWeight: 28 },
    { id: 'ikan_badut', name: 'Ikan Badut Karang', icon: '🐠', price: 13, rarity: 'Sedang', minRodLv: 2, maxRodLv: 10, baseWeight: 25 },
    { id: 'cumi', name: 'Cumi-Cumi Segar', icon: '🦑', price: 18, rarity: 'Sedang', minRodLv: 3, maxRodLv: 10, baseWeight: 22 },

    { id: 'ikan_buntal', name: 'Ikan Buntal', icon: '🐡', price: 26, rarity: 'Besar', minRodLv: 4, maxRodLv: 10, baseWeight: 20 },
    { id: 'gurita', name: 'Gurita Merah', icon: '🐙', price: 35, rarity: 'Besar', minRodLv: 5, maxRodLv: 10, baseWeight: 18 },
    { id: 'lobster', name: 'Lobster Raja', icon: '🦞', price: 48, rarity: 'Langka', minRodLv: 6, maxRodLv: 10, baseWeight: 16 },

    { id: 'mutiara', name: 'Kerang Mutiara', icon: '🦪', price: 65, rarity: 'Langka', minRodLv: 7, maxRodLv: 10, baseWeight: 15 },
    { id: 'lumba_mini', name: 'Ikan Tuna Sirip Biru', icon: '🐬', price: 85, rarity: 'Raksasa', minRodLv: 8, maxRodLv: 10, baseWeight: 14 },
    { id: 'hiu_karang', name: 'Hiu Karang Besar', icon: '🦈', price: 120, rarity: 'Legendaris', minRodLv: 9, maxRodLv: 10, baseWeight: 12 },
    { id: 'paus_biru', name: 'Paus Biru Legendaris', icon: '🐋', price: 180, rarity: 'Mitos', minRodLv: 10, maxRodLv: 10, baseWeight: 10 }
];

const PANTAI_SHOP_PRICES = {
    refillLifeTicketCost: 10, // ID Kolom A: beli_nyawa
    rodBaseUpgradeCost: 20,   // ID Kolom A: up_pancing (dikalikan level berikutnya)
    basketBaseUpgradeCost: 15 // ID Kolom A: up_keranjang (dikalikan level berikutnya)
};

let isTokoPantaiPricesLoaded = false;

async function loadTokoPantaiPricesFromSheet(forceReload = false) {
    if (isTokoPantaiPricesLoaded && !forceReload) return;
    if (typeof getSheetCsvUrl !== 'function') return;

    try {
        // Membaca Kolom A - D langsung dari sheet "pantai"
        const res = await fetch(`${getSheetCsvUrl('pantai')}&_t=${Date.now()}`);
        if (!res.ok) return;
        const csvText = await res.text();
        const lines = csvText.split('\n').map(l => l.trim()).filter(Boolean);

        for (let i = 1; i < lines.length; i++) {
            const cols = lines[i].split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map(c => c.replace(/^"|"$/g, '').trim());
            const itemId = (cols[0] || '').toLowerCase(); // Kolom A
            const itemName = (cols[1] || '').trim();      // Kolom B
            const itemRarity = (cols[2] || '').trim();    // Kolom C
            const parsedPrice = parseInt((cols[3] || '').replace(/[^0-9]/g, ''), 10); // Kolom D

            if (!itemId || isNaN(parsedPrice)) continue;

            if (itemId === 'beli_nyawa') {
                PANTAI_SHOP_PRICES.refillLifeTicketCost = parsedPrice;
            } else if (itemId === 'up_pancing') {
                PANTAI_SHOP_PRICES.rodBaseUpgradeCost = parsedPrice;
            } else if (itemId === 'up_keranjang') {
                PANTAI_SHOP_PRICES.basketBaseUpgradeCost = parsedPrice;
            } else {
                const fishObj = PANTAI_FISH_CATALOG.find(f => f.id.toLowerCase() === itemId);
                if (fishObj) {
                    fishObj.price = parsedPrice;
                    if (itemName) fishObj.name = itemName;
                    if (itemRarity) fishObj.rarity = itemRarity;
                }
            }
        }
        isTokoPantaiPricesLoaded = true;
    } catch (err) {
        console.warn("Memakai harga bawaan sheet pantai:", err);
    }
}

const MAX_FISHING_LIVES = 2;
const MAX_GEAR_LEVEL = 10;

let fishingTimer = null;
let fishingPhase = 'idle'; // 'idle' | 'waiting' | 'biting'
let isPantaiCloudSynced = false;
let pantaiSyncDebounceTimer = null;

// ==========================================
// LAYAR PENUH KHUSUS MEMANCING
// ==========================================
function setPantaiModalFullscreen(isFull) {
    const dialogModal = document.getElementById('dialogModal');
    const dialogBox = document.getElementById('dialogModalBox');
    if (!dialogModal || !dialogBox) return;

    if (isFull) {
        if (typeof dialogAutoCloseTimer !== 'undefined' && dialogAutoCloseTimer) {
            clearTimeout(dialogAutoCloseTimer);
        }
        dialogModal.classList.remove('p-2', 'md:p-4');
        dialogModal.classList.add('p-0');

        dialogBox.classList.remove('max-w-md', 'max-h-[90dvh]', 'rounded-3xl', 'border-2');
        dialogBox.classList.add('max-w-none', 'w-screen', 'h-[100dvh]', 'max-h-[100dvh]', 'rounded-none', 'border-0');
    } else {
        dialogModal.classList.remove('p-0');
        dialogModal.classList.add('p-2', 'md:p-4');

        dialogBox.classList.remove('max-w-none', 'w-screen', 'h-[100dvh]', 'max-h-[100dvh]', 'rounded-none', 'border-0');
        dialogBox.classList.add('max-w-md', 'max-h-[90dvh]', 'rounded-3xl', 'border-2');
    }
}

// ==========================================
// SINKRONISASI DATA PEMAIN DENGAN SHEET "pantai" (KOLOM E - J)
// ==========================================
function getFishingProfileKey() {
    const pName = (typeof playerCustomName !== 'undefined' && playerCustomName) ? playerCustomName : 'Tamu';
    return `pantaiFisherData_${pName}`;
}

function getFishingProfile() {
    const defaultData = {
        lives: MAX_FISHING_LIVES,
        rodLevel: 0,
        basketLevel: 0,
        fishCoins: 0,
        bag: {}
    };
    try {
        const raw = localStorage.getItem(getFishingProfileKey());
        if (!raw) return defaultData;
        const parsed = JSON.parse(raw);
        return {
            lives: typeof parsed.lives === 'number' ? Math.max(0, Math.min(MAX_FISHING_LIVES, parsed.lives)) : MAX_FISHING_LIVES,
            rodLevel: typeof parsed.rodLevel === 'number' ? Math.max(0, Math.min(MAX_GEAR_LEVEL, parsed.rodLevel)) : 0,
            basketLevel: typeof parsed.basketLevel === 'number' ? Math.max(0, Math.min(MAX_GEAR_LEVEL, parsed.basketLevel)) : 0,
            fishCoins: typeof parsed.fishCoins === 'number' ? Math.max(0, parsed.fishCoins) : 0,
            bag: (parsed.bag && typeof parsed.bag === 'object') ? parsed.bag : {}
        };
    } catch (e) {
        return defaultData;
    }
}

function saveFishingProfile(data, pushToCloud = true) {
    try {
        localStorage.setItem(getFishingProfileKey(), JSON.stringify(data));
    } catch (e) {}

    if (!pushToCloud) return;
    const pName = (typeof playerCustomName !== 'undefined' && playerCustomName) ? playerCustomName.trim() : '';
    if (!pName || !PANTAI_APPS_SCRIPT_URL || !PANTAI_APPS_SCRIPT_URL.startsWith('http')) return;

    clearTimeout(pantaiSyncDebounceTimer);
    pantaiSyncDebounceTimer = setTimeout(() => {
        fetch(PANTAI_APPS_SCRIPT_URL, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({
                action: 'savePantaiData',
                player: pName,
                lives: data.lives,
                rodLevel: data.rodLevel,
                basketLevel: data.basketLevel,
                fishCoins: data.fishCoins,
                bag: data.bag || {}
            })
        }).catch(() => {});
    }, 400);
}

async function syncFishingProfileFromSheet(forceReload = false) {
    const pName = (typeof playerCustomName !== 'undefined' && playerCustomName) ? playerCustomName.trim() : '';
    if (!pName || !PANTAI_APPS_SCRIPT_URL || !PANTAI_APPS_SCRIPT_URL.startsWith('http')) return getFishingProfile();
    if (isPantaiCloudSynced && !forceReload) return getFishingProfile();

    try {
        const res = await fetch(`${PANTAI_APPS_SCRIPT_URL}?action=getPantaiData&player=${encodeURIComponent(pName)}&_t=${Date.now()}`);
        const json = await res.json();
        if (json && json.status === 'success' && json.data) {
            const normalized = {
                lives: typeof json.data.lives === 'number' ? Math.max(0, Math.min(MAX_FISHING_LIVES, json.data.lives)) : MAX_FISHING_LIVES,
                rodLevel: typeof json.data.rodLevel === 'number' ? Math.max(0, Math.min(MAX_GEAR_LEVEL, json.data.rodLevel)) : 0,
                basketLevel: typeof json.data.basketLevel === 'number' ? Math.max(0, Math.min(MAX_GEAR_LEVEL, json.data.basketLevel)) : 0,
                fishCoins: typeof json.data.fishCoins === 'number' ? Math.max(0, json.data.fishCoins) : 0,
                bag: (json.data.bag && typeof json.data.bag === 'object') ? json.data.bag : {}
            };
            saveFishingProfile(normalized, false);
            isPantaiCloudSynced = true;
            return normalized;
        } else if (json && json.status === 'not_found') {
            isPantaiCloudSynced = true;
            const localInit = getFishingProfile();
            saveFishingProfile(localInit, true);
            return localInit;
        }
    } catch (e) {}
    return getFishingProfile();
}

function getBasketCapacity(basketLevel) {
    return 5 + Math.max(0, Math.min(MAX_GEAR_LEVEL, Number(basketLevel) || 0));
}

function getTotalFishCount(bagObj) {
    return Object.values(bagObj || {}).reduce((sum, qty) => sum + (Number(qty) || 0), 0);
}

function getRodUpgradeCost(currentLv) {
    return (currentLv + 1) * PANTAI_SHOP_PRICES.rodBaseUpgradeCost;
}

function getBasketUpgradeCost(currentLv) {
    return (currentLv + 1) * PANTAI_SHOP_PRICES.basketBaseUpgradeCost;
}

function renderLivesHearts(lives) {
    let hearts = '';
    for (let i = 0; i < MAX_FISHING_LIVES; i++) {
        hearts += i < lives ? '❤️' : '🖤';
    }
    return hearts;
}

function rollRandomCatchByRodLevel(rodLevel) {
    const lv = Math.max(0, Math.min(MAX_GEAR_LEVEL, Number(rodLevel) || 0));
    const availablePool = PANTAI_FISH_CATALOG.filter(item => lv >= item.minRodLv && lv <= item.maxRodLv);

    const weightedPool = availablePool.map(item => {
        let weight = item.baseWeight;
        if (item.rarity === 'Sampah') {
            weight = Math.max(2, item.baseWeight - (lv * 5));
        } else if (item.minRodLv > 0) {
            weight = item.baseWeight + (lv - item.minRodLv) * 4;
        }
        return { item, weight };
    });

    const totalWeight = weightedPool.reduce((sum, entry) => sum + entry.weight, 0);
    let rand = Math.random() * totalWeight;
    for (const entry of weightedPool) {
        if (rand < entry.weight) return entry.item;
        rand -= entry.weight;
    }
    return weightedPool[0].item;
}

// ==========================================
// 1. SPAWN, POHON KELAPA & BACKGROUND PANTAI
// ==========================================
function initPantaiSpawn(playerObj) {
    if (!playerObj) return;
    playerObj.x = PANTAI_CONFIG.spawnPoint.x;
    playerObj.y = PANTAI_CONFIG.spawnPoint.y;
    syncFishingProfileFromSheet(true);
    loadTokoPantaiPricesFromSheet(true);
}

function generatePantaiTrees(treesArray) {
    if (!Array.isArray(treesArray)) return;
    const kelapaPositions = [
        { x: 380, y: 140, size: 45 }, 
        { x: 420, y: 380, size: 50 }, 
        { x: 680, y: 420, size: 48 }, 
        { x: 860, y: 550, size: 52 }, 
        { x: 320, y: 640, size: 46 }
    ];
    kelapaPositions.forEach(pos => { 
        treesArray.push({ x: pos.x, y: pos.y, size: pos.size, trunkHeight: 30, isKelapa: true }); 
    });
}

function drawPantaiBackground(ctx, canvas, cameraX, cameraY, zoomScale) {
    if (typeof assetsLoaded !== 'undefined' && assetsLoaded.beach_bg && ASSETS.beach_bg) {
        ctx.drawImage(ASSETS.beach_bg, -cameraX, -cameraY, MAP_WIDTH, MAP_HEIGHT);
    } else { 
        ctx.fillStyle = '#38bdf8'; 
        ctx.fillRect(0, 0, canvas.width / zoomScale, canvas.height / zoomScale); 
    }
}

// ==========================================
// 2. INTERAKSI AKSI DI PANTAI
// ==========================================
function handlePantaiInteraction(building) {
    if (!building) return false;

    if (building.sheetName || building.isPortal || building.targetUrl) {
        return false;
    }

    if (building.customPantaiAction === 'memancing') {
        openFishingModal();
        return true;
    }

    if (building.customPantaiAction === 'toko_ikan') {
        openFishShopModal();
        return true;
    }

    return false;
}

// ==========================================
// 3. MINI-GAME MEMANCING (FULLSCREEN + NYAWA + LEVEL)
// ==========================================
window.openFishingModal = async function() {
    clearTimeout(fishingTimer);
    fishingPhase = 'idle';
    setPantaiModalFullscreen(true);

    const modalTitle = document.getElementById('modalTitle');
    const modalContent = document.getElementById('modalContent');
    const modalActions = document.getElementById('modalActions');

    if (modalTitle) modalTitle.innerHTML = `🎣 Dermaga Memancing Pantai`;
    if (modalContent && (!isPantaiCloudSynced || !isTokoPantaiPricesLoaded)) {
        modalContent.innerHTML = `
            <div class="flex flex-col items-center justify-center h-full p-6">
                <img src="assets/loading.gif" alt="Loading..." class="w-8 h-8 mb-2" />
                <span class="text-xs text-slate-300">Memuat data pancingan & harga dari sheet pantai...</span>
            </div>
        `;
        document.getElementById('dialogModal').classList.remove('hidden');
        await Promise.all([
            syncFishingProfileFromSheet(true),
            loadTokoPantaiPricesFromSheet(true)
        ]);
    }

    const profile = getFishingProfile();
    const maxCap = getBasketCapacity(profile.basketLevel);
    const totalFish = getTotalFishCount(profile.bag);
    const isOutOfLives = profile.lives <= 0;
    const isBasketFull = totalFish >= maxCap;
    const refillCost = PANTAI_SHOP_PRICES.refillLifeTicketCost;

    let initialStatusMsg = 'Air laut jernih! Tekan tombol di bawah untuk melempar kail pancing.';
    let initialIcon = '🎣';
    let initialWaterClass = 'relative bg-gradient-to-b from-sky-900 via-cyan-950 to-slate-950 border-2 border-sky-500/40 rounded-3xl p-6 sm:p-10 flex flex-col items-center justify-center min-h-[240px] sm:min-h-[300px] transition-all';
    let btnLabel = '🌊 Lempar Kail Pancing';
    let btnClass = 'w-full py-4 bg-sky-500 hover:bg-sky-400 active:scale-95 text-slate-950 font-extrabold rounded-2xl text-base shadow-lg transition cursor-pointer';

    if (isOutOfLives) {
        initialIcon = '💔';
        initialWaterClass = 'relative bg-gradient-to-b from-rose-950 to-slate-950 border-2 border-rose-500/60 rounded-3xl p-6 sm:p-10 flex flex-col items-center justify-center min-h-[240px] sm:min-h-[300px] transition-all';
        initialStatusMsg = `Nyawa memancingmu sudah HABIS (0/${MAX_FISHING_LIVES})! Beli isi ulang nyawa di Pasar Ikan seharga ${refillCost} 🎟️ Tiket.`;
        btnLabel = `🏪 Beli Nyawa di Pasar Ikan (${refillCost} 🎟️)`;
        btnClass = 'w-full py-4 bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-extrabold rounded-2xl text-base shadow-lg transition cursor-pointer';
    } else if (isBasketFull) {
        initialIcon = '🧺';
        initialWaterClass = 'relative bg-gradient-to-b from-amber-950 to-slate-950 border-2 border-amber-500/60 rounded-3xl p-6 sm:p-10 flex flex-col items-center justify-center min-h-[240px] sm:min-h-[300px] transition-all';
        initialStatusMsg = `Keranjang ikanmu PENUH (${totalFish}/${maxCap} item)! Jual hasil tangkapan di Pasar Ikan dulu.`;
        btnLabel = '🏪 Jual Tangkapan di Pasar Ikan';
        btnClass = 'w-full py-4 bg-emerald-400 hover:bg-emerald-300 active:scale-95 text-slate-950 font-extrabold rounded-2xl text-base shadow-lg transition cursor-pointer';
    }

    if (modalContent) {
        modalContent.innerHTML = `
            <div class="max-w-3xl mx-auto w-full h-full flex flex-col justify-between gap-4 py-2 text-center">
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div class="bg-slate-800/95 px-3 py-2.5 rounded-2xl border border-rose-500/40 flex flex-col items-center">
                        <span class="text-[10px] text-slate-400 font-bold uppercase">Nyawa Pancing</span>
                        <span id="fishingLivesDisplay" class="text-sm sm:text-base font-extrabold text-rose-400 mt-0.5">${renderLivesHearts(profile.lives)} (${profile.lives}/${MAX_FISHING_LIVES})</span>
                    </div>
                    <div class="bg-slate-800/95 px-3 py-2.5 rounded-2xl border border-sky-500/40 flex flex-col items-center">
                        <span class="text-[10px] text-slate-400 font-bold uppercase">Alat Pancing</span>
                        <span class="text-sm sm:text-base font-extrabold text-sky-300 mt-0.5">🎣 Lv.${profile.rodLevel} / ${MAX_GEAR_LEVEL}</span>
                    </div>
                    <div class="bg-slate-800/95 px-3 py-2.5 rounded-2xl border border-amber-500/40 flex flex-col items-center">
                        <span class="text-[10px] text-slate-400 font-bold uppercase">Keranjang (Lv.${profile.basketLevel})</span>
                        <span id="fishingBagCount" class="text-sm sm:text-base font-extrabold text-yellow-400 mt-0.5">🧺 ${totalFish} / ${maxCap}</span>
                    </div>
                    <div class="bg-slate-800/95 px-3 py-2.5 rounded-2xl border border-emerald-500/40 flex flex-col items-center">
                        <span class="text-[10px] text-slate-400 font-bold uppercase">Koin Nelayan</span>
                        <span class="text-sm sm:text-base font-extrabold text-emerald-300 mt-0.5">🪙 ${profile.fishCoins}</span>
                    </div>
                </div>

                <div id="fishingWaterBox" class="${initialWaterClass} flex-1">
                    <div id="fishingAnimIcon" class="text-6xl sm:text-7xl mb-3 transition-transform">${initialIcon}</div>
                    <p id="fishingStatusText" class="text-sm sm:text-base font-bold text-sky-100 max-w-lg leading-relaxed">
                        ${initialStatusMsg}
                    </p>
                    <p class="text-[11px] text-slate-400 mt-3">
                        ⚠️ Hati-hati: Gagal menarik kail saat Strike atau menarik terlalu cepat akan mengurangi <strong>1 Nyawa</strong>!
                    </p>
                </div>

                <div class="space-y-2.5">
                    <button type="button" id="fishingMainBtn" onclick="handleFishingButtonClick()" class="${btnClass}">
                        ${btnLabel}
                    </button>
                    <button type="button" onclick="openFishShopModal()" class="w-full py-2.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-sky-300 font-bold rounded-2xl text-xs transition cursor-pointer">
                        🏪 Buka Pasar Ikan (Jual Hasil, Upgrade Pancing & Keranjang, Beli Nyawa)
                    </button>
                </div>
            </div>
        `;
    }

    if (modalActions) {
        modalActions.innerHTML = `
            <div class="max-w-3xl mx-auto w-full flex justify-end">
                <button type="button" onclick="closeFishingModal()" class="px-5 py-2 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl text-xs transition">Keluar Dermaga</button>
            </div>
        `;
    }

    document.getElementById('dialogModal').classList.remove('hidden');
};

window.closeFishingModal = function() {
    clearTimeout(fishingTimer);
    fishingPhase = 'idle';
    setPantaiModalFullscreen(false);
    if (typeof closeModal === 'function') closeModal();
};

function handleFishingFailurePenalty(reasonText) {
    const profile = getFishingProfile();
    profile.lives = Math.max(0, profile.lives - 1);
    saveFishingProfile(profile, true);
    const refillCost = PANTAI_SHOP_PRICES.refillLifeTicketCost;

    const waterBox = document.getElementById('fishingWaterBox');
    const iconEl = document.getElementById('fishingAnimIcon');
    const statusEl = document.getElementById('fishingStatusText');
    const btnEl = document.getElementById('fishingMainBtn');
    const livesEl = document.getElementById('fishingLivesDisplay');

    if (livesEl) {
        livesEl.textContent = `${renderLivesHearts(profile.lives)} (${profile.lives}/${MAX_FISHING_LIVES})`;
    }

    if (profile.lives <= 0) {
        if (waterBox) waterBox.className = 'relative bg-gradient-to-b from-rose-950 to-slate-950 border-2 border-rose-500 rounded-3xl p-6 sm:p-10 flex flex-col items-center justify-center min-h-[240px] sm:min-h-[300px] flex-1';
        if (iconEl) iconEl.textContent = '💔';
        if (statusEl) {
            statusEl.innerHTML = `<span class="text-rose-300 font-extrabold block mb-1">${reasonText} (-1 Nyawa)</span>Nyawa memancingmu sudah HABIS! Beli isi ulang nyawa di Pasar Ikan seharga <strong>${refillCost} 🎟️ Tiket</strong>.`;
        }
        if (btnEl) {
            btnEl.textContent = `🏪 Beli Nyawa di Pasar Ikan (${refillCost} 🎟️)`;
            btnEl.className = 'w-full py-4 bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-extrabold rounded-2xl text-base shadow-lg cursor-pointer';
        }
    } else {
        if (waterBox) waterBox.className = 'relative bg-gradient-to-b from-slate-800 to-slate-950 border-2 border-rose-500/60 rounded-3xl p-6 sm:p-10 flex flex-col items-center justify-center min-h-[240px] sm:min-h-[300px] flex-1';
        if (iconEl) iconEl.textContent = '💨';
        if (statusEl) {
            statusEl.innerHTML = `<span class="text-rose-300 font-extrabold block mb-1">${reasonText} (-1 Nyawa)</span>Sisa nyawa memancingmu tinggal <strong>${profile.lives}/${MAX_FISHING_LIVES} ❤️</strong>.`;
        }
        if (btnEl) {
            btnEl.textContent = '🌊 Lempar Kail Lagi';
            btnEl.className = 'w-full py-4 bg-sky-500 hover:bg-sky-400 active:scale-95 text-slate-950 font-extrabold rounded-2xl text-base shadow-lg cursor-pointer';
        }
    }
}

window.handleFishingButtonClick = function() {
    const profile = getFishingProfile();
    const maxCap = getBasketCapacity(profile.basketLevel);
    const totalFish = getTotalFishCount(profile.bag);

    if (profile.lives <= 0 || (fishingPhase === 'idle' && totalFish >= maxCap)) {
        openFishShopModal();
        return;
    }

    const waterBox = document.getElementById('fishingWaterBox');
    const iconEl = document.getElementById('fishingAnimIcon');
    const statusEl = document.getElementById('fishingStatusText');
    const btnEl = document.getElementById('fishingMainBtn');
    if (!waterBox || !iconEl || !statusEl || !btnEl) return;

    if (fishingPhase === 'idle') {
        fishingPhase = 'waiting';
        waterBox.className = 'relative bg-gradient-to-b from-sky-900 via-cyan-950 to-slate-950 border-2 border-sky-400 rounded-3xl p-6 sm:p-10 flex flex-col items-center justify-center min-h-[240px] sm:min-h-[300px] flex-1';
        iconEl.textContent = '〰️🎣〰️';
        statusEl.textContent = 'Kail sudah dilempar ke laut... Tunggu sampai ikan menyambar!';
        btnEl.textContent = '⏳ Menunggu Ikan Menyambar...';
        btnEl.className = 'w-full py-4 bg-slate-700 text-slate-300 font-bold rounded-2xl text-base cursor-wait';

        const waitMs = 1500 + Math.floor(Math.random() * 2500);
        fishingTimer = setTimeout(() => {
            if (fishingPhase !== 'waiting') return;
            fishingPhase = 'biting';
            waterBox.className = 'relative bg-gradient-to-b from-amber-900/90 to-rose-950 border-2 border-yellow-400 rounded-3xl p-6 sm:p-10 flex flex-col items-center justify-center min-h-[240px] sm:min-h-[300px] flex-1 animate-pulse';
            iconEl.textContent = '💦🐟❗';
            statusEl.innerHTML = '<span class="text-yellow-300 text-lg sm:text-xl font-extrabold">STRIKE!! Ikan menyambar kailmu! Cepat tarik sekarang!</span>';
            btnEl.textContent = '⚡ TARIK KAIL SEKARANG!';
            btnEl.className = 'w-full py-4 bg-yellow-400 hover:bg-yellow-300 active:scale-95 text-slate-950 font-extrabold rounded-2xl text-base shadow-lg cursor-pointer';

            fishingTimer = setTimeout(() => {
                if (fishingPhase === 'biting') {
                    fishingPhase = 'idle';
                    handleFishingFailurePenalty('Yah, telat menarik! Ikannya berhasil lepas');
                }
            }, 2200);
        }, waitMs);

    } else if (fishingPhase === 'waiting') {
        clearTimeout(fishingTimer);
        fishingPhase = 'idle';
        handleFishingFailurePenalty('Terlalu cepat ditarik! Umpan terlepas');

    } else if (fishingPhase === 'biting') {
        clearTimeout(fishingTimer);
        fishingPhase = 'idle';

        const caught = rollRandomCatchByRodLevel(profile.rodLevel);
        profile.bag[caught.id] = (Number(profile.bag[caught.id]) || 0) + 1;
        saveFishingProfile(profile, true);

        const newTotal = getTotalFishCount(profile.bag);
        const isNowFull = newTotal >= maxCap;

        const bagCountEl = document.getElementById('fishingBagCount');
        if (bagCountEl) bagCountEl.textContent = `🧺 ${newTotal} / ${maxCap}`;

        waterBox.className = 'relative bg-gradient-to-b from-emerald-900/90 to-teal-950 border-2 border-emerald-400 rounded-3xl p-6 sm:p-10 flex flex-col items-center justify-center min-h-[240px] sm:min-h-[300px] flex-1';
        iconEl.textContent = caught.icon;
        statusEl.innerHTML = `
            <span class="text-emerald-300 font-extrabold text-base sm:text-lg block mb-1">🎉 Berhasil Mendapat ${caught.name}!</span>
            <span class="text-xs sm:text-sm text-slate-200">Kategori: <strong>${caught.rarity}</strong> • Harga Jual: <strong class="text-yellow-300">+${caught.price} 🪙 Koin Nelayan</strong></span>
            ${isNowFull ? `<span class="block mt-2 text-amber-300 font-extrabold text-xs">⚠️ Keranjang ikan sudah PENUH (${newTotal}/${maxCap})! Segera jual ke Pasar Ikan.</span>` : ''}
        `;

        if (isNowFull) {
            btnEl.textContent = '🏪 Keranjang Penuh — Jual ke Pasar Ikan';
            btnEl.className = 'w-full py-4 bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-extrabold rounded-2xl text-base shadow-lg cursor-pointer';
        } else {
            btnEl.textContent = '🌊 Lempar Kail Lagi';
            btnEl.className = 'w-full py-4 bg-emerald-400 hover:bg-emerald-300 active:scale-95 text-slate-950 font-extrabold rounded-2xl text-base shadow-lg cursor-pointer';
        }
    }
};

// ==========================================
// 4. PASAR IKAN PANTAI (HARGA LANGSUNG DARI SHEET "pantai" KOLOM A-D)
// ==========================================
window.openFishShopModal = async function(forceRefreshPrices = false) {
    clearTimeout(fishingTimer);
    fishingPhase = 'idle';
    setPantaiModalFullscreen(false);

    const modalTitle = document.getElementById('modalTitle');
    const modalContent = document.getElementById('modalContent');
    const modalActions = document.getElementById('modalActions');

    if (modalTitle) modalTitle.innerHTML = `🏪 Pasar Ikan & Perlengkapan`;
    if (modalContent && (!isPantaiCloudSynced || !isTokoPantaiPricesLoaded || forceRefreshPrices)) {
        modalContent.innerHTML = `
            <div class="flex flex-col items-center justify-center p-4">
                <img src="assets/loading.gif" alt="Loading..." class="w-8 h-8 mb-2" />
                <span class="text-xs text-slate-300">Memuat daftar harga dari sheet pantai...</span>
            </div>
        `;
        document.getElementById('dialogModal').classList.remove('hidden');
        await Promise.all([
            syncFishingProfileFromSheet(true),
            loadTokoPantaiPricesFromSheet(true)
        ]);
    }

    const profile = getFishingProfile();
    const maxCap = getBasketCapacity(profile.basketLevel);
    const currentTickets = (typeof playerTickets !== 'undefined') ? playerTickets : 0;
    const refillCost = PANTAI_SHOP_PRICES.refillLifeTicketCost;

    let totalAllValue = 0;
    let totalAllCount = 0;

    let caughtItemsHtml = '';
    PANTAI_FISH_CATALOG.forEach(fish => {
        const qty = Number(profile.bag[fish.id]) || 0;
        if (qty <= 0) return;

        const subtotal = qty * fish.price;
        totalAllCount += qty;
        totalAllValue += subtotal;

        caughtItemsHtml += `
            <div class="flex items-center justify-between p-2 rounded-xl bg-slate-800 border border-sky-500/40">
                <div class="flex items-center gap-2 min-w-0">
                    <span class="text-xl shrink-0">${fish.icon}</span>
                    <div class="min-w-0">
                        <div class="text-xs font-extrabold text-white truncate">${fish.name} <span class="text-yellow-400">(${qty}x)</span></div>
                        <div class="text-[10px] text-slate-400">${fish.rarity} • <span class="text-emerald-300 font-bold">${fish.price} 🪙/item</span></div>
                    </div>
                </div>
                <button type="button" onclick="sellSingleFishType('${fish.id}')" class="px-2.5 py-1.5 bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-extrabold rounded-lg text-[10px] shadow shrink-0 cursor-pointer">
                    Jual (+${subtotal} 🪙)
                </button>
            </div>
        `;
    });

    if (!caughtItemsHtml) {
        caughtItemsHtml = `<div class="p-3 bg-slate-800/70 border border-slate-700 rounded-xl text-center text-[11px] text-slate-400">Keranjang tangkapanmu masih kosong (0/${maxCap} item).</div>`;
    }

    const priceListHtml = PANTAI_FISH_CATALOG.map(f => `
        <div class="flex items-center justify-between px-2 py-1 rounded-lg bg-slate-900/80 border border-slate-800 text-[10px]">
            <span class="text-slate-200 truncate">${f.icon} ${f.name} <span class="text-slate-500">(Lv.${f.minRodLv}+)</span></span>
            <span class="font-extrabold text-amber-300 shrink-0">${f.price} 🪙</span>
        </div>
    `).join('');

    const rodNextCost = getRodUpgradeCost(profile.rodLevel);
    const basketNextCost = getBasketUpgradeCost(profile.basketLevel);
    const isRodMax = profile.rodLevel >= MAX_GEAR_LEVEL;
    const isBasketMax = profile.basketLevel >= MAX_GEAR_LEVEL;
    const needLifeRefill = profile.lives < MAX_FISHING_LIVES;

    if (modalContent) {
        modalContent.innerHTML = `
            <div class="space-y-3 text-left max-h-[65dvh] overflow-y-auto pr-1">
                <div class="grid grid-cols-3 gap-1.5 bg-slate-800 p-2.5 rounded-xl border border-slate-700 text-center text-[11px]">
                    <div>
                        <span class="text-slate-400 block text-[9px]">Koin Nelayan</span>
                        <strong class="text-emerald-300 text-xs">🪙 ${profile.fishCoins}</strong>
                    </div>
                    <div>
                        <span class="text-slate-400 block text-[9px]">Tiket Kamu</span>
                        <strong class="text-rose-300 text-xs">🎟️ ${currentTickets}</strong>
                    </div>
                    <div>
                        <span class="text-slate-400 block text-[9px]">Nyawa Pancing</span>
                        <strong class="text-rose-400 text-xs">${renderLivesHearts(profile.lives)} (${profile.lives}/${MAX_FISHING_LIVES})</strong>
                    </div>
                </div>

                <div class="p-2.5 rounded-xl bg-rose-950/50 border border-rose-500/40 flex items-center justify-between gap-2">
                    <div>
                        <div class="text-xs font-extrabold text-rose-200">❤️ Isi Ulang Nyawa Penuh (${MAX_FISHING_LIVES}/${MAX_FISHING_LIVES})</div>
                        <div class="text-[10px] text-slate-300">Harga: <strong class="text-yellow-300">${refillCost} 🎟️ Tiket</strong></div>
                    </div>
                    ${needLifeRefill
                        ? `<button type="button" onclick="buyFishingLifeWithTickets()" class="px-3 py-1.5 bg-rose-500 hover:bg-rose-400 active:scale-95 text-white font-extrabold rounded-lg text-[10px] shadow shrink-0 cursor-pointer">
                               Beli (${refillCost} 🎟️)
                           </button>`
                        : `<span class="px-2.5 py-1 bg-slate-800 text-emerald-400 font-bold rounded-lg text-[10px]">Nyawa Penuh</span>`
                    }
                </div>

                <div class="space-y-2">
                    <div class="text-[10px] font-extrabold text-sky-300 uppercase tracking-wider">⬆️ Upgrade Alat (Max Lv.${MAX_GEAR_LEVEL})</div>
                    
                    <div class="p-2.5 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-between gap-2">
                        <div>
                            <div class="text-xs font-extrabold text-white">🎣 Alat Pancing <span class="text-sky-400">Lv.${profile.rodLevel}</span></div>
                            <div class="text-[10px] text-slate-400">${isRodMax ? 'Level Maksimal! Bisa menangkap semua ikan legendaris.' : 'Upgrade agar dapat ikan lebih besar & kurangi sampah.'}</div>
                        </div>
                        ${isRodMax
                            ? `<span class="px-2.5 py-1 bg-emerald-950 text-emerald-400 font-extrabold rounded-lg text-[10px]">MAX</span>`
                            : `<button type="button" onclick="upgradeFishingRod()" class="px-2.5 py-1.5 bg-sky-500 hover:bg-sky-400 active:scale-95 text-slate-950 font-extrabold rounded-lg text-[10px] shadow shrink-0 cursor-pointer">
                                   Up Lv.${profile.rodLevel + 1} (${rodNextCost} 🪙)
                               </button>`
                        }
                    </div>

                    <div class="p-2.5 rounded-xl bg-slate-800 border border-slate-700 flex items-center justify-between gap-2">
                        <div>
                            <div class="text-xs font-extrabold text-white">🧺 Keranjang Ikan <span class="text-amber-400">Lv.${profile.basketLevel}</span></div>
                            <div class="text-[10px] text-slate-400">Kapasitas saat ini: <strong>${maxCap} item</strong> ${isBasketMax ? '(Maksimal)' : `(+1 slot tiap naik level)`}</div>
                        </div>
                        ${isBasketMax
                            ? `<span class="px-2.5 py-1 bg-emerald-950 text-emerald-400 font-extrabold rounded-lg text-[10px]">MAX</span>`
                            : `<button type="button" onclick="upgradeFishBasket()" class="px-2.5 py-1.5 bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-extrabold rounded-lg text-[10px] shadow shrink-0 cursor-pointer">
                                   Up Lv.${profile.basketLevel + 1} (${basketNextCost} 🪙)
                               </button>`
                        }
                    </div>
                </div>

                <div class="space-y-2">
                    <div class="flex items-center justify-between">
                        <span class="text-[10px] font-extrabold text-emerald-300 uppercase tracking-wider">🐟 Isi Keranjang (${totalAllCount}/${maxCap})</span>
                        <span class="text-[9px] text-slate-400">Dijual menjadi 🪙 Koin Nelayan</span>
                    </div>
                    <div class="flex flex-col gap-1.5">
                        ${caughtItemsHtml}
                    </div>
                    ${totalAllCount > 0
                        ? `<button type="button" onclick="sellAllCaughtFish()" class="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-extrabold rounded-xl text-xs shadow-lg transition cursor-pointer">
                               💰 Jual Semua Tangkapan (+${totalAllValue} 🪙 Koin Nelayan)
                           </button>`
                        : ''
                    }
                </div>

                <details class="bg-slate-800/70 border border-slate-700 rounded-xl p-2.5">
                    <summary class="text-[11px] font-bold text-slate-300 cursor-pointer select-none">📋 Lihat Daftar Harga Jual Semua Ikan</summary>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-1 mt-2">
                        ${priceListHtml}
                    </div>
                </details>
            </div>
        `;
    }

    if (modalActions) {
        modalActions.innerHTML = `
            <button type="button" onclick="openFishingModal()" class="px-3.5 py-2 bg-sky-600 hover:bg-sky-500 text-white font-bold rounded-xl text-xs transition">🎣 Memancing</button>
            <button type="button" onclick="openFishShopModal(true)" class="px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-amber-300 font-bold rounded-xl text-xs transition" title="Muat Ulang Harga dari Sheet pantai">🔄 Harga</button>
            <button type="button" onclick="closeModal()" class="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl text-xs transition">Tutup</button>
        `;
    }
    document.getElementById('dialogModal').classList.remove('hidden');
    if (typeof resetDialogAutoCloseTimer === 'function') resetDialogAutoCloseTimer();
};

// ==========================================
// AKSI TRANSAKSI DI PASAR IKAN
// ==========================================
window.buyFishingLifeWithTickets = function() {
    const profile = getFishingProfile();
    if (profile.lives >= MAX_FISHING_LIVES) {
        alert("Nyawa memancingmu masih penuh!");
        return;
    }

    const refillCost = PANTAI_SHOP_PRICES.refillLifeTicketCost;
    const currentTickets = (typeof playerTickets !== 'undefined') ? playerTickets : 0;
    if (currentTickets < refillCost) {
        alert(`Tiket tidak cukup! Dibutuhkan ${refillCost} 🎟️ Tiket (Tiketmu saat ini: ${currentTickets}).`);
        return;
    }

    if (typeof playerTickets !== 'undefined') {
        playerTickets -= refillCost;
        if (typeof savePlayerPointsToFirebase === 'function') {
            savePlayerPointsToFirebase();
        } else if (typeof updatePointsDisplay === 'function') {
            updatePointsDisplay();
        }
    }

    profile.lives = MAX_FISHING_LIVES;
    saveFishingProfile(profile, true);
    openFishShopModal();
};

window.upgradeFishingRod = function() {
    const profile = getFishingProfile();
    if (profile.rodLevel >= MAX_GEAR_LEVEL) return;

    const cost = getRodUpgradeCost(profile.rodLevel);
    if (profile.fishCoins < cost) {
        alert(`Koin Nelayan tidak cukup! Butuh ${cost} 🪙 Koin Nelayan (Koinmu: ${profile.fishCoins} 🪙). Jual hasil pancingan terlebih dahulu.`);
        return;
    }

    profile.fishCoins -= cost;
    profile.rodLevel += 1;
    saveFishingProfile(profile, true);
    openFishShopModal();
};

window.upgradeFishBasket = function() {
    const profile = getFishingProfile();
    if (profile.basketLevel >= MAX_GEAR_LEVEL) return;

    const cost = getBasketUpgradeCost(profile.basketLevel);
    if (profile.fishCoins < cost) {
        alert(`Koin Nelayan tidak cukup! Butuh ${cost} 🪙 Koin Nelayan (Koinmu: ${profile.fishCoins} 🪙). Jual hasil pancingan terlebih dahulu.`);
        return;
    }

    profile.fishCoins -= cost;
    profile.basketLevel += 1;
    saveFishingProfile(profile, true);
    openFishShopModal();
};

window.sellSingleFishType = function(fishId) {
    const fish = PANTAI_FISH_CATALOG.find(f => f.id === fishId);
    if (!fish) return;

    const profile = getFishingProfile();
    const qty = Number(profile.bag[fishId]) || 0;
    if (qty <= 0) return;

    const earnedCoins = qty * fish.price;
    delete profile.bag[fishId];
    profile.fishCoins += earnedCoins;
    saveFishingProfile(profile, true);

    openFishShopModal();
};

window.sellAllCaughtFish = function() {
    const profile = getFishingProfile();
    let earnedCoins = 0;

    PANTAI_FISH_CATALOG.forEach(fish => {
        const qty = Number(profile.bag[fish.id]) || 0;
        if (qty > 0) {
            earnedCoins += qty * fish.price;
        }
    });

    if (earnedCoins <= 0) return;

    profile.bag = {};
    profile.fishCoins += earnedCoins;
    saveFishingProfile(profile, true);

    openFishShopModal();
};
