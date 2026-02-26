/* ============================================
   HAWDAJ GAME — Main App Controller
   ============================================ */

const HawdajApp = (() => {
    let currentScreen = 'splash-screen';
    let toastTimeout = null;

    function init() {
        // Force landscape orientation in WebView
        try {
            if (screen.orientation && screen.orientation.lock) {
                screen.orientation.lock('landscape').catch(() => { });
            }
        } catch (e) { }

        // Load data
        // Ensure data is loaded, if not present in memory, load from storage
        if (!HawdajData.get()) {
            HawdajData.load();
        }
        const data = HawdajData.get(); // Get the loaded data

        // Setup Firebase Listeners
        const initFirebaseListeners = () => {
            if (window.HawdajFirebase) {
                window.HawdajFirebase.listenToGlobalData((d) => {
                    HawdajData.loadGlobalData(d);
                });
                window.HawdajFirebase.listenToLeaderboard((lb) => {
                    HawdajData.loadLeaderboardData(lb);
                });
            }
        };

        if (window.HawdajFirebase && window.HawdajFirebase.isReady) {
            initFirebaseListeners();
        } else {
            window.addEventListener('HawdajFirebaseReady', initFirebaseListeners);
        }

        // Initialize modules
        // HawdajAudio doesn't need init called

        // Apply theme
        document.body.className = data.theme || 'ramadan';

        // Init effects
        HawdajEffects.init();

        // Setup splash stars
        createSplashStars();

        // Event listeners
        setupNavigation();
        setupSplash();
        setupMainMenu();
        setupQuizCategory();
        setupQuizGame();
        setupPuzzle();
        setupMap();
        setupLeaderboard();
        setupAdmin();
        setupNameModal();

        // Check if player has name
        if (data.player.name) {
            updatePlayerDisplay();
        }

        // Apply dev UI settings
        applyGlobalDevSettings();

        // Periodic floating stars in Ramadan theme
        if (data.theme === 'ramadan') {
            setInterval(() => HawdajEffects.floatingStars(3), 3000);
        }
    }

    // ── Global Customizations ──
    function applyGlobalDevSettings() {
        const data = HawdajData.get();
        if (!data || !data.devSettings || !data.devSettings.icons) return;
        const icons = data.devSettings.icons;

        if (icons.ui_settings) document.getElementById('menu-settings-btn').innerHTML = `<img src="${icons.ui_settings}" style="width:70%; height:70%; object-fit:contain;">`;
        if (icons.ui_leaderboard) document.getElementById('menu-lb-btn').innerHTML = `<img src="${icons.ui_leaderboard}" style="width:70%; height:70%; object-fit:contain;">`;
        if (icons.ui_store) document.getElementById('menu-store-btn').innerHTML = `<img src="${icons.ui_store}" style="width:70%; height:70%; object-fit:contain;">`;

        if (icons.bg_store) {
            const storeScreen = document.getElementById('store-screen');
            if (storeScreen) {
                storeScreen.style.backgroundImage = `url(${icons.bg_store})`;
                storeScreen.style.backgroundSize = 'cover';
                storeScreen.style.backgroundPosition = 'center';
            }
        }

        if (icons && icons.ui_currency) {
            document.querySelectorAll('.coin-icon, .star').forEach(el => {
                el.innerHTML = `<img src="${icons.ui_currency}" style="width:100%; height:100%; object-fit:contain; border-radius:50%;">`;
                el.style.background = 'transparent';
                el.style.boxShadow = 'none';
                el.style.border = 'none';
            });
            document.querySelectorAll('#menu-total-score .coin-icon, #store-screen .coin-icon').forEach(el => {
                el.style.width = '30px';
                el.style.height = '30px';
                el.style.padding = '0';
            });
        }

        const azzamImg = document.getElementById('menu-azzam');
        const jadelImg = document.getElementById('menu-jadel');
        if (azzamImg) azzamImg.src = HawdajData.getCharacterPose('azzam', 'idle') || 'assets/char/azzam.jpeg';
        if (jadelImg) jadelImg.src = HawdajData.getCharacterPose('jadel', 'idle') || 'assets/char/El jadel.jpeg';

        const splashAzzam = document.getElementById('splash-azzam');
        const splashJadel = document.getElementById('splash-jadel');
        if (splashAzzam) splashAzzam.src = HawdajData.getCharacterPose('azzam', 'welcome') || HawdajData.getCharacterPose('azzam', 'idle') || 'assets/char/azzam.jpeg';
        if (splashJadel) splashJadel.src = HawdajData.getCharacterPose('jadel', 'welcome') || HawdajData.getCharacterPose('jadel', 'idle') || 'assets/char/El jadel.jpeg';

        updatePlayerDisplay();
    }

    // Refresh when firebase data updates
    window.addEventListener('HawdajDataUpdated', () => {
        applyGlobalDevSettings();
        refreshNameModalEmojis();
    });

    // ── Navigation ──
    function navigate(screenId) {
        const oldScreen = document.getElementById(currentScreen);
        const newScreen = document.getElementById(screenId);
        if (!newScreen || screenId === currentScreen) return;

        if (oldScreen) {
            oldScreen.classList.remove('active');
            oldScreen.classList.add('exiting');
            setTimeout(() => oldScreen.classList.remove('exiting'), 400);
        }

        setTimeout(() => {
            newScreen.classList.add('active');
            currentScreen = screenId;
            HawdajAudio.SFX.whoosh();

            // Trigger screen-specific inits
            if (screenId === 'main-menu') {
                updatePlayerDisplay();
                renderHomeCompetitions();
                HawdajEffects.floatingStars(10);
            }
            if (screenId === 'leaderboard') LeaderboardManager.init();
            if (screenId === 'puzzle-select') PuzzleGame.renderPuzzleList();
            if (screenId === 'map-game') MapGame.init();
        }, 150);
    }

    // ── Toast ──
    function showToast(msg, type = 'info') {
        const toast = document.getElementById('toast');
        if (!toast) return;
        toast.textContent = msg;
        toast.className = `toast ${type} show`;
        clearTimeout(toastTimeout);
        toastTimeout = setTimeout(() => {
            toast.classList.remove('show');
        }, 2800);
    }

    // ── Splash Screen ──
    function createSplashStars() {
        const container = document.getElementById('splash-stars');
        if (!container) return;
        for (let i = 0; i < 30; i++) {
            const star = document.createElement('div');
            star.className = 'splash-star';
            star.style.cssText = `
        left:${Math.random() * 100}%;
        top:${Math.random() * 100}%;
        animation-delay:${Math.random() * 3}s;
        animation-duration:${2 + Math.random() * 3}s;
      `;
            container.appendChild(star);
        }
    }

    function setupSplash() {
        document.getElementById('splash-play-btn')?.addEventListener('click', () => {
            HawdajAudio.SFX.tap();

            const data = HawdajData.get();
            if (!data.player.name) {
                // Show name modal
                document.getElementById('name-modal').classList.add('active');
                HawdajAudio.playCharacter('azzam', 'welcome');
            } else {
                navigate('main-menu');
            }
        });
    }

    function refreshNameModalEmojis() {
        const data = HawdajData.get();
        const picker = document.getElementById('emoji-picker');
        if (!picker) return;

        // If developer added custom avatars, replace emojis
        if (data.devSettings && data.devSettings.avatars && Object.keys(data.devSettings.avatars).length > 0) {
            picker.innerHTML = '';
            for (let i = 0; i < 8; i++) {
                if (data.devSettings.avatars[i]) {
                    const btn = document.createElement('button');
                    btn.className = 'emoji-option' + (picker.children.length === 0 ? ' selected' : '');
                    btn.dataset.emoji = 'avatar_' + i;
                    btn.innerHTML = `<img src="${data.devSettings.avatars[i]}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;">`;
                    picker.appendChild(btn);
                }
            }
            // Re-apply listeners
            document.querySelectorAll('#emoji-picker .emoji-option').forEach(btn => {
                btn.addEventListener('click', () => {
                    document.querySelectorAll('#emoji-picker .emoji-option').forEach(b => b.classList.remove('selected'));
                    btn.classList.add('selected');
                    HawdajAudio.SFX.tap();
                });
            });
        }
    }

    // ── Name Modal ──
    function setupNameModal() {
        refreshNameModalEmojis();

        // Emoji picker logic
        document.querySelectorAll('#emoji-picker .emoji-option').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('#emoji-picker .emoji-option').forEach(b => b.classList.remove('selected'));
                btn.classList.add('selected');
                HawdajAudio.SFX.tap();
            });
        });

        // Save name
        document.getElementById('save-name-btn')?.addEventListener('click', () => {
            const name = document.getElementById('player-name-input')?.value.trim();
            if (!name) {
                showToast('اكتب اسمك أولاً', 'error');
                return;
            }

            const emoji = document.querySelector('#emoji-picker .emoji-option.selected')?.dataset.emoji || '⭐';
            const data = HawdajData.get();
            data.player.name = name;
            data.player.emoji = emoji;
            HawdajData.save();
            HawdajData.updateLeaderboard();

            document.getElementById('name-modal').classList.remove('active');
            HawdajAudio.SFX.victory();
            navigate('main-menu');

            setTimeout(() => {
                HawdajEffects.confetti(window.innerWidth / 2, window.innerHeight / 2);
                showToast(`أهلاً ${emoji} ${name}!`, 'success');
            }, 500);
        });
    }

    function updatePlayerDisplay() {
        const data = HawdajData.get();
        const totalScoreEl = document.getElementById('total-score-val');
        const nameEl = document.getElementById('player-name-display');
        if (totalScoreEl) totalScoreEl.textContent = data.player.totalScore;
        if (nameEl) nameEl.innerHTML = data.player.name ? `${HawdajData.getAvatarHTML(data.player.emoji, 20)} ${data.player.name}` : '';
    }

    function renderHomeCompetitions() {
        const data = HawdajData.get();
        const banner = document.getElementById('home-competitions-banner');
        const listContainer = document.getElementById('home-competitions-list');
        if (!banner || !listContainer) return;

        const now = new Date();
        const activeComps = data.competitions.filter(c => c.active && new Date(c.endDate) > now);

        if (activeComps.length === 0) {
            banner.style.display = 'none';
            return;
        }

        banner.style.display = 'block';
        listContainer.innerHTML = '';

        activeComps.forEach((c, idx) => {
            const item = document.createElement('div');
            item.style.cssText = `
                background: rgba(255,255,255,0.9);
                border-radius: 12px;
                padding: 12px;
                display: flex;
                flex-direction: column;
                gap: 4px;
                box-shadow: 0 2px 8px rgba(0,0,0,0.05);
                animation: slideUp 0.3s ease-out ${idx * 0.1}s both;
            `;
            item.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center;">
                    <span style="font-weight:900; color:var(--text-primary); font-size:1rem;">${c.name}</span>
                    <span style="font-size:var(--fs-xs); color:var(--text-secondary); background:rgba(0,0,0,0.05); padding:2px 8px; border-radius:12px;">نهاية: ${new Date(c.endDate).toLocaleDateString('ar-EG')}</span>
                </div>
                <div style="font-size:var(--fs-sm); color:var(--accent-primary); font-weight:700;">🎁 ${c.prize}</div>
                ${c.description ? `<div style="font-size:var(--fs-xs); color:var(--text-secondary);">${c.description}</div>` : ''}
            `;
            listContainer.appendChild(item);
        });
    }

    // ── Main Menu ──
    function setupMainMenu() {
        // Game cards
        document.querySelectorAll('.menu-game-card').forEach(card => {
            card.addEventListener('click', () => {
                const game = card.dataset.game;
                HawdajAudio.SFX.tap();

                const rect = card.getBoundingClientRect();
                HawdajEffects.sparkle(rect.left + rect.width / 2, rect.top + rect.height / 2, 8);

                const proceed = () => {
                    switch (game) {
                        case 'quiz': navigate('quiz-category'); break;
                        case 'puzzle': navigate('puzzle-select'); break;
                        case 'map': navigate('map-game'); break;
                    }
                };

                let playedBefore = sessionStorage.getItem(`dialogue_${game}`);
                if (!playedBefore && window.HawdajDialogue) {
                    sessionStorage.setItem(`dialogue_${game}`, 'true');
                    let sequence = [];
                    const data = HawdajData.get();
                    let audio = data?.devSettings?.audio;

                    if (game === 'quiz') {
                        sequence.push({ character: 'azzam', pose: 'happy', text: 'أهلاً بك في تحديات الأسئلة! هل أنت مستعد؟', audio: audio ? audio['azzam_welcome'] : null });
                        sequence.push({ character: 'jadel', pose: 'happy', text: 'هيا نختبر معلوماتك الممتعة يا بطل!', audio: audio ? audio['jadel_welcome'] : null });
                    } else if (game === 'puzzle') {
                        sequence.push({ character: 'jadel', pose: 'thinking', text: 'أمامنا بازل رائع لمعالم المملكة، دعنا نجمعها!', audio: audio ? audio['jadel_welcome'] : null });
                        sequence.push({ character: 'azzam', pose: 'idle', text: 'جاهز للتحدي؟ انطلق!', audio: audio ? audio['azzam_cheer'] : null });
                    } else if (game === 'map') {
                        sequence.push({ character: 'azzam', pose: 'happy', text: 'رحلة رائعة ومشوقة حول مناطق السعودية بانتظارنا!', audio: audio ? audio['azzam_welcome'] : null });
                    }

                    if (sequence.length > 0) {
                        return HawdajDialogue.play(sequence, proceed);
                    }
                }

                proceed();
            });
        });

        // Bottom buttons
        document.getElementById('btn-leaderboard')?.addEventListener('click', () => {
            HawdajAudio.SFX.tap();
            navigate('leaderboard');
        });

        document.getElementById('btn-store')?.addEventListener('click', () => {
            HawdajAudio.SFX.tap();
            navigate('store-screen');
            renderStore();
        });

        document.getElementById('btn-daily')?.addEventListener('click', () => {
            HawdajAudio.SFX.tap();
            showToast('🎯 تحدي اليوم قريباً!', 'info');
        });

        // Admin gear
        document.getElementById('btn-admin')?.addEventListener('click', () => {
            HawdajAudio.SFX.tap();
            navigate('admin-login');
        });
    }

    // ── Quiz Category ──
    function setupQuizCategory() {
        // General quiz
        document.querySelector('[data-cat="general"]')?.addEventListener('click', () => {
            HawdajAudio.SFX.tap();
            QuizGame.startGame('general');
        });

        // Episode quiz - show episodes list
        document.querySelector('[data-cat="episodes"]')?.addEventListener('click', () => {
            HawdajAudio.SFX.tap();
            document.getElementById('quiz-cat-list').classList.add('hidden');
            document.getElementById('episodes-list').classList.remove('hidden');
            renderEpisodesList();
        });

        // Back to categories
        document.getElementById('back-to-cats')?.addEventListener('click', () => {
            HawdajAudio.SFX.tap();
            document.getElementById('quiz-cat-list').classList.remove('hidden');
            document.getElementById('episodes-list').classList.add('hidden');
        });
    }

    function renderEpisodesList() {
        const chapters = {
            1: { container: 'ch1-episodes', episodes: [1, 2, 3, 4, 5] },
            2: { container: 'ch2-episodes', episodes: [6, 7, 8, 9, 10] },
            3: { container: 'ch3-episodes', episodes: [11, 12, 13, 14, 15] },
            4: { container: 'ch4-episodes', episodes: [16, 17, 18, 19, 20] }
        };

        const data = HawdajData.get();
        Object.values(chapters).forEach(ch => {
            const grid = document.getElementById(ch.container);
            if (!grid) return;
            grid.innerHTML = '';
            ch.episodes.forEach(ep => {
                const card = document.createElement('button');
                card.className = 'episode-card';
                const qCount = (data.quizEpisodes[ep] || []).length;
                card.innerHTML = `
          <span class="ep-num">${ep}</span>
          <span class="ep-name">${HawdajData.EPISODE_NAMES[ep]}</span>
          <span class="ep-count">${qCount} أسئلة</span>
        `;
                card.addEventListener('click', () => {
                    HawdajAudio.SFX.tap();
                    if (qCount === 0) {
                        showToast('لا توجد أسئلة لهذه الحلقة بعد', 'info');
                        return;
                    }
                    QuizGame.startGame('episode', ep);
                });
                grid.appendChild(card);
            });
        });
    }

    // ── Quiz Game ──
    function setupQuizGame() {
        // Options click
        document.getElementById('quiz-options')?.addEventListener('click', (e) => {
            const btn = e.target.closest('.quiz-option');
            if (!btn || btn.classList.contains('disabled')) return;
            QuizGame.selectAnswer(parseInt(btn.dataset.idx));
        });

        // Lifelines
        document.getElementById('lifeline-5050')?.addEventListener('click', () => QuizGame.useFiftyFifty());
        document.getElementById('lifeline-skip')?.addEventListener('click', () => QuizGame.useSkip());
        document.getElementById('lifeline-hint')?.addEventListener('click', () => QuizGame.useHint());

        // Results
        document.getElementById('quiz-retry')?.addEventListener('click', () => {
            HawdajAudio.SFX.tap();
            navigate('quiz-category');
        });
        document.getElementById('quiz-home')?.addEventListener('click', () => {
            HawdajAudio.SFX.tap();
            navigate('main-menu');
        });
    }

    // ── Puzzle ──
    function setupPuzzle() {
        // Difficulty
        document.querySelectorAll('.difficulty-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.difficulty-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                HawdajAudio.SFX.tap();
            });
        });

        // Shuffle
        document.getElementById('puzzle-shuffle')?.addEventListener('click', () => {
            PuzzleGame.shuffleBoard();
        });
    }

    // ── Map ──
    function setupMap() {
        document.getElementById('close-region')?.addEventListener('click', () => {
            // Find which region was being viewed from the modal
            const regionName = document.getElementById('region-name')?.textContent;
            const data = HawdajData.get();
            let regionId = null;
            for (const [id, region] of Object.entries(data.regions)) {
                if (region.name === regionName) {
                    regionId = id;
                    break;
                }
            }
            MapGame.closeRegionModal(regionId);
            HawdajAudio.SFX.tap();
        });
    }

    // ── Leaderboard ──
    function setupLeaderboard() {
        // Handled by LeaderboardManager.init()
    }

    // ── Admin ──
    function setupAdmin() {
        AdminPanel.init();

        // Login
        document.getElementById('admin-login-btn')?.addEventListener('click', () => AdminPanel.login());
        document.getElementById('admin-password')?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') AdminPanel.login();
        });

        // Logout
        document.getElementById('admin-logout')?.addEventListener('click', () => AdminPanel.logout());

        // Add question buttons
        document.getElementById('add-general-q')?.addEventListener('click', () => AdminPanel.openAddQuestion('general'));
        document.getElementById('add-episode-q')?.addEventListener('click', () => {
            const ep = parseInt(document.getElementById('episode-select')?.value);
            if (ep) AdminPanel.openAddQuestion(ep);
        });

        // Save question
        document.getElementById('save-question')?.addEventListener('click', () => AdminPanel.saveQuestion());

        // Puzzle management
        document.getElementById('add-puzzle-btn')?.addEventListener('click', () => AdminPanel.addPuzzle());

        // Puzzle image upload
        document.getElementById('puzzle-img-upload')?.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (ev) => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    const maxSize = 600; // Larger for puzzle quality
                    let w = img.width, h = img.height;
                    if (w > maxSize || h > maxSize) {
                        if (w > h) { h = (h / w) * maxSize; w = maxSize; }
                        else { w = (w / h) * maxSize; h = maxSize; }
                    }
                    canvas.width = w;
                    canvas.height = h;
                    canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                    const base64 = canvas.toDataURL('image/jpeg', 0.75);
                    document.getElementById('puzzle-img-data').value = base64;
                    document.getElementById('puzzle-img-preview').src = base64;
                    document.getElementById('puzzle-img-preview').style.display = 'block';
                    document.getElementById('puzzle-img-clear').style.display = 'inline-flex';
                };
                img.src = ev.target.result;
            };
            reader.readAsDataURL(file);
            e.target.value = '';
        });

        // Map management
        document.getElementById('save-region-facts')?.addEventListener('click', () => AdminPanel.saveRegionFacts());
        document.getElementById('add-region-q')?.addEventListener('click', () => AdminPanel.addRegionQuestion());

        // Clothing image upload
        document.getElementById('region-clothing-upload')?.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (ev) => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    const maxSize = 300;
                    let w = img.width, h = img.height;
                    if (w > maxSize || h > maxSize) {
                        if (w > h) { h = (h / w) * maxSize; w = maxSize; }
                        else { w = (w / h) * maxSize; h = maxSize; }
                    }
                    canvas.width = w;
                    canvas.height = h;
                    canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                    const base64 = canvas.toDataURL('image/jpeg', 0.7);
                    document.getElementById('region-clothing-img').value = base64;
                    document.getElementById('region-clothing-preview').src = base64;
                    document.getElementById('region-clothing-preview').style.display = 'block';
                    document.getElementById('region-clothing-clear').style.display = 'inline-flex';
                };
                img.src = ev.target.result;
            };
            reader.readAsDataURL(file);
            e.target.value = '';
        });

        // Theme switch
        document.getElementById('theme-switch')?.addEventListener('click', () => AdminPanel.toggleTheme());

        // Points
        document.getElementById('save-points')?.addEventListener('click', () => AdminPanel.savePoints());

        // Competitions
        document.getElementById('create-comp')?.addEventListener('click', () => AdminPanel.createCompetition());

        // Import/Export
        document.getElementById('import-json-btn')?.addEventListener('click', () => AdminPanel.importJSON());
        document.getElementById('export-json-btn')?.addEventListener('click', () => AdminPanel.exportJSON());

        // Settings Panel
        document.getElementById('change-password')?.addEventListener('click', () => AdminPanel.changePassword());
        document.getElementById('reset-data')?.addEventListener('click', () => AdminPanel.resetData());

        // Store & Dev
        document.getElementById('add-store-item')?.addEventListener('click', () => {
            if (AdminPanel.addStoreItem) AdminPanel.addStoreItem();
        });
        document.getElementById('save-dev-settings')?.addEventListener('click', () => {
            if (AdminPanel.saveDevSettings) AdminPanel.saveDevSettings();
        });
    }

    // ── Store Logic ──
    window.renderStore = function () {
        const data = HawdajData.get();
        document.getElementById('store-score-val').textContent = data.player.totalScore || 0;
        const grid = document.getElementById('store-items-grid');
        grid.innerHTML = '';

        if (!data.storeItems || data.storeItems.length === 0) return;

        data.storeItems.forEach(item => {
            let limitText = '';
            let isOwned = false;

            if (item.type !== 'powerup') {
                isOwned = data.player.inventory && data.player.inventory.includes(item.id);
            }

            const canBuy = (data.player.totalScore >= item.price) && !isOwned;

            const isFeatured = item.type === 'map' || item.id === 'map_game';

            const card = document.createElement('div');
            card.className = `store-card ${isFeatured ? 'featured' : ''}`;

            card.innerHTML = `
                <div class="store-card-icon">${HawdajData.getAvatarHTML(item.icon, isFeatured ? 80 : 60)}</div>
                <div class="store-card-content" style="display:flex; flex-direction:column; flex:1;">
                    <div class="store-card-title">${item.name}</div>
                    <div class="store-card-desc">${item.desc}</div>
                    <div class="store-card-price">${HawdajData.getCurrencyHTML(16)} ${item.price}</div>
                </div>
                <button class="store-buy-btn ${isOwned ? 'owned' : ''}" 
                    ${(!canBuy || isOwned) ? 'disabled' : ''}
                    onclick="buyStoreItem('${item.id}')">
                    ${isOwned ? '✓ تمتلكه' : 'شراء'}
                </button>
            `;
            grid.appendChild(card);
        });
    }

    window.buyStoreItem = function (itemId) {
        const data = HawdajData.get();
        const item = data.storeItems.find(i => i.id === itemId);
        if (!item) return;

        if (data.player.totalScore < item.price) {
            HawdajApp.showToast('عذراً، نقاطك لا تكفي', 'warning');
            return;
        }

        // Deduct score
        data.player.totalScore -= item.price;

        if (item.type === 'powerup') {
            if (!data.player.powerups) data.player.powerups = {};
            data.player.powerups[item.powerupType] = (data.player.powerups[item.powerupType] || 0) + 1;
            HawdajApp.showToast(`تم شراء ${item.name} بنجاح!`, 'success');
        } else {
            if (!data.player.inventory) data.player.inventory = [];
            data.player.inventory.push(item.id);
            HawdajApp.showToast(`تم شراء ${item.name} وإضافته لمجموعتك!`, 'success');
        }

        HawdajAudio.SFX.correct();
        HawdajEffects.sparkle(window.innerWidth / 2, window.innerHeight / 2, 15);
        HawdajData.save();
        renderStore(); // Refresh store UI
    }

    // ── Back Navigation ──
    function setupNavigation() {
        document.querySelectorAll('.back-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const target = btn.dataset.back;
                if (target) {
                    // Cleanup running games
                    QuizGame.cleanup();
                    PuzzleGame.cleanup();

                    HawdajAudio.SFX.tap();
                    navigate(target);

                    // Reset episodes view if going back to quiz-category
                    if (target === 'quiz-category') {
                        document.getElementById('quiz-cat-list')?.classList.remove('hidden');
                        document.getElementById('episodes-list')?.classList.add('hidden');
                    }
                }
            });
        });

        // Close modals on overlay click
        document.querySelectorAll('.modal-overlay').forEach(overlay => {
            overlay.addEventListener('click', (e) => {
                if (e.target === overlay) {
                    overlay.classList.remove('active');
                }
            });
        });
    }

    // Initialize when DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    return { navigate, showToast };
})();
