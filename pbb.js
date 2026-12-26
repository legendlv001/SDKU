// pbb.js - Modul Mini-Game Baris Berbaris (PBB) Pramuka Siaga 3D
// Otomatis memuat Three.js, mendukung tekstur lantai & pohon pinus,
// nama pemain, karakter sprite 5x4 (0: Bawah/Depan, 1: Atas/Belakang, 2: Kiri, 3: Kanan),
// karakter diam di tempat (hanya ubah arah hadap), tanpa batas waktu, 5x benar = 1 tiket/hari.
// Posisi awal: menghadap ATAS (belakang). Aba-aba acak: HADAP KIRI, HADAP KANAN, BALIK KANAN.

const BarisBerbaris3D = {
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

  // Status Game PBB
  starsEarned: 0,
  streak: 0,
  targetStreak: 5,
  currentAba: null,        // 'HADAP KIRI' | 'HADAP KANAN' | 'BALIK KANAN'
  targetDir: 1,            // 0: Bawah/Depan, 1: Atas/Belakang, 2: Kiri, 3: Kanan
  waitingNext: false,
  gameState: 'playing',    // 'playing' | 'won'

  // Cache & Animasi Sprite 5x4
  spriteCache: {},
  spriteImg: null,
  spriteCtx: null,
  spriteTex: null,
  spriteLoaded: false,
  spriteDir: 1,            // Awal game: 1 = Atas (Belakang)
  spriteFrame: 0,

  // Objek 3D
  player: null,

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
   * Memulai Mini-Game PBB 3D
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
    this.streak = 0;
    this.currentAba = null;
    this.targetDir = 1;
    this.waitingNext = false;
    this.gameState = 'playing';
    this.spriteDir = 1; // Awal menghadap Atas (Belakang)
    this.spriteFrame = 0;
    this.spriteLoaded = false;

    this.buildUI();
    this.init3D();
    this.bindEvents();
    this.showToast(`Siap grak, ${this.playerInfo.name}! Ikuti aba-aba!`);
    this.nextAba();
    this.animate();
  },

  stop() {
    if (this.animationId) cancelAnimationFrame(this.animationId);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);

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
    this.container.id = 'pbb-3d-overlay';
    this.container.style.cssText = 'position:fixed;inset:0;z-index:10000;background:#87CEEB;font-family:"Segoe UI",sans-serif;color:white;overflow:hidden;user-select:none;';

    this.container.innerHTML = `
      <!-- BARIS ATAS: PROFIL (KIRI) | ABA-ABA (TENGAH) -->
      <div style="position:fixed;top:10px;left:10px;right:10px;display:flex;justify-content:flex-start;align-items:flex-start;gap:10px;z-index:10002;pointer-events:none;">
        
        <!-- 1. Profil Pemain -->
        <div style="background:rgba(15,23,42,0.88);backdrop-filter:blur(6px);border:2px solid #475569;border-radius:14px;padding:5px 10px;display:flex;align-items:center;gap:8px;pointer-events:auto;box-shadow:0 4px 12px rgba(0,0,0,0.35);flex-shrink:0;">
          <div style="width:32px;height:32px;border-radius:50%;background:#facc15;display:flex;align-items:center;justify-content:center;font-size:17px;color:#0f172a;flex-shrink:0;">${avatarEmoji}</div>
          <div style="line-height:1.15;">
            <div style="font-weight:bold;font-size:12px;color:#fde047;white-space:nowrap;">${this.playerInfo.name}</div>
            <div style="display:flex;align-items:center;gap:5px;margin-top:2px;">
              <div style="background:#5c3d1e;color:#fde047;padding:1px 6px;border-radius:8px;font-weight:bold;font-size:10px;border:1px solid #facc15;">⭐ <span id="pbb-star-count">0</span></div>
              <div style="background:#1e3a5f;color:#38bdf8;padding:1px 6px;border-radius:8px;font-weight:bold;font-size:10px;border:1px solid #38bdf8;">🎯 <span id="pbb-streak">0</span>/${this.targetStreak}</div>
            </div>
          </div>
          <button id="pbb-btn-exit" style="margin-left:4px;background:#ef4444;color:white;border:none;border-radius:8px;padding:5px 9px;font-size:11px;font-weight:bold;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,0.3);">Keluar</button>
        </div>

        <!-- 2. Kotak Aba-Aba (Tengah Atas) -->
        <div style="position:fixed;top:10px;left:50%;transform:translateX(-50%);width:min(320px, 60vw);background:rgba(15,23,42,0.92);backdrop-filter:blur(6px);border:2px solid #facc15;border-radius:12px;padding:8px 14px;text-align:center;box-shadow:0 4px 12px rgba(0,0,0,0.35);pointer-events:none;">
          <div style="font-size:9px;color:#facc15;font-weight:bold;text-transform:uppercase;letter-spacing:0.5px;">🫡 Aba-Aba Baris Berbaris</div>
          <div id="pbb-aba-text" style="font-size:17px;font-weight:900;margin-top:3px;color:#ffffff;letter-spacing:0.5px;">SIAP...</div>
        </div>

      </div>

      <!-- Toast Notifikasi -->
      <div id="pbb-toast" style="position:fixed;bottom:115px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,0.92);color:#fde047;border:1px solid #facc15;padding:7px 16px;border-radius:20px;font-size:12px;font-weight:bold;z-index:10003;opacity:0;transition:opacity 0.3s;pointer-events:none;text-align:center;max-width:85%;"></div>

      <!-- KONTROL BAWAH: D-PAD (KIRI) & ULANG/SELESAI (KANAN) -->
      <div style="position:fixed;bottom:14px;left:16px;right:16px;display:flex;justify-content:space-between;align-items:flex-end;z-index:10002;pointer-events:none;">
        <div style="display:grid;grid-template-columns:repeat(3,48px);grid-template-rows:repeat(3,48px);gap:4px;pointer-events:auto;">
          <div></div>
          <button id="pbb-up" title="Atas / Belakang" style="background:rgba(15,23,42,0.65);border:2px solid rgba(255,255,255,0.6);border-radius:10px;color:white;font-size:18px;font-weight:bold;cursor:pointer;">▲</button>
          <div></div>
          <button id="pbb-left" title="Kiri" style="background:rgba(15,23,42,0.65);border:2px solid rgba(255,255,255,0.6);border-radius:10px;color:white;font-size:18px;font-weight:bold;cursor:pointer;">◀</button>
          <button id="pbb-down" title="Bawah / Depan" style="background:rgba(15,23,42,0.65);border:2px solid rgba(255,255,255,0.6);border-radius:10px;color:white;font-size:18px;font-weight:bold;cursor:pointer;">▼</button>
          <button id="pbb-right" title="Kanan" style="background:rgba(15,23,42,0.65);border:2px solid rgba(255,255,255,0.6);border-radius:10px;color:white;font-size:18px;font-weight:bold;cursor:pointer;">▶</button>
        </div>

        <button id="pbb-btn-ulang" style="display:none;padding:12px 18px;border-radius:14px;background:radial-gradient(circle,#facc15 0%,#d97706 100%);border:3px solid white;color:#0f172a;font-weight:900;font-size:13px;cursor:pointer;pointer-events:auto;box-shadow:0 4px 12px rgba(0,0,0,0.4);">MAIN LAGI</button>
      </div>
    `;
    document.body.appendChild(this.container);
  },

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

    const spriteMat = new THREE.SpriteMaterial({ map: this.spriteTex, transparent: true });
    const charSprite = new THREE.Sprite(spriteMat);
    charSprite.scale.set(2.8, 2.8, 1);
    charSprite.position.y = 1.4;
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

    // Pohon Pinus di latar belakang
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
      [-12, -10], [12, -10], [-16, -2], [16, -2], [-8, -16], [8, -16]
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

    // Alas berdiri pemain (Lingkaran Lapangan Upacara)
    const alas = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.4, 0.2, 24),
      new THREE.MeshLambertMaterial({ color: 0x2ecc71 })
    );
    alas.position.set(0, 0.1, 0);
    alas.receiveShadow = true;
    this.scene.add(alas);

    // Tiang Bendera di belakang kanan
    const tiang = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5.5, 8), new THREE.MeshLambertMaterial({ color: 0xffffff }));
    tiang.position.set(5, 2.75, -5);
    const benderaMerah = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 0.05), new THREE.MeshLambertMaterial({ color: 0xef4444 }));
    benderaMerah.position.set(5.75, 5.1, -5);
    const benderaPutih = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 0.05), new THREE.MeshLambertMaterial({ color: 0xffffff }));
    benderaPutih.position.set(5.75, 4.6, -5);
    this.scene.add(tiang, benderaMerah, benderaPutih);

    // Pemain 3D (tetap di posisi 0,0,0)
    this.player = this.buildPlayerMesh();
    this.player.position.set(0, 0, 0);
    this.scene.add(this.player);

    // Kamera fokus ke karakter
    this.camera.position.set(0, 5.2, 7.5);
    this.camera.lookAt(0, 1.3, 0);
  },

  bindEvents() {
    this._onResize = () => {
      if (!this.camera || !this.renderer) return;
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    };
    this._onKeyDown = (e) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w') this.handleInput(1);    // Atas / Belakang
      if (k === 'arrowdown' || k === 's') this.handleInput(0);  // Bawah / Depan
      if (k === 'arrowleft' || k === 'a') this.handleInput(2);  // Kiri
      if (k === 'arrowright' || k === 'd') this.handleInput(3); // Kanan
    };

    window.addEventListener('resize', this._onResize);
    window.addEventListener('keydown', this._onKeyDown);

    const bindDir = (id, dir) => {
      const btn = this.container.querySelector('#' + id);
      const trigger = (e) => { e.preventDefault(); this.handleInput(dir); };
      btn.addEventListener('touchstart', trigger);
      btn.addEventListener('mousedown', trigger);
    };
    bindDir('pbb-up', 1);    // Atas / Belakang
    bindDir('pbb-down', 0);  // Bawah / Depan
    bindDir('pbb-left', 2);  // Kiri
    bindDir('pbb-right', 3); // Kanan

    this.container.querySelector('#pbb-btn-exit').addEventListener('click', () => this.stop());
    this.container.querySelector('#pbb-btn-ulang').addEventListener('click', () => {
      this.streak = 0;
      this.spriteDir = 1; // Reset menghadap Atas (Belakang)
      this.spriteFrame = 0;
      this.updatePlayerSprite();
      this.gameState = 'playing';
      this.updateStreakUI();
      this.container.querySelector('#pbb-btn-ulang').style.display = 'none';
      this.nextAba();
    });
  },

  /**
   * Menghitung arah hadap relatif berdasarkan arah karakter saat ini:
   * 0 = Bawah/Depan, 1 = Atas/Belakang, 2 = Kiri, 3 = Kanan
   */
  getTurnRightDir(dir) {
    // Searah jarum jam 90° (HADAP KANAN)
    const map = { 0: 2, 2: 1, 1: 3, 3: 0 };
    return map[dir];
  },

  getTurnLeftDir(dir) {
    // Berlawanan jarum jam 90° (HADAP KIRI)
    const map = { 0: 3, 3: 1, 1: 2, 2: 0 };
    return map[dir];
  },

  getOppositeDir(dir) {
    // 180° (BALIK KANAN)
    const map = { 0: 1, 1: 0, 2: 3, 3: 2 };
    return map[dir];
  },

  nextAba() {
    if (this.gameState !== 'playing') return;

    const daftarAba = ['HADAP KIRI', 'HADAP KANAN', 'BALIK KANAN'];
    const pilih = daftarAba[Math.floor(Math.random() * daftarAba.length)];
    this.currentAba = pilih;

    if (pilih === 'HADAP KIRI') {
      this.targetDir = this.getTurnLeftDir(this.spriteDir);
    } else if (pilih === 'HADAP KANAN') {
      this.targetDir = this.getTurnRightDir(this.spriteDir);
    } else {
      this.targetDir = this.getOppositeDir(this.spriteDir);
    }

    this.waitingNext = false;

    const abaEl = this.container?.querySelector('#pbb-aba-text');
    if (abaEl) {
      abaEl.textContent = `${this.currentAba}, GRAK!`;
      abaEl.style.color = '#ffffff';
    }
  },

  handleInput(dir) {
    if (this.gameState !== 'playing' || this.waitingNext) return;

    // Ubah arah hadap karakter sesuai tombol yang ditekan (posisi tetap di 0,0,0)
    this.spriteDir = dir;
    this.spriteFrame = 0;
    this.updatePlayerSprite();

    if (dir === this.targetDir) {
      // BENAR
      this.waitingNext = true;
      this.streak++;
      this.tambahBintang(10);
      this.updateStreakUI();

      const abaEl = this.container?.querySelector('#pbb-aba-text');
      if (abaEl) {
        abaEl.textContent = `✅ BENAR! (${this.streak}/${this.targetStreak})`;
        abaEl.style.color = '#4ade80';
      }

      if (this.streak >= this.targetStreak) {
        this.handleWin();
      } else {
        setTimeout(() => {
          if (this.container && this.gameState === 'playing') this.nextAba();
        }, 650);
      }
    } else {
      // SALAH -> kembali dari awal & karakter hadap atas
      this.resetKarenaSalah('❌ Salah arah! Kembali ke posisi awal (0/5).');
    }
  },

  resetKarenaSalah(pesan) {
    this.waitingNext = true;
    this.streak = 0;
    this.updateStreakUI();
    this.showToast(pesan);

    const abaEl = this.container?.querySelector('#pbb-aba-text');
    if (abaEl) {
      abaEl.textContent = '❌ SALAH! ULANG!';
      abaEl.style.color = '#f87171';
    }

    setTimeout(() => {
      if (this.container && this.gameState === 'playing') {
        // Kembali ke posisi awal: menghadap atas (belakang)
        this.spriteDir = 1;
        this.spriteFrame = 0;
        this.updatePlayerSprite();
        this.nextAba();
      }
    }, 1000);
  },

  handleWin() {
    this.gameState = 'won';
    this.waitingNext = true;

    const todayKey = new Date().toISOString().slice(0, 10);
    const storageKey = `pbb_ticket_claimed_${this.playerInfo.name}_${todayKey}`;
    const abaEl = this.container?.querySelector('#pbb-aba-text');
    const btnUlang = this.container?.querySelector('#pbb-btn-ulang');
    if (btnUlang) btnUlang.style.display = 'block';

    if (localStorage.getItem(storageKey) === '1') {
      if (abaEl) {
        abaEl.textContent = '🏆 5x BENAR! Tiket hari ini sudah diklaim.';
        abaEl.style.color = '#fde047';
      }
      this.showToast('🎟️ Kuota 1 tiket hari ini sudah diklaim. Kembali besok ya!');
    } else {
      localStorage.setItem(storageKey, '1');
      if (this.onRewardTicket) this.onRewardTicket(1);
      if (abaEl) {
        abaEl.textContent = '🎉 SELAMAT! +1 TIKET!';
        abaEl.style.color = '#fde047';
      }
      this.showToast('🎉 Hebat! 5x benar berturut-turut (+1 🎟️ Tiket)!');
    }
  },

  updateStreakUI() {
    const el = this.container?.querySelector('#pbb-streak');
    if (el) el.textContent = this.streak;
  },

  tambahBintang(jumlah) {
    this.starsEarned += jumlah;
    const starEl = this.container?.querySelector('#pbb-star-count');
    if (starEl) starEl.textContent = this.starsEarned;
    if (this.onRewardStars) this.onRewardStars(jumlah);
  },

  showToast(msg) {
    const el = this.container?.querySelector('#pbb-toast');
    if (!el) return;
    el.textContent = msg;
    el.style.opacity = 1;
    setTimeout(() => { if (el) el.style.opacity = 0; }, 2200);
  },

  animate() {
    this.animationId = requestAnimationFrame(() => this.animate());
    this.renderer.render(this.scene, this.camera);
  }
};
