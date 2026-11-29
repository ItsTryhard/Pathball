// gameover.js - okienka gry:
//  - "Game over": kto wygrał, wynik oraz przyciski Rematch i Back to menu (showGameOver),
//  - wybór trybu gry z przyjacielem (showModeSelect).
// Wczytywane przez script.js dopiero wtedy, gdy są potrzebne.

(function () {
    const PLAYER_COLORS = ["#2563eb", "#ef4444", "#16a34a", "#eab308"];   // niebieski, czerwony, zielony, żółty

    const style = document.createElement("style");
    style.textContent = `
        .gameOverOverlay {
            position: fixed;
            inset: 0;
            z-index: 1000;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            background: rgba(8, 13, 24, 0.82);
            backdrop-filter: blur(6px);
            -webkit-backdrop-filter: blur(6px);
        }

        .gameOverCard {
            width: min(100%, 420px);
            max-height: calc(100dvh - 40px);
            overflow-y: auto;
            padding: 28px 22px 24px;
            text-align: center;
            color: #f8fafc;
            border: 1px solid rgba(148, 163, 184, 0.25);
            border-radius: 24px;
            background: linear-gradient(145deg, rgba(24, 35, 57, 0.96), rgba(11, 18, 32, 0.98));
            box-shadow: 0 32px 90px rgba(0, 0, 0, 0.5);
        }

        .gameOverTitle {
            margin: 0 0 8px;
            color: #93c5fd;
            font-size: 13px;
            font-weight: 800;
            letter-spacing: 0.28em;
        }

        .gameOverWinner {
            margin: 4px 0 6px;
            font-size: 32px;
            font-weight: 800;
        }

        .gameOverDetail {
            margin: 0 0 4px;
            color: #a7b3c7;
            font-size: 14px;
        }

        .gameOverScore {
            margin: 10px 0 20px;
            font-size: 20px;
            font-weight: 800;
        }

        .roundsSetting {
            margin: 18px 0 20px;
            text-align: left;
        }

        .roundsSetting label {
            display: flex;
            justify-content: space-between;
            gap: 12px;
            margin-bottom: 10px;
            color: #e2e8f0;
            font-weight: 700;
        }

        .roundsSetting output {
            color: #93c5fd;
        }

        .roundsSetting input {
            width: 100%;
            accent-color: #3b82f6;
        }

        .gameOverCard button {
            display: block;
            width: 210px;
            margin: 8px auto 0;
        }

        .gameOverCard .gameOverRematch {
            background: linear-gradient(135deg, #16a34a, #15803d);
        }

        .gameOverCard .gameModeOption {
            width: 100%;
            padding: 14px 16px;
            text-align: left;
            border: 1px solid rgba(148, 163, 184, 0.25);
            background: rgba(148, 163, 184, 0.1);
            box-shadow: none;
        }

        .gameOverCard .gameModeOption.selected {
            border-color: #3b82f6;
            background: rgba(37, 99, 235, 0.25);
        }

        .gameModeName {
            display: block;
            font-size: 17px;
        }

        .gameModeDesc {
            display: block;
            margin-top: 4px;
            color: #a7b3c7;
            font-size: 13px;
            font-weight: 400;
        }

        .gameOverCard .gameOverBack {
            border-color: rgba(148, 163, 184, 0.2);
            background: rgba(51, 65, 85, 0.8);
            box-shadow: none;
        }
    `;
    document.head.appendChild(style);

    let overlay = null;

    function winnerText(winner) {
        if (window.bot && window.bot.active) {
            return winner === window.bot.player ? "Bot wins!" : "You win!";
        }
        if (window.online && window.online.active) {
            return winner === window.online.me ? "You win!" : "Your opponent wins!";
        }
        return "Player " + winner + " wins!";
    }

    function colored(text, color) {
        const span = document.createElement("span");
        span.textContent = text;
        span.style.color = color;
        return span;
    }

    window.hideGameOver = function () {
        if (overlay) {
            overlay.remove();
            overlay = null;
        }
    };

    // Napis o wyniku punktu. Tryby dwuosobowe: "You win!" / "Bot wins!" / "Player 1 wins!".
    // Tryb 4 graczy: ktoś zdobywa punkt albo traci punkt (gol samobójczy, brak ruchu, poddanie się).
    function headlineFor(winner, loser, multi) {
        if (!multi) return { text: winnerText(winner), color: PLAYER_COLORS[winner - 1] };

        const me = window.online && window.online.active ? window.online.me : 0;

        if (winner) {
            return {
                text: winner === me ? "You score!" : "Player " + winner + " scores!",
                color: PLAYER_COLORS[winner - 1]
            };
        }

        return {
            text: loser === me ? "You lose a point" : "Player " + loser + " loses a point",
            color: PLAYER_COLORS[(loser || 1) - 1]
        };
    }

    // winner: gracz zdobywający punkt (0 = nikt), loser: gracz tracący punkt (tryb 4 graczy),
    // message: krótki opis, scores: punkty wszystkich graczy, onRematch: co zrobić po kliknięciu Rematch
    window.showGameOver = function ({ winner, loser, message, scores, score1, score2, onRematch }) {
        window.hideGameOver();

        const list = scores || [score1, score2];
        const headline = headlineFor(winner, loser, list.length > 2);

        const title = document.createElement("p");
        title.className = "gameOverTitle";
        title.textContent = "GAME OVER";

        const winnerEl = document.createElement("div");
        winnerEl.className = "gameOverWinner";
        winnerEl.textContent = headline.text;
        winnerEl.style.color = headline.color;

        const detail = document.createElement("p");
        detail.className = "gameOverDetail";
        detail.textContent = message || "";

        const score = document.createElement("div");
        score.className = "gameOverScore";
        list.forEach((value, index) => {
            if (index > 0) score.append(" : ");
            score.append(colored(String(value), PLAYER_COLORS[index]));
        });

        const rematch = document.createElement("button");
        rematch.className = "gameOverRematch";
        rematch.textContent = "Rematch";
        rematch.onclick = () => {
            window.hideGameOver();
            onRematch();
        };

        const back = document.createElement("button");
        back.className = "gameOverBack";
        back.textContent = "Back to menu";
        back.onclick = () => {
            window.hideGameOver();
            backToMenu();
        };

        const card = document.createElement("div");
        card.className = "gameOverCard";
        card.append(title, winnerEl, detail, score, rematch, back);

        overlay = document.createElement("div");
        overlay.className = "gameOverOverlay";
        overlay.appendChild(card);
        document.body.appendChild(overlay);

        rematch.focus();
    };

    window.showMatchOver = function ({ scores, rounds, onRematch }) {
        window.hideGameOver();

        const highestScore = Math.max(...scores);
        const winners = scores.reduce((players, value, index) => {
            if (value === highestScore) players.push(index + 1);
            return players;
        }, []);

        const title = document.createElement("p");
        title.className = "gameOverTitle";
        title.textContent = "MATCH OVER";

        const result = document.createElement("div");
        result.className = "gameOverWinner";
        result.textContent = winners.length === 1
            ? "Player " + winners[0] + " wins!"
            : "It's a tie!";
        result.style.color = winners.length === 1 ? PLAYER_COLORS[winners[0] - 1] : "#93c5fd";

        const detail = document.createElement("p");
        detail.className = "gameOverDetail";
        detail.textContent = rounds + (rounds === 1 ? " round played" : " rounds played");

        const score = document.createElement("div");
        score.className = "gameOverScore";
        scores.forEach((value, index) => {
            if (index > 0) score.append(" : ");
            score.append(colored(String(value), PLAYER_COLORS[index]));
        });

        const rematch = document.createElement("button");
        rematch.className = "gameOverRematch";
        rematch.textContent = "Rematch with same rules";
        rematch.onclick = () => {
            window.hideGameOver();
            onRematch();
        };

        const back = document.createElement("button");
        back.className = "gameOverBack";
        back.textContent = "Back to menu";
        back.onclick = () => {
            window.hideGameOver();
            backToMenu();
        };

        const card = document.createElement("div");
        card.className = "gameOverCard";
        card.append(title, result, detail, score, rematch, back);

        overlay = document.createElement("div");
        overlay.className = "gameOverOverlay";
        overlay.appendChild(card);
        document.body.appendChild(overlay);

        rematch.focus();
    };

    // Tryby gry z przyjacielem (id są zapisywane w script.js jako gameMode)
    const MODES = [
        { id: "normal", name: "Normal", desc: "One move per turn." },
        { id: "double", name: "2 moves in a row", desc: "Each turn has two moves. Bounces still give extra moves." },
        { id: "wide", name: "Wide goals", desc: "The goals are as wide as the whole pitch." },
        { id: "four", name: "4 players", desc: "Four players, four goals, square pitch. A goal gives the point to the player on the opposite side." },
        { id: "wrap", name: "Wrap-around", desc: "The side lines teleport the ball to the other side (no extra move)." }
    ];

    // current: aktualnie wybrany tryb, onChoose(id): po wyborze trybu,
    // onCancel + cancelLabel: dolny przycisk (domyślnie "Back to menu")
    // modes: opcjonalna lista id trybów do pokazania (domyślnie wszystkie)
    window.showModeSelect = function ({ current, onChoose, onCancel, cancelLabel, modes, rounds, showRounds }) {
        window.hideGameOver();

        const title = document.createElement("p");
        title.className = "gameOverTitle";
        title.textContent = "GAME MODE";

        const detail = document.createElement("p");
        detail.className = "gameOverDetail";
        detail.textContent = showRounds
            ? "Choose a game mode and number of rounds"
            : "Choose how you want to play";

        const card = document.createElement("div");
        card.className = "gameOverCard";
        card.append(title, detail);
        let selectedMode = current;

        for (const mode of MODES.filter(m => !modes || modes.includes(m.id))) {
            const button = document.createElement("button");
            button.className = "gameModeOption" + (mode.id === current ? " selected" : "");

            const name = document.createElement("span");
            name.className = "gameModeName";
            name.textContent = mode.name;

            const desc = document.createElement("span");
            desc.className = "gameModeDesc";
            desc.textContent = mode.desc;

            button.append(name, desc);
            button.onclick = () => {
                if (showRounds) {
                    selectedMode = mode.id;
                    card.querySelectorAll(".gameModeOption").forEach(option => {
                        option.classList.toggle("selected", option === button);
                    });
                    return;
                }

                window.hideGameOver();
                onChoose(mode.id);
            };
            card.appendChild(button);
        }

        if (showRounds) {
            const setting = document.createElement("div");
            setting.className = "roundsSetting";

            const label = document.createElement("label");
            const labelText = document.createElement("span");
            labelText.textContent = "Number of rounds";
            const value = document.createElement("output");
            value.textContent = String(rounds || 3);
            label.append(labelText, value);

            const slider = document.createElement("input");
            slider.type = "range";
            slider.min = "1";
            slider.max = "9";
            slider.step = "1";
            slider.value = String(rounds || 3);
            slider.setAttribute("aria-label", "Number of rounds");
            slider.oninput = () => {
                value.textContent = slider.value;
            };
            label.htmlFor = "matchRounds";
            slider.id = "matchRounds";
            setting.append(label, slider);
            card.appendChild(setting);

            const start = document.createElement("button");
            start.className = "gameOverRematch";
            start.textContent = "Start game";
            start.onclick = () => {
                const roundCount = Number(slider.value);
                window.hideGameOver();
                onChoose(selectedMode, roundCount);
            };
            card.appendChild(start);
        }

        const back = document.createElement("button");
        back.className = "gameOverBack";
        back.textContent = cancelLabel || "Back to menu";
        back.onclick = () => {
            window.hideGameOver();
            if (onCancel) onCancel();
            else backToMenu();
        };
        card.appendChild(back);

        overlay = document.createElement("div");
        overlay.className = "gameOverOverlay";
        overlay.appendChild(card);
        document.body.appendChild(overlay);
    };
})();
