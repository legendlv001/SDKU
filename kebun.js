// kebun_2.js - Modul Mini-Game KebunKu 3D (Real-time HP, Awan 3D, Tekstur Kayu & Auto-Save localStorage)

const KebunKu3D = {
    STORAGE_KEY: 'kebunku_3d_save_v1',
    container: null,
    scene: null,
    camera: null,
    renderer: null,
    raycaster: null,
    mouse: null,
    animationId: null,
    isLoadingThree: false,
    onExit: null,
    hemiLight: null,
    dirLight: null,
    starsPoints: null,
    firefliesGroup: null,
    cloudsGroup: null,
    sunMesh: null,
    moonMesh: null,
    lastTimeUpdate: 0,
    adminMode: false,
    hiddenTapCount: 0,
    lastHiddenTapTime: 0,
    // Variabel Orbit Kamera 360°
    orbitYaw: 0,
    orbitPitch: 0.38,
    orbitDist: 15.8,
    isOrbitDragging: false,
    lastDragX: 0,
    lastDragY: 0,
    dragMoved: false,
    origViewportContent: null,

    // ============================================================
    // DATA TANAMAN & KONFIGURASI GAME (SATUAN JAM REAL-TIME)
    // ============================================================
    MAX_POTS: 25,
    POT_PRICE: 5,
    FERT_PRICE: 2,

    CROPS: {
        wortel: { id: 'wortel', name: 'Wortel', icon: '🥕', color: 0xF97316, growHours: 2, seedPrice: 2, sellPrice: 5 },
        sawi:   { id: 'sawi',   name: 'Sawi',   icon: '🥬', color: 0x22C55E, growHours: 3, seedPrice: 2, sellPrice: 6 },
        tomat:  { id: 'tomat',  name: 'Tomat',  icon: '🍅', color: 0xEF4444, growHours: 4, seedPrice: 3, sellPrice: 8 }
    },

    state: null,
    slotMeshes: [],
    plantGroups: [],
    soilMeshes: [],
    toastTimer: null,

    initState() {
        this.state = {
            money: 10,
            fertilizer: 3,
            unlockedPots: 2,
            selectedTool: 'water',
            seeds: { wortel: 2, tomat: 1, sawi: 1 },
            harvest: { wortel: 0, tomat: 0, sawi: 0 },
            slots: Array.from({ length: this.MAX_POTS }, () => ({
                crop: null,
                plantedAt: null,
                boostMs: 0,
                wateredToday: false,
                wilted: false
            }))
        };
    },

    // ============================================================
    // SIMPAN & MUAT PROGRES (LOCALSTORAGE)
    // ============================================================
    saveState() {
        if (!this.state) return;
        try {
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify({
                money: this.state.money,
                fertilizer: this.state.fertilizer,
                unlockedPots: this.state.unlockedPots,
                seeds: this.state.seeds,
                harvest: this.state.harvest,
                slots: this.state.slots,
                adminMode: this.adminMode,
                savedAt: Date.now()
            }));
        } catch (e) {}
    },

    loadState() {
        try {
            const raw = localStorage.getItem(this.STORAGE_KEY);
            if (!raw) return false;
            const data = JSON.parse(raw);
            if (!data || typeof data !== 'object') return false;
            this.initState();
            if (typeof data.money === 'number') this.state.money = data.money;
            if (typeof data.fertilizer === 'number') this.state.fertilizer = data.fertilizer;
            if (typeof data.unlockedPots === 'number') this.state.unlockedPots = data.unlockedPots;
            if (data.seeds && typeof data.seeds === 'object') this.state.seeds = { ...this.state.seeds, ...data.seeds };
            if (data.harvest && typeof data.harvest === 'object') this.state.harvest = { ...this.state.harvest, ...data.harvest };
            if (Array.isArray(data.slots) && data.slots.length === this.MAX_POTS) this.state.slots = data.slots;
            if (typeof data.adminMode === 'boolean') this.adminMode = data.adminMode;
            return true;
        } catch (e) {
            return false;
        }
    },

    // ============================================================
    // SISTEM WAKTU REAL-TIME HP
    // ============================================================
    getTimeInfo() {
        const now = new Date();
        const hour = now.getHours() + now.getMinutes() / 60;
        const clockStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        let phase = 'Siang', icon = '☀️', isNight = false;
        if (hour >= 5 && hour < 10) { phase = 'Pagi'; icon = '🌅'; }
        else if (hour >= 10 && hour < 15.5) { phase = 'Siang'; icon = '☀️'; }
        else if (hour >= 15.5 && hour < 18.5) { phase = 'Sore'; icon = '🌇'; }
        else { phase = 'Malam'; icon = '🌙'; isNight = true; }
        return { hour, clockStr, phase, icon, isNight };
    },

    getSlotGrowth(slot) {
        if (!slot.crop || !slot.plantedAt) return { ratio: 0, remainingMs: 0, ready: false };
        const crop = this.CROPS[slot.crop];
        const totalMs = crop.growHours * 3600 * 1000;
        const elapsed = (Date.now() - slot.plantedAt) + (slot.boostMs || 0);
        const remainingMs = Math.max(0, totalMs - elapsed);
        return { ratio: Math.min(1, elapsed / totalMs), remainingMs, ready: remainingMs <= 0 };
    },

    formatRemaining(ms) {
        const sec = Math.max(0, Math.floor(ms / 1000));
        const h = Math.floor(sec / 3600);
        const m = Math.floor((sec % 3600) / 60);
        const s = sec % 60;
        if (h > 0) return `${h}j ${m}m`;
        return `${m}m ${String(s).padStart(2, '0')}d`;
    },

    updateAtmosphereByTime() {
        const info = this.getTimeInfo();
        if (!this.container || !this.hemiLight || !this.dirLight) return;

        if (info.phase === 'Pagi') {
            this.container.style.background = 'linear-gradient(180deg, #3b82f6 0%, #93c5fd 48%, #fed7aa 100%)';
        } else if (info.phase === 'Siang') {
            this.container.style.background = 'linear-gradient(180deg, #0284c7 0%, #38bdf8 52%, #bae6fd 100%)';
        } else if (info.phase === 'Sore') {
            this.container.style.background = 'linear-gradient(180deg, #4338ca 0%, #ea580c 48%, #fde047 100%)';
        } else {
            this.container.style.background = 'linear-gradient(180deg, #020617 0%, #0f172a 55%, #1e293b 100%)';
        }

        if (this.scene) {
            const fogColor = info.phase === 'Pagi' ? 0xfed7aa :
                             info.phase === 'Siang' ? 0xbae6fd :
                             info.phase === 'Sore' ? 0xfdba74 : 0x0f172a;
            if (!this.scene.fog) this.scene.fog = new THREE.FogExp2(fogColor, 0.016);
            else this.scene.fog.color.setHex(fogColor);
        }

        if (info.phase === 'Pagi') {
            this.hemiLight.color.setHex(0xfff7ed);
            this.hemiLight.groundColor.setHex(0x2e7d32);
            this.hemiLight.intensity = 0.62;
            this.dirLight.color.setHex(0xffedd5);
            this.dirLight.intensity = 0.72;
            this.dirLight.position.set(-10, 14, 10);
        } else if (info.phase === 'Siang') {
            this.hemiLight.color.setHex(0xffffff);
            this.hemiLight.groundColor.setHex(0x2e7d32);
            this.hemiLight.intensity = 0.65;
            this.dirLight.color.setHex(0xfffbeb);
            this.dirLight.intensity = 0.78;
            this.dirLight.position.set(8, 18, 10);
        } else if (info.phase === 'Sore') {
            this.hemiLight.color.setHex(0xfed7aa);
            this.hemiLight.groundColor.setHex(0x3f6212);
            this.hemiLight.intensity = 0.55;
            this.dirLight.color.setHex(0xfb923c);
            this.dirLight.intensity = 0.7;
            this.dirLight.position.set(12, 9, 8);
        } else {
            this.hemiLight.color.setHex(0x94a3b8);
            this.hemiLight.groundColor.setHex(0x064e3b);
            this.hemiLight.intensity = 0.35;
            this.dirLight.color.setHex(0xcbd5e1);
            this.dirLight.intensity = 0.42;
            this.dirLight.position.set(-8, 16, -6);
        }

        if (this.sunMesh) this.sunMesh.visible = !info.isNight;
        if (this.moonMesh) this.moonMesh.visible = info.isNight;
        if (this.starsPoints) this.starsPoints.visible = info.isNight;
        if (this.firefliesGroup) this.firefliesGroup.visible = info.isNight;

        const iconEl = this.container.querySelector('#kb-ui-time-icon');
        const clockEl = this.container.querySelector('#kb-ui-clock');
        const phaseEl = this.container.querySelector('#kb-ui-time-phase');
        if (iconEl) iconEl.innerText = info.icon;
        if (clockEl) clockEl.innerText = info.clockStr;
        if (phaseEl) phaseEl.innerText = info.phase;
    },

    loadThreeJS() {
        return new Promise((resolve, reject) => {
            if (typeof THREE !== 'undefined') return resolve();
            const script = document.createElement('script');
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
            script.async = true;
            script.onload = () => resolve();
            script.onerror = () => reject(new Error('Gagal memuat Three.js. Periksa koneksi internet.'));
            document.head.appendChild(script);
        });
    },

    async start(options = {}) {
        if (this.container || this.isLoadingThree) return;
        this.onExit = options.onExit || null;

        if (typeof THREE === 'undefined') {
            this.isLoadingThree = true;
            try {
                await this.loadThreeJS();
            } catch (err) {
                alert(err.message);
                this.isLoadingThree = false;
                return;
            }
            this.isLoadingThree = false;
        }

        if (!this.state) {
            const loaded = this.loadState();
            if (!loaded) this.initState();
        }
        this.slotMeshes = [];
        this.plantGroups = [];
        this.soilMeshes = [];

        // Blokir zoom 2 jari di tingkat dokumen/body selama game aktif
        const meta = document.querySelector('meta[name="viewport"]');
        if (meta) {
            this.origViewportContent = meta.getAttribute('content');
            meta.setAttribute('content', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no');
        }
        this._origBodyTouchAction = document.body.style.touchAction;
        this._origHtmlTouchAction = document.documentElement.style.touchAction;
        document.body.style.touchAction = 'none';
        document.documentElement.style.touchAction = 'none';

        this._onGlobalTouchBlock = (e) => {
            if (e.touches && e.touches.length > 1) e.preventDefault();
        };
        this._onGestureBlock = (e) => e.preventDefault();
        this._onWheelBlock = (e) => { if (e.ctrlKey) e.preventDefault(); };
        document.addEventListener('touchstart', this._onGlobalTouchBlock, { passive: false });
        document.addEventListener('touchmove', this._onGlobalTouchBlock, { passive: false });
        document.addEventListener('gesturestart', this._onGestureBlock, { passive: false });
        document.addEventListener('wheel', this._onWheelBlock, { passive: false });

        this._onBeforeUnload = () => this.saveState();
        window.addEventListener('beforeunload', this._onBeforeUnload);

        this.buildUI();
        this.init3D();
        this.updateAtmosphereByTime();
        this.selectTool('water');
    },

    stop() {
        this.saveState();
        if (this.animationId) { cancelAnimationFrame(this.animationId); this.animationId = null; }
        window.removeEventListener('resize', this._onResize);
        window.removeEventListener('beforeunload', this._onBeforeUnload);
        if (this.origViewportContent) {
            const meta = document.querySelector('meta[name="viewport"]');
            if (meta) meta.setAttribute('content', this.origViewportContent);
            this.origViewportContent = null;
        }
        document.body.style.touchAction = this._origBodyTouchAction || '';
        document.documentElement.style.touchAction = this._origHtmlTouchAction || '';
        if (this._onGlobalTouchBlock) {
            document.removeEventListener('touchstart', this._onGlobalTouchBlock);
            document.removeEventListener('touchmove', this._onGlobalTouchBlock);
            document.removeEventListener('gesturestart', this._onGestureBlock);
            document.removeEventListener('wheel', this._onWheelBlock);
        }
        if (this.renderer && this.renderer.domElement) {
            const dom = this.renderer.domElement;
            dom.removeEventListener('pointerdown', this._onPointerDown);
            dom.removeEventListener('pointermove', this._onPointerMove);
            dom.removeEventListener('pointerup', this._onPointerUp);
            dom.removeEventListener('pointercancel', this._onPointerUp);
            dom.removeEventListener('touchstart', this._onTouchBlock);
            dom.removeEventListener('touchmove', this._onTouchBlock);
            this.renderer.dispose();
            this.renderer = null;
        }
        if (this.container) { this.container.remove(); this.container = null; }
        if (this.onExit) this.onExit();
    },

    buildUI() {
        const styleId = 'kebunku-3d-style';
        if (!document.getElementById(styleId)) {
            const style = document.createElement('style');
            style.id = styleId;
            style.textContent = `
                .kebun-tool-btn.active { outline: 3px solid #facc15; transform: scale(1.06); background: #065f46 !important; }
                .kebun-harvest-popup {
                    position: fixed; transform: translate(-50%, -100%);
                    padding: 4px 9px; border-radius: 999px; font-weight: 800; font-size: 11px;
                    color: #0f172a; border: 2px solid #fff; box-shadow: 0 4px 10px rgba(0,0,0,0.35);
                    cursor: pointer; z-index: 10002; white-space: nowrap; pointer-events: auto;
                }
            `;
            document.head.appendChild(style);
        }

        this.container = document.createElement('div');
        this.container.id = 'kebunku-3d-overlay';
        this.container.style.cssText = 'position:fixed;inset:0;z-index:10000;background:linear-gradient(180deg,#0284c7 0%,#38bdf8 52%,#bae6fd 100%);overflow:hidden;font-family:"Fredoka","Segoe UI",sans-serif;user-select:none;-webkit-user-select:none;touch-action:none;transition:background 1s ease;';

        this.container.innerHTML = `
            <div id="kb-canvas-container" style="position:fixed;inset:0;z-index:10000;touch-action:none;"></div>
            <div id="kb-harvest-popups" style="position:fixed;inset:0;pointer-events:none;z-index:10001;touch-action:none;"></div>

            <!-- Tombol Hidden Admin di Pojok Kiri Atas (Tap 5x) -->
            <div id="kb-hidden-admin-trigger" style="position:fixed;top:0;left:0;width:80px;height:80px;z-index:10060;cursor:pointer;touch-action:manipulation;pointer-events:auto;"></div>

            <!-- HUD Atas -->
            <div style="position:fixed;top:12px;left:12px;right:12px;display:flex;justify-content:space-between;align-items:center;gap:8px;z-index:10003;pointer-events:none;flex-wrap:wrap;touch-action:none;">
                <div style="display:flex;align-items:center;gap:6px;pointer-events:auto;flex-wrap:wrap;">
                    <div style="background:rgba(15,23,42,0.88);color:#facc15;border:2px solid #facc15;border-radius:14px;padding:6px 12px;font-weight:800;font-size:13px;">
                        💰 <span id="kb-ui-money">10</span>
                    </div>
                    <div style="background:rgba(15,23,42,0.88);color:#86efac;border:2px solid #22c55e;border-radius:14px;padding:6px 12px;font-weight:800;font-size:13px;">
                        🧪 <span id="kb-ui-fert">3</span>
                    </div>
                    <div style="background:rgba(15,23,42,0.88);color:#fff;border:2px solid #38bdf8;border-radius:14px;padding:5px 11px;display:flex;align-items:center;gap:6px;font-weight:800;font-size:12px;">
                        <span id="kb-ui-time-icon" style="font-size:15px;">☀️</span>
                        <div style="display:flex;flex-direction:column;line-height:1.1;">
                            <span id="kb-ui-clock" style="font-family:monospace;font-size:11px;">12:00</span>
                            <span id="kb-ui-time-phase" style="font-size:9px;color:#cbd5e1;">Siang</span>
                        </div>
                    </div>
                </div>
                <div style="display:flex;align-items:center;gap:6px;pointer-events:auto;">
                    <button id="kb-btn-help" style="background:rgba(15,23,42,0.88);color:#fff;border:2px solid #94a3b8;border-radius:12px;padding:6px 10px;font-weight:700;font-size:12px;cursor:pointer;">❓</button>
                    <button id="kb-btn-exit" style="background:#ef4444;color:#fff;border:2px solid #fff;border-radius:12px;padding:6px 12px;font-weight:800;font-size:12px;cursor:pointer;box-shadow:0 3px 8px rgba(0,0,0,0.3);">Keluar</button>
                </div>
            </div>

            <!-- Toast -->
            <div id="kb-toast" style="display:none;position:fixed;top:64px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,0.92);color:#fde047;border:2px solid #facc15;padding:7px 16px;border-radius:999px;font-weight:700;font-size:12px;z-index:10010;text-align:center;max-width:88%;"></div>

            <!-- Toolbar Bawah -->
            <div style="position:fixed;bottom:14px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:8px;background:rgba(15,23,42,0.86);padding:8px 12px;border-radius:20px;border:2px solid rgba(255,255,255,0.25);z-index:10003;backdrop-filter:blur(6px);">
                <button id="kb-btn-tool-water" class="kebun-tool-btn" style="background:#0284c7;color:#fff;border:2px solid #fff;border-radius:14px;padding:8px 12px;font-weight:800;font-size:12px;cursor:pointer;">💧 Siram</button>
                <button id="kb-btn-tool-fert" class="kebun-tool-btn" style="background:#16a34a;color:#fff;border:2px solid #fff;border-radius:14px;padding:8px 12px;font-weight:800;font-size:12px;cursor:pointer;">🧪 Pupuk</button>
                <button id="kb-btn-basket" style="background:#d97706;color:#fff;border:2px solid #fff;border-radius:14px;padding:8px 12px;font-weight:800;font-size:12px;cursor:pointer;">🧺 Keranjang</button>
                <button id="kb-btn-shop" style="background:#4f46e5;color:#fff;border:2px solid #fff;border-radius:14px;padding:8px 12px;font-weight:800;font-size:12px;cursor:pointer;">🏪 Toko</button>
            </div>

            <!-- Modal Keranjang -->
            <div id="kb-modal-basket" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.65);z-index:10006;align-items:center;justify-content:center;padding:12px;">
                <div style="background:#fffbeb;color:#451a03;border:3px solid #d97706;border-radius:24px;width:100%;max-width:380px;max-height:85vh;display:flex;flex-direction:column;padding:16px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
                        <h3 style="margin:0;font-size:16px;font-weight:900;">🧺 Keranjang Kebun</h3>
                        <button data-close="kb-modal-basket" style="background:#fef3c7;border:none;border-radius:50%;width:30px;height:30px;font-weight:900;cursor:pointer;">✕</button>
                    </div>
                    <div style="display:flex;gap:8px;margin-bottom:12px;">
                        <button id="kb-tab-seed" style="flex:1;padding:8px;border-radius:12px;font-weight:800;font-size:13px;border:none;cursor:pointer;">Bibit</button>
                        <button id="kb-tab-harvest" style="flex:1;padding:8px;border-radius:12px;font-weight:800;font-size:13px;border:none;cursor:pointer;">Hasil Panen</button>
                    </div>
                    <div id="kb-basket-seed-content" style="overflow-y:auto;display:flex;flex-direction:column;gap:8px;"></div>
                    <div id="kb-basket-harvest-content" style="display:none;overflow-y:auto;flex-direction:column;gap:8px;"></div>
                </div>
            </div>

            <!-- Modal Toko -->
            <div id="kb-modal-shop" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.65);z-index:10006;align-items:center;justify-content:center;padding:12px;">
                <div style="background:#eef2ff;color:#1e1b4b;border:3px solid #4f46e5;border-radius:24px;width:100%;max-width:400px;max-height:85vh;display:flex;flex-direction:column;padding:16px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                        <h3 style="margin:0;font-size:16px;font-weight:900;">🏪 Toko Kebun</h3>
                        <button data-close="kb-modal-shop" style="background:#e0e7ff;border:none;border-radius:50%;width:30px;height:30px;font-weight:900;cursor:pointer;">✕</button>
                    </div>
                    <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:800;margin-bottom:10px;background:#c7d2fe;padding:6px 10px;border-radius:10px;">
                        <span>💰 Uang: <span id="kb-shop-money">10</span></span>
                        <span>🪴 Pot: <span id="kb-shop-pots">2</span>/${this.MAX_POTS}</span>
                    </div>
                    <div id="kb-shop-content" style="overflow-y:auto;display:flex;flex-direction:column;gap:8px;"></div>
                </div>
            </div>

            <!-- Modal Bantuan -->
            <div id="kb-modal-help" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.65);z-index:10006;align-items:center;justify-content:center;padding:12px;">
                <div style="background:#ffffff;color:#0f172a;border:3px solid #22c55e;border-radius:24px;width:100%;max-width:340px;padding:16px;font-size:13px;line-height:1.5;">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                        <h3 style="margin:0;font-size:16px;font-weight:900;">📖 Cara Bermain</h3>
                        <button data-close="kb-modal-help" style="background:#e2e8f0;border:none;border-radius:50%;width:30px;height:30px;font-weight:900;cursor:pointer;">✕</button>
                    </div>
                    <ul style="margin:0;padding-left:18px;">
                        <li>Waktu game mengikuti <b>jam real-time HP</b> (Pagi, Siang, Sore, Malam).</li>
                        <li>Lama tumbuh tiap tanaman berbeda (<b>Wortel 2 jam, Sawi 3 jam, Tomat 4 jam</b>).</li>
                        <li>Geser layar dengan 1 jari untuk memutar meja <b>360°</b>.</li>
                        <li>Gunakan <b>Pupuk</b> untuk mempercepat pertumbuhan <b>+1 jam</b>.</li>
                    </ul>
                </div>
            </div>

            <!-- Modal Kode Rahasia Admin -->
            <div id="kb-modal-admin" style="display:none;position:fixed;inset:0;background:rgba(2,6,23,0.8);backdrop-filter:blur(4px);z-index:10070;align-items:center;justify-content:center;padding:16px;">
                <div style="background:#0f172a;color:#fff;border:2px solid rgba(192,132,252,0.55);border-radius:20px;padding:20px;width:100%;max-width:290px;text-align:center;position:relative;box-shadow:0 12px 32px rgba(0,0,0,0.45);">
                    <button data-close="kb-modal-admin" style="position:absolute;top:10px;right:10px;width:28px;height:28px;border-radius:50%;background:rgba(255,255,255,0.12);border:none;color:#fff;font-weight:800;cursor:pointer;">✕</button>
                    <div style="font-size:28px;margin-bottom:4px;">🛡️</div>
                    <h3 style="margin:0 0 4px 0;font-size:15px;font-weight:800;color:#d8b4fe;">Akses Rahasia</h3>
                    <p style="margin:0 0 12px 0;font-size:11px;color:#cbd5e1;">Masukkan kode untuk Mode Admin (tanaman cepat tumbuh):</p>
                    <input id="kb-admin-code-input" type="password" inputmode="numeric" placeholder="Kode..." style="width:100%;border-radius:10px;background:#1e293b;border:1px solid rgba(255,255,255,0.25);padding:8px;text-align:center;font-size:14px;font-weight:800;color:#fff;outline:none;margin-bottom:12px;">
                    <button id="kb-btn-submit-admin" style="width:100%;background:linear-gradient(180deg,#a855f7,#7e22ce);border:1px solid rgba(216,180,254,0.5);color:#fff;border-radius:10px;padding:9px;font-size:13px;font-weight:800;cursor:pointer;">Konfirmasi</button>
                </div>
            </div>
        `;

        document.body.appendChild(this.container);
        this.bindUIEvents();
    },

    bindUIEvents() {
        const adminTrigger = this.container.querySelector('#kb-hidden-admin-trigger');
        adminTrigger.addEventListener('pointerdown', (e) => {
            e.stopPropagation();
            this.handleHiddenAdminTap();
        });
        this.container.querySelector('#kb-btn-submit-admin').onclick = () => this.submitAdminCode();
        this.container.querySelector('#kb-btn-exit').onclick = () => this.stop();
        this.container.querySelector('#kb-btn-help').onclick = () => this.openModal('kb-modal-help');
        this.container.querySelector('#kb-btn-tool-water').onclick = () => this.selectTool('water');
        this.container.querySelector('#kb-btn-tool-fert').onclick = () => this.selectTool('fertilizer');
        this.container.querySelector('#kb-btn-basket').onclick = () => this.openBasket();
        this.container.querySelector('#kb-btn-shop').onclick = () => this.openShop();
        this.container.querySelector('#kb-tab-seed').onclick = () => this.switchBasketTab('seed');
        this.container.querySelector('#kb-tab-harvest').onclick = () => this.switchBasketTab('harvest');
        this.container.querySelectorAll('[data-close]').forEach(btn => {
            btn.onclick = () => this.closeModal(btn.getAttribute('data-close'));
        });
    },

    showToast(msg) {
        const el = this.container?.querySelector('#kb-toast');
        if (!el) return;
        el.innerText = msg;
        el.style.display = 'block';
        clearTimeout(this.toastTimer);
        this.toastTimer = setTimeout(() => {
            if (el) el.style.display = 'none';
        }, 2300);
    },

    openModal(id) {
        const el = this.container?.querySelector(`#${id}`);
        if (el) el.style.display = 'flex';
    },

    closeModal(id) {
        const el = this.container?.querySelector(`#${id}`);
        if (el) el.style.display = 'none';
    },

    openBasket() {
        this.switchBasketTab('seed');
        this.openModal('kb-modal-basket');
    },

    switchBasketTab(tab) {
        const tabSeed = this.container.querySelector('#kb-tab-seed');
        const tabHarvest = this.container.querySelector('#kb-tab-harvest');
        const seedContent = this.container.querySelector('#kb-basket-seed-content');
        const harvestContent = this.container.querySelector('#kb-basket-harvest-content');

        if (tab === 'seed') {
            tabSeed.style.background = '#d97706'; tabSeed.style.color = '#fff';
            tabHarvest.style.background = '#fef3c7'; tabHarvest.style.color = '#92400e';
            seedContent.style.display = 'flex'; harvestContent.style.display = 'none';
            seedContent.innerHTML = Object.values(this.CROPS).map(c => `
                <div style="background:#fff;border:1px solid #fde68a;border-radius:14px;padding:8px 10px;display:flex;justify-content:space-between;align-items:center;">
                    <div style="display:flex;align-items:center;gap:8px;">
                        <span style="font-size:22px;">${c.icon}</span>
                        <div>
                            <div style="font-weight:800;font-size:13px;">Bibit ${c.name} (${c.growHours}j)</div>
                            <div style="font-size:11px;color:#64748b;">Stok: ${this.state.seeds[c.id]}</div>
                        </div>
                    </div>
                    <button onclick="KebunKu3D.pickSeed('${c.id}')" style="background:#d97706;color:#fff;border:none;border-radius:10px;padding:6px 10px;font-weight:800;font-size:12px;cursor:pointer;opacity:${this.state.seeds[c.id] <= 0 ? 0.4 : 1};">Tanam</button>
                </div>
            `).join('');
        } else {
            tabHarvest.style.background = '#d97706'; tabHarvest.style.color = '#fff';
            tabSeed.style.background = '#fef3c7'; tabSeed.style.color = '#92400e';
            seedContent.style.display = 'none'; harvestContent.style.display = 'flex';
            harvestContent.innerHTML = Object.values(this.CROPS).map(c => `
                <div style="background:#fff;border:1px solid #fde68a;border-radius:14px;padding:8px 10px;display:flex;justify-content:space-between;align-items:center;">
                    <div style="display:flex;align-items:center;gap:8px;">
                        <span style="font-size:22px;">${c.icon}</span>
                        <div>
                            <div style="font-weight:800;font-size:13px;">${c.name}</div>
                            <div style="font-size:11px;color:#64748b;">Harga jual: 💰 ${c.sellPrice}</div>
                        </div>
                    </div>
                    <span style="font-weight:900;font-size:14px;color:#b45309;">x${this.state.harvest[c.id]}</span>
                </div>
            `).join('');
        }
    },

    // ============================================================
    // TEKSTUR PROSEDURAL REALISTIS
    // ============================================================
    createWoodTexture() {
        const c = document.createElement('canvas');
        c.width = 512; c.height = 512;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#c4a484';
        ctx.fillRect(0, 0, 512, 512);
        for (let y = 0; y < 512; y += 64) {
            ctx.fillStyle = (y / 64) % 2 === 0 ? 'rgba(92,64,51,0.18)' : 'rgba(255,245,230,0.08)';
            ctx.fillRect(0, y, 512, 64);
            ctx.strokeStyle = 'rgba(65,42,25,0.45)';
            ctx.lineWidth = 3;
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
        }
        for (let i = 0; i < 800; i++) {
            const x = Math.random() * 512;
            const y = Math.random() * 512;
            ctx.strokeStyle = `rgba(75,48,26,${0.12 + Math.random() * 0.16})`;
            ctx.lineWidth = 1 + Math.random() * 2;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.quadraticCurveTo(x + 40, y + (Math.random() - 0.5) * 6, x + 80, y);
            ctx.stroke();
        }
        const tex = new THREE.CanvasTexture(c);
        tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
        return tex;
    },

    createTerracottaTexture() {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#b45309';
        ctx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 2200; i++) {
            ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,220,180,0.12)' : 'rgba(80,30,10,0.14)';
            ctx.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 3, 2 + Math.random() * 3);
        }
        return new THREE.CanvasTexture(c);
    },

    createSoilTexture(wet = false) {
        const c = document.createElement('canvas');
        c.width = 256; c.height = 256;
        const ctx = c.getContext('2d');
        ctx.fillStyle = wet ? '#3e2723' : '#8b5a2b';
        ctx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 1600; i++) {
            ctx.fillStyle = wet
                ? (Math.random() > 0.5 ? 'rgba(20,10,5,0.45)' : 'rgba(90,60,40,0.25)')
                : (Math.random() > 0.5 ? 'rgba(180,140,95,0.3)' : 'rgba(90,55,25,0.35)');
            ctx.beginPath();
            ctx.arc(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 2.5, 0, Math.PI * 2);
            ctx.fill();
        }
        return new THREE.CanvasTexture(c);
    },

    // ============================================================
    // INISIALISASI THREE.JS 3D
    // ============================================================
    init3D() {
        const canvasContainer = this.container.querySelector('#kb-canvas-container');
        this.scene = new THREE.Scene();

        this.camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 150);
        this.camera.position.set(0, 6.2, 14.5);
        this.camera.lookAt(0, 1.4, -2.0);

        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        canvasContainer.appendChild(this.renderer.domElement);

        this.hemiLight = new THREE.HemisphereLight(0xffffff, 0x2e7d32, 0.65);
        this.scene.add(this.hemiLight);

        this.dirLight = new THREE.DirectionalLight(0xfffbeb, 0.78);
        this.dirLight.position.set(8, 18, 10);
        this.dirLight.castShadow = true;
        this.dirLight.shadow.mapSize.width = 1024;
        this.dirLight.shadow.mapSize.height = 1024;
        this.dirLight.shadow.camera.left = -12; this.dirLight.shadow.camera.right = 12;
        this.dirLight.shadow.camera.top = 12; this.dirLight.shadow.camera.bottom = -12;
        this.scene.add(this.dirLight);

        this.sunMesh = new THREE.Mesh(
            new THREE.SphereGeometry(1.8, 20, 20),
            new THREE.MeshBasicMaterial({ color: 0xfef08a })
        );
        this.sunMesh.position.set(11, 10.5, -24);
        this.scene.add(this.sunMesh);

        this.moonMesh = new THREE.Mesh(
            new THREE.SphereGeometry(1.5, 20, 20),
            new THREE.MeshBasicMaterial({ color: 0xf1f5f9 })
        );
        this.moonMesh.position.set(-11, 10.5, -24);
        this.scene.add(this.moonMesh);

        this.cloudsGroup = new THREE.Group();
        for (let i = 0; i < 6; i++) {
            const cloud = new THREE.Group();
            const cloudMat = new THREE.MeshStandardMaterial({
                color: 0xffffff, transparent: true, opacity: 0.9, roughness: 1
            });
            for (let p = 0; p < 4; p++) {
                const puff = new THREE.Mesh(
                    new THREE.SphereGeometry(0.9 + Math.random() * 0.5, 12, 12),
                    cloudMat
                );
                puff.position.set((p - 1.5) * 1.1, (p % 2) * 0.35, (Math.random() - 0.5) * 0.5);
                cloud.add(puff);
            }
            cloud.position.set(-22 + i * 9, 6.8 + Math.random() * 3.2, -18 - Math.random() * 8);
            cloud.userData = { speed: 0.008 + Math.random() * 0.01 };
            this.cloudsGroup.add(cloud);
        }
        this.scene.add(this.cloudsGroup);

        const starGeo = new THREE.BufferGeometry();
        const starPos = [];
        for (let i = 0; i < 160; i++) {
            starPos.push((Math.random() - 0.5) * 70, 8 + Math.random() * 20, -28 - Math.random() * 15);
        }
        starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
        this.starsPoints = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.28, transparent: true, opacity: 0.85 }));
        this.scene.add(this.starsPoints);

        this.firefliesGroup = new THREE.Group();
        for (let i = 0; i < 14; i++) {
            const ff = new THREE.Mesh(
                new THREE.SphereGeometry(0.08, 8, 8),
                new THREE.MeshBasicMaterial({ color: 0xfde047 })
            );
            ff.position.set((Math.random() - 0.5) * 14, 0.8 + Math.random() * 2.8, (Math.random() - 0.5) * 14);
            ff.userData = { phase: Math.random() * Math.PI * 2, baseY: ff.position.y };
            this.firefliesGroup.add(ff);
        }
        this.scene.add(this.firefliesGroup);

        const woodTex = this.createWoodTexture();
        const tableMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0xd6bfa6, roughness: 0.85, bumpMap: woodTex, bumpScale: 0.05 });
        const tableTop = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.45, 11.0), tableMat);
        tableTop.position.y = -0.22;
        tableTop.receiveShadow = true;
        tableTop.castShadow = true;
        this.scene.add(tableTop);

        const legMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0x8d6e63, roughness: 0.88 });
        const legGeo = new THREE.BoxGeometry(0.45, 3.0, 0.45);
        [[-4.9, -4.9], [4.9, -4.9], [-4.9, 4.9], [4.9, 4.9]].forEach(([lx, lz]) => {
            const leg = new THREE.Mesh(legGeo, legMat);
            leg.position.set(lx, -1.8, lz);
            leg.castShadow = true; leg.receiveShadow = true;
            this.scene.add(leg);
        });

        const grassCanvas = document.createElement('canvas');
        grassCanvas.width = 256; grassCanvas.height = 256;
        const gctx = grassCanvas.getContext('2d');
        gctx.fillStyle = '#388e3c'; gctx.fillRect(0, 0, 256, 256);
        const grassShades = ['#2e7d32', '#388e3c', '#43a047', '#1b5e20', '#558b2f'];
        for (let i = 0; i < 2000; i++) {
            gctx.fillStyle = grassShades[Math.floor(Math.random() * grassShades.length)];
            gctx.fillRect(Math.random() * 256, Math.random() * 256, 1.5 + Math.random() * 2.5, 6 + Math.random() * 10);
        }
        const grassTexture = new THREE.CanvasTexture(grassCanvas);
        grassTexture.wrapS = THREE.RepeatWrapping; grassTexture.wrapT = THREE.RepeatWrapping;
        grassTexture.repeat.set(18, 18);
        const grassGround = new THREE.Mesh(
            new THREE.PlaneGeometry(120, 120),
            new THREE.MeshStandardMaterial({ map: grassTexture, roughness: 0.95 })
        );
        grassGround.rotation.x = -Math.PI / 2;
        grassGround.position.y = -3.3;
        grassGround.receiveShadow = true;
        this.scene.add(grassGround);

        this._terraTex = this.createTerracottaTexture();
        this._soilDryTex = this.createSoilTexture(false);
        this._soilWetTex = this.createSoilTexture(true);

        const cols = 5, rows = 5, spacing = 1.95;
        const startX = -((cols - 1) * spacing) / 2;
        const startZ = -((rows - 1) * spacing) / 2;
        const matPot = new THREE.MeshStandardMaterial({ map: this._terraTex, roughness: 0.78 });
        const matRim = new THREE.MeshStandardMaterial({ map: this._terraTex, color: 0x92400e, roughness: 0.72 });

        for (let i = 0; i < this.MAX_POTS; i++) {
            const r = Math.floor(i / cols), c = i % cols;
            const group = new THREE.Group();
            group.position.set(startX + c * spacing, 0, startZ + r * spacing);
            this.scene.add(group);

            const potGroup = new THREE.Group();
            const potBody = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.48, 0.75, 18), matPot);
            potBody.position.y = 0.38; potBody.castShadow = true; potBody.receiveShadow = true;
            potGroup.add(potBody);

            const potRim = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.72, 0.16, 18), matRim);
            potRim.position.y = 0.74; potRim.castShadow = true;
            potGroup.add(potRim);

            const soil = new THREE.Mesh(
                new THREE.CylinderGeometry(0.64, 0.64, 0.08, 16),
                new THREE.MeshStandardMaterial({ map: this._soilDryTex, roughness: 0.98 })
            );
            soil.position.y = 0.76; soil.receiveShadow = true;
            potGroup.add(soil);
            this.soilMeshes.push(soil);

            group.add(potGroup);
            const plantG = new THREE.Group();
            plantG.position.y = 0.80;
            potGroup.add(plantG);
            this.plantGroups.push(plantG);

            const hitMesh = new THREE.Mesh(
                new THREE.BoxGeometry(1.95, 2.8, 1.95),
                new THREE.MeshBasicMaterial({ visible: false })
            );
            hitMesh.position.y = 1.1; hitMesh.userData = { slotIndex: i };
            group.add(hitMesh);
            this.slotMeshes.push({ group, potGroup, hitMesh });
        }

        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();
        this._onPointerDown = (e) => this.onPointerDown(e);
        this._onPointerMove = (e) => this.onPointerMove(e);
        this._onPointerUp = (e) => this.onPointerUp(e);
        this._onTouchBlock = (e) => {
            if (e.touches && e.touches.length > 1) e.preventDefault();
        };
        this._onResize = () => this.onResize();

        const dom = this.renderer.domElement;
        dom.style.touchAction = 'none';
        dom.addEventListener('pointerdown', this._onPointerDown);
        dom.addEventListener('pointermove', this._onPointerMove);
        dom.addEventListener('pointerup', this._onPointerUp);
        dom.addEventListener('pointercancel', this._onPointerUp);
        dom.addEventListener('touchstart', this._onTouchBlock, { passive: false });
        dom.addEventListener('touchmove', this._onTouchBlock, { passive: false });
        window.addEventListener('resize', this._onResize);

        this.onResize();
        this.updateAllSlots3D();
        this.animate();
    },

    handleHiddenAdminTap() {
        const now = Date.now();
        if (now - this.lastHiddenTapTime > 2000) this.hiddenTapCount = 0;
        this.lastHiddenTapTime = now;
        this.hiddenTapCount += 1;

        if (this.hiddenTapCount >= 5) {
            this.hiddenTapCount = 0;
            const input = this.container.querySelector('#kb-admin-code-input');
            if (input) input.value = '';
            this.openModal('kb-modal-admin');
            setTimeout(() => input?.focus(), 100);
        }
    },

    submitAdminCode() {
        const val = this.container.querySelector('#kb-admin-code-input')?.value.trim();
        if (val === '55') {
            this.adminMode = !this.adminMode;
            if (this.adminMode) {
                this.state.slots.forEach(slot => {
                    if (slot.crop) {
                        const crop = this.CROPS[slot.crop];
                        slot.boostMs = (crop.growHours * 3600 * 1000) + 60000;
                        slot.wilted = false;
                    }
                });
                this.showToast('⚡ Mode Admin AKTIF terus! Semua tanaman cepat tumbuh.');
            } else {
                this.showToast('🛡️ Mode Admin DIMATIKAN. Kembali ke waktu normal.');
            }
            this.saveState();
            this.closeModal('kb-modal-admin');
            this.updateAllSlots3D();
        } else {
            this.showToast('Kode salah!');
        }
    },

    applyCameraPosition() {
        if (!this.camera) return;
        const h = window.innerHeight, w = window.innerWidth;
        const dist = h > w ? 19.5 : this.orbitDist;
        const targetY = 1.0;
        const x = dist * Math.cos(this.orbitPitch) * Math.sin(this.orbitYaw);
        const y = targetY + dist * Math.sin(this.orbitPitch);
        const z = dist * Math.cos(this.orbitPitch) * Math.cos(this.orbitYaw);
        this.camera.position.set(x, y, z);
        this.camera.lookAt(0, targetY, 0);
    },

    onResize() {
        if (!this.camera || !this.renderer) return;
        const w = window.innerWidth, h = window.innerHeight;
        this.camera.aspect = w / h;
        this.camera.fov = h > w ? 58 : 48;
        this.applyCameraPosition();
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h);
    },

    rebuildPlant3D(index) {
        const slot = this.state.slots[index];
        const pg = this.plantGroups[index];
        while (pg.children.length > 0) pg.remove(pg.children[0]);

        this.slotMeshes[index].potGroup.visible = index < this.state.unlockedPots;
        this.soilMeshes[index].material.map = slot.wateredToday ? this._soilWetTex : this._soilDryTex;
        this.soilMeshes[index].material.needsUpdate = true;

        if (!slot.crop) return;
        const crop = this.CROPS[slot.crop];
        const { ratio } = this.getSlotGrowth(slot);
        const scale = 0.45 + ratio * 0.75;
        const leafMat = new THREE.MeshStandardMaterial({ color: slot.wilted ? 0x8D6E63 : 0x2E7D32, roughness: 0.65 });

        for (let i = 0; i < 4; i++) {
            const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.55, 6), leafMat);
            const angle = (i * Math.PI) / 2;
            leaf.position.set(Math.cos(angle) * 0.16, 0.25, Math.sin(angle) * 0.16);
            leaf.rotation.z = slot.wilted ? 0.9 : 0.35; leaf.rotation.y = -angle;
            pg.add(leaf);
        }

        if (ratio >= 0.45) {
            if (slot.crop === 'wortel') {
                const body = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.55, 10), new THREE.MeshStandardMaterial({ color: crop.color }));
                body.rotation.x = Math.PI; body.position.y = 0.18; pg.add(body);
            } else if (slot.crop === 'tomat') {
                for (let i = 0; i < (ratio >= 1 ? 3 : 1); i++) {
                    const tom = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), new THREE.MeshStandardMaterial({ color: crop.color }));
                    const a = (i * Math.PI * 2) / 3;
                    tom.position.set(Math.cos(a) * 0.18, 0.35 + (i % 2) * 0.12, Math.sin(a) * 0.18);
                    pg.add(tom);
                }
            } else if (slot.crop === 'sawi') {
                const sawi = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), new THREE.MeshStandardMaterial({ color: crop.color }));
                sawi.position.y = 0.28; pg.add(sawi);
            }
        }
        pg.scale.setScalar(scale);
        pg.rotation.z = slot.wilted ? 0.35 : 0;
    },

    updateAllSlots3D() {
        for (let i = 0; i < this.MAX_POTS; i++) this.rebuildPlant3D(i);
        this.updateUI();
    },

    updateHarvestPopups() {
        const popContainer = this.container?.querySelector('#kb-harvest-popups');
        if (!popContainer) return;
        popContainer.innerHTML = '';

        this.state.slots.forEach((slot, i) => {
            if (i >= this.state.unlockedPots) return;
            let label = '', bgStyle = '', onClickAction = null;

            if (!slot.crop) {
                label = '🌱'; bgStyle = 'linear-gradient(135deg, #BBF7D0, #22C55E)';
                onClickAction = (e) => {
                    e.stopPropagation();
                    if (this.state.selectedTool.startsWith('seed:')) this.interactWithSlot(i);
                    else this.openBasket();
                };
            } else {
                const crop = this.CROPS[slot.crop];
                const { remainingMs, ready } = this.getSlotGrowth(slot);
                if (ready) {
                    label = `✨${crop.icon}`; bgStyle = 'linear-gradient(135deg, #FDE047, #F59E0B)';
                    onClickAction = (e) => { e.stopPropagation(); this.harvestSlot(i); };
                } else if (!slot.wateredToday) {
                    label = `💧 ${this.formatRemaining(remainingMs)}`; bgStyle = 'linear-gradient(135deg, #BAE6FD, #0EA5E9)';
                    onClickAction = (e) => {
                        e.stopPropagation();
                        this.interactWithSlot(i);
                    };
                } else {
                    label = `⏳ ${this.formatRemaining(remainingMs)}`; bgStyle = 'rgba(255,255,255,0.88)';
                    onClickAction = (e) => { e.stopPropagation(); this.interactWithSlot(i); };
                }
            }

            const pos = new THREE.Vector3();
            this.slotMeshes[i].group.getWorldPosition(pos);
            pos.y += 2.15; pos.project(this.camera);

            if (pos.z < 1) {
                const btn = document.createElement('button');
                btn.className = 'kebun-harvest-popup';
                btn.style.left = ((pos.x * 0.5 + 0.5) * window.innerWidth) + 'px';
                btn.style.top = ((-pos.y * 0.5 + 0.5) * window.innerHeight) + 'px';
                btn.style.background = bgStyle;
                btn.innerText = label;
                btn.onclick = onClickAction;
                popContainer.appendChild(btn);
            }
        });
    },

    animate() {
        this.animationId = requestAnimationFrame(() => this.animate());
        const now = Date.now();
        if (now - this.lastTimeUpdate > 1000) {
            this.lastTimeUpdate = now;
            this.updateAtmosphereByTime();
        }
        if (this.cloudsGroup) {
            this.cloudsGroup.children.forEach(c => {
                c.position.x += c.userData.speed;
                if (c.position.x > 26) c.position.x = -26;
            });
        }
        if (this.firefliesGroup && this.firefliesGroup.visible) {
            const t = now / 700;
            this.firefliesGroup.children.forEach(ff => {
                ff.position.y = ff.userData.baseY + Math.sin(t + ff.userData.phase) * 0.35;
            });
        }
        if (this.renderer && this.scene && this.camera) {
            this.renderer.render(this.scene, this.camera);
            this.updateHarvestPopups();
        }
    },

    onPointerDown(event) {
        this.isOrbitDragging = true;
        this.dragMoved = false;
        this.lastDragX = event.clientX;
        this.lastDragY = event.clientY;
    },

    onPointerMove(event) {
        if (!this.isOrbitDragging) return;
        const dx = event.clientX - this.lastDragX;
        const dy = event.clientY - this.lastDragY;
        if (Math.hypot(dx, dy) > 4) this.dragMoved = true;

        this.lastDragX = event.clientX;
        this.lastDragY = event.clientY;

        this.orbitYaw -= dx * 0.008;
        this.orbitPitch = Math.max(0.18, Math.min(1.38, this.orbitPitch + dy * 0.007));
        this.applyCameraPosition();
    },

    onPointerUp(event) {
        if (!this.isOrbitDragging) return;
        this.isOrbitDragging = false;
        if (!this.dragMoved) {
            const rect = this.renderer.domElement.getBoundingClientRect();
            this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
            this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
            this.raycaster.setFromCamera(this.mouse, this.camera);
            const intersects = this.raycaster.intersectObjects(this.slotMeshes.map(s => s.hitMesh));
            if (intersects.length > 0) this.interactWithSlot(intersects[0].object.userData.slotIndex);
        }
    },

    interactWithSlot(index) {
        const slot = this.state.slots[index];
        if (index >= this.state.unlockedPots) return this.showToast('Pot terkunci! Beli pot baru di Toko 🏪');

        if (slot.crop && this.getSlotGrowth(slot).ready) return this.harvestSlot(index);

        if (this.state.selectedTool.startsWith('seed:')) {
            const cropId = this.state.selectedTool.split(':')[1];
            if (slot.crop) return this.showToast('Pot ini sudah ada tanamannya!');
            if (this.state.seeds[cropId] <= 0) {
                this.showToast(`Bibit ${this.CROPS[cropId].name} habis! Beli di Toko 🏪`);
                this.selectTool('water');
                return;
            }
            this.state.seeds[cropId]--;
            slot.crop = cropId;
            slot.plantedAt = Date.now();
            slot.boostMs = this.adminMode ? (this.CROPS[cropId].growHours * 3600 * 1000) + 60000 : 0;
            slot.wateredToday = false;
            slot.wilted = false;
            const sisa = this.state.seeds[cropId];
            this.showToast(
                sisa > 0
                    ? `Menanam ${this.CROPS[cropId].name} ${this.CROPS[cropId].icon}! (Sisa: ${sisa})`
                    : `Menanam ${this.CROPS[cropId].name} terakhir! Bibit habis.`
            );
            if (sisa <= 0) this.selectTool('water');
            this.saveState();
            return this.updateAllSlots3D();
        }
        if (this.state.selectedTool === 'water') {
            if (!slot.crop) return this.showToast('Pot kosong! Pilih bibit di Keranjang 🧺');
            if (slot.wateredToday) return this.showToast('Tanah sudah lembap!');
            slot.wateredToday = true;
            this.showToast(`Berhasil menyiram ${this.CROPS[slot.crop].name}! 💧`);
            this.saveState();
            return this.updateAllSlots3D();
        }
        if (this.state.selectedTool === 'fertilizer') {
            if (!slot.crop) return this.showToast('Pot masih kosong.');
            if (this.state.fertilizer <= 0) return this.showToast('Pupuk habis! Beli di Toko 🏪');
            this.state.fertilizer--;
            slot.boostMs = (slot.boostMs || 0) + 3600 * 1000;
            this.showToast('Pertumbuhan dipercepat +1 jam! 🚀');
            this.saveState();
            this.updateAllSlots3D();
        }
    },

    harvestSlot(index) {
        const slot = this.state.slots[index];
        if (!slot.crop) return;
        const crop = this.CROPS[slot.crop];
        this.state.harvest[slot.crop]++;
        slot.crop = null; slot.plantedAt = null; slot.boostMs = 0;
        slot.wateredToday = false; slot.wilted = false;
        this.saveState();
        this.showToast(`Panen 1 ${crop.name} ${crop.icon}! Cek di Keranjang.`);
        this.updateAllSlots3D();
    },

    selectTool(tool) {
        this.state.selectedTool = tool;
        this.container?.querySelectorAll('.kebun-tool-btn').forEach(b => b.classList.remove('active'));
        const basketBtn = this.container?.querySelector('#kb-btn-basket');
        if (tool === 'water') {
            this.container?.querySelector('#kb-btn-tool-water')?.classList.add('active');
            if (basketBtn) basketBtn.innerText = '🧺 Keranjang';
        } else if (tool === 'fertilizer') {
            this.container?.querySelector('#kb-btn-tool-fert')?.classList.add('active');
            if (basketBtn) basketBtn.innerText = '🧺 Keranjang';
        } else if (tool.startsWith('seed:')) {
            const cropId = tool.split(':')[1];
            const c = this.CROPS[cropId];
            if (basketBtn && c) basketBtn.innerText = `${c.icon} ${c.name} (${this.state.seeds[cropId]})`;
        }
    },

    updateUI() {
        if (!this.container) return;
        this.container.querySelector('#kb-ui-money').innerText = this.state.money;
        this.container.querySelector('#kb-ui-fert').innerText = this.state.fertilizer;
        this.container.querySelector('#kb-shop-money').innerText = this.state.money;
        this.container.querySelector('#kb-shop-pots').innerText = this.state.unlockedPots;
        if (this.state.selectedTool.startsWith('seed:')) {
            const cropId = this.state.selectedTool.split(':')[1];
            const c = this.CROPS[cropId];
            const basketBtn = this.container.querySelector('#kb-btn-basket');
            if (basketBtn && c) basketBtn.innerText = `${c.icon} ${c.name} (${this.state.seeds[cropId]})`;
        }
    },

    pickSeed(cropId) {
        if (this.state.seeds[cropId] <= 0) return this.showToast('Bibit habis! Beli di Toko 🏪');
        this.selectTool('seed:' + cropId);
        this.closeModal('kb-modal-basket');
        this.showToast(`Pilih pot kosong untuk menanam ${this.CROPS[cropId].name} ${this.CROPS[cropId].icon}`);
    },

    openShop() { this.renderShop(); this.openModal('kb-modal-shop'); },

    renderShop() {
        this.updateUI();
        const content = this.container.querySelector('#kb-shop-content');
        let html = `<div style="font-size:11px;font-weight:900;color:#4338ca;text-transform:uppercase;">Beli Bibit</div>`;
        Object.values(this.CROPS).forEach(c => {
            html += `<div style="background:#fff;border:1px solid #c7d2fe;border-radius:14px;padding:8px 10px;display:flex;justify-content:space-between;align-items:center;">
                <div style="display:flex;align-items:center;gap:8px;"><span style="font-size:22px;">${c.icon}</span><div><div style="font-weight:800;font-size:13px;">Bibit ${c.name} (${c.growHours}j)</div><div style="font-size:11px;color:#64748b;">Stok: ${this.state.seeds[c.id]}</div></div></div>
                <button onclick="KebunKu3D.buySeed('${c.id}')" style="background:#4f46e5;color:#fff;border:none;border-radius:10px;padding:6px 10px;font-weight:800;font-size:12px;cursor:pointer;">Beli 💰 ${c.seedPrice}</button>
            </div>`;
        });
        html += `<div style="font-size:11px;font-weight:900;color:#4338ca;text-transform:uppercase;margin-top:6px;">Perlengkapan & Pot</div>
            <div style="background:#fff;border:1px solid #c7d2fe;border-radius:14px;padding:8px 10px;display:flex;justify-content:space-between;align-items:center;">
                <div style="display:flex;align-items:center;gap:8px;"><span style="font-size:22px;">🧪</span><div><div style="font-weight:800;font-size:13px;">Pupuk (+1 jam)</div><div style="font-size:11px;color:#64748b;">Punya: ${this.state.fertilizer}</div></div></div>
                <button onclick="KebunKu3D.buyFertilizer()" style="background:#4f46e5;color:#fff;border:none;border-radius:10px;padding:6px 10px;font-weight:800;font-size:12px;cursor:pointer;">Beli 💰 ${this.FERT_PRICE}</button>
            </div>
            <div style="background:#fff;border:1px solid #c7d2fe;border-radius:14px;padding:8px 10px;display:flex;justify-content:space-between;align-items:center;">
                <div style="display:flex;align-items:center;gap:8px;"><span style="font-size:22px;">🪴</span><div><div style="font-weight:800;font-size:13px;">Pot Baru</div><div style="font-size:11px;color:#64748b;">Terbuka: ${this.state.unlockedPots}/${this.MAX_POTS}</div></div></div>
                <button onclick="KebunKu3D.buyPot()" style="background:#4f46e5;color:#fff;border:none;border-radius:10px;padding:6px 10px;font-weight:800;font-size:12px;cursor:pointer;opacity:${this.state.unlockedPots >= this.MAX_POTS ? 0.4 : 1};">Beli 💰 ${this.POT_PRICE}</button>
            </div>
            <div style="font-size:11px;font-weight:900;color:#047857;text-transform:uppercase;margin-top:6px;">Jual Hasil Sayur</div>`;
        Object.values(this.CROPS).forEach(c => {
            html += `<div style="background:#fff;border:1px solid #a7f3d0;border-radius:14px;padding:8px 10px;display:flex;justify-content:space-between;align-items:center;">
                <div style="display:flex;align-items:center;gap:8px;"><span style="font-size:22px;">${c.icon}</span><div><div style="font-weight:800;font-size:13px;">${c.name}</div><div style="font-size:11px;color:#64748b;">Hasil: ${this.state.harvest[c.id]}</div></div></div>
                <button onclick="KebunKu3D.sellCrop('${c.id}')" style="background:#059669;color:#fff;border:none;border-radius:10px;padding:6px 10px;font-weight:800;font-size:12px;cursor:pointer;opacity:${this.state.harvest[c.id] <= 0 ? 0.4 : 1};">Jual 💰 ${c.sellPrice}</button>
            </div>`;
        });
        content.innerHTML = html;
    },

    buySeed(cropId) {
        const c = this.CROPS[cropId];
        if (this.state.money < c.seedPrice) return this.showToast('Uang tidak cukup!');
        this.state.money -= c.seedPrice; this.state.seeds[cropId]++;
        this.saveState(); this.renderShop();
    },
    buyFertilizer() {
        if (this.state.money < this.FERT_PRICE) return this.showToast('Uang tidak cukup!');
        this.state.money -= this.FERT_PRICE; this.state.fertilizer++;
        this.saveState(); this.renderShop();
    },
    buyPot() {
        if (this.state.unlockedPots >= this.MAX_POTS) return this.showToast('Semua pot sudah terbuka!');
        if (this.state.money < this.POT_PRICE) return this.showToast('Uang tidak cukup!');
        this.state.money -= this.POT_PRICE; this.state.unlockedPots++;
        this.saveState(); this.updateAllSlots3D(); this.renderShop();
    },
    sellCrop(cropId) {
        if (this.state.harvest[cropId] <= 0) return this.showToast('Tidak ada hasil panen untuk dijual.');
        this.state.harvest[cropId]--; this.state.money += this.CROPS[cropId].sellPrice;
        this.saveState(); this.showToast(`Terjual! +💰 ${this.CROPS[cropId].sellPrice}`); this.renderShop();
    }
};