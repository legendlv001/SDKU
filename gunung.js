// ==========================================
// KONFIGURASI, VISUAL & INTERAKSI KHUSUS LOKASI 4 (GUNUNG)
// ==========================================

const CAMPFIRE_POS = { x: 1000, y: 600 };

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
        },
        {
            id: 'api_unggun',
            name: 'Api Unggun',
            icon: '🔥',
            x: 920,
            y: 520,
            width: 160,
            height: 160,
            noBoxFill: true,
            isCampingItem: true,
            dialogTitle: 'Api Unggun Hangat',
            dialogText: 'Hangatnya api unggun di tengah malam pegunungan! Cocok untuk berkumpul, bercerita, dan menghangatkan badan bersama teman-teman.',
            actionLabel: 'Hangatkan Badan'
        },
        {
            id: 'tenda_1',
            name: 'Tenda Outbound 3D',
            icon: '🧭',
            x: 740,
            y: 470,
            width: 130,
            height: 100,
            noBoxFill: true,
            openOutbound3D: true,
            dialogTitle: 'Outbound Siaga 3D',
            actionLabel: 'Main Outbound 3D'
        },
        {
            id: 'tenda_2',
            name: 'Tenda Camping',
            icon: '⛺',
            x: 1140,
            y: 460,
            width: 130,
            height: 100,
            noBoxFill: true,
            isCampingItem: true,
            dialogTitle: 'Tenda Camping (Oranye)',
            dialogText: 'Perlengkapan camping sudah siap! Jangan lupa menjaga kebersihan alam sekitar gunung.',
            actionLabel: 'Lihat Tenda'
        },
        {
            id: 'tenda_3',
            name: 'Tenda Camping',
            icon: '⛺',
            x: 820,
            y: 720,
            width: 130,
            height: 100,
            noBoxFill: true,
            isCampingItem: true,
            dialogTitle: 'Tenda Camping (Hijau)',
            dialogText: 'Suara jangkrik dan sejuknya angin malam membuat suasana berkemah terasa semakin seru!',
            actionLabel: 'Lihat Tenda'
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
    const numPinusTrees = 22;

    for (let i = 0; i < numPinusTrees; i++) {
        let tx, ty, nearSpawn, nearCamp, insideBuilding;
        let guard = 0;
        do {
            tx = 140 + Math.random() * (mapW - 280);
            ty = 140 + Math.random() * (mapH - 280);
            nearSpawn = Math.hypot(tx - GUNUNG_CONFIG.spawnPoint.x, ty - GUNUNG_CONFIG.spawnPoint.y) < 180;
            nearCamp = Math.hypot(tx - CAMPFIRE_POS.x, ty - CAMPFIRE_POS.y) < 340;
            insideBuilding = GUNUNG_CONFIG.buildings.some(b =>
                tx > b.x - 50 && tx < b.x + b.width + 50 &&
                ty > b.y - 50 && ty < b.y + b.height + 50
            );
            guard++;
        } while ((nearSpawn || nearCamp || insideBuilding) && guard < 120);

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

// ==========================================
// 2. VISUAL TENDA CAMPING & API UNGGUN BESAR
// ==========================================
function drawCampingTent(ctx, bx, by, w, h, mainColor, darkColor, stripeColor) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(bx + w / 2, by + h - 8, w * 0.52, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(bx + 12, by + h - 18); ctx.lineTo(bx - 6, by + h - 6);
    ctx.moveTo(bx + w - 12, by + h - 18); ctx.lineTo(bx + w + 6, by + h - 6);
    ctx.stroke();

    ctx.fillStyle = mainColor;
    ctx.beginPath();
    ctx.moveTo(bx + w / 2, by + 6);
    ctx.lineTo(bx + 6, by + h - 12);
    ctx.lineTo(bx + w - 6, by + h - 12);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = darkColor;
    ctx.stroke();

    ctx.fillStyle = stripeColor;
    ctx.beginPath();
    ctx.moveTo(bx + w / 2, by + 6);
    ctx.lineTo(bx + w * 0.28, by + h - 12);
    ctx.lineTo(bx + w * 0.42, by + h - 12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(bx + w / 2, by + h * 0.38);
    ctx.lineTo(bx + w * 0.36, by + h - 12);
    ctx.lineTo(bx + w * 0.64, by + h - 12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(251, 146, 60, 0.28)';
    ctx.beginPath();
    ctx.moveTo(bx + w / 2, by + h * 0.45);
    ctx.lineTo(bx + w * 0.40, by + h - 12);
    ctx.lineTo(bx + w * 0.60, by + h - 12);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
}

function drawBigCampfire(ctx, cx, cy, timeSec) {
    ctx.save();
    const flicker = Math.sin(timeSec * 12) * 0.08 + Math.cos(timeSec * 19) * 0.05;

    ctx.fillStyle = 'rgba(30, 20, 15, 0.65)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 10, 74, 42, 0, 0, Math.PI * 2);
    ctx.fill();

    const rockCount = 10;
    for (let i = 0; i < rockCount; i++) {
        const angle = (i / rockCount) * Math.PI * 2;
        const rx = cx + Math.cos(angle) * 52;
        const ry = cy + 10 + Math.sin(angle) * 26;
        ctx.fillStyle = (i % 2 === 0) ? '#64748b' : '#475569';
        ctx.beginPath();
        ctx.ellipse(rx, ry, 11, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 1.5;
        ctx.stroke();
    }

    ctx.lineCap = 'round';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(cx - 38, cy + 20); ctx.lineTo(cx + 38, cy - 2);
    ctx.moveTo(cx + 38, cy + 20); ctx.lineTo(cx - 38, cy - 2);
    ctx.moveTo(cx - 28, cy + 24); ctx.lineTo(cx + 28, cy + 6);
    ctx.stroke();

    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx - 36, cy + 18); ctx.lineTo(cx + 36, cy - 4);
    ctx.moveTo(cx + 36, cy + 18); ctx.lineTo(cx - 36, cy - 4);
    ctx.stroke();

    const glowGrad = ctx.createRadialGradient(cx, cy, 8, cx, cy, 115 + flicker * 80);
    glowGrad.addColorStop(0, 'rgba(255, 196, 60, 0.55)');
    glowGrad.addColorStop(0.5, 'rgba(249, 115, 22, 0.25)');
    glowGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, 120, 0, Math.PI * 2);
    ctx.fill();

    const flameH = 98 * (1 + flicker);
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.moveTo(cx - 36, cy + 6);
    ctx.quadraticCurveTo(cx - 42, cy - flameH * 0.55, cx + Math.sin(timeSec * 9) * 8, cy - flameH);
    ctx.quadraticCurveTo(cx + 42, cy - flameH * 0.55, cx + 36, cy + 6);
    ctx.quadraticCurveTo(cx, cy + 22, cx - 36, cy + 6);
    ctx.fill();

    const midH = 74 * (1 + flicker * 1.15);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy + 6);
    ctx.quadraticCurveTo(cx - 26, cy - midH * 0.55, cx - Math.cos(timeSec * 11) * 6, cy - midH);
    ctx.quadraticCurveTo(cx + 26, cy - midH * 0.55, cx + 24, cy + 6);
    ctx.quadraticCurveTo(cx, cy + 16, cx - 24, cy + 6);
    ctx.fill();

    const coreH = 42 * (1 + flicker);
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy + 6);
    ctx.quadraticCurveTo(cx - 14, cy - coreH * 0.55, cx, cy - coreH);
    ctx.quadraticCurveTo(cx + 14, cy - coreH * 0.55, cx + 12, cy + 6);
    ctx.quadraticCurveTo(cx, cy + 12, cx - 12, cy + 6);
    ctx.fill();

    for (let i = 0; i < 8; i++) {
        const sparkPhase = (timeSec * 0.75 + i * 0.21) % 1;
        const sx = cx + Math.sin(timeSec * 3.5 + i * 2.1) * (20 + sparkPhase * 28);
        const sy = cy - 18 - sparkPhase * 115;
        const alpha = 1 - sparkPhase;
        ctx.fillStyle = `rgba(253, 224, 71, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.2 + (1 - sparkPhase) * 1.8, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.restore();
}

function drawGunungNightLighting(ctx, canvas, cameraX, cameraY, zoomScale, timeSec) {
    const viewW = canvas.width / zoomScale;
    const viewH = canvas.height / zoomScale;
    const fireX = CAMPFIRE_POS.x - cameraX;
    const fireY = CAMPFIRE_POS.y - cameraY;
    const flicker = Math.sin(timeSec * 10) * 14 + Math.cos(timeSec * 17) * 8;

    const nightCanvas = document.createElement('canvas');
    nightCanvas.width = Math.max(1, Math.ceil(viewW));
    nightCanvas.height = Math.max(1, Math.ceil(viewH));
    const nCtx = nightCanvas.getContext('2d');

    nCtx.fillStyle = 'rgba(2, 6, 23, 0.72)';
    nCtx.fillRect(0, 0, viewW, viewH);

    nCtx.globalCompositeOperation = 'destination-out';
    const lightRadius = 330 + flicker;
    const fireHole = nCtx.createRadialGradient(fireX, fireY, 45, fireX, fireY, lightRadius);
    fireHole.addColorStop(0, 'rgba(0, 0, 0, 1)');
    fireHole.addColorStop(0.55, 'rgba(0, 0, 0, 0.75)');
    fireHole.addColorStop(1, 'rgba(0, 0, 0, 0)');
    nCtx.fillStyle = fireHole;
    nCtx.beginPath();
    nCtx.arc(fireX, fireY, lightRadius, 0, Math.PI * 2);
    nCtx.fill();

    const busX = 160 - cameraX;
    const busY = 210 - cameraY;
    const busHole = nCtx.createRadialGradient(busX, busY, 20, busX, busY, 150);
    busHole.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
    busHole.addColorStop(1, 'rgba(0, 0, 0, 0)');
    nCtx.fillStyle = busHole;
    nCtx.beginPath();
    nCtx.arc(busX, busY, 150, 0, Math.PI * 2);
    nCtx.fill();

    nCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(nightCanvas, 0, 0, viewW, viewH);

    const warmGlow = ctx.createRadialGradient(fireX, fireY, 10, fireX, fireY, 290 + flicker);
    warmGlow.addColorStop(0, 'rgba(251, 146, 60, 0.24)');
    warmGlow.addColorStop(0.5, 'rgba(234, 88, 12, 0.10)');
    warmGlow.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = warmGlow;
    ctx.beginPath();
    ctx.arc(fireX, fireY, 300 + flicker, 0, Math.PI * 2);
    ctx.fill();
}

function drawGunungBackground(ctx, canvas, cameraX, cameraY, zoomScale) {
    enforceGunungBuildings();
    const mapW = (typeof MAP_WIDTH !== 'undefined') ? MAP_WIDTH : 2000;
    const mapH = (typeof MAP_HEIGHT !== 'undefined') ? MAP_HEIGHT : 1200;
    const timeSec = Date.now() / 1000;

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

    drawCampingTent(ctx, 740 - cameraX, 470 - cameraY, 130, 100, '#0284c7', '#0c4a6e', '#38bdf8');
    drawCampingTent(ctx, 1140 - cameraX, 460 - cameraY, 130, 100, '#ea580c', '#7c2d12', '#fb923c');
    drawCampingTent(ctx, 820 - cameraX, 720 - cameraY, 130, 100, '#16a34a', '#14532d', '#4ade80');

    drawGunungNightLighting(ctx, canvas, cameraX, cameraY, zoomScale, timeSec);
    drawBigCampfire(ctx, CAMPFIRE_POS.x - cameraX, CAMPFIRE_POS.y - cameraY, timeSec);
}

// ==========================================
// 3. INTERAKSI AKSI DI GUNUNG
// ==========================================
function handleGunungInteraction(building) {
    if (!building) return false;

    if (building.customBusMenu && typeof openBusDestinationModal === 'function') {
        openBusDestinationModal();
        return true;
    }

    // Panggil Mini-Game Outbound Pramuka Siaga 3D dari tenda.js
    if (building.openOutbound3D) {
        if (typeof OutboundPramuka3D !== 'undefined') {
            const playerName = document.getElementById('charNameDisplay')?.textContent?.trim() || 'Siaga';
            const playerRole = document.getElementById('charRoleDisplay')?.textContent?.trim() || '';

            // Deteksi otomatis gender / role pemain dari currentUserAccount.gender (kostom.js)
            let playerGender = 'male';
            const accGender = (typeof currentUserAccount !== 'undefined' && currentUserAccount && currentUserAccount.gender)
                ? String(currentUserAccount.gender).trim().toUpperCase()
                : '';
            const roleLower = playerRole.toLowerCase();

            if (accGender === 'A' || roleLower.includes('admin')) {
                playerGender = 'admin';
            } else if (accGender === 'P' || roleLower.includes('siswi') || roleLower.includes('aisyah') || roleLower.includes('perempuan')) {
                playerGender = 'female';
            } else if (accGender === 'L') {
                playerGender = 'male';
            } else if (typeof selectedPlayerGender !== 'undefined' && selectedPlayerGender) {
                playerGender = selectedPlayerGender;
            }

            // Ambil nama file kostum aktif dari kostom.js (misal: "lk_pramuka.png")
            const activeCostumeFile = (typeof equippedCostume !== 'undefined' && equippedCostume)
                ? equippedCostume
                : '';

            // Path tekstur lantai & pohon pinus
            const groundTexture = (typeof ASSETS !== 'undefined' && (ASSETS.rumput_bg?.src || ASSETS.gunung_bg?.src))
                ? (ASSETS.rumput_bg?.src || ASSETS.gunung_bg?.src)
                : 'assets/rumput_bg.png';
            const pineTexture = 'assets/pinus.png';

            OutboundPramuka3D.start({
                playerInfo: {
                    name: playerName,
                    role: playerRole,
                    gender: playerGender,
                    costumeFile: activeCostumeFile
                },
                textures: {
                    ground: groundTexture,
                    pineTree: pineTexture
                },
                onRewardStars: (jumlah) => {
                    if (typeof playerPoints !== 'undefined') {
                        playerPoints += jumlah;
                        if (typeof savePlayerPointsToFirebase === 'function') {
                            savePlayerPointsToFirebase();
                        } else if (typeof updatePointsDisplay === 'function') {
                            updatePointsDisplay();
                        }
                    }
                },
                onRewardTicket: (jumlah) => {
                    if (typeof playerTickets !== 'undefined') {
                        playerTickets += jumlah;
                        if (typeof savePlayerTicketsToFirebase === 'function') {
                            savePlayerTicketsToFirebase();
                        }
                    } else if (typeof currentUserAccount !== 'undefined' && currentUserAccount) {
                        currentUserAccount.tickets = (Number(currentUserAccount.tickets) || 0) + jumlah;
                        sessionStorage.setItem('activeUserSession', JSON.stringify(currentUserAccount));
                    }
                    const modalTiket = document.getElementById('modalTiketDisplay');
                    if (modalTiket && typeof playerTickets !== 'undefined') {
                        modalTiket.textContent = playerTickets;
                    }
                },
                onExit: () => {
                    if (typeof closeModal === 'function') closeModal();
                }
            });
        } else {
            alert("File tenda.js belum dimuat di index.html!");
        }
        return true;
    }

    if (building.isCampingItem) {
        const modalTitle = document.getElementById('modalTitle');
        const modalContent = document.getElementById('modalContent');
        const modalActions = document.getElementById('modalActions');
        const dialogModal = document.getElementById('dialogModal');

        if (modalTitle) modalTitle.innerHTML = `${building.icon} ${building.dialogTitle}`;
        if (modalContent) modalContent.innerHTML = `<div class="p-3 bg-slate-800 border border-amber-500/40 rounded-xl text-slate-200 text-xs leading-relaxed">${building.dialogText}</div>`;
        if (modalActions) modalActions.innerHTML = `<button type="button" onclick="closeModal()" class="px-5 py-2 bg-yellow-400 hover:bg-yellow-500 text-slate-900 font-bold rounded-xl text-xs transition">Tutup</button>`;
        if (dialogModal) dialogModal.classList.remove('hidden');
        if (typeof resetDialogAutoCloseTimer === 'function') resetDialogAutoCloseTimer();
        return true;
    }

    if (building.sheetName || building.isPortal || building.targetUrl) {
        return false;
    }
    return false;
}

enforceGunungBuildings();
