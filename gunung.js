// ==========================================
// KONFIGURASI, VISUAL & INTERAKSI KHUSUS LOKASI 4 (GUNUNG)
// ==========================================

const GUNUNG_CONFIG = {
    id: 4,
    name: "Lokasi : Gunung",
    themeColor: "#22c55e",
    spawnPoint: { x: 240, y: 240 },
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
            dialogTitle: 'Halte Bis Gunung', 
            actionLabel: 'Naik Bis' 
        }
    ]
};

if (typeof MAP_CONFIGS !== 'undefined') {
    MAP_CONFIGS[4] = GUNUNG_CONFIG;
}

function enforceGunungBuildings() {
    if (typeof MAP_CONFIGS !== 'undefined') {
        MAP_CONFIGS[4] = GUNUNG_CONFIG;
    }
    if (typeof currentWorldLocation !== 'undefined' && currentWorldLocation === 4) {
        if (typeof currentBuildings !== 'undefined') {
            currentBuildings = GUNUNG_CONFIG.buildings;
        }
    }
}

// ==========================================
// 1. SPAWN, POHON PINUS & BACKGROUND GUNUNG
// ==========================================
function initGunungSpawn(playerObj) {
    enforceGunungBuildings();
    if (!playerObj) return;
    playerObj.x = GUNUNG_CONFIG.spawnPoint.x;
    playerObj.y = GUNUNG_CONFIG.spawnPoint.y;
}

function generateGunungTrees(treesArray) {
    enforceGunungBuildings();
    if (!Array.isArray(treesArray)) return;
    const mapW = (typeof MAP_WIDTH !== 'undefined') ? MAP_WIDTH : 2000;
    const mapH = (typeof MAP_HEIGHT !== 'undefined') ? MAP_HEIGHT : 1200;
    const numPinusTrees = 20;

    for (let i = 0; i < numPinusTrees; i++) {
        let tx, ty, nearSpawn, insideBuilding;
        let guard = 0;
        do {
            tx = 160 + Math.random() * (mapW - 320);
            ty = 160 + Math.random() * (mapH - 320);
            nearSpawn = Math.hypot(tx - GUNUNG_CONFIG.spawnPoint.x, ty - GUNUNG_CONFIG.spawnPoint.y) < 180;
            insideBuilding = GUNUNG_CONFIG.buildings.some(b =>
                tx > b.x - 50 && tx < b.x + b.width + 50 &&
                ty > b.y - 50 && ty < b.y + b.height + 50
            );
            guard++;
        } while ((nearSpawn || insideBuilding) && guard < 100);

        treesArray.push({
            x: tx,
            y: ty,
            size: 40 + Math.random() * 22,
            trunkHeight: 28 + Math.random() * 12,
            isKelapa: false,
            isPinus: true
        });
    }
}

function drawGunungBackground(ctx, canvas, cameraX, cameraY, zoomScale) {
    enforceGunungBuildings();
    const mapW = (typeof MAP_WIDTH !== 'undefined') ? MAP_WIDTH : 2000;
    const mapH = (typeof MAP_HEIGHT !== 'undefined') ? MAP_HEIGHT : 1200;

    if (typeof assetsLoaded !== 'undefined' && assetsLoaded.gunung_bg && ASSETS.gunung_bg) {
        ctx.drawImage(ASSETS.gunung_bg, -cameraX, -cameraY, mapW, mapH);
    } else if (typeof assetsLoaded !== 'undefined' && assetsLoaded.rumput_bg && ASSETS.rumput_bg) {
        ctx.drawImage(ASSETS.rumput_bg, -cameraX, -cameraY, mapW, mapH);
    } else {
        const tileSize = 100;
        const startCol = Math.max(0, Math.floor(cameraX / tileSize));
        const endCol = startCol + Math.ceil((canvas.width / zoomScale) / tileSize) + 1;
        const startRow = Math.max(0, Math.floor(cameraY / tileSize));
        const endRow = startRow + Math.ceil((canvas.height / zoomScale) / tileSize) + 1;

        for (let c = startCol; c <= endCol; c++) {
            for (let r = startRow; r <= endRow; r++) {
                ctx.fillStyle = (c + r) % 2 === 0 ? '#166534' : '#14532d';
                ctx.fillRect(c * tileSize - cameraX, r * tileSize - cameraY, tileSize, tileSize);
            }
        }
    }
}

// ==========================================
// 2. INTERAKSI AKSI DI GUNUNG
// ==========================================
function handleGunungInteraction(building) {
    if (!building) return false;
    if (building.customBusMenu && typeof openBusDestinationModal === 'function') {
        openBusDestinationModal();
        return true;
    }
    if (building.sheetName || building.isPortal || building.targetUrl) {
        return false;
    }
    return false;
}

enforceGunungBuildings();
