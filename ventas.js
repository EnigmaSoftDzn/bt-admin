// ============================================
// Imports
// ============================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  getFirestore,
  collection,
  getDocs,
  query,
  orderBy,
  doc,
  getDoc,
  updateDoc,
  addDoc,
  deleteDoc,
  serverTimestamp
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
const ventasRef = collection(db, "ventas");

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
  }).format(Number(n) || 0);

const formatFechaHora = (ts) => {
  if (!ts) return "";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleString("es-VE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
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
  toast._timer = setTimeout(() => toast.classList.remove("is-visible"), 2500);
};

// ============================================
// Estado
// ============================================
let todosLosProductos = [];
let productoSeleccionado = null;
let ventasCache = [];

// ============================================
// Referencias DOM - Inventario
// ============================================
const categoriaSelect = document.getElementById("venta-categoria");
const ventaSearchGroup = document.getElementById("venta-search-group");
const ventaInicial = document.getElementById("venta-inicial");
const searchInput = document.getElementById("venta-search");
const ventaLoading = document.getElementById("venta-loading");
const ventaError = document.getElementById("venta-error");
const ventaEmpty = document.getElementById("venta-empty");
const ventaProductos = document.getElementById("venta-productos");
const btnRetry = document.getElementById("btn-retry");

const ventaSeleccion = document.getElementById("venta-seleccion");
const selNombre = document.getElementById("sel-nombre");
const selFpc = document.getElementById("sel-fpc");
const selStock = document.getElementById("sel-stock");
const selPrecio = document.getElementById("sel-precio");
const cantidadInput = document.getElementById("venta-cantidad");
const tipoPrecioSelect = document.getElementById("venta-tipo-precio");
const ventaTotal = document.getElementById("venta-total");
const btnDeselect = document.getElementById("btn-deselect");
const btnConfirmar = document.getElementById("btn-confirmar");

// ============================================
// Referencias DOM - Historial de ventas
// ============================================
const ventasList = document.getElementById("ventas-list");
const ventasLoading = document.getElementById("ventas-loading");
const ventasEmpty = document.getElementById("ventas-empty");
const ventasError = document.getElementById("ventas-error");
const ventasCount = document.getElementById("ventas-count");
const ventasRetry = document.getElementById("ventas-retry");
const btnExportVentas = document.getElementById("btn-export-ventas");

// ============================================
// Cargar inventario según la categoría
// ============================================
const cargarInventario = async (categoria) => {
  if (!categoria) {
    ventaInicial.hidden = false;
    ventaLoading.hidden = true;
    ventaError.hidden = true;
    ventaEmpty.hidden = true;
    ventaProductos.hidden = true;
    todosLosProductos = [];
    return;
  }

  ventaInicial.hidden = true;
  ventaLoading.hidden = false;
  ventaError.hidden = true;
  ventaEmpty.hidden = true;
  ventaProductos.hidden = true;

  try {
    const refCategoria = collection(db, categoria);
    const snap = await getDocs(refCategoria);
    todosLosProductos = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((p) => (p.stock || 0) > 0);

    ventaLoading.hidden = true;
    renderProductos(todosLosProductos);
  } catch (error) {
    console.error("❌ Error cargando inventario:", error);
    ventaLoading.hidden = true;
    ventaError.hidden = false;
  }
};

// ============================================
// Renderizar lista de productos
// ============================================
const renderProductos = (productos) => {
  ventaProductos.innerHTML = "";

  if (!productos.length) {
    ventaProductos.hidden = true;
    ventaEmpty.hidden = false;
    return;
  }

  ventaEmpty.hidden = true;
  ventaProductos.hidden = false;

  productos.forEach((p) => {
    const li = document.createElement("li");
    li.className = "venta-producto";
    li.innerHTML = `
      <div class="venta-producto__info">
        <strong>${escapeHtml(p.marca)} ${escapeHtml(p.modelo)}</strong>
        <span class="venta-producto__fpc">FPC: ${escapeHtml(p.fpc)}</span>
      </div>
      <div class="venta-producto__meta">
        <span class="venta-producto__stock">${p.stock} pza${p.stock === 1 ? "" : "s"}</span>
        <span class="venta-producto__precio">${formatPrecio(p.precioPublico)}</span>
      </div>
    `;
    li.addEventListener("click", () => seleccionarProducto(p));
    ventaProductos.appendChild(li);
  });
};

// ============================================
// Cambio de categoría
// ============================================
categoriaSelect.addEventListener("change", () => {
  const cat = categoriaSelect.value;

  ventaSearchGroup.hidden = !cat;
  searchInput.value = "";

  productoSeleccionado = null;
  ventaSeleccion.hidden = true;

  cargarInventario(cat);
});

// ============================================
// Filtrar por búsqueda
// ============================================
searchInput.addEventListener("input", () => {
  const term = searchInput.value.toLowerCase().trim();
  if (!term) {
    renderProductos(todosLosProductos);
    return;
  }
  const filtrados = todosLosProductos.filter(
    (p) =>
      (p.marca || "").toLowerCase().includes(term) ||
      (p.modelo || "").toLowerCase().includes(term) ||
      (p.fpc || "").toLowerCase().includes(term) ||
      (p.proveedor || "").toLowerCase().includes(term)
  );
  renderProductos(filtrados);
});

// ============================================
// Seleccionar producto
// ============================================
const seleccionarProducto = (p) => {
  productoSeleccionado = p;

  selNombre.textContent = `${p.marca} ${p.modelo}`.trim();
  selFpc.textContent = p.fpc || "—";
  selStock.textContent = p.stock;
  cantidadInput.value = "";
  cantidadInput.max = p.stock;
  cantidadInput.classList.remove("is-invalid");
  const errEl = document.querySelector('[data-error-for="venta-cantidad"]');
  if (errEl) errEl.classList.remove("is-visible");

  actualizarPrecioYTotal();

  ventaSeleccion.hidden = false;
  ventaSeleccion.scrollIntoView({ behavior: "smooth", block: "start" });
  cantidadInput.focus();
};

// ============================================
// Actualizar precio y total
// ============================================
const actualizarPrecioYTotal = () => {
  if (!productoSeleccionado) return;
  const tipo = tipoPrecioSelect.value;
  const precioUnit = Number(productoSeleccionado[tipo]) || 0;
  selPrecio.textContent = formatPrecio(precioUnit);

  const cant = Number(cantidadInput.value) || 0;
  ventaTotal.textContent = formatPrecio(precioUnit * cant);
};

cantidadInput.addEventListener("input", actualizarPrecioYTotal);
tipoPrecioSelect.addEventListener("change", actualizarPrecioYTotal);

// ============================================
// Cancelar selección
// ============================================
btnDeselect.addEventListener("click", () => {
  productoSeleccionado = null;
  ventaSeleccion.hidden = true;
  searchInput.focus();
});

// ============================================
// Confirmar venta
// ============================================
btnConfirmar.addEventListener("click", async () => {
  if (!productoSeleccionado) return;

  const categoriaActual = categoriaSelect.value;
  const cant = Number(cantidadInput.value);
  const errEl = document.querySelector('[data-error-for="venta-cantidad"]');

  if (!cant || cant < 1) {
    cantidadInput.classList.add("is-invalid");
    if (errEl) {
      errEl.textContent = "Ingresa una cantidad válida (mínimo 1)";
      errEl.classList.add("is-visible");
    }
    return;
  }
  if (cant > productoSeleccionado.stock) {
    cantidadInput.classList.add("is-invalid");
    if (errEl) {
      errEl.textContent = `Solo hay ${productoSeleccionado.stock} en stock`;
      errEl.classList.add("is-visible");
    }
    return;
  }

  cantidadInput.classList.remove("is-invalid");
  if (errEl) errEl.classList.remove("is-visible");

  const tipo = tipoPrecioSelect.value;
  const precioUnit = Number(productoSeleccionado[tipo]) || 0;
  const total = precioUnit * cant;

  const confirmado = confirm(
    `¿Confirmar venta?\n\n` +
      `Producto: ${productoSeleccionado.marca} ${productoSeleccionado.modelo}\n` +
      `Cantidad: ${cant}\n` +
      `Precio unitario: ${formatPrecio(precioUnit)}\n` +
      `Total: ${formatPrecio(total)}`
  );
  if (!confirmado) return;

  btnConfirmar.disabled = true;
  btnConfirmar.textContent = "Procesando...";

  try {
    const ref = doc(db, categoriaActual, productoSeleccionado.id);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error("El producto ya no existe");
    }
    const stockActual = Number(snap.data().stock) || 0;
    if (stockActual < cant) {
      throw new Error(`Stock insuficiente. Actual: ${stockActual}`);
    }

    await updateDoc(ref, { stock: stockActual - cant });

    await addDoc(ventasRef, {
      productoId: productoSeleccionado.id,
      categoria: categoriaActual,
      marca: productoSeleccionado.marca,
      modelo: productoSeleccionado.modelo,
      fpc: productoSeleccionado.fpc,
      cantidad: cant,
      tipoPrecio: tipo,
      precioUnitario: precioUnit,
      total: total,
      fecha: serverTimestamp()
    });

    mostrarToast(`Venta registrada: ${cant} × ${productoSeleccionado.modelo}`);
    btnConfirmar.disabled = false;
    btnConfirmar.textContent = "Confirmar venta";

    productoSeleccionado = null;
    ventaSeleccion.hidden = true;
    searchInput.value = "";
    await cargarInventario(categoriaActual);
    await cargarVentas();
  } catch (error) {
    console.error("❌ Error al registrar venta:", error);
    mostrarToast(`Error: ${error.message}`, "error");
    btnConfirmar.disabled = false;
    btnConfirmar.textContent = "Confirmar venta";
  }
});

// ============================================
// Reintentar carga
// ============================================
btnRetry.addEventListener("click", () => cargarInventario(categoriaSelect.value));

// ============================================
// Revertir venta (eliminar + devolver stock)
// ============================================
const revertirVenta = async (id, data) => {
  const categoria = data.categoria || "pantallas";
  const nombre = `${data.marca || ""} ${data.modelo || ""}`.trim();
  const cant = Number(data.cantidad) || 0;

  const confirmado = confirm(
    `¿Revertir esta venta?\n\n` +
      `Producto: ${nombre}\n` +
      `Cantidad a devolver al stock: ${cant}\n\n` +
      `Se eliminará el registro de la venta y se sumará la cantidad al stock actual del producto.`
  );
  if (!confirmado) return;

  try {
    // 1) Devolver stock si el producto existe
    if (data.productoId) {
      const refProducto = doc(db, categoria, data.productoId);
      const snap = await getDoc(refProducto);

      if (snap.exists()) {
        const stockActual = Number(snap.data().stock) || 0;
        await updateDoc(refProducto, { stock: stockActual + cant });
        console.log(`📦 Stock actualizado: ${stockActual} → ${stockActual + cant}`);
      } else {
        console.warn("⚠️ El producto ya no existe, no se puede devolver stock");
      }
    }

    // 2) Eliminar la venta
    await deleteDoc(doc(db, "ventas", id));
    console.log("🗑️ Venta eliminada:", id);

    mostrarToast(`Venta revertida: +${cant} al stock`);

    // 3) Refrescar listas
    await cargarVentas();
    if (categoriaSelect.value === categoria) {
      await cargarInventario(categoria);
    }
  } catch (error) {
    console.error("❌ Error al revertir venta:", error);
    mostrarToast(`Error: ${error.message}`, "error");
  }
};

// ============================================
// Lista de ventas registradas
// ============================================
const renderVenta = (id, data) => {
  const li = document.createElement("li");
  li.className = "venta-item";
  li.dataset.id = id;

  const tipoLabel = data.tipoPrecio === "precioTecnico" ? "Técnico" : "Público";

  li.innerHTML = `
    <div class="venta-item__top">
      <div class="venta-item__title">
        <strong>${escapeHtml(data.marca)} ${escapeHtml(data.modelo)}</strong>
        <span class="venta-item__fpc">FPC: ${escapeHtml(data.fpc || "—")}</span>
      </div>
      <span class="venta-item__total">${formatPrecio(data.total)}</span>
    </div>

    <div class="venta-item__row">
      <span class="venta-item__label">Cantidad:</span>
      <span><strong>${data.cantidad}</strong> pza${data.cantidad === 1 ? "" : "s"}</span>
    </div>

    <div class="venta-item__row">
      <span class="venta-item__label">Precio unitario:</span>
      <span>${formatPrecio(data.precioUnitario)} (${tipoLabel})</span>
    </div>

    <div class="venta-item__footer">
      <span class="venta-item__date">${formatFechaHora(data.fecha)}</span>
      <button type="button" class="btn-revert" aria-label="Revertir venta">
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 7v6h6"/>
          <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6.5 2.6L3 13"/>
        </svg>
        Revertir
      </button>
    </div>
  `;

  const btnRevert = li.querySelector(".btn-revert");
  btnRevert.addEventListener("click", () => revertirVenta(id, data));

  return li;
};

const cargarVentas = async () => {
  ventasLoading.hidden = false;
  ventasEmpty.hidden = true;
  ventasError.hidden = true;
  ventasList.hidden = true;

  try {
    const q = query(ventasRef, orderBy("fecha", "desc"));
    const snap = await getDocs(q);

    ventasCache = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

    ventasList.innerHTML = "";
    ventasCount.textContent = snap.size;

    btnExportVentas.hidden = ventasCache.length === 0;

    if (snap.empty) {
      ventasLoading.hidden = true;
      ventasEmpty.hidden = false;
      return;
    }

    snap.forEach((doc) => {
      ventasList.appendChild(renderVenta(doc.id, doc.data()));
    });

    ventasLoading.hidden = true;
    ventasList.hidden = false;
  } catch (error) {
    console.error("❌ Error al cargar ventas:", error);
    ventasLoading.hidden = true;
    ventasError.hidden = false;
    btnExportVentas.hidden = true;
  }
};

ventasRetry.addEventListener("click", cargarVentas);

// ============================================
// Exportar ventas a Excel
// ============================================
btnExportVentas.addEventListener("click", () => {
  if (!ventasCache.length) {
    mostrarToast("No hay ventas para exportar", "error");
    return;
  }

  const filas = ventasCache.map((v) => ({
    Producto: `${v.marca || ""} ${v.modelo || ""}`.trim(),
    "Categoría": v.categoria || "",
    FPC: v.fpc || "",
    Cantidad: v.cantidad,
    "Tipo de precio": v.tipoPrecio === "precioTecnico" ? "Técnico" : "Público",
    "Precio unitario": v.precioUnitario,
    Total: v.total,
    Fecha: formatFechaHora(v.fecha)
  }));

  const ws = XLSX.utils.json_to_sheet(filas, {
    header: [
      "Producto", "Categoría", "FPC", "Cantidad", "Tipo de precio",
      "Precio unitario", "Total", "Fecha"
    ]
  });

  ws["!cols"] = [
    { wch: 26 },
    { wch: 14 },
    { wch: 16 },
    { wch: 10 },
    { wch: 14 },
    { wch: 16 },
    { wch: 14 },
    { wch: 22 }
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Ventas");

  const hoy = new Date();
  const fecha = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
  const nombreArchivo = `registro-ventas-${fecha}.xlsx`;

  XLSX.writeFile(wb, nombreArchivo);
  mostrarToast(`Exportado: ${nombreArchivo}`);
});

// ============================================
// Inicio
// ============================================
cargarVentas();