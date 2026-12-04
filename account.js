import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged,
    updateProfile
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getDatabase, ref, set, get } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

// Keep this configuration in sync with online.js.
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

// Firebase Email/Password requires an email-shaped identifier. This private,
// deterministic address lets players use a username in the UI without needing
// or providing a real email address. Firebase Auth enforces uniqueness.
const AUTH_DOMAIN = "users.pathball-9d69e.firebaseapp.com";

const byId = id => document.getElementById(id);
const form = byId("accountForm");
const usernameInput = byId("accountUsername");
const passwordInput = byId("accountPassword");
const submitButton = byId("accountSubmit");
const message = byId("accountMessage");
const status = byId("accountStatus");
const signedOutView = byId("signedOutView");
const signedInView = byId("signedInView");
const signedInUsername = byId("signedInUsername");
const signedInMessage = byId("signedInMessage");

let activeMode = "login";

function normalizeUsername(value) {
    return value.trim().toLowerCase();
}

function validUsername(value) {
    return /^[a-z0-9_]{3,20}$/.test(value);
}

function authEmail(username) {
    return `${username}@${AUTH_DOMAIN}`;
}

function setMessage(text, isError = false) {
    message.textContent = text;
    message.classList.toggle("error", isError);
    message.classList.toggle("success", !isError && Boolean(text));
}

function friendlyError(error) {
    switch (error?.code) {
        case "auth/email-already-in-use":
            return "This username is already taken.";
        case "auth/invalid-credential":
        case "auth/wrong-password":
        case "auth/user-not-found":
            return "Incorrect username or password.";
        case "auth/weak-password":
            return "Password must contain at least 6 characters.";
        case "auth/too-many-requests":
            return "Too many attempts. Please wait a while and try again.";
        case "auth/network-request-failed":
            return "Network error. Check your internet connection.";
        case "auth/operation-not-allowed":
            return "Email/Password sign-in is not enabled in Firebase Authentication.";
        case "auth/invalid-email":
            return "This username cannot be used. Try another one.";
        case "PERMISSION_DENIED":
            return "Account created, but the profile could not be saved. Check the Realtime Database rules.";
        default:
            return error?.message || "Something went wrong. Please try again.";
    }
}

function setMode(mode) {
    activeMode = mode;
    const login = mode === "login";
    byId("showLogin").classList.toggle("active", login);
    byId("showRegister").classList.toggle("active", !login);
    byId("showLogin").setAttribute("aria-selected", String(login));
    byId("showRegister").setAttribute("aria-selected", String(!login));
    submitButton.textContent = login ? "Log in" : "Create account";
    passwordInput.autocomplete = login ? "current-password" : "new-password";
    setMessage("");
}

byId("showLogin").addEventListener("click", () => setMode("login"));
byId("showRegister").addEventListener("click", () => setMode("register"));

form.addEventListener("submit", async event => {
    event.preventDefault();
    const username = normalizeUsername(usernameInput.value);
    const password = passwordInput.value;

    if (!validUsername(username)) {
        setMessage("Username must be 3–20 characters and use only letters, numbers or underscores.", true);
        return;
    }
    if (password.length < 6) {
        setMessage("Password must contain at least 6 characters.", true);
        return;
    }

    submitButton.disabled = true;
    setMessage(activeMode === "login" ? "Logging in…" : "Creating account…");

    try {
        const email = authEmail(username);

        if (activeMode === "register") {
            const credential = await createUserWithEmailAndPassword(auth, email, password);
            await updateProfile(credential.user, { displayName: username });
            await set(ref(db, `users/${credential.user.uid}`), {
                username,
                usernameLower: username,
                createdAt: Date.now()
            });
            passwordInput.value = "";
            setMessage("");
        } else {
            const credential = await signInWithEmailAndPassword(auth, email, password);
            // Older accounts may not have a profile if a previous profile write failed.
            const profileSnapshot = await get(ref(db, `users/${credential.user.uid}`));
            if (!profileSnapshot.exists()) {
                await set(ref(db, `users/${credential.user.uid}`), {
                    username,
                    usernameLower: username,
                    createdAt: Date.now()
                });
            }
            passwordInput.value = "";
            setMessage("");
        }
    } catch (error) {
        console.error("Pathball account error:", error);
        setMessage(friendlyError(error), true);
    } finally {
        submitButton.disabled = false;
    }
});

byId("accountSignOut").addEventListener("click", async () => {
    try {
        await signOut(auth);
        signedInMessage.textContent = "";
    } catch (error) {
        signedInMessage.textContent = friendlyError(error);
    }
});

onAuthStateChanged(auth, async user => {
    if (!user) {
        signedOutView.classList.remove("hidden");
        signedInView.classList.add("hidden");
        status.textContent = "Guest";
        return;
    }

    let username = user.displayName || "Player";
    try {
        const profile = await get(ref(db, `users/${user.uid}`));
        if (profile.exists() && profile.val().username) {
            username = profile.val().username;
        }
    } catch (error) {
        console.warn("Could not load Pathball profile:", error);
    }

    signedInUsername.textContent = username;
    signedOutView.classList.add("hidden");
    signedInView.classList.remove("hidden");
    status.textContent = "Logged in";
});
