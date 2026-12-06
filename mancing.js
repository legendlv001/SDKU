// ==========================================
// MINI-GAME MEMANCING INTERAKTIF BAWAH LAUT (mancing.js)
// - Kail hanya menangkap ikan saat tombol TARIK ditekan
// - Maksimal 1 ikan per tarikan, diam saat menyentuh dasar
// - Peluang tangkap tergantung Level Pancing vs Ukuran Ikan (Tanpa Tap-Tap)
// ==========================================

const HOOK_MAX_SLOTS = 1;

let ugFishAnimId = null;
let ugFishLastTime = 0;

const ugFishState = {
    active: false,
    phase: 'ready', // 'ready' | 'dropping' | 'bottom' | 'reeling' | 'summary'
    depthMeters: 0,
    maxDepthMeters: 25,
    hookXRatio: 0.5, // 0.08 - 0.92
    joyInputX: 0,    // -1 to 1
    hookedList: [],  // Maksimal 1 ikan per tarikan
    fishes: [],      // Gerombolan ikan berenang di laut
    corals: [],      // Dekorasi terumbu karang
    bubbles: [],     // Gelembung udara bawah air
    bannerText: '',
    bannerTimer: 0,
    wavePhase: 0
};

function stopUnderwaterFishingLoop() {
    ugFishState.active = false;
    if (ugFishAnimId) {
        cancelAnimationFrame(ugFishAnimId);
        ugFishAnimId = null;
    }
}

// Hitung peluang berhasil menangkap ikan (0.10 - 0.96) berdasarkan Level Pancing vs Level Ikan
function calculateCatchSuccessChance(rodLevel, fishSpecies) {
    const reqLv = Number(fishSpecies.minRodLv) || 0;
    const diff = rodLevel - reqLv;

    if (diff >= 3) return 0.96; // Pancing jauh lebih tinggi -> hampir pasti dapat
    if (diff === 2) return 0.90;
    if (diff === 1) return 0.84;
    if (diff === 0) return 0.75; // Level pancing pas dengan syarat ikan
    if (diff === -1) return 0.42; // Ikan 1 tingkat lebih besar dari pancing
    if (diff === -2) return 0.25; // Ikan 2 tingkat lebih besar
    if (diff === -3) return 0.16;
    return 0.10; // Ikan raksasa/legendaris dipancing dengan pancing level kecil -> peluang sangat kecil
}

function spawnUnderwaterEcosystem(rodLevel, maxDepth) {
    ugFishState.fishes = [];
    ugFishState.corals = [];
    ugFishState.bubbles = [];

    const catalog = (typeof PANTAI_FISH_CATALOG !== 'undefined') ? PANTAI_FISH_CATALOG : [];
    if (catalog.length === 0) return;

    // Semua ikan bisa muncul sesuai kedalaman (ikan besar bisa ditemui, tapi peluang dapatnya kecil jika lv pancing kecil)
    const totalFishes = 48;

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
            wobblePhase: Math.random() * Math.PI * 2,
            cooldown: 0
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

    if (modalTitle) modalTitle.innerHTML = `🎣 Dermaga Memancing Pantai`;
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
    ugFishState.hookedList = [];
    ugFishState.bannerText = 'Tekan tombol Mancing untuk menurunkan kail ke laut!';
    ugFishState.bannerTimer = 999;

    spawnUnderwaterEcosystem(profile.rodLevel, maxDepth);

    if (modalContent) {
        modalContent.innerHTML = `
            <div id="ugFishingContainer" class="relative w-full h-full overflow-hidden select-none bg-sky-950">
                <canvas id="ugFishingCanvas" class="block w-full h-full"></canvas>

                <!-- HUD KIRI ATAS: TAS IKAN, KAIL & NYAWA -->
                <div class="absolute top-2.5 left-2.5 z-20 flex flex-col gap-1.5 pointer-events-none">
                    <div class="bg-amber-100/95 border-2 border-amber-800 rounded-xl px-2.5 py-1.5 shadow-md text-slate-900">
                        <div class="flex items-center justify-between gap-2 text-[10px] font-extrabold">
                            <span id="ugHudBagLabel">Tas Ikan ${totalFish}/${maxCap}</span>
                            <span class="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px]">Pancing Lv.${profile.rodLevel} (${maxDepth}m)</span>
                        </div>
                        <div id="ugHudBagDots" class="flex items-center gap-1 mt-1"></div>
                    </div>

                    <div class="bg-amber-100/95 border-2 border-amber-800 rounded-xl px-2.5 py-1.5 shadow-md text-slate-900">
                        <div class="flex items-center justify-between gap-2 text-[10px] font-extrabold">
                            <span id="ugHudHookLabel">Kail 0/${HOOK_MAX_SLOTS}</span>
                            <span id="ugHudLivesLabel">${renderLivesHearts(profile.lives)}</span>
                        </div>
                        <div id="ugHudHookDots" class="flex items-center gap-1 mt-1"></div>
                    </div>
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

                <!-- HUD KANAN ATAS: TOMBOL PASAR IKAN & KELUAR -->
                <div class="absolute top-2.5 right-2.5 z-20 flex items-center gap-1.5">
                    <button type="button" onclick="openFishShopModal()" class="px-2.5 py-1.5 bg-amber-400 hover:bg-amber-300 active:scale-95 text-slate-950 font-extrabold rounded-xl text-[11px] border-2 border-amber-700 shadow-md cursor-pointer">
                        🏪 Pasar Ikan
                    </button>
                    <button type="button" onclick="closeFishingModal()" class="w-8 h-8 bg-rose-600 hover:bg-rose-500 active:scale-95 text-white font-extrabold rounded-xl text-sm border-2 border-rose-900 shadow-md flex items-center justify-center cursor-pointer">
                        ✕
                    </button>
                </div>

                <!-- JOYSTICK KIRI BAWAH (UNTUK MENGGERAKKAN KAIL KIRI-KANAN) -->
                <div id="ugFishJoystick" class="absolute bottom-5 left-5 z-20 w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-white/15 border-2 border-white/50 backdrop-blur-xs flex items-center justify-center touch-none cursor-pointer">
                    <div id="ugFishJoyKnob" class="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-amber-100/90 border-2 border-amber-700 shadow-lg pointer-events-none transition-transform duration-75"></div>
                </div>

                <!-- TOMBOL AKSI KANAN BAWAH (MANCING / TARIK) -->
                <button type="button" id="ugFishActionBtn" onclick="handleUnderwaterActionBtn()" class="absolute bottom-5 right-5 z-20 w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-amber-100 hover:bg-amber-50 active:scale-90 border-4 border-amber-700 shadow-2xl flex flex-col items-center justify-center text-slate-900 cursor-pointer">
                    <span id="ugFishActionIcon" class="text-2xl sm:text-3xl leading-none">🎣</span>
                    <span id="ugFishActionLabel" class="text-[11px] sm:text-xs font-extrabold mt-1">Mancing</span>
                </button>

                <!-- OVERLAY HASIL TANGKAPAN (STRIKE! DAPAT 1 IKAN) -->
                <div id="ugSummaryOverlay" class="hidden absolute inset-0 z-30 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
                    <div class="w-full max-w-sm bg-amber-50 border-4 border-amber-800 rounded-3xl p-4 sm:p-5 shadow-2xl text-slate-900">
                        <h3 id="ugSummaryTitle" class="text-base sm:text-lg font-extrabold text-center text-amber-950 mb-3">
                            Strike! Dapat 1 Ikan
                        </h3>
                        <div id="ugSummaryList" class="space-y-2 max-h-52 overflow-y-auto pr-1 mb-3"></div>
                        <div id="ugSummaryBagNote" class="text-center text-xs font-bold text-amber-900 mb-3"></div>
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
    if (typeof setPantaiModalFullscreen === 'function') {
        setPantaiModalFullscreen(false);
    }
    if (typeof closeModal === 'function') closeModal();
};

function setupUnderwaterControls() {
    const joy = document.getElementById('ugFishJoystick');
    const knob = document.getElementById('ugFishJoyKnob');
    const canvas = document.getElementById('ugFishingCanvas');
    if (!joy || !knob) return;

    let dragging = false;
    let centerX = 0;
    const maxDist = 34;

    const onStart = (e) => {
        e.preventDefault();
        dragging = true;
        const rect = joy.getBoundingClientRect();
        centerX = rect.left + rect.width / 2;
        onMove(e);
    };

    const onMove = (e) => {
        if (!dragging) return;
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        let dx = clientX - centerX;
        if (dx > maxDist) dx = maxDist;
        if (dx < -maxDist) dx = -maxDist;
        knob.style.transform = `translateX(${dx}px)`;
        ugFishState.joyInputX = dx / maxDist;
    };

    const onEnd = () => {
        if (!dragging) return;
        dragging = false;
        knob.style.transform = `translateX(0px)`;
        ugFishState.joyInputX = 0;
    };

    joy.addEventListener('touchstart', onStart, { passive: false });
    joy.addEventListener('mousedown', onStart);
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('mousemove', onMove);
    window.addEventListener('touchend', onEnd);
    window.addEventListener('mouseup', onEnd);

    if (canvas) {
        const moveHookDirect = (clientX) => {
            if (ugFishState.phase === 'ready' || ugFishState.phase === 'summary') return;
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
    const bagDots = document.getElementById('ugHudBagDots');
    const hookLabel = document.getElementById('ugHudHookLabel');
    const hookDots = document.getElementById('ugHudHookDots');
    const livesLabel = document.getElementById('ugHudLivesLabel');
    const depthText = document.getElementById('ugHudDepthText');
    const depthBar = document.getElementById('ugHudDepthBar');
    const actionBtn = document.getElementById('ugFishActionBtn');
    const actionIcon = document.getElementById('ugFishActionIcon');
    const actionLabel = document.getElementById('ugFishActionLabel');

    if (bagLabel) bagLabel.textContent = `Tas Ikan ${totalBag}/${maxCap}`;
    if (livesLabel) livesLabel.textContent = renderLivesHearts(profile.lives);

    if (bagDots) {
        const showSlots = Math.min(8, maxCap);
        let html = '';
        for (let i = 0; i < showSlots; i++) {
            const filled = i < totalBag;
            html += `<span class="w-3.5 h-3.5 rounded-full border border-amber-800 ${filled ? 'bg-emerald-500' : 'bg-amber-200/70'}"></span>`;
        }
        bagDots.innerHTML = html;
    }

    if (hookLabel) hookLabel.textContent = `Kail ${ugFishState.hookedList.length}/${HOOK_MAX_SLOTS}`;
    if (hookDots) {
        const fishItem = ugFishState.hookedList[0];
        if (fishItem) {
            hookDots.innerHTML = `<span class="w-5 h-5 rounded-full bg-sky-200 border border-amber-800 flex items-center justify-center text-xs">${fishItem.icon}</span>`;
        } else {
            hookDots.innerHTML = `<span class="w-5 h-5 rounded-full bg-amber-200/70 border border-amber-800"></span>`;
        }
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
        } else if (ugFishState.phase === 'reeling') {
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
        spawnUnderwaterEcosystem(profile.rodLevel, ugFishState.maxDepthMeters);
        showFishingBanner('Kail turun ke dalam laut... Tekan TARIK kapan saja untuk mulai menangkap!', 3.2);
        updateUnderwaterHud();

    } else if (ugFishState.phase === 'dropping' || ugFishState.phase === 'bottom') {
        ugFishState.phase = 'reeling';
        showFishingBanner('Kail ditarik! Arahkan kail ke 1 ikan targetmu!', 2.5);
        updateUnderwaterHud();

    } else if (ugFishState.phase === 'reeling') {
        // Mempercepat tarikan kail ke atas
        ugFishState.depthMeters = Math.max(0, ugFishState.depthMeters - 1.8);
    }
};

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

    if (summaryTitle) {
        summaryTitle.textContent = totalSavedCount > 0
            ? `Strike! Dapat ${totalSavedCount} Ikan`
            : 'Kail Kembali Kosong';
    }

    if (summaryList) {
        const entries = Object.values(caughtSummaryMap);
        if (entries.length === 0) {
            summaryList.innerHTML = `<div class="p-3 rounded-xl bg-amber-100 border border-amber-700/40 text-center text-xs text-amber-900">Belum ada ikan yang berhasil ditarik. Tekan <strong>Tarik</strong> lalu arahkan kail ke ikan!</div>`;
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
    updateUnderwaterHud();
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

    // Gerakkan kail kiri-kanan selama berada di dalam air
    if (ugFishState.phase === 'dropping' || ugFishState.phase === 'bottom' || ugFishState.phase === 'reeling') {
        ugFishState.hookXRatio += ugFishState.joyInputX * 0.60 * dt;
        ugFishState.hookXRatio = Math.max(0.08, Math.min(0.92, ugFishState.hookXRatio));

        if (ugFishState.phase === 'dropping') {
            ugFishState.depthMeters += 4.2 * dt;
            if (ugFishState.depthMeters >= ugFishState.maxDepthMeters) {
                ugFishState.depthMeters = ugFishState.maxDepthMeters;
                // Saat menyentuh dasar, kail DIAM menunggu tombol TARIK ditekan!
                ugFishState.phase = 'bottom';
                showFishingBanner('Kail menyentuh dasar laut! Tekan tombol TARIK untuk menarik ke atas!', 999);
            }
        } else if (ugFishState.phase === 'reeling') {
            const speedUp = ugFishState.hookedList.length >= HOOK_MAX_SLOTS ? 6.5 : 4.6;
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
        if (f.cooldown > 0) f.cooldown -= dt;

        if (f.xRatio > 0.94) { f.xRatio = 0.94; f.speedX = -Math.abs(f.speedX); f.dir = -1; }
        if (f.xRatio < 0.06) { f.xRatio = 0.06; f.speedX = Math.abs(f.speedX); f.dir = 1; }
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

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rodTipX, rodTipY);
    ctx.lineTo(hookX, hookScreenY);
    ctx.stroke();

    // Cahaya kail aktif hanya saat phase === 'reeling' (sudah ditekan Tarik)
    const isHookActive = (ugFishState.phase === 'reeling') && (ugFishState.hookedList.length < HOOK_MAX_SLOTS);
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

        // Hanya kena 1 ikan SAAT ditarik (reeling)
        if (isHookActive && f.cooldown <= 0) {
            const dist = Math.hypot(fx - hookX, fy - hookScreenY);
            if (dist < (f.species.size * 0.75 + 14)) {
                const successChance = calculateCatchSuccessChance(profile.rodLevel, f.species);
                const isCaught = Math.random() <= successChance;

                if (isCaught) {
                    ugFishState.hookedList.push(f.species);
                    ugFishState.fishes.splice(i, 1);
                    showFishingBanner(`🎉 ${f.species.name} tersangkut! Menarik ke perahu...`, 2.2);
                } else {
                    // Ikan lepas karena level pancing kurang tinggi / kurang beruntung
                    f.cooldown = 3.0;
                    profile.lives = Math.max(0, profile.lives - 1);
                    saveFishingProfile(profile, true);
                    showFishingBanner(`💨 ${f.species.name} lepas! (Pancing Lv.${profile.rodLevel} kurang kuat, -1 Nyawa)`, 2.6);
                }
                updateUnderwaterHud();
                break;
            }
        }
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
