/* ============================================
   HAWDAJ GAME — Leaderboard & Competitions
   (Real-time Firebase Leaderboard)
   ============================================ */

const LeaderboardManager = (() => {
    let currentTab = 'overall';

    function init() {
        setupTabs();
        renderLeaderboard('overall');
        renderCompetition();

        // Listen for real-time Firebase leaderboard updates
        window.addEventListener('HawdajDataUpdated', () => {
            renderLeaderboard(currentTab);
        });
    }

    function setupTabs() {
        document.querySelectorAll('#lb-tabs .tab').forEach(tab => {
            tab.addEventListener('click', () => {
                document.querySelectorAll('#lb-tabs .tab').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                currentTab = tab.dataset.lb;
                renderLeaderboard(currentTab);
            });
        });
    }

    function renderLeaderboard(type) {
        currentTab = type;
        const data = HawdajData.get();
        let entries = [...(data.leaderboard || [])];

        // Sort by total score (all types use the same global score from Firebase)
        entries.sort((a, b) => b.score - a.score);

        // Top 3 Podium
        const top3Container = document.getElementById('lb-top3');
        top3Container.innerHTML = '';

        if (entries.length >= 1) {
            // Show in order: 2nd, 1st, 3rd
            const order = entries.length >= 3 ? [1, 0, 2] : entries.length >= 2 ? [1, 0] : [0];
            const classes = ['second', 'first', 'third'];
            const medals = [
                '<img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Activities/2nd%20Place%20Medal.png" class="ui-anim-icon">',
                '<img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Activities/1st%20Place%20Medal.png" class="ui-anim-icon">',
                '<img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Activities/3rd%20Place%20Medal.png" class="ui-anim-icon">'
            ];

            order.forEach((idx, i) => {
                if (!entries[idx]) return;
                const e = entries[idx];
                const isCurrentPlayer = e.name === data.player.name;
                const podium = document.createElement('div');
                podium.className = `lb-podium ${classes[i]}${isCurrentPlayer ? ' is-me' : ''}`;
                podium.style.animation = `fadeInUp 0.5s ease ${0.2 + i * 0.15}s both`;
                podium.innerHTML = `
                    <div class="lb-avatar" style="display:flex; justify-content:center; align-items:center;">${HawdajData.getAvatarHTML(e.emoji, classes[i] === 'first' ? 48 : 36)}</div>
                    <span class="lb-name">${isCurrentPlayer ? '⭐ ' + e.name : e.name}</span>
                    <span class="lb-pts">${e.score.toLocaleString()} نقطة</span>
                    <div class="lb-pedestal">${medals[i]}</div>
                `;
                top3Container.appendChild(podium);
            });
        }

        // Rest of list (4th onwards)
        const listContainer = document.getElementById('lb-list');
        listContainer.innerHTML = '';

        // Find current player rank
        const playerRank = entries.findIndex(e => e.name === data.player.name);

        entries.slice(3, 20).forEach((e, i) => {
            const isCurrentPlayer = e.name === data.player.name;
            const row = document.createElement('div');
            row.className = `lb-row${isCurrentPlayer ? ' is-me' : ''}`;
            row.style.animation = `fadeInUp 0.4s ease ${0.5 + i * 0.06}s both`;
            row.innerHTML = `
                <span class="lb-rank">${i + 4}</span>
                <div class="lb-row-avatar" style="display:flex; justify-content:center; align-items:center;">${HawdajData.getAvatarHTML(e.emoji, 28)}</div>
                <span class="lb-row-name">${isCurrentPlayer ? '⭐ ' + e.name : e.name}</span>
                <span class="lb-row-pts">${e.score.toLocaleString()} ${HawdajData.getCurrencyHTML(16)}</span>
            `;
            listContainer.appendChild(row);
        });

        // Show current player position if not in top 20
        if (playerRank >= 20 && data.player.name) {
            const myRow = document.createElement('div');
            myRow.className = 'lb-row is-me lb-separator';
            myRow.innerHTML = `
                <span class="lb-rank">${playerRank + 1}</span>
                <div class="lb-row-avatar" style="display:flex; justify-content:center; align-items:center;">${HawdajData.getAvatarHTML(data.player.emoji, 28)}</div>
                <span class="lb-row-name">⭐ ${data.player.name} (أنت)</span>
                <span class="lb-row-pts">${data.player.totalScore.toLocaleString()} ${HawdajData.getCurrencyHTML(16)}</span>
            `;
            listContainer.appendChild(myRow);
        }

        if (entries.length === 0) {
            listContainer.innerHTML = `
                <div style="text-align:center; padding:40px; color:var(--text-secondary);">
                    <div style="font-size:3rem; margin-bottom:12px;">
                        <img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Activities/Trophy.png" style="width:1em; height:1em; display:inline-block;">
                    </div>
                    <p>لا يوجد لاعبين بعد. كن أول متصدر!</p>
                </div>
            `;
        }

        // Update total players count
        const countEl = document.getElementById('lb-player-count');
        if (countEl) countEl.textContent = entries.length;
    }

    function renderCompetition() {
        const data = HawdajData.get();
        const activeComp = data.competitions.find(c => {
            const end = new Date(c.endDate);
            return end > new Date() && c.active;
        });

        const container = document.getElementById('active-competition');
        if (!activeComp) {
            container.classList.add('hidden');
            return;
        }

        container.classList.remove('hidden');
        document.getElementById('comp-prize').innerHTML = activeComp.prize || '<img src="https://raw.githubusercontent.com/Tarikul-Islam-Anik/Animated-Fluent-Emojis/master/Emojis/Activities/Trophy.png" class="ui-anim-icon">';
        document.getElementById('comp-title').textContent = activeComp.name;
        document.getElementById('comp-desc').textContent = activeComp.description || 'شارك واربح!';

        // Countdown
        updateCountdown(activeComp.endDate);
    }

    function updateCountdown(endDate) {
        const end = new Date(endDate);
        const now = new Date();
        const diff = end - now;

        if (diff <= 0) {
            document.getElementById('comp-countdown').textContent = 'انتهت المسابقة';
            return;
        }

        const days = Math.floor(diff / (1000 * 60 * 60 * 24));
        const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
        const mins = Math.floor((diff / (1000 * 60)) % 60);

        document.getElementById('comp-countdown').textContent =
            `⏰ متبقي ${days} يوم و ${hours} ساعة و ${mins} دقيقة`;
    }

    return { init, renderLeaderboard, renderCompetition };
})();
