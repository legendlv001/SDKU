// ==========================================
// KONFIGURASI LOKASI 5: Lokasi : Sawah
// File: sawah.js (Dihasilkan oleh Map Generator)
// ==========================================
const SAWAH_CONFIG = {
    "id": 5,
    "name": "Lokasi : Sawah",
    "themeColor": "#6b8e23",
    "spawnPoint": {
        "x": 277,
        "y": 452
    },
    "buildings": [
        {
            "id": "bis",
            "name": "Bis Sekolah (Pilih Tujuan)",
            "icon": "🚌",
            "x": 85,
            "y": 347,
            "width": 192,
            "height": 125,
            "customBusMenu": true,
            "dialogTitle": "Halte Bis",
            "actionLabel": "Naik Bis"
        },
        {
            "id": "kebunku",
            "name": "KebunKu",
            "icon": "🪴",
            "x": 59,
            "y": 39,
            "width": 236,
            "height": 167,
            "roofColor": "#d97706",
            "dialogTitle": "KebunKu",
            "dialogText": "Selamat datang di KebunKu!",
            "actionLabel": "Lihat KebunKu"
        }
    ]
};

// Daftarkan otomatis ke MAP_CONFIGS di bangunan.js
if (typeof MAP_CONFIGS !== 'undefined') {
    MAP_CONFIGS[5] = SAWAH_CONFIG;
}

// Titik spawn pemain saat tiba di Lokasi : Sawah
function initSawahSpawn(playerObj) {
    if (!playerObj) return;
    playerObj.x = SAWAH_CONFIG.spawnPoint.x;
    playerObj.y = SAWAH_CONFIG.spawnPoint.y;
}

// Gambar background lokasi Lokasi : Sawah
function drawSawahBackground(ctx, canvas, cameraX, cameraY, zoomScale) {
    const mapW = (typeof MAP_WIDTH !== 'undefined') ? MAP_WIDTH : 1000;
    const mapH = (typeof MAP_HEIGHT !== 'undefined') ? MAP_HEIGHT : 500;
    if (typeof assetsLoaded !== 'undefined' && assetsLoaded.sawah_bg && ASSETS.sawah_bg) {
        ctx.drawImage(ASSETS.sawah_bg, -cameraX, -cameraY, mapW, mapH);
    } else {
    ctx.fillStyle = '#6b8e23';
    ctx.fillRect(0, 0, canvas.width / zoomScale, canvas.height / zoomScale);
    }
}

// Handler interaksi khusus (kembalikan true jika ingin custom popup)
function handleSawahInteraction(building) {
    return false;
}