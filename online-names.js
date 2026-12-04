import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
    getDatabase, ref, get, set, onValue, onDisconnect, remove
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

// This must match the Firebase project used by online.js and account.js.
const firebaseConfig = {
    apiKey: "AIzaSyCzEV2gAMv-ncevuJ3wps-ksGPl6K0MBAk",
    authDomain: "pathball-9d69e.firebaseapp.com",
    databaseURL: "https://pathball-9d69e-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "pathball-9d69e",
    appId: "1:337231326041:web:a51c0df385b1aafbd77a48"
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

const names = { 1: "Player 1", 2: "Player 2", 3: "Player 3", 4: "Player 4" };
let currentUser = null;
let currentUsername = null;
let currentRoom = null;
let currentSeat = null;
let unsubscribeNames = null;
let pollTimer = null;

function safeName(value, fallback) {
    if (typeof value !== "string") return fallback;
    const trimmed = value.trim();
    return trimmed ? trimmed.slice(0, 20) : fallback;
}

// Update only the visible player labels in the online game UI.
// Game logic, scores, local games and bot games are not changed.
function applyNames() {
    const turn = document.getElementById("turnInfo");
    if (turn) {
        const original = turn.textContent;
        const updated = original.replace(/\bPlayer\s+([1-4])\b/g, (_, n) => names[n] || `Player ${n}`);
        if (updated !== original) turn.textContent = updated;
    }

    document.querySelectorAll(".score .player").forEach((card, index) => {
        const number = card.id === "playerCard3" ? 3 :
            card.id === "playerCard4" ? 4 : index + 1;
        if (number < 1 || number > 4) return;

        // The player label is a text node between the colored dot and score.
        const score = card.querySelector("strong");
        if (!score) return;
        const labelNode = Array.from(card.childNodes).find(node =>
            node.nodeType === Node.TEXT_NODE && /\bPlayer\s+[1-4]\b/.test(node.textContent)
        );
        if (labelNode) labelNode.textContent = names[number] || `Player ${number}`;
    });
}

const observer = new MutationObserver(() => applyNames());
observer.observe(document.body, { childList: true, subtree: true, characterData: true });

async function getMyUsername(user) {
    if (!user) return null;
    try {
        const snapshot = await get(ref(db, `users/${user.uid}`));
        const value = snapshot.exists() ? snapshot.val()?.username : null;
        return safeName(value || user.displayName, "Player");
    } catch (error) {
        console.warn("Pathball: couldn't read own account profile.", error);
        return safeName(user.displayName, "Player");
    }
}

async function stopTrackingRoom() {
    if (unsubscribeNames) {
        unsubscribeNames();
        unsubscribeNames = null;
    }

    if (currentRoom && currentSeat) {
        const ownNameRef = ref(db, `rooms/${currentRoom}/playerNames/${currentSeat}`);
        try {
            await onDisconnect(ownNameRef).cancel();
            await remove(ownNameRef);
        } catch (error) {
            // The room may already have been deleted or the connection lost.
        }
    }

    currentRoom = null;
    currentSeat = null;
    names[1] = "Player 1";
    names[2] = "Player 2";
    names[3] = "Player 3";
    names[4] = "Player 4";
    applyNames();
}

async function startTrackingRoom(room, seat) {
    if (!room || !seat || !window.online?.active) return;
    if (room === currentRoom && seat === currentSeat) return;

    await stopTrackingRoom();
    currentRoom = room;
    currentSeat = seat;

    const myName = currentUsername || `Player ${seat}`;
    const ownNameRef = ref(db, `rooms/${room}/playerNames/${seat}`);

    try {
        await set(ownNameRef, myName);
        onDisconnect(ownNameRef).remove();
    } catch (error) {
        console.warn("Pathball: couldn't publish player name.", error);
    }

    unsubscribeNames = onValue(ref(db, `rooms/${room}/playerNames`), snapshot => {
        const data = snapshot.val() || {};
        for (let player = 1; player <= 4; player++) {
            names[player] = safeName(data[player], `Player ${player}`);
        }
        applyNames();
    });
}

onAuthStateChanged(auth, async user => {
    currentUser = user;
    currentUsername = await getMyUsername(user);
    // Refresh our name if auth state changes while already in a room.
    if (window.online?.active && window.online.room) {
        await startTrackingRoom(window.online.room, window.online.me);
    }
});

pollTimer = setInterval(() => {
    const game = window.online;
    if (game?.active && game.room && game.me) {
        startTrackingRoom(game.room, game.me);
    } else if (currentRoom) {
        stopTrackingRoom();
    }
}, 300);

window.addEventListener("beforeunload", () => {
    if (unsubscribeNames) unsubscribeNames();
});
