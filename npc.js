// ==========================================
// npc.js - NPC Sinkron di Semua HP (0 Beban Firebase)
// Menggunakan Sprite Khusus (4 baris x 5 kolom)
// ==========================================

const NPC_DATA = [
    {
        id: 'npc_paman_sekolah',
        name: 'Paman Sekolah',
        role: 'Penjaga Sekolah',
        gender: 'male',
        spriteKey: 'npc_paman',
        location: 1, // Sekolah
        speed: 55,
        pauseMs: 3000,
        // Sekitar depan Ruang Kelas (kelas: x 200-580, y 100-320)
        waypoints: [
            { x: 220, y: 360 },
            { x: 560, y: 360 },
            { x: 560, y: 420 },
            { x: 220, y: 420 }
        ],
        dialogTitle: '🧹 Paman Sekolah',
        dialogs: [
            "Assalamualaikum, jangan buang sampah sembarangan ya Nak!",
            "Kalau mau ke Pantai, Gunung, atau Sawah, tunggu di dekat Bis Sekolah.",
            "Lantai kelas baru saja paman sapu, jaga kebersihan bareng-bareng ya!"
        ],
        dialogIndex: 0
    },
    {
        id: 'npc_acil_warung',
        name: 'Acil Warung',
        role: 'Penjaga Warung',
        gender: 'female',
        spriteKey: 'npc_warung',
        location: 1,
        speed: 45,
        pauseMs: 3500,
        // Sekitar depan/atas Warung Sekolah (warung: x 160-500, y 800-1050)
        waypoints: [
            { x: 180, y: 740 },
            { x: 480, y: 740 },
            { x: 480, y: 760 },
            { x: 180, y: 760 }
        ],
        dialogTitle: '🧕 Acil Warung',
        dialogs: [
            "Singgah sini dulu! tiket bisa tukar kostum keren di warung.",
            "Mau tiket banyak rajin-rajinlah kerjakan kuisnya ya nak!.",
            "Jangan lupa jajan secukupnya, sisanya buat ditabung ya!"
        ],
        dialogIndex: 0
    },
    {
        id: 'npc_paman_pentol',
        name: 'Paman Pentol',
        role: 'Penjual Pentol',
        gender: 'male',
        spriteKey: 'npc_pentol',
        location: 1,
        speed: 65,
        pauseMs: 2500,
        // Sekitar depan/atas Taman Sekolah (taman: x 1400-1780, y 750-1030)
        waypoints: [
            { x: 1380, y: 690 },
            { x: 1720, y: 690 },
            { x: 1720, y: 715 },
            { x: 1380, y: 715 }
        ],
        dialogTitle: '🍢 Paman Pentol',
        dialogs: [
            "Pentol! Pentol! Hangat baru masak, pakai saus kacang atau sambal?",
            "Habis olahraga dari GOR paling enak makan pentol di dekat taman.",
            "Paman keliling dulu ya, kalau lapar panggil saja!"
        ],
        dialogIndex: 0
    },
    {
        id: 'npc_ustad',
        name: 'Ustad',
        role: 'Guru Agama',
        gender: 'male',
        spriteKey: 'npc_ustad',
        location: 1,
        speed: 50,
        pauseMs: 3000,
        // Sekitar depan GOR (gor: x 1100-1520, y 100-350)
        waypoints: [
            { x: 1120, y: 390 },
            { x: 1480, y: 390 },
            { x: 1480, y: 450 },
            { x: 1120, y: 450 }
        ],
        dialogTitle: '🕌 Ustad',
        dialogs: [
            "Assalamualaikum. Sudah sholat dan berdoa sebelum belajar hari ini?",
            "Jangan lupa hormati guru, saling menyayangi sesama teman ya.",
            "Kalau sudah selesai bermain di luar, ayo masuk ke Ruang Kelas untuk belajar."
        ],
        dialogIndex: 0
    }
];

let nearbyNpc = null;

// Hitung posisi, arah, & status jalan NPC murni dari waktu saat ini
function computeNpcStateAtTime(npc, nowMs) {
    const pts = npc.waypoints;
    if (!pts || pts.length === 0) return { x: 0, y: 0, direction: 'down', isMoving: false };
    if (pts.length === 1) return { x: pts[0].x, y: pts[0].y, direction: 'down', isMoving: false };

    const segments = [];
    let totalCycleMs = 0;

    for (let i = 0; i < pts.length; i++) {
        const a = pts[i];
        const b = pts[(i + 1) % pts.length];
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        const moveMs = Math.max(100, (dist / (npc.speed || 60)) * 1000);
        const pauseMs = npc.pauseMs || 2000;

        segments.push({ a, b, moveMs, pauseMs });
        totalCycleMs += moveMs + pauseMs;
    }

    let timeInCycle = nowMs % totalCycleMs;

    for (const seg of segments) {
        if (timeInCycle < seg.moveMs) {
            const t = timeInCycle / seg.moveMs;
            const x = seg.a.x + (seg.b.x - seg.a.x) * t;
            const y = seg.a.y + (seg.b.y - seg.a.y) * t;
            const dx = seg.b.x - seg.a.x;
            const dy = seg.b.y - seg.a.y;
            const direction = Math.abs(dx) > Math.abs(dy)
                ? (dx > 0 ? 'right' : 'left')
                : (dy > 0 ? 'down' : 'up');
            return { x, y, direction, isMoving: true };
        }
        timeInCycle -= seg.moveMs;

        if (timeInCycle < seg.pauseMs) {
            return { x: seg.b.x, y: seg.b.y, direction: 'down', isMoving: false };
        }
        timeInCycle -= seg.pauseMs;
    }

    return { x: pts[0].x, y: pts[0].y, direction: 'down', isMoving: false };
}

// Update posisi semua NPC berdasarkan waktu
function updateNPCs() {
    const loc = (typeof currentWorldLocation !== 'undefined') ? currentWorldLocation : 1;
    const now = Date.now();
    const isModalOpen = !document.getElementById('dialogModal')?.classList.contains('hidden');

    NPC_DATA.forEach(npc => {
        if (npc.location !== loc) return;

        const state = computeNpcStateAtTime(npc, now);
        npc.x = state.x;
        npc.y = state.y;
        npc.direction = state.direction;
        npc.isMoving = state.isMoving;

        if (isModalOpen && nearbyNpc && nearbyNpc.id === npc.id) {
            npc.isMoving = false;
            const dxP = player.x - npc.x;
            const dyP = player.y - npc.y;
            npc.direction = Math.abs(dxP) > Math.abs(dyP)
                ? (dxP > 0 ? 'right' : 'left')
                : (dyP > 0 ? 'down' : 'up');
        }
    });
}

// Gambar sprite sheet 4x5 khusus NPC
function drawCustomNpcSprite(ctx, img, x, y, width, height, direction, isMoving, name, role) {
    const cols = 5;
    const rows = 4;
    const frameW = img.naturalWidth / cols;
    const frameH = img.naturalHeight / rows;

    let row = 0;
    if (direction === 'up') row = 1;
    else if (direction === 'left') row = 2;
    else if (direction === 'right') row = 3;

    const col = isMoving ? (1 + (Math.floor(Date.now() / 160) % 4)) : 0;

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x + width / 2, y + height - 2, width * 0.34, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.drawImage(img, col * frameW, row * frameH, frameW, frameH, x, y, width, height);

    const centerX = x + width / 2;
    const topY = y - 10;

    ctx.save();
    ctx.font = 'bold 10px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const nameW = ctx.measureText(name).width;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.beginPath();
    if (ctx.roundRect) {
        ctx.roundRect(centerX - nameW / 2 - 6, topY - 8, nameW + 12, 16, 6);
    } else {
        ctx.rect(centerX - nameW / 2 - 6, topY - 8, nameW + 12, 16);
    }
    ctx.fill();

    ctx.fillStyle = '#fde047';
    ctx.fillText(name, centerX, topY);
    ctx.restore();
}

// Gambar semua NPC di lokasi saat ini
function drawNPCs(ctx, cameraX, cameraY, zoomScale) {
    const loc = (typeof currentWorldLocation !== 'undefined') ? currentWorldLocation : 1;
    const activeWalkTimer = window.walkTimer || 0;

    NPC_DATA.forEach(npc => {
        if (npc.location !== loc) return;

        ctx.save();
        ctx.scale(zoomScale, zoomScale);

        const drawX = npc.x - cameraX - player.width / 2;
        const drawY = npc.y - cameraY - player.height / 2;

        const hasCustomSprite =
            typeof ASSETS !== 'undefined' &&
            typeof assetsLoaded !== 'undefined' &&
            npc.spriteKey &&
            assetsLoaded[npc.spriteKey] &&
            ASSETS[npc.spriteKey];

        if (hasCustomSprite) {
            drawCustomNpcSprite(
                ctx,
                ASSETS[npc.spriteKey],
                drawX,
                drawY,
                player.width,
                player.height,
                npc.direction,
                npc.isMoving,
                npc.name,
                npc.role
            );
        } else if (typeof drawCharacterSprite === 'function') {
            drawCharacterSprite(
                ctx,
                drawX,
                drawY,
                player.width,
                player.height,
                npc.gender,
                npc.direction,
                npc.isMoving ? activeWalkTimer : 0,
                npc.name,
                npc.role,
                ""
            );
        }

        if (nearbyNpc && nearbyNpc.id === npc.id) {
            const indicatorX = npc.x - cameraX;
            const indicatorY = drawY - 26 + Math.sin(Date.now() / 220) * 3;
            ctx.font = 'bold 14px Fredoka, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('💬', indicatorX, indicatorY);
        }

        ctx.restore();
    });
}

// Cek apakah pemain berada di dekat salah satu NPC
function getNearbyNpc(px, py) {
    const loc = (typeof currentWorldLocation !== 'undefined') ? currentWorldLocation : 1;
    let found = null;
    for (const npc of NPC_DATA) {
        if (npc.location !== loc) continue;
        if (Math.hypot(px - npc.x, py - npc.y) < 75) {
            found = npc;
            break;
        }
    }
    nearbyNpc = found;
    return found;
}

// Tampilkan dialog saat tombol AKSI / Spasi ditekan
window.triggerNpcInteraction = function(npc) {
    if (!npc) return false;

    window.myActiveNpc = npc.name;

    const text = npc.dialogs[npc.dialogIndex % npc.dialogs.length];
    npc.dialogIndex = (npc.dialogIndex + 1) % npc.dialogs.length;

    const modalTitle = document.getElementById('modalTitle');
    const modalContent = document.getElementById('modalContent');
    const modalActions = document.getElementById('modalActions');

    if (modalTitle) modalTitle.innerHTML = npc.dialogTitle;
    if (modalContent) {
        modalContent.innerHTML = `
            <div class="p-3 bg-slate-800 border border-slate-700 rounded-2xl text-slate-100 text-xs sm:text-sm leading-relaxed">
                "${text}"
            </div>
        `;
    }
    if (modalActions) {
        modalActions.innerHTML = `
            <button type="button" onclick="triggerNpcInteraction(NPC_DATA.find(n => n.id === '${npc.id}'))" class="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs transition">Ngobrol Lagi</button>
            <button type="button" onclick="closeModal()" class="px-4 py-2 bg-yellow-400 hover:bg-yellow-500 text-slate-900 font-bold rounded-xl text-xs transition">Tutup</button>
        `;
    }

    const dialogModal = document.getElementById('dialogModal');
    if (dialogModal) dialogModal.classList.remove('hidden');
    if (typeof resetDialogAutoCloseTimer === 'function') resetDialogAutoCloseTimer();

    return true;
};
