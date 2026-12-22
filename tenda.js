// tenda.js - Modul Mini-Game Berburu Harta Karun Pramuka Siaga 3D
// Otomatis memuat Three.js, mendukung tekstur lantai & pohon pinus (assets/pinus.png),
// nama pemain, karakter sprite 5x4 dengan animasi arah jalan (0: Bawah, 1: Atas, 2: Kiri, 3: Kanan),
// mengambil soal acak dari soal.js, hadiah 1 tiket/hari, serta UI & Kompas bulat rapi.

const OutboundPramuka3D = {
  container: null,
  scene: null,
  camera: null,
  renderer: null,
  animationId: null,
  onRewardStars: null,
  onRewardTicket: null,
  onExit: null,
  isLoadingThree: false,

  // Data Pemain & Tekstur dari Game Utama
  playerInfo: { name: 'Siaga', role: '', gender: 'male', costumeFile: '' },
  textures: { ground: '', pineTree: '' },

  // Status Game
  starsEarned: 0,
  currentCheckpointIndex: 0,
  activePos: null,
  nearTreasure: false,
  treasureSpawned: false,
  treasureOpened: false,
  keys: {},
  speed: 14, // unit per detik (dengan delta time)
  lastTime: 0,

  // Cache & Animasi Sprite 5x4
  spriteCache: {},
  spriteImg: null,
  spriteCtx: null,
  spriteTex: null,
  spriteLoaded: false,
  spriteDir: 0,        // 0: Bawah, 1: Atas, 2: Kiri, 3: Kanan
  spriteFrame: 0,
  spriteAnimTimer: 0,

  // Objek 3D
  player: null,
  posMeshes: [],
  treasureChest: null,
  tutupAtas: null,

  // Posisi Peti Harta Karun (Tersembunyi di awal)
  treasurePos: { x: 4, z: 32 },

  // Data Pos (soal otomatis diisi acak dari soal.js saat start)
  checkpoints: [
    {
      id: 0, nama: "START (Titik Kumpul)", x: 0, z: 0, warna: 0x2ecc71, soal: null,
      clueSelanjutnya: "Pergi jauh ke arah UTARA-TIMUR (kanan atas). Cari pos di dekat Tenda Oranye!"
    },
    {
      id: 1, nama: "Pos 1: Jembatan Tali", x: 26, z: -24, warna: 0xe67e22,
      soal: {
        tanya: "Apa bunyi Dwi Darma yang pertama?",
        pilihan: ["Siaga berbakti kepada ayah dan bundanya", "Siaga berani dan tidak putus asa", "Siaga selalu menolong sesama"],
        benar: 0
      },
      clueSelanjutnya: "Hebat! Sekarang jalan jauh ke arah BARAT (kiri). Cari pos di sebelah Batu Besar!"
    },
    {
      id: 2, nama: "Pos 2: Titian Bambu", x: -28, z: -18, warna: 0xe67e22,
      soal: {
        tanya: "Apa sebutan untuk pembina putra di Pramuka Siaga?",
        pilihan: ["Pak Cik", "Yanda", "Kakak"],
        benar: 1
      },
      clueSelanjutnya: "Keren! Menujulah jauh ke arah TENGGARA (kanan bawah). Pos berikutnya ada di dekat Tenda Biru!"
    },
    {
      id: 3, nama: "Pos 3: Pos Kompas", x: 26, z: 26, warna: 0xe67e22,
      soal: {
        tanya: "Apa lambang Gerakan Pramuka Indonesia?",
        pilihan: ["Padi dan Kapas", "Tunas Kelapa", "Bintang Emas"],
        benar: 1
      },
      clueSelanjutnya: "Satu pos lagi! Pergi jauh ke arah BARAT DAYA (kiri bawah) di dekat Pohon Rimbun!"
    },
    {
      id: 4, nama: "Pos 4: Pos Terakhir", x: -26, z: 24, warna: 0x9b59b6,
      soal: {
        tanya: "Berapakah usia anggota Pramuka Siaga?",
        pilihan: ["7 sampai 10 tahun", "11 sampai 15 tahun", "16 sampai 20 tahun"],
        benar: 0
      },
      clueSelanjutnya: "🎉 Semua tantangan selesai! PETI HARTA KARUN telah muncul! Pergilah jauh ke arah SELATAN (bawah) di dekat Pohon Tengah!"
    }
  ],

  /**
   * Mengambil soal acak dari soal.js untuk Pos 1 s/d Pos 4
   */
  acakSoalPos(kategori = 'pramuka') {
    if (typeof ambilSoalAcak !== 'function') return; // Fallback ke soal bawaan jika soal.js belum dimuat
    const jumlahPos = this.checkpoints.filter(cp => cp.id > 0).length;
    const soalTerpilih = ambilSoalAcak(kategori, jumlahPos);
    if (soalTerpilih.length === 0) return;

    let idx = 0;
    this.checkpoints.forEach(cp => {
      if (cp.id > 0) {
        cp.soal = soalTerpilih[idx % soalTerpilih.length];
        idx++;
      }
    });
  },

  /**
   * Memuat Three.js secara otomatis jika belum tersedia
   */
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
   * Memulai Mini-Game 3D
   * @param {Object} options - { playerInfo, textures, onRewardStars, onRewardTicket, onExit }
   */
  async start(options = {}) {
    if (this.container || this.isLoadingThree) return;
    this.onRewardStars = options.onRewardStars || null;
    this.onRewardTicket = options.onRewardTicket || null;
    this.onExit = options.onExit || null;

    this.playerInfo = {
      name: options.playerInfo?.name || 'Siaga',
      role: options.playerInfo?.role || '',
      gender: (options.playerInfo?.gender || 'male').toLowerCase(),
      costumeFile: options.playerInfo?.costumeFile || ''
    };
    this.textures = {
      ground: options.textures?.ground || '',
      pineTree: options.textures?.pineTree || ''
    };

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

    // Reset state
    this.starsEarned = 0;
    this.currentCheckpointIndex = 0;
    this.activePos = null;
    this.nearTreasure = false;
    this.treasureSpawned = false;
    this.treasureOpened = false;
    this.keys = {};
    this.posMeshes = [];
    this.spriteDir = 0;
    this.spriteFrame = 0;
    this.spriteAnimTimer = 0;
    this.spriteLoaded = false;

    // Ambil soal acak dari soal.js
    this.acakSoalPos('pramuka');

    this.buildUI();
    this.init3D();
    this.bindEvents();
    this.updateClueUI();
    this.showToast(`Selamat datang, ${this.playerInfo.name}! Temukan Pos 1!`);
    this.lastTime = performance.now();
    this.animate();
  },

  /**
   * Menutup & membersihkan Mini-Game 3D, kembali ke game utama
   */
  stop() {
    if (this.animationId) cancelAnimationFrame(this.animationId);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);

    if (this.container) {
      this.container.remove();
      this.container = null;
    }
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
    if (this.onExit) this.onExit(this.starsEarned);
  },

  buildUI() {
    const avatarEmoji = this.playerInfo.gender === 'female' ? '🧕' : (this.playerInfo.gender === 'admin' ? '👑' : '👦');
    this.container = document.createElement('div');
    this.container.id = 'outbound-3d-overlay';
    this.container.style.cssText = 'position:fixed;inset:0;z-index:10000;background:#87CEEB;font-family:"Segoe UI",sans-serif;color:white;overflow:hidden;user-select:none;';

    this.container.innerHTML = `
      <!-- BARIS ATAS: PROFIL (KIRI) | CLUE (TENGAH) | KOMPAS (KANAN) -->
      <div style="position:fixed;top:10px;left:10px;right:10px;display:flex;justify-content:space-between;align-items:flex-start;gap:10px;z-index:10002;pointer-events:none;">
        
        <!-- 1. Profil Pemain -->
        <div style="background:rgba(15,23,42,0.88);backdrop-filter:blur(6px);border:2px solid #475569;border-radius:14px;padding:5px 10px;display:flex;align-items:center;gap:8px;pointer-events:auto;box-shadow:0 4px 12px rgba(0,0,0,0.35);flex-shrink:0;">
          <div style="width:32px;height:32px;border-radius:50%;background:#facc15;display:flex;align-items:center;justify-content:center;font-size:17px;color:#0f172a;flex-shrink:0;">${avatarEmoji}</div>
          <div style="line-height:1.15;">
            <div style="font-weight:bold;font-size:12px;color:#fde047;white-space:nowrap;">${this.playerInfo.name}</div>
            <div style="display:flex;align-items:center;gap:5px;margin-top:2px;">
              <div style="background:#5c3d1e;color:#fde047;padding:1px 6px;border-radius:8px;font-weight:bold;font-size:10px;border:1px solid #facc15;">⭐ <span id="ob-star-count">0</span></div>
              ${this.playerInfo.role ? `<span style="font-size:9px;color:#cbd5e1;white-space:nowrap;">${this.playerInfo.role}</span>` : ''}
            </div>
          </div>
          <button id="ob-btn-exit" style="margin-left:4px;background:#ef4444;color:white;border:none;border-radius:8px;padding:5px 9px;font-size:11px;font-weight:bold;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,0.3);">Keluar</button>
        </div>

        <!-- 2. Kotak Clue (Ramping di Atas Tengah, Tidak Menutupi Karakter) -->
        <div style="flex:1;max-width:340px;background:rgba(15,23,42,0.88);backdrop-filter:blur(6px);border:2px solid #facc15;border-radius:12px;padding:5px 12px;text-align:center;box-shadow:0 4px 12px rgba(0,0,0,0.35);pointer-events:none;">
          <div style="font-size:9px;color:#facc15;font-weight:bold;text-transform:uppercase;letter-spacing:0.5px;">📜 Clue Tujuan</div>
          <div id="ob-clue-text" style="font-size:11px;margin-top:2px;line-height:1.25;color:#f8fafc;"></div>
        </div>

        <!-- 3. Kompas Bulat Rapi -->
        <div style="width:66px;height:66px;border-radius:50%;background:radial-gradient(circle,rgba(30,41,59,0.95) 0%,rgba(15,23,42,0.95) 100%);border:2.5px solid #38bdf8;box-shadow:0 4px 12px rgba(0,0,0,0.45),inset 0 0 8px rgba(56,189,248,0.25);display:grid;grid-template-columns:1fr 1fr 1fr;grid-template-rows:1fr 1fr 1fr;align-items:center;justify-items:center;font-weight:900;font-size:10px;flex-shrink:0;padding:2px;box-sizing:border-box;">
          <div></div>
          <div style="color:#f87171;font-size:11px;line-height:1;">U</div>
          <div></div>
          <div style="color:#cbd5e1;">B</div>
          <div style="width:16px;height:16px;border-radius:50%;background:#0f172a;border:1.5px solid #facc15;display:flex;align-items:center;justify-content:center;font-size:9px;color:#f87171;">▲</div>
          <div style="color:#cbd5e1;">T</div>
          <div></div>
          <div style="color:#94a3b8;">S</div>
          <div></div>
        </div>

      </div>

      <!-- Toast Notifikasi -->
      <div id="ob-toast" style="position:fixed;bottom:105px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,0.92);color:#fde047;border:1px solid #facc15;padding:7px 16px;border-radius:20px;font-size:12px;font-weight:bold;z-index:10003;opacity:0;transition:opacity 0.3s;pointer-events:none;text-align:center;max-width:85%;"></div>

      <!-- KONTROL BAWAH: D-PAD (KIRI) & AKSI (KANAN) -->
      <div style="position:fixed;bottom:14px;left:16px;right:16px;display:flex;justify-content:space-between;align-items:flex-end;z-index:10002;pointer-events:none;">
        <div style="display:grid;grid-template-columns:repeat(3,42px);grid-template-rows:repeat(3,42px);gap:3px;pointer-events:auto;">
          <div></div>
          <button id="ob-up" style="background:rgba(15,23,42,0.55);border:2px solid rgba(255,255,255,0.55);border-radius:10px;color:white;font-size:16px;font-weight:bold;cursor:pointer;">▲</button>
          <div></div>
          <button id="ob-left" style="background:rgba(15,23,42,0.55);border:2px solid rgba(255,255,255,0.55);border-radius:10px;color:white;font-size:16px;font-weight:bold;cursor:pointer;">◀</button>
          <button id="ob-down" style="background:rgba(15,23,42,0.55);border:2px solid rgba(255,255,255,0.55);border-radius:10px;color:white;font-size:16px;font-weight:bold;cursor:pointer;">▼</button>
          <button id="ob-right" style="background:rgba(15,23,42,0.55);border:2px solid rgba(255,255,255,0.55);border-radius:10px;color:white;font-size:16px;font-weight:bold;cursor:pointer;">▶</button>
        </div>
        <button id="ob-btn-aksi" disabled style="width:76px;height:76px;border-radius:50%;background:radial-gradient(circle,#facc15 0%,#d97706 100%);border:3px solid white;color:#0f172a;font-weight:900;font-size:14px;cursor:pointer;pointer-events:auto;box-shadow:0 4px 12px rgba(0,0,0,0.4);opacity:0.4;">AKSI</button>
      </div>

      <!-- Modal Soal Pos -->
      <div id="ob-modal" style="display:none;position:fixed;inset:0;background:rgba(0,0,0,0.68);z-index:10005;align-items:center;justify-content:center;padding:12px;">
        <div style="background:#1e293b;border:3px solid #facc15;border-radius:16px;padding:18px;width:90%;max-width:340px;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,0.7);">
          <h3 id="ob-modal-title" style="color:#facc15;margin:0 0 8px 0;font-size:16px;"></h3>
          <p id="ob-modal-q" style="font-size:13px;line-height:1.4;margin-bottom:14px;color:#f8fafc;"></p>
          <div id="ob-modal-opts"></div>
        </div>
      </div>
    `;
    document.body.appendChild(this.container);
  },

  /**
   * Membuat label nama 3D di atas kepala karakter
   */
  createNameLabel(text) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.strokeStyle = '#f1c40f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(12, 8, 232, 48, 20);
    ctx.fill();
    ctx.stroke();

    ctx.font = 'bold 26px "Segoe UI", sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text.slice(0, 16), 128, 33);

    const texture = new THREE.CanvasTexture(canvas);
    const spriteMat = new THREE.SpriteMaterial({ map: texture, transparent: true });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(3.2, 0.8, 1);
    sprite.position.y = 2.75;
    return sprite;
  },

  /**
   * Menggambar ulang frame sprite berdasarkan arah (row) & langkah (col)
   */
  updatePlayerSprite() {
    if (!this.spriteLoaded || !this.spriteImg || !this.spriteCtx || !this.spriteTex) return;
    const cols = 5;
    const rows = 4;
    const frameW = Math.floor(this.spriteImg.width / cols);
    const frameH = Math.floor(this.spriteImg.height / rows);
    const sx = (this.spriteFrame % cols) * frameW;
    const sy = (this.spriteDir % rows) * frameH;

    this.spriteCtx.clearRect(0, 0, 128, 128);
    this.spriteCtx.imageSmoothingEnabled = false;
    this.spriteCtx.drawImage(this.spriteImg, sx, sy, frameW, frameH, 8, 4, 112, 120);
    this.spriteTex.needsUpdate = true;
  },

  /**
   * Membangun karakter dari Sprite Sheet 5x4 (dengan cache agar tidak download ulang)
   */
  buildPlayerMesh() {
    const g = new THREE.Group();
    const fileRaw = (this.playerInfo.costumeFile || '').trim();
    const gender = this.playerInfo.gender;

    let spritePath = '';
    if (fileRaw) {
      const fileName = fileRaw.toLowerCase().endsWith('.png') ? fileRaw : `${fileRaw}.png`;
      spritePath = `assets/kostom/${fileName}`;
    } else {
      if (gender === 'admin') {
        spritePath = 'assets/Admin.png';
      } else if (gender === 'female') {
        spritePath = 'assets/female_sprite.png';
      } else {
        spritePath = 'assets/male_sprite.png';
      }
    }

    const spriteCanvas = document.createElement('canvas');
    spriteCanvas.width = 128;
    spriteCanvas.height = 128;
    this.spriteCtx = spriteCanvas.getContext('2d');
    this.spriteTex = new THREE.CanvasTexture(spriteCanvas);
    this.spriteTex.magFilter = THREE.NearestFilter;
    this.spriteTex.minFilter = THREE.NearestFilter;

    const spriteMat = new THREE.SpriteMaterial({
      map: this.spriteTex,
      transparent: true
    });
    const charSprite = new THREE.Sprite(spriteMat);
    charSprite.scale.set(2.4, 2.4, 1);
    charSprite.position.y = 1.25;
    g.add(charSprite);

    if (this.spriteCache[spritePath]) {
      this.spriteImg = this.spriteCache[spritePath];
      this.spriteLoaded = true;
      this.updatePlayerSprite();
    } else {
      this.spriteImg = new Image();
      this.spriteImg.onload = () => {
        this.spriteCache[spritePath] = this.spriteImg;
        this.spriteLoaded = true;
        this.updatePlayerSprite();
      };
      this.spriteImg.src = spritePath;
    }

    g.add(this.createNameLabel(this.playerInfo.name));
    return g;
  },

  init3D() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87CEEB);
    this.scene.fog = new THREE.Fog(0x87CEEB, 22, 68);

    this.camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 120);
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.container.appendChild(this.renderer.domElement);

    this.scene.add(new THREE.AmbientLight(0xffffff, 0.7));
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.75);
    dirLight.position.set(20, 40, 20);
    dirLight.castShadow = true;
    this.scene.add(dirLight);

    const textureLoader = new THREE.TextureLoader();

    // Lantai
    const groundMat = new THREE.MeshLambertMaterial({ color: 0x558b3e });
    const groundGeo = new THREE.PlaneGeometry(96, 96);
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    this.scene.add(groundMesh);

    if (this.textures.ground) {
      textureLoader.load(
        this.textures.ground,
        (tex) => {
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.repeat.set(16, 16);
          groundMat.map = tex;
          groundMat.color.setHex(0xffffff);
          groundMat.needsUpdate = true;
        },
        undefined,
        () => {}
      );
    }

    // Pohon Pinus
    const buatPohon3DFallback = (x, z) => {
      const g = new THREE.Group();
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 1.8, 8), new THREE.MeshLambertMaterial({ color: 0x6b4226 }));
      b.position.y = 0.9; b.castShadow = true;
      const d1 = new THREE.Mesh(new THREE.ConeGeometry(1.7, 2.5, 8), new THREE.MeshLambertMaterial({ color: 0x166534 }));
      d1.position.y = 2.4; d1.castShadow = true;
      const d2 = new THREE.Mesh(new THREE.ConeGeometry(1.25, 2.2, 8), new THREE.MeshLambertMaterial({ color: 0x15803d }));
      d2.position.y = 3.7; d2.castShadow = true;
      g.add(b, d1, d2);
      g.position.set(x, 0, z);
      this.scene.add(g);
    };

    const treePositions = [
      [-30, 28], [0, 35],
      [-12, -14], [14, -10], [-15, 6], [16, 8],
      [-8, 18], [10, -28], [-22, -32], [35, 0], [-36, 4]
    ];

    if (this.textures.pineTree) {
      textureLoader.load(
        this.textures.pineTree,
        (tex) => {
          const pineSpriteMat = new THREE.SpriteMaterial({ map: tex, transparent: true });
          treePositions.forEach(([x, z]) => {
            const sprite = new THREE.Sprite(pineSpriteMat);
            sprite.scale.set(4.2, 5.2, 1);
            sprite.position.set(x, 2.5, z);
            this.scene.add(sprite);
          });
        },
        undefined,
        () => {
          treePositions.forEach(([x, z]) => buatPohon3DFallback(x, z));
        }
      );
    } else {
      treePositions.forEach(([x, z]) => buatPohon3DFallback(x, z));
    }

    // Landmark Tenda & Batu
    const buatTenda = (x, z, warna) => {
      const t = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.8, 4), new THREE.MeshLambertMaterial({ color: warna }));
      t.position.set(x, 1.4, z); t.rotation.y = Math.PI / 4; t.castShadow = true;
      this.scene.add(t);
    };
    const buatBatu = (x, z) => {
      const b = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6), new THREE.MeshLambertMaterial({ color: 0x7f8c8d }));
      b.position.set(x, 0.8, z); b.castShadow = true; this.scene.add(b);
    };

    buatTenda(29, -28, 0xe67e22);  // Tenda Oranye (dekat Pos 1)
    buatBatu(-32, -21, 0x7f8c8d);  // Batu Besar (dekat Pos 2)
    buatTenda(30, 30, 0x3498db);   // Tenda Biru (dekat Pos 3)

    // Pos Checkpoint 3D
    this.checkpoints.forEach(cp => {
      const g = new THREE.Group();
      const alas = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.6, 0.25, 16), new THREE.MeshLambertMaterial({ color: cp.warna }));
      alas.position.y = 0.12; alas.receiveShadow = true;
      const tiang = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 8), new THREE.MeshLambertMaterial({ color: 0xffffff }));
      tiang.position.set(1, 1.6, 0); tiang.castShadow = true;
      const bendera = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.65, 0.08), new THREE.MeshLambertMaterial({ color: cp.warna }));
      bendera.position.set(1.6, 2.8, 0);
      g.add(alas, tiang, bendera);
      g.position.set(cp.x, 0, cp.z);
      this.scene.add(g);
      this.posMeshes.push({ data: cp, alas, bendera });
    });

    // Peti Harta Karun 3D
    this.treasureChest = new THREE.Group();
    const bawah = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1, 1.2), new THREE.MeshLambertMaterial({ color: 0x8B4513 }));
    bawah.position.y = 0.5; bawah.castShadow = true;
    this.tutupAtas = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.5, 1.25), new THREE.MeshLambertMaterial({ color: 0xDAA520 }));
    this.tutupAtas.position.y = 1.25; this.tutupAtas.castShadow = true;
    const gembok = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.4, 0.15), new THREE.MeshLambertMaterial({ color: 0xFFD700 }));
    gembok.position.set(0, 1, 0.65);
    this.treasureChest.add(bawah, this.tutupAtas, gembok);
    this.treasureChest.position.set(this.treasurePos.x, 0, this.treasurePos.z);
    this.treasureChest.visible = false;
    this.scene.add(this.treasureChest);

    // Pemain 3D
    this.player = this.buildPlayerMesh();
    this.scene.add(this.player);
  },

  bindEvents() {
    this._onResize = () => {
      if (!this.camera || !this.renderer) return;
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    };
    this._onKeyDown = (e) => {
      this.keys[e.key.toLowerCase()] = true;
      if (e.key === ' ' || e.key === 'Enter') this.jalankanAksi();
    };
    this._onKeyUp = (e) => { this.keys[e.key.toLowerCase()] = false; };

    window.addEventListener('resize', this._onResize);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);

    const bindBtn = (id, key) => {
      const btn = this.container.querySelector('#' + id);
      const on = (e) => { e.preventDefault(); this.keys[key] = true; };
      const off = (e) => { e.preventDefault(); this.keys[key] = false; };
      btn.addEventListener('touchstart', on); btn.addEventListener('touchend', off);
      btn.addEventListener('mousedown', on); btn.addEventListener('mouseup', off); btn.addEventListener('mouseleave', off);
    };
    bindBtn('ob-up', 'arrowup'); bindBtn('ob-down', 'arrowdown');
    bindBtn('ob-left', 'arrowleft'); bindBtn('ob-right', 'arrowright');

    this.container.querySelector('#ob-btn-aksi').addEventListener('click', () => this.jalankanAksi());
    this.container.querySelector('#ob-btn-exit').addEventListener('click', () => this.stop());
  },

  updateClueUI() {
    const el = this.container?.querySelector('#ob-clue-text');
    if (el) el.textContent = this.checkpoints[this.currentCheckpointIndex].clueSelanjutnya;
  },

  showToast(msg) {
    const el = this.container?.querySelector('#ob-toast');
    if (!el) return;
    el.textContent = msg;
    el.style.opacity = 1;
    setTimeout(() => { if (el) el.style.opacity = 0; }, 3000);
  },

  tambahBintang(jumlah) {
    this.starsEarned += jumlah;
    const starEl = this.container?.querySelector('#ob-star-count');
    if (starEl) starEl.textContent = this.starsEarned;
    if (this.onRewardStars) this.onRewardStars(jumlah);
  },

  jalankanAksi() {
    if (this.nearTreasure && this.treasureSpawned && !this.treasureOpened) {
      this.treasureOpened = true;
      this.tutupAtas.rotation.x = -Math.PI / 2.2;

      const todayKey = new Date().toISOString().slice(0, 10);
      const storageKey = `ob_ticket_claimed_${this.playerInfo.name}_${todayKey}`;

      if (localStorage.getItem(storageKey) === '1') {
        this.container.querySelector('#ob-clue-text').textContent =
          "🏆 Peti berhasil dibuka! Kamu sudah klaim 1 tiket hari ini. Kembali lagi besok ya!";
        this.showToast("🎟️ Kuota 1 tiket hari ini sudah diklaim.");
      } else {
        localStorage.setItem(storageKey, '1');
        if (this.onRewardTicket) this.onRewardTicket(1);
        this.container.querySelector('#ob-clue-text').textContent =
          "🏆 SELAMAT! Kamu mendapatkan +1 TIKET! Tekan Keluar untuk kembali.";
        this.showToast("🎉 HARTA KARUN DITEMUKAN! (+1 🎟️ Tiket)");
      }
      return;
    }
    if (this.activePos) this.bukaTantangan(this.activePos);
  },

  bukaTantangan(pos) {
    if (!pos.soal) return;
    if (pos.id <= this.currentCheckpointIndex) {
      this.showToast(`✅ ${pos.nama} sudah selesai! Ikuti Clue di atas.`); return;
    }
    if (pos.id > this.currentCheckpointIndex + 1) {
      this.showToast(`⚠️ Belum waktunya! Cari Pos ${this.currentCheckpointIndex + 1} dulu.`); return;
    }

    const modal = this.container.querySelector('#ob-modal');
    this.container.querySelector('#ob-modal-title').textContent = pos.nama;
    this.container.querySelector('#ob-modal-q').textContent = pos.soal.tanya;
    const opts = this.container.querySelector('#ob-modal-opts');
    opts.innerHTML = '';

    pos.soal.pilihan.forEach((teks, idx) => {
      const btn = document.createElement('button');
      btn.textContent = teks;
      btn.style.cssText = 'display:block;width:100%;margin:8px 0;padding:12px;background:#2c3e50;color:white;border:1px solid #3498db;border-radius:10px;font-size:14px;cursor:pointer;';
      btn.onclick = () => {
        modal.style.display = 'none';
        if (idx === pos.soal.benar) {
          this.currentCheckpointIndex = pos.id;
          this.tambahBintang(50);
          const meshObj = this.posMeshes.find(m => m.data.id === pos.id);
          if (meshObj) {
            meshObj.alas.material.color.setHex(0x2ecc71);
            meshObj.bendera.material.color.setHex(0x2ecc71);
          }
          this.updateClueUI();

          if (pos.id === this.checkpoints.length - 1) {
            this.treasureChest.visible = true;
            this.treasureSpawned = true;
            this.showToast("✨ Semua Pos selesai! Peti Harta Karun MUNCUL di peta!");
          } else {
            this.showToast("🎉 Benar! (+50⭐) Clue baru terbuka di atas!");
          }
        } else {
          const cp = this.checkpoints[this.currentCheckpointIndex];
          this.player.position.set(cp.x, 0, cp.z);
          this.showToast(`❌ Salah! Kembali ke Checkpoint ${cp.nama}`);
        }
      };
      opts.appendChild(btn);
    });
    modal.style.display = 'flex';
  },

  animate() {
    this.animationId = requestAnimationFrame(() => this.animate());

    const now = performance.now();
    const dt = Math.min((now - (this.lastTime || now)) / 1000, 0.05);
    this.lastTime = now;
    const moveDist = this.speed * dt;

    let moved = false;
    let newDir = this.spriteDir;

    if (this.keys['arrowup'] || this.keys['w']) {
      this.player.position.z -= moveDist;
      newDir = 1; // Baris 1: Atas (Belakang)
      moved = true;
    }
    if (this.keys['arrowdown'] || this.keys['s']) {
      this.player.position.z += moveDist;
      newDir = 0; // Baris 0: Bawah (Depan)
      moved = true;
    }
    if (this.keys['arrowleft'] || this.keys['a']) {
      this.player.position.x -= moveDist;
      newDir = 2; // Baris 2: Kiri
      moved = true;
    }
    if (this.keys['arrowright'] || this.keys['d']) {
      this.player.position.x += moveDist;
      newDir = 3; // Baris 3: Kanan
      moved = true;
    }

    // Update animasi & arah sprite pemain
    let needSpriteUpdate = false;
    if (newDir !== this.spriteDir) {
      this.spriteDir = newDir;
      needSpriteUpdate = true;
    }

    if (moved) {
      this.spriteAnimTimer += dt;
      if (this.spriteAnimTimer >= 0.12) {
        this.spriteAnimTimer = 0;
        this.spriteFrame = (this.spriteFrame + 1) % 5;
        needSpriteUpdate = true;
      }
    } else if (this.spriteFrame !== 0) {
      this.spriteFrame = 0;
      this.spriteAnimTimer = 0;
      needSpriteUpdate = true;
    }

    if (needSpriteUpdate) {
      this.updatePlayerSprite();
    }

    this.player.position.x = Math.max(-42, Math.min(42, this.player.position.x));
    this.player.position.z = Math.max(-42, Math.min(42, this.player.position.z));
    this.player.position.y = moved ? Math.abs(Math.sin(Date.now() * 0.015)) * 0.25 : 0;

    if (this.treasureSpawned && !this.treasureOpened) {
      this.treasureChest.rotation.y += 0.02;
      this.treasureChest.position.y = Math.sin(Date.now() * 0.005) * 0.15;
    }

    this.activePos = null;
    for (let cp of this.checkpoints) {
      if (!cp.soal) continue;
      if (Math.hypot(this.player.position.x - cp.x, this.player.position.z - cp.z) < 2.6) {
        this.activePos = cp; break;
      }
    }

    this.nearTreasure = this.treasureSpawned && !this.treasureOpened &&
      Math.hypot(this.player.position.x - this.treasurePos.x, this.player.position.z - this.treasurePos.z) < 2.8;

    const btnAksi = this.container.querySelector('#ob-btn-aksi');
    const aktif = !!(this.activePos || this.nearTreasure);
    btnAksi.disabled = !aktif;
    btnAksi.style.opacity = aktif ? '1' : '0.4';

    this.camera.position.set(this.player.position.x, this.player.position.y + 10, this.player.position.z + 12);
    this.camera.lookAt(this.player.position.x, this.player.position.y + 1, this.player.position.z);

    this.renderer.render(this.scene, this.camera);
  }
};
