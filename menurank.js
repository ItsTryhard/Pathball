// menurank.js - ranga zalogowanego gracza w menu głównym (nad przyciskami Play vs friend / Play vs bot).
//
// Jak podłączyć: dodaj do index.html jedną linijkę, np. przed </body>:
//     <script src="menurank.js"></script>
//
// Gdzie pojawia się ranga:
//  - jeśli w index.html jest element z id="menuRank" (np. <span id="menuRank"></span> obok nazwy konta),
//    ranga trafia do niego;
//  - w przeciwnym razie plakietka jest wstawiana tuż nad przyciskami menu (element .buttons).
// Bez konta nic się nie pokazuje.
//
// Konto: funkcja window.getPathballAccount() z kodu kont zwraca { id, nickname } (albo null; może zwrócić Promise).
// Gdy takiej funkcji nie ma, używamy zalogowanego (nieanonimowego) konta Firebase.
// Ranga leży w bazie pod ranks/<id konta> (zapisuje ją online.js po meczach rankingowych).

(function () {
    const FIREBASE = "https://www.gstatic.com/firebasejs/10.14.1/";

    // Publiczna konfiguracja Firebase (taka sama jak w online.js)
    const CONFIG = {
        apiKey: "AIzaSyCzEV2gAMv-ncevuJ3wps-ksGPl6K0MBAk",
        authDomain: "pathball-9d69e.firebaseapp.com",
        databaseURL: "https://pathball-9d69e-default-rtdb.europe-west1.firebasedatabase.app",
        projectId: "pathball-9d69e",
        appId: "1:337231326041:web:a51c0df385b1aafbd77a48"
    };

    // Wszystko, co sięga do sieci, jest w obiekcie api, żeby dało się to podmienić w testach
    const api = {
        retries: 8,          // konto bywa gotowe dopiero po chwili po wczytaniu strony
        retryMs: 1500,
        appPromise: null,
        rankScript: null
    };
    window.PathballMenuRank = api;

    function safeKey(value) {
        return String(value).replace(/[.#$\[\]\/]/g, "_");
    }

    function loadApp() {
        if (!api.appPromise) {
            api.appPromise = import(FIREBASE + "firebase-app.js")
                .then(module => (module.getApps().length ? module.getApp() : module.initializeApp(CONFIG)));
        }

        return api.appPromise;
    }

    api.getAccount = async function () {
        try {
            if (typeof window.getPathballAccount === "function") {
                const account = await window.getPathballAccount();
                return account && account.id ? { id: safeKey(account.id), nickname: account.nickname || "" } : null;
            }

            const app = await loadApp();
            const auth = (await import(FIREBASE + "firebase-auth.js")).getAuth(app);
            if (auth.authStateReady) await auth.authStateReady();

            const user = auth.currentUser;
            return user && !user.isAnonymous ? { id: safeKey(user.uid), nickname: user.displayName || "" } : null;
        } catch (e) {
            console.warn("Menu rank: account lookup failed:", e);
            return null;
        }
    };

    api.readRating = async function (uid) {
        const app = await loadApp();
        const database = await import(FIREBASE + "firebase-database.js");
        const snap = await database.get(database.ref(database.getDatabase(app), "ranks/" + uid));
        const value = snap.val();

        return value && Number.isFinite(value.rating) ? value.rating : null;
    };

    // rank.js daje nazwy rang, kolory i początkową ocenę nowego konta
    api.loadRankLib = function () {
        if (window.PathballRank) return Promise.resolve(window.PathballRank);

        if (!api.rankScript) {
            api.rankScript = new Promise(resolve => {
                const script = document.createElement("script");
                script.src = "rank.js";
                script.onload = () => resolve(window.PathballRank || null);
                script.onerror = () => resolve(null);
                document.head.appendChild(script);
            });
        }

        return api.rankScript;
    };

    function injectStyle() {
        if (document.getElementById("menuRankStyle")) return;

        const style = document.createElement("style");
        style.id = "menuRankStyle";
        style.textContent = `
            .menuRank {
                display: inline-flex;
                align-items: center;
                gap: 8px;
                margin: 0 auto 14px;
                padding: 6px 14px;
                border: 1px solid rgba(148, 163, 184, 0.25);
                border-radius: 999px;
                background: rgba(15, 23, 42, 0.7);
                color: #e2e8f0;
                font-size: 14px;
                font-weight: 700;
            }
            .menuRankWrap { display: flex; justify-content: center; }
            .menuRankDot { width: 11px; height: 11px; border-radius: 50%; }
            .menuRankElo { color: #94a3b8; font-size: 12px; font-weight: 600; }
        `;
        document.head.appendChild(style);
    }

    // Miejsce na plakietkę: własny element #menuRank albo nowy tuż nad przyciskami menu
    function mountPoint() {
        let holder = document.getElementById("menuRank");
        if (holder) return holder;

        const buttons = document.querySelector(".buttons");
        if (!buttons || !buttons.parentElement) return null;

        holder = document.createElement("div");
        holder.id = "menuRank";
        holder.className = "menuRankWrap";
        buttons.parentElement.insertBefore(holder, buttons);
        return holder;
    }

    api.hide = function () {
        const holder = document.getElementById("menuRank");
        if (holder) holder.textContent = "";
    };

    // info: wynik PathballRank.rankInfo()
    api.render = function (info) {
        injectStyle();

        const holder = mountPoint();
        if (!holder) return;

        const dot = document.createElement("span");
        dot.className = "menuRankDot";
        dot.style.background = info.color;

        const name = document.createElement("span");
        name.className = "menuRankName";
        name.textContent = info.label;
        name.style.color = info.color;

        const elo = document.createElement("span");
        elo.className = "menuRankElo";
        elo.textContent = info.elo + " elo";

        const badge = document.createElement("div");
        badge.className = "menuRank";
        badge.title = "Your ranked rating";
        badge.append(dot, name, elo);

        holder.textContent = "";
        holder.appendChild(badge);
    };

    api.refresh = async function (attempt = 0) {
        const account = await api.getAccount();

        if (!account) {
            api.hide();
            if (attempt < api.retries) setTimeout(() => api.refresh(attempt + 1), api.retryMs);
            return;
        }

        const lib = await api.loadRankLib();
        if (!lib) return;

        let rating;
        try {
            rating = await api.readRating(account.id);
        } catch (e) {
            console.warn("Menu rank: could not read the rank:", e);
            return;
        }

        api.render(lib.rankInfo(rating === null ? lib.START_RATING : rating));
    };

    // Start po wczytaniu strony (żeby menu już istniało); setTimeout daje też możliwość podmiany api w testach
    function start() {
        setTimeout(() => api.refresh(), 0);
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
    else start();
})();
