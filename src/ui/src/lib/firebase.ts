import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import {
    getAuth,
    GoogleAuthProvider,
    signInWithPopup,
    signInWithRedirect,
    signOut,
    onAuthStateChanged,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    Auth,
    User
} from 'firebase/auth';
import {
    getFirestore,
    doc,
    setDoc,
    getDoc,
    collection,
    addDoc,
    query,
    where,
    orderBy,
    limit,
    getDocs,
    deleteDoc,
    serverTimestamp,
    increment,
    Firestore
} from 'firebase/firestore';

const firebaseConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
    firebaseConfig.apiKey &&
    firebaseConfig.apiKey !== 'your_api_key' &&
    firebaseConfig.projectId &&
    firebaseConfig.projectId !== 'your_project_id'
);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let googleProvider: GoogleAuthProvider | null = null;

if (isFirebaseConfigured) {
    try {
        app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
        auth = getAuth(app);
        db = getFirestore(app);
        googleProvider = new GoogleAuthProvider();
    } catch (err) {
        console.warn('Firebase initialization failed, falling back to Local Student Mode:', err);
    }
}

export { auth, db };

// --- Local Student Mode Fallback Storage ---
const LOCAL_USER_KEY = 'ncert_ai_local_user';
const LOCAL_PROFILES_KEY = 'ncert_ai_local_profiles';
const LOCAL_ACTIVITY_KEY = 'ncert_ai_local_activity';
const LOCAL_CHATS_KEY = 'ncert_ai_local_chats';
const LOCAL_MINDMAPS_KEY = 'ncert_ai_local_mindmaps';
const LOCAL_ASSESSMENTS_KEY = 'ncert_ai_local_assessments';

type AuthListener = (user: User | null) => void;
const localAuthListeners = new Set<AuthListener>();

function getLocalStorageJson<T>(key: string, fallback: T): T {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch {
        return fallback;
    }
}

function setLocalStorageJson(key: string, value: unknown): void {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
        console.warn('localStorage write failed:', e);
    }
}

function notifyLocalAuth(user: User | null) {
    localAuthListeners.forEach((cb) => cb(user));
}

function makeLocalUser(email: string, displayName?: string): User {
    const normalized = email.trim().toLowerCase();
    let hash = 0;
    for (let i = 0; i < normalized.length; i++) {
        hash = ((hash << 5) - hash + normalized.charCodeAt(i)) | 0;
    }
    const uid = 'local_' + Math.abs(hash).toString(36) + '_' + normalized.replace(/[^a-z0-9]/g, '').slice(0, 8);
    return {
        uid,
        email: normalized,
        displayName: displayName || normalized.split('@')[0] || 'Scholar',
    } as unknown as User;
}

export function subscribeToAuthChanges(callback: AuthListener): () => void {
    if (isFirebaseConfigured && auth) {
        return onAuthStateChanged(auth, callback);
    }
    localAuthListeners.add(callback);
    const saved = getLocalStorageJson<User | null>(LOCAL_USER_KEY, null);
    callback(saved);
    return () => {
        localAuthListeners.delete(callback);
    };
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
    if (isFirebaseConfigured && auth) {
        const cred = await signInWithEmailAndPassword(auth, email, password);
        return cred.user;
    }
    const user = makeLocalUser(email);
    setLocalStorageJson(LOCAL_USER_KEY, user);
    notifyLocalAuth(user);
    return user;
}

export async function registerWithEmail(email: string, password: string): Promise<User> {
    if (isFirebaseConfigured && auth) {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        return cred.user;
    }
    const user = makeLocalUser(email);
    setLocalStorageJson(LOCAL_USER_KEY, user);
    notifyLocalAuth(user);
    return user;
}

export async function signInWithGoogle(): Promise<User | null> {
    if (isFirebaseConfigured && auth && googleProvider) {
        try {
            const cred = await signInWithPopup(auth, googleProvider);
            return cred.user;
        } catch (err: any) {
            if (
                err?.code === 'auth/popup-blocked' ||
                err?.code === 'auth/operation-not-supported-in-this-environment'
            ) {
                await signInWithRedirect(auth, googleProvider);
                return null;
            }
            throw err;
        }
    }
    const demoUser = makeLocalUser('student@ncert.local', 'NCERT Scholar');
    setLocalStorageJson(LOCAL_USER_KEY, demoUser);
    notifyLocalAuth(demoUser);
    return demoUser;
}

export async function signInAsDemoStudent(): Promise<User> {
    const demoUser = makeLocalUser('demo@ncert.local', 'Demo Scholar');
    setLocalStorageJson(LOCAL_USER_KEY, demoUser);
    notifyLocalAuth(demoUser);
    return demoUser;
}

export async function logoutUser(): Promise<void> {
    if (isFirebaseConfigured && auth) {
        await signOut(auth);
        return;
    }
    localStorage.removeItem(LOCAL_USER_KEY);
    notifyLocalAuth(null);
}

export async function updateUserProfile(userId: string, profileData: Record<string, any>): Promise<void> {
    if (isFirebaseConfigured && db) {
        const userRef = doc(db, 'students', userId);
        await setDoc(
            userRef,
            {
                ...profileData,
                profileCompleted: true,
                updatedAt: serverTimestamp(),
            },
            { merge: true }
        );
        return;
    }

    const profiles = getLocalStorageJson<Record<string, any>>(LOCAL_PROFILES_KEY, {});
    const existing = profiles[userId] || {
        lessonsMastered: 0,
        doubtsAsked: 0,
        quizzesCompleted: 0,
    };
    profiles[userId] = {
        ...existing,
        ...profileData,
        profileCompleted: true,
        updatedAt: new Date().toISOString(),
    };
    setLocalStorageJson(LOCAL_PROFILES_KEY, profiles);
}

export async function getStudentOverview(userId: string): Promise<any> {
    if (isFirebaseConfigured && db) {
        const userRef = doc(db, 'students', userId);
        const snap = await getDoc(userRef);
        if (snap.exists()) {
            return snap.data();
        }
        return {
            lessonsMastered: 0,
            doubtsAsked: 0,
            quizzesCompleted: 0,
            profileCompleted: false,
        };
    }

    const profiles = getLocalStorageJson<Record<string, any>>(LOCAL_PROFILES_KEY, {});
    if (profiles[userId]) {
        return profiles[userId];
    }
    return {
        lessonsMastered: 0,
        doubtsAsked: 0,
        quizzesCompleted: 0,
        profileCompleted: false,
    };
}

export async function logProgress(
    userId: string,
    type: 'doubt_asked' | 'lesson_start' | 'assessment_done' | string,
    details: Record<string, any> = {}
): Promise<void> {
    if (isFirebaseConfigured && db) {
        const activityRef = collection(db, 'students', userId, 'activity');
        await addDoc(activityRef, {
            type,
            ...details,
            timestamp: serverTimestamp(),
        });

        const userRef = doc(db, 'students', userId);
        const updates: Record<string, any> = {};
        if (type === 'doubt_asked') updates.doubtsAsked = increment(1);
        if (type === 'lesson_start') updates.lessonsMastered = increment(1);
        if (type === 'assessment_done') updates.quizzesCompleted = increment(1);
        if (Object.keys(updates).length > 0) {
            await setDoc(userRef, updates, { merge: true });
        }
        return;
    }

    const allActivity = getLocalStorageJson<Record<string, any[]>>(LOCAL_ACTIVITY_KEY, {});
    const userActivity = allActivity[userId] || [];
    userActivity.unshift({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        type,
        ...details,
        timestamp: new Date().toISOString(),
    });
    allActivity[userId] = userActivity.slice(0, 50);
    setLocalStorageJson(LOCAL_ACTIVITY_KEY, allActivity);

    const profiles = getLocalStorageJson<Record<string, any>>(LOCAL_PROFILES_KEY, {});
    const prof = profiles[userId] || {
        lessonsMastered: 0,
        doubtsAsked: 0,
        quizzesCompleted: 0,
    };
    if (type === 'doubt_asked') prof.doubtsAsked = (prof.doubtsAsked || 0) + 1;
    if (type === 'lesson_start') prof.lessonsMastered = (prof.lessonsMastered || 0) + 1;
    if (type === 'assessment_done') prof.quizzesCompleted = (prof.quizzesCompleted || 0) + 1;
    profiles[userId] = prof;
    setLocalStorageJson(LOCAL_PROFILES_KEY, profiles);
}

export async function getRecentActivity(userId: string, maxItems = 5): Promise<any[]> {
    if (isFirebaseConfigured && db) {
        const activityRef = collection(db, 'students', userId, 'activity');
        const q = query(activityRef, orderBy('timestamp', 'desc'), limit(maxItems));
        const snap = await getDocs(q);
        return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    }

    const allActivity = getLocalStorageJson<Record<string, any[]>>(LOCAL_ACTIVITY_KEY, {});
    return (allActivity[userId] || []).slice(0, maxItems);
}

function getChatKey(subject: string, chapter: string) {
    return `${subject || 'General'}::${chapter || 'General'}`;
}

export async function saveChatMessage(
    userId: string,
    message: { role: string; content: string; citations?: any[] },
    contextData: { subject?: string; grade?: string; chapter?: string }
): Promise<void> {
    const subject = contextData.subject || 'General';
    const chapter = contextData.chapter || 'General';

    if (isFirebaseConfigured && db) {
        const chatRef = collection(db, 'students', userId, 'chats');
        await addDoc(chatRef, {
            ...message,
            subject,
            chapter,
            grade: contextData.grade || '10',
            timestamp: serverTimestamp(),
        });
        return;
    }

    const allChats = getLocalStorageJson<Record<string, Record<string, any[]>>>(LOCAL_CHATS_KEY, {});
    if (!allChats[userId]) allChats[userId] = {};
    const key = getChatKey(subject, chapter);
    if (!allChats[userId][key]) allChats[userId][key] = [];
    allChats[userId][key].push({
        ...message,
        timestamp: new Date().toISOString(),
    });
    setLocalStorageJson(LOCAL_CHATS_KEY, allChats);
}

export async function getChatHistory(
    userId: string,
    subject: string,
    chapter: string
): Promise<any[]> {
    if (isFirebaseConfigured && db) {
        const chatRef = collection(db, 'students', userId, 'chats');
        const q = query(
            chatRef,
            where('subject', '==', subject || 'General'),
            where('chapter', '==', chapter || 'General'),
            orderBy('timestamp', 'asc')
        );
        const snap = await getDocs(q);
        return snap.docs.map((d) => d.data());
    }

    const allChats = getLocalStorageJson<Record<string, Record<string, any[]>>>(LOCAL_CHATS_KEY, {});
    const key = getChatKey(subject, chapter);
    return allChats[userId]?.[key] || [];
}

export async function clearChatHistory(
    userId: string,
    subject: string,
    chapter: string
): Promise<void> {
    if (isFirebaseConfigured && db) {
        const chatRef = collection(db, 'students', userId, 'chats');
        const q = query(
            chatRef,
            where('subject', '==', subject || 'General'),
            where('chapter', '==', chapter || 'General')
        );
        const snap = await getDocs(q);
        await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
        return;
    }

    const allChats = getLocalStorageJson<Record<string, Record<string, any[]>>>(LOCAL_CHATS_KEY, {});
    const key = getChatKey(subject, chapter);
    if (allChats[userId]) {
        delete allChats[userId][key];
        setLocalStorageJson(LOCAL_CHATS_KEY, allChats);
    }
}

export async function saveMindMap(
    userId: string,
    script: string,
    metadata: Record<string, any>
): Promise<void> {
    if (isFirebaseConfigured && db) {
        const ref = collection(db, 'students', userId, 'mindmaps');
        await addDoc(ref, {
            script,
            ...metadata,
            timestamp: serverTimestamp(),
        });
        return;
    }

    const allMaps = getLocalStorageJson<Record<string, any[]>>(LOCAL_MINDMAPS_KEY, {});
    if (!allMaps[userId]) allMaps[userId] = [];
    allMaps[userId].unshift({
        id: `${Date.now()}`,
        script,
        ...metadata,
        timestamp: new Date().toISOString(),
    });
    setLocalStorageJson(LOCAL_MINDMAPS_KEY, allMaps);
}

export async function saveAssessmentResult(
    userId: string,
    result: Record<string, any>
): Promise<void> {
    if (isFirebaseConfigured && db) {
        const ref = collection(db, 'students', userId, 'assessments');
        await addDoc(ref, {
            ...result,
            timestamp: serverTimestamp(),
        });
        return;
    }

    const allAssessments = getLocalStorageJson<Record<string, any[]>>(LOCAL_ASSESSMENTS_KEY, {});
    if (!allAssessments[userId]) allAssessments[userId] = [];
    allAssessments[userId].unshift({
        id: `${Date.now()}`,
        ...result,
        timestamp: new Date().toISOString(),
    });
    setLocalStorageJson(LOCAL_ASSESSMENTS_KEY, allAssessments);
}
