// ==========================================
// KONFIGURASI & VISUAL LOKASI 1 (SEKOLAH)
// ==========================================

const SEKOLAH_CONFIG = {
    id: 1,
    name: "Lokasi : Sekolah",
    themeColor: "#22c55e",
    spawnPoint: { x: 740, y: 880 },
    buildings: [
        {
            id: 'bis',
            name: 'Bis Sekolah (Pilih Tujuan)',
            icon: '🚌',
            x: 80,
            y: 160,
            width: 160,
            height: 100,
            customBusMenu: true,
            dialogTitle: 'Halte Bis Sekolah',
            actionLabel: 'Naik Bis'
        },
        {
            id: 'kelas',
            name: 'Ruang Kelas',
            icon: '🏫',
            x: 500,
            y: 120,
            width: 240,
            height: 160,
            roofColor: '#ef4444',
            isPortal: true,
            targetLocation: 3,
            dialogTitle: 'Ruang Kelas',
            actionLabel: 'Masuk Kelas'
        },
        {
            id: 'perpus',
            name: 'Perpustakaan',
            icon: '📚',
            x: 860,
            y: 120,
            width: 220,
            height: 150,
            roofColor: '#3b82f6',
            sheetName: 'Perpus',
            dialogTitle: 'Perpustakaan Sekolah',
            actionLabel: 'Baca Buku'
        },
        {
            id: 'gor',
            name: 'GOR / PJOK',
            icon: '🏀',
            x: 1200,
            y: 140,
            width: 260,
            height: 180,
            roofColor: '#f97316',
            sheetName: 'PJOK',
            dialogTitle: 'GOR & Kegiatan PJOK',
            actionLabel: 'Buka PJOK'
        },
        {
            id: 'warung',
            name: 'Toko / Warung',
            icon: '🏪',
            x: 160,
            y: 460,
            width: 220,
            height: 150,
            roofColor: '#eab308',
            sheetName: 'Toko',
            dialogTitle: 'Toko Sekolah',
            actionLabel: 'Buka Toko'
        },
        {
            id: 'mading',
            name: 'Mading Info',
            icon: '📋',
            x: 620,
            y: 460,
            width: 140,
            height: 100,
            roofColor: '#8b5cf6',
            sheetName: 'Mading',
            dialogTitle: 'Mading Sekolah',
            actionLabel: 'Baca Pengumuman'
        },
        {
            id: 'taman',
            name: 'Taman Bermain',
            icon: '🌳',
            x: 1040,
            y: 500,
            width: 240,
            height: 160,
            roofColor: '#10b981',
            customTamanAction: true,
            dialogTitle: 'Taman Sekolah',
            actionLabel: 'Kunjungi Taman'
        }
    ]
};

if (typeof MAP_CONFIGS !== 'undefined') {
    MAP_CONFIGS[1] = SEKOLAH_CONFIG;
}

function enforceSekolahBuildings() {
    if (typeof MAP_CONFIGS !== 'undefined') {
        MAP_CONFIGS[1] = SEKOLAH_CONFIG;
    }
    if (typeof currentWorldLocation !== 'undefined' && currentWorldLocation === 1) {
        if (typeof currentBuildings !== 'undefined') {
            currentBuildings = SEKOLAH_CONFIG.buildings;
        }
    }
}

// ==========================================
// 1. SPAWN, POHON & BACKGROUND SEKOLAH
// ==========================================
function initSekolahSpawn(playerObj) {
    enforceSekolahBuildings();
    if (!playerObj) return;
    playerObj.x = SEKOLAH_CONFIG.spawnPoint.x;
    playerObj.y = SEKOLAH_CONFIG.spawnPoint.y;
}

function generateSekolahTrees(treesArray) {
    enforceSekolahBuildings();
    if (!Array.isArray(treesArray)) return;
    const treePositions = [
        { x: 400, y: 200, size: 48 },
        { x: 1120, y: 260, size: 50 },
        { x: 450, y: 650, size: 46 },
        { x: 920, y: 680, size: 52 },
        { x: 1400, y: 520, size: 48 }
    ];
    treePositions.forEach(pos => {
        treesArray.push({ x: pos.x, y: pos.y, size: pos.size, trunkHeight: 28 });
    });
}

function drawSekolahBackground(ctx, canvas, cameraX, cameraY, zoomScale) {
    enforceSekolahBuildings();
    if (typeof assetsLoaded !== 'undefined' && assetsLoaded.rumput_bg && ASSETS.rumput_bg) {
        ctx.drawImage(ASSETS.rumput_bg, -cameraX, -cameraY, MAP_WIDTH, MAP_HEIGHT);
    } else {
        ctx.fillStyle = '#15803d';
        ctx.fillRect(0, 0, canvas.width / zoomScale, canvas.height / zoomScale);
    }
}

// ==========================================
// 2. INTERAKSI AKSI DI SEKOLAH
// ==========================================
function handleSekolahInteraction(building) {
    if (!building) return false;
    if (building.customBusMenu && typeof openBusDestinationModal === 'function') {
        openBusDestinationModal();
        return true;
    }
    if (building.customTamanAction && typeof openTamanModal === 'function') {
        openTamanModal();
        return true;
    }
    return false;
}

enforceSekolahBuildings();
