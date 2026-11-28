import { firebaseConfig, VAPID_KEY, WORKER_URL } from "./config.js";

export const DEMO = !firebaseConfig.apiKey;
export const ESTADOS = ["Pendiente", "Confirmado", "Enviado", "Entregado", "Cancelado"];
export const soles = n => "S/ " + Number(n || 0).toFixed(2);
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

const INICIALES = [
  {id:"arbol", emoji:"🎄", nombre:"Árbol navideño 1.80 m", precio:149.90},
  {id:"luces", emoji:"✨", nombre:"Luces LED 10 m", precio:25.00},
  {id:"adornos", emoji:"🔴", nombre:"Set de 24 esferas", precio:32.50},
  {id:"corona", emoji:"🌿", nombre:"Corona para puerta", precio:45.00},
  {id:"nacimiento", emoji:"⭐", nombre:"Nacimiento de 11 piezas", precio:89.00},
  {id:"canasta", emoji:"🎁", nombre:"Canasta navideña", precio:75.00},
  {id:"deco", emoji:"🏠", nombre:"Servicio de decoración a domicilio", precio:120.00}
];

const leer = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const guardar = (k, v) => localStorage.setItem(k, JSON.stringify(v));
const alCambiar = (k, fn) => { addEventListener("storage", e => e.key === k && fn()); addEventListener("local-" + k, fn); fn(); };
const emitir = k => dispatchEvent(new Event("local-" + k));
const K_PROD = "nv_productos", K_PED = "nv_pedidos";

let fb;
async function firebase() {
  if (fb) return fb;
  const base = "https://www.gstatic.com/firebasejs/12.0.0/firebase-";
  const [app, fs, auth] = await Promise.all(["app","firestore","auth"].map(m => import(base + m + ".js")));
  const a = app.initializeApp(firebaseConfig);
  return fb = { a, fs, auth, db: fs.getFirestore(a), au: auth.getAuth(a), base };
}

export async function verProductos(fn, error = console.error) {
  if (DEMO) return alCambiar(K_PROD, () => fn(leer(K_PROD, INICIALES)));
  const { fs, db } = await firebase();
  return fs.onSnapshot(fs.collection(db, "productos"), s => fn(s.docs.map(d => ({...d.data(), id: d.id}))), error);
}
export async function guardarProducto(p) {
  if (DEMO) {
    const l = leer(K_PROD, INICIALES), i = l.findIndex(x => x.id === p.id);
    i < 0 ? l.push(p) : l[i] = p; guardar(K_PROD, l); return emitir(K_PROD);
  }
  const { fs, db } = await firebase(); const { id, ...d } = p;
  await fs.setDoc(fs.doc(db, "productos", id), d);
}
export async function borrarProducto(id) {
  if (DEMO) { guardar(K_PROD, leer(K_PROD, INICIALES).filter(x => x.id !== id)); return emitir(K_PROD); }
  const { fs, db } = await firebase(); await fs.deleteDoc(fs.doc(db, "productos", id));
}
export async function cargarIniciales() { for (const p of INICIALES) await guardarProducto(p); }

export async function crearPedido(p) {
  const pedido = { ...p, estado: "Pendiente", creado: Date.now() };
  if (DEMO) {
    const id = crypto.randomUUID();
    guardar(K_PED, [{...pedido, id}, ...leer(K_PED, [])]); emitir(K_PED); return id;
  }
  const { fs, db } = await firebase();
  const ref = await fs.addDoc(fs.collection(db, "pedidos"), pedido);
  // El aviso es opcional: si falla, el pedido igual queda guardado.
  if (WORKER_URL) fetch(WORKER_URL, {method:"POST", body: JSON.stringify({id: ref.id}), keepalive: true}).catch(() => {});
  return ref.id;
}
export async function verPedidos(fn, error = console.error) {
  if (DEMO) return alCambiar(K_PED, () => fn(leer(K_PED, [])));
  const { fs, db } = await firebase();
  return fs.onSnapshot(fs.query(fs.collection(db, "pedidos"), fs.orderBy("creado", "desc")),
    s => fn(s.docs.map(d => ({...d.data(), id: d.id}))), error);
}
export async function editarPedido(id, cambios) {
  if (DEMO) { guardar(K_PED, leer(K_PED, []).map(p => p.id === id ? {...p, ...cambios} : p)); return emitir(K_PED); }
  const { fs, db } = await firebase(); await fs.updateDoc(fs.doc(db, "pedidos", id), cambios);
}
export async function borrarPedido(id) {
  if (DEMO) { guardar(K_PED, leer(K_PED, []).filter(p => p.id !== id)); return emitir(K_PED); }
  const { fs, db } = await firebase(); await fs.deleteDoc(fs.doc(db, "pedidos", id));
}

export async function sesion(fn) {
  if (DEMO) return fn(true);
  const { auth, au } = await firebase(); auth.onAuthStateChanged(au, u => fn(!!u));
}
export async function entrar(correo, clave) { const { auth, au } = await firebase(); await auth.signInWithEmailAndPassword(au, correo, clave); }
export async function salir() { const { auth, au } = await firebase(); await auth.signOut(au); location.reload(); }

export async function activarAvisos(registro) {
  if (!("Notification" in window)) throw new Error("Este navegador no admite avisos.");
  if (await Notification.requestPermission() !== "granted") throw new Error("No diste permiso para los avisos.");
  if (DEMO || !VAPID_KEY) return "Avisos activados (solo con la app abierta).";
  const { a, fs, db, base } = await firebase();
  const m = await import(base + "messaging.js");
  const token = await m.getToken(m.getMessaging(a), { vapidKey: VAPID_KEY, serviceWorkerRegistration: registro });
  await fs.setDoc(fs.doc(db, "privado", "dispositivo"), { token });
  return "Avisos activados en este celular.";
}
