// ==========================================
// KONFIGURASI LOKASI 5: Lokasi : Sawah
// File: sawah.js (Dihasilkan oleh Map Generator)
// Area Spawn dari Bis: Samping Kanan Bis
// ==========================================
const SAWAH_CONFIG = {
    "id": 5,
    "name": "Lokasi : Sawah",
    "width": 1200,
    "height": 500,
    "themeColor": "#6b8e23",
    "busSpawnSide": "right",
    "spawnPoint": {
        "x": 244,
        "y": 444
    },
    "buildings": [
        {
            "id": "bis",
            "name": "Bis Sekolah (Pilih Tujuan)",
            "icon": "🚌",
            "x": 60,
            "y": 395,
            "width": 149,
            "height": 97,
            "customBusMenu": true,
            "dialogTitle": "Halte Bis",
            "actionLabel": "Naik Bis"
        },
        {
            "id": "kebunku",
            "name": "KebunKu",
            "icon": "🪴",
            "x": 32,
            "y": 48,
            "width": 190,
            "height": 134,
            "roofColor": "#d97706",
            "dialogTitle": "KebunKu",
            "dialogText": "Selamat datang di KebunKu!",
            "actionLabel": "Lihat KebunKu",
            "assetKey": "kebunku",
            "scriptFile": "kebun.js",
            "handlerFn": "KebunKu3D.start"
        },
        {
            "id": "peternakan",
            "name": "Peternakan",
            "icon": "🦆",
            "x": 327,
            "y": 49,
            "width": 182,
            "height": 153,
            "roofColor": "#d97706",
            "dialogTitle": "Peternakan",
            "dialogText": "Selamat datang di Peternakan!",
            "actionLabel": "Lihat Peternakan",
            "assetKey": "peternakan",
            "scriptFile": "peternakan.js",
            "handlerFn": "PeternakanBebek.start"
        }
    ]
};

// Daftarkan otomatis ke MAP_CONFIGS di bangunan.js
if (typeof MAP_CONFIGS !== 'undefined') {
    MAP_CONFIGS[5] = SAWAH_CONFIG;
}

// Titik spawn pemain saat tiba di Lokasi : Sawah (Samping Kanan Bis)
function initSawahSpawn(playerObj) {
    if (!playerObj) return;
    playerObj.x = SAWAH_CONFIG.spawnPoint.x;
    playerObj.y = SAWAH_CONFIG.spawnPoint.y;
}

// Gambar background lokasi Lokasi : Sawah
function drawSawahBackground(ctx, canvas, cameraX, cameraY, zoomScale) {
    const mapW = (typeof MAP_WIDTH !== 'undefined') ? MAP_WIDTH : 1200;
    const mapH = (typeof MAP_HEIGHT !== 'undefined') ? MAP_HEIGHT : 500;
    if (typeof assetsLoaded !== 'undefined' && assetsLoaded.sawah_bg && ASSETS.sawah_bg) {
        ctx.drawImage(ASSETS.sawah_bg, -cameraX, -cameraY, mapW, mapH);
    } else {
    const baseColor = '#6b8e23';
    const tileSize = 100;
    const num = parseInt(baseColor.replace('#', ''), 16);
    const adj = (amt) => {
        const r = Math.min(255, Math.max(0, (num >> 16) + amt));
        const g = Math.min(255, Math.max(0, ((num >> 8) & 0x00FF) + amt));
        const b = Math.min(255, Math.max(0, (num & 0x0000FF) + amt));
        return `rgb(${r}, ${g}, ${b})`;
    };
    const colorLight = adj(18);
    const colorDark = adj(-18);
    const startCol = Math.max(0, Math.floor(cameraX / tileSize));
    const endCol = Math.min(Math.ceil(mapW / tileSize), startCol + Math.ceil((canvas.width / zoomScale) / tileSize) + 1);
    const startRow = Math.max(0, Math.floor(cameraY / tileSize));
    const endRow = Math.min(Math.ceil(mapH / tileSize), startRow + Math.ceil((canvas.height / zoomScale) / tileSize) + 1);
    for (let c = startCol; c < endCol; c++) {
        for (let r = startRow; r < endRow; r++) {
            ctx.fillStyle = (c + r) % 2 === 0 ? colorLight : colorDark;
            ctx.fillRect(c * tileSize - cameraX, r * tileSize - cameraY, tileSize, tileSize);
        }
    }
    }
}

// Handler interaksi khusus (kembalikan true jika ingin custom popup)
function handleSawahInteraction(building) {
    if (building.id === 'kebunku') {
        if (typeof KebunKu3D.start === 'function') {
            KebunKu3D.start(building);
            return true;
        }
    }
    if (building.id === 'peternakan') {
        if (typeof PeternakanBebek.start === 'function') {
            PeternakanBebek.start(building);
            return true;
        }
    }
    return false;
}