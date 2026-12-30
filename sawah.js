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

// ==========================================
// DATA EFEK ALAM (KUNANG-KUNANG, BURUNG, AWAN, BINTANG)
// ==========================================
const SAWAH_FIREFLIES = Array.from({ length: 14 }, () => ({
    x: Math.random() * SAWAH_CONFIG.width,
    y: Math.random() * SAWAH_CONFIG.height,
    vx: (Math.random() - 0.5) * 0.4,
    vy: (Math.random() - 0.5) * 0.4,
    phase: Math.random() * Math.PI * 2,
    speed: 0.03 + Math.random() * 0.03,
    size: 2 + Math.random() * 1.5
}));

// Warna variasi burung alami (putih bangau/kuntul & cokelat pipit/walet)
const BIRD_PALETTES = [
    { body: '#f5f5f0', wing: '#e2e2d8', tip: '#4a4a42' }, // Putih sawah (kuntul)
    { body: '#4b4642', wing: '#36322f', tip: '#22201e' }, // Abu/cokelat gelap
    { body: '#6e5849', wing: '#524034', tip: '#362920' }  // Cokelat hangat
];

const SAWAH_BIRDS = Array.from({ length: 5 }, (_, i) => {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.8 + Math.random() * 0.7;
    return {
        x: Math.random() * SAWAH_CONFIG.width,
        y: Math.random() * SAWAH_CONFIG.height,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        wingPhase: Math.random() * Math.PI * 2,
        wingSpeed: 0.13 + Math.random() * 0.06,
        scale: 0.85 + Math.random() * 0.35,
        palette: BIRD_PALETTES[i % BIRD_PALETTES.length]
    };
});

// Bayangan awan lembut yang melintas pelan (Pagi - Sore)
const SAWAH_CLOUD_SHADOWS = [
    { x: 180, y: 120, scale: 1.0, speed: 0.25 },
    { x: 680, y: 270, scale: 1.35, speed: 0.18 },
    { x: 1050, y: 390, scale: 0.95, speed: 0.28 }
];

// Titik bintang/kilatan lembut di malam hari
const SAWAH_STARS = Array.from({ length: 24 }, () => ({
    x: Math.random() * SAWAH_CONFIG.width,
    y: Math.random() * (SAWAH_CONFIG.height * 0.75),
    phase: Math.random() * Math.PI * 2,
    speed: 0.015 + Math.random() * 0.02,
    size: 0.9 + Math.random() * 1.1
}));

// Helper interpolasi warna RGBA untuk transisi menit ke menit yang halus
function lerpColor(c1, c2, t) {
    const r = Math.round(c1[0] + (c2[0] - c1[0]) * t);
    const g = Math.round(c1[1] + (c2[1] - c1[1]) * t);
    const b = Math.round(c1[2] + (c2[2] - c1[2]) * t);
    const a = +(c1[3] + (c2[3] - c1[3]) * t).toFixed(3);
    return `rgba(${r}, ${g}, ${b}, ${a})`;
}

// Fungsi untuk menentukan warna overlay berdasarkan jam & menit real-time di HP (transisi halus)
function getRealtimeLightingOverlay() {
    const now = new Date();
    const hourFloat = now.getHours() + now.getMinutes() / 60; // Contoh: 17:30 -> 17.5

    // Keyframe warna [R, G, B, Alpha] berdasarkan jam
    const night   = [10, 18, 48, 0.55];
    const dawn    = [255, 223, 150, 0.14];
    const day     = [255, 255, 255, 0.0];
    const golden  = [255, 140, 50, 0.22];
    const dusk    = [75, 45, 95, 0.38];

    if (hourFloat >= 4.5 && hourFloat < 6.0) {
        return lerpColor(night, dawn, (hourFloat - 4.5) / 1.5);
    } else if (hourFloat >= 6.0 && hourFloat < 9.5) {
        return lerpColor(dawn, day, (hourFloat - 6.0) / 3.5);
    } else if (hourFloat >= 9.5 && hourFloat < 15.0) {
        return null; // Siang terang normal (tanpa overlay)
    } else if (hourFloat >= 15.0 && hourFloat < 17.5) {
        return lerpColor(day, golden, (hourFloat - 15.0) / 2.5);
    } else if (hourFloat >= 17.5 && hourFloat < 18.5) {
        return lerpColor(golden, dusk, (hourFloat - 17.5) / 1.0);
    } else if (hourFloat >= 18.5 && hourFloat < 19.5) {
        return lerpColor(dusk, night, (hourFloat - 18.5) / 1.0);
    } else {
        return lerpColor(night, night, 0);
    }
}

// Menggambar satu bentuk bayangan awan gumpalan lembut sesuai referensi foto
function traceFluffyCloudShape(ctx) {
    // Bentuk dasar awan bergelembung (fluffy) seperti di foto
    ctx.beginPath();
    // Puncak kiri atas
    ctx.arc(-55, -2, 34, Math.PI * 0.75, Math.PI * 1.9);
    // Puncak tengah kiri (lebih tinggi)
    ctx.arc(-18, -22, 42, Math.PI * 0.95, Math.PI * 1.95);
    // Puncak tengah kanan
    ctx.arc(28, -14, 34, Math.PI * 1.15, Math.PI * 1.95);
    // Ujung kanan atas
    ctx.arc(62, 6, 26, Math.PI * 1.3, Math.PI * 0.45);
    // Lengkungan kanan bawah
    ctx.arc(38, 28, 24, Math.PI * 0.05, Math.PI * 0.85);
    // Lengkungan tengah bawah
    ctx.arc(2, 26, 28, Math.PI * 0.1, Math.PI * 0.9);
    // Lengkungan kiri bawah
    ctx.arc(-36, 28, 28, Math.PI * 0.15, Math.PI * 0.95);
    // Penutup kiri bawah
    ctx.arc(-68, 12, 26, Math.PI * 0.55, Math.PI * 1.35);
    ctx.closePath();
}

// Menggambar bayangan awan dengan siluet gumpalan seperti foto (Pagi - Sore)
function drawCloudShadows(ctx, cameraX, cameraY, mapW) {
    ctx.save();
    ctx.fillStyle = 'rgba(10, 20, 10, 0.22)'; // Bayangan awan lembut namun jelas
    SAWAH_CLOUD_SHADOWS.forEach((c) => {
        c.x += c.speed;
        const cloudHalfW = 100 * c.scale;
        if (c.x - cloudHalfW > mapW) {
            c.x = -cloudHalfW;
        }
        const px = c.x - cameraX;
        const py = c.y - cameraY;

        ctx.save();
        ctx.translate(px, py);
        ctx.scale(c.scale, c.scale * 0.85); // Sedikit pipih agar terasa seperti bayangan di tanah
        traceFluffyCloudShape(ctx);
        ctx.fill();
        ctx.restore();
    });
    ctx.restore();
}

// Menggambar bintang/kilatan lembut di malam hari
function drawNightStars(ctx, cameraX, cameraY) {
    ctx.save();
    SAWAH_STARS.forEach((s) => {
        s.phase += s.speed;
        const alpha = 0.15 + 0.55 * (0.5 + 0.5 * Math.sin(s.phase));
        ctx.fillStyle = `rgba(255, 255, 235, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x - cameraX, s.y - cameraY, s.size, 0, Math.PI * 2);
        ctx.fill();
    });
    ctx.restore();
}

// Menggambar efek cahaya lampu hangat di sekitar bangunan + lampu sorot depan Bis Sekolah
function drawBuildingGlows(ctx, cameraX, cameraY) {
    SAWAH_CONFIG.buildings.forEach((b) => {
        const cx = b.x + b.width / 2 - cameraX;
        const cy = b.y + b.height / 2 - cameraY;
        const radius = Math.max(b.width, b.height) * 0.95;

        // Pendaran lampu umum bangunan
        const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, radius);
        grad.addColorStop(0, 'rgba(255, 220, 120, 0.38)');
        grad.addColorStop(0.5, 'rgba(255, 190, 80, 0.16)');
        grad.addColorStop(1, 'rgba(255, 180, 60, 0)');

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();

        // Lampu sorot depan khusus untuk Bis Sekolah
        if (b.id === 'bis') {
            const startX = b.x + b.width - cameraX - 8;
            const startY = b.y + b.height * 0.55 - cameraY;
            const beamLen = 150;

            const beamGrad = ctx.createLinearGradient(startX, startY, startX + beamLen, startY);
            beamGrad.addColorStop(0, 'rgba(255, 245, 180, 0.42)');
            beamGrad.addColorStop(1, 'rgba(255, 245, 180, 0)');

            ctx.fillStyle = beamGrad;
            ctx.beginPath();
            ctx.moveTo(startX, startY - 12);
            ctx.lineTo(startX + beamLen, startY - 46);
            ctx.lineTo(startX + beamLen, startY + 46);
            ctx.lineTo(startX, startY + 12);
            ctx.closePath();
            ctx.fill();
        }
    });
}

// Menggambar & menggerakkan kunang-kunang (khusus malam)
function drawFireflies(ctx, cameraX, cameraY, mapW, mapH) {
    SAWAH_FIREFLIES.forEach((f) => {
        f.x += f.vx;
        f.y += f.vy;
        f.phase += f.speed;

        // Pantulkan pelan jika menyentuh tepi map
        if (f.x < 0 || f.x > mapW) f.vx *= -1;
        if (f.y < 0 || f.y > mapH) f.vy *= -1;

        const alpha = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(f.phase));
        const px = f.x - cameraX;
        const py = f.y - cameraY;

        // Pendaran cahaya kunang-kunang
        const grad = ctx.createRadialGradient(px, py, 0, px, py, f.size * 4);
        grad.addColorStop(0, `rgba(255, 255, 150, ${alpha.toFixed(2)})`);
        grad.addColorStop(1, 'rgba(200, 255, 80, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, f.size * 4, 0, Math.PI * 2);
        ctx.fill();

        // Titik inti kunang-kunang
        ctx.fillStyle = `rgba(255, 255, 210, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(px, py, f.size * 0.6, 0, Math.PI * 2);
        ctx.fill();
    });
}

// Helper menggambar satu bentuk burung (dipakai untuk burung & bayangannya)
function renderBirdShape(ctx, flap, isShadow, palette) {
    const wingY = 12 + flap * 4.5; // Bentangan sayap saat mengepak

    // Sayap kiri
    ctx.fillStyle = isShadow ? 'rgba(0, 0, 0, 0.14)' : palette.wing;
    ctx.beginPath();
    ctx.moveTo(3, 0);
    ctx.quadraticCurveTo(-1, -wingY * 0.85, -7, -wingY);
    ctx.quadraticCurveTo(-4, -wingY * 0.35, -3, 0);
    ctx.closePath();
    ctx.fill();

    // Sayap kanan
    ctx.beginPath();
    ctx.moveTo(3, 0);
    ctx.quadraticCurveTo(-1, wingY * 0.85, -7, wingY);
    ctx.quadraticCurveTo(-4, wingY * 0.35, -3, 0);
    ctx.closePath();
    ctx.fill();

    // Ujung sayap (lebih gelap agar tampak realistis)
    if (!isShadow) {
        ctx.fillStyle = palette.tip;
        ctx.beginPath();
        ctx.moveTo(-4, -wingY * 0.72);
        ctx.lineTo(-7, -wingY);
        ctx.lineTo(-5, -wingY * 0.52);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(-4, wingY * 0.72);
        ctx.lineTo(-7, wingY);
        ctx.lineTo(-5, wingY * 0.52);
        ctx.closePath();
        ctx.fill();
    }

    // Ekor burung (sedikit melebar di ujung)
    ctx.fillStyle = isShadow ? 'rgba(0, 0, 0, 0.14)' : palette.tip;
    ctx.beginPath();
    ctx.moveTo(-3, 0);
    ctx.lineTo(-9.5, -2.5);
    ctx.lineTo(-8.5, 0);
    ctx.lineTo(-9.5, 2.5);
    ctx.closePath();
    ctx.fill();

    // Badan & kepala burung (meruncing ke paruh)
    ctx.fillStyle = isShadow ? 'rgba(0, 0, 0, 0.16)' : palette.body;
    ctx.beginPath();
    ctx.moveTo(10, 0); // Ujung paruh / kepala depan
    ctx.quadraticCurveTo(4, -3, -4.5, 0);
    ctx.quadraticCurveTo(4, 3, 10, 0);
    ctx.closePath();
    ctx.fill();
}

// Menggambar & menggerakkan burung realistis ke segala arah (jumlah sedikit agar tidak padat)
function drawFlyingBirds(ctx, cameraX, cameraY, mapW, mapH) {
    const margin = 50;

    SAWAH_BIRDS.forEach((bird) => {
        bird.x += bird.vx;
        bird.y += bird.vy;
        bird.wingPhase += bird.wingSpeed;

        // Muncul kembali di sisi berlawanan jika keluar batas map
        if (bird.x < -margin) bird.x = mapW + margin;
        if (bird.x > mapW + margin) bird.x = -margin;
        if (bird.y < -margin) bird.y = mapH + margin;
        if (bird.y > mapH + margin) bird.y = -margin;

        const px = bird.x - cameraX;
        const py = bird.y - cameraY;
        const flap = Math.sin(bird.wingPhase);
        const angle = Math.atan2(bird.vy, bird.vx);

        // 1. Bayangan tipis di tanah agar burung terasa terbang tinggi
        ctx.save();
        ctx.translate(px + 12, py + 22);
        ctx.rotate(angle);
        ctx.scale(bird.scale * 0.85, bird.scale * 0.85);
        renderBirdShape(ctx, flap, true, bird.palette);
        ctx.restore();

        // 2. Burung utama
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(angle);
        ctx.scale(bird.scale, bird.scale);
        renderBirdShape(ctx, flap, false, bird.palette);
        ctx.restore();
    });
}

// Gambar background lokasi Lokasi : Sawah
function drawSawahBackground(ctx, canvas, cameraX, cameraY, zoomScale) {
    const mapW = (typeof MAP_WIDTH !== 'undefined') ? MAP_WIDTH : 1200;
    const mapH = (typeof MAP_HEIGHT !== 'undefined') ? MAP_HEIGHT : 500;
    const hour = new Date().getHours();
    const isNight = (hour >= 19 || hour < 5);
    const isDusk = (hour === 18);
    const isDaytime = (hour >= 5 && hour < 18);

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

    // === EFEK PENCAHAYAAN REAL-TIME WAKTU HP (TRANSISI MENIT HALUS) ===
    const overlayColor = getRealtimeLightingOverlay();
    if (overlayColor) {
        ctx.fillStyle = overlayColor;
        ctx.fillRect(-cameraX, -cameraY, mapW, mapH);
    }

    // === BAYANGAN AWAN BERGERAK (PAGI - SORE) ===
    if (isDaytime) {
        drawCloudShadows(ctx, cameraX, cameraY, mapW);
    }

    // === EFEK CAHAYA LAMPU BANGUNAN & SOROT BIS (MAGHRIB & MALAM) ===
    if (isNight || isDusk) {
        drawBuildingGlows(ctx, cameraX, cameraY);
    }

    // === EFEK BINTANG & KUNANG-KUNANG (MALAM) / BURUNG (PAGI-SORE) ===
    if (isNight) {
        drawNightStars(ctx, cameraX, cameraY);
        drawFireflies(ctx, cameraX, cameraY, mapW, mapH);
    } else if (isDaytime) {
        drawFlyingBirds(ctx, cameraX, cameraY, mapW, mapH);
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
