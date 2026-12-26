// kebun.js - Modul Mini-Game KebunKu 3D (Versi Identik & Terhubung ke Map)

const KebunKu3D = {
    container: null,
    scene: null,
    camera: null,
    renderer: null,
    raycaster: null,
    mouse: null,
    animationId: null,
    isLoadingThree: false,
    onExit: null,

    // ============================================================
    // DATA TANAMAN & KONFIGURASI GAME
    // ============================================================
    MAX_POTS: 25,
    POT_PRICE: 5,
    FERT_PRICE: 2,

    CROPS: {
        wortel: { id: 'wortel', name: 'Wortel', icon: '🥕', color: 0xF97316, growDays: 2, seedPrice: 2, sellPrice: 5 },
        tomat:  { id: 'tomat',  name: 'Tomat',  icon: '🍅', color: 0xEF4444, growDays: 3, seedPrice: 3, sellPrice: 8 },
        sawi:   { id: 'sawi',   name: 'Sawi',   icon: '🥬', color: 0x22C55E, growDays: 2, seedPrice: 2, sellPrice: 6 }
    },

    // Bank soal sederhana (pengganti soal.js jika belum tersedia di luar)
    BANK_SOAL: [
        { tanya: 'Bagian tumbuhan yang menyerap air dari tanah adalah?', pilihan: ['Akar', 'Daun', 'Bunga', 'Buah'], benar: 0 },
        { tanya: 'Proses tumbuhan membuat makanan sendiri dengan bantuan cahaya matahari disebut?', pilihan: ['Respirasi', 'Fotosintesis', 'Transpirasi', 'Evaporasi'], benar: 1 },
        { tanya: 'Warna hijau pada daun disebabkan oleh zat bernama?', pilihan: ['Klorofil', 'Melanin', 'Hemoglobin', 'Karoten'], benar: 0 },
        { tanya: 'Sayuran yang kaya akan vitamin A dan baik untuk mata adalah?', pilihan: ['Wortel', 'Garam', 'Gula', 'Tepung'], benar: 0 },
        { tanya: 'Agar tidak layu, tanaman sebaiknya?', pilihan: ['Disiram air', 'Disimpan di lemari', 'Diberi pasir', 'Ditutup plastik'], benar: 0 },
        { tanya: 'Air hujan berasal dari proses?', pilihan: ['Penguapan & kondensasi', 'Pembekuan', 'Peleburan', 'Pembakaran'], benar: 0 },
        { tanya: 'Bapak Pramuka Indonesia adalah?', pilihan: ['Sri Sultan Hamengkubuwono IX', 'Ir. Soekarno', 'Moh. Hatta', 'B.J. Habibie'], benar: 0 },
        { tanya: 'Lambang Gerakan Pramuka Indonesia adalah?', pilihan: ['Tunas Kelapa', 'Pohon Beringin', 'Bintang', 'Padi dan Kapas'], benar: 0 }
    ],

    // State Permainan
    state: null,
    quizQuestions: [],
    quizIndex: 0,
    slotMeshes: [],
    plantGroups: [],
    soilMeshes: [],
    toastTimer: null,

    initState() {
        this.state = {
            money: 10,
            day: 1,
            fertilizer: 3,
            unlockedPots: 2,
            selectedTool: 'water',
            seeds: { wortel: 2, tomat: 1, sawi: 1 },
            harvest: { wortel: 0, tomat: 0, sawi: 0 },
            slots: Array.from({ length: this.MAX_POTS }, () => ({
                crop: null,
                age: 0,
                wateredToday: false,
                wilted: false
            }))
        };
    },

    getQuizQuestions(kategori = 'pramuka', jumlah = 5) {
        if (typeof ambilSoalAcak === 'function') {
            const hasil = ambilSoalAcak(kategori, jumlah);
            if (Array.isArray(hasil) && hasil.length > 0) return hasil;
        }
        const shuffled = [...this.BANK_SOAL].sort(() => Math.random() - 0.5);
        return shuffled.slice(0, jumlah);
    },

    loadThreeJS() {
        return new Promise((resolve, reject) => {
            if (typeof THREE !== 'undefined') {
                resolve();
                return;
            }
            const script = document.createElement('script');
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
            script.async = true;
            script.onload = () => resolve();
            script.onerror = () => reject(new Error('Gagal memuat Three.js. Periksa koneksi internet.'));
            document.head.appendChild(script);
        });
    },

    /**
     * Memulai Mini-Game KebunKu 3D
     */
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

        if (!this.state) this.initState();
        this.slotMeshes = [];
        this.plantGroups = [];
        this.soilMeshes = [];

        this.buildUI();
        this.init3D();
        this.selectTool('water');
    },

    /**
     * Menutup & membersihkan Mini-Game KebunKu 3D
     */
    stop() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
        window.removeEventListener('resize', this._onResize);
        if (this.renderer && this.renderer.domElement) {
            this.renderer.domElement.removeEventListener('pointerdown', this._onPointerDown);
            this.renderer.dispose();
            this.renderer = null;
        }
        if (this.container) {
            this.container.remove();
            this.container = null;
        }
        if (this.onExit) this.onExit();
    },

    buildUI() {
        const styleId = 'kebunku-3d-style';
        if (!document.getElementById(styleId)) {
            const style = document.createElement('style');
            style.id = styleId;
            style.textContent = `
                .kebun-tool-btn.active {
                    outline: 3px solid #facc15;
                    transform: scale(1.08);
                    background: #065f46 !important;
                }
                .kebun-harvest-popup {
                    position: fixed;
                    transform: translate(-50%, -100%);
                    padding: 4px 9px;
                    border-radius: 999px;
                    font-weight: 800;
                    font-size: 13px;
                    color: #0f172a;
                    border: 2px solid #ffffff;
                    box-shadow: 0 4px 10px rgba(0,0,0,0.35);
                    cursor: pointer;
                    z-index: 10002;
                    white-space: nowrap;
                }
            `;
            document.head.appendChild(style);
        }

        this.container = document.createElement('div');
        this.container.id = 'kebunku-3d-overlay';
        this.container.style.cssText = 'position:fixed;inset:0;z-index:10000;background:linear-gradient(180deg,#7dd3fc 0%,#bae6fd 55%,#4ade80 100%);overflow:hidden;font-family:"Fredoka","Segoe UI",sans-serif;user-select:none;';

        this.container.innerHTML = `
            <!-- Canvas 3D -->
            <div id="kb-canvas-container" style="position:fixed;inset:0;z-index:10000;"></div>

            <!-- Layer Popup Panen / Siram / Tanam -->
            <div id="kb-harvest-popups" style="position:fixed;inset:0;pointer-events:none;z-index:10001;"></div>

            <!-- HUD Atas -->
            <div style="position:fixed;top:12px;left:12px;right:12px;display:flex;justify-content:space-between;align-items:center;gap:8px;z-index:10003;pointer-events:none;flex-wrap:wrap;">
                <div style="display:flex;align-items:center;gap:6px;pointer-events:auto;flex-wrap:wrap;">
                    <div style="background:rgba(15,23,42,0.88);color:#facc15;border:2px solid #facc15;border-radius:14px;padding:6px 12px;font-weight:800;font-size:13px;">
                        💰 <span id="kb-ui-money">10</span>
                    </div>
                    <div style="background:rgba(15,23,42,0.88);color:#ffffff;border:2px solid #38bdf8;border-radius:14px;padding:6px 12px;font-weight:800;font-size:13px;">
                        ☀️ Hari <span id="kb-ui-day">1</span>
                    </div>
                    <div style="background:rgba(15,23,42,0.88);color:#86efac;border:2px solid #22c55e;border-radius:14px;padding:6px 12px;font-weight:800;font-size:13px;">
                        🧪 <span id="kb-ui-fert">3</span>
                    </div>
                </div>
                <div style="display:flex;align-items:center;gap:6px;pointer-events:auto;">
                    <button id="kb-btn-help" style="background:rgba(15,23,42,0.88);color:#fff;border:2px solid #94a3b8;border-radius:12px;padding:6px 10px;font-weight:700;font-size:12px;cursor:pointer;">❓</button>
                    <button id="kb-btn-exit" style="background:#ef4444;color:#fff;border:2px solid #fff;border-radius:12px;padding:6px 12px;font-weight:800;font-size:12px;cursor:pointer;box-shadow:0 3px 8px rgba(0,0,0,0.3);">Keluar</button>
                </div>
            </div>

            <!-- Toast -->
            <div id="kb-toast" style="display:none;position:fixed;top:62px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,0.92);color:#fde047;border:2px solid #facc15;padding:7px 16px;border-radius:999px;font-weight:700;font-size:12px;z-index:10010;text-align:center;max-width:88%;"></div>

            <!-- Toolbar Bawah -->
            <div style="position:fixed;bottom:14px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:8px;background:rgba(15,23,42,0.86);padding:8px 12px;border-radius:20px;border:2px solid rgba(255,255,255,0.25);z-index:10003;backdrop-filter:blur(6px);">
                <button id="kb-btn-tool-water" class="kebun-tool-btn" style="background:#0284c7;color:#fff;border:2px solid #fff;border-radius:14px;padding:8px 12px;font-weight:800;font-size:12px;cursor:pointer;">💧 Siram</button>
                <button id="kb-btn-tool-fert" class="kebun-tool-btn" style="background:#16a34a;color:#fff;border:2px solid #fff;border-radius:14px;padding:8px 12px;font-weight:800;font-size:12px;cursor:pointer;">🧪 Pupuk</button>
                <button id="kb-btn-basket" style="background:#d97706;color:#fff;border:2px solid #fff;border-radius:14px;padding:8px 12px;font-weight:800;font-size:12px;cursor:pointer;">🧺 Keranjang</button>
                <button id="kb-btn-shop" style="background:#4f46e5;color:#fff;border:2px solid #fff;border-radius:14px;padding:8px 12px;font-weight:800;font-size:12px;cursor:pointer;">🏪 Toko</button>
                <button id="kb-btn-nextday" style="background:#f59e0b;color:#0f172a;border:2px solid #fff;border-radius:14px;padding:8px 12px;font-weight:800;font-size:12px;cursor:pointer;">🌙 Besok</button>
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
                        <li>Klik <b>Keranjang</b> untuk memilih bibit lalu tanam di pot kosong.</li>
                        <li>Siram tanaman setiap hari agar tumbuh dan tidak layu.</li>
                        <li>Gunakan <b>Pupuk</b> untuk menyembuhkan tanaman layu atau mempercepat panen.</li>
                        <li>Tekan <b>Besok</b> untuk berganti hari.</li>
                        <li>Jual hasil panen di <b>Toko</b> untuk membeli pot & bibit baru.</li>
                    </ul>
                </div>
            </div>

            <!-- Modal Kuis -->
            <div id="kb-modal-quiz" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.75);z-index:10008;align-items:center;justify-content:center;padding:12px;">
                <div style="background:#ffffff;color:#0f172a;border:3px solid #f59e0b;border-radius:24px;width:100%;max-width:380px;padding:18px;">
                    <h3 style="margin:0 0 6px 0;font-size:15px;font-weight:900;color:#b45309;">🎁 Kuis Bantuan Uang (<span id="kb-quiz-progress">1</span>/5)</h3>
                    <p id="kb-quiz-question" style="font-size:14px;font-weight:700;margin:0 0 12px 0;"></p>
                    <div id="kb-quiz-options" style="display:flex;flex-direction:column;gap:8px;"></div>
                    <div id="kb-quiz-feedback" style="margin-top:10px;font-size:12px;font-weight:800;text-align:center;color:#059669;"></div>
                </div>
            </div>
        `;

        document.body.appendChild(this.container);
        this.bindUIEvents();
    },

    bindUIEvents() {
        this.container.querySelector('#kb-btn-exit').onclick = () => this.stop();
        this.container.querySelector('#kb-btn-help').onclick = () => this.openModal('kb-modal-help');
        this.container.querySelector('#kb-btn-tool-water').onclick = () => this.selectTool('water');
        this.container.querySelector('#kb-btn-tool-fert').onclick = () => this.selectTool('fertilizer');
        this.container.querySelector('#kb-btn-basket').onclick = () => this.openBasket();
        this.container.querySelector('#kb-btn-shop').onclick = () => this.openShop();
        this.container.querySelector('#kb-btn-nextday').onclick = () => this.nextDay();
        this.container.querySelector('#kb-tab-seed').onclick = () => this.switchBasketTab('seed');
        this.container.querySelector('#kb-tab-harvest').onclick = () => this.switchBasketTab('harvest');

        this.container.querySelectorAll('[data-close]').forEach(btn => {
            btn.onclick = () => this.closeModal(btn.getAttribute('data-close'));
        });
    },

    // ============================================================
    // INISIALISASI THREE.JS 3D (IDENTIK DENGAN VERSI ASLI)
    // ============================================================
    init3D() {
        const canvasContainer = this.container.querySelector('#kb-canvas-container');
        this.scene = new THREE.Scene();

        this.camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 150);
        this.camera.position.set(0, 12.5, 11.8);
        this.camera.lookAt(0, 0, 0.2);

        this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        canvasContainer.appendChild(this.renderer.domElement);

        // Pencahayaan hangat seperti taman pagi
        const hemiLight = new THREE.HemisphereLight(0xffffff, 0x4caf50, 0.85);
        this.scene.add(hemiLight);

        const dirLight = new THREE.DirectionalLight(0xfffbeb, 0.9);
        dirLight.position.set(8, 16, 10);
        dirLight.castShadow = true;
        dirLight.shadow.mapSize.width = 1024;
        dirLight.shadow.mapSize.height = 1024;
        dirLight.shadow.camera.near = 2;
        dirLight.shadow.camera.far = 45;
        dirLight.shadow.camera.left = -12;
        dirLight.shadow.camera.right = 12;
        dirLight.shadow.camera.top = 12;
        dirLight.shadow.camera.bottom = -12;
        this.scene.add(dirLight);

        // Meja kayu putih 5x5
        const tableMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
        const tableTop = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.45, 11.0), tableMat);
        tableTop.position.y = -0.22;
        tableTop.receiveShadow = true;
        tableTop.castShadow = true;
        this.scene.add(tableTop);

        // 4 Kaki meja
        const legMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.7 });
        const legGeo = new THREE.BoxGeometry(0.45, 3.0, 0.45);
        const legOffset = 4.9;
        [
            [-legOffset, -legOffset],
            [legOffset, -legOffset],
            [-legOffset, legOffset],
            [legOffset, legOffset]
        ].forEach(([lx, lz]) => {
            const leg = new THREE.Mesh(legGeo, legMat);
            leg.position.set(lx, -1.8, lz);
            leg.castShadow = true;
            leg.receiveShadow = true;
            this.scene.add(leg);
        });

        // Hamparan rumput hijau 3D dengan tekstur prosedural
        const grassCanvas = document.createElement('canvas');
        grassCanvas.width = 256;
        grassCanvas.height = 256;
        const gctx = grassCanvas.getContext('2d');
        gctx.fillStyle = '#4CAF50';
        gctx.fillRect(0, 0, 256, 256);

        const grassShades = ['#388E3C', '#43A047', '#66BB6A', '#2E7D32', '#7CB342'];
        for (let i = 0; i < 1800; i++) {
            gctx.fillStyle = grassShades[Math.floor(Math.random() * grassShades.length)];
            const gx = Math.random() * 256;
            const gy = Math.random() * 256;
            const gw = 1.5 + Math.random() * 2.5;
            const gh = 6 + Math.random() * 10;
            gctx.fillRect(gx, gy, gw, gh);
        }

        const grassTexture = new THREE.CanvasTexture(grassCanvas);
        grassTexture.wrapS = THREE.RepeatWrapping;
        grassTexture.wrapT = THREE.RepeatWrapping;
        grassTexture.repeat.set(18, 18);

        const grassMat = new THREE.MeshStandardMaterial({ map: grassTexture, roughness: 0.95 });
        const grassGround = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), grassMat);
        grassGround.rotation.x = -Math.PI / 2;
        grassGround.position.y = -3.3;
        grassGround.receiveShadow = true;
        this.scene.add(grassGround);

        // Rumpun rumput 3D di sekeliling meja (dipulihkan agar identik dengan versi awal)
        const bladeMatDark = new THREE.MeshStandardMaterial({ color: 0x2E7D32, roughness: 0.8 });
        const bladeMatLight = new THREE.MeshStandardMaterial({ color: 0x66BB6A, roughness: 0.8 });
        const bladeGeo = new THREE.ConeGeometry(0.14, 0.9, 5);
        for (let i = 0; i < 90; i++) {
            const angle = Math.random() * Math.PI * 2;
            const dist = 7.2 + Math.random() * 11;
            const tx = Math.cos(angle) * dist;
            const tz = Math.sin(angle) * dist;

            const tuft = new THREE.Group();
            tuft.position.set(tx, -3.3, tz);

            for (let b = 0; b < 3; b++) {
                const blade = new THREE.Mesh(bladeGeo, b % 2 === 0 ? bladeMatDark : bladeMatLight);
                blade.position.set((b - 1) * 0.14, 0.35, (Math.random() - 0.5) * 0.14);
                blade.rotation.z = (b - 1) * 0.25;
                blade.rotation.y = Math.random() * Math.PI;
                blade.scale.y = 0.7 + Math.random() * 0.7;
                tuft.add(blade);
            }
            this.scene.add(tuft);
        }

        // Buat 25 slot (5 baris x 5 kolom) tanpa alas bambu
        const cols = 5, rows = 5;
        const spacingX = 1.95, spacingZ = 1.95;
        const startX = -((cols - 1) * spacingX) / 2;
        const startZ = -((rows - 1) * spacingZ) / 2;

        const matPot = new THREE.MeshStandardMaterial({ color: 0xB45309, roughness: 0.65 });
        const matRim = new THREE.MeshStandardMaterial({ color: 0x92400E, roughness: 0.6 });

        for (let i = 0; i < this.MAX_POTS; i++) {
            const r = Math.floor(i / cols);
            const c = i % cols;
            const x = startX + c * spacingX;
            const z = startZ + r * spacingZ;

            const group = new THREE.Group();
            group.position.set(x, 0, z);
            this.scene.add(group);

            // Pot terakota langsung di atas meja
            const potGroup = new THREE.Group();
            const potBody = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.48, 0.75, 18), matPot);
            potBody.position.y = 0.38;
            potBody.castShadow = true;
            potBody.receiveShadow = true;
            potGroup.add(potBody);

            const potRim = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.72, 0.16, 18), matRim);
            potRim.position.y = 0.74;
            potRim.castShadow = true;
            potGroup.add(potRim);

            // Tanah di dalam pot
            const soilMat = new THREE.MeshStandardMaterial({ color: 0x8B5A2B, roughness: 1 });
            const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.64, 0.08, 16), soilMat);
            soil.position.y = 0.76;
            soil.receiveShadow = true;
            potGroup.add(soil);
            this.soilMeshes.push(soil);

            group.add(potGroup);

            // Grup untuk model sayuran 3D
            const plantG = new THREE.Group();
            plantG.position.y = 0.80;
            potGroup.add(plantG);
            this.plantGroups.push(plantG);

            // Hitbox klik diperbesar
            const hitMesh = new THREE.Mesh(
                new THREE.BoxGeometry(1.95, 2.8, 1.95),
                new THREE.MeshBasicMaterial({ visible: false })
            );
            hitMesh.position.y = 1.1;
            hitMesh.userData = { slotIndex: i };
            group.add(hitMesh);

            this.slotMeshes.push({ group, potGroup, hitMesh });
        }

        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();

        this._onPointerDown = (e) => this.onPointerDown(e);
        this._onResize = () => this.onResize();
        this.renderer.domElement.addEventListener('pointerdown', this._onPointerDown);
        window.addEventListener('resize', this._onResize);

        this.onResize();
        this.updateAllSlots3D();
        this.animate();
    },

    onResize() {
        if (!this.camera || !this.renderer) return;
        const w = window.innerWidth;
        const h = window.innerHeight;
        const isPortrait = h > w;

        this.camera.aspect = w / h;
        if (isPortrait) {
            this.camera.fov = 58;
            this.camera.position.set(0, 17.5, 15.5);
        } else {
            this.camera.fov = 46;
            this.camera.position.set(0, 12.5, 11.8);
        }
        this.camera.lookAt(0, 0, 0.2);
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(w, h);
    },

    rebuildPlant3D(index) {
        const slot = this.state.slots[index];
        const pg = this.plantGroups[index];
        while (pg.children.length > 0) pg.remove(pg.children[0]);

        this.slotMeshes[index].potGroup.visible = index < this.state.unlockedPots;
        this.soilMeshes[index].material.color.setHex(slot.wateredToday ? 0x3E2723 : 0x8B5A2B);

        if (!slot.crop) return;

        const crop = this.CROPS[slot.crop];
        const ratio = Math.min(1, slot.age / crop.growDays);
        const scale = 0.45 + ratio * 0.75;

        const leafColor = slot.wilted ? 0x8D6E63 : 0x2E7D32;
        const leafMat = new THREE.MeshStandardMaterial({ color: leafColor, roughness: 0.7 });

        for (let i = 0; i < 4; i++) {
            const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.55, 6), leafMat);
            const angle = (i * Math.PI) / 2;
            leaf.position.set(Math.cos(angle) * 0.16, 0.25, Math.sin(angle) * 0.16);
            leaf.rotation.z = slot.wilted ? 0.9 : 0.35;
            leaf.rotation.y = -angle;
            pg.add(leaf);
        }

        if (ratio >= 0.5) {
            if (slot.crop === 'wortel') {
                const body = new THREE.Mesh(
                    new THREE.ConeGeometry(0.22, 0.55, 10),
                    new THREE.MeshStandardMaterial({ color: slot.wilted ? 0xA1887F : crop.color })
                );
                body.rotation.x = Math.PI;
                body.position.y = 0.18;
                pg.add(body);
            } else if (slot.crop === 'tomat') {
                for (let i = 0; i < (ratio >= 1 ? 3 : 1); i++) {
                    const tom = new THREE.Mesh(
                        new THREE.SphereGeometry(0.18, 12, 12),
                        new THREE.MeshStandardMaterial({ color: slot.wilted ? 0x795548 : crop.color })
                    );
                    const a = (i * Math.PI * 2) / 3;
                    tom.position.set(Math.cos(a) * 0.18, 0.35 + (i % 2) * 0.12, Math.sin(a) * 0.18);
                    pg.add(tom);
                }
            } else if (slot.crop === 'sawi') {
                const sawi = new THREE.Mesh(
                    new THREE.DodecahedronGeometry(0.32, 0),
                    new THREE.MeshStandardMaterial({ color: slot.wilted ? 0x8D6E63 : crop.color })
                );
                sawi.position.y = 0.28;
                pg.add(sawi);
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
                label = '🌱';
                bgStyle = 'linear-gradient(135deg, #BBF7D0, #22C55E)';
                onClickAction = (e) => {
                    e.stopPropagation();
                    if (this.state.selectedTool.startsWith('seed:')) this.interactWithSlot(i);
                    else this.openBasket();
                };
            } else {
                const crop = this.CROPS[slot.crop];
                if (slot.wilted) {
                    label = '🧪';
                    bgStyle = 'linear-gradient(135deg, #FCA5A5, #EF4444)';
                    onClickAction = (e) => { e.stopPropagation(); this.selectTool('fertilizer'); this.interactWithSlot(i); };
                } else if (slot.age >= crop.growDays) {
                    label = `✨${crop.icon}`;
                    bgStyle = 'linear-gradient(135deg, #FDE047, #F59E0B)';
                    onClickAction = (e) => { e.stopPropagation(); this.harvestSlot(i); };
                } else if (!slot.wateredToday) {
                    label = '💧';
                    bgStyle = 'linear-gradient(135deg, #BAE6FD, #0EA5E9)';
                    onClickAction = (e) => { e.stopPropagation(); this.selectTool('water'); this.interactWithSlot(i); };
                } else {
                    return;
                }
            }

            const pos = new THREE.Vector3();
            this.slotMeshes[i].group.getWorldPosition(pos);
            pos.y += 2.15;
            pos.project(this.camera);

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
        if (this.renderer && this.scene && this.camera) {
            this.renderer.render(this.scene, this.camera);
            this.updateHarvestPopups();
        }
    },

    onPointerDown(event) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersects = this.raycaster.intersectObjects(this.slotMeshes.map(s => s.hitMesh));
        if (intersects.length > 0) this.interactWithSlot(intersects[0].object.userData.slotIndex);
    },

    interactWithSlot(index) {
        const slot = this.state.slots[index];
        if (index >= this.state.unlockedPots) {
            this.showToast('Pot terkunci! Beli pot baru di Toko 🏪');
            return;
        }
        if (slot.crop && !slot.wilted && slot.age >= this.CROPS[slot.crop].growDays) {
            this.harvestSlot(index);
            return;
        }
        if (this.state.selectedTool.startsWith('seed:')) {
            const cropId = this.state.selectedTool.split(':')[1];
            if (slot.crop) return this.showToast('Pot ini sudah ada tanamannya!');
            if (this.state.seeds[cropId] <= 0) return this.showToast('Bibit habis! Beli di Toko 🏪');
            this.state.seeds[cropId]--;
            slot.crop = cropId;
            slot.age = 0;
            slot.wateredToday = false;
            slot.wilted = false;
            this.showToast(`Menanam ${this.CROPS[cropId].name} ${this.CROPS[cropId].icon}!`);
            this.selectTool('water');
            this.updateAllSlots3D();
            return;
        }
        if (this.state.selectedTool === 'water') {
            if (!slot.crop) return this.showToast('Pot kosong! Pilih bibit di Keranjang 🧺');
            if (slot.wilted) return this.showToast('Tanaman layu! Gunakan Pupuk 🧪');
            if (slot.wateredToday) return this.showToast('Tanaman sudah disiram hari ini!');
            slot.wateredToday = true;
            this.showToast(`Berhasil menyiram ${this.CROPS[slot.crop].name}! 💧`);
            this.updateAllSlots3D();
            return;
        }
        if (this.state.selectedTool === 'fertilizer') {
            if (!slot.crop) return this.showToast('Pot masih kosong.');
            if (this.state.fertilizer <= 0) return this.showToast('Pupuk habis! Beli di Toko 🏪');
            this.state.fertilizer--;
            if (slot.wilted) {
                slot.wilted = false;
                slot.wateredToday = true;
                this.showToast('Tanaman kembali segar berkat pupuk! ✨');
            } else {
                slot.age += 1;
                this.showToast('Pertumbuhan dipercepat! 🚀');
            }
            this.updateAllSlots3D();
        }
    },

    harvestSlot(index) {
        const slot = this.state.slots[index];
        if (!slot.crop) return;
        const crop = this.CROPS[slot.crop];
        this.state.harvest[slot.crop]++;
        slot.crop = null;
        slot.age = 0;
        slot.wateredToday = false;
        slot.wilted = false;
        this.showToast(`Panen 1 ${crop.name} ${crop.icon}! Cek di Keranjang.`);
        this.updateAllSlots3D();
    },

    nextDay() {
        this.state.day++;
        let wiltedCount = 0;
        this.state.slots.forEach(slot => {
            if (!slot.crop) return;
            if (slot.wateredToday && !slot.wilted) slot.age++;
            else if (!slot.wateredToday) { slot.wilted = true; wiltedCount++; }
            slot.wateredToday = false;
        });
        this.showToast(wiltedCount > 0 ? `Hari ${this.state.day}: ${wiltedCount} tanaman layu! Beri pupuk 🧪.` : `Hari ${this.state.day} dimulai!`);
        this.updateAllSlots3D();
    },

    selectTool(tool) {
        this.state.selectedTool = tool;
        this.container?.querySelectorAll('.kebun-tool-btn').forEach(b => b.classList.remove('active'));
        if (tool === 'water') this.container?.querySelector('#kb-btn-tool-water')?.classList.add('active');
        if (tool === 'fertilizer') this.container?.querySelector('#kb-btn-tool-fert')?.classList.add('active');
    },

    updateUI() {
        if (!this.container) return;
        this.container.querySelector('#kb-ui-money').innerText = this.state.money;
        this.container.querySelector('#kb-ui-day').innerText = this.state.day;
        this.container.querySelector('#kb-ui-fert').innerText = this.state.fertilizer;
        this.container.querySelector('#kb-shop-money').innerText = this.state.money;
        this.container.querySelector('#kb-shop-pots').innerText = this.state.unlockedPots;
    },

    showToast(msg) {
        const t = this.container?.querySelector('#kb-toast');
        if (!t) return;
        t.innerText = msg;
        t.style.display = 'block';
        clearTimeout(this.toastTimer);
        this.toastTimer = setTimeout(() => { if (t) t.style.display = 'none'; }, 2200);
    },

    openModal(id) {
        const el = this.container?.querySelector('#' + id);
        if (el) el.style.display = 'flex';
    },

    closeModal(id) {
        const el = this.container?.querySelector('#' + id);
        if (el) el.style.display = 'none';
    },

    openBasket() {
        this.switchBasketTab('seed');
        this.openModal('kb-modal-basket');
    },

    switchBasketTab(tab) {
        const seedBtn = this.container.querySelector('#kb-tab-seed');
        const harvBtn = this.container.querySelector('#kb-tab-harvest');
        const seedDiv = this.container.querySelector('#kb-basket-seed-content');
        const harvDiv = this.container.querySelector('#kb-basket-harvest-content');

        if (tab === 'seed') {
            seedBtn.style.background = '#b45309'; seedBtn.style.color = '#fff';
            harvBtn.style.background = '#fde68a'; harvBtn.style.color = '#78350f';
            seedDiv.style.display = 'flex'; harvDiv.style.display = 'none';
            seedDiv.innerHTML = Object.values(this.CROPS).map(c => `
                <div style="background:#fff;border:2px solid #fde68a;border-radius:14px;padding:10px;display:flex;justify-content:space-between;align-items:center;">
                    <div style="display:flex;align-items:center;gap:10px;">
                        <span style="font-size:24px;">${c.icon}</span>
                        <div><div style="font-weight:800;font-size:13px;">Bibit ${c.name}</div><div style="font-size:11px;color:#64748b;">Stok: ${this.state.seeds[c.id]} • ${c.growDays} hari</div></div>
                    </div>
                    <button onclick="KebunKu3D.pickSeed('${c.id}')" style="background:#059669;color:#fff;border:none;border-radius:10px;padding:6px 12px;font-weight:800;font-size:12px;cursor:pointer;opacity:${this.state.seeds[c.id] <= 0 ? 0.4 : 1};">Tanam</button>
                </div>
            `).join('');
        } else {
            harvBtn.style.background = '#b45309'; harvBtn.style.color = '#fff';
            seedBtn.style.background = '#fde68a'; seedBtn.style.color = '#78350f';
            harvDiv.style.display = 'flex'; seedDiv.style.display = 'none';
            harvDiv.innerHTML = Object.values(this.CROPS).map(c => `
                <div style="background:#fff;border:2px solid #fde68a;border-radius:14px;padding:10px;display:flex;justify-content:space-between;align-items:center;">
                    <div style="display:flex;align-items:center;gap:10px;">
                        <span style="font-size:24px;">${c.icon}</span>
                        <div><div style="font-weight:800;font-size:13px;">${c.name}</div><div style="font-size:11px;color:#64748b;">Jual: 💰 ${c.sellPrice}</div></div>
                    </div>
                    <span style="background:#fef3c7;padding:4px 10px;border-radius:10px;font-weight:900;font-size:13px;">x${this.state.harvest[c.id]}</span>
                </div>
            `).join('');
        }
    },

    pickSeed(cropId) {
        if (this.state.seeds[cropId] <= 0) return this.showToast('Bibit habis! Beli di Toko 🏪');
        this.selectTool('seed:' + cropId);
        this.closeModal('kb-modal-basket');
        this.showToast(`Pilih pot kosong untuk menanam ${this.CROPS[cropId].name} ${this.CROPS[cropId].icon}`);
    },

    openShop() {
        this.renderShop();
        this.openModal('kb-modal-shop');
    },

    renderShop() {
        this.updateUI();
        const content = this.container.querySelector('#kb-shop-content');
        let html = `<div style="font-size:11px;font-weight:900;color:#4338ca;text-transform:uppercase;">Beli Bibit</div>`;
        Object.values(this.CROPS).forEach(c => {
            html += `<div style="background:#fff;border:1px solid #c7d2fe;border-radius:14px;padding:8px 10px;display:flex;justify-content:space-between;align-items:center;">
                <div style="display:flex;align-items:center;gap:8px;"><span style="font-size:22px;">${c.icon}</span><div><div style="font-weight:800;font-size:13px;">Bibit ${c.name}</div><div style="font-size:11px;color:#64748b;">Stok: ${this.state.seeds[c.id]}</div></div></div>
                <button onclick="KebunKu3D.buySeed('${c.id}')" style="background:#4f46e5;color:#fff;border:none;border-radius:10px;padding:6px 10px;font-weight:800;font-size:12px;cursor:pointer;">Beli 💰 ${c.seedPrice}</button>
            </div>`;
        });
        html += `<div style="font-size:11px;font-weight:900;color:#4338ca;text-transform:uppercase;margin-top:6px;">Perlengkapan & Pot</div>
            <div style="background:#fff;border:1px solid #c7d2fe;border-radius:14px;padding:8px 10px;display:flex;justify-content:space-between;align-items:center;">
                <div style="display:flex;align-items:center;gap:8px;"><span style="font-size:22px;">🧪</span><div><div style="font-weight:800;font-size:13px;">Pupuk</div><div style="font-size:11px;color:#64748b;">Punya: ${this.state.fertilizer}</div></div></div>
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

    checkMoneyZero() {
        if (this.state.money <= 0) {
            this.state.money = 0;
            this.updateUI();
            this.startQuiz();
        }
    },

    buySeed(cropId) {
        const c = this.CROPS[cropId];
        if (this.state.money < c.seedPrice) { this.showToast('Uang tidak cukup!'); return this.checkMoneyZero(); }
        this.state.money -= c.seedPrice;
        this.state.seeds[cropId]++;
        this.renderShop();
        this.checkMoneyZero();
    },

    buyFertilizer() {
        if (this.state.money < this.FERT_PRICE) { this.showToast('Uang tidak cukup!'); return this.checkMoneyZero(); }
        this.state.money -= this.FERT_PRICE;
        this.state.fertilizer++;
        this.renderShop();
        this.checkMoneyZero();
    },

    buyPot() {
        if (this.state.unlockedPots >= this.MAX_POTS) return this.showToast('Semua pot sudah terbuka!');
        if (this.state.money < this.POT_PRICE) { this.showToast('Uang tidak cukup!'); return this.checkMoneyZero(); }
        this.state.money -= this.POT_PRICE;
        this.state.unlockedPots++;
        this.updateAllSlots3D();
        this.renderShop();
        this.checkMoneyZero();
    },

    sellCrop(cropId) {
        if (this.state.harvest[cropId] <= 0) return this.showToast('Tidak ada hasil panen untuk dijual.');
        this.state.harvest[cropId]--;
        this.state.money += this.CROPS[cropId].sellPrice;
        this.showToast(`Terjual! +💰 ${this.CROPS[cropId].sellPrice}`);
        this.renderShop();
    },

    startQuiz() {
        this.closeModal('kb-modal-shop');
        this.closeModal('kb-modal-basket');
        this.quizQuestions = this.getQuizQuestions('pramuka', 5);
        this.quizIndex = 0;
        this.container.querySelector('#kb-quiz-feedback').innerText = '';
        this.openModal('kb-modal-quiz');
        this.renderQuizQuestion();
    },

    renderQuizQuestion() {
        const q = this.quizQuestions[this.quizIndex];
        this.container.querySelector('#kb-quiz-progress').innerText = this.quizIndex + 1;
        this.container.querySelector('#kb-quiz-question').innerText = q.tanya;
        this.container.querySelector('#kb-quiz-options').innerHTML = q.pilihan.map((opt, idx) => `
            <button onclick="KebunKu3D.answerQuiz(${idx})" style="width:100%;text-align:left;background:#f1f5f9;border:2px solid #cbd5e1;border-radius:12px;padding:10px 12px;font-weight:700;font-size:13px;cursor:pointer;">${opt}</button>
        `).join('');
    },

    answerQuiz(idx) {
        const q = this.quizQuestions[this.quizIndex];
        if (idx === q.benar) {
            this.quizIndex++;
            this.container.querySelector('#kb-quiz-feedback').innerText = 'Benar! 🎉';
            if (this.quizIndex >= 5) {
                this.state.money += 5;
                this.closeModal('kb-modal-quiz');
                this.updateUI();
                this.showToast('Hebat! 5 soal benar semua. Dapat +💰 5!');
            } else {
                this.renderQuizQuestion();
            }
        } else {
            this.quizQuestions = this.getQuizQuestions('pramuka', 5);
            this.quizIndex = 0;
            this.container.querySelector('#kb-quiz-feedback').innerText = 'Salah! Ulang dari soal 1.';
            this.renderQuizQuestion();
        }
    }
};
