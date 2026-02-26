/* ============================================
   HAWDAJ GAME — Puzzle Game Logic
   Auto-play sequential, image-based puzzles
   ============================================ */

const PuzzleGame = (() => {
    let pieces = [];
    let gridSize = 3;
    let selectedPiece = null;
    let moves = 0;
    let timerInterval = null;
    let seconds = 0;
    let currentPuzzle = null;
    let completed = false;
    let puzzleQueue = [];
    let currentIndex = 0;
    let totalScore = 0;

    const els = {};

    function cacheDom() {
        els.board = document.getElementById('puzzle-board');
        els.timer = document.getElementById('puzzle-timer');
        els.moves = document.getElementById('puzzle-moves');
        els.name = document.getElementById('puzzle-name');
        els.refImg = document.getElementById('puzzle-ref-img');
    }

    function init() {
        cacheDom();
        renderPuzzleList();
    }

    // Shuffle array randomly
    function shuffleArray(arr) {
        const a = [...arr];
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    function renderPuzzleList() {
        const data = HawdajData.get();
        const grid = document.getElementById('puzzle-list');
        if (!grid) return;

        grid.innerHTML = '';

        if (data.puzzles.length === 0) {
            grid.innerHTML = `
                <div style="text-align:center; padding:40px 20px;">
                    <div style="font-size:4rem; margin-bottom:16px;">🧩</div>
                    <p style="color:var(--text-secondary); font-size:var(--fs-md);">لا توجد بازلات متاحة حالياً</p>
                    <p style="color:var(--text-muted); font-size:var(--fs-sm); margin-top:8px;">المشرف يحتاج يضيف بازلات من لوحة التحكم</p>
                </div>`;
            return;
        }

        // Big Start Button
        const startCard = document.createElement('div');
        startCard.style.cssText = `
            grid-column: 1 / -1;
            max-width: 350px;
            margin: 0 auto;
            cursor: pointer;
            background: linear-gradient(135deg, var(--accent-primary), var(--accent-secondary));
            border-radius: 20px;
            padding: 32px 24px;
            text-align: center;
            box-shadow: 0 8px 32px rgba(0,0,0,0.3);
            transition: transform 0.3s ease, box-shadow 0.3s ease;
            animation: slideUp 0.5s ease both, pulse 2s ease-in-out infinite;
        `;
        startCard.innerHTML = `
            <div style="font-size:4rem; margin-bottom:12px; filter: drop-shadow(0 4px 8px rgba(0,0,0,0.3));">🧩</div>
            <div style="color:white; font-weight:900; font-size:1.3rem; text-shadow:0 2px 4px rgba(0,0,0,0.3); margin-bottom:8px;">ابدأ تحدي البازل!</div>
            <div style="color:rgba(255,255,255,0.85); font-size:var(--fs-sm);">${data.puzzles.length} معلم في التحدي</div>
            <div style="margin-top:16px; display:flex; gap:8px; justify-content:center; flex-wrap:wrap;">
                <span style="background:rgba(255,255,255,0.2); padding:4px 12px; border-radius:20px; font-size:var(--fs-xs); color:white;">🎲 ترتيب عشوائي</span>
                <span style="background:rgba(255,255,255,0.2); padding:4px 12px; border-radius:20px; font-size:var(--fs-xs); color:white;">⏱ سباق وقت</span>
            </div>
        `;
        startCard.addEventListener('mouseenter', () => {
            startCard.style.transform = 'scale(1.05)';
            startCard.style.boxShadow = '0 12px 48px rgba(0,0,0,0.4)';
        });
        startCard.addEventListener('mouseleave', () => {
            startCard.style.transform = 'scale(1)';
            startCard.style.boxShadow = '0 8px 32px rgba(0,0,0,0.3)';
        });
        startCard.addEventListener('click', () => startSequentialPlay());
        grid.appendChild(startCard);
    }

    function startSequentialPlay() {
        const data = HawdajData.get();
        puzzleQueue = shuffleArray(data.puzzles);
        currentIndex = 0;
        totalScore = 0;
        playNextPuzzle();
    }

    function playNextPuzzle() {
        if (currentIndex >= puzzleQueue.length) {
            // All puzzles done!
            showFinalResults();
            return;
        }
        startPuzzle(puzzleQueue[currentIndex]);
    }

    function startPuzzle(puzzle) {
        cacheDom();
        currentPuzzle = puzzle;
        completed = false;
        moves = 0;
        seconds = 0;
        selectedPiece = null;

        els.name.textContent = `${puzzle.name} (${currentIndex + 1}/${puzzleQueue.length})`;
        els.moves.textContent = '0';
        els.timer.textContent = '0:00';

        // Show reference image if puzzle has one
        if (els.refImg) {
            if (puzzle.image) {
                els.refImg.src = puzzle.image;
                els.refImg.style.display = 'block';
            } else {
                els.refImg.style.display = 'none';
            }
        }

        // Add progress bar
        let progressBar = document.getElementById('puzzle-progress-bar');
        if (!progressBar) {
            progressBar = document.createElement('div');
            progressBar.id = 'puzzle-progress-bar';
            progressBar.style.cssText = 'width:100%;height:6px;background:rgba(255,255,255,0.1);border-radius:3px;overflow:hidden;margin-bottom:12px;';
            const inner = document.createElement('div');
            inner.id = 'puzzle-progress-inner';
            inner.style.cssText = 'height:100%;background:linear-gradient(90deg,var(--accent-primary),var(--accent-secondary));border-radius:3px;transition:width 0.5s ease;';
            progressBar.appendChild(inner);
            els.board?.parentNode?.insertBefore(progressBar, els.board);
        }
        const inner = document.getElementById('puzzle-progress-inner');
        if (inner) {
            inner.style.width = `${((currentIndex) / puzzleQueue.length) * 100}%`;
        }

        // Get difficulty
        const diffBtn = document.querySelector('.difficulty-btn.active');
        gridSize = diffBtn ? parseInt(diffBtn.dataset.diff) : 3;

        const az = document.getElementById('puzzle-char-azzam');
        const jd = document.getElementById('puzzle-char-jadel');
        if (az) { az.className = 'game-char-img azzam'; az.src = HawdajData.getCharacterPose('azzam', 'happy') || 'assets/char/azzam.jpeg'; }
        if (jd) { jd.className = 'game-char-img jadel'; jd.src = HawdajData.getCharacterPose('jadel', 'talking') || 'assets/char/El jadel.jpeg'; }

        generatePuzzle();
        HawdajApp.navigate('puzzle-game');

        // Show Intro Popup if playing the first puzzle in queue
        if (currentIndex === 0) {
            const introAudio = HawdajAudio.getRandomAudioPath('jadel', 'intro_puzzle');
            HawdajDialogue.showIntro(
                "هيا يا بطل، رتب قطع الصورة المبعثرة لتحصل على الصورة الكاملة. لا تنسَ الوقت!",
                introAudio,
                () => {
                    if (az) az.src = HawdajData.getCharacterPose('azzam', 'thinking') || 'assets/char/azzam.jpeg';
                    if (jd) jd.src = HawdajData.getCharacterPose('jadel', 'thinking') || 'assets/char/El jadel.jpeg';
                    startTimer();
                    HawdajAudio.SFX.tap();
                }
            );
        } else {
            if (az) az.src = HawdajData.getCharacterPose('azzam', 'thinking') || 'assets/char/azzam.jpeg';
            if (jd) jd.src = HawdajData.getCharacterPose('jadel', 'thinking') || 'assets/char/El jadel.jpeg';
            startTimer();
            HawdajAudio.SFX.tap();
        }
    }

    function generatePuzzle() {
        const total = gridSize * gridSize;
        els.board.style.gridTemplateColumns = `repeat(${gridSize}, 1fr)`;
        els.board.style.gridTemplateRows = `repeat(${gridSize}, 1fr)`;

        pieces = [];
        for (let i = 0; i < total; i++) {
            pieces.push(i);
        }

        do {
            shufflePieces();
        } while (!isSolvable() || isSolved());

        renderBoard();
    }

    function shufflePieces() {
        for (let i = pieces.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
        }
    }

    function isSolvable() {
        const total = gridSize * gridSize;
        let inversions = 0;
        const flat = pieces.filter(p => p !== total - 1);

        for (let i = 0; i < flat.length; i++) {
            for (let j = i + 1; j < flat.length; j++) {
                if (flat[i] > flat[j]) inversions++;
            }
        }

        if (gridSize % 2 === 1) {
            return inversions % 2 === 0;
        } else {
            const emptyRow = Math.floor(pieces.indexOf(total - 1) / gridSize);
            const rowFromBottom = gridSize - emptyRow;
            return (rowFromBottom % 2 === 1) === (inversions % 2 === 0);
        }
    }

    function isSolved() {
        for (let i = 0; i < pieces.length; i++) {
            if (pieces[i] !== i) return false;
        }
        return true;
    }

    function renderBoard() {
        const total = gridSize * gridSize;
        els.board.innerHTML = '';

        const hueStep = 360 / (total - 1);
        const hasImage = currentPuzzle && currentPuzzle.image;

        pieces.forEach((pieceIdx, pos) => {
            const piece = document.createElement('div');
            piece.className = 'puzzle-piece';
            piece.dataset.pos = pos;
            piece.dataset.piece = pieceIdx;

            if (pieceIdx === total - 1) {
                piece.classList.add('empty');
            } else {
                const row = Math.floor(pieceIdx / gridSize);
                const col = pieceIdx % gridSize;

                if (hasImage) {
                    // Image-based puzzle
                    piece.style.backgroundImage = `url(${currentPuzzle.image})`;
                    piece.style.backgroundSize = `${gridSize * 100}% ${gridSize * 100}%`;
                    piece.style.backgroundPosition = `${(col / (gridSize - 1)) * 100}% ${(row / (gridSize - 1)) * 100}%`;
                } else {
                    // Color-based puzzle
                    const hue = (pieceIdx * hueStep) % 360;
                    const isThemed = document.body.classList.contains('ramadan');
                    const baseSat = isThemed ? '60%' : '50%';
                    const baseLight = isThemed ? '35%' : '60%';

                    piece.style.background = `linear-gradient(135deg, 
                        hsl(${hue}, ${baseSat}, ${baseLight}), 
                        hsl(${(hue + 30) % 360}, ${baseSat}, ${parseInt(baseLight) - 10}%))`;
                }

                // Number label (smaller for image puzzles)
                const num = document.createElement('span');
                num.textContent = pieceIdx + 1;
                num.style.cssText = `
                    position:absolute; top:4px; right:4px;
                    font-size:${hasImage ? '0.65rem' : (gridSize <= 3 ? '1.5rem' : gridSize <= 4 ? '1.2rem' : '1rem')};
                    font-weight:900; color:white; text-shadow:0 1px 3px rgba(0,0,0,0.7);
                    pointer-events:none;
                    ${hasImage ? 'background:rgba(0,0,0,0.5); border-radius:50%; width:20px; height:20px; display:flex; align-items:center; justify-content:center; top:2px; right:2px;' : 'left:50%; top:50%; transform:translate(-50%,-50%); right:auto;'}
                `;
                piece.appendChild(num);

                // Correct position indicator
                if (pieceIdx === pos) {
                    piece.classList.add('correct');
                }
            }

            // Click to move
            piece.addEventListener('click', () => handlePieceClick(pos));
            // Touch feedback
            piece.addEventListener('touchstart', () => piece.style.transform = 'scale(0.95)', { passive: true });
            piece.addEventListener('touchend', () => piece.style.transform = '', { passive: true });
            els.board.appendChild(piece);
        });
    }

    function handlePieceClick(pos) {
        if (completed) return;

        const total = gridSize * gridSize;
        const emptyPos = pieces.indexOf(total - 1);

        if (isAdjacent(pos, emptyPos)) {
            [pieces[pos], pieces[emptyPos]] = [pieces[emptyPos], pieces[pos]];
            moves++;
            els.moves.textContent = moves;

            HawdajAudio.SFX.puzzleSnap();
            renderBoard();

            if (isSolved()) {
                completePuzzle();
            }
        } else {
            if (selectedPiece !== null && selectedPiece !== pos) {
                selectedPiece = null;
                renderBoard();
            } else {
                HawdajAudio.SFX.tap();
            }
        }
    }

    function isAdjacent(pos1, pos2) {
        const row1 = Math.floor(pos1 / gridSize);
        const col1 = pos1 % gridSize;
        const row2 = Math.floor(pos2 / gridSize);
        const col2 = pos2 % gridSize;

        return (Math.abs(row1 - row2) + Math.abs(col1 - col2)) === 1;
    }

    function completePuzzle() {
        completed = true;
        clearInterval(timerInterval);

        const data = HawdajData.get();
        const pts = Math.max(10, data.points.puzzle - moves * 2 - seconds);
        HawdajData.addScore(pts, 'puzzle');
        totalScore += pts;

        HawdajAudio.SFX.puzzleComplete();
        HawdajAudio.vibrate(200);

        const azzam = document.getElementById('puzzle-char-azzam');
        const jadel = document.getElementById('puzzle-char-jadel');
        if (azzam) { azzam.className = 'game-char-img azzam celebrate'; azzam.src = HawdajData.getCharacterPose('azzam', 'happy') || 'assets/char/azzam.jpeg'; }
        if (jadel) { jadel.className = 'game-char-img jadel celebrate'; jadel.src = HawdajData.getCharacterPose('jadel', 'happy') || 'assets/char/El jadel.jpeg'; }
        const charId = HawdajData.get().theme === 'normal' ? 'jadel' : 'azzam';
        HawdajAudio.playCharacter(charId, 'cheer');

        // Update progress bar
        const inner = document.getElementById('puzzle-progress-inner');
        if (inner) {
            inner.style.width = `${((currentIndex + 1) / puzzleQueue.length) * 100}%`;
        }

        setTimeout(() => {
            HawdajEffects.celebrationBurst();
            const remaining = puzzleQueue.length - currentIndex - 1;
            if (remaining > 0) {
                HawdajApp.showToast(`🎉 أحسنت! +${pts} نقطة — باقي ${remaining} بازل`, 'success');
            } else {
                HawdajApp.showToast(`🎉 ممتاز! +${pts} نقطة — أنهيت الكل!`, 'success');
            }
        }, 300);

        // Move to next puzzle after delay
        currentIndex++;
        setTimeout(() => {
            playNextPuzzle();
        }, 3000);
    }

    function showFinalResults() {
        // Show a results overlay
        const overlay = document.createElement('div');
        overlay.style.cssText = `
            position:fixed; inset:0; z-index:1000;
            background:rgba(0,0,0,0.85);
            display:flex; align-items:center; justify-content:center;
            animation: fadeIn 0.5s ease;
        `;
        overlay.innerHTML = `
            <div style="
                background:var(--card-bg);
                border-radius:24px;
                padding:32px;
                max-width:340px;
                width:90%;
                text-align:center;
                box-shadow:0 16px 48px rgba(0,0,0,0.5);
                animation: slideUp 0.5s ease;
            ">
                <div style="font-size:5rem; margin-bottom:12px;"><img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Activities/Trophy.png" class="ui-anim-icon" style="width:1em;height:1em;"></div>
                <h2 style="color:var(--text-heading); font-weight:900; font-size:1.5rem; margin-bottom:8px;">تحدي البازل مكتمل!</h2>
                <div style="
                    display:grid; grid-template-columns:1fr 1fr; gap:12px;
                    margin:20px 0;
                    padding:16px;
                    background:rgba(255,255,255,0.05);
                    border-radius:16px;
                ">
                    <div>
                        <div style="font-size:2rem;"><img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Activities/Puzzle%20Piece.png" class="ui-anim-icon" style="width:1em;height:1em;"></div>
                        <div style="color:var(--text-secondary); font-size:var(--fs-xs);">البازلات</div>
                        <div style="color:var(--accent-primary); font-weight:900; font-size:1.2rem;">${puzzleQueue.length}</div>
                    </div>
                    <div>
                        <div style="font-size:2rem;"><img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Travel%20and%20places/Star.png" class="ui-anim-icon" style="width:1em;height:1em;"></div>
                        <div style="color:var(--text-secondary); font-size:var(--fs-xs);">النقاط</div>
                        <div style="color:var(--accent-primary); font-weight:900; font-size:1.2rem;">${totalScore}</div>
                    </div>
                </div>
                <button class="btn btn-primary w-full" id="puzzle-results-close" style="margin-top:8px; font-size:var(--fs-md); padding:12px;">
                    🏠 العودة
                </button>
            </div>
        `;
        document.body.appendChild(overlay);

        overlay.addEventListener('click', (e) => {
            if (e.target === overlay || e.target.id === 'puzzle-results-close') {
                overlay.remove();
                HawdajApp.navigate('menu');
            }
        });

        document.getElementById('puzzle-results-close')?.addEventListener('click', () => {
            overlay.remove();
            HawdajApp.navigate('menu');
        });
    }

    function startTimer() {
        clearInterval(timerInterval);
        timerInterval = setInterval(() => {
            seconds++;
            const m = Math.floor(seconds / 60);
            const s = seconds % 60;
            els.timer.textContent = `${m}:${s.toString().padStart(2, '0')}`;
        }, 1000);
    }

    function shuffleBoard() {
        if (completed) return;
        do {
            shufflePieces();
        } while (!isSolvable() || isSolved());
        moves = 0;
        els.moves.textContent = '0';
        renderBoard();
        HawdajAudio.SFX.whoosh();
    }

    function cleanup() {
        clearInterval(timerInterval);
        completed = true;
    }

    return { init, startPuzzle, shuffleBoard, renderPuzzleList, cleanup };
})();
