// peternakan.js - Modul Mini-Game Peternakan Bebek Sawah Realistis (Auto-Save localStorage)
// Update: Musik Latar & Efek Suara Web Audio API (tanpa Tone.js) + Drag & Throw Bebek

const PeternakanBebek = {
    STORAGE_KEY: 'peternakan_bebek_save_v1',
    container: null,
    canvas: null,
    ctx: null,
    animationId: null,
    onExit: null,
    width: window.innerWidth,
    height: window.innerHeight,
    soundEnabled: true,
    adminMode: false,
    hiddenTapCount: 0,
    lastHiddenTapTime: 0,
    audioCtx: null,
    bgmTimer: null,
    bgmStep: 0,
    lastSaveTime: 0,

    // State Drag & Lempar Bebek
    dragState: {
        duck: null,
        offsetX: 0,
        offsetY: 0,
        lastX: 0,
        lastY: 0,
        vx: 0,
        vy: 0,
        lastTime: 0
    },

    // Harga Pasar
    PRICES: {
        FEED: 2000,
        BUY_DUCK: 15000,
        SELL_EGG: 3000,
        SELL_DUCK: 25000
    },

    state: null,

    initState() {
        this.state = {
            money: 50000,
            eggsCount: 0,
            feedBags: 3, // 1 kantong = 10 pelet
            ducks: [],
            eggsOnGround: [],
            feedParticles: [],
            ripples: [],
            floatingTexts: [],
            clouds: [],
            stars: [],
            fireflies: [],
            ricePlants: [],
            lastEggSpawnTime: Date.now(),
            incubator: {
                hasEgg: false,
                startTime: null,
                durationMs: 1 * 24 * 60 * 60 * 1000 // 1 hari real-time
            }
        };
    },

    // =====================================================================
    // SIMPAN & MUAT PROGRES (LOCALSTORAGE)
    // =====================================================================
    saveState() {
        if (!this.state) return;
        try {
            const payload = {
                money: this.state.money,
                eggsCount: this.state.eggsCount,
                feedBags: this.state.feedBags,
                ducks: this.state.ducks.map(d => ({
                    ...d,
                    isGrabbed: false,
                    isThrown: false,
                    z: 0,
                    vz: 0,
                    vx: 0,
                    vy: 0
                })),
                eggsOnGround: this.state.eggsOnGround,
                incubator: this.state.incubator,
                adminMode: this.adminMode,
                savedAt: Date.now()
            };
            localStorage.setItem(this.STORAGE_KEY, JSON.stringify(payload));
        } catch (e) {
            // Abaikan jika penyimpanan penuh atau diblokir browser
        }
    },

    loadState() {
        try {
            const raw = localStorage.getItem(this.STORAGE_KEY);
            if (!raw) return false;
            const data = JSON.parse(raw);
            if (!data || typeof data !== 'object') return false;

            this.initState();
            if (typeof data.money === 'number') this.state.money = data.money;
            if (typeof data.eggsCount === 'number') this.state.eggsCount = data.eggsCount;
            if (typeof data.feedBags === 'number') this.state.feedBags = data.feedBags;
            if (Array.isArray(data.ducks)) this.state.ducks = data.ducks;
            if (Array.isArray(data.eggsOnGround)) this.state.eggsOnGround = data.eggsOnGround;
            if (data.incubator && typeof data.incubator === 'object') {
                this.state.incubator = {
                    hasEgg: !!data.incubator.hasEgg,
                    startTime: data.incubator.startTime || null,
                    durationMs: 1 * 24 * 60 * 60 * 1000
                };
            }
            if (typeof data.adminMode === 'boolean') this.adminMode = data.adminMode;
            return true;
        } catch (e) {
            return false;
        }
    },

    /**
     * Memulai Mini-Game Peternakan Bebek
     * Contoh pemanggilan: PeternakanBebek.start({ onExit: () => { ... } })
     */
    start(options = {}) {
        if (this.container) return;
        this.onExit = options.onExit || null;

        if (!this.state) {
            const loaded = this.loadState();
            if (!loaded) this.initState();
        }

        this.buildUI();
        this.canvas = this.container.querySelector('#pb-gameCanvas');
        this.ctx = this.canvas.getContext('2d');

        this.resizeCanvas();
        if (this.state.ducks.length === 0) {
            for (let i = 0; i < 4; i++) {
                this.spawnDuck(undefined, undefined, true);
            }
            this.saveState();
        }
        this.updateHUD();

        this._onPointerDown = (e) => this.handlePointerDown(e);
        this._onPointerMove = (e) => this.handlePointerMove(e);
        this._onPointerUp = (e) => this.handlePointerUp(e);
        this._onResize = () => this.resizeCanvas();
        this._onBeforeUnload = () => this.saveState();

        this.canvas.addEventListener('mousedown', this._onPointerDown);
        this.canvas.addEventListener('touchstart', this._onPointerDown, { passive: false });
        window.addEventListener('mousemove', this._onPointerMove);
        window.addEventListener('touchmove', this._onPointerMove, { passive: false });
        window.addEventListener('mouseup', this._onPointerUp);
        window.addEventListener('touchend', this._onPointerUp);
        window.addEventListener('touchcancel', this._onPointerUp);
        window.addEventListener('resize', this._onResize);
        window.addEventListener('beforeunload', this._onBeforeUnload);

        this.gameLoop();
    },

    /**
     * Menutup & membersihkan Mini-Game Peternakan Bebek
     */
    stop() {
        this.stopBGM();
        this.saveState();
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
        window.removeEventListener('mousemove', this._onPointerMove);
        window.removeEventListener('touchmove', this._onPointerMove);
        window.removeEventListener('mouseup', this._onPointerUp);
        window.removeEventListener('touchend', this._onPointerUp);
        window.removeEventListener('touchcancel', this._onPointerUp);
        window.removeEventListener('resize', this._onResize);
        window.removeEventListener('beforeunload', this._onBeforeUnload);
        if (this.canvas) {
            this.canvas.removeEventListener('mousedown', this._onPointerDown);
            this.canvas.removeEventListener('touchstart', this._onPointerDown);
            this.canvas = null;
            this.ctx = null;
        }
        if (this.container) {
            this.container.remove();
            this.container = null;
        }
        if (this.onExit) this.onExit();
    },

    buildUI() {
        const styleId = 'peternakan-bebek-style';
        if (!document.getElementById(styleId)) {
            const style = document.createElement('style');
            style.id = styleId;
            style.textContent = `
                .pb-glass-panel {
                    background: rgba(15, 23, 42, 0.6);
                    backdrop-filter: blur(8px);
                    -webkit-backdrop-filter: blur(8px);
                    border: 1px solid rgba(255, 255, 255, 0.2);
                    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
                }
                .pb-btn-action {
                    transition: all 0.15s cubic-bezier(0.4, 0, 0.2, 1);
                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.3);
                    cursor: pointer;
                }
                .pb-btn-action:active {
                    transform: scale(0.93) translateY(2px);
                }
                #pb-portrait-warning {
                    display: none;
                }
                @media screen and (orientation: portrait) and (max-width: 768px) {
                    #pb-portrait-warning {
                        display: flex;
                    }
                }
            `;
            document.head.appendChild(style);
        }

        this.container = document.createElement('div');
        this.container.id = 'peternakan-bebek-overlay';
        this.container.style.cssText = 'position:fixed;inset:0;z-index:10000;background:#111;overflow:hidden;font-family:"Inter","Segoe UI",sans-serif;user-select:none;-webkit-user-select:none;';

        this.container.innerHTML = `
            <!-- Canvas Utama Game -->
            <canvas id="pb-gameCanvas" style="display:block;width:100%;height:100%;cursor:pointer;touch-action:none;"></canvas>

            <!-- Peringatan Mode Lanskap untuk HP -->
            <div id="pb-portrait-warning" style="position:fixed;inset:0;z-index:10050;background:rgba(2,6,23,0.95);color:#fff;flex-direction:column;align-items:center;justify-content:center;padding:24px;text-align:center;">
                <div style="font-size:56px;margin-bottom:12px;">📱🔄</div>
                <h2 style="font-size:18px;font-weight:800;color:#fcd34d;margin:0 0 8px 0;">Putar Layar ke Mode Lanskap</h2>
                <p style="font-size:13px;color:#cbd5e1;max-width:260px;margin:0;">Agar pemandangan sawah lebih luas dan nyaman dimainkan, silakan miringkan HP Anda.</p>
            </div>

            <!-- Tombol Hidden Admin di Pojok Kiri Atas (Tap 5x) -->
            <div id="pb-hidden-admin-trigger" style="position:fixed;top:0;left:0;width:64px;height:64px;z-index:10030;cursor:pointer;"></div>

            <!-- HUD Atas -->
            <div style="position:fixed;top:12px;left:12px;right:12px;z-index:10020;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;pointer-events:none;">
                <!-- Kiri: Panel Profil -->
                <div style="pointer-events:auto;">
                    <div class="pb-glass-panel" style="border-radius:16px;padding:6px 12px;display:flex;align-items:center;gap:10px;color:#fff;">
                        <div style="width:34px;height:34px;border-radius:50%;background:rgba(16,185,129,0.2);border:1px solid rgba(110,231,183,0.4);display:flex;align-items:center;justify-content:center;font-size:18px;flex-shrink:0;">👨‍🌾</div>
                        <div style="display:flex;flex-direction:column;gap:2px;">
                            <div style="font-size:9px;color:#6ee7b7;text-transform:uppercase;letter-spacing:0.06em;font-weight:800;line-height:1;">Profil Peternak</div>
                            <div style="display:flex;align-items:center;gap:10px;font-size:12px;font-weight:800;">
                                <span style="color:#fcd34d;">💰 <span id="pb-ui-money">Rp 50.000</span></span>
                                <span style="width:1px;height:12px;background:rgba(255,255,255,0.2);"></span>
                                <span>🦆 <span id="pb-ui-ducks">4</span></span>
                                <span style="width:1px;height:12px;background:rgba(255,255,255,0.2);"></span>
                                <span style="color:#6ee7b7;">🥚 <span id="pb-ui-eggs">0</span></span>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Kanan: Beri Pakan, Toko, Jam, Suara, Keluar -->
                <div style="pointer-events:auto;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <button id="pb-btn-feed" class="pb-btn-action" style="background:linear-gradient(180deg,#f59e0b,#b45309);border:1px solid rgba(252,211,77,0.5);color:#fff;border-radius:14px;padding:7px 11px;display:flex;align-items:center;gap:5px;font-size:12px;font-weight:700;">
                        <span>🌾</span>
                        <span>Beri Pakan</span>
                        <span id="pb-ui-feed-badge" style="background:rgba(0,0,0,0.3);padding:1px 6px;border-radius:999px;font-size:10px;color:#fde68a;">3</span>
                    </button>

                    <button id="pb-btn-shop" class="pb-btn-action" style="background:linear-gradient(180deg,#10b981,#047857);border:1px solid rgba(110,231,183,0.5);color:#fff;border-radius:14px;padding:7px 11px;display:flex;align-items:center;gap:5px;font-size:12px;font-weight:700;">
                        <span>🏪</span>
                        <span>Toko</span>
                    </button>

                    <div class="pb-glass-panel" style="border-radius:14px;padding:5px 10px;display:flex;align-items:center;gap:6px;color:#fff;" title="Waktu Real-time Sistem HP">
                        <span id="pb-ui-time-icon" style="font-size:15px;">☀️</span>
                        <div style="display:flex;flex-direction:column;line-height:1.1;">
                            <span id="pb-ui-clock" style="font-size:11px;font-weight:800;font-family:monospace;">12:00</span>
                            <span id="pb-ui-time-phase" style="font-size:9px;color:#e2e8f0;">Siang</span>
                        </div>
                    </div>

                    <button id="pb-btn-sound" class="pb-glass-panel" style="width:34px;height:34px;border-radius:12px;display:flex;align-items:center;justify-content:center;color:#fff;cursor:pointer;font-size:14px;">🔊</button>

                    <button id="pb-btn-exit" class="pb-btn-action" style="background:#ef4444;border:1px solid rgba(255,255,255,0.6);color:#fff;border-radius:12px;padding:7px 11px;font-size:12px;font-weight:800;">Keluar</button>
                </div>
            </div>

            <!-- Toast Melayang -->
            <div id="pb-toast-container" style="position:fixed;top:72px;left:50%;transform:translateX(-50%);z-index:10040;display:flex;flex-direction:column;align-items:center;gap:6px;pointer-events:none;width:100%;max-width:340px;padding:0 12px;"></div>

            <!-- Modal Kode Rahasia Admin -->
            <div id="pb-admin-modal" style="display:none;position:fixed;inset:0;z-index:10050;align-items:center;justify-content:center;background:rgba(2,6,23,0.8);backdrop-filter:blur(4px);padding:16px;">
                <div class="pb-glass-panel" style="border-radius:20px;padding:20px;width:100%;max-width:290px;color:#fff;text-align:center;position:relative;border-color:rgba(192,132,252,0.4);">
                    <button id="pb-btn-close-admin" style="position:absolute;top:10px;right:10px;width:28px;height:28px;border-radius:50%;background:rgba(255,255,255,0.12);border:none;color:#fff;font-weight:800;cursor:pointer;">✕</button>
                    <div style="font-size:28px;margin-bottom:4px;">🛡️</div>
                    <h3 style="margin:0 0 4px 0;font-size:15px;font-weight:800;color:#d8b4fe;">Akses Rahasia</h3>
                    <p style="margin:0 0 12px 0;font-size:11px;color:#cbd5e1;">Masukkan kode untuk mengaktifkan Mode Admin:</p>
                    <input id="pb-admin-code-input" type="password" inputmode="numeric" placeholder="Kode..." style="width:100%;border-radius:10px;background:rgba(15,23,42,0.85);border:1px solid rgba(255,255,255,0.25);padding:8px;text-align:center;font-size:14px;font-weight:800;color:#fff;outline:none;margin-bottom:12px;">
                    <button id="pb-btn-submit-admin" class="pb-btn-action" style="width:100%;background:linear-gradient(180deg,#a855f7,#7e22ce);border:1px solid rgba(216,180,254,0.5);color:#fff;border-radius:10px;padding:9px;font-size:13px;font-weight:800;">Konfirmasi</button>
                </div>
            </div>

            <!-- Modal Inkubator -->
            <div id="pb-incubator-modal" style="display:none;position:fixed;inset:0;z-index:10040;align-items:center;justify-content:center;background:rgba(2,6,23,0.72);backdrop-filter:blur(4px);padding:16px;">
                <div class="pb-glass-panel" style="border-radius:22px;padding:20px;width:100%;max-width:300px;color:#fff;text-align:center;position:relative;border-color:rgba(252,211,77,0.35);display:flex;flex-direction:column;align-items:center;">
                    <button id="pb-btn-close-inc" style="position:absolute;top:10px;right:10px;width:28px;height:28px;border-radius:50%;background:rgba(255,255,255,0.12);border:none;color:#fff;font-weight:800;cursor:pointer;">✕</button>
                    <div style="font-size:34px;margin-bottom:2px;">🔥</div>
                    <h3 style="margin:0;font-size:16px;font-weight:800;color:#fcd34d;">Ruangan Inkubator</h3>
                    <p style="margin:2px 0 14px 0;font-size:11px;color:#cbd5e1;">Kapasitas: 1 Telur • Waktu tetas: 1 Hari</p>

                    <div id="pb-incubator-slot" style="width:104px;height:104px;border-radius:16px;background:rgba(69,26,3,0.65);border:2px dashed rgba(251,191,36,0.55);display:flex;flex-direction:column;align-items:center;justify-content:center;margin-bottom:12px;">
                        <span id="pb-incubator-emoji" style="font-size:44px;opacity:0.4;">🥚</span>
                        <span id="pb-incubator-status" style="font-size:10px;font-weight:700;color:#fde68a;margin-top:4px;">Kosong</span>
                    </div>

                    <div id="pb-incubator-timer" style="display:none;font-size:12px;font-family:monospace;font-weight:800;color:#6ee7b7;margin-bottom:12px;">Sisa: 24j 00m 00d</div>

                    <button id="pb-btn-incubator-action" class="pb-btn-action" style="width:100%;background:linear-gradient(180deg,#f59e0b,#b45309);border:1px solid rgba(252,211,77,0.5);color:#fff;border-radius:12px;padding:10px;font-size:13px;font-weight:800;">Masukkan 1 Telur</button>
                </div>
            </div>

            <!-- Modal Toko -->
            <div id="pb-shop-modal" style="display:none;position:fixed;inset:0;z-index:10040;align-items:center;justify-content:center;background:rgba(2,6,23,0.72);backdrop-filter:blur(4px);padding:16px;">
                <div class="pb-glass-panel" style="border-radius:22px;padding:20px;width:100%;max-width:340px;color:#fff;position:relative;border-color:rgba(110,231,183,0.35);">
                    <button id="pb-btn-close-shop" style="position:absolute;top:10px;right:10px;width:28px;height:28px;border-radius:50%;background:rgba(255,255,255,0.12);border:none;color:#fff;font-weight:800;cursor:pointer;">✕</button>
                    <div style="display:flex;align-items:center;gap:8px;margin-bottom:14px;">
                        <span style="font-size:26px;">🏪</span>
                        <div>
                            <h3 style="margin:0;font-size:16px;font-weight:800;color:#6ee7b7;line-height:1.1;">Toko Peternakan</h3>
                            <p style="margin:2px 0 0 0;font-size:11px;color:#cbd5e1;">Beli perlengkapan & jual hasil panen</p>
                        </div>
                    </div>

                    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                        <button id="pb-btn-buy-feed" class="pb-btn-action" style="background:linear-gradient(180deg,#f59e0b,#b45309);border:1px solid rgba(252,211,77,0.5);border-radius:14px;padding:12px 8px;display:flex;flex-direction:column;align-items:center;gap:4px;color:#fff;">
                            <span style="font-size:22px;">🌾</span>
                            <span style="font-size:12px;font-weight:800;">Beli Pakan</span>
                            <span style="font-size:10px;color:#fef3c7;">Rp 2.000 / kantong</span>
                        </button>

                        <button id="pb-btn-buy-duck" class="pb-btn-action" style="background:linear-gradient(180deg,#10b981,#047857);border:1px solid rgba(110,231,183,0.5);border-radius:14px;padding:12px 8px;display:flex;flex-direction:column;align-items:center;gap:4px;color:#fff;">
                            <span style="font-size:22px;">🐥</span>
                            <span style="font-size:12px;font-weight:800;">Beli Anak Bebek</span>
                            <span style="font-size:10px;color:#d1fae5;">Rp 15.000</span>
                        </button>

                        <button id="pb-btn-sell-eggs" class="pb-btn-action" style="background:linear-gradient(180deg,#0ea5e9,#0369a1);border:1px solid rgba(125,211,252,0.5);border-radius:14px;padding:12px 8px;display:flex;flex-direction:column;align-items:center;gap:4px;color:#fff;">
                            <span style="font-size:22px;">🧺</span>
                            <span style="font-size:12px;font-weight:800;">Jual Telur</span>
                            <span style="font-size:10px;color:#e0f2fe;">Rp 3.000 / butir</span>
                        </button>

                        <button id="pb-btn-sell-duck" class="pb-btn-action" style="background:linear-gradient(180deg,#f43f5e,#be123c);border:1px solid rgba(253,164,175,0.5);border-radius:14px;padding:12px 8px;display:flex;flex-direction:column;align-items:center;gap:4px;color:#fff;">
                            <span style="font-size:22px;">💵</span>
                            <span style="font-size:12px;font-weight:800;">Jual Bebek</span>
                            <span style="font-size:10px;color:#ffe4e6;">Rp 25.000</span>
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.appendChild(this.container);
        this.bindUIEvents();
    },

    bindUIEvents() {
        const q = (sel) => this.container.querySelector(sel);
        q('#pb-hidden-admin-trigger').onclick = () => this.handleHiddenAdminTap();
        q('#pb-btn-feed').onclick = () => this.feedDucks();
        q('#pb-btn-shop').onclick = () => this.openShopModal();
        q('#pb-btn-sound').onclick = () => this.toggleSound();
        q('#pb-btn-exit').onclick = () => this.stop();

        q('#pb-btn-close-admin').onclick = () => this.closeAdminModal();
        q('#pb-btn-submit-admin').onclick = () => this.submitAdminCode();

        q('#pb-btn-close-inc').onclick = () => this.closeIncubatorModal();
        q('#pb-btn-incubator-action').onclick = () => this.handleIncubatorAction();

        q('#pb-btn-close-shop').onclick = () => this.closeShopModal();
        q('#pb-btn-buy-feed').onclick = () => this.buyFeedPack();
        q('#pb-btn-buy-duck').onclick = () => this.buyDuck();
        q('#pb-btn-sell-eggs').onclick = () => this.sellEggs();
        q('#pb-btn-sell-duck').onclick = () => this.sellDuck();
    },

    // =====================================================================
    // AUDIO & MUSIK LATAR (WEB AUDIO API BAWAAN BROWSER - TANPA TONE.JS)
    // =====================================================================
    initAudio() {
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextClass) return;
            if (!this.audioCtx) {
                this.audioCtx = new AudioContextClass();
            }
            if (this.audioCtx.state === 'suspended') {
                this.audioCtx.resume();
            }
            if (this.soundEnabled && !this.bgmTimer) {
                this.startBGM();
            }
        } catch (e) {}
    },

    startBGM() {
        if (this.bgmTimer || !this.soundEnabled || !this.audioCtx) return;
        // Melodi pentatonik santai bernuansa pedesaan (Hz)
        const melody = [
            261.63, 329.63, 392.00, 329.63,
            293.66, 392.00, 440.00, 392.00,
            329.63, 440.00, 523.25, 440.00,
            392.00, 329.63, 293.66, 0
        ];
        this.bgmTimer = setInterval(() => {
            if (!this.soundEnabled || !this.audioCtx || this.audioCtx.state !== 'running') return;
            const freq = melody[this.bgmStep % melody.length];
            this.bgmStep++;
            if (freq <= 0) return;

            const now = this.audioCtx.currentTime;
            const osc = this.audioCtx.createOscillator();
            const gain = this.audioCtx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, now);

            gain.gain.setValueAtTime(0.001, now);
            gain.gain.linearRampToValueAtTime(0.045, now + 0.04);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

            osc.connect(gain);
            gain.connect(this.audioCtx.destination);
            osc.start(now);
            osc.stop(now + 0.6);
        }, 520);
    },

    stopBGM() {
        if (this.bgmTimer) {
            clearInterval(this.bgmTimer);
            this.bgmTimer = null;
        }
    },

    playSound(type) {
        if (!this.soundEnabled) return;
        try {
            this.initAudio();
            if (!this.audioCtx) return;
            const now = this.audioCtx.currentTime;

            if (type === 'quack') {
                const osc = this.audioCtx.createOscillator();
                const gain = this.audioCtx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(340, now);
                osc.frequency.exponentialRampToValueAtTime(190, now + 0.14);

                gain.gain.setValueAtTime(0.001, now);
                gain.gain.linearRampToValueAtTime(0.09, now + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

                osc.connect(gain);
                gain.connect(this.audioCtx.destination);
                osc.start(now);
                osc.stop(now + 0.17);
            } else if (type === 'coin') {
                [523.25, 659.25, 783.99].forEach((f, idx) => {
                    const osc = this.audioCtx.createOscillator();
                    const gain = this.audioCtx.createGain();
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(f, now + idx * 0.06);
                    gain.gain.setValueAtTime(0.08, now + idx * 0.06);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.18);
                    osc.connect(gain);
                    gain.connect(this.audioCtx.destination);
                    osc.start(now + idx * 0.06);
                    osc.stop(now + idx * 0.06 + 0.19);
                });
            } else if (type === 'splash') {
                const osc = this.audioCtx.createOscillator();
                const gain = this.audioCtx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(220, now);
                osc.frequency.exponentialRampToValueAtTime(90, now + 0.12);
                gain.gain.setValueAtTime(0.11, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
                osc.connect(gain);
                gain.connect(this.audioCtx.destination);
                osc.start(now);
                osc.stop(now + 0.15);
            } else if (type === 'pop') {
                const osc = this.audioCtx.createOscillator();
                const gain = this.audioCtx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(420, now);
                osc.frequency.exponentialRampToValueAtTime(640, now + 0.07);
                gain.gain.setValueAtTime(0.08, now);
                gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
                osc.connect(gain);
                gain.connect(this.audioCtx.destination);
                osc.start(now);
                osc.stop(now + 0.1);
            }
        } catch (e) {}
    },

    toggleSound() {
        this.soundEnabled = !this.soundEnabled;
        const btn = this.container?.querySelector('#pb-btn-sound');
        if (btn) btn.textContent = this.soundEnabled ? '🔊' : '🔇';
        if (this.soundEnabled) {
            this.initAudio();
            this.startBGM();
        } else {
            this.stopBGM();
        }
        this.showToast(this.soundEnabled ? 'Musik & suara diaktifkan' : 'Musik & suara dimatikan', 'info');
    },

    formatRp(num) {
        return 'Rp ' + num.toLocaleString('id-ID');
    },

    showToast(msg, type = 'info') {
        const container = this.container?.querySelector('#pb-toast-container');
        if (!container) return;
        const el = document.createElement('div');
        const bg = type === 'success' ? 'rgba(5,150,105,0.92)' :
                   type === 'error' ? 'rgba(225,29,72,0.92)' :
                   type === 'warning' ? 'rgba(217,119,6,0.92)' :
                   'rgba(30,41,59,0.92)';
        el.style.cssText = `background:${bg};color:#fff;font-size:12px;font-weight:700;padding:7px 14px;border-radius:999px;border:1px solid rgba(255,255,255,0.25);box-shadow:0 6px 16px rgba(0,0,0,0.3);transition:all 0.25s ease;opacity:0;transform:translateY(6px);text-align:center;`;
        el.textContent = msg;
        container.appendChild(el);
        requestAnimationFrame(() => {
            el.style.opacity = '1';
            el.style.transform = 'translateY(0)';
        });
        setTimeout(() => {
            el.style.opacity = '0';
            el.style.transform = 'translateY(-6px)';
            setTimeout(() => el.remove(), 250);
        }, 2200);
    },

    addFloatingText(x, y, text, color = '#fde047') {
        this.state.floatingTexts.push({ x, y, text, color, life: 1.0 });
    },

    // =====================================================================
    // WAKTU REALTIME HP & MODE ADMIN
    // =====================================================================
    getCurrentTimeInfo() {
        const now = new Date();
        const hour = now.getHours() + now.getMinutes() / 60;
        const clockStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

        let phase = 'Siang';
        let icon = '☀️';
        let isNight = false;

        if (hour >= 5 && hour < 10) {
            phase = 'Pagi'; icon = '🌅';
        } else if (hour >= 10 && hour < 15.5) {
            phase = 'Siang'; icon = '☀️';
        } else if (hour >= 15.5 && hour < 18.5) {
            phase = 'Sore'; icon = '🌇';
        } else {
            phase = 'Malam'; icon = '🌙'; isNight = true;
        }
        return { hour, clockStr, phase, icon, isNight };
    },

    handleHiddenAdminTap() {
        const now = Date.now();
        if (now - this.lastHiddenTapTime > 2000) this.hiddenTapCount = 0;
        this.lastHiddenTapTime = now;
        this.hiddenTapCount += 1;

        if (this.hiddenTapCount >= 5) {
            this.hiddenTapCount = 0;
            const modal = this.container.querySelector('#pb-admin-modal');
            const input = this.container.querySelector('#pb-admin-code-input');
            input.value = '';
            modal.style.display = 'flex';
            setTimeout(() => input.focus(), 100);
        }
    },

    closeAdminModal() {
        this.container.querySelector('#pb-admin-modal').style.display = 'none';
    },

    submitAdminCode() {
        const val = this.container.querySelector('#pb-admin-code-input').value.trim();
        if (val === '55') {
            this.adminMode = true;
            this.saveState();
            this.closeAdminModal();
            this.playSound('coin');
            this.showToast('⚡ Mode Admin Aktif! Bebek cepat besar & cepat bertelur.', 'success');
        } else {
            this.playSound('pop');
            this.showToast('Kode salah!', 'error');
        }
    },

    // =====================================================================
    // INISIALISASI ATMOSFER & BEBEK
    // =====================================================================
    resizeCanvas() {
        if (!this.canvas) return;
        this.width = window.innerWidth;
        this.height = window.innerHeight;
        this.canvas.width = this.width;
        this.canvas.height = this.height;
        this.initAtmosphere();
    },

    initAtmosphere() {
        const w = this.width, h = this.height, s = this.state;
        s.clouds = [];
        for (let i = 0; i < 5; i++) {
            s.clouds.push({ x: Math.random() * w, y: h * (0.08 + Math.random() * 0.2), scale: 0.6 + Math.random() * 0.7, speed: 0.15 + Math.random() * 0.25 });
        }
        s.stars = [];
        for (let i = 0; i < 45; i++) {
            s.stars.push({ x: Math.random() * w, y: Math.random() * h * 0.38, size: 1 + Math.random() * 1.5, twinkle: Math.random() * Math.PI * 2 });
        }
        s.fireflies = [];
        for (let i = 0; i < 18; i++) {
            s.fireflies.push({ x: Math.random() * w, y: h * (0.45 + Math.random() * 0.45), vx: (Math.random() - 0.5) * 0.6, vy: (Math.random() - 0.5) * 0.4, phase: Math.random() * Math.PI * 2 });
        }
        s.ricePlants = [];
        for (let r = 0; r < 4; r++) {
            const ry = h * (0.44 + r * 0.032);
            const count = Math.floor(w / 14);
            for (let i = 0; i < count; i++) {
                s.ricePlants.push({ x: i * 14 + Math.random() * 8, y: ry + Math.random() * 6, height: 22 + r * 4 + Math.random() * 8, phase: Math.random() * Math.PI * 2, colorOffset: Math.floor(Math.random() * 25) });
            }
        }
    },

    spawnDuck(x, y, isAdult = false) {
        const pondTop = this.height * 0.58;
        const pondBottom = this.height * 0.82;
        const dx = x !== undefined ? x : this.width * (0.15 + Math.random() * 0.7);
        const dy = y !== undefined ? y : pondTop + Math.random() * (pondBottom - pondTop);
        this.state.ducks.push({
            id: Math.random().toString(36).slice(2),
            x: dx, y: dy, targetX: dx, targetY: dy,
            facing: Math.random() > 0.5 ? 1 : -1,
            speed: 0.45 + Math.random() * 0.35,
            bobPhase: Math.random() * Math.PI * 2,
            nextMoveTime: Date.now() + 1000 + Math.random() * 2500,
            isAdult: isAdult,
            hunger: isAdult ? (65 + Math.random() * 35) : (55 + Math.random() * 30),
            isHungry: false,
            pelletsEaten: 0,
            growthProgress: isAdult ? 100 : 0,
            lastEggDate: null,
            lastAdminEggTime: 0,
            starveTime: 0,
            isGrabbed: false,
            isThrown: false,
            z: 0,
            vz: 0,
            vx: 0,
            vy: 0
        });
    },

    // =====================================================================
    // AKSI PEMAIN (TOKO, PAKAN, INKUBATOR)
    // =====================================================================
    openShopModal() {
        this.initAudio();
        this.container.querySelector('#pb-shop-modal').style.display = 'flex';
    },

    closeShopModal() {
        this.container.querySelector('#pb-shop-modal').style.display = 'none';
    },

    buyFeedPack() {
        if (this.state.money < this.PRICES.FEED) return this.showToast('Saldo tidak cukup untuk membeli pakan!', 'error');
        this.state.money -= this.PRICES.FEED;
        this.state.feedBags += 1;
        this.saveState();
        this.playSound('coin');
        this.showToast('Berhasil membeli 1 kantong pakan (10 pelet)!', 'success');
        this.updateHUD();
    },

    feedDucks() {
        this.initAudio();
        if (this.state.feedBags <= 0) {
            this.showToast('Stok pakan habis! Beli dulu di Toko.', 'warning');
            return this.openShopModal();
        }
        this.state.feedBags -= 1;
        this.saveState();
        this.playSound('splash');
        this.addFloatingText(this.width / 2, this.height * 0.62, '-1 Kantong Pakan 🌾', '#fde047');

        const pondTop = this.height * 0.58;
        const pondBottom = this.height * 0.82;
        for (let i = 0; i < 10; i++) {
            const px = this.width * (0.15 + Math.random() * 0.7);
            const py = pondTop + Math.random() * (pondBottom - pondTop);
            this.state.feedParticles.push({ x: px, y: py, size: 4, life: 1.0 });
            this.state.ripples.push({ x: px, y: py, radius: 2, maxRadius: 22, alpha: 0.7 });
        }
        this.showToast('10 butir pelet ditebar! Bebek lapar makan 2 pelet.', 'success');
        this.updateHUD();
    },

    buyDuck() {
        if (this.state.money < this.PRICES.BUY_DUCK) return this.showToast('Saldo tidak cukup untuk membeli anak bebek!', 'error');
        if (this.state.ducks.length >= 25) return this.showToast('Sawah sudah penuh! Maksimal 25 bebek.', 'warning');
        this.state.money -= this.PRICES.BUY_DUCK;
        this.spawnDuck(undefined, undefined, false);
        this.saveState();
        this.playSound('quack');
        this.addFloatingText(this.width / 2, this.height * 0.5, '+1 Anak Bebek 🐥', '#fde047');
        this.showToast('Berhasil membeli 1 anak bebek! Beri makan agar cepat dewasa.', 'success');
        this.updateHUD();
    },

    sellDuck() {
        if (this.state.ducks.length <= 1) return this.showToast('Sisakan minimal 1 bebek untuk diternakkan!', 'warning');
        const removed = this.state.ducks.pop();
        this.state.money += this.PRICES.SELL_DUCK;
        this.saveState();
        this.playSound('coin');
        this.addFloatingText(removed.x, removed.y - 20, `+${this.formatRp(this.PRICES.SELL_DUCK)}`, '#fde047');
        this.showToast(`Berhasil menjual 1 bebek seharga ${this.formatRp(this.PRICES.SELL_DUCK)}`, 'success');
        this.updateHUD();
    },

    sellEggs() {
        if (this.state.eggsCount <= 0) return this.showToast('Belum ada telur di keranjang! Klik telur di sawah.', 'warning');
        const total = this.state.eggsCount * this.PRICES.SELL_EGG;
        const qty = this.state.eggsCount;
        this.state.eggsCount = 0;
        this.state.money += total;
        this.saveState();
        this.playSound('coin');
        this.addFloatingText(this.width / 2, this.height * 0.55, `+${this.formatRp(total)}`, '#fde047');
        this.showToast(`Terjual ${qty} telur seharga ${this.formatRp(total)}!`, 'success');
        this.updateHUD();
    },

    openIncubatorModal() {
        this.container.querySelector('#pb-incubator-modal').style.display = 'flex';
        this.updateIncubatorUI();
    },

    closeIncubatorModal() {
        this.container.querySelector('#pb-incubator-modal').style.display = 'none';
    },

    formatRemainingTime(ms) {
        const totalSec = Math.max(0, Math.floor(ms / 1000));
        const h = Math.floor(totalSec / 3600);
        const m = Math.floor((totalSec % 3600) / 60);
        const s = totalSec % 60;
        return `${String(h).padStart(2, '0')}j ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}d`;
    },

    updateIncubatorUI() {
        if (!this.container) return;
        const inc = this.state.incubator;
        const emoji = this.container.querySelector('#pb-incubator-emoji');
        const status = this.container.querySelector('#pb-incubator-status');
        const timer = this.container.querySelector('#pb-incubator-timer');
        const btn = this.container.querySelector('#pb-btn-incubator-action');

        if (!inc.hasEgg) {
            emoji.textContent = '🥚'; emoji.style.opacity = '0.3';
            status.textContent = 'Kosong';
            timer.style.display = 'none';
            btn.textContent = 'Masukkan 1 Telur';
        } else {
            const remaining = inc.durationMs - (Date.now() - inc.startTime);
            if (remaining <= 0) {
                emoji.textContent = '🐥'; emoji.style.opacity = '1';
                status.textContent = 'Siap Menetas!';
                timer.style.display = 'block';
                timer.textContent = 'Waktu selesai!';
                btn.textContent = 'Keluarkan Anak Bebek';
            } else {
                emoji.textContent = '🥚'; emoji.style.opacity = '1';
                status.textContent = 'Mengerami...';
                timer.style.display = 'block';
                timer.textContent = 'Sisa: ' + this.formatRemainingTime(remaining);
                btn.textContent = 'Sedang Dierami (1 Hari)';
            }
        }
    },

    handleIncubatorAction() {
        const inc = this.state.incubator;
        if (!inc.hasEgg) {
            if (this.state.eggsCount <= 0) return this.showToast('Kamu belum punya telur! Panen telur dulu di sawah.', 'warning');
            this.state.eggsCount -= 1;
            inc.hasEgg = true;
            inc.startTime = Date.now();
            this.saveState();
            this.playSound('pop');
            this.showToast('1 telur dimasukkan ke inkubator! Akan menetas dalam 1 hari.', 'success');
            this.updateHUD();
        } else {
            if (Date.now() - inc.startTime >= inc.durationMs) {
                if (this.state.ducks.length >= 25) return this.showToast('Sawah penuh! Jual 1 bebek dulu.', 'warning');
                inc.hasEgg = false;
                inc.startTime = null;
                this.spawnDuck(undefined, undefined, false);
                this.saveState();
                this.playSound('quack');
                this.addFloatingText(this.width / 2, this.height * 0.5, 'Telur Menetas! 🐥', '#fde047');
                this.showToast('Selamat! Telur menetas menjadi 1 anak bebek.', 'success');
                this.closeIncubatorModal();
                this.updateHUD();
            } else {
                this.showToast('Telur belum siap menetas. Tunggu sampai 1 hari!', 'info');
            }
        }
    },

    updateHUD() {
        if (!this.container) return;
        this.container.querySelector('#pb-ui-money').textContent = this.formatRp(this.state.money);
        this.container.querySelector('#pb-ui-ducks').textContent = this.state.ducks.length;
        this.container.querySelector('#pb-ui-eggs').textContent = this.state.eggsCount;
        this.container.querySelector('#pb-ui-feed-badge').textContent = this.state.feedBags;
        this.updateIncubatorUI();

        const timeInfo = this.getCurrentTimeInfo();
        this.container.querySelector('#pb-ui-clock').textContent = timeInfo.clockStr;
        this.container.querySelector('#pb-ui-time-icon').textContent = timeInfo.icon;
        this.container.querySelector('#pb-ui-time-phase').textContent = timeInfo.phase;
    },

    getIncubatorPos() {
        return { x: this.width - 85, y: this.height * 0.56 - 24 };
    },

    // =====================================================================
    // INTERAKSI SENTUH / MOUSE (DRAG, PINDAH & LEMPAR BEBEK)
    // =====================================================================
    getPointerPos(e) {
        const rect = this.canvas.getBoundingClientRect();
        const pt = (e.touches && e.touches.length > 0) ? e.touches[0] :
                   (e.changedTouches && e.changedTouches.length > 0) ? e.changedTouches[0] : e;
        return {
            x: pt.clientX - rect.left,
            y: pt.clientY - rect.top
        };
    },

    handlePointerDown(e) {
        this.initAudio();
        const { x, y } = this.getPointerPos(e);

        const incPos = this.getIncubatorPos();
        if (Math.hypot(x - incPos.x, y - incPos.y) < 48) {
            return this.openIncubatorModal();
        }

        // Ambil telur jika ditekan
        for (let i = this.state.eggsOnGround.length - 1; i >= 0; i--) {
            const egg = this.state.eggsOnGround[i];
            if (Math.hypot(x - egg.x, y - egg.y) < 32) {
                this.state.eggsOnGround.splice(i, 1);
                this.state.eggsCount++;
                this.saveState();
                this.playSound('pop');
                this.addFloatingText(egg.x, egg.y - 15, '+1 Telur 🥚', '#6ee7b7');
                this.updateHUD();
                return;
            }
        }

        // Cek apakah menekan bebek (mulai dari bebek paling depan/bawah)
        for (let i = this.state.ducks.length - 1; i >= 0; i--) {
            const d = this.state.ducks[i];
            if (Math.hypot(x - d.x, y - (d.y - (d.z || 0))) < 38) {
                if (e.cancelable) e.preventDefault();
                d.isGrabbed = true;
                d.isThrown = false;
                d.z = 22; // Terangkat sedikit ke udara
                d.vx = 0;
                d.vy = 0;
                d.vz = 0;

                this.dragState.duck = d;
                this.dragState.offsetX = d.x - x;
                this.dragState.offsetY = d.y - y;
                this.dragState.lastX = x;
                this.dragState.lastY = y;
                this.dragState.vx = 0;
                this.dragState.vy = 0;
                this.dragState.lastTime = Date.now();

                this.playSound('quack');
                this.state.ripples.push({ x: d.x, y: d.y + 8, radius: 4, maxRadius: 28, alpha: 0.7 });
                return;
            }
        }

        if (y > this.height * 0.54 && y < this.height * 0.88) {
            this.state.ripples.push({ x, y, radius: 2, maxRadius: 36, alpha: 0.75 });
            this.playSound('splash');
        }
    },

    handlePointerMove(e) {
        const ds = this.dragState;
        if (!ds.duck) return;
        if (e.cancelable) e.preventDefault();

        const { x, y } = this.getPointerPos(e);
        const now = Date.now();
        const dt = Math.max(8, now - ds.lastTime);

        const rawVx = ((x - ds.lastX) / dt) * 16;
        const rawVy = ((y - ds.lastY) / dt) * 16;
        ds.vx = ds.vx * 0.5 + rawVx * 0.5;
        ds.vy = ds.vy * 0.5 + rawVy * 0.5;
        if (Math.abs(rawVx) > 0.5) {
            ds.duck.facing = rawVx >= 0 ? 1 : -1;
        }

        ds.duck.x = Math.max(24, Math.min(this.width - 24, x + ds.offsetX));
        ds.duck.y = Math.max(this.height * 0.50, Math.min(this.height * 0.86, y + ds.offsetY));
        ds.duck.targetX = ds.duck.x;
        ds.duck.targetY = ds.duck.y;

        ds.lastX = x;
        ds.lastY = y;
        ds.lastTime = now;
    },

    handlePointerUp() {
        const ds = this.dragState;
        if (!ds.duck) return;

        const d = ds.duck;
        d.isGrabbed = false;
        ds.duck = null;

        // Batasi kekuatan lempar agar tidak terlalu ekstrem
        const speed = Math.hypot(ds.vx, ds.vy);
        if (speed > 2.2) {
            d.isThrown = true;
            d.vx = Math.max(-20, Math.min(20, ds.vx * 1.15));
            d.vy = Math.max(-14, Math.min(14, ds.vy * 0.85));
            d.vz = Math.min(9.5, 3.8 + speed * 0.3);
            this.playSound('quack');
        } else {
            // Dilepas pelan -> langsung jatuh lembut ke air
            d.isThrown = true;
            d.vx = 0;
            d.vy = 0;
            d.vz = 1.5;
        }
    },

    // =====================================================================
    // RENDER & GAME LOOP
    // =====================================================================
    drawSky(timeInfo) {
        const ctx = this.ctx, w = this.width, h = this.height, hour = timeInfo.hour;
        const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.45);
        if (hour >= 5 && hour < 8.5) {
            skyGrad.addColorStop(0, '#3b82f6'); skyGrad.addColorStop(0.6, '#93c5fd'); skyGrad.addColorStop(1, '#fed7aa');
        } else if (hour >= 8.5 && hour < 15.5) {
            skyGrad.addColorStop(0, '#0284c7'); skyGrad.addColorStop(0.55, '#38bdf8'); skyGrad.addColorStop(1, '#bae6fd');
        } else if (hour >= 15.5 && hour < 18.5) {
            skyGrad.addColorStop(0, '#4338ca'); skyGrad.addColorStop(0.45, '#ea580c'); skyGrad.addColorStop(1, '#fde047');
        } else {
            skyGrad.addColorStop(0, '#020617'); skyGrad.addColorStop(0.6, '#0f172a'); skyGrad.addColorStop(1, '#1e293b');
        }
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, w, h * 0.46);

        if (timeInfo.isNight) {
            const now = Date.now() / 1000;
            this.state.stars.forEach(s => {
                ctx.fillStyle = `rgba(255,255,255,${0.4 + Math.sin(now * 2 + s.twinkle) * 0.4})`;
                ctx.beginPath(); ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2); ctx.fill();
            });
        }

        if (hour >= 5.5 && hour < 18.5) {
            const dayProg = (hour - 5.5) / 13;
            const sunX = w * (0.1 + dayProg * 0.8);
            const sunY = h * (0.36 - Math.sin(dayProg * Math.PI) * 0.28);
            const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 85);
            glow.addColorStop(0, 'rgba(255,250,205,0.95)');
            glow.addColorStop(0.3, 'rgba(253,224,71,0.45)');
            glow.addColorStop(1, 'rgba(253,224,71,0)');
            ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sunX, sunY, 85, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#fef9c3'; ctx.beginPath(); ctx.arc(sunX, sunY, 22, 0, Math.PI * 2); ctx.fill();
        } else {
            const moonX = w * 0.78, moonY = h * 0.16;
            const moonGlow = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 60);
            moonGlow.addColorStop(0, 'rgba(226,232,240,0.6)');
            moonGlow.addColorStop(1, 'rgba(226,232,240,0)');
            ctx.fillStyle = moonGlow; ctx.beginPath(); ctx.arc(moonX, moonY, 60, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#f1f5f9'; ctx.beginPath(); ctx.arc(moonX, moonY, 18, 0, Math.PI * 2); ctx.fill();
        }

        ctx.fillStyle = timeInfo.isNight ? 'rgba(148,163,184,0.12)' : (hour >= 15.5 && hour < 18.5) ? 'rgba(254,215,170,0.55)' : 'rgba(255,255,255,0.65)';
        this.state.clouds.forEach(c => {
            c.x += c.speed;
            if (c.x - 100 > w) c.x = -100;
            ctx.save(); ctx.translate(c.x, c.y); ctx.scale(c.scale, c.scale);
            ctx.beginPath();
            ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.arc(24, -10, 32, 0, Math.PI * 2); ctx.arc(54, 0, 24, 0, Math.PI * 2);
            ctx.fill(); ctx.restore();
        });
    },

    drawMountains(timeInfo) {
        const ctx = this.ctx, w = this.width, horizonY = this.height * 0.42;
        ctx.fillStyle = timeInfo.isNight ? '#0f172a' : (timeInfo.phase === 'Sore' ? '#4c1d95' : '#475569');
        ctx.beginPath();
        ctx.moveTo(0, horizonY);
        ctx.quadraticCurveTo(w * 0.18, horizonY - 95, w * 0.38, horizonY - 18);
        ctx.quadraticCurveTo(w * 0.62, horizonY - 125, w * 0.85, horizonY - 25);
        ctx.lineTo(w, horizonY - 55); ctx.lineTo(w, horizonY + 10); ctx.lineTo(0, horizonY + 10);
        ctx.closePath(); ctx.fill();

        ctx.fillStyle = timeInfo.isNight ? '#064e3b' : '#15803d';
        ctx.beginPath();
        ctx.moveTo(0, horizonY + 4);
        ctx.quadraticCurveTo(w * 0.25, horizonY - 40, w * 0.52, horizonY - 6);
        ctx.quadraticCurveTo(w * 0.78, horizonY - 38, w, horizonY);
        ctx.lineTo(w, horizonY + 20); ctx.lineTo(0, horizonY + 20);
        ctx.closePath(); ctx.fill();
    },

    drawRiceField(timeInfo) {
        const ctx = this.ctx, w = this.width, horizonY = this.height * 0.42, waterStartY = this.height * 0.56;
        const fieldGrad = ctx.createLinearGradient(0, horizonY, 0, waterStartY);
        if (timeInfo.isNight) { fieldGrad.addColorStop(0, '#064e3b'); fieldGrad.addColorStop(1, '#022c22'); }
        else { fieldGrad.addColorStop(0, '#4d7c0f'); fieldGrad.addColorStop(1, '#3f6212'); }
        ctx.fillStyle = fieldGrad; ctx.fillRect(0, horizonY, w, waterStartY - horizonY + 15);

        const now = Date.now() / 650;
        this.state.ricePlants.forEach(p => {
            const sway = Math.sin(now + p.phase) * 5;
            ctx.strokeStyle = timeInfo.isNight ? '#14532d' : `rgb(${115 + p.colorOffset}, ${165 + p.colorOffset}, 32)`;
            ctx.lineWidth = 2; ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.quadraticCurveTo(p.x + sway * 0.5, p.y - p.height * 0.5, p.x + sway, p.y - p.height);
            ctx.stroke();
            if (!timeInfo.isNight) {
                ctx.fillStyle = '#eab308'; ctx.beginPath(); ctx.arc(p.x + sway, p.y - p.height, 1.8, 0, Math.PI * 2); ctx.fill();
            }
        });
    },

    drawWaterAndBanks(timeInfo) {
        const ctx = this.ctx, w = this.width, h = this.height, waterStartY = h * 0.56;
        const waterGrad = ctx.createLinearGradient(0, waterStartY, 0, h);
        if (timeInfo.isNight) { waterGrad.addColorStop(0, '#0f172a'); waterGrad.addColorStop(0.5, '#0c4a6e'); waterGrad.addColorStop(1, '#020617'); }
        else if (timeInfo.phase === 'Sore') { waterGrad.addColorStop(0, '#78350f'); waterGrad.addColorStop(0.4, '#0369a1'); waterGrad.addColorStop(1, '#1e3a8a'); }
        else { waterGrad.addColorStop(0, '#0284c7'); waterGrad.addColorStop(0.5, '#0369a1'); waterGrad.addColorStop(1, '#075985'); }
        ctx.fillStyle = waterGrad; ctx.fillRect(0, waterStartY, w, h - waterStartY);

        const now = Date.now() / 1000;
        ctx.strokeStyle = timeInfo.isNight ? 'rgba(148,163,184,0.12)' : 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 16; i++) {
            const wy = waterStartY + 14 + i * ((h - waterStartY) / 16);
            const wx = ((now * 18 + i * 97) % (w + 120)) - 60;
            ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + 45 + Math.sin(now + i) * 12, wy); ctx.stroke();
        }

        const bankGrad = ctx.createLinearGradient(0, h * 0.86, 0, h);
        bankGrad.addColorStop(0, timeInfo.isNight ? '#14532d' : '#65a30d');
        bankGrad.addColorStop(1, timeInfo.isNight ? '#052e16' : '#3f6212');
        ctx.fillStyle = bankGrad; ctx.beginPath();
        ctx.moveTo(0, h * 0.88);
        ctx.quadraticCurveTo(w * 0.35, h * 0.84, w * 0.65, h * 0.89);
        ctx.quadraticCurveTo(w * 0.85, h * 0.91, w, h * 0.86);
        ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();

        ctx.fillStyle = timeInfo.isNight ? '#1c1917' : '#78350f';
        ctx.fillRect(0, waterStartY - 4, w, 9);
    },

    drawDuck(d) {
        const ctx = this.ctx, now = Date.now() / 1000;
        const z = d.z || 0;
        const bob = (d.isGrabbed || d.isThrown) ? 0 : Math.sin(now * 3.5 + d.bobPhase) * 2.2;
        const baseScale = d.isAdult ? 1 : 0.65;
        const liftScale = d.isGrabbed ? 1.14 : (d.isThrown ? 1.06 : 1);
        const scale = baseScale * liftScale;

        // Bayangan tetap di permukaan air (mengecil saat bebek terangkat tinggi)
        ctx.save();
        ctx.translate(d.x, d.y + 12);
        const shadowRatio = Math.max(0.45, 1 - z / 90);
        ctx.fillStyle = `rgba(0,0,0,${(0.24 * shadowRatio).toFixed(2)})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, 20 * baseScale * shadowRatio, 6 * baseScale * shadowRatio, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Badan bebek (terangkat setinggi z)
        ctx.save();
        ctx.translate(d.x, d.y + bob - z);
        ctx.scale(d.facing * scale, scale);

        ctx.fillStyle = d.isAdult ? '#f8fafc' : '#fde047';
        ctx.strokeStyle = d.isAdult ? '#cbd5e1' : '#eab308';
        ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(-2, 4, 17, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = d.isAdult ? '#e2e8f0' : '#facc15'; ctx.beginPath(); ctx.ellipse(-5, 3, 10, 5.5, -0.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = d.isAdult ? '#f8fafc' : '#fde047'; ctx.beginPath(); ctx.moveTo(-16, 1); ctx.lineTo(-23, -5); ctx.lineTo(-14, 7); ctx.closePath(); ctx.fill();
        ctx.fillStyle = d.isAdult ? '#0f766e' : '#fef08a'; ctx.beginPath(); ctx.arc(11, -7, 8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(14, -9, 1.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.ellipse(21, -6, 5.5, 2.5, 0.1, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        if (d.isHungry && !d.isGrabbed && !d.isThrown) {
            const floatY = Math.sin(now * 5 + d.bobPhase) * 3;
            ctx.save(); ctx.translate(d.x, d.y - 28 * baseScale + floatY);
            ctx.fillStyle = 'rgba(220,38,38,0.92)'; ctx.beginPath(); ctx.roundRect(-26, -12, 52, 18, 9); ctx.fill();
            ctx.font = 'bold 9.5px Inter, sans-serif'; ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
            ctx.fillText('🌾 Lapar', 0, 0.5); ctx.restore();
        }
    },

    drawIncubatorOnMap(timeInfo) {
        const ctx = this.ctx, pos = this.getIncubatorPos(), inc = this.state.incubator;
        ctx.save(); ctx.translate(pos.x, pos.y);

        ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.beginPath(); ctx.ellipse(0, 22, 34, 9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = timeInfo.isNight ? '#78350f' : '#b45309'; ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(-28, -12, 56, 34, 6); ctx.fill(); ctx.stroke();

        ctx.fillStyle = timeInfo.isNight ? '#451a03' : '#7c2d12';
        ctx.beginPath(); ctx.moveTo(-34, -10); ctx.lineTo(0, -28); ctx.lineTo(34, -10); ctx.closePath(); ctx.fill();

        if (inc.hasEgg) {
            const glowPulse = 0.7 + Math.sin(Date.now() / 300) * 0.25;
            const glowGrad = ctx.createRadialGradient(0, 5, 2, 0, 5, 36);
            glowGrad.addColorStop(0, `rgba(253,224,71,${0.75 * glowPulse})`);
            glowGrad.addColorStop(0.5, `rgba(251,146,60,${0.4 * glowPulse})`);
            glowGrad.addColorStop(1, 'rgba(251,146,60,0)');
            ctx.fillStyle = glowGrad; ctx.beginPath(); ctx.arc(0, 5, 36, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = `rgba(254,240,138,${0.85 * glowPulse})`;
        } else {
            ctx.fillStyle = 'rgba(15,23,42,0.65)';
        }
        ctx.beginPath(); ctx.roundRect(-14, -4, 28, 18, 4); ctx.fill();
        ctx.strokeStyle = 'rgba(253,230,138,0.6)'; ctx.lineWidth = 1; ctx.stroke();

        if (inc.hasEgg) {
            const remaining = inc.durationMs - (Date.now() - inc.startTime);
            if (remaining <= 0) {
                ctx.font = '14px serif'; ctx.textAlign = 'center'; ctx.fillText('🐥', 0, 10);
            } else {
                ctx.fillStyle = '#fefce8'; ctx.strokeStyle = '#d6d3d1'; ctx.lineWidth = 1;
                ctx.beginPath(); ctx.ellipse(0, 6, 5.5, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(-1.8, 3.5, 1.5, 2.5, -0.3, 0, Math.PI * 2); ctx.fill();
            }
            const label = remaining <= 0 ? 'Siap Netas!' : this.formatRemainingTime(remaining);
            ctx.fillStyle = remaining <= 0 ? 'rgba(16,185,129,0.92)' : 'rgba(15,23,42,0.85)';
            ctx.beginPath(); ctx.roundRect(-42, -52, 84, 18, 8); ctx.fill();
            ctx.font = 'bold 9.5px Inter, sans-serif'; ctx.textAlign = 'center';
            ctx.fillStyle = remaining <= 0 ? '#fff' : '#fde047'; ctx.fillText(label, 0, -40);
        } else {
            ctx.fillStyle = 'rgba(15,23,42,0.75)'; ctx.beginPath(); ctx.roundRect(-34, -50, 68, 17, 8); ctx.fill();
            ctx.font = 'bold 9.5px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#cbd5e1'; ctx.fillText('Inkubator', 0, -38.5);
        }
        ctx.restore();
    },

    drawEggs() {
        const ctx = this.ctx, now = Date.now() / 1000;
        this.state.eggsOnGround.forEach(egg => {
            const bob = Math.sin(now * 2.5 + egg.phase) * 1.5;
            ctx.save(); ctx.translate(egg.x, egg.y + bob);
            ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.ellipse(0, 6, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.ellipse(0, 0, 7, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(-2.5, -3, 2, 3.5, -0.3, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
        });
    },

    updateLogic() {
        const now = Date.now(), timeInfo = this.getCurrentTimeInfo();
        const hungerDecay = this.adminMode ? 0 : 0.012;
        const s = this.state;
        const pondTop = this.height * 0.58;
        const pondBottom = this.height * 0.82;

        for (let i = s.ducks.length - 1; i >= 0; i--) {
            const d = s.ducks[i];

            // Jika sedang diangkat pemain, lewati pergerakan AI
            if (d.isGrabbed) continue;

            // Jika sedang dilempar di udara -> jalankan fisika lempar & gravitasi
            if (d.isThrown) {
                d.x += d.vx;
                d.y += d.vy;
                d.z = (d.z || 0) + (d.vz || 0);
                d.vz = (d.vz || 0) - 0.55; // Gravitasi

                // Pantulkan dari batas layar kiri/kanan
                if (d.x < 28) { d.x = 28; d.vx *= -0.6; d.facing = 1; }
                if (d.x > this.width - 28) { d.x = this.width - 28; d.vx *= -0.6; d.facing = -1; }
                if (d.y < pondTop) { d.y = pondTop; d.vy *= -0.5; }
                if (d.y > pondBottom) { d.y = pondBottom; d.vy *= -0.5; }

                // Mendarat di air
                if (d.z <= 0) {
                    d.z = 0;
                    d.vz = 0;
                    d.vx = 0;
                    d.vy = 0;
                    d.isThrown = false;
                    d.targetX = d.x;
                    d.targetY = d.y;
                    d.nextMoveTime = now + 1200 + Math.random() * 1500;
                    s.ripples.push({ x: d.x, y: d.y + 8, radius: 6, maxRadius: 44, alpha: 0.9 });
                    this.playSound('splash');
                    this.saveState();
                }
                continue;
            }

            d.hunger = Math.max(0, d.hunger - hungerDecay);
            if (d.hunger < 45) d.isHungry = true;

            if (d.hunger <= 0 && !this.adminMode) {
                d.starveTime = (d.starveTime || 0) + 1;
                if (d.starveTime > 360) {
                    s.ducks.splice(i, 1);
                    this.addFloatingText(d.x, d.y - 20, 'Bebek Mati 💀', '#f43f5e');
                    this.showToast('Seekor bebek mati karena terlalu lama tidak diberi makan!', 'error');
                    this.saveState();
                    this.updateHUD();
                    continue;
                }
            } else {
                d.starveTime = 0;
            }

            if (this.adminMode && !d.isAdult) {
                d.growthProgress += 0.6;
                if (d.growthProgress >= 100) {
                    d.isAdult = true; d.growthProgress = 100;
                    this.addFloatingText(d.x, d.y - 36, 'Dewasa! 🦆', '#fde047');
                    this.playSound('quack');
                    this.saveState();
                }
            }

            let targetPellet = null;
            if (d.isHungry && s.feedParticles.length > 0) {
                let minDist = Infinity;
                s.feedParticles.forEach(p => {
                    const dist = Math.hypot(p.x - d.x, p.y - d.y);
                    if (dist < minDist) { minDist = dist; targetPellet = p; }
                });
            }

            if (targetPellet) {
                d.targetX = targetPellet.x; d.targetY = targetPellet.y;
                if (Math.hypot(targetPellet.x - d.x, targetPellet.y - d.y) < 18) {
                    const idx = s.feedParticles.indexOf(targetPellet);
                    if (idx > -1) {
                        s.feedParticles.splice(idx, 1);
                        d.pelletsEaten += 1;
                        s.ripples.push({ x: d.x, y: d.y + 6, radius: 2, maxRadius: 20, alpha: 0.7 });
                        if (d.pelletsEaten >= 2) {
                            d.pelletsEaten = 0; d.hunger = 100; d.isHungry = false;
                            this.addFloatingText(d.x, d.y - 24, 'Kenyang! ✓', '#6ee7b7');
                            if (!d.isAdult) {
                                d.growthProgress += 34;
                                if (d.growthProgress >= 100) {
                                    d.isAdult = true; d.growthProgress = 100;
                                    this.addFloatingText(d.x, d.y - 40, 'Dewasa! 🦆', '#fde047');
                                    this.playSound('quack');
                                }
                            }
                            this.saveState();
                        }
                    }
                }
            }

            const dx = d.targetX - d.x, dy = d.targetY - d.y, dist = Math.hypot(dx, dy);
            if (dist > 3) {
                const moveSpeed = targetPellet ? d.speed * 1.6 : d.speed;
                d.x += (dx / dist) * moveSpeed; d.y += (dy / dist) * moveSpeed;
                d.facing = dx >= 0 ? 1 : -1;
            } else if (!targetPellet && now > d.nextMoveTime) {
                d.targetX = this.width * (0.1 + Math.random() * 0.8);
                d.targetY = this.height * (0.58 + Math.random() * 0.24);
                d.nextMoveTime = now + 2200 + Math.random() * 3500;
            }

            const todayStr = new Date().toDateString();
            if (this.adminMode) {
                if (d.isAdult && now - (d.lastAdminEggTime || 0) > 3000 && s.eggsOnGround.length < 25) {
                    s.eggsOnGround.push({ x: d.x, y: d.y + 8, phase: Math.random() * Math.PI * 2 });
                    d.lastAdminEggTime = now;
                    this.saveState();
                }
            } else if (d.isAdult && !d.isHungry && d.lastEggDate !== todayStr && s.eggsOnGround.length < 15) {
                s.eggsOnGround.push({ x: d.x, y: d.y + 8, phase: Math.random() * Math.PI * 2 });
                d.lastEggDate = todayStr;
                this.saveState();
            }
        }

        for (let i = s.ripples.length - 1; i >= 0; i--) {
            const r = s.ripples[i];
            r.radius += 0.7; r.alpha -= 0.018;
            if (r.alpha <= 0 || r.radius >= r.maxRadius) s.ripples.splice(i, 1);
        }

        for (let i = s.floatingTexts.length - 1; i >= 0; i--) {
            const t = s.floatingTexts[i];
            t.y -= 0.7; t.life -= 0.02;
            if (t.life <= 0) s.floatingTexts.splice(i, 1);
        }

        if (timeInfo.isNight) {
            s.fireflies.forEach(f => {
                f.x += f.vx; f.y += f.vy;
                if (f.x < 0 || f.x > this.width) f.vx *= -1;
                if (f.y < this.height * 0.42 || f.y > this.height * 0.92) f.vy *= -1;
            });
        }

        // Auto-save berkala setiap 5 detik
        if (now - this.lastSaveTime > 5000) {
            this.lastSaveTime = now;
            this.saveState();
        }

        if (Math.random() < 0.08) this.updateHUD();
    },

    gameLoop() {
        if (!this.ctx) return;
        const ctx = this.ctx, timeInfo = this.getCurrentTimeInfo();
        ctx.clearRect(0, 0, this.width, this.height);

        this.drawSky(timeInfo);
        this.drawMountains(timeInfo);
        this.drawRiceField(timeInfo);
        this.drawWaterAndBanks(timeInfo);
        this.drawIncubatorOnMap(timeInfo);

        this.state.ripples.forEach(r => {
            ctx.strokeStyle = `rgba(255,255,255,${r.alpha})`; ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.ellipse(r.x, r.y, r.radius, r.radius * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
        });

        ctx.fillStyle = '#d97706';
        this.state.feedParticles.forEach(f => {
            ctx.beginPath(); ctx.arc(f.x, f.y, f.size, 0, Math.PI * 2); ctx.fill();
        });

        this.drawEggs();
        this.state.ducks.sort((a, b) => (a.y + (a.isGrabbed ? 500 : 0)) - (b.y + (b.isGrabbed ? 500 : 0)));
        this.state.ducks.forEach(d => this.drawDuck(d));

        if (timeInfo.isNight) {
            const now = Date.now() / 1000;
            this.state.fireflies.forEach(f => {
                ctx.fillStyle = `rgba(253,224,71,${0.4 + Math.sin(now * 4 + f.phase) * 0.4})`;
                ctx.beginPath(); ctx.arc(f.x, f.y, 2.5, 0, Math.PI * 2); ctx.fill();
            });
        }

        this.state.floatingTexts.forEach(t => {
            ctx.font = 'bold 14px Inter, sans-serif'; ctx.fillStyle = t.color;
            ctx.globalAlpha = Math.max(0, t.life); ctx.textAlign = 'center';
            ctx.fillText(t.text, t.x, t.y); ctx.globalAlpha = 1.0;
        });

        this.updateLogic();
        this.animationId = requestAnimationFrame(() => this.gameLoop());
    }
};
