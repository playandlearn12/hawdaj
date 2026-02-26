/* ============================================
   HAWDAJ GAME — Quiz Game Logic
   ============================================ */

const QuizGame = (() => {
    let questions = [];
    let currentIdx = 0;
    let score = 0;
    let streak = 0;
    let bestStreak = 0;
    let correctCount = 0;
    let wrongCount = 0;
    let timer = null;
    let timeLeft = 15;
    let answered = false;
    let category = 'general';
    let episodeNum = null;
    let currentSpeaker = 'jadel';

    function getNextSpeaker() {
        currentSpeaker = currentSpeaker === 'azzam' ? 'jadel' : 'azzam';
        return currentSpeaker;
    }

    // Lifelines
    let lifelines = { fiftyFifty: 2, skip: 1, hint: 1 };

    const TIMER_TOTAL = 15;
    const CIRCUMFERENCE = 2 * Math.PI * 25; // radius=25

    // DOM references
    const els = {};

    function cacheDom() {
        els.progressText = document.getElementById('quiz-progress-text');
        els.progressFill = document.getElementById('quiz-progress-fill');
        els.timerText = document.getElementById('quiz-timer-text');
        els.timerCircle = document.getElementById('quiz-timer-circle');
        els.scoreVal = document.getElementById('quiz-score-val');
        els.questionText = document.getElementById('quiz-question-text');
        els.questionImg = document.getElementById('quiz-question-img');
        els.options = document.getElementById('quiz-options');
        els.streakEl = document.getElementById('quiz-streak');
        els.streakCount = document.getElementById('streak-count');
        els.charAzzam = document.getElementById('quiz-char-azzam');
        els.charJadel = document.getElementById('quiz-char-jadel');
        els.characters = document.getElementById('quiz-characters');

        // Lifelines
        els.lifeline5050 = document.getElementById('lifeline-5050');
        els.lifelineSkip = document.getElementById('lifeline-skip');
        els.lifelineHint = document.getElementById('lifeline-hint');
        els.count5050 = document.getElementById('lifeline-5050-count');
        els.countSkip = document.getElementById('lifeline-skip-count');
        els.countHint = document.getElementById('lifeline-hint-count');
    }

    function startGame(cat, ep) {
        cacheDom();
        category = cat;
        episodeNum = ep;

        const data = HawdajData.get();
        if (cat === 'general') {
            questions = shuffleArray([...data.quizGeneral]);
        } else if (cat === 'episode' && ep) {
            questions = shuffleArray([...(data.quizEpisodes[ep] || [])]);
        }

        // Limit to 10 questions
        questions = questions.slice(0, 10);

        if (questions.length === 0) {
            HawdajApp.showToast('لا توجد أسئلة متاحة!', 'error');
            HawdajApp.navigate('quiz-category');
            return;
        }

        currentIdx = 0;
        score = 0;
        streak = 0;
        bestStreak = 0;
        correctCount = 0;
        wrongCount = 0;
        const pts = data.player.powerups || {};
        lifelines = { fiftyFifty: pts['5050'] || 0, skip: pts.skip || 0, hint: pts.hint || 0 };

        updateLifelineUI();

        // Show game screen first
        HawdajApp.navigate('quiz-game');

        // Set characters to talking/happy initially for the intro
        els.charAzzam.src = HawdajData.getCharacterPose('azzam', 'happy') || 'assets/char/azzam.jpeg';
        els.charJadel.src = HawdajData.getCharacterPose('jadel', 'talking') || 'assets/char/El jadel.jpeg';

        // Play Intro Dialogue
        const introAudio = HawdajAudio.getRandomAudioPath('jadel', 'intro_quiz');
        HawdajDialogue.showIntro(
            "أهلاً بك يا بطل في تحدي الأسئلة! جاوب بسرعة قبل ما الوقت يخلص عشان تكسب نقاط أكتر مستعد؟",
            introAudio,
            () => {
                els.charAzzam.src = HawdajData.getCharacterPose('azzam', 'thinking') || 'assets/char/azzam.jpeg';
                els.charJadel.src = HawdajData.getCharacterPose('jadel', 'thinking') || 'assets/char/El jadel.jpeg';
                showQuestion();
            }
        );
    }

    function showQuestion() {
        if (currentIdx >= questions.length) {
            endGame();
            return;
        }

        answered = false;
        const q = questions[currentIdx];

        // Update progress
        els.progressText.textContent = `${currentIdx + 1}/${questions.length}`;
        els.progressFill.style.width = `${((currentIdx + 1) / questions.length) * 100}%`;
        els.scoreVal.textContent = score;

        // Show question
        els.questionText.textContent = q.question;

        if (q.image) {
            els.questionImg.src = q.image;
            els.questionImg.classList.remove('hidden');
        } else {
            els.questionImg.classList.add('hidden');
        }

        // Show streak
        if (streak >= 3) {
            els.streakEl.classList.remove('hidden');
            els.streakCount.textContent = streak >= 5 ? '3' : '2';
        } else {
            els.streakEl.classList.add('hidden');
        }

        // Shuffle options - create a mapping
        const optionIndices = [0, 1, 2, 3];
        shuffleArrayInPlace(optionIndices);

        // Show options with animation
        const optBtns = els.options.querySelectorAll('.quiz-option');
        optBtns.forEach((btn, i) => {
            const mappedIdx = optionIndices[i];
            btn.textContent = q.options[mappedIdx];
            btn.dataset.idx = mappedIdx;
            btn.className = 'quiz-option';
            btn.style.animationDelay = `${0.1 + i * 0.05}s`;
            btn.style.animation = 'none';
            btn.offsetHeight; // trigger reflow
            btn.style.animation = '';
        });

        // Reset characters
        els.characters.className = 'game-characters';
        els.charAzzam.className = 'game-char-img azzam';
        els.charJadel.className = 'game-char-img jadel';

        els.charAzzam.src = HawdajData.getCharacterPose('azzam', 'thinking') || 'assets/char/azzam.jpeg';
        els.charJadel.src = HawdajData.getCharacterPose('jadel', 'thinking') || 'assets/char/El jadel.jpeg';

        // Start timer
        startTimer();
    }

    function startTimer() {
        timeLeft = TIMER_TOTAL;
        updateTimerDisplay();

        clearInterval(timer);
        HawdajAudio.startChallengeBg();

        timer = setInterval(() => {
            timeLeft--;
            updateTimerDisplay();

            if (timeLeft <= 5 && timeLeft > 0) {
                HawdajAudio.intenseTick();
                els.timerCircle.classList.add('warning');
            }

            if (timeLeft <= 0) {
                clearInterval(timer);
                HawdajAudio.stopChallengeBg();
                HawdajAudio.SFX.timeUp();
                handleTimeout();
            }
        }, 1000);
    }

    function updateTimerDisplay() {
        els.timerText.textContent = timeLeft;
        const offset = CIRCUMFERENCE * (1 - timeLeft / TIMER_TOTAL);
        els.timerCircle.style.strokeDasharray = CIRCUMFERENCE;
        els.timerCircle.style.strokeDashoffset = offset;
        els.timerCircle.classList.toggle('warning', timeLeft <= 5);
    }

    function handleTimeout() {
        answered = true;
        wrongCount++;
        streak = 0;
        els.streakEl.classList.add('hidden');

        // Show correct answer
        const q = questions[currentIdx];
        const optBtns = els.options.querySelectorAll('.quiz-option');
        optBtns.forEach(btn => {
            const idx = parseInt(btn.dataset.idx);
            if (idx === q.correct) {
                btn.classList.add('highlight-correct');
            }
            btn.classList.add('disabled');
        });

        els.character.className = 'quiz-character sad';
        const charId = HawdajData.get().theme === 'normal' ? 'jadel' : 'azzam';
        els.charImg.src = HawdajData.getCharacterPose(charId, 'sad') || (charId === 'jadel' ? 'assets/char/El jadel.jpeg' : 'assets/char/azzam.jpeg');
        HawdajAudio.vibrate(100);

        // Character audio — playfully choose alternate character
        const speaker = getNextSpeaker();
        HawdajAudio.playCharacter(speaker, 'timeout').then(played => {
            if (!played) HawdajAudio.playCharacter(speaker, 'sad');
        });

        setTimeout(() => {
            currentIdx++;
            showQuestion();
        }, 1500);
    }

    function selectAnswer(optionIdx) {
        if (answered) return;
        answered = true;
        clearInterval(timer);
        HawdajAudio.stopChallengeBg();

        const q = questions[currentIdx];
        const isCorrect = optionIdx === q.correct;
        const optBtns = els.options.querySelectorAll('.quiz-option');

        // Disable all options
        optBtns.forEach(btn => {
            const idx = parseInt(btn.dataset.idx);
            if (idx === optionIdx) {
                btn.classList.add(isCorrect ? 'correct' : 'wrong');
            }
            if (idx === q.correct && !isCorrect) {
                setTimeout(() => btn.classList.add('highlight-correct'), 300);
            }
            btn.classList.add('disabled');
        });

        if (isCorrect) {
            correctCount++;
            streak++;
            if (streak > bestStreak) bestStreak = streak;

            // Calculate points
            const data = HawdajData.get();
            let pts = data.points.correct;
            pts += Math.floor(timeLeft * (data.points.speed / TIMER_TOTAL)); // speed bonus
            if (streak >= 5) pts *= 3;
            else if (streak >= 3) pts *= 2;

            score += pts;
            els.scoreVal.textContent = score;

            // Character audio — perfectly alternate character to cheer
            const speaker = getNextSpeaker();
            HawdajAudio.playCharacter(speaker, 'cheer');
            HawdajAudio.SFX.correct();
            if (streak >= 3) HawdajAudio.SFX.streak();

            const rect = els.options.getBoundingClientRect();
            HawdajEffects.sparkle(rect.left + rect.width / 2, rect.top);
            HawdajEffects.goldenFlash();
            HawdajEffects.celebrationBurst();
            HawdajEffects.shake(els.question, 5, 400);
            HawdajEffects.scoreFloat(
                window.innerWidth / 2, window.innerHeight / 2,
                `+${pts}`, '#2ecc71'
            );

            els.charAzzam.className = 'game-char-img azzam celebrate';
            els.charJadel.className = 'game-char-img jadel celebrate';
            els.charAzzam.src = HawdajData.getCharacterPose('azzam', 'happy') || 'assets/char/azzam.jpeg';
            els.charJadel.src = HawdajData.getCharacterPose('jadel', 'happy') || 'assets/char/El jadel.jpeg';
            HawdajAudio.vibrate(50);
        } else {
            wrongCount++;
            streak = 0;
            els.streakEl.classList.add('hidden');

            // Character audio — alternate one to be sad
            const speaker = getNextSpeaker();
            HawdajAudio.playCharacter(speaker, 'sad');
            HawdajAudio.SFX.wrong();
            HawdajEffects.shake('#quiz-game');
            els.charAzzam.className = 'game-char-img azzam sad';
            els.charJadel.className = 'game-char-img jadel sad';
            els.charAzzam.src = HawdajData.getCharacterPose('azzam', 'sad') || 'assets/char/azzam.jpeg';
            els.charJadel.src = HawdajData.getCharacterPose('jadel', 'sad') || 'assets/char/El jadel.jpeg';
            HawdajAudio.vibrate([100, 50, 100]);
        }

        setTimeout(() => {
            currentIdx++;
            showQuestion();
        }, 1800);
    }

    function endGame() {
        clearInterval(timer);

        // Save score
        HawdajData.addScore(score, 'quiz');
        const data = HawdajData.get();
        if (bestStreak > data.player.bestStreak) {
            data.player.bestStreak = bestStreak;
            HawdajData.save();
        }

        // Update results screen
        document.getElementById('results-score').textContent = score;
        document.getElementById('stat-correct').textContent = correctCount;
        document.getElementById('stat-wrong').textContent = wrongCount;
        document.getElementById('stat-streak').textContent = bestStreak;

        // Stars
        const starRatio = correctCount / questions.length;
        const starsEarned = starRatio >= 0.9 ? 3 : starRatio >= 0.6 ? 2 : starRatio >= 0.3 ? 1 : 0;
        const stars = document.querySelectorAll('#result-stars .star');
        stars.forEach((star, i) => {
            star.className = 'star';
            if (i < starsEarned) {
                setTimeout(() => {
                    star.classList.add('earned');
                    HawdajAudio.SFX.star();
                }, 500 + i * 400);
            }
        });

        // Title
        const titles = ['حاول مرة أخرى!', 'لا بأس!', 'جيد! 👍', 'أحسنت! 🌟', 'ممتاز! 🏆'];
        const titleIdx = starsEarned === 0 ? (correctCount > 0 ? 1 : 0) : starsEarned + 1;
        document.getElementById('results-title').textContent = titles[titleIdx];

        // Navigate and celebrate
        HawdajApp.navigate('quiz-results');

        // Final game audio reaction
        const speaker = getNextSpeaker();
        if (starsEarned >= 2) {
            HawdajAudio.SFX.victory();
            if (HawdajAudio.SFX.applause) HawdajAudio.SFX.applause();
            HawdajAudio.playCharacter(speaker, 'win').then(played => {
                if (!played) HawdajAudio.playCharacter(speaker, 'cheer');
            });
            setTimeout(() => HawdajEffects.celebrationBurst(), 300);
            setTimeout(() => HawdajEffects.confetti(window.innerWidth / 2, window.innerHeight / 2), 600); // More effects
        } else {
            HawdajAudio.SFX.wrong();
            HawdajAudio.playCharacter(speaker, 'lose').then(played => {
                if (!played) HawdajAudio.playCharacter(speaker, 'sad');
            });
        }
    }

    // Lifelines
    function useFiftyFifty() {
        if (lifelines.fiftyFifty <= 0 || answered) return;
        lifelines.fiftyFifty--;
        const data = HawdajData.get();
        if (data.player.powerups && data.player.powerups['5050'] > 0) {
            data.player.powerups['5050']--;
            HawdajData.save();
        }
        updateLifelineUI();

        const q = questions[currentIdx];
        const optBtns = els.options.querySelectorAll('.quiz-option');
        const wrongOptions = [];

        optBtns.forEach(btn => {
            const idx = parseInt(btn.dataset.idx);
            if (idx !== q.correct) wrongOptions.push(btn);
        });

        shuffleArrayInPlace(wrongOptions);
        wrongOptions.slice(0, 2).forEach(btn => {
            btn.classList.add('disabled');
            btn.style.opacity = '0.2';
        });

        HawdajAudio.SFX.whoosh();
        // Powerup character audio
        const speaker = getNextSpeaker();
        HawdajAudio.playCharacter(speaker, 'powerup');
    }

    function useSkip() {
        if (lifelines.skip <= 0 || answered) return;
        lifelines.skip--;
        const data = HawdajData.get();
        if (data.player.powerups && data.player.powerups.skip > 0) {
            data.player.powerups.skip--;
            HawdajData.save();
        }
        updateLifelineUI();

        answered = true;
        clearInterval(timer);
        HawdajAudio.SFX.whoosh();
        const speaker = getNextSpeaker();
        HawdajAudio.playCharacter(speaker, 'powerup');

        currentIdx++;
        setTimeout(() => showQuestion(), 300);
    }

    function useHint() {
        if (lifelines.hint <= 0 || answered) return;
        lifelines.hint--;
        const data = HawdajData.get();
        if (data.player.powerups && data.player.powerups.hint > 0) {
            data.player.powerups.hint--;
            HawdajData.save();
        }
        updateLifelineUI();

        const q = questions[currentIdx];
        if (q.hint) {
            HawdajApp.showToast(`💡 ${q.hint}`, 'info');
        } else {
            HawdajApp.showToast('💡 لا يوجد تلميح لهذا السؤال', 'info');
        }
        HawdajAudio.SFX.tap();
        const speaker = getNextSpeaker();
        HawdajAudio.playCharacter(speaker, 'powerup');
    }

    function updateLifelineUI() {
        els.count5050 && (els.count5050.textContent = lifelines.fiftyFifty);
        els.countSkip && (els.countSkip.textContent = lifelines.skip);
        els.countHint && (els.countHint.textContent = lifelines.hint);

        if (els.lifeline5050) els.lifeline5050.classList.toggle('used', lifelines.fiftyFifty <= 0);
        if (els.lifelineSkip) els.lifelineSkip.classList.toggle('used', lifelines.skip <= 0);
        if (els.lifelineHint) els.lifelineHint.classList.toggle('used', lifelines.hint <= 0);
    }

    function cleanup() {
        clearInterval(timer);
        answered = true;
    }

    // Utility
    function shuffleArray(arr) {
        const a = [...arr];
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        return a;
    }

    function shuffleArrayInPlace(arr) {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [arr[i], arr[j]] = [arr[j], arr[i]];
        }
        return arr;
    }

    return {
        startGame, selectAnswer, cleanup,
        useFiftyFifty, useSkip, useHint
    };
})();
