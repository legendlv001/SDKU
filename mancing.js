// ==========================================
// MINI-GAME MEMANCING INTERAKTIF BAWAH LAUT (mancing.js)
// - Analog joystick 360° (kiri-kanan & naik-turun) bebas mencari posisi ikan di dalam air
// - Rintangan Ubur-ubur Listrik (🪼): menyengat kail saat turun/diam (aman saat ditarik naik!)
// - Kail hanya menangkap 1 ikan saat tombol TARIK ditekan
// - Ikan murah/lv rendah mudah didapat; ikan mahal memicu pertarungan "IKAN MELAWAN"
// - Fitur Screenshot Kartu Tangkapan (Simpan ke Galeri & Bagikan ke WhatsApp)
// ==========================================

const HOOK_MAX_SLOTS = 1;

let ugFishAnimId = null;
let ugFishLastTime = 0;

const ugFishState = {
    active: false,
    phase: 'ready', // 'ready' | 'dropping' | 'bottom' | 'reeling' | 'fighting' | 'summary'
    depthMeters: 0,
    maxDepthMeters: 25,
    hookXRatio: 0.5, // 0.08 - 0.92
    joyInputX: 0,    // -1 to 1 (kiri - kanan)
    joyInputY: 0,    // -1 to 1 (atas - bawah)
    hookedList: [],  // Maksimal 1 ikan per tarikan
    lastCaughtSpecies: null, // Menyimpan data ikan terakhir untuk kartu screenshot
    lastCatchDepth: 0,
    hasTriedHookThisCast: false,
    fishes: [],      // Gerombolan ikan berenang di laut
    jellyfishes: [], // Rintangan ubur-ubur listrik
    corals: [],      // Dekorasi terumbu karang
    bubbles: [],     // Gelembung udara bawah air
    bannerText: '',
    bannerTimer: 0,
    wavePhase: 0,
    shockTimer: 0,   // Efek kilat sengatan listrik
    // State pertarungan "IKAN MELAWAN"
    fightFish: null,
    fightProgress: 40,
    fightDrainRate: 15,
    fightTapGain: 15
};

function stopUnderwaterFishingLoop() {
    ugFishState.active = false;
    if (ugFishAnimId) {
        cancelAnimationFrame(ugFishAnimId);
        ugFishAnimId = null;
    }
}

// Menentukan apakah ikan termasuk tangkapan murah/lv rendah (langsung dapat)
function isEasyLowLevelCatch(fishSpecies) {
    const reqLv = Number(fishSpecies.minRodLv) || 0;
    const price = Number(fishSpecies.price) || 0;
    return reqLv === 0 && price <= 5;
}

// Menghitung tingkat kesulitan "IKAN MELAWAN" berdasarkan Level Pancing vs Harga/Level Ikan
function calculateFightDifficulty(rodLevel, fishSpecies) {
    const reqLv = Number(fishSpecies.minRodLv) || 1;
    const price = Number(fishSpecies.price) || 10;
    const lvDiff = rodLevel - reqLv;
    const priceDifficulty = Math.min(28, Math.floor(price / 8));

    if (lvDiff >= 2) {
        return {
            startProgress: 55,
            drainRate: 10 + Math.floor(priceDifficulty * 0.25),
            tapGain: 22
        };
    } else if (lvDiff >= 0) {
        return {
            startProgress: 42,
            drainRate: 16 + Math.floor(priceDifficulty * 0.45),
            tapGain: 16
        };
    } else if (lvDiff === -1) {
        return {
            startProgress: 30,
            drainRate: 25 + Math.floor(priceDifficulty * 0.65),
            tapGain: 12
        };
    } else if (lvDiff === -2) {
        return {
            startProgress: 22,
            drainRate: 34 + Math.floor(priceDifficulty * 0.8),
            tapGain: 9
        };
    } else {
        const penalty = Math.min(25, Math.abs(lvDiff) * 5);
        return {
            startProgress: 15,
            drainRate: 42 + priceDifficulty + penalty,
            tapGain: 7
        };
    }
}

function spawnUnderwaterEcosystem(rodLevel, maxDepth) {
    ugFishState.fishes = [];
    ugFishState.jellyfishes = [];
    ugFishState.corals = [];
    ugFishState.bubbles = [];

    const catalog = (typeof PANTAI_FISH_CATALOG !== 'undefined') ? PANTAI_FISH_CATALOG : [];
    if (catalog.length === 0) return;

    const totalFishes = 46;

    for (let i = 0; i < totalFishes; i++) {
        const depthM = 3 + Math.random() * Math.max(8, maxDepth - 4);
        const depthCandidates = catalog.filter(f => depthM >= (f.minDepth * 0.75) && depthM <= Math.max(maxDepth, f.maxDepth));
        const pool = depthCandidates.length > 0 ? depthCandidates : catalog;
        const spec = pool[Math.floor(Math.random() * pool.length)];

        const dir = Math.random() < 0.5 ? 1 : -1;
        ugFishState.fishes.push({
            uid: `fish_${i}_${Math.random()}`,
            species: spec,
            xRatio: 0.08 + Math.random() * 0.84,
            depthM: depthM,
            speedX: (0.06 + Math.random() * 0.13) * dir,
            dir: dir,
            wobblePhase: Math.random() * Math.PI * 2
        });
    }

    // Spawn Ubur-ubur Listrik (🪼) sebagai rintangan
    const jellyCount = Math.max(6, Math.floor(maxDepth / 4.2));
    for (let j = 0; j < jellyCount; j++) {
        const jDepth = 4.5 + ((j + 0.5) / jellyCount) * Math.max(6, maxDepth - 6);
        const dir = Math.random() < 0.5 ? 1 : -1;
        ugFishState.jellyfishes.push({
            uid: `jelly_${j}_${Math.random()}`,
            xRatio: 0.10 + Math.random() * 0.80,
            baseDepthM: jDepth,
            depthM: jDepth,
            speedX: (0.045 + Math.random() * 0.085) * dir,
            pulsePhase: Math.random() * Math.PI * 2,
            radius: 17
        });
    }

    const coralColors = ['#f43f5e', '#f59e0b', '#ec4899', '#a855f7', '#10b981', '#06b6d4'];
    for (let c = 0; c < 20; c++) {
        ugFishState.corals.push({
            xRatio: 0.04 + (c / 20) * 0.92 + (Math.random() * 0.02),
            depthM: maxDepth,
            height: 24 + Math.random() * 38,
            width: 14 + Math.random() * 20,
            color: coralColors[c % coralColors.length]
        });
    }

    for (let b = 0; b < 28; b++) {
        ugFishState.bubbles.push({
            xRatio: Math.random(),
            yOffset: Math.random() * 600,
            radius: 2 + Math.random() * 4,
            speed: 25 + Math.random() * 40
        });
    }
}

function showFishingBanner(text, duration = 2.2) {
    ugFishState.bannerText = text;
    ugFishState.bannerTimer = duration;
}

window.openFishingModal = async function() {
    stopUnderwaterFishingLoop();
    if (typeof setPantaiModalFullscreen === 'function') {
        setPantaiModalFullscreen(true);
    }

    const modalTitle = document.getElementById('modalTitle');
    const modalContent = document.getElementById('modalContent');
    const modalActions = document.getElementById('modalActions');

    // Hapus teks judul "Dermaga Memancing Pantai" agar area layar lebih bersih
    if (modalTitle) {
        modalTitle.innerHTML = '';
        if (modalTitle.parentElement) {
            modalTitle.parentElement.classList.add('!py-1', '!border-b-0');
        }
    }
    if (modalActions) modalActions.innerHTML = '';

    if (modalContent && (!isPantaiCloudSynced || !isTokoPantaiPricesLoaded)) {
        modalContent.innerHTML = `
            <div class="flex flex-col items-center justify-center h-full p-6">
                <img src="assets/loading.gif" alt="Loading..." class="w-8 h-8 mb-2" />
                <span class="text-xs text-slate-300">Menyiapkan perahu & lautan dalam...</span>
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
    const maxDepth = getMaxFishingDepth(profile.rodLevel);

    ugFishState.active = true;
    ugFishState.phase = 'ready';
    ugFishState.depthMeters = 0;
    ugFishState.maxDepthMeters = maxDepth;
    ugFishState.hookXRatio = 0.5;
    ugFishState.joyInputX = 0;
    ugFishState.joyInputY = 0;
    ugFishState.hookedList = [];
    ugFishState.lastCaughtSpecies = null;
    ugFishState.hasTriedHookThisCast = false;
    ugFishState.fightFish = null;
    ugFishState.shockTimer = 0;
    ugFishState.bannerText = 'Tekan tombol Mancing untuk menurunkan kail (hati-hati 🪼 ubur-ubur)!';
    ugFishState.bannerTimer = 999;

    spawnUnderwaterEcosystem(profile.rodLevel, maxDepth);

    if (modalContent) {
        modalContent.innerHTML = `
            <div id="ugFishingContainer" class="relative w-full h-full overflow-hidden select-none bg-sky-950">
                <canvas id="ugFishingCanvas" class="block w-full h-full"></canvas>

                <!-- TOMBOL GABUNGAN KIRI ATAS: TAS, KAIL/NYAWA & MENU PEMAIN -->
                <div class="absolute top-2.5 left-2.5 z-20">
                    <button type="button" onclick="openPlayerBagPopup()" class="bg-amber-100/95 hover:bg-amber-50 active:scale-95 border-2 border-amber-800 rounded-xl px-3 py-1.5 shadow-md text-slate-900 flex items-center gap-2.5 cursor-pointer">
                        <span class="text-lg leading-none">🎒</span>
                        <div class="text-left">
                            <div class="flex items-center gap-1.5 text-[11px] font-extrabold">
                                <span id="ugHudBagLabel">Tas ${totalFish}/${maxCap}</span>
                                <span class="text-amber-800">•</span>
                                <span id="ugHudLivesLabel">${renderLivesHearts(profile.lives)}</span>
                            </div>
                            <div class="flex items-center gap-1.5 text-[9px] font-bold text-amber-900 mt-0.5">
                                <span id="ugHudHookLabel">Kail 0/${HOOK_MAX_SLOTS}</span>
                                <span>•</span>
                                <span class="px-1.5 py-0.2 rounded bg-emerald-600 text-white">Lv.${profile.rodLevel} (${maxDepth}m)</span>
                            </div>
                        </div>
                    </button>
                </div>

                <!-- HUD TENGAH ATAS: KEDALAMAN METER -->
                <div class="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 pointer-events-none flex flex-col items-center">
                    <div class="bg-amber-50/95 border-2 border-amber-800 rounded-xl px-4 py-1 shadow-md text-center min-w-[115px]">
                        <div id="ugHudDepthText" class="text-sm sm:text-base font-extrabold text-slate-900">0,0 m</div>
                        <div class="w-full h-1.5 bg-slate-300 rounded-full overflow-hidden mt-0.5">
                            <div id="ugHudDepthBar" class="h-full bg-amber-500 transition-all duration-75" style="width: 0%"></div>
                        </div>
                    </div>
                </div>

                <!-- JOYSTICK 360° KIRI BAWAH -->
                <div id="ugFishJoystick" class="absolute bottom-5 left-5 z-20 w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-white/15 border-2 border-white/50 backdrop-blur-xs flex items-center justify-center touch-none cursor-pointer">
                    <span class="absolute top-1.5 text-[9px] text-white/75 font-bold pointer-events-none">▲</span>
                    <span class="absolute bottom-1.5 text-[9px] text-white/75 font-bold pointer-events-none">▼</span>
                    <span class="absolute left-2 text-[9px] text-white/75 font-bold pointer-events-none">◀</span>
                    <span class="absolute right-2 text-[9px] text-white/75 font-bold pointer-events-none">▶</span>
                    <div id="ugFishJoyKnob" class="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-amber-100/90 border-2 border-amber-700 shadow-lg pointer-events-none"></div>
                </div>

                <!-- TOMBOL AKSI KANAN BAWAH (MANCING / TARIK) -->
                <button type="button" id="ugFishActionBtn" onclick="handleUnderwaterActionBtn()" class="absolute bottom-5 right-5 z-20 w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-amber-100 hover:bg-amber-50 active:scale-90 border-4 border-amber-700 shadow-2xl flex flex-col items-center justify-center text-slate-900 cursor-pointer">
                    <span id="ugFishActionIcon" class="text-2xl sm:text-3xl leading-none">🎣</span>
                    <span id="ugFishActionLabel" class="text-[11px] sm:text-xs font-extrabold mt-1">Mancing</span>
                </button>

                <!-- POP-UP PEMAIN: ISI TAS, KAIL/NYAWA, PASAR & KELUAR -->
                <div id="ugPlayerBagModal" class="hidden absolute inset-0 z-30 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
                    <div class="w-full max-w-sm bg-amber-50 border-4 border-amber-800 rounded-3xl p-4 sm:p-5 shadow-2xl text-slate-900">
                        <div class="flex items-center justify-between mb-3">
                            <h3 class="text-base sm:text-lg font-extrabold text-amber-950">🎒 Tas & Status Pemancing</h3>
                            <button type="button" onclick="closePlayerBagPopup()" class="w-8 h-8 rounded-xl bg-amber-200 hover:bg-amber-300 border border-amber-700 text-amber-950 font-extrabold text-xs cursor-pointer">✕</button>
                        </div>

                        <!-- Info Kail & Nyawa -->
                        <div class="grid grid-cols-2 gap-2 mb-3">
                            <div class="p-2.5 rounded-xl bg-amber-100 border border-amber-700/40 text-center">
                                <div class="text-[10px] font-bold text-amber-900">Status Kail</div>
                                <div id="ugModalHookStatus" class="text-xs font-extrabold text-slate-900 mt-0.5">0 / ${HOOK_MAX_SLOTS} Terisi</div>
                            </div>
                            <div class="p-2.5 rounded-xl bg-amber-100 border border-amber-700/40 text-center">
                                <div class="text-[10px] font-bold text-amber-900">Nyawa Memancing</div>
                                <div id="ugModalLivesStatus" class="text-xs font-extrabold text-rose-600 mt-0.5">${renderLivesHearts(profile.lives)}</div>
                            </div>
                        </div>

                        <!-- Daftar Isi Tas Ikan -->
                        <div class="flex items-center justify-between text-xs font-extrabold text-amber-950 mb-1.5">
                            <span>Isi Tas Ikan</span>
                            <span id="ugModalBagCount">${totalFish} / ${maxCap}</span>
                        </div>
                        <div id="ugModalBagItems" class="space-y-1.5 max-h-44 overflow-y-auto pr-1 mb-3"></div>

                        <!-- Tombol Pasar & Keluar -->
                        <div class="grid grid-cols-2 gap-2">
                            <button type="button" onclick="closePlayerBagPopup(); openFishShopModal();" class="py-2.5 bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-extrabold rounded-xl text-xs border-2 border-amber-700 shadow cursor-pointer">
                                🏪 Pasar Ikan
                            </button>
                            <button type="button" onclick="closeFishingModal()" class="py-2.5 bg-rose-600 hover:bg-rose-500 active:scale-95 text-white font-extrabold rounded-xl text-xs border-2 border-rose-900 shadow cursor-pointer">
                                🚪 Keluar
                            </button>
                        </div>
                    </div>
                </div>

                <!-- OVERLAY PERTARUNGAN: IKAN MELAWAN! -->
                <div id="ugFightOverlay" class="hidden absolute inset-0 z-30 bg-slate-950/65 flex flex-col items-center justify-between py-12 px-4 cursor-pointer select-none" onclick="handleFightTap()">
                    <div class="text-center pointer-events-none mt-4">
                        <div class="text-2xl sm:text-3xl font-extrabold text-amber-300 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] tracking-wide">
                            IKAN MELAWAN!
                        </div>
                        <div id="ugFightFishName" class="text-sm sm:text-base font-bold text-white mt-1 drop-shadow">
                            Ikan Besar
                        </div>
                        <div id="ugFightHintText" class="text-xs font-bold text-amber-200 mt-1 drop-shadow">
                            Ketuk layar cepat untuk menariknya!
                        </div>
                    </div>

                    <div id="ugFightFishIcon" class="text-6xl sm:text-7xl animate-bounce pointer-events-none">
                        🐟
                    </div>

                    <div class="w-full max-w-sm bg-amber-100 border-4 border-amber-800 rounded-2xl p-3.5 shadow-2xl text-center pointer-events-none mb-4">
                        <div class="text-base sm:text-lg font-extrabold text-amber-950 tracking-wider mb-1.5">
                            TARIK TERUS!
                        </div>
                        <div class="w-full h-6 bg-amber-950/30 rounded-xl overflow-hidden border-2 border-amber-800 relative">
                            <div id="ugFightProgressBar" class="h-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all duration-75" style="width: 40%"></div>
                            <span id="ugFightPercentText" class="absolute inset-0 flex items-center justify-center text-xs font-extrabold text-white drop-shadow">40%</span>
                        </div>
                    </div>
                </div>

                <!-- OVERLAY HASIL TANGKAPAN -->
                <div id="ugSummaryOverlay" class="hidden absolute inset-0 z-30 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
                    <div class="w-full max-w-sm bg-amber-50 border-4 border-amber-800 rounded-3xl p-4 sm:p-5 shadow-2xl text-slate-900">
                        <h3 id="ugSummaryTitle" class="text-base sm:text-lg font-extrabold text-center text-amber-950 mb-3">
                            Strike! Dapat 1 Ikan
                        </h3>
                        <div id="ugSummaryList" class="space-y-2 max-h-52 overflow-y-auto pr-1 mb-3"></div>
                        <div id="ugSummaryBagNote" class="text-center text-xs font-bold text-amber-900 mb-3"></div>
                        
                        <!-- TOMBOL SCREENSHOT HASIL TANGKAPAN -->
                        <button type="button" id="ugBtnOpenShareCard" onclick="openCatchScreenshotModal()" class="hidden w-full py-2.5 mb-2 bg-sky-500 hover:bg-sky-400 active:scale-95 text-slate-950 font-extrabold rounded-xl text-xs border-2 border-sky-700 shadow cursor-pointer">
                            📸 Screenshot Hasil (Simpan / Bagikan WA)
                        </button>

                        <div class="grid grid-cols-2 gap-2">
                            <button type="button" onclick="openFishShopModal()" class="py-2.5 bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-extrabold rounded-xl text-xs border-2 border-amber-700 cursor-pointer">
                                🏪 Jual di Pasar
                            </button>
                            <button type="button" onclick="closeFishingSummaryOverlay()" class="py-2.5 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-extrabold rounded-xl text-xs border-2 border-emerald-800 cursor-pointer">
                                Selesai
                            </button>
                        </div>
                    </div>
                </div>

                <!-- OVERLAY PRATINJAU SCREENSHOT KARTU TANGKAPAN (SIMPAN GALERI / SHARE WA) -->
                <div id="ugShareCardModal" class="hidden absolute inset-0 z-40 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4">
                    <div class="w-full max-w-sm bg-slate-900 border-2 border-sky-400 rounded-3xl p-4 shadow-2xl text-center">
                        <div class="flex items-center justify-between mb-2">
                            <span class="text-xs font-extrabold text-sky-300">📸 Kartu Hasil Tangkapan</span>
                            <button type="button" onclick="closeCatchScreenshotModal()" class="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer">✕</button>
                        </div>
                        <div class="rounded-2xl overflow-hidden border-2 border-amber-500/70 shadow-lg bg-slate-950 mb-3">
                            <img id="ugShareCardPreviewImg" src="" alt="Hasil Tangkapan" class="w-full h-auto block" />
                        </div>
                        <div class="grid grid-cols-2 gap-2">
                            <button type="button" onclick="downloadCatchScreenshot()" class="py-2.5 bg-emerald-500 hover:bg-emerald-400 active:scale-95 text-slate-950 font-extrabold rounded-xl text-xs shadow cursor-pointer">
                                💾 Simpan ke Galeri
                            </button>
                            <button type="button" onclick="shareCatchScreenshotToWA()" class="py-2.5 bg-green-500 hover:bg-green-400 active:scale-95 text-slate-950 font-extrabold rounded-xl text-xs shadow cursor-pointer">
                                📲 Bagikan ke WA
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    document.getElementById('dialogModal').classList.remove('hidden');
    setupUnderwaterControls();
    updateUnderwaterHud();

    ugFishLastTime = performance.now();
    ugFishAnimId = requestAnimationFrame(underwaterFishingLoop);
};

window.closeFishingModal = function() {
    stopUnderwaterFishingLoop();
    const modalTitle = document.getElementById('modalTitle');
    if (modalTitle && modalTitle.parentElement) {
        modalTitle.parentElement.classList.remove('!py-1', '!border-b-0');
    }
    if (typeof setPantaiModalFullscreen === 'function') {
        setPantaiModalFullscreen(false);
    }
    if (typeof closeModal === 'function') closeModal();
};

// ==========================================
// POP-UP MENU PEMAIN (ISI TAS, KAIL/NYAWA, PASAR & KELUAR)
// ==========================================
window.openPlayerBagPopup = function() {
    const profile = getFishingProfile();
    const maxCap = getBasketCapacity(profile.basketLevel);
    const totalBag = getTotalFishCount(profile.bag);
    const catalog = (typeof PANTAI_FISH_CATALOG !== 'undefined') ? PANTAI_FISH_CATALOG : [];

    const hookEl = document.getElementById('ugModalHookStatus');
    const livesEl = document.getElementById('ugModalLivesStatus');
    const countEl = document.getElementById('ugModalBagCount');
    const itemsEl = document.getElementById('ugModalBagItems');

    if (hookEl) {
        const hookedFish = ugFishState.hookedList[0];
        hookEl.textContent = hookedFish
            ? `${hookedFish.icon} ${hookedFish.name} (1/${HOOK_MAX_SLOTS})`
            : `Kosong (0/${HOOK_MAX_SLOTS})`;
    }
    if (livesEl) {
        livesEl.textContent = `${renderLivesHearts(profile.lives)} (${profile.lives})`;
    }
    if (countEl) {
        countEl.textContent = `${totalBag} / ${maxCap} Ikan`;
    }

    if (itemsEl) {
        const bagEntries = Object.entries(profile.bag || {}).filter(([, qty]) => Number(qty) > 0);
        if (bagEntries.length === 0) {
            itemsEl.innerHTML = `
                <div class="p-3 rounded-xl bg-amber-100/80 border border-amber-700/30 text-center text-xs text-amber-900">
                    Tas ikanmu masih kosong. Ayo lempar kailmu!
                </div>
            `;
        } else {
            itemsEl.innerHTML = bagEntries.map(([fishId, qty]) => {
                const spec = catalog.find(f => f.id === fishId) || { name: fishId, icon: '🐟', price: 0, rarity: 'Umum' };
                return `
                    <div class="flex items-center justify-between p-2 rounded-xl bg-amber-100 border border-amber-700/40">
                        <div class="flex items-center gap-2">
                            <span class="text-xl">${spec.icon}</span>
                            <div>
                                <div class="text-xs font-extrabold text-slate-900">${spec.name} <span class="text-amber-700">x${qty}</span></div>
                                <div class="text-[10px] text-slate-600">${spec.rarity}</div>
                            </div>
                        </div>
                        <span class="text-xs font-extrabold text-emerald-700">${spec.price * Number(qty)} 🪙</span>
                    </div>
                `;
            }).join('');
        }
    }

    const modal = document.getElementById('ugPlayerBagModal');
    if (modal) modal.classList.remove('hidden');
};

window.closePlayerBagPopup = function() {
    const modal = document.getElementById('ugPlayerBagModal');
    if (modal) modal.classList.add('hidden');
};

function setupUnderwaterControls() {
    const joy = document.getElementById('ugFishJoystick');
    const knob = document.getElementById('ugFishJoyKnob');
    const canvas = document.getElementById('ugFishingCanvas');
    if (!joy || !knob) return;

    let dragging = false;
    let centerX = 0;
    let centerY = 0;
    const maxDist = 34;

    const onStart = (e) => {
        e.preventDefault();
        dragging = true;
        const rect = joy.getBoundingClientRect();
        centerX = rect.left + rect.width / 2;
        centerY = rect.top + rect.height / 2;
        onMove(e);
    };

    const onMove = (e) => {
        if (!dragging) return;
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        let dx = clientX - centerX;
        let dy = clientY - centerY;
        const dist = Math.hypot(dx, dy);
        if (dist > maxDist) {
            dx = (dx / dist) * maxDist;
            dy = (dy / dist) * maxDist;
        }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        ugFishState.joyInputX = dx / maxDist;
        ugFishState.joyInputY = dy / maxDist;
    };

    const onEnd = () => {
        if (!dragging) return;
        dragging = false;
        knob.style.transform = `translate(0px, 0px)`;
        ugFishState.joyInputX = 0;
        ugFishState.joyInputY = 0;
    };

    joy.addEventListener('touchstart', onStart, { passive: false });
    joy.addEventListener('mousedown', onStart);
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('mousemove', onMove);
    window.addEventListener('touchend', onEnd);
    window.addEventListener('mouseup', onEnd);

    if (canvas) {
        const moveHookDirect = (clientX) => {
            if (ugFishState.phase === 'ready' || ugFishState.phase === 'summary' || ugFishState.phase === 'fighting') return;
            const rect = canvas.getBoundingClientRect();
            const ratio = (clientX - rect.left) / rect.width;
            ugFishState.hookXRatio = Math.max(0.08, Math.min(0.92, ratio));
        };
        canvas.addEventListener('touchmove', (e) => {
            if (e.touches && e.touches[0]) moveHookDirect(e.touches[0].clientX);
        }, { passive: true });
        canvas.addEventListener('mousemove', (e) => {
            if (e.buttons === 1) moveHookDirect(e.clientX);
        });
    }
}

function updateUnderwaterHud() {
    const profile = getFishingProfile();
    const maxCap = getBasketCapacity(profile.basketLevel);
    const totalBag = getTotalFishCount(profile.bag);

    const bagLabel = document.getElementById('ugHudBagLabel');
    const hookLabel = document.getElementById('ugHudHookLabel');
    const livesLabel = document.getElementById('ugHudLivesLabel');
    const depthText = document.getElementById('ugHudDepthText');
    const depthBar = document.getElementById('ugHudDepthBar');
    const actionBtn = document.getElementById('ugFishActionBtn');
    const actionIcon = document.getElementById('ugFishActionIcon');
    const actionLabel = document.getElementById('ugFishActionLabel');

    if (bagLabel) bagLabel.textContent = `Tas ${totalBag}/${maxCap}`;
    if (livesLabel) livesLabel.textContent = renderLivesHearts(profile.lives);
    if (hookLabel) {
        const hookedFish = ugFishState.hookedList[0];
        hookLabel.textContent = hookedFish ? `Kail ${hookedFish.icon} 1/${HOOK_MAX_SLOTS}` : `Kail 0/${HOOK_MAX_SLOTS}`;
    }

    if (depthText) {
        depthText.textContent = `${ugFishState.depthMeters.toFixed(1).replace('.', ',')} m`;
    }
    if (depthBar) {
        const pct = Math.min(100, (ugFishState.depthMeters / ugFishState.maxDepthMeters) * 100);
        depthBar.style.width = `${pct}%`;
    }

    if (actionBtn && actionIcon && actionLabel) {
        if (ugFishState.phase === 'ready') {
            actionBtn.className = 'absolute bottom-5 right-5 z-20 w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-amber-100 hover:bg-amber-50 active:scale-90 border-4 border-amber-700 shadow-2xl flex flex-col items-center justify-center text-slate-900 cursor-pointer';
            actionIcon.textContent = '🎣';
            actionLabel.textContent = 'Mancing';
        } else if (ugFishState.phase === 'dropping' || ugFishState.phase === 'bottom') {
            actionBtn.className = 'absolute bottom-5 right-5 z-20 w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-emerald-400 hover:bg-emerald-300 active:scale-90 border-4 border-emerald-800 shadow-2xl flex flex-col items-center justify-center text-slate-950 cursor-pointer animate-pulse';
            actionIcon.textContent = '⬆️';
            actionLabel.textContent = 'Tarik';
        } else if (ugFishState.phase === 'reeling' || ugFishState.phase === 'fighting') {
            actionBtn.className = 'absolute bottom-5 right-5 z-20 w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-amber-400 hover:bg-amber-300 active:scale-90 border-4 border-amber-800 shadow-2xl flex flex-col items-center justify-center text-slate-950 cursor-pointer';
            actionIcon.textContent = '⏫';
            actionLabel.textContent = 'Menarik';
        }
    }
}

window.handleUnderwaterActionBtn = function() {
    const profile = getFishingProfile();
    const maxCap = getBasketCapacity(profile.basketLevel);
    const totalBag = getTotalFishCount(profile.bag);

    if (ugFishState.phase === 'ready') {
        if (profile.lives <= 0) {
            showPantaiPopup(`Nyawa memancingmu habis! Beli isi ulang nyawa di Pasar Ikan (${formatLifePriceLabel()}).`, 'warning');
            return;
        }
        if (totalBag >= maxCap) {
            showPantaiPopup(`Tas ikanmu penuh (${totalBag}/${maxCap})! Jual dulu ikanmu di Pasar Ikan.`, 'warning');
            return;
        }

        ugFishState.phase = 'dropping';
        ugFishState.depthMeters = 0.2;
        ugFishState.hookedList = [];
        ugFishState.lastCaughtSpecies = null;
        ugFishState.hasTriedHookThisCast = false;
        ugFishState.fightFish = null;
        ugFishState.shockTimer = 0;
        spawnUnderwaterEcosystem(profile.rodLevel, ugFishState.maxDepthMeters);
        showFishingBanner('Kail turun... Hindari 🪼 ubur-ubur & tekan TARIK saat dekat ikan!', 3.6);
        updateUnderwaterHud();

    } else if (ugFishState.phase === 'dropping' || ugFishState.phase === 'bottom') {
        ugFishState.phase = 'reeling';
        showFishingBanner('Kail ditarik! Arahkan kail ke 1 ikan targetmu!', 2.5);
        updateUnderwaterHud();

    } else if (ugFishState.phase === 'reeling') {
        ugFishState.depthMeters = Math.max(0, ugFishState.depthMeters - 1.8);
    }
};

// ==========================================
// SENGATAN UBUR-UBUR LISTRIK (🪼)
// ==========================================
function triggerJellyfishShock(jellyIndex) {
    ugFishState.jellyfishes.splice(jellyIndex, 1);
    ugFishState.shockTimer = 0.55;
    ugFishState.hookedList = [];
    ugFishState.hasTriedHookThisCast = true;
    ugFishState.phase = 'reeling';

    const profile = getFishingProfile();
    profile.lives = Math.max(0, profile.lives - 1);
    saveFishingProfile(profile, true);

    showFishingBanner('⚡ TERSENGAT UBUR-UBUR! (-1 Nyawa) Kail ditarik naik!', 2.6);
    updateUnderwaterHud();
}

// ==========================================
// SISTEM IKAN MELAWAN (UNTUK IKAN MAHAL / LEVEL TINGGI)
// ==========================================
function startFishFightMiniGame(fishObj, rodLevel) {
    ugFishState.phase = 'fighting';
    ugFishState.fightFish = fishObj;

    const diff = calculateFightDifficulty(rodLevel, fishObj.species);
    ugFishState.fightProgress = diff.startProgress;
    ugFishState.fightDrainRate = diff.drainRate;
    ugFishState.fightTapGain = diff.tapGain;

    const overlay = document.getElementById('ugFightOverlay');
    const nameEl = document.getElementById('ugFightFishName');
    const hintEl = document.getElementById('ugFightHintText');
    const iconEl = document.getElementById('ugFightFishIcon');

    const reqLv = Number(fishObj.species.minRodLv) || 1;
    if (nameEl) {
        nameEl.textContent = `${fishObj.species.name} (${fishObj.species.price} 🪙 • Butuh Pancing Lv.${reqLv})`;
    }
    if (hintEl) {
        hintEl.textContent = rodLevel < reqLv
            ? `⚠️ Pancingmu Lv.${rodLevel} (di bawah Lv.${reqLv}), ikan melawan sangat kuat!`
            : `✅ Pancingmu Lv.${rodLevel} cukup kuat! Ketuk cepat untuk menarik!`;
    }
    if (iconEl) iconEl.textContent = fishObj.species.icon;
    if (overlay) overlay.classList.remove('hidden');
    updateFightProgressUi();
}

function updateFightProgressUi() {
    const bar = document.getElementById('ugFightProgressBar');
    const txt = document.getElementById('ugFightPercentText');
    const pct = Math.max(0, Math.min(100, Math.round(ugFishState.fightProgress)));
    if (bar) bar.style.width = `${pct}%`;
    if (txt) txt.textContent = `${pct}%`;
}

window.handleFightTap = function() {
    if (ugFishState.phase !== 'fighting' || !ugFishState.fightFish) return;
    ugFishState.fightProgress += ugFishState.fightTapGain;
    if (ugFishState.fightProgress >= 100) {
        ugFishState.fightProgress = 100;
        updateFightProgressUi();
        finishFishFight(true);
    } else {
        updateFightProgressUi();
    }
};

function finishFishFight(isWon) {
    const overlay = document.getElementById('ugFightOverlay');
    if (overlay) overlay.classList.add('hidden');

    const fought = ugFishState.fightFish;
    ugFishState.fightFish = null;
    ugFishState.phase = 'reeling';
    ugFishState.hasTriedHookThisCast = true;

    if (isWon && fought) {
        ugFishState.hookedList.push(fought.species);
        ugFishState.lastCaughtSpecies = fought.species;
        ugFishState.lastCatchDepth = ugFishState.depthMeters;
        ugFishState.fishes = ugFishState.fishes.filter(f => f.uid !== fought.uid);
        showFishingBanner(`🎉 ${fought.species.name} berhasil ditaklukkan! Menarik ke perahu...`, 2.2);
    } else if (fought) {
        const profile = getFishingProfile();
        profile.lives = Math.max(0, profile.lives - 1);
        saveFishingProfile(profile, true);
        showFishingBanner(`💨 ${fought.species.name} terlalu kuat & lepas! (-1 Nyawa)`, 2.5);
    }

    updateUnderwaterHud();
}

function completeFishingHaul() {
    ugFishState.phase = 'summary';
    ugFishState.depthMeters = 0;

    const profile = getFishingProfile();
    const maxCap = getBasketCapacity(profile.basketLevel);
    let currentBagTotal = getTotalFishCount(profile.bag);

    const caughtSummaryMap = {};
    let totalSavedCount = 0;

    ugFishState.hookedList.forEach(spec => {
        if (currentBagTotal < maxCap) {
            profile.bag[spec.id] = (Number(profile.bag[spec.id]) || 0) + 1;
            currentBagTotal++;
            totalSavedCount++;
            ugFishState.lastCaughtSpecies = spec;
            if (!caughtSummaryMap[spec.id]) {
                caughtSummaryMap[spec.id] = { spec, count: 0 };
            }
            caughtSummaryMap[spec.id].count++;
        }
    });

    if (totalSavedCount > 0) {
        saveFishingProfile(profile, true);
    }

    updateUnderwaterHud();

    const summaryOverlay = document.getElementById('ugSummaryOverlay');
    const summaryTitle = document.getElementById('ugSummaryTitle');
    const summaryList = document.getElementById('ugSummaryList');
    const summaryBagNote = document.getElementById('ugSummaryBagNote');
    const shareBtn = document.getElementById('ugBtnOpenShareCard');

    if (summaryTitle) {
        summaryTitle.textContent = totalSavedCount > 0
            ? `Strike! Dapat ${totalSavedCount} Ikan`
            : 'Kail Kembali Kosong';
    }

    if (shareBtn) {
        if (totalSavedCount > 0 && ugFishState.lastCaughtSpecies) {
            shareBtn.classList.remove('hidden');
        } else {
            shareBtn.classList.add('hidden');
        }
    }

    if (summaryList) {
        const entries = Object.values(caughtSummaryMap);
        if (entries.length === 0) {
            summaryList.innerHTML = `<div class="p-3 rounded-xl bg-amber-100 border border-amber-700/40 text-center text-xs text-amber-900">Tidak ada tangkapan yang berhasil dibawa ke perahu kali ini.</div>`;
        } else {
            summaryList.innerHTML = entries.map(entry => `
                <div class="flex items-center justify-between p-2.5 rounded-xl bg-amber-100 border border-amber-700/40">
                    <div class="flex items-center gap-2">
                        <span class="text-2xl">${entry.spec.icon}</span>
                        <div>
                            <div class="text-xs font-extrabold text-slate-900">${entry.spec.name} <span class="text-amber-700">x${entry.count}</span></div>
                            <div class="text-[10px] text-slate-600">${entry.spec.rarity}</div>
                        </div>
                    </div>
                    <span class="text-xs font-extrabold text-emerald-700">+${entry.spec.price * entry.count} 🪙</span>
                </div>
            `).join('');
        }
    }

    if (summaryBagNote) {
        summaryBagNote.textContent = `Tas Ikan: ${currentBagTotal} / ${maxCap} ${currentBagTotal >= maxCap ? '(Penuh!)' : ''}`;
    }

    if (summaryOverlay) summaryOverlay.classList.remove('hidden');
}

window.closeFishingSummaryOverlay = function() {
    const summaryOverlay = document.getElementById('ugSummaryOverlay');
    if (summaryOverlay) summaryOverlay.classList.add('hidden');
    ugFishState.phase = 'ready';
    ugFishState.hookedList = [];
    ugFishState.hasTriedHookThisCast = false;
    updateUnderwaterHud();
};

// ==========================================
// GENERATOR SCREENSHOT KARTU HASIL TANGKAPAN (GALERI & WHATSAPP)
// ==========================================
let latestCatchCardDataUrl = '';

function generateCatchCardImage() {
    const spec = ugFishState.lastCaughtSpecies;
    if (!spec) return '';

    const profile = getFishingProfile();
    const playerName = (typeof playerCustomName !== 'undefined' && playerCustomName) ? playerCustomName : 'Nelayan Pantai';
    const depthVal = (ugFishState.lastCatchDepth || spec.minDepth || 5).toFixed(1).replace('.', ',');
    const dateStr = new Date().toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });

    const c = document.createElement('canvas');
    c.width = 720;
    c.height = 900;
    const ctx = c.getContext('2d');

    // Latar belakang gradasi laut dalam
    const bg = ctx.createLinearGradient(0, 0, 0, c.height);
    bg.addColorStop(0, '#0284c7');
    bg.addColorStop(0.55, '#0c4a6e');
    bg.addColorStop(1, '#082f49');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, c.width, c.height);

    // Bingkai emas kartu
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.roundRect(24, 24, c.width - 48, c.height - 48, 36);
    ctx.stroke();

    // Header Judul
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🎣 REKOR TANGKAPAN PANTAI', c.width / 2, 95);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`Pemancing: ${playerName}  •  ${dateStr}`, c.width / 2, 135);

    // Lingkaran cahaya di belakang ikon ikan
    const cx = c.width / 2;
    const cy = 370;
    const glow = ctx.createRadialGradient(cx, cy, 20, cx, cy, 185);
    glow.addColorStop(0, 'rgba(253, 224, 71, 0.55)');
    glow.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 185, 0, Math.PI * 2);
    ctx.fill();

    // Ikon Ikan Besar
    ctx.font = '185px sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(spec.icon, cx, cy);

    // Nama Ikan & Badge Rarity
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px sans-serif';
    ctx.fillText(spec.name, cx, 575);

    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.roundRect(cx - 130, 598, 260, 44, 22);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(`★ ${spec.rarity.toUpperCase()} ★`, cx, 628);

    // Kotak Statistik Bawah
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.beginPath();
    ctx.roundRect(64, 675, c.width - 128, 155, 24);
    ctx.fill();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText(`💰 Nilai Jual: ${spec.price} Koin Nelayan`, cx, 725);
    ctx.fillText(`🌊 Kedalaman: ${depthVal} meter  •  🎣 Pancing Lv.${profile.rodLevel}`, cx, 768);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText('Ayo ikut memancing & kalahkan rekor tangkapanku!', cx, 810);

    return c.toDataURL('image/png');
}

window.openCatchScreenshotModal = function() {
    latestCatchCardDataUrl = generateCatchCardImage();
    if (!latestCatchCardDataUrl) return;

    const modal = document.getElementById('ugShareCardModal');
    const img = document.getElementById('ugShareCardPreviewImg');
    if (img) img.src = latestCatchCardDataUrl;
    if (modal) modal.classList.remove('hidden');
};

window.closeCatchScreenshotModal = function() {
    const modal = document.getElementById('ugShareCardModal');
    if (modal) modal.classList.add('hidden');
};

window.downloadCatchScreenshot = function() {
    if (!latestCatchCardDataUrl) return;
    const spec = ugFishState.lastCaughtSpecies;
    const fileName = `tangkapan_${spec ? spec.id : 'ikan'}_${Date.now()}.png`;

    const link = document.createElement('a');
    link.href = latestCatchCardDataUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();

    showPantaiPopup('Gambar hasil tangkapan berhasil disimpan ke galeri/unduhan!', 'success');
};

window.shareCatchScreenshotToWA = async function() {
    if (!latestCatchCardDataUrl) return;
    const spec = ugFishState.lastCaughtSpecies;
    const playerName = (typeof playerCustomName !== 'undefined' && playerCustomName) ? playerCustomName : 'Aku';
    const shareText = `🎣 Strike! ${playerName} baru saja menangkap *${spec ? spec.name : 'Ikan'}* (${spec ? spec.rarity : ''}) senilai *${spec ? spec.price : 0} Koin Nelayan* di Pantai! 🌊🐟`;

    try {
        const res = await fetch(latestCatchCardDataUrl);
        const blob = await res.blob();
        const file = new File([blob], `hasil_mancing_${spec ? spec.id : 'ikan'}.png`, { type: 'image/png' });

        if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
                title: 'Hasil Tangkapan Memancing Pantai',
                text: shareText,
                files: [file]
            });
            return;
        }
    } catch (err) {
        if (err && err.name === 'AbortError') return;
    }

    downloadCatchScreenshot();
    const waUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    window.open(waUrl, '_blank');
};

function underwaterFishingLoop(now) {
    if (!ugFishState.active) return;
    const dt = Math.min(0.05, (now - ugFishLastTime) / 1000);
    ugFishLastTime = now;

    const canvas = document.getElementById('ugFishingCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const rect = canvas.getBoundingClientRect();
    if (canvas.width !== Math.floor(rect.width) || canvas.height !== Math.floor(rect.height)) {
        canvas.width = Math.max(320, Math.floor(rect.width));
        canvas.height = Math.max(240, Math.floor(rect.height));
    }

    const W = canvas.width;
    const H = canvas.height;

    ugFishState.wavePhase += dt * 2.2;
    if (ugFishState.bannerTimer > 0) {
        ugFishState.bannerTimer -= dt;
    }
    if (ugFishState.shockTimer > 0) {
        ugFishState.shockTimer -= dt;
    }

    // Update pertarungan "IKAN MELAWAN"
    if (ugFishState.phase === 'fighting') {
        ugFishState.fightProgress -= ugFishState.fightDrainRate * dt;
        if (ugFishState.fightProgress <= 0) {
            ugFishState.fightProgress = 0;
            updateFightProgressUi();
            finishFishFight(false);
        } else {
            updateFightProgressUi();
        }
    }

    // Gerakkan kail kiri-kanan & atas-bawah dengan analog selama di dalam air
    if (ugFishState.phase === 'dropping' || ugFishState.phase === 'bottom' || ugFishState.phase === 'reeling') {
        ugFishState.hookXRatio += ugFishState.joyInputX * 0.62 * dt;
        ugFishState.hookXRatio = Math.max(0.08, Math.min(0.92, ugFishState.hookXRatio));

        if (ugFishState.phase === 'dropping') {
            if (ugFishState.joyInputY < -0.2) {
                ugFishState.depthMeters = Math.max(1.0, ugFishState.depthMeters + ugFishState.joyInputY * 6.5 * dt);
            } else {
                const extraDown = Math.max(0, ugFishState.joyInputY) * 3.5;
                ugFishState.depthMeters += (4.2 + extraDown) * dt;
            }

            if (ugFishState.depthMeters >= ugFishState.maxDepthMeters) {
                ugFishState.depthMeters = ugFishState.maxDepthMeters;
                ugFishState.phase = 'bottom';
                showFishingBanner('Dasar laut! Geser analog cari ikan & hindari 🪼 ubur-ubur!', 999);
            }
        } else if (ugFishState.phase === 'bottom') {
            if (Math.abs(ugFishState.joyInputY) > 0.12) {
                ugFishState.depthMeters += ugFishState.joyInputY * 6.8 * dt;
                ugFishState.depthMeters = Math.max(1.0, Math.min(ugFishState.maxDepthMeters, ugFishState.depthMeters));
            }
        } else if (ugFishState.phase === 'reeling') {
            const speedUp = ugFishState.hasTriedHookThisCast ? 7.0 : 4.8;
            ugFishState.depthMeters -= speedUp * dt;
            if (ugFishState.depthMeters <= 0) {
                ugFishState.depthMeters = 0;
                completeFishingHaul();
            }
        }
        updateUnderwaterHud();
    }

    // Update posisi ikan berenang
    ugFishState.fishes.forEach(f => {
        f.xRatio += f.speedX * dt;
        f.wobblePhase += dt * 4;

        if (f.xRatio > 0.94) { f.xRatio = 0.94; f.speedX = -Math.abs(f.speedX); f.dir = -1; }
        if (f.xRatio < 0.06) { f.xRatio = 0.06; f.speedX = Math.abs(f.speedX); f.dir = 1; }
    });

    // Update posisi ubur-ubur listrik berenang & berdenyut
    ugFishState.jellyfishes.forEach(j => {
        j.xRatio += j.speedX * dt;
        j.pulsePhase += dt * 3.2;
        j.depthM = j.baseDepthM + Math.sin(j.pulsePhase) * 0.9;

        if (j.xRatio > 0.92) { j.xRatio = 0.92; j.speedX = -Math.abs(j.speedX); }
        if (j.xRatio < 0.08) { j.xRatio = 0.08; j.speedX = Math.abs(j.speedX); }
    });

    // Update gelembung
    ugFishState.bubbles.forEach(b => {
        b.yOffset -= b.speed * dt;
        if (b.yOffset < 0) b.yOffset = H;
    });

    // ==========================================
    // RENDER VISUAL BAWAH LAUT
    // ==========================================
    const pxPerMeter = 42;
    const hookScreenY = H * 0.52;
    const waterSurfaceY = hookScreenY - (ugFishState.depthMeters * pxPerMeter);
    const seaFloorY = waterSurfaceY + (ugFishState.maxDepthMeters * pxPerMeter) + 28;

    const depthRatio = Math.min(1, ugFishState.depthMeters / ugFishState.maxDepthMeters);
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, depthRatio > 0.5 ? '#0c4a6e' : '#0284c7');
    bgGrad.addColorStop(1, depthRatio > 0.5 ? '#082f49' : '#0369a1');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Langit, pulau & perahu nelayan di permukaan
    if (waterSurfaceY > -40) {
        const skyH = Math.max(0, waterSurfaceY);
        const skyGrad = ctx.createLinearGradient(0, 0, 0, skyH);
        skyGrad.addColorStop(0, '#7dd3fc');
        skyGrad.addColorStop(1, '#e0f2fe');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, W, skyH);

        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(W * 0.78, waterSurfaceY + 8, 95, Math.PI, 0);
        ctx.fill();

        const boatX = W * 0.36;
        const boatY = waterSurfaceY - 8 + Math.sin(ugFishState.wavePhase) * 3;
        ctx.save();
        ctx.translate(boatX, boatY);
        ctx.fillStyle = '#9a3412';
        ctx.beginPath();
        ctx.moveTo(-68, -14);
        ctx.lineTo(68, -14);
        ctx.lineTo(48, 14);
        ctx.lineTo(-48, 14);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-28, -36, 36, 22);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-32, -40, 44, 5);
        ctx.font = '22px sans-serif';
        ctx.fillText('🧍‍♂️', 12, -16);
        ctx.restore();

        ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
        ctx.beginPath();
        ctx.moveTo(0, waterSurfaceY);
        for (let x = 0; x <= W; x += 20) {
            ctx.lineTo(x, waterSurfaceY + Math.sin(x * 0.03 + ugFishState.wavePhase) * 4);
        }
        ctx.lineTo(W, waterSurfaceY + 12);
        ctx.lineTo(0, waterSurfaceY + 12);
        ctx.closePath();
        ctx.fill();
    }

    // Gelembung udara
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ugFishState.bubbles.forEach(b => {
        const bx = b.xRatio * W;
        const by = b.yOffset;
        if (by > waterSurfaceY + 10) {
            ctx.beginPath();
            ctx.arc(bx, by, b.radius, 0, Math.PI * 2);
            ctx.fill();
        }
    });

    // Dasar laut & terumbu karang
    if (seaFloorY < H + 80) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(0, seaFloorY, W, H - seaFloorY + 50);
        ctx.fillStyle = '#334155';
        ctx.fillRect(0, seaFloorY, W, 14);

        ugFishState.corals.forEach(c => {
            const cx = c.xRatio * W;
            const cy = seaFloorY;
            ctx.fillStyle = c.color;
            ctx.beginPath();
            ctx.roundRect(cx - c.width / 2, cy - c.height, c.width, c.height, 8);
            ctx.fill();
        });
    }

    // Tali pancing & mata kail
    const hookX = ugFishState.hookXRatio * W;
    const rodTipX = W * 0.48;
    const rodTipY = Math.max(-20, waterSurfaceY - 34);

    ctx.strokeStyle = ugFishState.shockTimer > 0 ? '#facc15' : 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = ugFishState.shockTimer > 0 ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(rodTipX, rodTipY);
    ctx.lineTo(hookX, hookScreenY);
    ctx.stroke();

    // Kail aktif menangkap 1 ikan hanya saat phase === 'reeling' & belum mencoba menangkap ikan pada tarikan ini
    const isHookActive = (ugFishState.phase === 'reeling') && !ugFishState.hasTriedHookThisCast && (ugFishState.hookedList.length < HOOK_MAX_SLOTS);
    const glowGrad = ctx.createRadialGradient(hookX, hookScreenY, 4, hookX, hookScreenY, isHookActive ? 40 : 24);
    glowGrad.addColorStop(0, isHookActive ? 'rgba(74, 222, 128, 0.55)' : 'rgba(148, 163, 184, 0.25)');
    glowGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(hookX, hookScreenY, isHookActive ? 40 : 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = isHookActive ? '#86efac' : '#cbd5e1';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(hookX, hookScreenY + 4, 8, 0, Math.PI, false);
    ctx.stroke();

    // Gambar 1 ikan yang tersangkut di kail
    if (ugFishState.hookedList.length > 0) {
        const hSpec = ugFishState.hookedList[0];
        ctx.font = `${hSpec.size + 4}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(hSpec.icon, hookX, hookScreenY + 14);
    }

    // Render Ubur-ubur Listrik (🪼)
    // Aman / kebal saat fase 'reeling' (tarik menarik)
    const canBeShocked = (ugFishState.phase === 'dropping' || ugFishState.phase === 'bottom') && ugFishState.shockTimer <= 0;

    for (let j = ugFishState.jellyfishes.length - 1; j >= 0; j--) {
        const jf = ugFishState.jellyfishes[j];
        const jx = jf.xRatio * W;
        const jy = waterSurfaceY + (jf.depthM * pxPerMeter);

        if (jy > waterSurfaceY + 8 && jy < H + 40) {
            const pulseR = 24 + Math.sin(jf.pulsePhase * 2) * 5;
            const jGlow = ctx.createRadialGradient(jx, jy, 4, jx, jy, pulseR);
            jGlow.addColorStop(0, 'rgba(192, 132, 252, 0.55)');
            jGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.fillStyle = jGlow;
            ctx.beginPath();
            ctx.arc(jx, jy, pulseR, 0, Math.PI * 2);
            ctx.fill();

            ctx.font = '28px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🪼', jx, jy);
        }

        if (canBeShocked) {
            const distJ = Math.hypot(jx - hookX, jy - hookScreenY);
            if (distJ < jf.radius + 10) {
                triggerJellyfishShock(j);
                break;
            }
        }
    }

    // Gambar ikan berenang & cek tabrakan HANYA saat tombol TARIK sudah ditekan (phase === 'reeling')
    const profile = getFishingProfile();

    for (let i = ugFishState.fishes.length - 1; i >= 0; i--) {
        const f = ugFishState.fishes[i];
        const fx = f.xRatio * W;
        const fy = waterSurfaceY + (f.depthM * pxPerMeter) + Math.sin(f.wobblePhase) * 4;

        if (fy > waterSurfaceY + 8 && fy < H + 40) {
            ctx.save();
            ctx.translate(fx, fy);
            if (f.dir > 0) ctx.scale(-1, 1);
            ctx.font = `${f.species.size}px sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(f.species.icon, 0, 0);
            ctx.restore();
        }

        if (isHookActive) {
            const dist = Math.hypot(fx - hookX, fy - hookScreenY);
            if (dist < (f.species.size * 0.75 + 14)) {
                ugFishState.hasTriedHookThisCast = true;

                if (isEasyLowLevelCatch(f.species)) {
                    ugFishState.hookedList.push(f.species);
                    ugFishState.lastCaughtSpecies = f.species;
                    ugFishState.lastCatchDepth = ugFishState.depthMeters;
                    ugFishState.fishes.splice(i, 1);
                    showFishingBanner(`🎉 Dapat ${f.species.name}! Menarik ke perahu...`, 2.0);
                    updateUnderwaterHud();
                } else {
                    startFishFightMiniGame(f, profile.rodLevel);
                }
                break;
            }
        }
    }

    // Kilatan layar saat tersengat ubur-ubur
    if (ugFishState.shockTimer > 0) {
        ctx.fillStyle = `rgba(250, 204, 21, ${Math.min(0.45, ugFishState.shockTimer)})`;
        ctx.fillRect(0, 0, W, H);
    }

    // Banner informasi di tengah atas
    if (ugFishState.bannerTimer > 0 && ugFishState.bannerText) {
        ctx.save();
        ctx.font = 'bold 12px Fredoka, sans-serif';
        const tw = ctx.measureText(ugFishState.bannerText).width;
        const bw = tw + 24;
        const bh = 26;
        const bx = (W - bw) / 2;
        const by = 68;

        ctx.fillStyle = 'rgba(254, 243, 199, 0.95)';
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#451a03';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ugFishState.bannerText, W / 2, by + bh / 2);
        ctx.restore();
    }

    ugFishAnimId = requestAnimationFrame(underwaterFishingLoop);
}
