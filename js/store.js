// Everything that talks to Firebase. demo-store.js offers the same functions.
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";
import {
  getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut as fbSignOut,
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import {
  getFirestore, collection, doc, getDoc, getDocs, getDocsFromServer, setDoc, updateDoc,
  onSnapshot, serverTimestamp, writeBatch,
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";
import { firebaseConfig } from "./config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const exchange = (id) => doc(db, "exchanges", id);
const settings = (id) => doc(db, "exchanges", id, "private", "settings");
const players = (id) => collection(db, "exchanges", id, "players");
const player = (id, token) => doc(db, "exchanges", id, "players", token);
const matches = (id) => collection(db, "exchanges", id, "matches");
const match = (id, token) => doc(db, "exchanges", id, "matches", token);
const rows = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data({ serverTimestamps: "estimate" }) }));

// "Missing" is only trusted when the server says so, so a phone that briefly
// loses signal isn't told it was removed.
const watchDoc = (ref, cb, onError) => onSnapshot(ref, (s) => {
  if (s.exists()) cb(s.data());
  else if (!s.metadata.fromCache) cb(null);
}, onError);

/** cb gets {signedIn, role}; role is "admin", "claimable" or "other". */
export function onAdmin(cb, onError) {
  onAuthStateChanged(auth, async (user) => {
    if (!user || user.isAnonymous) return cb({ signedIn: false });
    try {
      const owner = await getDoc(doc(db, "config", "admin"));
      const role = !owner.exists() ? "claimable" : owner.data().uid === user.uid ? "admin" : "other";
      cb({ signedIn: true, role });
    } catch (e) { onError(e); }
  });
}
export const signIn = () => signInWithPopup(auth, new GoogleAuthProvider());
export const signOut = () => fbSignOut(auth);
export const claim = () => setDoc(doc(db, "config", "admin"), { uid: auth.currentUser.uid });

/** Every exchange, newest first. Ones made before dates were saved come last. */
export const watchExchanges = (cb, onError) =>
  onSnapshot(collection(db, "exchanges"), { includeMetadataChanges: true }, (s) => {
    // The cache may only know the exchange you had open, so wait for the full list.
    if (s.metadata.fromCache) return;
    cb(rows(s).sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)));
  }, onError);
export async function createExchange(id, name) {
  const batch = writeBatch(db);
  batch.set(exchange(id), { name, message: "", status: "open", names: [], drawId: null, createdAt: serverTimestamp() });
  batch.set(settings(id), { couples: [], adminToken: null });
  await batch.commit();
}

export const watchExchange = (id, cb, onError) => watchDoc(exchange(id), cb, onError);
export const updateExchange = (id, patch) => updateDoc(exchange(id), patch);
export const watchSettings = (id, cb, onError) => watchDoc(settings(id), cb, onError);
export const updateSettings = (id, patch) => updateDoc(settings(id), patch);

const byJoin = (a, b) => a.joinedAt.toMillis() - b.joinedAt.toMillis();
export const watchPlayers = (id, cb, onError) =>
  onSnapshot(players(id), (s) => cb(rows(s).sort(byJoin)), onError);
export const getPlayers = async (id) => rows(await getDocsFromServer(players(id))).sort(byJoin);
export const watchPlayer = (id, token, cb, onError) => watchDoc(player(id, token), cb, onError);
export const addPlayer = (id, token, { name, interests }) =>
  setDoc(player(id, token), { name, interests, joinedAt: serverTimestamp() });
export const editPlayer = (id, token, { name, interests }) => updateDoc(player(id, token), { name, interests });

export async function removePlayer(id, token, settingsPatch) {
  const batch = writeBatch(db);
  batch.delete(player(id, token));
  batch.update(settings(id), settingsPatch);
  await batch.commit();
}

export const getMatch = async (id, token) => (await getDoc(match(id, token))).data() ?? null;
export const getMatches = async (id) => rows(await getDocs(matches(id)));

/** Saves every match and flips the exchange to "drawn" in one atomic step. */
export async function saveDraw(id, list, drawId) {
  const batch = writeBatch(db);
  for (const { from, name, interests } of list) batch.set(match(id, from), { name, interests });
  batch.update(exchange(id), { status: "drawn", drawId });
  await batch.commit();
}

/** Throws the matches away and lets people join or leave again. */
export async function reopen(id) {
  const batch = writeBatch(db);
  for (const d of (await getDocs(matches(id))).docs) batch.delete(d.ref);
  batch.update(exchange(id), { status: "open", drawId: null, names: [] });
  await batch.commit();
}
