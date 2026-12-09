import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBcE7zufA3yc5lziaQWuJa2M0O_gQOayI0",
  authDomain: "adminbt-606dc.firebaseapp.com",
  databaseURL: "https://adminbt-606dc-default-rtdb.firebaseio.com",
  projectId: "adminbt-606dc",
  storageBucket: "adminbt-606dc.firebasestorage.app",
  messagingSenderId: "217780519301",
  appId: "1:217780519301:web:e5671e011f08a91ba644ec"
};

const app = initializeApp(firebaseConfig);
const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager()
  })
});

const inventarioRef = collection(db, "inventario");

const form = document.getElementById("screen-form");
const formTitle = document.getElementById("form-title");
const docIdInput = document.getElementById("doc-id");
const btnSave = document.getElementById("btn-save");
const btnCancel = document.getElementById("btn-cancel");
const screensList = document.getElementById("screens-list");
const searchInput = document.getElementById("search-input");
const totalCount = document.getElementById("total-count");
const statusBadge = document.getElementById("status-badge");

let allScreens = [];

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((err) => {
      console.error("Error registrando Service Worker:", err);
    });
  });
}

function updateOnlineStatus() {
  if (navigator.onLine) {
    statusBadge.textContent = "Firebase Conectado";
    statusBadge.className = "badge online";
  } else {
    statusBadge.textContent = "Modo Offline";
    statusBadge.className = "badge offline";
  }
}
window.addEventListener("online", updateOnlineStatus);
window.addEventListener("offline", updateOnlineStatus);
updateOnlineStatus();

const q = query(
  inventarioRef,
  where("categoria", "==", "Pantallas"),
  orderBy("marca", "asc")
);

onSnapshot(
  q,
  (snapshot) => {
    allScreens = snapshot.docs.map((documento) => ({
      id: documento.id,
      ...documento.data()
    }));
    applyFilterAndRender();
  },
  (error) => {
    console.error("Error leyendo Firestore:", error);
    screensList.innerHTML = `<p class="empty-msg">Error al leer Firebase (${error.code || "revisa consola"}).</p>`;
  }
);

function applyFilterAndRender() {
  const term = (searchInput.value || "").toLowerCase().trim();
  if (!term) {
    renderScreens(allScreens);
    return;
  }
  const filtered = allScreens.filter((item) =>
    (item.marca || "").toLowerCase().includes(term) ||
    (item.modelo || "").toLowerCase().includes(term) ||
    (item.compatibilidad || "").toLowerCase().includes(term) ||
    (item.fpc || "").toLowerCase().includes(term)
  );
  renderScreens(filtered);
}

function renderScreens(items) {
  totalCount.textContent = items.length;

  if (items.length === 0) {
    screensList.innerHTML = `<p class="empty-msg">No hay pantallas registradas o que coincidan con la búsqueda.</p>`;
    return;
  }

  screensList.innerHTML = "";
  items.forEach((item) => {
    const card = document.createElement("article");
    card.className = "screen-item";

    card.innerHTML = `
      <div>
        <div class="screen-title">${escapeHTML(item.marca)} ${escapeHTML(item.modelo)}</div>
        <div class="screen-meta">
          <strong>Compatibilidad:</strong> ${escapeHTML(item.compatibilidad || "N/A")}<br>
          <strong>FPC:</strong> ${escapeHTML(item.fpc || "N/A")}
        </div>
      </div>

      <div class="prices-box">
        <div>Compra<span class="p-compra">$${Number(item.precioCompra).toFixed(2)}</span></div>
        <div>Técnico<span class="p-tecnico">$${Number(item.precioTecnico).toFixed(2)}</span></div>
        <div>Venta<span class="p-venta">$${Number(item.precioVenta).toFixed(2)}</span></div>
      </div>

      <div class="item-actions">
        <button type="button" class="btn-edit" data-id="${escapeHTML(item.id)}">Editar</button>
        <button type="button" class="btn-delete" data-id="${escapeHTML(item.id)}">Eliminar</button>
      </div>
    `;

    card.querySelector(".btn-edit").addEventListener("click", () => loadForEdit(item));
    card.querySelector(".btn-delete").addEventListener("click", () => deleteScreen(item.id, item.modelo));

    screensList.appendChild(card);
  });
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const data = {
    categoria: "Pantallas",
    marca: document.getElementById("marca").value.trim(),
    modelo: document.getElementById("modelo").value.trim(),
    compatibilidad: document.getElementById("compatibilidad").value.trim(),
    fpc: document.getElementById("fpc").value.trim(),
    precioCompra: parseFloat(document.getElementById("precioCompra").value) || 0,
    precioTecnico: parseFloat(document.getElementById("precioTecnico").value) || 0,
    precioVenta: parseFloat(document.getElementById("precioVenta").value) || 0,
    actualizadoEn: serverTimestamp()
  };

  const editingId = docIdInput.value;

  try {
    if (editingId) {
      await updateDoc(doc(db, "inventario", editingId), data);
    } else {
      data.creadoEn = serverTimestamp();
      await addDoc(inventarioRef, data);
    }
    resetForm();
  } catch (error) {
    console.error("Error al guardar en Firebase:", error);
    alert(`No se pudo guardar en Firebase: ${error.message}`);
  }
});

function loadForEdit(item) {
  docIdInput.value = item.id;
  document.getElementById("marca").value = item.marca || "";
  document.getElementById("modelo").value = item.modelo || "";
  document.getElementById("compatibilidad").value = item.compatibilidad || "";
  document.getElementById("fpc").value = item.fpc || "";
  document.getElementById("precioCompra").value = item.precioCompra ?? "";
  document.getElementById("precioTecnico").value = item.precioTecnico ?? "";
  document.getElementById("precioVenta").value = item.precioVenta ?? "";

  formTitle.textContent = `Editando: ${item.marca} ${item.modelo}`;
  btnSave.textContent = "Actualizar Pantalla";
  btnCancel.classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function deleteScreen(id, modelo) {
  if (!confirm(`¿Seguro que deseas eliminar la pantalla "${modelo}"?`)) return;
  try {
    await deleteDoc(doc(db, "inventario", id));
  } catch (error) {
    console.error("Error al eliminar en Firebase:", error);
    alert(`No se pudo eliminar: ${error.message}`);
  }
}

function resetForm() {
  form.reset();
  docIdInput.value = "";
  formTitle.textContent = "Registrar Nueva Pantalla";
  btnSave.textContent = "Guardar Pantalla";
  btnCancel.classList.add("hidden");
}

btnCancel.addEventListener("click", resetForm);
searchInput.addEventListener("input", applyFilterAndRender);

function escapeHTML(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[m]));
}