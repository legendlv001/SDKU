// ==========================================
// ASSET LOADER & MAP CONFIGURATIONS (LOKASI 1: SEKOLAH)
// ==========================================
const ASSETS = {
    peternakan: new Image(),
    kebunku: new Image(),
    sawah_bg: new Image(),
    tree: new Image(), 
    kelapa: new Image(), 
    pinus: new Image(),
    kelas: new Image(), 
    perpus: new Image(), 
    gor: new Image(), 
    warung: new Image(), 
    mading: new Image(), 
    taman: new Image(), 
    bis: new Image(), 
    toko_ikan: new Image(),
    beach_bg: new Image(), 
    rumput_bg: new Image(), 
    gunung_bg: new Image(),
    male_sprite: new Image(), 
    female_sprite: new Image(),
    admin_sprite: new Image(),
    kelas_inside: new Image(),
    npc_paman: new Image(),
    npc_warung: new Image(),
    npc_pentol: new Image(),
    npc_ustad: new Image()
};

let assetsLoaded = {
    peternakan: false,
    kebunku: false,
    sawah_bg: false, 
    tree: false, 
    kelapa: false, 
    pinus: false,
    kelas: false, 
    perpus: false, 
    gor: false, 
    warung: false, 
    mading: false, 
    taman: false, 
    bis: false, 
    toko_ikan: false,
    beach_bg: false, 
    rumput_bg: false, 
    gunung_bg: false,
    male_sprite: false, 
    female_sprite: false, 
    admin_sprite: false,
    kelas_inside: false,
    npc_paman: false,
    npc_warung: false,
    npc_pentol: false,
    npc_ustad: false
};

ASSETS.tree.src = 'assets/tree.png'; 
ASSETS.kelapa.src = 'assets/kelapa.png'; 
ASSETS.pinus.src = 'assets/pinus.png';
ASSETS.kelas.src = 'assets/kelas.png'; 
ASSETS.perpus.src = 'assets/perpus.png'; 
ASSETS.gor.src = 'assets/gor.png'; 
ASSETS.warung.src = 'assets/warung.png'; 
ASSETS.mading.src = 'assets/mading.png'; 
ASSETS.taman.src = 'assets/taman.png'; 
ASSETS.bis.src = 'assets/bis.png'; 
ASSETS.toko_ikan.src = 'assets/toko_ikan.png';
ASSETS.beach_bg.src = 'assets/beach_bg.png'; 
ASSETS.rumput_bg.src = 'assets/rumput_bg.png';
ASSETS.peternakan.src = 'assets/peternakan.png';
ASSETS.kebunku.src = 'assets/kebunku.png';
ASSETS.sawah_bg.src = 'assets/sawah_bg.png'; 
ASSETS.gunung_bg.src = 'assets/gunung_bg.png';
ASSETS.male_sprite.src = 'assets/male_sprite.png'; 
ASSETS.female_sprite.src = 'assets/female_sprite.png'; 
ASSETS.admin_sprite.src = 'assets/admin.png'; 
ASSETS.kelas_inside.src = 'assets/Sprite-0001.png';
ASSETS.npc_paman.src = 'assets/npc_paman.png';
ASSETS.npc_warung.src = 'assets/npc_warung.png';
ASSETS.npc_pentol.src = 'assets/npc_pentol.png';
ASSETS.npc_ustad.src = 'assets/npc_ustad.png';

Object.keys(ASSETS).forEach(key => { 
    ASSETS[key].onload = () => assetsLoaded[key] = true; 
});

// ==========================================
// LOADER DINAMIS KOSTUM (FOLDER: assets/kostom/)
// ==========================================
const COSTUME_SPRITES = {};
const costumeSpritesLoaded = {};

function getCostumeImage(fileName) {
    if (!fileName) return null;
    const cleanFile = fileName.toLowerCase().endsWith('.png') ? fileName : `${fileName}.png`;
    if (!COSTUME_SPRITES[cleanFile]) {
        const img = new Image();
        img.src = `assets/kostom/${cleanFile}`;
        img.onload = () => { costumeSpritesLoaded[cleanFile] = true; };
        COSTUME_SPRITES[cleanFile] = img;
    }
    return costumeSpritesLoaded[cleanFile] ? COSTUME_SPRITES[cleanFile] : null;
}

// Koordinat Bis Sekolah & Titik Spawn Tepat di Samping Bis
const SEKOLAH_BUS_SPAWN = { x: 740, y: 880 };

const MAP_CONFIGS = {
    1: { 
        id: 1, 
        name: "Lokasi : Sekolah", 
        themeColor: "#facc15", 
        spawnPoint: SEKOLAH_BUS_SPAWN,
        buildings: [
            { id: 'kelas', name: 'Ruang Kelas', icon: '🏫', x: 200, y: 100, width: 380, height: 220, isPortal: true, targetLocation: 3, color: '#fef08a', wallColor: '#eab308', roofColor: '#b91c1c', dialogTitle: 'Ruang Kelas SD', dialogText: 'Selamat datang di Ruang Kelas!', actionLabel: 'Masuk Kelas' },
            { id: 'perpus', name: 'Perpustakaan', icon: '📚', x: 680, y: 100, width: 340, height: 220, sheetName: 'Perpus', color: '#bfdbfe', wallColor: '#3b82f6', roofColor: '#1e3a8a', dialogTitle: 'Perpustakaan Digital', actionLabel: 'Buka Perpus' },
            { id: 'gor', name: 'Gedung Olahraga', icon: '🏀', x: 1100, y: 100, width: 420, height: 250, sheetName: 'PJOK', color: '#fed7aa', wallColor: '#f97316', roofColor: '#9a3412', dialogTitle: 'Gedung Olahraga (GOR)', actionLabel: 'Masuk GOR' },
            { id: 'mading', name: 'Mading Sekolah', icon: '📋', x: 1600, y: 150, width: 260, height: 180, sheetName: 'Info', color: '#fef3c7', wallColor: '#d97706', roofColor: '#78350f', dialogTitle: 'Mading Informasi', actionLabel: 'Baca Mading' },
            { id: 'warung', name: 'Warung Sekolah', icon: '🏪', x: 160, y: 800, width: 340, height: 250, sheetName: 'Toko', color: '#fbcfe8', wallColor: '#ec4899', roofColor: '#9d174d', dialogTitle: 'Kantin / Warung Kostum', actionLabel: 'Buka Warung' },
            { id: 'taman', name: 'Taman Sekolah', icon: '🌷', x: 1400, y: 750, width: 380, height: 280, customTamanAction: true, color: '#86efac', wallColor: '#22c55e', roofColor: '#15803d', isZone: true, dialogTitle: 'Taman Bunga', actionLabel: 'Lihat Taman' },
            { id: 'bis', name: 'Bis Sekolah (Pilih Tujuan)', icon: '🚌', x: 800, y: 820, width: 220, height: 120, customBusMenu: true, dialogTitle: 'Halte Bis Sekolah', actionLabel: 'Naik Bis' }
        ]
    }
};

let currentBuildings = MAP_CONFIGS[1].buildings;
const trees = [];
const NUM_TREES = 8;

function initSekolahSpawn(playerObj) {
    if (!playerObj) return;
    playerObj.x = SEKOLAH_BUS_SPAWN.x;
    playerObj.y = SEKOLAH_BUS_SPAWN.y;
}

// ==========================================
// POP-UP PILIHAN TUJUAN BIS SEKOLAH
// ==========================================
window.openBusDestinationModal = function() {
    const curLoc = (typeof currentWorldLocation !== 'undefined') ? currentWorldLocation : 1;
    const modalTitle = document.getElementById('modalTitle');
    const modalContent = document.getElementById('modalContent');
    const modalActions = document.getElementById('modalActions');

    if (modalTitle) {
        modalTitle.innerHTML = `<i class="fas fa-bus text-yellow-400"></i> Bis Sekolah — Mau Pergi Ke Mana?`;
    }

    const destinations = [
        {
            locId: 1,
            icon: '🏫',
            name: 'Lokasi : Sekolah',
            desc: 'Kembali ke area sekolah, kelas, perpus & warung',
            btnClass: 'from-yellow-500/20 to-amber-900/40 border-yellow-400/60 hover:border-yellow-400 text-yellow-300'
        },
        {
            locId: 2,
            icon: '🏖️',
            name: 'Lokasi : Pantai',
            desc: 'Memancing ikan di dermaga & jual hasil di pasar ikan',
            btnClass: 'from-sky-500/20 to-cyan-900/40 border-sky-400/60 hover:border-sky-400 text-sky-300'
        },
        {
            locId: 4,
            icon: '⛰️',
            name: 'Lokasi : Gunung',
            desc: 'Jelajahi kawasan pegunungan pinus yang sejuk & rindang',
            btnClass: 'from-emerald-500/20 to-green-900/40 border-emerald-400/60 hover:border-emerald-400 text-emerald-300'
        },
        {
            locId: 5,
            icon: '🏞️',
            name: 'Lokasi : Sawah',
            desc: 'Jelajahi area Sawah',
            btnClass: 'from-amber-500/20 to-orange-900/40 border-amber-400/60 hover:border-amber-400 text-amber-300'
        }
    ];

    const listHtml = destinations.map(dest => {
        const isHere = curLoc === dest.locId;
        if (isHere) {
            return `
                <div class="w-full p-3 rounded-2xl bg-slate-800/70 border border-slate-700 flex items-center justify-between opacity-65">
                    <div class="flex items-center gap-3">
                        <span class="text-2xl">${dest.icon}</span>
                        <div>
                            <div class="text-xs font-extrabold text-slate-300">${dest.name}</div>
                            <div class="text-[10px] text-slate-400">${dest.desc}</div>
                        </div>
                    </div>
                    <span class="px-2.5 py-1 rounded-lg bg-slate-700 text-slate-300 text-[10px] font-bold shrink-0">Lokasi Saat Ini</span>
                </div>
            `;
        }
        return `
            <button type="button" onclick="selectBusDestination(${dest.locId})" class="w-full p-3 rounded-2xl bg-gradient-to-r ${dest.btnClass} border-2 flex items-center justify-between text-left transition active:scale-95 cursor-pointer shadow-md">
                <div class="flex items-center gap-3">
                    <span class="text-2xl">${dest.icon}</span>
                    <div>
                        <div class="text-xs sm:text-sm font-extrabold">${dest.name}</div>
                        <div class="text-[10px] text-slate-300">${dest.desc}</div>
                    </div>
                </div>
                <span class="px-3 py-1.5 rounded-xl bg-yellow-400 text-slate-950 text-[10px] font-extrabold shrink-0 shadow">Berangkat</span>
            </button>
        `;
    }).join('');

    if (modalContent) {
        modalContent.innerHTML = `
            <div class="space-y-2.5">
                <p class="text-xs text-slate-300 mb-2">Pilih lokasi tujuan perjalananmu dengan Bis Sekolah:</p>
                ${listHtml}
            </div>
        `;
    }

    if (modalActions) {
        modalActions.innerHTML = `
            <button type="button" onclick="closeModal()" class="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white font-bold rounded-xl text-xs transition">Batal</button>
        `;
    }

    const dialogModal = document.getElementById('dialogModal');
    if (dialogModal) dialogModal.classList.remove('hidden');
    if (typeof resetDialogAutoCloseTimer === 'function') resetDialogAutoCloseTimer();
};

window.selectBusDestination = function(targetLoc) {
    if (typeof closeModal === 'function') closeModal();

    if (typeof switchWorldLocation === 'function') {
        switchWorldLocation(targetLoc);
    } else if (typeof changeWorldLocation === 'function') {
        changeWorldLocation(targetLoc);
    } else {
        if (typeof currentWorldLocation !== 'undefined') {
            currentWorldLocation = targetLoc;
        }
        if (MAP_CONFIGS[targetLoc]) {
            currentBuildings = MAP_CONFIGS[targetLoc].buildings;
            const locLabel = document.getElementById('currentLocationNameText');
            if (locLabel) locLabel.textContent = MAP_CONFIGS[targetLoc].name;
        }
        if (typeof player !== 'undefined') {
            if (targetLoc === 1) initSekolahSpawn(player);
            else if (targetLoc === 5 && typeof initSawahSpawn === 'function') initSawahSpawn(player);
            else if (targetLoc === 2 && typeof initPantaiSpawn === 'function') initPantaiSpawn(player);
            else if (targetLoc === 4 && typeof initGunungSpawn === 'function') initGunungSpawn(player);
        }
        generateTrees();
    }
};

function generateTrees() {
    trees.length = 0;
    const mapW = (typeof MAP_WIDTH !== 'undefined') ? MAP_WIDTH : 2000;
    const mapH = (typeof MAP_HEIGHT !== 'undefined') ? MAP_HEIGHT : 1200;

    if (typeof currentWorldLocation !== 'undefined' && currentWorldLocation === 1) {
        for (let i = 0; i < NUM_TREES; i++) {
            let tx, ty, dist, insideBuilding;
            let guard = 0;
            do {
                tx = 350 + Math.random() * (mapW - 400);
                ty = 350 + Math.random() * (mapH - 450);
                dist = Math.hypot(tx - 1000, ty - 600);
                insideBuilding = currentBuildings.some(b => tx > b.x - 40 && tx < b.x + b.width + 40 && ty > b.y - 40 && ty < b.y + b.height + 40);
                guard++;
            } while ((dist < 200 || insideBuilding) && guard < 100);
            trees.push({ x: tx, y: ty, size: 35 + Math.random() * 20, trunkHeight: 25 + Math.random() * 10, isKelapa: false, isPinus: false });
        }
    } else if (typeof currentWorldLocation !== 'undefined' && currentWorldLocation === 2) {
        if (typeof generatePantaiTrees === 'function') {
            generatePantaiTrees(trees);
        }
    } else if (typeof currentWorldLocation !== 'undefined' && currentWorldLocation === 4) {
        if (typeof generateGunungTrees === 'function') {
            generateGunungTrees(trees);
        }
    }
    trees.sort((a, b) => a.y - b.y);
}

function drawMap(cameraX, cameraY, zoomScale) {
    const canvas = document.getElementById('gameCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const mapW = (typeof MAP_WIDTH !== 'undefined') ? MAP_WIDTH : 2000;
    const mapH = (typeof MAP_HEIGHT !== 'undefined') ? MAP_HEIGHT : 1200;

    ctx.save(); 
    ctx.scale(zoomScale, zoomScale);
    
    if (typeof currentWorldLocation !== 'undefined' && currentWorldLocation === 5) {
        if (typeof drawSawahBackground === 'function') {
            drawSawahBackground(ctx, canvas, cameraX, cameraY, zoomScale);
        } else if (assetsLoaded.sawah_bg) {
            ctx.drawImage(ASSETS.sawah_bg, -cameraX, -cameraY, mapW, mapH);
        } else {
            ctx.fillStyle = '#6b8e23';
            ctx.fillRect(0, 0, canvas.width / zoomScale, canvas.height / zoomScale);
        }
    } else if (typeof currentWorldLocation !== 'undefined' && currentWorldLocation === 2) {
        if (typeof drawPantaiBackground === 'function') {
            drawPantaiBackground(ctx, canvas, cameraX, cameraY, zoomScale);
        } else if (assetsLoaded.beach_bg) {
            ctx.drawImage(ASSETS.beach_bg, -cameraX, -cameraY, mapW, mapH);
        } else { 
            ctx.fillStyle = '#38bdf8'; 
            ctx.fillRect(0, 0, canvas.width / zoomScale, canvas.height / zoomScale); 
        }
    } else if (typeof currentWorldLocation !== 'undefined' && currentWorldLocation === 3) {
        if (typeof drawKelasInterior === 'function') {
            drawKelasInterior(ctx, canvas, cameraX, cameraY, zoomScale);
        } else if (assetsLoaded.kelas_inside) {
            ctx.drawImage(ASSETS.kelas_inside, -cameraX, -cameraY, mapW, mapH);
        } else {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(0, 0, canvas.width / zoomScale, canvas.height / zoomScale);
        }
    } else if (typeof currentWorldLocation !== 'undefined' && currentWorldLocation === 4) {
        if (typeof drawGunungBackground === 'function') {
            drawGunungBackground(ctx, canvas, cameraX, cameraY, zoomScale);
        } else if (assetsLoaded.gunung_bg) {
            ctx.drawImage(ASSETS.gunung_bg, -cameraX, -cameraY, mapW, mapH);
        } else if (assetsLoaded.rumput_bg) {
            ctx.drawImage(ASSETS.rumput_bg, -cameraX, -cameraY, mapW, mapH);
        } else {
            ctx.fillStyle = '#166534';
            ctx.fillRect(0, 0, canvas.width / zoomScale, canvas.height / zoomScale);
        }
    } else {
        // Memanggil drawSekolahBackground dari sekolah.js agar awan tampil
        if (typeof drawSekolahBackground === 'function') {
            drawSekolahBackground(ctx, canvas, cameraX, cameraY, zoomScale);
        } else if (assetsLoaded.rumput_bg && ASSETS.rumput_bg) {
            ctx.drawImage(ASSETS.rumput_bg, -cameraX, -cameraY, mapW, mapH);
        } else {
            const tileSize = 100;
            const startCol = Math.max(0, Math.floor(cameraX / tileSize));
            const endCol = startCol + Math.ceil((canvas.width / zoomScale) / tileSize) + 1;
            const startRow = Math.max(0, Math.floor(cameraY / tileSize));
            const endRow = startRow + Math.ceil((canvas.height / zoomScale) / tileSize) + 1;
            
            for (let c = startCol; c <= endCol; c++) {
                for (let r = startRow; r <= endRow; r++) {
                    ctx.fillStyle = (c + r) % 2 === 0 ? '#15803d' : '#166534';
                    ctx.fillRect(c * tileSize - cameraX, r * tileSize - cameraY, tileSize, tileSize);
                }
            }
        }
    }

    currentBuildings.forEach(b => {
        if (b.isSilentZone) return;

        const bx = b.x - cameraX, by = b.y - cameraY;
        const skipVisualBox = Boolean(b.noBoxFill || b.isTransparent || b.hideBuildingVisual);
        
        if (!skipVisualBox) {
            if (assetsLoaded[b.id]) {
                ctx.drawImage(ASSETS[b.id], bx, by, b.width, b.height);
            } else if (b.isPortal || b.customBusMenu) {
                if (currentWorldLocation === 3) {
                    ctx.fillStyle = 'rgba(239, 68, 68, 0.45)';
                    ctx.fillRect(bx, by, b.width, b.height);
                } else if (assetsLoaded.bis && b.id.includes('bis')) {
                    ctx.drawImage(ASSETS.bis, bx, by, b.width, b.height);
                } else { 
                    ctx.fillStyle = b.roofColor || '#fde047'; 
                    ctx.fillRect(bx, by, b.width, b.height); 
                }
            } else {
                ctx.fillStyle = 'rgba(0,0,0,0.3)'; 
                ctx.beginPath(); 
                ctx.ellipse(bx + b.width / 2, by + b.height + 5, b.width * 0.52, 15, 0, 0, Math.PI * 2); 
                ctx.fill();

                if (b.isZone && assetsLoaded.taman) ctx.drawImage(ASSETS.taman, bx, by, b.width, b.height);
                else { ctx.fillStyle = b.roofColor || '#d97706'; ctx.fillRect(bx, by, b.width, b.height); }
            }
        }

        ctx.save(); 
        ctx.font = 'bold 14px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const labelText = `${b.icon} ${b.name}`;
        const textWidth = ctx.measureText(labelText).width;
        const signX = bx + b.width / 2;
        const signY = skipVisualBox ? (by + b.height / 2) : (by - 12);

        if (skipVisualBox) {
            ctx.lineWidth = 4;
            ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
            ctx.strokeText(labelText, signX, signY);
            ctx.fillStyle = '#fde047';
            ctx.fillText(labelText, signX, signY);
        } else {
            ctx.fillStyle = '#0f172a'; 
            ctx.fillRect(signX - (textWidth + 20) / 2, signY - 12, textWidth + 20, 24);
            ctx.strokeStyle = '#38bdf8'; 
            ctx.lineWidth = 2; 
            ctx.strokeRect(signX - (textWidth + 20) / 2, signY - 12, textWidth + 20, 24);
            
            ctx.fillStyle = '#ffffff'; 
            ctx.fillText(labelText, signX, signY); 
        }
        ctx.restore();
    });
    ctx.restore();
}

function drawTree(tree, cameraX, cameraY, zoomScale) {
    if (typeof currentWorldLocation !== 'undefined' && currentWorldLocation === 3) return;

    const canvas = document.getElementById('gameCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    ctx.save(); ctx.scale(zoomScale, zoomScale);
    const tx = tree.x - cameraX, ty = tree.y - cameraY;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)'; 
    ctx.beginPath(); 
    ctx.ellipse(tx, ty + 2, tree.size * 0.85, tree.size * 0.35, 0, 0, Math.PI * 2); 
    ctx.fill();

    if (tree.isPinus && assetsLoaded.pinus) {
        ctx.drawImage(ASSETS.pinus, tx - (tree.size * 2.2) / 2, ty - (tree.size * 2.8) + 10, tree.size * 2.2, tree.size * 2.8);
        ctx.restore(); return;
    }
    if (tree.isKelapa && assetsLoaded.kelapa) {
        ctx.drawImage(ASSETS.kelapa, tx - (tree.size * 2.2) / 2, ty - (tree.size * 2.8) + 10, tree.size * 2.2, tree.size * 2.8);
        ctx.restore(); return;
    }
    if (assetsLoaded.tree) {
        ctx.drawImage(ASSETS.tree, tx - (tree.size * 2.2) / 2, ty - (tree.size * 2.5) + 10, tree.size * 2.2, tree.size * 2.5);
        ctx.restore(); return;
    }
    ctx.fillStyle = '#78350f'; 
    ctx.fillRect(tx - tree.size * 0.2, ty - tree.trunkHeight, tree.size * 0.4, tree.trunkHeight);
    ctx.fillStyle = '#14532d'; 
    ctx.beginPath(); 
    ctx.arc(tx, ty - tree.trunkHeight - tree.size * 0.4, tree.size, 0, Math.PI * 2); 
    ctx.fill();
    ctx.restore();
}

function checkBuildingProximity() {
    nearbyBuilding = null;
    const actionBtn = document.getElementById('btnInteract');
    const sortedBuildings = [...currentBuildings].sort((a, b) => (a.isSilentZone ? 1 : 0) - (b.isSilentZone ? 1 : 0));

    for (let b of sortedBuildings) {
        if (Math.abs(player.x - (b.x + b.width / 2)) < (b.width / 2 + 50) && Math.abs(player.y - (b.y + b.height / 2)) < (b.height / 2 + 50)) {
            nearbyBuilding = b; break;
        }
    }
    if (nearbyBuilding && actionBtn) actionBtn.classList.add('btn-action-highlight');
    else if (actionBtn) actionBtn.classList.remove('btn-action-highlight');
}
