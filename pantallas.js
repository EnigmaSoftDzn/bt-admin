// ============================================
// Imports
// ============================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  deleteDoc,
  doc,
  updateDoc
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";
import * as XLSX from "https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs";

// ============================================
// Firebase
// ============================================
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
const db = getFirestore(app);
const pantallasRef = collection(db, "pantallas");

// ============================================
// Helpers
// ============================================
const escapeHtml = (str) => {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
};

const formatPrecio = (n) =>
  new Intl.NumberFormat("es-VE", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2
  }).format(n);

const formatFecha = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString("es-VE", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
};

const mostrarToast = (mensaje, tipo = "success") => {
  let toast = document.querySelector(".toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.className = "toast";
    document.body.appendChild(toast);
  }
  toast.textContent = mensaje;
  toast.classList.remove("toast--success", "toast--error");
  toast.classList.add(`toast--${tipo}`, "is-visible");

  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.classList.remove("is-visible");
  }, 2500);
};

// ============================================
// Estado
// ============================================
let pantallasCache = [];
let editandoId = null;

// ============================================
// Referencias DOM - Formulario
// ============================================
const formPantalla = document.getElementById("form-pantalla");
const formTitle = document.getElementById("form-title");
const btnSave = document.getElementById("btn-save");
const btnOpenForm = document.getElementById("btn-open-form");

// ============================================
// Referencias DOM - Lista
// ============================================
const pantallasList = document.getElementById("pantallas-list");
const listLoading = document.getElementById("list-loading");
const listEmpty = document.getElementById("list-empty");
const listError = document.getElementById("list-error");
const listCount = document.getElementById("list-count");
const btnRetry = document.getElementById("btn-retry");
const btnExport = document.getElementById("btn-export");
const searchInput = document.getElementById("search-pantallas");

// ============================================
// Mostrar / ocultar formulario
// ============================================
const abrirFormulario = () => {
  formPantalla.hidden = false;
  btnOpenForm.hidden = true;
  document.getElementById("modelo").focus();
  formPantalla.scrollIntoView({ behavior: "smooth", block: "start" });
};

const cerrarFormulario = () => {
  formPantalla.hidden = true;
  btnOpenForm.hidden = false;
};

// ============================================
// Validación del formulario
// ============================================
const validarCampo = (input) => {
  const errorEl = document.querySelector(`[data-error-for="${input.id}"]`);
  let msg = "";

  if (!input.value.trim()) {
    msg = "Este campo es obligatorio";
  } else if (input.type === "number" && Number(input.value) < 0) {
    msg = "Debe ser un número mayor o igual a 0";
  }

  if (msg) {
    input.classList.add("is-invalid");
    if (errorEl) {
      errorEl.textContent = msg;
      errorEl.classList.add("is-visible");
    }
    return false;
  }

  input.classList.remove("is-invalid");
  if (errorEl) errorEl.classList.remove("is-visible");
  return true;
};

const validarFormulario = () => {
  let ok = true;
  formPantalla.querySelectorAll("input").forEach((input) => {
    if (!validarCampo(input)) ok = false;
  });
  return ok;
};

// ============================================
// Salir del modo edición (y cerrar form)
// ============================================
const salirDeEdicion = () => {
  editandoId = null;
  formPantalla.reset();

  formPantalla.querySelectorAll("input").forEach((input) => {
    input.classList.remove("is-invalid");
    const errorEl = document.querySelector(`[data-error-for="${input.id}"]`);
    if (errorEl) errorEl.classList.remove("is-visible");
  });

  if (formTitle) formTitle.textContent = "Agregar repuesto de pantalla";
  if (btnSave) btnSave.textContent = "Guardar";

  cerrarFormulario();
};

// ============================================
// Cargar pantalla en el formulario para editar
// ============================================
const cargarParaEditar = (id, data) => {
  editandoId = id;

  document.getElementById("modelo").value = data.modelo || "";
  document.getElementById("marca").value = data.marca || "";
  document.getElementById("fpc").value = data.fpc || "";
  document.getElementById("stock").value = data.stock ?? "";
  document.getElementById("proveedor").value = data.proveedor || "";
  document.getElementById("precio-compra").value = data.precioCompra ?? "";
  document.getElementById("precio-publico").value = data.precioPublico ?? "";
  document.getElementById("precio-tecnico").value = data.precioTecnico ?? "";

  if (formTitle) formTitle.textContent = `Editando: ${data.marca} ${data.modelo}`;
  if (btnSave) btnSave.textContent = "Actualizar";

  formPantalla.querySelectorAll("input").forEach((input) => {
    input.classList.remove("is-invalid");
    const errorEl = document.querySelector(`[data-error-for="${input.id}"]`);
    if (errorEl) errorEl.classList.remove("is-visible");
  });

  abrirFormulario();
};

// ============================================
// Submit del formulario (nuevo o edición)
// ============================================
formPantalla.addEventListener("submit", async (e) => {
  e.preventDefault();

  if (!validarFormulario()) {
    mostrarToast("Revisa los campos marcados", "error");
    return;
  }

  const formData = new FormData(formPantalla);
  const datos = {
    modelo: formData.get("modelo").trim(),
    marca: formData.get("marca").trim(),
    fpc: formData.get("fpc").trim(),
    stock: Number(formData.get("stock")),
    proveedor: formData.get("proveedor").trim(),
    precioCompra: Number(formData.get("precioCompra")),
    precioPublico: Number(formData.get("precioPublico")),
    precioTecnico: Number(formData.get("precioTecnico"))
  };

  try {
    if (editandoId) {
      // MODO EDICIÓN
      await updateDoc(doc(db, "pantallas", editandoId), {
        ...datos,
        updatedAt: new Date().toISOString()
      });
      console.log("✏️ Pantalla actualizada:", editandoId);
      mostrarToast("Pantalla actualizada correctamente");
      salirDeEdicion();
    } else {
      // MODO NUEVO
      await addDoc(pantallasRef, {
        ...datos,
        createdAt: new Date().toISOString()
      });
      console.log("✅ Pantalla guardada");
      mostrarToast("Pantalla guardada correctamente");
      formPantalla.reset();
      cerrarFormulario();
    }

    await cargarPantallas();
  } catch (error) {
    console.error("❌ Error al guardar:", error);
    mostrarToast("Error al guardar. Intenta de nuevo.", "error");
  }
});

// ============================================
// Cancelar formulario
// ============================================
document.getElementById("btn-cancel").addEventListener("click", () => {
  salirDeEdicion();
});

// ============================================
// Abrir formulario con el botón
// ============================================
btnOpenForm.addEventListener("click", abrirFormulario);

// ============================================
// Validación en tiempo real
// ============================================
formPantalla.querySelectorAll("input").forEach((input) => {
  input.addEventListener("blur", () => validarCampo(input));
  input.addEventListener("input", () => {
    if (input.classList.contains("is-invalid")) validarCampo(input);
  });
});

// ============================================
// Eliminar pantalla
// ============================================
const eliminarPantalla = async (id, data) => {
  const nombre = `${data.marca || ""} ${data.modelo || ""}`.trim();
  const confirmado = confirm(
    `¿Eliminar la pantalla "${nombre}"?\n\nEsta acción no se puede deshacer.`
  );
  if (!confirmado) return;

  try {
    await deleteDoc(doc(db, "pantallas", id));
    console.log("🗑️ Pantalla eliminada:", id);
    mostrarToast("Pantalla eliminada");
    await cargarPantallas();
  } catch (error) {
    console.error("❌ Error al eliminar:", error);
    mostrarToast("Error al eliminar. Intenta de nuevo.", "error");
  }
};

// ============================================
// Renderizar pantalla
// ============================================
const renderPantalla = (id, data) => {
  const li = document.createElement("li");
  li.className = "pantalla-item";
  li.dataset.id = id;

  const stockClass =
    data.stock === 0
      ? "stock-badge--out"
      : data.stock <= 3
      ? "stock-badge--low"
      : "stock-badge--ok";

  li.innerHTML = `
    <div class="pantalla-item__top">
      <div class="pantalla-item__title">
        <strong>${escapeHtml(data.marca)} ${escapeHtml(data.modelo)}</strong>
        <span class="pantalla-item__fpc">FPC: ${escapeHtml(data.fpc)}</span>
      </div>
      <span class="stock-badge ${stockClass}">${data.stock} pza${data.stock === 1 ? "" : "s"}</span>
    </div>

    <div class="pantalla-item__row">
      <span class="pantalla-item__label">Proveedor:</span>
      <span>${escapeHtml(data.proveedor)}</span>
    </div>

    <div class="pantalla-item__prices">
      <div class="price">
        <span class="price__label">Compra</span>
        <span class="price__value price__value--compra">${formatPrecio(data.precioCompra)}</span>
      </div>
      <div class="price">
        <span class="price__label">Público</span>
        <span class="price__value price__value--publico">${formatPrecio(data.precioPublico)}</span>
      </div>
      <div class="price">
        <span class="price__label">Técnico</span>
        <span class="price__value price__value--tecnico">${formatPrecio(data.precioTecnico)}</span>
      </div>
    </div>

    <div class="pantalla-item__footer">
      <span class="pantalla-item__date">${formatFecha(data.createdAt)}</span>
      <div class="pantalla-item__actions">
        <button type="button" class="btn-edit" aria-label="Editar pantalla">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>
          Editar
        </button>
        <button type="button" class="btn-delete" aria-label="Eliminar pantalla">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 6h18"/>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/>
            <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
            <line x1="10" x2="10" y1="11" y2="17"/>
            <line x1="14" x2="14" y1="11" y2="17"/>
          </svg>
          Eliminar
        </button>
      </div>
    </div>
  `;

  const btnEdit = li.querySelector(".btn-edit");
  btnEdit.addEventListener("click", () => cargarParaEditar(id, data));

  const btnDelete = li.querySelector(".btn-delete");
  btnDelete.addEventListener("click", () => eliminarPantalla(id, data));

  return li;
};

// ============================================
// Renderizar lista (con filtro de búsqueda)
// ============================================
const renderLista = () => {
  const term = (searchInput.value || "").toLowerCase().trim();

  const filtradas = !term
    ? pantallasCache
    : pantallasCache.filter(
        (p) =>
          (p.marca || "").toLowerCase().includes(term) ||
          (p.modelo || "").toLowerCase().includes(term) ||
          (p.fpc || "").toLowerCase().includes(term) ||
          (p.proveedor || "").toLowerCase().includes(term)
      );

  pantallasList.innerHTML = "";
  listCount.textContent = filtradas.length;

  if (filtradas.length === 0) {
    pantallasList.hidden = true;
    listEmpty.hidden = false;

    if (term) {
      listEmpty.innerHTML = `
        <p>🔍 No hay pantallas que coincidan con "${escapeHtml(searchInput.value)}".</p>
        <p class="list-state__hint">Prueba con otra búsqueda o borra el filtro.</p>
      `;
    } else {
      listEmpty.innerHTML = `
        <p>📭 No hay pantallas registradas todavía.</p>
        <p class="list-state__hint">Agrega la primera con el botón "Registrar nueva pantalla".</p>
      `;
    }
    return;
  }

  listEmpty.hidden = true;
  filtradas.forEach((p) => {
    pantallasList.appendChild(renderPantalla(p.id, p));
  });
  pantallasList.hidden = false;
};

// ============================================
// Cargar pantallas
// ============================================
const cargarPantallas = async () => {
  listLoading.hidden = false;
  listEmpty.hidden = true;
  listError.hidden = true;
  pantallasList.hidden = true;

  try {
    const q = query(pantallasRef, orderBy("createdAt", "desc"));
    const snapshot = await getDocs(q);

    pantallasCache = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));

    btnExport.hidden = pantallasCache.length === 0;

    listLoading.hidden = true;
    renderLista();
  } catch (error) {
    console.error("❌ Error al cargar pantallas:", error);
    listLoading.hidden = true;
    listError.hidden = false;
    btnExport.hidden = true;
  }
};

btnRetry.addEventListener("click", cargarPantallas);

// ============================================
// Buscador
// ============================================
searchInput.addEventListener("input", renderLista);

// ============================================
// Exportar a Excel
// ============================================
btnExport.addEventListener("click", () => {
  if (!pantallasCache.length) {
    mostrarToast("No hay pantallas para exportar", "error");
    return;
  }

  const filas = pantallasCache.map((p) => ({
    Modelo: p.modelo,
    Marca: p.marca,
    FPC: p.fpc,
    Stock: p.stock,
    Proveedor: p.proveedor,
    "Precio compra": p.precioCompra,
    "Precio público": p.precioPublico,
    "Precio técnico": p.precioTecnico,
    "Fecha registro": formatFecha(p.createdAt)
  }));

  const ws = XLSX.utils.json_to_sheet(filas, {
    header: [
      "Modelo", "Marca", "FPC", "Stock", "Proveedor",
      "Precio compra", "Precio público", "Precio técnico", "Fecha registro"
    ]
  });

  ws["!cols"] = [
    { wch: 22 },
    { wch: 14 },
    { wch: 16 },
    { wch: 8 },
    { wch: 22 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 }
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Pantallas");

  const hoy = new Date();
  const fecha = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
  const nombreArchivo = `inventario-pantallas-${fecha}.xlsx`;

  XLSX.writeFile(wb, nombreArchivo);
  mostrarToast(`Exportado: ${nombreArchivo}`);
});

// ============================================
// Inicio
// ============================================
cargarPantallas();