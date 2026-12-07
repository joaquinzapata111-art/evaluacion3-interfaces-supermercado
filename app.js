// =========================================================================
// SISTEMA DE GESTIÓN DE PEDIDOS - CADENA DE SUPERMERCADOS
// Cumplimiento estricto RIU 1 - RIU 10 (incluyendo RIU 6.1, 6.2 y 6.3)
// =========================================================================

const USERS_DB = {
  admin: { password: "admin123", role: "admin", nombre: "Administrador" },
  user: { password: "user123", role: "user", nombre: "Usuario" }
};

let currentUser = null;
let failedAttempts = {};
let lockedUsers = {};

// Catálogo inicial de productos (RIU 6)
let productosDB = [
  { numero: "PRD-001", nombre: "Tallarines N°5 Carozzi 400g", cantidad: 50, valor: 1190, estado: "Habilitado" },
  { numero: "PRD-002", nombre: "Tallo de apio fresco unidad", cantidad: 25, valor: 990, estado: "Habilitado" },
  { numero: "PRD-003", nombre: "Tallo de brócoli orgánico", cantidad: 30, valor: 1490, estado: "Habilitado" },
  { numero: "PRD-004", nombre: "Tallo de perejil hidropónico", cantidad: 18, valor: 890, estado: "Habilitado" },
  { numero: "PRD-005", nombre: "Arroz Grado 1 Miraflores 1kg", cantidad: 80, valor: 1590, estado: "Habilitado" },
  { numero: "PRD-006", nombre: "Aceite Vegetal Chef 1L", cantidad: 0, valor: 2390, estado: "Deshabilitado" }
];

// Pedidos ingresados iniciales (RIU 5: cada pedido pertenece al usuario que lo creó; RIU 7: admin ve todos)
let pedidosDB = [
  {
    id: "PED-1001",
    creadoPor: "user",
    nombre: "Camila Andrea Soto",
    run: "18.456.789-K",
    telefono: "+56987654321",
    correo: "camila@soto.cl",
    direccion: "Av. San Miguel 1420, Talca",
    items: [
      { productoNumero: "PRD-001", nombre: "Tallarines N°5 Carozzi 400g", cantidad: 2, valorUnitario: 1190, valorVenta: 2380 },
      { productoNumero: "PRD-002", nombre: "Tallo de apio fresco unidad", cantidad: 1, valorUnitario: 990, valorVenta: 990 }
    ],
    total: 3370,
    vb: "Pendiente",
    destino: ""
  },
  {
    id: "PED-1002",
    creadoPor: "externo",
    nombre: "Carlos Andrés Ramírez",
    run: "16.845.221-7",
    telefono: "+56981427730",
    correo: "carlos@ramirez.cl",
    direccion: "Calle 2 Norte 845, Talca",
    items: [
      { productoNumero: "PRD-005", nombre: "Arroz Grado 1 Miraflores 1kg", cantidad: 4, valorUnitario: 1590, valorVenta: 6360 }
    ],
    total: 6360,
    vb: "Pendiente",
    destino: ""
  }
];

let pedidoEnProcesoId = null;

// Devuelve los pedidos visibles según el perfil logueado:
// - user: únicamente los pedidos ingresados por su propia sesión (RIU 5)
// - admin: todos los pedidos para su procesamiento en RIU 7
function getPedidosVisiblesParaUsuarioActual() {
  if (!currentUser) return [];
  if (currentUser.role === "user") {
    return pedidosDB.filter((p) => p.creadoPor === currentUser.username);
  }
  return pedidosDB;
}

// =========================================================================
// UTILIDADES DE FORMATO Y VALIDACIÓN (CLP, RUN CHILENO, TELÉFONO, BUSCADOR)
// =========================================================================
function formatCLP(monto) {
  return "$" + Math.round(Number(monto || 0)).toLocaleString("es-CL");
}

function escapeHTML(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Formateo predictivo de RUN chileno (ej: 12.345.678-K con K mayúscula)
function formatearRUNPredictivo(valorCrudo) {
  const limpio = String(valorCrudo || "")
    .toUpperCase()
    .replace(/[^0-9K]/g, "");

  if (!limpio) return "";

  let cuerpo = limpio;
  let dv = "";

  if (limpio.length >= 2) {
    const ultimo = limpio.slice(-1);
    if (/[0-9K]/.test(ultimo)) {
      dv = ultimo;
      cuerpo = limpio.slice(0, -1).replace(/K/g, "");
    }
  } else {
    cuerpo = limpio.replace(/K/g, "");
  }

  cuerpo = cuerpo.slice(0, 8);
  if (cuerpo.length === 8 && dv === "K" && limpio.length <= 8) {
    cuerpo = cuerpo.slice(0, 7);
    dv = "K";
  }

  if (!cuerpo) return dv;

  const partes = [];
  let idx = cuerpo.length;
  while (idx > 0) {
    const inicio = Math.max(0, idx - 3);
    partes.unshift(cuerpo.slice(inicio, idx));
    idx = inicio;
  }
  const cuerpoFormateado = partes.join(".");

  if (cuerpo.length >= 7 || (dv && cuerpo.length > 0)) {
    return dv ? `${cuerpoFormateado}-${dv}` : `${cuerpoFormateado}-`;
  }
  return cuerpoFormateado;
}

// Validación matemática módulo 11 del RUN chileno
function validarModulo11RUN(runFormateado) {
  const regexRUN = /^(?:\d{1,2}\.\d{3}\.\d{3}|\d\.\d{3}\.\d{3})-[\dK]$/;
  if (!regexRUN.test(runFormateado)) return false;
  const [cuerpoPuntos, dv] = runFormateado.split("-");
  const cuerpo = cuerpoPuntos.replace(/\./g, "");
  let suma = 0;
  let multiplo = 2;
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += Number(cuerpo[i]) * multiplo;
    multiplo = multiplo === 7 ? 2 : multiplo + 1;
  }
  const resto = 11 - (suma % 11);
  const dvEsperado = resto === 11 ? "0" : resto === 10 ? "K" : String(resto);
  return dv === dvEsperado;
}

// Formateo teléfono RIU 4: CÓDIGO PAÍS + NÚMERO, máx. 12 dígitos (ej: +56987654321)
function formatearTelefonoRIU4(valorCrudo) {
  const raw = String(valorCrudo || "").trim();
  const digitos = raw.replace(/\D/g, "").slice(0, 12);
  if (!digitos) return "";
  return `+${digitos}`;
}

const runInputEl = document.getElementById("ped-run");
if (runInputEl) {
  runInputEl.addEventListener("input", function () {
    this.value = formatearRUNPredictivo(this.value);
  });
}

const telInputEl = document.getElementById("ped-telefono");
if (telInputEl) {
  telInputEl.addEventListener("input", function () {
    this.value = formatearTelefonoRIU4(this.value);
  });
}

// Regla RIU 6: Si cantidad === 0, estado pasa automáticamente a Deshabilitado
function normalizarEstadoProducto(prod) {
  if (Number(prod.cantidad) <= 0) {
    prod.cantidad = 0;
    prod.estado = "Deshabilitado";
  }
  return prod;
}

// Regla RIU 4: Coincidencia de al menos 3 letras consecutivas dentro de una palabra
function coincidePalabraConsecutiva(nombreProducto, consulta) {
  const q = consulta.trim().toLowerCase();
  if (q.length < 3) return false;
  const palabras = nombreProducto.toLowerCase().split(/[\s\-_/().,]+/).filter(Boolean);
  return palabras.some((palabra) => palabra.includes(q));
}

// =========================================================================
// SISTEMA DE MODALES REUTILIZABLE
// =========================================================================
function showModal(title, message, buttons = [{ text: "Aceptar", className: "btn-primary", onClick: closeModal }], variant = "info") {
  document.getElementById("modal-title").textContent = title;
  document.getElementById("modal-message").textContent = message;

  const iconEl = document.getElementById("modal-icon");
  if (variant === "danger") {
    iconEl.style.background = "var(--danger-soft)";
    iconEl.style.color = "#f87171";
    iconEl.textContent = "!";
  } else if (variant === "warning") {
    iconEl.style.background = "var(--warning-soft)";
    iconEl.style.color = "#fbbf24";
    iconEl.textContent = "!";
  } else {
    iconEl.style.background = "var(--primary-soft)";
    iconEl.style.color = "#34d399";
    iconEl.textContent = "✓";
  }

  const actionsEl = document.getElementById("modal-actions");
  actionsEl.innerHTML = "";
  buttons.forEach((btn) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = `btn ${btn.className || "btn-primary"}`;
    b.textContent = btn.text;
    b.onclick = () => {
      closeModal();
      if (btn.onClick) btn.onClick();
    };
    actionsEl.appendChild(b);
  });

  document.getElementById("app-modal").classList.remove("hidden");
}

function closeModal() {
  document.getElementById("app-modal").classList.add("hidden");
}

// =========================================================================
// RIU 2, 3, 8, 9, 10: LOGIN, LOGOUT, ROLES Y DASHBOARD
// =========================================================================
function autocompletarLogin(perfil) {
  if (perfil === "admin") {
    document.getElementById("login-user").value = "admin";
    document.getElementById("login-pass").value = "admin123";
  } else {
    document.getElementById("login-user").value = "user";
    document.getElementById("login-pass").value = "user123";
  }
}

function reiniciarBloqueosDemo() {
  failedAttempts = {};
  lockedUsers = {};
  showModal("Bloqueos Restablecidos", "Se han limpiado los intentos fallidos y bloqueos de cuentas de prueba.");
}

document.getElementById("login-form").addEventListener("submit", function (e) {
  e.preventDefault();
  const userInput = document.getElementById("login-user").value.trim();
  const passInput = document.getElementById("login-pass").value;

  if (!userInput || !passInput) {
    showModal("Campos Obligatorios (RIU 2)", "Debe completar usuario y contraseña para ingresar.", undefined, "warning");
    return;
  }

  if (lockedUsers[userInput]) {
    showModal(
      "Cuenta Bloqueada (RIU 2)",
      "Esta cuenta se encuentra bloqueada tras haber alcanzado 3 intentos fallidos consecutivos.",
      undefined,
      "danger"
    );
    return;
  }

  const foundUser = USERS_DB[userInput];
  if (!foundUser) {
    showModal(
      "Usuario No Existe (RIU 2)",
      "El usuario ingresado no existe en la base de datos del sistema.",
      undefined,
      "danger"
    );
    return;
  }

  if (foundUser.password !== passInput) {
    failedAttempts[userInput] = (failedAttempts[userInput] || 0) + 1;
    if (failedAttempts[userInput] >= 3) {
      lockedUsers[userInput] = true;
      showModal(
        "Cuenta Bloqueada (RIU 2)",
        "Ha fallado 3 veces consecutivas. Su cuenta de usuario ha sido bloqueada por seguridad.",
        undefined,
        "danger"
      );
    } else {
      const restantes = 3 - failedAttempts[userInput];
      showModal(
        "Contraseña Incorrecta",
        `Contraseña inválida. Intento ${failedAttempts[userInput]} de 3 (${restantes} restante${restantes === 1 ? "" : "s"}).`,
        undefined,
        "warning"
      );
    }
    return;
  }

  failedAttempts[userInput] = 0;
  currentUser = { username: userInput, ...foundUser };
  actualizarInterfazPorPerfil();
  navigateTo("home");
});

function logout() {
  currentUser = null;
  document.getElementById("login-user").value = "";
  document.getElementById("login-pass").value = "";
  actualizarInterfazPorPerfil();
  navigateTo("home");
}

function actualizarInterfazPorPerfil() {
  const navList = document.getElementById("nav-list");
  const footerNav = document.getElementById("footer-nav-list");
  const sessionBar = document.getElementById("user-session-bar");
  const loginContainer = document.getElementById("login-container");
  const dashboardContainer = document.getElementById("dashboard-container");

  let menuItems = [{ id: "home", label: "Home" }];

  if (currentUser) {
    sessionBar.classList.remove("hidden");
    document.getElementById("header-role-badge").textContent = currentUser.nombre;
    loginContainer.classList.add("hidden");
    dashboardContainer.classList.remove("hidden");
    document.getElementById("welcome-message").textContent = `Bienvenido USUARIO (${currentUser.nombre})`;

    // RIU 8: Admin -> Home, Productos, Procesamiento de Pedido
    // RIU 9: User  -> Home, Pedidos, Pedido Ingresado
    if (currentUser.role === "admin") {
      menuItems.push(
        { id: "productos", label: "Productos" },
        { id: "procesamiento", label: "Procesamiento de Pedido" }
      );
    } else if (currentUser.role === "user") {
      menuItems.push(
        { id: "pedidos", label: "Pedidos" },
        { id: "pedidos-ingresados", label: "Pedido Ingresado" }
      );
    }

    const quickLinks = document.getElementById("dashboard-cards");
    quickLinks.innerHTML = "";
    menuItems.filter((m) => m.id !== "home").forEach((m) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn btn-primary";
      btn.textContent = `Ir a ${m.label}`;
      btn.onclick = () => navigateTo(m.id);
      quickLinks.appendChild(btn);
    });

    renderizarDashboardResumen();
  } else {
    sessionBar.classList.add("hidden");
    loginContainer.classList.remove("hidden");
    dashboardContainer.classList.add("hidden");
  }

  // RIU 1: Barra de menú y enlaces del FOOT sincronizados
  navList.innerHTML = "";
  footerNav.innerHTML = "";
  menuItems.forEach((item) => {
    const liHead = document.createElement("li");
    liHead.innerHTML = `<a href="#${item.id}" data-view="${item.id}" onclick="navigateTo('${item.id}'); return false;">${item.label}</a>`;
    navList.appendChild(liHead);

    const liFoot = document.createElement("li");
    liFoot.innerHTML = `<a href="#${item.id}" onclick="navigateTo('${item.id}'); return false;">${item.label}</a>`;
    footerNav.appendChild(liFoot);
  });
}

function renderizarDashboardResumen() {
  const pedidosVisibles = getPedidosVisiblesParaUsuarioActual();
  const totalPedidos = pedidosVisibles.length;
  const pendientesVB = pedidosVisibles.filter((p) => p.vb === "Pendiente").length;
  const montoTotal = pedidosVisibles.reduce((acc, p) => acc + Number(p.total || 0), 0);
  const productosActivos = productosDB.filter((p) => {
    normalizarEstadoProducto(p);
    return p.estado === "Habilitado";
  }).length;
  const productosAgotados = productosDB.filter((p) => p.cantidad === 0).length;

  const esUser = currentUser && currentUser.role === "user";
  document.getElementById("dash-orders-title").textContent = esUser
    ? "Mis Últimos Pedidos Registrados"
    : "Últimos Pedidos Registrados (Global)";

  document.getElementById("dashboard-kpis").innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">${esUser ? "Mis Pedidos Registrados" : "Pedidos en Sistema"}</div>
      <div class="kpi-value" style="color: var(--primary);">${totalPedidos}</div>
      <div class="kpi-sub">${esUser ? "Ingresados con su usuario" : "Total general para procesar"}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Pendientes de V.B.</div>
      <div class="kpi-value" style="color: var(--warning);">${pendientesVB}</div>
      <div class="kpi-sub">En espera de validación</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Productos Habilitados</div>
      <div class="kpi-value" style="color: var(--accent);">${productosActivos}</div>
      <div class="kpi-sub">De ${productosDB.length} en catálogo</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Monto Acumulado (CLP)</div>
      <div class="kpi-value mono" style="color: #34d399;">${formatCLP(montoTotal)}</div>
      <div class="kpi-sub">${esUser ? "Total de sus pedidos" : "Valorización total pedidos"}</div>
    </div>
  `;

  document.getElementById("dash-orders-count").textContent = `${totalPedidos} pedido(s)`;
  const tbodyDash = document.getElementById("tbody-dash-orders");
  tbodyDash.innerHTML = "";
  if (pedidosVisibles.length === 0) {
    tbodyDash.innerHTML = `<tr><td colspan="4" style="text-align:center; color: var(--muted);">Sin pedidos registrados aún.</td></tr>`;
  } else {
    pedidosVisibles.slice(0, 5).forEach((ped) => {
      const pillClass = ped.vb === "Si" ? "status-ok" : ped.vb === "No" ? "status-off" : "status-warn";
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td class="mono">${escapeHTML(ped.id)}</td>
        <td>${escapeHTML(ped.nombre)}</td>
        <td class="mono">${formatCLP(ped.total)}</td>
        <td><span class="status-pill ${pillClass}"><span class="status-dot"></span>${escapeHTML(ped.vb)}${ped.destino ? ` · ${escapeHTML(ped.destino)}` : ""}</span></td>
      `;
      tbodyDash.appendChild(tr);
    });
  }

  const alertsEl = document.getElementById("dashboard-alerts");
  alertsEl.innerHTML = `
    <div class="alert-item ${pendientesVB > 0 ? "alert-warn" : "alert-ok"}">
      ${pendientesVB > 0 ? `⚠ Hay ${pendientesVB} pedido(s) pendiente(s) de Visto Bueno.` : "✓ Todos los pedidos cuentan con resolución de V.B."}
    </div>
    <div class="alert-item ${productosAgotados > 0 ? "alert-warn" : "alert-ok"}">
      ${productosAgotados > 0 ? `⚠ ${productosAgotados} producto(s) con stock 0 deshabilitado(s) automáticamente (RIU 6).` : "✓ Todos los productos del catálogo tienen stock disponible."}
    </div>
    <div class="alert-item alert-info">
      ℹ Perfil activo: <strong>${escapeHTML(currentUser.nombre)}</strong>. Acceso restringido estrictamente a sus vistas habilitadas (RIU 10).
    </div>
  `;
}

// RIU 10: Control estricto de navegación y bloqueo de URL cruzada
function navigateTo(viewId) {
  const allowedByRole = {
    guest: ["home"],
    admin: ["home", "productos", "procesamiento"],
    user: ["home", "pedidos", "pedidos-ingresados"]
  };

  const roleKey = currentUser ? currentUser.role : "guest";
  if (!allowedByRole[roleKey].includes(viewId)) {
    showModal(
      "Acceso Restringido (RIU 10)",
      "Su perfil actual no tiene autorización para acceder a esta vista.",
      undefined,
      "danger"
    );
    window.location.hash = "#home";
    viewId = "home";
  } else {
    window.location.hash = `#${viewId}`;
  }

  document.querySelectorAll(".view-section").forEach((sec) => sec.classList.add("hidden"));
  const target = document.getElementById(`view-${viewId}`);
  if (target) target.classList.remove("hidden");

  document.querySelectorAll("#nav-list a").forEach((a) => {
    a.classList.toggle("active", a.dataset.view === viewId);
  });

  if (viewId === "home" && currentUser) {
    renderizarDashboardResumen();
  }
  if (viewId === "pedidos") {
    const telEl = document.getElementById("ped-telefono");
    if (telEl && !telEl.value.trim()) telEl.value = "+569";
    if (!document.getElementById("edit-pedido-id").value && document.querySelectorAll("#detalle-tbody tr").length === 0) {
      inicializarTablaDetallePedido();
    }
    }
  if (viewId === "pedidos-ingresados") renderizarPedidosIngresados();
  if (viewId === "productos") {
    volverListaProductosDirecto();
    renderizarProductos();
  }
  if (viewId === "procesamiento") {
    volverPaso1Procesamiento();
    renderizarProcesamiento();
  }
}

window.addEventListener("hashchange", () => {
  const hashView = window.location.hash.replace("#", "") || "home";
  navigateTo(hashView);
});

// =========================================================================
// RIU 4: VISTA PEDIDOS (PERFIL USER)
// =========================================================================
function obtenerProductosDisponiblesOrden() {
  return productosDB.filter((p) => {
    normalizarEstadoProducto(p);
    return p.estado === "Habilitado" && p.cantidad > 0;
  });
}

function renderizarOpcionesDropdownProducto(tr, filtro = "") {
  const dropdown = tr.querySelector(".search-dropdown");
  const inputProd = tr.querySelector(".det-producto");
  const inputCant = tr.querySelector(".det-cantidad");
  if (!dropdown || !inputProd) return;

  const disponibles = obtenerProductosDisponiblesOrden();
  const query = filtro.trim().toLowerCase();

  let matches = disponibles;
  let headerText = "Seleccione un producto disponible (o escriba 3+ letras para filtrar):";

  if (query.length > 0 && query.length < 3) {
    // Muestra todos los disponibles mientras escribe menos de 3 letras, o filtra desde 3 letras consecutivas (RIU 4)
    headerText = `Escriba ${3 - query.length} letra(s) más para filtrar o elija de la lista:`;
  } else if (query.length >= 3) {
    matches = disponibles.filter((p) => coincidePalabraConsecutiva(p.nombre, query));
    headerText = `Resultados para "${escapeHTML(filtro.trim())}":`;
  }

  dropdown.innerHTML = `<div class="search-dropdown-header">${headerText}</div>`;

  if (matches.length === 0) {
    dropdown.innerHTML += `<div class="search-dropdown-empty">Sin productos habilitados con "${escapeHTML(filtro.trim())}"</div>`;
  } else {
    matches.forEach((m) => {
      const opt = document.createElement("div");
      opt.className = "search-dropdown-item";
      opt.innerHTML = `
        <span>${escapeHTML(m.nombre)}</span>
        <span class="search-dropdown-item-meta mono">
          <span class="search-dropdown-price">${formatCLP(m.valor)}</span>
          <span class="search-dropdown-stock">(Stock: ${m.cantidad})</span>
        </span>
      `;
      opt.addEventListener("mousedown", (ev) => {
        ev.preventDefault();
        inputProd.value = m.nombre;
        inputProd.dataset.prodNum = m.numero;
        inputProd.dataset.unitPrice = m.valor;
        const editId = document.getElementById("edit-pedido-id").value;
        const maxStock = Math.min(100, getStockDisponibleParaFila(m.numero, tr, editId));
        let cantActual = Number(inputCant.value) || 1;
        if (cantActual > maxStock) cantActual = maxStock;
        inputCant.value = cantActual > 0 ? cantActual : "";
        dropdown.classList.add("hidden");
        actualizarFilaVenta(tr);
      });
      dropdown.appendChild(opt);
    });
  }
  dropdown.classList.remove("hidden");
}

function inicializarTablaDetallePedido(itemsExistentes = null) {
  const tbody = document.getElementById("detalle-tbody");
  tbody.innerHTML = "";
  const filasIniciales = itemsExistentes && itemsExistentes.length > 0 ? itemsExistentes : Array(5).fill(null);
  filasIniciales.forEach((item) => crearFilaDetalleDOM(item));
  // RIU 4: Al menos 5 filas visibles
  if (filasIniciales.length < 5) {
    for (let i = filasIniciales.length; i < 5; i++) crearFilaDetalleDOM(null);
  }
  recalcularTotalPedido();
}

function getStockDisponibleParaFila(prodNumero, trActual, editPedidoId) {
  const prod = productosDB.find((p) => p.numero === prodNumero);
  if (!prod) return 0;
  normalizarEstadoProducto(prod);
  if (prod.estado !== "Habilitado" || prod.cantidad <= 0) return 0;

  let disponible = prod.cantidad;

  if (editPedidoId) {
    const pedOriginal = pedidosDB.find((p) => p.id === editPedidoId);
    if (pedOriginal) {
      const itemPrev = pedOriginal.items.find((it) => it.productoNumero === prodNumero);
      if (itemPrev) disponible += Number(itemPrev.cantidad) || 0;
    }
  }

  document.querySelectorAll("#detalle-tbody tr").forEach((row) => {
    if (row === trActual) return;
    const pInp = row.querySelector(".det-producto");
    const cInp = row.querySelector(".det-cantidad");
    if (pInp.dataset.prodNum === prodNumero) {
      disponible -= Number(cInp.value) || 0;
    }
  });

  return Math.max(0, disponible);
}

function crearFilaDetalleDOM(item = null) {
  const tbody = document.getElementById("detalle-tbody");
  const tr = document.createElement("tr");

  const cantVal = item ? item.cantidad : "";
  const prodVal = item ? item.nombre : "";
  const prodNum = item ? item.productoNumero : "";
  const unitVal = item ? item.valorUnitario : 0;
  const ventaVal = item ? item.valorVenta : 0;

  tr.innerHTML = `
    <td>
      <input type="number" class="det-cantidad mono" min="1" max="100" value="${cantVal}" placeholder="1 - 100" aria-label="Cantidad" />
    </td>
    <td class="product-search-cell">
      <div class="product-select-input-wrap">
        <input type="text" class="det-producto" data-prod-num="${escapeHTML(prodNum)}" data-unit-price="${unitVal}" value="${escapeHTML(prodVal)}" placeholder="Seleccione o escriba producto..." autocomplete="off" aria-label="Producto" />
        <span class="product-select-arrow" aria-hidden="true">▾</span>
      </div>
      <div class="search-dropdown hidden"></div>
    </td>
    <td>
      <input type="text" class="det-unitario mono" value="${unitVal ? formatCLP(unitVal) : ""}" readonly tabindex="-1" aria-label="Valor unitario (solo lectura)" />
    </td>
    <td>
      <input type="text" class="det-venta mono" data-raw-venta="${ventaVal}" value="${ventaVal ? formatCLP(ventaVal) : ""}" readonly tabindex="-1" aria-label="Valor venta (solo lectura)" />
    </td>
  `;

  const inputCant = tr.querySelector(".det-cantidad");
  const inputProd = tr.querySelector(".det-producto");
  const dropdown = tr.querySelector(".search-dropdown");

  inputCant.addEventListener("input", () => {
    let val = Number(inputCant.value);
    if (val < 0) val = 0;
    if (val > 100) {
      val = 100;
      showModal("Límite de Cantidad (RIU 4)", "La cantidad máxima permitida por fila es de 100 unidades.", undefined, "warning");
    }

    const pNum = inputProd.dataset.prodNum;
    if (pNum) {
      const editId = document.getElementById("edit-pedido-id").value;
      const maxStock = Math.min(100, getStockDisponibleParaFila(pNum, tr, editId));
      if (val > maxStock) {
        val = maxStock;
        showModal("Stock Disponible", `Solo existen ${maxStock} unidad(es) disponible(s) para este producto.`, undefined, "warning");
      }
    }

    if (inputCant.value !== "") {
      inputCant.value = val || "";
    }
    actualizarFilaVenta(tr);
  });

  // Al hacer clic o enfocar el campo Producto, despliega todas las opciones habilitadas con su precio y stock
  inputProd.addEventListener("focus", () => {
    const filtro = inputProd.dataset.prodNum ? "" : inputProd.value;
    renderizarOpcionesDropdownProducto(tr, filtro);
  });

  inputProd.addEventListener("click", () => {
    const filtro = inputProd.dataset.prodNum ? "" : inputProd.value;
    renderizarOpcionesDropdownProducto(tr, filtro);
  });

  // Al escribir, filtra desde 3 letras consecutivas excluyendo stock 0 o deshabilitados (RIU 4 & 6)
  inputProd.addEventListener("input", () => {
    inputProd.dataset.prodNum = "";
    inputProd.dataset.unitPrice = "0";
    actualizarFilaVenta(tr);
    renderizarOpcionesDropdownProducto(tr, inputProd.value);
  });

  inputProd.addEventListener("blur", () => {
    setTimeout(() => {
      dropdown.classList.add("hidden");
      // Si el usuario escribió texto libre sin elegir una opción válida del catálogo, limpiar para evitar precios inventados
      if (!inputProd.dataset.prodNum && inputProd.value.trim() !== "") {
        inputProd.value = "";
        actualizarFilaVenta(tr);
      }
    }, 150);
  });

  tbody.appendChild(tr);
  actualizarScrollDetalle();
}

function actualizarFilaVenta(tr) {
  const cant = Number(tr.querySelector(".det-cantidad").value) || 0;
  const unit = Number(tr.querySelector(".det-producto").dataset.unitPrice) || 0;
  const venta = cant * unit;

  tr.querySelector(".det-unitario").value = unit > 0 ? formatCLP(unit) : "";
  const ventaInput = tr.querySelector(".det-venta");
  ventaInput.dataset.rawVenta = venta;
  ventaInput.value = venta > 0 ? formatCLP(venta) : "";

  recalcularTotalPedido();
}

function recalcularTotalPedido() {
  let total = 0;
  document.querySelectorAll(".det-venta").forEach((inp) => {
    total += Number(inp.dataset.rawVenta) || 0;
  });
  document.getElementById("ped-total").value = formatCLP(total);
}

function agregarFilaPedido() {
  crearFilaDetalleDOM(null);
}

function eliminarFilaPedido() {
  const tbody = document.getElementById("detalle-tbody");
  const rows = Array.from(tbody.querySelectorAll("tr"));
  // RIU 4: No eliminar filas con productos ingresados y dejar al menos una fila en blanco
  const emptyRows = rows.filter(
    (r) => !r.querySelector(".det-producto").dataset.prodNum && !r.querySelector(".det-producto").value.trim()
  );
  if (emptyRows.length <= 1) {
    showModal(
      "Regla de Tabla (RIU 4)",
      "No es posible eliminar filas con productos ingresados y debe conservarse al menos una fila en blanco.",
      undefined,
      "warning"
    );
    return;
  }
  emptyRows[emptyRows.length - 1].remove();
  actualizarScrollDetalle();
}

function actualizarScrollDetalle() {
  const wrapper = document.getElementById("detalle-table-wrapper");
  const count = document.querySelectorAll("#detalle-tbody tr").length;
  // RIU 4: Al llegar a más de 10 productos/filas se habilita scroll vertical
  wrapper.classList.toggle("scrollable-10", count > 10);
}

function confirmarBorrarPedido() {
  showModal(
    "Confirmar Limpieza (RIU 4)",
    "¿Está seguro de que desea borrar todos los campos ingresados en el formulario de pedido?",
    [
      { text: "Cancelar", className: "btn-outline" },
      {
        text: "Sí, borrar",
        className: "btn-danger",
        onClick: () => {
          document.getElementById("pedido-form").reset();
          document.getElementById("edit-pedido-id").value = "";
          document.getElementById("pedidos-form-title").textContent = "Ingreso de Pedidos";
          document.getElementById("pedidos-edit-badge").classList.add("hidden");
          document.getElementById("ped-telefono").value = "+569";
          limpiarErroresFormulario("pedido-form");
          inicializarTablaDetallePedido();
        }
      }
    ],
    "warning"
  );
}

function limpiarErroresFormulario(formId) {
  document.querySelectorAll(`#${formId} .input-error`).forEach((el) => el.classList.remove("input-error"));
}

// Validación y envío de pedido (RIU 4)
document.getElementById("pedido-form").addEventListener("submit", function (e) {
  e.preventDefault();
  limpiarErroresFormulario("pedido-form");

  const nombreEl = document.getElementById("ped-nombre");
  const runEl = document.getElementById("ped-run");
  const telEl = document.getElementById("ped-telefono");
  const correoEl = document.getElementById("ped-correo");
  const dirEl = document.getElementById("ped-direccion");

  const errores = [];
  const regexNombreTexto = /^[a-zA-ZÁÉÍÓÚáéíóúÑñ]+(?:\s+[a-zA-ZÁÉÍÓÚáéíóúÑñ]+)+$/;
  const regexCorreo = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;

  const nombreVal = nombreEl.value.trim();
  const runVal = formatearRUNPredictivo(runEl.value.trim());
  runEl.value = runVal;

  const telVal = formatearTelefonoRIU4(telEl.value);
  telEl.value = telVal;
  const telDigitos = telVal.replace(/\D/g, "");

  const correoVal = correoEl.value.trim();
  const dirVal = dirEl.value.trim();

  if (!nombreVal || nombreVal.length > 255 || !regexNombreTexto.test(nombreVal)) {
    nombreEl.classList.add("input-error");
    errores.push("Nombre completo (solo texto, nombre y apellido, máx. 255 caracteres)");
  }
  if (!runVal || runVal.length > 255 || !validarModulo11RUN(runVal)) {
    runEl.classList.add("input-error");
    errores.push("RUN válido con formato 12.345.678-K y dígito verificador correcto");
  }
  if (!telVal.startsWith("+") || telDigitos.length < 9 || telDigitos.length > 12) {
    telEl.classList.add("input-error");
    errores.push("Teléfono en formato código país + número (ej: +56987654321, máx. 12 dígitos)");
  }
  if (!correoVal || correoVal.length > 255 || !regexCorreo.test(correoVal)) {
    correoEl.classList.add("input-error");
    errores.push("Correo electrónico válido (ej: nombre@apellido.cl)");
  }
  if (!dirVal || dirVal.length > 255) {
    dirEl.classList.add("input-error");
    errores.push("Dirección (obligatoria, máx. 255 caracteres)");
  }

  const editId = document.getElementById("edit-pedido-id").value;
  const items = [];
  let errorDetalle = false;

  document.querySelectorAll("#detalle-tbody tr").forEach((tr) => {
    const prodInp = tr.querySelector(".det-producto");
    const cantInp = tr.querySelector(".det-cantidad");
    const pNum = prodInp.dataset.prodNum;
    const rawNombre = prodInp.value.trim();
    const cant = Number(cantInp.value);

    if (!pNum && !rawNombre && !cantInp.value) return;

    const prodCatalogo = productosDB.find((p) => p.numero === pNum);
    if (!prodCatalogo) {
      prodInp.classList.add("input-error");
      errorDetalle = true;
      return;
    }

    normalizarEstadoProducto(prodCatalogo);
    const maxStock = Math.min(100, getStockDisponibleParaFila(pNum, tr, editId));

    if (prodCatalogo.estado !== "Habilitado" || prodCatalogo.cantidad <= 0 || isNaN(cant) || cant <= 0 || cant > maxStock) {
      cantInp.classList.add("input-error");
      errorDetalle = true;
      return;
    }

    const unit = Number(prodCatalogo.valor);
    items.push({
      productoNumero: prodCatalogo.numero,
      nombre: prodCatalogo.nombre,
      cantidad: cant,
      valorUnitario: unit,
      valorVenta: cant * unit
    });
  });

  if (errorDetalle) {
    errores.push("Detalle de productos con cantidad o producto inválido");
  }
  if (items.length === 0) {
    const primeraFilaProd = document.querySelector("#detalle-tbody tr .det-producto");
    if (primeraFilaProd) primeraFilaProd.classList.add("input-error");
    errores.push("Debe ingresar al menos un producto válido en la tabla de detalle");
  }

  if (errores.length > 0) {
    showModal(
      "Campos Obligatorios o Inválidos (RIU 4)",
      `Corrija los campos destacados: ${errores.join("; ")}.`,
      undefined,
      "danger"
    );
    return;
  }

  // Restaurar stock previo si es edición
  if (editId) {
    const pedAnterior = pedidosDB.find((p) => p.id === editId);
    if (pedAnterior) {
      pedAnterior.items.forEach((it) => {
        const prod = productosDB.find((p) => p.numero === it.productoNumero);
        if (prod) prod.cantidad += Number(it.cantidad) || 0;
      });
    }
  }

  // Descontar stock nuevo y aplicar regla RIU 6 (stock 0 -> Deshabilitado)
  items.forEach((it) => {
    const prod = productosDB.find((p) => p.numero === it.productoNumero);
    if (prod) {
      prod.cantidad = Math.max(0, Number(prod.cantidad) - Number(it.cantidad));
      normalizarEstadoProducto(prod);
    }
  });

  const total = items.reduce((acc, it) => acc + it.valorVenta, 0);

  if (editId) {
    const idx = pedidosDB.findIndex((p) => p.id === editId);
    if (idx !== -1) {
      pedidosDB[idx] = {
        ...pedidosDB[idx],
        nombre: nombreVal,
        run: runVal,
        telefono: telVal,
        correo: correoVal,
        direccion: dirVal,
        items,
        total
      };
    }
  } else {
    const maxNum = pedidosDB.reduce((max, p) => {
      const num = Number(String(p.id).replace(/\D/g, "")) || 1000;
      return Math.max(max, num);
    }, 1000);
    const nuevoId = `PED-${maxNum + 1}`;
    pedidosDB.push({
      id: nuevoId,
      creadoPor: currentUser ? currentUser.username : "user",
      nombre: nombreVal,
      run: runVal,
      telefono: telVal,
      correo: correoVal,
      direccion: dirVal,
      items,
      total,
      vb: "Pendiente",
      destino: ""
    });
  }

  document.getElementById("pedido-form").reset();
  document.getElementById("edit-pedido-id").value = "";
  document.getElementById("pedidos-form-title").textContent = "Ingreso de Pedidos";
  document.getElementById("pedidos-edit-badge").classList.add("hidden");
  document.getElementById("ped-telefono").value = "+569";
  inicializarTablaDetallePedido();

  showModal("Pedido Registrado", "El pedido ha sido guardado correctamente.", [
    { text: "Ir a Pedido Ingresado", className: "btn-primary", onClick: () => navigateTo("pedidos-ingresados") }
  ]);
});

// =========================================================================
// RIU 5: VISTA PEDIDOS INGRESADOS (PERFIL USER — SOLO SUS PROPIOS PEDIDOS)
// =========================================================================
function renderizarPedidosIngresados() {
  const tbody = document.getElementById("tbody-pedidos-ingresados");
  const pedidosPropios = getPedidosVisiblesParaUsuarioActual();
  document.getElementById("contador-pedidos-ingresados").textContent = `${pedidosPropios.length} registro(s) propio(s)`;
  tbody.innerHTML = "";

  if (pedidosPropios.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color: var(--muted); padding: 1.5rem;">Aún no tiene pedidos ingresados con su usuario.</td></tr>`;
    return;
  }

  pedidosPropios.forEach((ped) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><input type="checkbox" class="chk-pedido" value="${escapeHTML(ped.id)}" aria-label="Seleccionar ${escapeHTML(ped.id)}" onchange="seleccionUnicaCheckbox(this, '.chk-pedido')" /></td>
      <td class="mono">${escapeHTML(ped.id)}</td>
      <td>${escapeHTML(ped.nombre)}</td>
      <td>${escapeHTML(ped.correo)}</td>
      <td class="mono">${escapeHTML(ped.telefono)}</td>
      <td class="mono">${formatCLP(ped.total)}</td>
    `;
    tbody.appendChild(tr);
  });
}

function seleccionUnicaCheckbox(current, selector) {
  document.querySelectorAll(selector).forEach((cb) => {
    if (cb !== current) cb.checked = false;
    const row = cb.closest("tr");
    if (row) row.classList.toggle("row-selected", cb.checked);
  });
}

function obtenerSeleccionado(selector) {
  const checked = Array.from(document.querySelectorAll(selector)).filter((cb) => cb.checked);
  if (checked.length !== 1) return null;
  return checked[0].value;
}

function editarPedidoSeleccionado() {
  const id = obtenerSeleccionado(".chk-pedido");
  if (!id) {
    showModal("Selección Requerida (RIU 5)", "Debe seleccionar exactamente una fila antes de presionar Editar.", undefined, "warning");
    return;
  }
  const ped = getPedidosVisiblesParaUsuarioActual().find((p) => p.id === id);
  if (!ped) {
    showModal("Operación No Permitida", "Solo puede editar pedidos ingresados por su propio usuario.", undefined, "danger");
    return;
  }
  navigateTo("pedidos");
  document.getElementById("pedidos-form-title").textContent = `Editando Pedido ${ped.id}`;
  document.getElementById("pedidos-edit-badge").classList.remove("hidden");
  document.getElementById("edit-pedido-id").value = ped.id;
  document.getElementById("ped-nombre").value = ped.nombre;
  document.getElementById("ped-run").value = ped.run;
  document.getElementById("ped-telefono").value = formatearTelefonoRIU4(ped.telefono);
  document.getElementById("ped-correo").value = ped.correo;
  document.getElementById("ped-direccion").value = ped.direccion;
  inicializarTablaDetallePedido(ped.items);
}

function eliminarPedidoSeleccionado() {
  const id = obtenerSeleccionado(".chk-pedido");
  if (!id) {
    showModal("Selección Requerida (RIU 5)", "Debe seleccionar exactamente una fila antes de presionar Eliminar.", undefined, "warning");
    return;
  }
  const pedPropio = getPedidosVisiblesParaUsuarioActual().find((p) => p.id === id);
  if (!pedPropio) {
    showModal("Operación No Permitida", "Solo puede eliminar pedidos ingresados por su propio usuario.", undefined, "danger");
    return;
  }
  showModal(
    "Confirmar Eliminación (RIU 5)",
    `¿Está seguro de eliminar el pedido ${id}? Esta acción devolverá el stock al catálogo.`,
    [
      { text: "Cancelar", className: "btn-outline" },
      {
        text: "Eliminar",
        className: "btn-danger",
        onClick: () => {
          const pedAEliminar = pedidosDB.find((p) => p.id === id && p.creadoPor === currentUser.username);
          if (pedAEliminar) {
            pedAEliminar.items.forEach((it) => {
              const prod = productosDB.find((p) => p.numero === it.productoNumero);
              if (prod) prod.cantidad += Number(it.cantidad) || 0;
            });
            pedidosDB = pedidosDB.filter((p) => p.id !== id);
          }
          renderizarPedidosIngresados();
        }
      }
    ],
    "danger"
  );
}

// =========================================================================
// RIU 6 (6.1, 6.2, 6.3): VISTA PRODUCTOS (PERFIL ADMIN)
// =========================================================================
function productoEstaEnUso(prodNumero) {
  return pedidosDB.some((ped) => ped.items.some((it) => it.productoNumero === prodNumero));
}

function renderizarProductos() {
  const tbody = document.getElementById("tbody-productos");
  document.getElementById("contador-productos").textContent = `${productosDB.length} producto(s)`;
  tbody.innerHTML = "";

  productosDB.forEach((prod) => {
    normalizarEstadoProducto(prod);
    const pillClass = prod.estado === "Habilitado" ? "status-ok" : "status-off";
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><input type="checkbox" class="chk-producto" value="${escapeHTML(prod.numero)}" aria-label="Seleccionar ${escapeHTML(prod.nombre)}" onchange="seleccionUnicaCheckbox(this, '.chk-producto')" /></td>
      <td class="mono">${escapeHTML(prod.numero)}</td>
      <td>${escapeHTML(prod.nombre)}</td>
      <td class="mono">${prod.cantidad}</td>
      <td class="mono">${formatCLP(prod.valor)}</td>
      <td><span class="status-pill ${pillClass}"><span class="status-dot"></span>${escapeHTML(prod.estado)}</span></td>
    `;
    tbody.appendChild(tr);
  });
}

function abrirFormProducto(modo) {
  const numInp = document.getElementById("prod-numero");
  const nomInp = document.getElementById("prod-nombre");
  const cantInp = document.getElementById("prod-cantidad");
  const valInp = document.getElementById("prod-valor");
  const estInp = document.getElementById("prod-estado");
  const noteEl = document.getElementById("prod-rule-note");

  document.getElementById("prod-mode").value = modo;
  numInp.disabled = false;
  valInp.disabled = false;
  estInp.disabled = false;
  noteEl.classList.add("hidden");
  noteEl.textContent = "";

  if (modo === "editar") {
    const selNum = obtenerSeleccionado(".chk-producto");
    if (!selNum) {
      showModal("Selección Requerida (RIU 6.2)", "Debe seleccionar un producto de la tabla antes de presionar Editar.", undefined, "warning");
      return;
    }
    const prod = productosDB.find((p) => p.numero === selNum);
    normalizarEstadoProducto(prod);

    document.getElementById("prod-form-title").textContent = `Editar Producto (${prod.numero})`;
    numInp.value = prod.numero;
    numInp.disabled = true;
    nomInp.value = prod.nombre;
    cantInp.value = prod.cantidad;
    valInp.value = prod.valor;
    estInp.value = prod.estado;

    const enUso = productoEstaEnUso(prod.numero);
    if (enUso) {
      estInp.disabled = true;
      valInp.disabled = true;
      noteEl.textContent = "Regla RIU 6: Este producto está siendo usado en Pedidos, Pedido Ingresado o Procesamiento; no se puede deshabilitar ni modificar su valor.";
      noteEl.classList.remove("hidden");
    } else if (prod.estado === "Deshabilitado") {
      valInp.disabled = true;
      noteEl.textContent = "Regla RIU 6: El valor de un producto deshabilitado no puede modificarse.";
      noteEl.classList.remove("hidden");
    }
  } else {
    document.getElementById("prod-form-title").textContent = "Ingresar Producto (RIU 6.1)";
    document.getElementById("producto-form").reset();
  }

  document.getElementById("productos-list-panel").classList.add("hidden");
  document.getElementById("productos-form-panel").classList.remove("hidden");
}

function volverListaProductosDirecto() {
  document.getElementById("productos-form-panel").classList.add("hidden");
  document.getElementById("productos-list-panel").classList.remove("hidden");
}

function confirmarBorrarFormProducto() {
  showModal(
    "Confirmar Borrar (RIU 6.1)",
    "¿Está seguro de limpiar los datos ingresados en el formulario de producto?",
    [
      { text: "Cancelar", className: "btn-outline" },
      {
        text: "Borrar",
        className: "btn-danger",
        onClick: () => {
          const isEdit = document.getElementById("prod-mode").value === "editar";
          const savedNum = document.getElementById("prod-numero").value;
          document.getElementById("producto-form").reset();
          if (isEdit) document.getElementById("prod-numero").value = savedNum;
        }
      }
    ],
    "warning"
  );
}

function confirmarVolverProductos() {
  showModal(
    "Confirmar Volver (RIU 6.1)",
    "¿Desea volver al listado de productos sin guardar cambios?",
    [
      { text: "Cancelar", className: "btn-outline" },
      { text: "Volver", className: "btn-primary", onClick: volverListaProductosDirecto }
    ],
    "warning"
  );
}

document.getElementById("producto-form").addEventListener("submit", function (e) {
  e.preventDefault();
  const modo = document.getElementById("prod-mode").value;
  const numero = document.getElementById("prod-numero").value.trim().toUpperCase();
  const nombre = document.getElementById("prod-nombre").value.trim();
  const cantidad = Number(document.getElementById("prod-cantidad").value);
  let valor = Number(document.getElementById("prod-valor").value);
  let estado = document.getElementById("prod-estado").value;

  if (!numero || !nombre || isNaN(cantidad) || cantidad < 0 || isNaN(valor) || valor <= 0) {
    showModal("Datos Inválidos (RIU 6.1)", "Complete todos los campos obligatorios (Cantidad >= 0 y Valor > 0).", undefined, "danger");
    return;
  }

  if (modo === "crear") {
    if (productosDB.some((p) => p.numero.toUpperCase() === numero)) {
      showModal("Código Duplicado", "Ya existe un producto con ese Producto Número.", undefined, "danger");
      return;
    }
    const nuevoProd = normalizarEstadoProducto({ numero, nombre, cantidad, valor, estado });
    productosDB.push(nuevoProd);
  } else {
    const idx = productosDB.findIndex((p) => p.numero === numero);
    if (idx !== -1) {
      const actual = productosDB[idx];
      const enUso = productoEstaEnUso(numero);
      if (enUso) {
        estado = actual.estado;
        valor = actual.valor;
      } else if (actual.estado === "Deshabilitado") {
        valor = actual.valor;
      }
      productosDB[idx] = normalizarEstadoProducto({ numero, nombre, cantidad, valor, estado });
    }
  }

  volverListaProductosDirecto();
  renderizarProductos();
});

function eliminarProductoSeleccionado() {
  const selNum = obtenerSeleccionado(".chk-producto");
  if (!selNum) {
    showModal("Selección Requerida (RIU 6.3)", "Debe seleccionar un producto de la tabla antes de presionar Eliminar.", undefined, "warning");
    return;
  }
  if (productoEstaEnUso(selNum)) {
    showModal(
      "Operación Bloqueada (RIU 6)",
      "No se puede eliminar un producto que está siendo utilizado en Pedidos, Pedido Ingresado o Procesamiento.",
      undefined,
      "danger"
    );
    return;
  }
  showModal(
    "Confirmar Eliminación (RIU 6.3)",
    `¿Está seguro de eliminar permanentemente el producto ${selNum}?`,
    [
      { text: "Cancelar", className: "btn-outline" },
      {
        text: "Eliminar",
        className: "btn-danger",
        onClick: () => {
          productosDB = productosDB.filter((p) => p.numero !== selNum);
          renderizarProductos();
        }
      }
    ],
    "danger"
  );
}

// =========================================================================
// RIU 7: PROCESAMIENTO DE PEDIDO EN 2 PASOS (PERFIL ADMIN)
// =========================================================================
function renderizarProcesamiento() {
  const tbody = document.getElementById("tbody-procesamiento");
  tbody.innerHTML = "";

  pedidosDB.forEach((ped) => {
    const pillClass = ped.vb === "Si" ? "status-ok" : ped.vb === "No" ? "status-off" : "status-warn";
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><input type="checkbox" class="chk-proc" value="${escapeHTML(ped.id)}" aria-label="Seleccionar ${escapeHTML(ped.id)}" onchange="seleccionUnicaCheckbox(this, '.chk-proc')" /></td>
      <td class="mono">${escapeHTML(ped.id)}</td>
      <td>${escapeHTML(ped.nombre)}</td>
      <td>${escapeHTML(ped.correo)}</td>
      <td class="mono">${escapeHTML(ped.telefono)}</td>
      <td class="mono">${formatCLP(ped.total)}</td>
      <td><span class="status-pill ${pillClass}"><span class="status-dot"></span>${escapeHTML(ped.vb)}${ped.destino ? ` (${escapeHTML(ped.destino)})` : ""}</span></td>
    `;
    tbody.appendChild(tr);
  });
}

function iniciarPaso2Procesamiento() {
  const id = obtenerSeleccionado(".chk-proc");
  if (!id) {
    showModal("Selección Requerida (RIU 7)", "Debe seleccionar exactamente una fila del listado antes de presionar «Procesar».", undefined, "warning");
    return;
  }
  pedidoEnProcesoId = id;
  const ped = pedidosDB.find((p) => p.id === id);

  const filasItems = ped.items
    .map(
      (i) => `
      <tr>
        <td class="mono">${i.cantidad}</td>
        <td>${escapeHTML(i.nombre)}</td>
        <td class="mono">${formatCLP(i.valorUnitario)}</td>
        <td class="mono">${formatCLP(i.valorVenta)}</td>
      </tr>`
    )
    .join("");

  document.getElementById("proc-readonly-details").innerHTML = `
    <div class="readonly-grid">
      <div class="ro-field"><div class="ro-label">Número Pedido</div><div class="ro-val mono">${escapeHTML(ped.id)}</div></div>
      <div class="ro-field"><div class="ro-label">Nombre Completo</div><div class="ro-val">${escapeHTML(ped.nombre)}</div></div>
      <div class="ro-field"><div class="ro-label">RUN</div><div class="ro-val mono">${escapeHTML(ped.run)}</div></div>
      <div class="ro-field"><div class="ro-label">Teléfono</div><div class="ro-val mono">${escapeHTML(ped.telefono)}</div></div>
      <div class="ro-field"><div class="ro-label">Correo Electrónico</div><div class="ro-val">${escapeHTML(ped.correo)}</div></div>
      <div class="ro-field"><div class="ro-label">Dirección</div><div class="ro-val">${escapeHTML(ped.direccion)}</div></div>
    </div>

    <div class="table-wrapper">
      <table class="data-table">
        <thead>
          <tr>
            <th>Cantidad</th>
            <th>Producto</th>
            <th>Valor Unitario (CLP)</th>
            <th>Valor Venta (CLP)</th>
          </tr>
        </thead>
        <tbody>${filasItems}</tbody>
      </table>
    </div>

    <div class="total-bar">
      <label>Total Pedido (CLP):</label>
      <input type="text" class="mono" value="${formatCLP(ped.total)}" disabled />
    </div>
  `;

  const vbSelect = document.getElementById("proc-vb");
  const envSelect = document.getElementById("proc-enviar");
  vbSelect.value = ped.vb !== "Pendiente" ? ped.vb : "";
  envSelect.value = ped.destino || "";
  envSelect.disabled = !vbSelect.value;
  validarPaso2Aceptar();

  document.getElementById("proc-paso-1").classList.add("hidden");
  document.getElementById("proc-paso-2").classList.remove("hidden");
}

function onCambioVB() {
  const vbVal = document.getElementById("proc-vb").value;
  const envSelect = document.getElementById("proc-enviar");
  // RIU 7: El selector Enviar permanece deshabilitado hasta elegir opción en V.B.
  if (!vbVal) {
    envSelect.value = "";
    envSelect.disabled = true;
  } else {
    envSelect.disabled = false;
  }
  validarPaso2Aceptar();
}

function validarPaso2Aceptar() {
  const vbVal = document.getElementById("proc-vb").value;
  const envVal = document.getElementById("proc-enviar").value;
  // RIU 7: Botón Aceptar restringido hasta completar ambos selectores
  document.getElementById("btn-proc-aceptar").disabled = !(vbVal && envVal);
}

function volverPaso1Procesamiento() {
  document.getElementById("proc-paso-2").classList.add("hidden");
  document.getElementById("proc-paso-1").classList.remove("hidden");
}

function aceptarProcesamiento() {
  const idx = pedidosDB.findIndex((p) => p.id === pedidoEnProcesoId);
  if (idx !== -1) {
    pedidosDB[idx].vb = document.getElementById("proc-vb").value;
    pedidosDB[idx].destino = document.getElementById("proc-enviar").value;
  }
  volverPaso1Procesamiento();
  renderizarProcesamiento();
  showModal("Procesamiento Registrado (RIU 7)", `El pedido ${pedidoEnProcesoId} fue procesado correctamente.`);
}

// =========================================================================
// INICIALIZACIÓN
// =========================================================================
actualizarInterfazPorPerfil();
