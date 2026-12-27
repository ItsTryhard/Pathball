// rank.js - system rang: Bronze, Silver, Gold, Platinum, Diamond (każda ranga ma tiery 1-3),
// zmiana "elo" po meczu rankingowym i okienko z wynikiem meczu.
// Wczytywane przez online.js dopiero wtedy, gdy jest potrzebne (window.PathballRank).

(function () {
    const RANKS = ["Bronze", "Silver", "Gold", "Platinum", "Diamond"];
    const RANK_COLORS = ["#cd7f32", "#cbd5e1", "#facc15", "#5eead4", "#7dd3fc"];
    const TIERS_PER_RANK = 3;
    const POINTS_PER_TIER = 100;                              // 0-99 "elo" w tierze, od 100 awans
    const MAX_TIER_INDEX = RANKS.length * TIERS_PER_RANK - 1;  // 14 = Diamond 3 (najwyższy tier)
    const START_RATING = 0;                                   // nowe konto zaczyna od Bronze 1, 0 elo
    const RANKED_TARGET = 1;                                  // mecz rankingowy trwa do 3 punktów

    // Siła zmian: K = 40 daje +/-20 przy równych rywalach, a zakres jest ograniczony do 5-40
    const K = 40;
    const MIN_CHANGE = 5;
    const MAX_CHANGE = 40;

    // Cały ranking to jedna liczba: tier ma 100 punktów (Bronze 1 = 0-99, Bronze 2 = 100-199, ..., Diamond 3 = 1400+).
    // Awans i spadek rangi wynikają z samej liczby: 100 lub więcej to następny tier, poniżej 0 elo to poprzedni.
    function rankInfo(rating) {
        const value = Math.max(0, Math.floor(Number(rating)) || 0);
        const tierIndex = Math.min(MAX_TIER_INDEX, Math.floor(value / POINTS_PER_TIER));
        const rankIndex = Math.floor(tierIndex / TIERS_PER_RANK);
        const tier = (tierIndex % TIERS_PER_RANK) + 1;

        return {
            rating: value,
            tierIndex,
            rankIndex,
            rank: RANKS[rankIndex],
            tier,
            elo: value - tierIndex * POINTS_PER_TIER,   // w najwyższym tierze może przekroczyć 99
            label: RANKS[rankIndex] + " " + tier,
            color: RANK_COLORS[rankIndex]
        };
    }

    // Ile elo zdobywa zwycięzca (a traci przegrany). Im silniejszy był pokonany rywal, tym więcej:
    // wygrana z lepszym gracz daje dużo, z gorszym mało. Obaj gracze liczą to z tych samych dwóch wartości,
    // więc wynik jest identyczny po obu stronach.
    function eloChange(winnerRating, loserRating) {
        const expected = 1 / (1 + Math.pow(10, (loserRating - winnerRating) / 400));
        const raw = K * (1 - expected);

        return Math.round(Math.min(MAX_CHANGE, Math.max(MIN_CHANGE, raw)));
    }

    // ===== Okienko wyniku meczu rankingowego =====
    const style = document.createElement("style");
    style.textContent = `
        .rankOverlay {
            position: fixed;
            inset: 0;
            z-index: 1000;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
            background: rgba(8, 13, 24, 0.86);
            backdrop-filter: blur(6px);
            -webkit-backdrop-filter: blur(6px);
        }

        .rankCard {
            width: min(100%, 360px);
            max-height: calc(100dvh - 40px);
            overflow-y: auto;
            padding: 26px 22px 22px;
            text-align: center;
            color: #f8fafc;
            border: 1px solid rgba(148, 163, 184, 0.25);
            border-radius: 24px;
            background: linear-gradient(145deg, rgba(24, 35, 57, 0.97), rgba(11, 18, 32, 0.98));
            box-shadow: 0 32px 90px rgba(0, 0, 0, 0.5);
        }

        .rankTitle { margin: 0 0 6px; color: #93c5fd; font-size: 13px; font-weight: 800; letter-spacing: 0.28em; }
        .rankHeadline { margin: 4px 0; font-size: 34px; font-weight: 800; letter-spacing: 0.06em; }
        .rankReason { margin: 0 0 4px; color: #a7b3c7; font-size: 14px; }
        .rankScore { margin: 6px 0 12px; font-size: 20px; font-weight: 800; }
        .rankDelta { margin: 6px 0; font-size: 28px; font-weight: 800; }
        .rankLabel { margin: 2px 0; font-size: 22px; font-weight: 800; }
        .rankSub { margin: 2px 0 10px; color: #a7b3c7; font-size: 14px; }
        .rankBanner { margin: 0 0 8px; font-size: 15px; font-weight: 800; letter-spacing: 0.12em; }
        .rankBar { height: 10px; margin: 6px 0 18px; overflow: hidden; border-radius: 999px; background: rgba(148, 163, 184, 0.2); }
        .rankBarFill { height: 100%; border-radius: 999px; background: #3b82f6; }

        .rankCard button {
            display: block;
            width: 210px;
            margin: 8px auto 0;
        }

        .rankCard button.rankNext { background: linear-gradient(135deg, #16a34a, #15803d); }

        .rankCard button.rankMenu {
            border-color: rgba(148, 163, 184, 0.2);
            background: rgba(51, 65, 85, 0.8);
            box-shadow: none;
        }
    `;
    document.head.appendChild(style);

    let overlay = null;

    function hideResult() {
        if (overlay) {
            overlay.remove();
            overlay = null;
        }
    }

    function text(tag, className, content, color) {
        const element = document.createElement(tag);
        element.className = className;
        element.textContent = content;
        if (color) element.style.color = color;
        return element;
    }

    const REASONS = {
        points: "First to " + RANKED_TARGET + " points",
        "surrender-self": "You surrendered",
        "surrender-opponent": "Your opponent surrendered",
        forfeit: "Your opponent left the match",
        disconnected: "You were disconnected from the match"
    };

    // won: czy wygraliśmy, reason: patrz REASONS, scores: wynik meczu, before/after: rankInfo przed i po,
    // delta: zmiana elo, onNext: "Find new match", onMenu: "Back to menu"
    function showResult({ won, reason, scores, before, after, delta, onNext, onMenu }) {
        hideResult();

        const promoted = after.tierIndex > before.tierIndex;
        const demoted = after.tierIndex < before.tierIndex;
        const sign = delta > 0 ? "+" : delta < 0 ? "−" : "±";

        const card = document.createElement("div");
        card.className = "rankCard";
        card.append(
            text("p", "rankTitle", "RANKED"),
            text("div", "rankHeadline", won ? "VICTORY" : "DEFEAT", won ? "#22c55e" : "#ef4444"),
            text("p", "rankReason", REASONS[reason] || "")
        );

        if (scores) card.append(text("div", "rankScore", scores.join(" : ")));

        card.append(text("div", "rankDelta", sign + Math.abs(delta) + " elo", delta > 0 ? "#22c55e" : delta < 0 ? "#ef4444" : "#94a3b8"));

        if (promoted) card.append(text("p", "rankBanner", "PROMOTED!", "#22c55e"));
        if (demoted) card.append(text("p", "rankBanner", "DEMOTED", "#ef4444"));

        card.append(text("div", "rankLabel", after.label, after.color));
        if (before.label !== after.label) card.append(text("p", "rankSub", before.label + " → " + after.label));

        const bar = document.createElement("div");
        bar.className = "rankBar";
        const fill = document.createElement("div");
        fill.className = "rankBarFill";
        fill.style.width = Math.min(100, after.elo) + "%";
        bar.appendChild(fill);
        card.append(bar);

        const next = text("button", "rankNext", "Find new match");
        next.onclick = () => {
            hideResult();
            if (onNext) onNext();
        };

        const menu = text("button", "rankMenu", "Back to menu");
        menu.onclick = () => {
            hideResult();
            if (onMenu) onMenu();
        };

        card.append(next, menu);

        overlay = document.createElement("div");
        overlay.className = "rankOverlay";
        overlay.appendChild(card);
        document.body.appendChild(overlay);

        next.focus();
    }

    window.PathballRank = {
        RANKS, TIERS_PER_RANK, POINTS_PER_TIER, START_RATING, RANKED_TARGET,
        rankInfo, eloChange, showResult, hideResult
    };
})();
