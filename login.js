// ==========================================
// login.js - Tampilan HTML Asli + Logika Login, Logout & Opsi Download Asset
// Sudah disinkronkan 100% dengan index.html & game.js
// ==========================================

const SAVED_CREDS_KEY = 'openworld_saved_credentials';

function renderLoginScreen() {
    let loginScreen = document.getElementById('loginScreen');
    if (!loginScreen) {
        loginScreen = document.createElement('div');
        loginScreen.id = 'loginScreen';
        document.body.prepend(loginScreen);
    }

    loginScreen.className = "fixed inset-0 z-50 flex items-center justify-center bg-slate-950 p-4";
    loginScreen.innerHTML = `
        <div class="bg-slate-900 border-2 border-yellow-400/85 rounded-3xl p-5 md:p-8 max-w-md w-full text-center shadow-2xl text-white">
            <div class="w-14 h-14 md:w-16 md:h-16 mx-auto mb-2.5 bg-yellow-400 rounded-2xl flex items-center justify-center text-slate-900 text-2xl md:text-3xl font-black shadow-lg">🏫</div>
            <h1 class="text-xl md:text-3xl font-extrabold text-yellow-400 mb-1">OpenWorld Multi-Lokasi</h1>
            <p class="text-xs md:text-sm text-slate-300 mb-4 md:mb-6">Masukkan Nama & Password terdaftar untuk mulai menjelajah.</p>
            <div class="space-y-3 md:space-y-4 text-left">
                <div>
                    <label class="block text-xs font-bold text-slate-300 mb-1">Nama Lengkap (Sesuai Database):</label>
                    <input type="text" id="loginUsername" required placeholder="Masukkan Nama..." onkeydown="if(event.key==='Enter') handleLogin(event)" class="w-full px-4 py-2 md:py-2.5 rounded-xl bg-slate-800 border-2 border-slate-700 text-white font-bold text-sm focus:outline-none focus:border-yellow-400">
                </div>
                <div>
                    <label class="block text-xs font-bold text-slate-300 mb-1">Password:</label>
                    <div class="relative">
                        <input type="password" id="loginPassword" required placeholder="Masukkan Password..." onkeydown="if(event.key==='Enter') handleLogin(event)" class="w-full px-4 py-2 md:py-2.5 pr-10 rounded-xl bg-slate-800 border-2 border-slate-700 text-white font-bold text-sm focus:outline-none focus:border-yellow-400">
                        <button type="button" onclick="togglePasswordVisibility()" class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-yellow-400 text-sm" title="Tampilkan / Sembunyikan Password">
                            <i id="togglePassIcon" class="fas fa-eye"></i>
                        </button>
                    </div>
                </div>
                <div class="flex items-center justify-between">
                    <label class="inline-flex items-center gap-2 cursor-pointer select-none">
                        <input type="checkbox" id="rememberPassword" class="w-4 h-4 rounded accent-yellow-400 cursor-pointer">
                        <span class="text-xs font-semibold text-slate-300">Ingat Nama & Password</span>
                    </label>
                </div>
                <div id="loginErrorMsg" class="hidden text-red-400 text-xs font-semibold bg-red-950/60 p-2.5 rounded-xl border border-red-800/80">Nama atau Password salah!</div>
                <button type="button" onclick="handleLogin(event)" class="w-full py-2.5 md:py-3 bg-yellow-400 hover:bg-yellow-500 text-slate-950 font-extrabold rounded-2xl text-sm shadow-lg transition-transform active:scale-95 flex items-center justify-center gap-2"><i class="fas fa-right-to-bracket"></i> Masuk Ke Permainan</button>

                <!-- Contengan Download Asset Dulu (Default: Tidak Tercentang) -->
                <div class="pt-1 flex items-center justify-center">
                    <label class="inline-flex items-center gap-2 cursor-pointer select-none">
                        <input type="checkbox" id="downloadAssetsFirst" class="w-4 h-4 rounded accent-yellow-400 cursor-pointer">
                        <span class="text-[11px] font-semibold text-slate-300">Download semua asset dulu (cek update)</span>
                    </label>
                </div>
            </div>
        </div>
    `;
}

window.showLoginLoading = function(message = "Memuat data...") {
    const popup = document.getElementById('loginLoadingPopup');
    const textEl = document.getElementById('loginLoadingText');
    if (textEl) textEl.innerText = message;
    if (popup) popup.classList.remove('hidden');
};

window.hideLoginLoading = function() {
    const popup = document.getElementById('loginLoadingPopup');
    if (popup) popup.classList.add('hidden');
};

function showLoginError(message) {
    const errorMsg = document.getElementById('loginErrorMsg');
    if (!errorMsg) return;
    errorMsg.innerText = message;
    errorMsg.classList.remove('hidden');
}

function hideLoginError() {
    const errorMsg = document.getElementById('loginErrorMsg');
    if (errorMsg) errorMsg.classList.add('hidden');
}

window.togglePasswordVisibility = function() {
    const passInput = document.getElementById('loginPassword');
    const icon = document.getElementById('togglePassIcon');
    if (!passInput || !icon) return;

    if (passInput.type === 'password') {
        passInput.type = 'text';
        icon.classList.remove('fa-eye');
        icon.classList.add('fa-eye-slash');
    } else {
        passInput.type = 'password';
        icon.classList.remove('fa-eye-slash');
        icon.classList.add('fa-eye');
    }
};

function loadSavedCredentials() {
    try {
        const raw = localStorage.getItem(SAVED_CREDS_KEY);
        if (!raw) return;
        const saved = JSON.parse(raw);
        const userEl = document.getElementById('loginUsername');
        const passEl = document.getElementById('loginPassword');
        const rememberEl = document.getElementById('rememberPassword');

        if (saved && saved.username && userEl) userEl.value = saved.username;
        if (saved && saved.password && passEl) passEl.value = saved.password;
        if (rememberEl) rememberEl.checked = true;
    } catch (e) {}
}

function saveCredentialsIfChecked(username, password) {
    const rememberEl = document.getElementById('rememberPassword');
    try {
        if (rememberEl && rememberEl.checked) {
            localStorage.setItem(SAVED_CREDS_KEY, JSON.stringify({ username, password }));
        } else {
            localStorage.removeItem(SAVED_CREDS_KEY);
        }
    } catch (e) {}
}

window.forceFullscreenAndLandscape = function() {
    try {
        const docEl = document.documentElement;
        if (docEl.requestFullscreen) {
            docEl.requestFullscreen().catch(() => {});
        } else if (docEl.webkitRequestFullscreen) {
            docEl.webkitRequestFullscreen();
        }
        if (screen.orientation && screen.orientation.lock) {
            screen.orientation.lock('landscape').catch(() => {});
        }
    } catch (e) {}
};

// ==========================================
// FUNGSI DOWNLOAD SEMUA ASSET (DENGAN CEK UPDATE)
// ==========================================
function collectAllAssetUrls() {
    const urls = new Set();

    // 1. Jika ada fungsi khusus di game.js yang mengembalikan daftar asset
    if (typeof window.getAllAssetUrls === 'function') {
        try {
            const list = window.getAllAssetUrls();
            if (Array.isArray(list)) list.forEach(u => u && urls.add(u));
        } catch (e) {}
    }

    // 2. Ambil otomatis dari objek global ASSETS (HTMLImageElement / string src)
    if (typeof ASSETS !== 'undefined' && ASSETS) {
        Object.values(ASSETS).forEach(item => {
            if (!item) return;
            if (typeof item === 'string') {
                urls.add(item);
            } else if (typeof item === 'object' && item.src) {
                urls.add(item.getAttribute ? (item.getAttribute('src') || item.src) : item.src);
            }
        });
    }

    // 3. Ambil dari tag <img> yang sudah ada di halaman (misal poin.png, loading.gif)
    document.querySelectorAll('img[src]').forEach(img => {
        const src = img.getAttribute('src');
        if (src) urls.add(src);
    });

    return Array.from(urls).filter(Boolean);
}

async function downloadAllAssetsBeforeEnter() {
    const urls = collectAllAssetUrls();
    const total = urls.length;

    if (total === 0) {
        showLoginLoading("Tidak ada asset tambahan, masuk ke game...");
        return;
    }

    let loaded = 0;
    const cacheBuster = Date.now();
    showLoginLoading(`Mengunduh asset (0/${total})...`);

    const downloadOne = async (rawUrl) => {
        try {
            const separator = rawUrl.includes('?') ? '&' : '?';
            const freshUrl = `${rawUrl}${separator}v=${cacheBuster}`;
            await fetch(freshUrl, { cache: 'reload' }).catch(() => fetch(rawUrl, { cache: 'reload' }));
        } catch (e) {
            // Abaikan error per file agar game tetap bisa masuk jika 1 asset tidak ada
        } finally {
            loaded++;
            showLoginLoading(`Mengunduh asset (${loaded}/${total})...`);
        }
    };

    await Promise.all(urls.map(downloadOne));
    showLoginLoading("Semua asset siap! Memasuki permainan...");
}

window.handleLogin = async function(event) {
    if (event && event.preventDefault) event.preventDefault();
    hideLoginError();

    const userInput = document.getElementById('loginUsername');
    const passInput = document.getElementById('loginPassword');
    const downloadCheckbox = document.getElementById('downloadAssetsFirst');

    const username = userInput ? userInput.value.trim() : '';
    const password = passInput ? passInput.value.trim() : '';
    const shouldDownloadAssets = !!(downloadCheckbox && downloadCheckbox.checked);

    if (!username || !password) {
        showLoginError("Nama dan Password wajib diisi!");
        return;
    }

    showLoginLoading("Memeriksa data akun...");

    try {
        if (typeof window.verifyUserFromDatabase !== 'function') {
            hideLoginLoading();
            showLoginError("Sistem game belum siap. Coba muat ulang halaman.");
            return;
        }

        const matchedUser = await window.verifyUserFromDatabase(username, password);
        if (!matchedUser) {
            hideLoginLoading();
            showLoginError("Nama atau Password salah!");
            return;
        }

        saveCredentialsIfChecked(username, password);
        forceFullscreenAndLandscape();

        // Jika dicentang, download semua asset dulu (termasuk cek update) sebelum masuk game
        if (shouldDownloadAssets) {
            await downloadAllAssetsBeforeEnter();
        }

        hideLoginLoading();

        if (typeof window.onLoginSuccess === 'function') {
            window.onLoginSuccess(matchedUser);
        }
    } catch (err) {
        hideLoginLoading();
        showLoginError("Gagal menghubungkan ke server. Periksa koneksi internet.");
    }
};

window.handleLogout = function() {
    if (typeof window.cleanupOnLogout === 'function') {
        window.cleanupOnLogout();
    }

    document.body.classList.remove('game-active');
    const gameContainer = document.getElementById('gameContainer');
    const loginScreen = document.getElementById('loginScreen');
    if (gameContainer) gameContainer.classList.add('hidden');
    if (loginScreen) loginScreen.classList.remove('hidden');

    hideLoginLoading();
    hideLoginError();
};

window.addEventListener('DOMContentLoaded', () => {
    renderLoginScreen();
    loadSavedCredentials();
});
