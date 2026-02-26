/* ============================================
   HAWDAJ GAME — Admin Panel Logic
   ============================================ */

const AdminPanel = (() => {
    let isLoggedIn = false;
    let editingQuestion = null;
    let editingCategory = null;

    function init() {
        setupTabs();
        setupQuestionModal();
        setupUserManagement();
    }

    function setupTabs() {
        document.querySelectorAll('#admin-tabs .tab').forEach(tab => {
            tab.addEventListener('click', () => {
                document.querySelectorAll('#admin-tabs .tab').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                const section = tab.dataset.adminTab;
                document.querySelectorAll('.admin-section').forEach(s => s.classList.remove('active'));
                const target = document.querySelector(`[data-admin-section="${section}"]`);
                if (target) target.classList.add('active');

                // Refresh content
                if (section === 'quiz') refreshQuizAdmin();
                if (section === 'puzzle') refreshPuzzleAdmin();
                if (section === 'map') refreshMapAdmin();
                if (section === 'competitions') refreshCompAdmin();
                if (section === 'points') loadPointsConfig();
                if (section === 'store') refreshStoreAdmin();
                if (section === 'dev') loadDevSettings();
                if (section === 'users') renderUsers();

                HawdajAudio.SFX.tap();
            });
        });
    }

    function login() {
        const pw = document.getElementById('admin-password').value;
        const data = HawdajData.get();

        if (pw === data.adminPassword) {
            isLoggedIn = true;
            HawdajApp.navigate('admin-panel');
            HawdajAudio.SFX.correct();
            refreshQuizAdmin();
            loadPointsConfig();
            populateEpisodeSelect();
            populateRegionSelect();
            updateThemeUI();
        } else {
            HawdajAudio.SFX.wrong();
            HawdajApp.showToast('كلمة المرور خاطئة', 'error');
            HawdajEffects.shake('.admin-login-card');
        }
        document.getElementById('admin-password').value = '';
    }

    function logout() {
        isLoggedIn = false;
        HawdajApp.navigate('main-menu');
        HawdajAudio.SFX.tap();
    }

    // ── Quiz Management ──
    function populateEpisodeSelect() {
        const select = document.getElementById('episode-select');
        if (!select) return;
        select.innerHTML = '';
        for (let ep = 1; ep <= 20; ep++) {
            const opt = document.createElement('option');
            opt.value = ep;
            opt.textContent = `حلقة ${ep}: ${HawdajData.EPISODE_NAMES[ep]}`;
            select.appendChild(opt);
        }
        select.addEventListener('change', () => refreshEpisodeQuestions());
        refreshEpisodeQuestions();
    }

    function refreshQuizAdmin() {
        const data = HawdajData.get();
        const list = document.getElementById('general-q-list');
        if (!list) return;

        list.innerHTML = '';
        data.quizGeneral.forEach((q, i) => {
            list.appendChild(createQuestionItem(q, 'general', i, data.quizGeneral.length));
        });

        if (data.quizGeneral.length === 0) {
            list.innerHTML = '<p style="text-align:center;color:var(--text-secondary);padding:20px;">لا توجد أسئلة</p>';
        }
    }

    function refreshEpisodeQuestions() {
        const ep = parseInt(document.getElementById('episode-select')?.value);
        if (!ep) return;

        const data = HawdajData.get();
        const questions = data.quizEpisodes[ep] || [];
        const list = document.getElementById('episode-q-list');
        if (!list) return;

        list.innerHTML = '';
        questions.forEach((q, i) => {
            list.appendChild(createQuestionItem(q, ep, i, questions.length));
        });

        if (questions.length === 0) {
            list.innerHTML = '<p style="text-align:center;color:var(--text-secondary);padding:20px;">لا توجد أسئلة لهذه الحلقة</p>';
        }
    }

    function createQuestionItem(q, category, index, totalCount) {
        const item = document.createElement('div');
        item.className = 'question-item';
        item.innerHTML = `
      <span class="q-text"><strong style="color:var(--accent-primary);margin-left:4px;">${index + 1}.</strong> ${q.question}</span>
      <div class="q-actions">
        <button class="q-action-btn move-up" title="رفع ⬆" style="background:rgba(46,204,113,0.2);color:#2ecc71;${index === 0 ? 'opacity:0.3;pointer-events:none;' : ''}">⬆</button>
        <button class="q-action-btn move-down" title="نزول ⬇" style="background:rgba(52,152,219,0.2);color:#3498db;${index === totalCount - 1 ? 'opacity:0.3;pointer-events:none;' : ''}">⬇</button>
        <button class="q-action-btn edit" data-id="${q.id}" title="تعديل">✏️</button>
        <button class="q-action-btn delete" data-id="${q.id}" title="حذف">🗑️</button>
      </div>
    `;

        item.querySelector('.move-up').addEventListener('click', () => {
            moveQuestion(category, q.id, -1);
        });

        item.querySelector('.move-down').addEventListener('click', () => {
            moveQuestion(category, q.id, 1);
        });

        item.querySelector('.edit').addEventListener('click', () => {
            openEditQuestion(q, category);
        });

        item.querySelector('.delete').addEventListener('click', () => {
            if (confirm('هل تريد حذف هذا السؤال؟')) {
                HawdajData.deleteQuestion(category, q.id);
                if (category === 'general') refreshQuizAdmin();
                else refreshEpisodeQuestions();
                HawdajAudio.SFX.tap();
                HawdajApp.showToast('تم الحذف', 'info');
            }
        });

        return item;
    }

    function moveQuestion(category, questionId, direction) {
        const data = HawdajData.get();
        let arr;
        if (category === 'general') {
            arr = data.quizGeneral;
        } else {
            arr = data.quizEpisodes[category] || [];
        }

        const idx = arr.findIndex(q => q.id === questionId);
        const newIdx = idx + direction;
        if (idx < 0 || newIdx < 0 || newIdx >= arr.length) return;

        [arr[idx], arr[newIdx]] = [arr[newIdx], arr[idx]];
        HawdajData.save();

        if (category === 'general') refreshQuizAdmin();
        else refreshEpisodeQuestions();
        HawdajAudio.SFX.tap();
    }

    // ── Question Modal ──
    function setupQuestionModal() {
        // Cancel
        document.getElementById('cancel-question')?.addEventListener('click', () => {
            document.getElementById('question-modal').classList.remove('active');
        });

        // Image upload handler
        document.getElementById('q-image-upload')?.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;

            // Compress image to keep localStorage manageable
            const reader = new FileReader();
            reader.onload = (ev) => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    const maxSize = 400;
                    let w = img.width, h = img.height;
                    if (w > maxSize || h > maxSize) {
                        if (w > h) { h = (h / w) * maxSize; w = maxSize; }
                        else { w = (w / h) * maxSize; h = maxSize; }
                    }
                    canvas.width = w;
                    canvas.height = h;
                    canvas.getContext('2d').drawImage(img, 0, 0, w, h);
                    const base64 = canvas.toDataURL('image/jpeg', 0.7);
                    document.getElementById('q-image').value = base64;
                    document.getElementById('q-image-preview').src = base64;
                    document.getElementById('q-image-preview').style.display = 'block';
                    document.getElementById('q-image-clear').style.display = 'inline-flex';
                };
                img.src = ev.target.result;
            };
            reader.readAsDataURL(file);
            e.target.value = ''; // Reset file input
        });

        // Correct option selector
        document.querySelectorAll('#correct-select .correct-opt').forEach(opt => {
            opt.addEventListener('click', () => {
                document.querySelectorAll('#correct-select .correct-opt').forEach(o => o.classList.remove('selected'));
                opt.classList.add('selected');
            });
        });
    }

    function openAddQuestion(category) {
        editingQuestion = null;
        editingCategory = category;
        document.getElementById('q-modal-title').textContent = 'إضافة سؤال';

        // Clear form
        document.getElementById('q-text').value = '';
        document.getElementById('q-image').value = '';
        document.getElementById('q-hint').value = '';
        document.getElementById('q-image-preview').style.display = 'none';
        document.getElementById('q-image-clear').style.display = 'none';
        for (let i = 0; i < 4; i++) document.getElementById(`q-opt-${i}`).value = '';
        document.querySelectorAll('#correct-select .correct-opt').forEach((o, i) =>
            o.classList.toggle('selected', i === 0));

        document.getElementById('question-modal').classList.add('active');
    }

    function openEditQuestion(q, category) {
        editingQuestion = q;
        editingCategory = category;
        document.getElementById('q-modal-title').textContent = 'تعديل سؤال';

        document.getElementById('q-text').value = q.question;
        document.getElementById('q-image').value = q.image || '';
        document.getElementById('q-hint').value = q.hint || '';

        // Show existing image if any
        if (q.image) {
            document.getElementById('q-image-preview').src = q.image;
            document.getElementById('q-image-preview').style.display = 'block';
            document.getElementById('q-image-clear').style.display = 'inline-flex';
        } else {
            document.getElementById('q-image-preview').style.display = 'none';
            document.getElementById('q-image-clear').style.display = 'none';
        }

        q.options.forEach((opt, i) => {
            document.getElementById(`q-opt-${i}`).value = opt;
        });
        document.querySelectorAll('#correct-select .correct-opt').forEach((o, i) =>
            o.classList.toggle('selected', i === q.correct));

        document.getElementById('question-modal').classList.add('active');
    }

    function saveQuestion() {
        const question = document.getElementById('q-text').value.trim();
        if (!question) {
            HawdajApp.showToast('اكتب السؤال أولاً', 'error');
            return;
        }

        const options = [];
        for (let i = 0; i < 4; i++) {
            const val = document.getElementById(`q-opt-${i}`).value.trim();
            if (!val) {
                HawdajApp.showToast('اكتب جميع الخيارات', 'error');
                return;
            }
            options.push(val);
        }

        const correctEl = document.querySelector('#correct-select .correct-opt.selected');
        const correct = correctEl ? parseInt(correctEl.dataset.correct) : 0;

        const qObj = {
            question,
            options,
            correct,
            image: document.getElementById('q-image').value.trim(),
            hint: document.getElementById('q-hint').value.trim()
        };

        if (editingQuestion) {
            // Update existing
            qObj.id = editingQuestion.id;
            const data = HawdajData.get();
            if (editingCategory === 'general') {
                const idx = data.quizGeneral.findIndex(q => q.id === qObj.id);
                if (idx >= 0) data.quizGeneral[idx] = qObj;
            } else {
                const ep = editingCategory;
                const idx = (data.quizEpisodes[ep] || []).findIndex(q => q.id === qObj.id);
                if (idx >= 0) data.quizEpisodes[ep][idx] = qObj;
            }
            HawdajData.save();
        } else {
            HawdajData.addQuestion(editingCategory, qObj);
        }

        document.getElementById('question-modal').classList.remove('active');
        if (editingCategory === 'general') refreshQuizAdmin();
        else refreshEpisodeQuestions();
        HawdajAudio.SFX.correct();
        HawdajApp.showToast('تم الحفظ ✓', 'success');
    }

    // ── Puzzle Management ──
    function addPuzzle() {
        const name = document.getElementById('puzzle-name-input')?.value.trim();
        const image = document.getElementById('puzzle-img-data')?.value;
        const editId = document.getElementById('puzzle-edit-id')?.value;

        if (!name) {
            HawdajApp.showToast('اكتب اسم المعلم', 'error');
            return;
        }

        const data = HawdajData.get();

        if (editId) {
            // Edit existing
            const puzzle = data.puzzles.find(p => p.id === editId);
            if (puzzle) {
                puzzle.name = name;
                if (image) puzzle.image = image;
            }
            HawdajData.save();
            HawdajApp.showToast('تم تعديل البازل ✓', 'success');
        } else {
            // Add new
            if (!image) {
                HawdajApp.showToast('ارفع صورة البازل', 'error');
                return;
            }
            data.puzzles.push({
                id: 'p_' + Date.now(),
                name,
                image
            });
            HawdajData.save();
            HawdajApp.showToast('تم إضافة البازل 🖼️', 'success');
        }

        clearPuzzleForm();
        refreshPuzzleAdmin();
        HawdajAudio.SFX.correct();
    }

    function clearPuzzleForm() {
        document.getElementById('puzzle-name-input').value = '';
        document.getElementById('puzzle-img-data').value = '';
        document.getElementById('puzzle-edit-id').value = '';
        document.getElementById('puzzle-img-preview').style.display = 'none';
        document.getElementById('puzzle-img-clear').style.display = 'none';
    }

    function editPuzzle(puzzleId) {
        const data = HawdajData.get();
        const puzzle = data.puzzles.find(p => p.id === puzzleId);
        if (!puzzle) return;

        document.getElementById('puzzle-name-input').value = puzzle.name;
        document.getElementById('puzzle-edit-id').value = puzzle.id;
        if (puzzle.image) {
            document.getElementById('puzzle-img-data').value = puzzle.image;
            document.getElementById('puzzle-img-preview').src = puzzle.image;
            document.getElementById('puzzle-img-preview').style.display = 'block';
            document.getElementById('puzzle-img-clear').style.display = 'inline-flex';
        }
        // Scroll to form
        document.querySelector('[data-admin-section="puzzle"]')?.scrollTo({ top: 0, behavior: 'smooth' });
        HawdajApp.showToast('عدّل البيانات واضغط حفظ', 'info');
    }

    function refreshPuzzleAdmin() {
        const data = HawdajData.get();
        const list = document.getElementById('puzzle-img-list');
        if (!list) return;

        list.innerHTML = '';
        if (data.puzzles.length === 0) {
            list.innerHTML = '<p style="text-align:center;color:var(--text-secondary);padding:20px;">لا توجد بازلات</p>';
            return;
        }

        data.puzzles.forEach((p, i) => {
            const item = document.createElement('div');
            item.className = 'question-item';
            item.style.cssText = 'flex-direction:column; align-items:stretch; gap:8px;';
            const hasImg = p.image && p.image.startsWith('data:');
            item.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span class="q-text" style="font-weight:700;"><strong style="color:var(--accent-primary);">${i + 1}.</strong> 🏛️ ${p.name}</span>
          <div class="q-actions">
            <button class="q-action-btn edit-puzzle" title="تعديل" style="background:rgba(52,152,219,0.2);color:#3498db;">✏️</button>
            <button class="q-action-btn delete" title="حذف">🗑️</button>
          </div>
        </div>
        ${hasImg ? `<img src="${p.image}" style="max-width:100%;max-height:80px;border-radius:8px;object-fit:cover;">` : '<div style="font-size:var(--fs-xs);color:var(--text-secondary);">📁 ' + (p.image || 'لا توجد صورة') + '</div>'}
      `;
            item.querySelector('.edit-puzzle').addEventListener('click', () => editPuzzle(p.id));
            item.querySelector('.delete').addEventListener('click', () => {
                if (confirm('حذف هذا البازل؟')) {
                    data.puzzles = data.puzzles.filter(x => x.id !== p.id);
                    HawdajData.save();
                    refreshPuzzleAdmin();
                    HawdajApp.showToast('تم الحذف', 'info');
                }
            });
            list.appendChild(item);
        });
    }

    // ── Map Management ──
    function populateRegionSelect() {
        const select = document.getElementById('region-select');
        if (!select) return;
        const data = HawdajData.get();
        select.innerHTML = '';
        Object.entries(data.regions).forEach(([id, region]) => {
            const opt = document.createElement('option');
            opt.value = id;
            opt.textContent = region.name;
            select.appendChild(opt);
        });
        select.addEventListener('change', () => refreshMapQuestions());
        refreshMapQuestions();
    }

    function refreshMapAdmin() {
        refreshMapQuestions();
    }

    function refreshMapQuestions() {
        const regionId = document.getElementById('region-select')?.value;
        if (!regionId) return;

        const data = HawdajData.get();
        const region = data.regions[regionId];
        if (!region) return;

        // Load region facts into textarea
        const factsEl = document.getElementById('region-facts-edit');
        if (factsEl) {
            factsEl.value = (region.facts || '').replace(/\\n/g, '\n');
        }

        // Load clothing info
        const clothingText = document.getElementById('region-clothing-text');
        if (clothingText) clothingText.value = region.clothingText || '';

        const clothingImg = document.getElementById('region-clothing-img');
        const clothingPreview = document.getElementById('region-clothing-preview');
        const clothingClear = document.getElementById('region-clothing-clear');
        if (clothingImg) clothingImg.value = region.clothingImage || '';
        if (region.clothingImage) {
            if (clothingPreview) { clothingPreview.src = region.clothingImage; clothingPreview.style.display = 'block'; }
            if (clothingClear) clothingClear.style.display = 'inline-flex';
        } else {
            if (clothingPreview) clothingPreview.style.display = 'none';
            if (clothingClear) clothingClear.style.display = 'none';
        }

        // Render existing questions
        const list = document.getElementById('region-q-list');
        if (!list) return;

        list.innerHTML = '';
        const questions = region.questions || [];

        if (questions.length === 0) {
            list.innerHTML = '<p style="text-align:center;color:var(--text-secondary);padding:12px;">لا توجد أسئلة لهذه المنطقة</p>';
            return;
        }

        questions.forEach(q => {
            const item = document.createElement('div');
            item.className = 'question-item';
            item.style.cssText = 'flex-direction:column; align-items:stretch; gap:6px;';

            const correctText = q.options ? q.options[q.correct] : '';
            item.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <span class="q-text" style="font-weight:700;">${q.question}</span>
          <div class="q-actions">
            <button class="q-action-btn delete" title="حذف">🗑️</button>
          </div>
        </div>
        <div style="font-size:var(--fs-xs); color:var(--text-secondary);">
          ✅ الإجابة: ${correctText}
        </div>
      `;
            item.querySelector('.delete').addEventListener('click', () => {
                if (confirm('حذف هذا السؤال؟')) {
                    region.questions = region.questions.filter(x => x.id !== q.id);
                    HawdajData.save();
                    refreshMapQuestions();
                    HawdajApp.showToast('تم الحذف', 'info');
                }
            });
            list.appendChild(item);
        });
    }

    function saveRegionFacts() {
        const regionId = document.getElementById('region-select')?.value;
        if (!regionId) return;

        const data = HawdajData.get();
        const region = data.regions[regionId];
        if (!region) return;

        region.facts = document.getElementById('region-facts-edit')?.value.trim() || '';
        region.clothingText = document.getElementById('region-clothing-text')?.value.trim() || '';
        region.clothingImage = document.getElementById('region-clothing-img')?.value || '';
        HawdajData.save();

        HawdajAudio.SFX.correct();
        HawdajApp.showToast('تم حفظ معلومات المنطقة ✓', 'success');
    }

    function addRegionQuestion() {
        const regionId = document.getElementById('region-select')?.value;
        if (!regionId) return;

        const question = document.getElementById('region-q-text')?.value.trim();
        if (!question) {
            HawdajApp.showToast('اكتب نص السؤال', 'error');
            return;
        }

        const options = [];
        for (let i = 0; i < 4; i++) {
            const val = document.getElementById(`region-q-opt${i}`)?.value.trim();
            if (!val) {
                HawdajApp.showToast('اكتب جميع الخيارات الأربعة', 'error');
                return;
            }
            options.push(val);
        }

        const correct = parseInt(document.getElementById('region-q-correct')?.value || '0');

        const data = HawdajData.get();
        const region = data.regions[regionId];
        if (!region.questions) region.questions = [];

        region.questions.push({
            id: 'rq_' + Date.now(),
            question,
            options,
            correct
        });
        HawdajData.save();

        // Clear form
        document.getElementById('region-q-text').value = '';
        for (let i = 0; i < 4; i++) document.getElementById(`region-q-opt${i}`).value = '';
        document.getElementById('region-q-correct').value = '0';

        refreshMapQuestions();
        HawdajAudio.SFX.correct();
        HawdajApp.showToast('تم إضافة السؤال ✓', 'success');
    }

    // ── Theme ──
    function toggleTheme() {
        const data = HawdajData.get();
        data.theme = data.theme === 'ramadan' ? 'normal' : 'ramadan';
        HawdajData.save();
        document.body.className = data.theme;
        updateThemeUI();
        HawdajAudio.SFX.tap();
    }

    function updateThemeUI() {
        const data = HawdajData.get();
        const label = document.getElementById('current-theme-label');
        if (label) {
            label.textContent = data.theme === 'ramadan' ? 'رمضاني 🌙' : 'عادي ☀️';
        }
    }

    // ── Points ──
    function loadPointsConfig() {
        const data = HawdajData.get();
        const pts = data.points;
        if (document.getElementById('pts-correct')) document.getElementById('pts-correct').value = pts.correct;
        if (document.getElementById('pts-speed')) document.getElementById('pts-speed').value = pts.speed;
        if (document.getElementById('pts-puzzle')) document.getElementById('pts-puzzle').value = pts.puzzle;
        if (document.getElementById('pts-region')) document.getElementById('pts-region').value = pts.region;
    }

    function savePoints() {
        const data = HawdajData.get();
        data.points.correct = parseInt(document.getElementById('pts-correct').value) || 10;
        data.points.speed = parseInt(document.getElementById('pts-speed').value) || 5;
        data.points.puzzle = parseInt(document.getElementById('pts-puzzle').value) || 50;
        data.points.region = parseInt(document.getElementById('pts-region').value) || 30;
        HawdajData.save();
        HawdajAudio.SFX.correct();
        HawdajApp.showToast('تم حفظ النقاط ✓', 'success');
    }

    // ── Competitions ──
    function createCompetition() {
        const name = document.getElementById('comp-name-input')?.value.trim();
        const prize = document.getElementById('comp-prize-input')?.value.trim();
        const endDate = document.getElementById('comp-end-date')?.value;
        const description = document.getElementById('comp-desc-input')?.value.trim();
        const type = document.getElementById('comp-type-input')?.value || 'all';

        if (!name || !prize || !endDate) {
            HawdajApp.showToast('أكمل الحقول المطلوبة (الاسم، الجائزة، التاريخ)', 'error');
            return;
        }

        const typeLabels = { all: 'جميع الألعاب', quiz: 'الأسئلة', puzzle: 'البازل', map: 'الخريطة' };

        const data = HawdajData.get();
        data.competitions.push({
            id: 'comp_' + Date.now(),
            name, prize, endDate, type,
            active: true,
            description: description || `الجائزة: ${prize}`,
            typeLabel: typeLabels[type] || 'جميع الألعاب',
            createdAt: new Date().toISOString()
        });
        HawdajData.save();

        document.getElementById('comp-name-input').value = '';
        document.getElementById('comp-prize-input').value = '';
        document.getElementById('comp-end-date').value = '';
        document.getElementById('comp-desc-input').value = '';

        refreshCompAdmin();
        HawdajAudio.SFX.correct();
        HawdajApp.showToast('تم إنشاء المسابقة 🏆', 'success');
    }

    function refreshCompAdmin() {
        const data = HawdajData.get();
        const list = document.getElementById('comp-list');
        if (!list) return;

        list.innerHTML = '';
        if (data.competitions.length === 0) {
            list.innerHTML = '<p style="text-align:center;color:var(--text-secondary);padding:16px;">لا توجد مسابقات</p>';
            return;
        }

        data.competitions.forEach(c => {
            const item = document.createElement('div');
            item.className = 'comp-item';
            item.style.cssText = 'flex-direction:column; align-items:stretch; gap:8px;';
            const isActive = new Date(c.endDate) > new Date() && c.active;
            const typeLabels = { all: '🎮 جميع الألعاب', quiz: '❓ الأسئلة', puzzle: '🧩 البازل', map: '🗺️ الخريطة' };
            item.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div class="comp-info">
            <div class="comp-name">${c.prize} ${c.name}</div>
            <div class="comp-status" style="margin-top:4px;">
              ${isActive ? '🟢 نشطة' : '🔴 منتهية'} — حتى ${c.endDate}
            </div>
          </div>
          <div class="q-actions">
            <button class="q-action-btn toggle-comp" title="${c.active ? 'إيقاف' : 'تفعيل'}"
              style="background:rgba(${c.active ? '231,76,60' : '46,204,113'},0.2);color:${c.active ? '#e74c3c' : '#2ecc71'};">
              ${c.active ? '⏸' : '▶'}
            </button>
            <button class="q-action-btn delete" title="حذف">🗑️</button>
          </div>
        </div>
        <div style="font-size:var(--fs-xs); color:var(--text-secondary); display:flex; gap:12px; flex-wrap:wrap;">
          <span>${typeLabels[c.type] || typeLabels.all}</span>
          ${c.description ? `<span>📋 ${c.description}</span>` : ''}
        </div>
      `;
            item.querySelector('.toggle-comp').addEventListener('click', () => {
                c.active = !c.active;
                HawdajData.save();
                refreshCompAdmin();
                HawdajApp.showToast(c.active ? 'تم تفعيل المسابقة ✓' : 'تم إيقاف المسابقة', 'info');
            });
            item.querySelector('.delete').addEventListener('click', () => {
                if (confirm('حذف هذه المسابقة؟')) {
                    data.competitions = data.competitions.filter(x => x.id !== c.id);
                    HawdajData.save();
                    refreshCompAdmin();
                    HawdajApp.showToast('تم الحذف', 'info');
                }
            });
            list.appendChild(item);
        });
    }

    // ── JSON Import/Export ──
    function importJSON() {
        const text = document.getElementById('json-import-text')?.value.trim();
        if (!text) {
            HawdajApp.showToast('الصق بيانات JSON أولاً', 'error');
            return;
        }
        try {
            const arr = JSON.parse(text);
            if (!Array.isArray(arr)) throw new Error('Not array');
            const count = HawdajData.importQuestions(arr);
            HawdajApp.showToast(`✅ تم استيراد ${count} سؤال`, 'success');
            document.getElementById('json-import-text').value = '';
            refreshQuizAdmin();
        } catch (e) {
            HawdajApp.showToast('خطأ في صيغة JSON', 'error');
        }
    }

    function exportJSON() {
        const json = HawdajData.exportAll();
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'hawdaj_data.json';
        a.click();
        URL.revokeObjectURL(url);
        HawdajApp.showToast('تم التصدير 📤', 'success');
    }

    // ── Password ──
    function changePassword() {
        const newPw = document.getElementById('new-password')?.value;
        const confirmPw = document.getElementById('confirm-password')?.value;

        if (!newPw || newPw.length < 4) {
            HawdajApp.showToast('كلمة المرور قصيرة جداً', 'error');
            return;
        }
        if (newPw !== confirmPw) {
            HawdajApp.showToast('كلمات المرور غير متطابقة', 'error');
            return;
        }

        const data = HawdajData.get();
        data.adminPassword = newPw;
        HawdajData.save();
        document.getElementById('new-password').value = '';
        document.getElementById('confirm-password').value = '';
        HawdajAudio.SFX.correct();
        HawdajApp.showToast('تم تغيير كلمة المرور ✓', 'success');
    }

    function resetData() {
        if (confirm('⚠️ هل أنت متأكد؟ سيتم حذف جميع البيانات!')) {
            HawdajData.reset();
            HawdajApp.showToast('تم إعادة التعيين', 'info');
            setTimeout(() => location.reload(), 1000);
        }
    }

    // ── Store Management ──
    function refreshStoreAdmin() {
        const data = HawdajData.get();
        const list = document.getElementById('store-admin-list');
        if (!list) return;

        list.innerHTML = '';
        if (!data.storeItems || data.storeItems.length === 0) {
            list.innerHTML = '<p style="color:var(--text-secondary); text-align:center;">لا يوجد منتجات حالياً</p>';
            return;
        }

        data.storeItems.forEach(item => {
            const div = document.createElement('div');
            div.className = 'comp-item';
            div.innerHTML = `
                <div>
                    <strong style="color:var(--accent-primary);">${HawdajData.getAvatarHTML(item.icon, 20)} ${item.name}</strong>
                    <div style="font-size:var(--fs-xs); color:var(--text-secondary);"> السعر: ${item.price} ⭐</div>
                    <div style="font-size:var(--fs-xs); color:var(--text-secondary);">${item.desc}</div>
                </div>
                <!-- Only allow deleting custom items for now, not default powerups -->
                ${item.type !== 'powerup' ? `<button class="btn btn-danger" style="padding:6px 10px;" onclick="AdminPanel.deleteStoreItem('${item.id}')">🗑️</button>` : '<span style="font-size:var(--fs-xs); color:var(--text-secondary);">أساسي</span>'}
            `;
            list.appendChild(div);
        });
    }

    function addStoreItem() {
        const name = document.getElementById('store-item-name').value.trim();
        const price = parseInt(document.getElementById('store-item-price').value);
        let icon = document.getElementById('store-item-icon').value;
        const uploadInput = document.getElementById('store-item-upload');
        const desc = document.getElementById('store-item-desc').value.trim();

        if (!name || !price || isNaN(price)) {
            HawdajApp.showToast('الرجاء إدخال الاسم والسعر بشكل صحيح', 'warning');
            return;
        }

        const proceed = (finalIcon) => {
            const data = HawdajData.get();
            if (!data.storeItems) data.storeItems = [];
            data.storeItems.push({
                id: 'item_' + Date.now(),
                name, price, icon: finalIcon, desc, type: 'reward'
            });
            HawdajData.save();
            HawdajApp.showToast('تم إضافة المنتج للمتجر', 'success');

            document.getElementById('store-item-name').value = '';
            document.getElementById('store-item-price').value = '';
            document.getElementById('store-item-desc').value = '';
            if (uploadInput) uploadInput.value = '';
            refreshStoreAdmin();
        };

        if (uploadInput && uploadInput.files && uploadInput.files[0]) {
            const file = uploadInput.files[0];
            const reader = new FileReader();
            reader.onload = function (e) {
                proceed(e.target.result);
            };
            reader.readAsDataURL(file);
        } else {
            proceed(icon);
        }
    }

    window.AdminPanel = window.AdminPanel || {};
    window.AdminPanel.deleteStoreItem = function (id) {
        if (!confirm('هل أنت متأكد من حذف هذا المنتج؟')) return;
        const data = HawdajData.get();
        data.storeItems = data.storeItems.filter(i => i.id !== id);
        HawdajData.save();
        HawdajApp.showToast('تم الحذف', 'info');
        refreshStoreAdmin();
    };

    // ── Dev Settings ──
    function loadDevSettings() {
        const data = HawdajData.get();
        if (!data.devSettings) return;

        document.querySelectorAll('.dev-character-upload').forEach(input => {
            input.value = ''; // Reset inputs on load
        });
    }

    function saveDevSettings() {
        const inputs = document.querySelectorAll('.dev-character-upload, .dev-icon-upload, .dev-avatar-upload');
        const data = HawdajData.get();
        if (!data.devSettings) data.devSettings = { characters: { azzam: {}, jadel: {} }, audio: {}, icons: {}, avatars: {} };
        if (!data.devSettings.audio) data.devSettings.audio = {};
        if (!data.devSettings.icons) data.devSettings.icons = {};
        if (!data.devSettings.avatars) data.devSettings.avatars = {};

        let pendingCount = 0;
        let anyUploads = false;

        inputs.forEach(input => {
            if (input.files && input.files[0]) {
                anyUploads = true;
                pendingCount++;
                const file = input.files[0];
                const reader = new FileReader();

                reader.onload = (e) => {
                    if (input.classList.contains('dev-character-upload')) {
                        data.devSettings.characters[input.dataset.char][input.dataset.pose] = e.target.result;
                    } else if (input.classList.contains('dev-icon-upload')) {
                        data.devSettings.icons[input.dataset.icon] = e.target.result;
                    } else if (input.classList.contains('dev-avatar-upload')) {
                        data.devSettings.avatars[input.dataset.avatar] = e.target.result;
                    }

                    pendingCount--;
                    if (pendingCount === 0) finishSaveDevSettings();
                };
                reader.readAsDataURL(file);
            }
        });

        if (!anyUploads) {
            HawdajApp.showToast('لم يتم اختيار ملفات جديدة لحفظها', 'info');
        }

        function finishSaveDevSettings() {
            HawdajData.save();
            // Also push to Firebase so audio/icons persist globally
            HawdajData.saveGlobalToFirebase();
            HawdajApp.showToast('تم حفظ إعدادات المطور بنجاح ✅', 'success');
            HawdajAudio.SFX.correct();
        }
    }

    // ═══════════════════════════════════════
    // USER MANAGEMENT
    // ═══════════════════════════════════════
    function renderUsers() {
        const data = HawdajData.get();
        const lb = data.leaderboard || [];
        const countEl = document.getElementById('admin-users-count');
        const listEl = document.getElementById('admin-users-list');

        if (!countEl || !listEl) return;

        countEl.textContent = `إجمالي اللاعبين المسجلين: ${lb.length}`;

        if (lb.length === 0) {
            listEl.innerHTML = `
                <div style="text-align:center; padding:30px; color:var(--text-secondary);">
                    <div style="font-size:2.5rem; margin-bottom:8px;">📭</div>
                    <p>لا يوجد لاعبين مسجلين بعد</p>
                </div>
            `;
            return;
        }

        listEl.innerHTML = lb.map((user, idx) => `
            <div style="display:flex; align-items:center; gap:12px; padding:12px; border-radius:12px; background:rgba(255,255,255,0.06); border:1px solid rgba(255,255,255,0.1);">
                <span style="font-size:var(--fs-lg); min-width:35px; text-align:center; font-weight:900; color:var(--text-heading);">${idx + 1}</span>
                <span style="font-size:1.5rem;">${HawdajData.getAvatarHTML(user.emoji, 30)}</span>
                <span style="flex:1; font-weight:700; font-size:var(--fs-md); color:var(--text-primary);">${user.name}</span>
                <span style="font-weight:800; color:var(--accent-primary); font-size:var(--fs-md);">${user.score.toLocaleString()} ⭐</span>
                <button onclick="AdminPanel.deleteUser(${idx})" style="background:#d9534f; color:white; border:none; border-radius:8px; padding:6px 12px; font-size:var(--fs-xs); font-weight:700; cursor:pointer; font-family:var(--font-main);">🗑️ حذف</button>
            </div>
        `).join('');
    }

    function deleteUser(idx) {
        const data = HawdajData.get();
        const user = data.leaderboard[idx];
        if (!user) return;

        if (!confirm(`هل تريد حذف اللاعب "${user.name}" نهائياً؟`)) return;

        data.leaderboard.splice(idx, 1);
        HawdajData.save();

        // Also update Firebase
        if (window.HawdajFirebase && window.HawdajFirebase.isReady) {
            window.HawdajFirebase.deleteUserFromLeaderboard(user.name);
        }

        renderUsers();
        HawdajApp.showToast(`تم حذف "${user.name}" بنجاح`, 'success');
    }

    function clearAllUsers() {
        if (!confirm('⚠️ هل أنت متأكد من حذف جميع اللاعبين نهائياً؟\nلا يمكن التراجع عن هذا الإجراء!')) return;

        const data = HawdajData.get();
        data.leaderboard = [];
        HawdajData.save();

        // Clear Firebase leaderboard too
        if (window.HawdajFirebase && window.HawdajFirebase.isReady) {
            window.HawdajFirebase.clearLeaderboard();
        }

        renderUsers();
        HawdajApp.showToast('تم حذف جميع اللاعبين بنجاح', 'success');
    }

    // Hook up user management buttons
    function setupUserManagement() {
        const refreshBtn = document.getElementById('admin-refresh-users');
        const clearBtn = document.getElementById('admin-clear-all-users');
        if (refreshBtn) refreshBtn.addEventListener('click', renderUsers);
        if (clearBtn) clearBtn.addEventListener('click', clearAllUsers);
    }

    return {
        init, login, logout,
        openAddQuestion, saveQuestion,
        toggleTheme, savePoints,
        createCompetition, importJSON, exportJSON,
        changePassword, resetData,
        refreshQuizAdmin, refreshEpisodeQuestions,
        addPuzzle, refreshPuzzleAdmin,
        saveRegionFacts, addRegionQuestion,
        refreshStoreAdmin, addStoreItem,
        loadDevSettings, saveDevSettings,
        renderUsers, deleteUser, clearAllUsers, setupUserManagement,
        get isLoggedIn() { return isLoggedIn; }
    };
})();
