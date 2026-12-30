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

// Dinonaktifkan agar tidak menimpa koordinat bangunan asli di bangunan.js
/*
if (typeof MAP_CONFIGS !== 'undefined') {
    MAP_CONFIGS[1] = SEKOLAH_CONFIG;
}
*/

function enforceSekolahBuildings() {
    // Dikosongkan agar koordinat bangunan tetap mengikuti bangunan.js
}

// ==========================================
// DATA EFEK BAYANGAN AWAN (SELALU AKTIF)
// ==========================================
const SEKOLAH_CLOUD_SHADOWS = [
    // Area atas (sekitar jalan depan gedung)
    { x: 260, y: 340, scale: 1.15, speed: 0.24 },
    { x: 820, y: 360, scale: 1.35, speed: 0.19 },
    // Area tengah (lapangan terbuka antara Mading & area bawah)
    { x: 480, y: 660, scale: 1.25, speed: 0.22 },
    { x: 1050, y: 740, scale: 1.10, speed: 0.27 },
    // Area bawah (dekat titik spawn pemain x: 740, y: 880)
    { x: 280, y: 840, scale: 1.20, speed: 0.25 },
    { x: 720, y: 870, scale: 1.40, speed: 0.20 },
    { x: 1280, y: 890, scale: 1.15, speed: 0.23 }
];

// Menggambar satu bentuk bayangan awan gumpalan lembut sesuai referensi foto
function traceSekolahCloudShape(ctx) {
    ctx.beginPath();
    ctx.arc(-55, -2, 34, Math.PI * 0.75, Math.PI * 1.9);
    ctx.arc(-18, -22, 42, Math.PI * 0.95, Math.PI * 1.95);
    ctx.arc(28, -14, 34, Math.PI * 1.15, Math.PI * 1.95);
    ctx.arc(62, 6, 26, Math.PI * 1.3, Math.PI * 0.45);
    ctx.arc(38, 28, 24, Math.PI * 0.05, Math.PI * 0.85);
    ctx.arc(2, 26, 28, Math.PI * 0.1, Math.PI * 0.9);
    ctx.arc(-36, 28, 28, Math.PI * 0.15, Math.PI * 0.95);
    ctx.arc(-68, 12, 26, Math.PI * 0.55, Math.PI * 1.35);
    ctx.closePath();
}

// Menggambar bayangan awan yang melintas pelan (opacity disamakan dengan sawah.js)
function drawSekolahCloudShadows(ctx, cameraX, cameraY, mapW) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 20, 10, 0.22)'; // Sama dengan opacity awan di sawah.js
    SEKOLAH_CLOUD_SHADOWS.forEach((c) => {
        c.x += c.speed;
        const cloudHalfW = 100 * c.scale;
        if (c.x - cloudHalfW > mapW) {
            c.x = -cloudHalfW;
        }
        const px = c.x - cameraX;
        const py = c.y - cameraY;

        ctx.save();
        ctx.translate(px, py);
        ctx.scale(c.scale, c.scale * 0.85);
        traceSekolahCloudShape(ctx);
        ctx.fill();
        ctx.restore();
    });
    ctx.restore();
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
    const mapW = (typeof MAP_WIDTH !== 'undefined') ? MAP_WIDTH : 1600;

    if (typeof assetsLoaded !== 'undefined' && assetsLoaded.rumput_bg && ASSETS.rumput_bg) {
        ctx.drawImage(ASSETS.rumput_bg, -cameraX, -cameraY, MAP_WIDTH, MAP_HEIGHT);
    } else {
        ctx.fillStyle = '#15803d';
        ctx.fillRect(0, 0, canvas.width / zoomScale, canvas.height / zoomScale);
    }

    // === BAYANGAN AWAN BERGERAK (SELALU MUNCUL) ===
    drawSekolahCloudShadows(ctx, cameraX, cameraY, mapW);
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
