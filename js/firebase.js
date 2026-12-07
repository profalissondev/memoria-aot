// Firebase SDK modular (v9+) carregado direto da CDN gstatic.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  query,
  orderBy,
  limit,
  getDocs,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// COLE SUA CONFIG AQUI
const firebaseConfig = {
  apiKey: "AIzaSyCDHmCa03srRli5qjFaetTSrKo-Tg7qM7w",
  authDomain: "memoria-aot.firebaseapp.com",
  projectId: "memoria-aot",
  storageBucket: "memoria-aot.firebasestorage.app",
  messagingSenderId: "859346002655",
  appId: "1:859346002655:web:1a0bbad43ca4bde8a23f6a"
};

export const firebaseConfigurado = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);

let db = null;
if (firebaseConfigurado) {
  const app = initializeApp(firebaseConfig);
  db = getFirestore(app);
}

function exigirDb() {
  if (!db) {
    throw new Error("Firebase não configurado: preencha firebaseConfig em js/firebase.js.");
  }
  return db;
}

/**
 * Salva uma pontuação na coleção "ranking".
 * @param {string} nome    1 a 20 caracteres
 * @param {number} jogadas inteiro
 * @param {number} tempo   segundos (inteiro)
 */
export async function salvarPontuacao(nome, jogadas, tempo) {
  const banco = exigirDb();
  await addDoc(collection(banco, "ranking"), {
    nome,
    jogadas: Math.trunc(jogadas),
    tempo: Math.trunc(tempo),
    data: serverTimestamp(),
  });
}

/**
 * Busca o top 10: menor tempo primeiro, desempate por menos jogadas.
 * Requer o índice composto definido em firestore.indexes.json.
 */
export async function buscarTop10() {
  const banco = exigirDb();
  const q = query(
    collection(banco, "ranking"),
    orderBy("tempo", "asc"),
    orderBy("jogadas", "asc"),
    limit(10)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data());
}
