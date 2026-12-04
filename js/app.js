// Estado Global de la Aplicación
const USERS_DB = {
  admin: { password: "admin123", role: "admin", nombre: "Administrador General" },
  user: { password: "user123", role: "user", nombre: "Operador de Pedidos" }
};

let currentUser = null;
let failedAttempts = {};
let lockedUsers = {};

// Catálogo inicial de productos (RIU 6)
let productosDB = [
  { numero: "PRD-001", nombre: "Tallarines N°5 Carozzi 400g", cantidad: 50, valor: 1190, estado: "Habilitado" },
  { numero: "PRD-002", nombre: "Tallo de apio fresco unidad", cantidad: 25, valor: 990, estado: "Habilitado" },
  { numero: "PRD-003", nombre: "Tallo de brócoli orgánico", cantidad: 30, valor: 1490, estado: "Habilitado" },
  { numero: "PRD-004", nombre: "Arroz Grado 1 Miraflores 1kg", cantidad: 80, valor: 1590, estado: "Habilitado" },
  { numero: "PRD-005", nombre: "Aceite Vegetal Chef 1L", cantidad: 0, valor: 2390, estado: "Deshabilitado" }
];

// Pedidos ingresados de ejemplo (RIU 5 y RIU 7)
let pedidosDB = [
  {
    id: "PED-1001",
    nombre: "Camila Andrea Soto",
    run: "18.456.789-K",
    telefono: "+56987654321",
    correo: "camila@soto.cl",
    direccion: "Av. San Miguel 1420, Talca",
    items: [
      { productoNumero: "PRD-001", nombre: "Tallarines N°5 Carozzi 400g", cantidad: 2, valorUnitario: 1190, valorVenta: 2380 }
    ],
    total: 2380,
    vb: "Pendiente",
    destino: ""
  }
];

let pedidoEnProcesoId = null;

// Formateador CLP
function formatCLP(monto) {
  return "$" + Number(monto || 0).toLocaleString("es-CL");
}

// Sistema de Modales
function showModal(title, message, buttons = [{ text: "Aceptar", className: "btn-primary", onClick: closeModal }]) {
  document.getElementById("modal-title").textContent = title;
  document.getElementById("modal-message").textContent = message;
  const actionsEl = document.getElementById("modal-actions");
  actionsEl.innerHTML = "";
  buttons.forEach(btn => {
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

// RIU 2: Control de Acceso (Login)
document.getElementById("login-form").addEventListener("submit", function (e) {
  e.preventDefault();
  const userInput = document.getElementById("login-user").value.trim();
  const passInput = document.getElementById("login-pass").value;

  if (!userInput || !passInput) {
    showModal("Campos incompletos", "Debe ingresar usuario y contraseña.");
    return;
  }

  if (lockedUsers[userInput]) {
    showModal("Cuenta Bloqueada", "Su cuenta de usuario ha sido bloqueada tras 3 intentos fallidos.");
    return;
  }

  const foundUser = USERS_DB[userInput];
  if (!foundUser) {
    showModal("Usuario no encontrado", "El usuario ingresado no existe en la base de datos del sistema.");
    return;
  }

  if (foundUser.password !== passInput) {
    failedAttempts[userInput] = (failedAttempts[userInput] || 0) + 1;
    if (failedAttempts[userInput] >= 3) {
      lockedUsers[userInput] = true;
      showModal("Cuenta Bloqueada (RIU 2)", "Ha fallado 3 veces consecutivas. Su cuenta de usuario se encuentra bloqueada.");
    } else {
      showModal("Credenciales incorrectas", `Contraseña incorrecta. Intento ${failedAttempts[userInput]} de 3.`);
    }
    return;
  }

  // Login exitoso
  failedAttempts[userInput] = 0;
  currentUser = { username: userInput, ...foundUser };
  actualizarInterfazPorPerfil();
  navigateTo("home");
});

// Logout (RIU 2)
function logout() {
  currentUser = null;
  document.getElementById("login-user").value = "";
  document.getElementById("login-pass").value = "";
  actualizarInterfazPorPerfil();
  navigateTo("home");
}

// RIU 1, 8, 9 y 10: Renderizado estricto de menú y control de rutas
function actualizarInterfazPorPerfil() {
  const navList = document.getElementById("nav-list");
  const footerNav = document.getElementById("footer-nav-list");
  const sessionBar = document.getElementById("user-session-bar");
  const loginContainer = document.getElementById("login-container");
  const dashboardContainer = document.getElementById("dashboard-container");

  let menuItems = [{ id: "home", label: "Home" }];

  if (currentUser) {
    sessionBar.classList.remove("hidden");
    document.getElementById("header-role-badge").textContent = `Perfil: ${currentUser.role}`;
    loginContainer.classList.add("hidden");
    dashboardContainer.classList.remove("hidden");
    document.getElementById("welcome-message").textContent = `Bienvenido USUARIO (${currentUser.nombre})`;

    if (currentUser.role === "admin") {
      // RIU 8: Solo Home, Productos y Procesamiento de Pedido
      menuItems.push(
        { id: "productos", label: "Productos" },
        { id: "procesamiento", label: "Procesamiento de Pedido" }
      );
    } else if (currentUser.role === "user") {
      // RIU 9: Solo Home, Pedidos y Pedido Ingresado
      menuItems.push(
        { id: "pedidos", label: "Pedidos" },
        { id: "pedidos-ingresados", label: "Pedido Ingresado" }
      );
    }

    // Accesos rápidos en Dashboard
    const quickLinks = document.getElementById("dashboard-cards");
    quickLinks.innerHTML = "";
    menuItems.filter(m => m.id !== "home").forEach(m => {
      const btn = document.createElement("button");
      btn.className = "btn btn-primary";
      btn.textContent = `Ir a ${m.label}`;
      btn.onclick = () => navigateTo(m.id);
      quickLinks.appendChild(btn);
    });
  } else {
    sessionBar.classList.add("hidden");
    loginContainer.classList.remove("hidden");
    dashboardContainer.classList.add("hidden");
  }

  // Sincronizar menú HEAD y FOOT (RIU 1)
  navList.innerHTML = "";
  footerNav.innerHTML = "";
  menuItems.forEach(item => {
    const liHead = document.createElement("li");
    liHead.innerHTML = `<a href="#${item.id}" data-view="${item.id}" onclick="navigateTo('${item.id}'); return false;">${item.label}</a>`;
    navList.appendChild(liHead);

    const liFoot = document.createElement("li");
    liFoot.innerHTML = `<a href="#${item.id}" onclick="navigateTo('${item.id}'); return false;">${item.label}</a>`;
    footerNav.appendChild(liFoot);
  });
}

// RIU 10: Bloqueo estricto de acceso cruzado entre perfiles (incluso manipulando hash/URL)
function navigateTo(viewId) {
  const allowedByRole = {
    guest: ["home"],
    admin: ["home", "productos", "procesamiento"],
    user: ["home", "pedidos", "pedidos-ingresados"]
  };

  const roleKey = currentUser ? currentUser.role : "guest";
  if (!allowedByRole[roleKey].includes(viewId)) {
    showModal("Acceso Denegado (RIU 10)", "No tiene permisos para acceder a esta vista con su perfil actual.");
    window.location.hash = "#home";
    viewId = "home";
  } else {
    window.location.hash = `#${viewId}`;
  }

  document.querySelectorAll(".view-section").forEach(sec => sec.classList.add("hidden"));
  const target = document.getElementById(`view-${viewId}`);
  if (target) target.classList.remove("hidden");

  document.querySelectorAll("#nav-list a").forEach(a => {
    a.classList.toggle("active", a.dataset.view === viewId);
  });

  if (viewId === "pedidos") inicializarTablaDetallePedido();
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

// ==========================================
// RIU 4: VISTA PEDIDOS (PERFIL USER)
// ==========================================
function inicializarTablaDetallePedido(itemsExistentes = null) {
  const tbody = document.getElementById("detalle-tbody");
  tbody.innerHTML = "";
  const filasIniciales = itemsExistentes && itemsExistentes.length > 0 ? itemsExistentes : Array(5).fill(null);
  filasIniciales.forEach(item => crearFilaDetalleDOM(item));
  if (filasIniciales.length < 5) {
    for (let i = filasIniciales.length; i < 5; i++) crearFilaDetalleDOM(null);
  }
  recalcularTotalPedido();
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
    <td><input type="number" class="det-cantidad" min="1" max="100" value="${cantVal}" placeholder="1-100" /></td>
    <td class="product-search-cell">
      <input type="text" class="det-producto" data-prod-num="${prodNum}" data-unit-price="${unitVal}" value="${prodVal}" placeholder="Escriba mín. 3 letras..." autocomplete="off" />
      <div class="search-dropdown hidden"></div>
    </td>
    <td><input type="text" class="det-unitario" value="${unitVal ? formatCLP(unitVal) : ""}" disabled /></td>
    <td><input type="text" class="det-venta" data-raw-venta="${ventaVal}" value="${ventaVal ? formatCLP(ventaVal) : ""}" disabled /></td>
  `;

  const inputCant = tr.querySelector(".det-cantidad");
  const inputProd = tr.querySelector(".det-producto");
  const dropdown = tr.querySelector(".search-dropdown");

  inputCant.addEventListener("input", () => {
    if (Number(inputCant.value) > 100) inputCant.value = 100;
    actualizarFilaVenta(tr);
  });

  inputProd.addEventListener("input", () => {
    const query = inputProd.value.trim().toLowerCase();
    inputProd.dataset.prodNum = "";
    inputProd.dataset.unitPrice = "0";
    actualizarFilaVenta(tr);

    if (query.length < 3) {
      dropdown.classList.add("hidden");
      return;
    }

    // RIU 4 y RIU 6: Coincidencia de 3 letras consecutivas y excluir cantidad === 0 o Deshabilitado
    const matches = productosDB.filter(p =>
      p.cantidad > 0 &&
      p.estado === "Habilitado" &&
      p.nombre.toLowerCase().includes(query)
    );

    dropdown.innerHTML = "";
    if (matches.length === 0) {
      dropdown.innerHTML = `<div>Sin coincidencias disponibles</div>`;
    } else {
      matches.forEach(m => {
        const opt = document.createElement("div");
        opt.textContent = `${m.nombre} (${formatCLP(m.valor)}) - Stock: ${m.cantidad}`;
        opt.onclick = () => {
          inputProd.value = m.nombre;
          inputProd.dataset.prodNum = m.numero;
          inputProd.dataset.unitPrice = m.valor;
          if (!inputCant.value) inputCant.value = 1;
          dropdown.classList.add("hidden");
          actualizarFilaVenta(tr);
        };
        dropdown.appendChild(opt);
      });
    }
    dropdown.classList.remove("hidden");
  });

  document.addEventListener("click", (ev) => {
    if (!tr.contains(ev.target)) dropdown.classList.add("hidden");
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
  document.querySelectorAll(".det-venta").forEach(inp => {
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
  // Regla RIU 4: No eliminar filas con productos ingresados, mantener mínimo 1 fila en blanco
  const emptyRows = rows.filter(r => !r.querySelector(".det-producto").dataset.prodNum && !r.querySelector(".det-producto").value.trim());
  if (emptyRows.length <= 1) {
    showModal("Acción Restringida (RIU 4)", "Debe mantener al menos una fila en blanco y no se pueden eliminar filas con productos ingresados.");
    return;
  }
  emptyRows[emptyRows.length - 1].remove();
  actualizarScrollDetalle();
}

function actualizarScrollDetalle() {
  const wrapper = document.getElementById("detalle-table-wrapper");
  const count = document.querySelectorAll("#detalle-tbody tr").length;
  wrapper.classList.toggle("scrollable-10", count > 10);
}

function confirmarBorrarPedido() {
  showModal("Confirmar Limpieza", "¿Está seguro de borrar todos los datos ingresados en el formulario de pedido?", [
    { text: "Cancelar", className: "btn-outline" },
    {
      text: "Sí, borrar",
      className: "btn-danger",
      onClick: () => {
        document.getElementById("pedido-form").reset();
        document.getElementById("edit-pedido-id").value = "";
        document.getElementById("pedidos-form-title").textContent = "Ingreso de Pedidos";
        limpiarErroresFormulario("pedido-form");
        inicializarTablaDetallePedido();
      }
    }
  ]);
}

function limpiarErroresFormulario(formId) {
  document.querySelectorAll(`#${formId} .input-error`).forEach(el => el.classList.remove("input-error"));
}

// Validación y Envío de Pedido (RIU 4)
document.getElementById("pedido-form").addEventListener("submit", function (e) {
  e.preventDefault();
  limpiarErroresFormulario("pedido-form");

  const nombreEl = document.getElementById("ped-nombre");
  const runEl = document.getElementById("ped-run");
  const telEl = document.getElementById("ped-telefono");
  const correoEl = document.getElementById("ped-correo");
  const dirEl = document.getElementById("ped-direccion");

  const errores = [];
  const regexSoloTexto = /^[a-zA-ZÁÉÍÓÚáéíóúÑñ\s]+$/;
  const regexRUN = /^\d{1,2}\.\d{3}\.\d{3}-[\dK]$/;
  const regexTel = /^\+\d{8,11}$/;
  const regexCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!nombreEl.value.trim() || !regexSoloTexto.test(nombreEl.value.trim())) {
    nombreEl.classList.add("input-error");
    errores.push("Nombre completo (solo texto)");
  }
  if (!regexRUN.test(runEl.value.trim())) {
    runEl.classList.add("input-error");
    errores.push("RUN (ej: 12.345.678-K con K mayúscula)");
  }
  if (!regexTel.test(telEl.value.trim())) {
    telEl.classList.add("input-error");
    errores.push("Teléfono (ej: +56987654321)");
  }
  if (!regexCorreo.test(correoEl.value.trim())) {
    correoEl.classList.add("input-error");
    errores.push("Correo electrónico válido");
  }
  if (!dirEl.value.trim()) {
    dirEl.classList.add("input-error");
    errores.push("Dirección");
  }

  const items = [];
  document.querySelectorAll("#detalle-tbody tr").forEach(tr => {
    const prodInp = tr.querySelector(".det-producto");
    const cantInp = tr.querySelector(".det-cantidad");
    const pNum = prodInp.dataset.prodNum;
    const cant = Number(cantInp.value);
    const unit = Number(prodInp.dataset.unitPrice);
    if (pNum && cant > 0 && cant <= 100) {
      items.push({
        productoNumero: pNum,
        nombre: prodInp.value,
        cantidad: cant,
        valorUnitario: unit,
        valorVenta: cant * unit
      });
    }
  });

  if (items.length === 0) {
    errores.push("Al menos un producto válido en el detalle del pedido");
  }

  if (errores.length > 0) {
    showModal("Error de Validación (RIU 4)", `Por favor complete o corrija los siguientes campos obligatorios: ${errores.join(", ")}.`);
    return;
  }

  const total = items.reduce((acc, it) => acc + it.valorVenta, 0);
  const editId = document.getElementById("edit-pedido-id").value;

  if (editId) {
    const idx = pedidosDB.findIndex(p => p.id === editId);
    if (idx !== -1) {
      pedidosDB[idx] = {
        ...pedidosDB[idx],
        nombre: nombreEl.value.trim(),
        run: runEl.value.trim(),
        telefono: telEl.value.trim(),
        correo: correoEl.value.trim(),
        direccion: dirEl.value.trim(),
        items,
        total
      };
    }
  } else {
    const nuevoId = "PED-" + (1001 + pedidosDB.length);
    pedidosDB.push({
      id: nuevoId,
      nombre: nombreEl.value.trim(),
      run: runEl.value.trim(),
      telefono: telEl.value.trim(),
      correo: correoEl.value.trim(),
      direccion: dirEl.value.trim(),
      items,
      total,
      vb: "Pendiente",
      destino: ""
    });
  }

  document.getElementById("pedido-form").reset();
  document.getElementById("edit-pedido-id").value = "";
  document.getElementById("pedidos-form-title").textContent = "Ingreso de Pedidos";
  inicializarTablaDetallePedido();
  showModal("Pedido Guardado", "El pedido ha sido registrado exitosamente.", [
    { text: "Ver Pedidos Ingresados", className: "btn-primary", onClick: () => navigateTo("pedidos-ingresados") }
  ]);
});

// ==========================================
// RIU 5: VISTA PEDIDOS INGRESADOS (USER)
// ==========================================
function renderizarPedidosIngresados() {
  const tbody = document.getElementById("tbody-pedidos-ingresados");
  tbody.innerHTML = "";
  pedidosDB.forEach(ped => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><input type="checkbox" class="chk-pedido" value="${ped.id}" onchange="seleccionUnicaCheckbox(this, '.chk-pedido')" /></td>
      <td>${ped.id}</td>
      <td>${ped.nombre}</td>
      <td>${ped.correo}</td>
      <td>${ped.telefono}</td>
      <td>${formatCLP(ped.total)}</td>
    `;
    tbody.appendChild(tr);
  });
}

function seleccionUnicaCheckbox(current, selector) {
  if (current.checked) {
    document.querySelectorAll(selector).forEach(cb => {
      if (cb !== current) cb.checked = false;
    });
  }
}

function obtenerSeleccionado(selector) {
  const checked = Array.from(document.querySelectorAll(selector)).filter(cb => cb.checked);
  if (checked.length !== 1) return null;
  return checked[0].value;
}

function editarPedidoSeleccionado() {
  const id = obtenerSeleccionado(".chk-pedido");
  if (!id) {
    showModal("Selección Requerida (RIU 5)", "Debe seleccionar exactamente una fila de la tabla antes de editar.");
    return;
  }
  const ped = pedidosDB.find(p => p.id === id);
  navigateTo("pedidos");
  document.getElementById("pedidos-form-title").textContent = `Editando Pedido ${ped.id}`;
  document.getElementById("edit-pedido-id").value = ped.id;
  document.getElementById("ped-nombre").value = ped.nombre;
  document.getElementById("ped-run").value = ped.run;
  document.getElementById("ped-telefono").value = ped.telefono;
  document.getElementById("ped-correo").value = ped.correo;
  document.getElementById("ped-direccion").value = ped.direccion;
  inicializarTablaDetallePedido(ped.items);
}

function eliminarPedidoSeleccionado() {
  const id = obtenerSeleccionado(".chk-pedido");
  if (!id) {
    showModal("Selección Requerida (RIU 5)", "Debe seleccionar exactamente una fila de la tabla antes de eliminar.");
    return;
  }
  showModal("Confirmar Eliminación", `¿Desea eliminar permanentemente el pedido ${id}?`, [
    { text: "Cancelar", className: "btn-outline" },
    {
      text: "Eliminar",
      className: "btn-danger",
      onClick: () => {
        pedidosDB = pedidosDB.filter(p => p.id !== id);
        renderizarPedidosIngresados();
      }
    }
  ]);
}

// ==========================================
// RIU 6: VISTA PRODUCTOS (PERFIL ADMIN)
// ==========================================
function productoEstaEnUso(prodNumero) {
  return pedidosDB.some(ped => ped.items.some(it => it.productoNumero === prodNumero));
}

function renderizarProductos() {
  const tbody = document.getElementById("tbody-productos");
  tbody.innerHTML = "";
  productosDB.forEach(prod => {
    // Regla RIU 6: Si cantidad es 0, queda deshabilitado automáticamente
    if (prod.cantidad === 0) prod.estado = "Deshabilitado";
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><input type="checkbox" class="chk-producto" value="${prod.numero}" onchange="seleccionUnicaCheckbox(this, '.chk-producto')" /></td>
      <td>${prod.numero}</td>
      <td>${prod.nombre}</td>
      <td>${prod.cantidad}</td>
      <td>${formatCLP(prod.valor)}</td>
      <td><strong>${prod.estado}</strong></td>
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
  noteEl.textContent = "";

  if (modo === "editar") {
    const selNum = obtenerSeleccionado(".chk-producto");
    if (!selNum) {
      showModal("Selección Requerida (RIU 6.2)", "Debe seleccionar un producto de la tabla antes de editar.");
      return;
    }
    const prod = productosDB.find(p => p.numero === selNum);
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
      noteEl.textContent = "Regla RIU 6: Este producto está asociado a pedidos activos/históricos; no se puede deshabilitar ni modificar su valor.";
    } else if (prod.estado === "Deshabilitado") {
      valInp.disabled = true;
      noteEl.textContent = "Regla RIU 6: El valor de un producto deshabilitado no puede ser modificado.";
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
  showModal("Confirmar Limpieza (RIU 6.1)", "¿Desea limpiar los campos del formulario de producto?", [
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
  ]);
}

function confirmarVolverProductos() {
  showModal("Volver al Listado (RIU 6.1)", "¿Desea volver al listado sin guardar los cambios pendientes?", [
    { text: "Permanecer", className: "btn-outline" },
    { text: "Volver", className: "btn-primary", onClick: volverListaProductosDirecto }
  ]);
}

document.getElementById("producto-form").addEventListener("submit", function (e) {
  e.preventDefault();
  const modo = document.getElementById("prod-mode").value;
  const numero = document.getElementById("prod-numero").value.trim();
  const nombre = document.getElementById("prod-nombre").value.trim();
  const cantidad = Number(document.getElementById("prod-cantidad").value);
  const valor = Number(document.getElementById("prod-valor").value);
  let estado = document.getElementById("prod-estado").value;

  if (!numero || !nombre || isNaN(cantidad) || cantidad < 0 || isNaN(valor) || valor <= 0) {
    showModal("Datos Inválidos", "Complete todos los campos correctamente (Cantidad >= 0 y Valor > 0).");
    return;
  }

  // Regla RIU 6: Cantidad 0 deshabilita automáticamente
  if (cantidad === 0) estado = "Deshabilitado";

  if (modo === "crear") {
    if (productosDB.some(p => p.numero === numero)) {
      showModal("Código Duplicado", "Ya existe un producto con ese número.");
      return;
    }
    productosDB.push({ numero, nombre, cantidad, valor, estado });
  } else {
    const idx = productosDB.findIndex(p => p.numero === numero);
    if (idx !== -1) {
      productosDB[idx] = { numero, nombre, cantidad, valor, estado };
    }
  }

  volverListaProductosDirecto();
  renderizarProductos();
});

function eliminarProductoSeleccionado() {
  const selNum = obtenerSeleccionado(".chk-producto");
  if (!selNum) {
    showModal("Selección Requerida (RIU 6.3)", "Debe seleccionar un producto de la tabla antes de eliminar.");
    return;
  }
  if (productoEstaEnUso(selNum)) {
    showModal("Operación Bloqueada (RIU 6)", "No se puede eliminar un producto que está siendo utilizado en pedidos.");
    return;
  }
  showModal("Confirmar Eliminación (RIU 6.3)", `¿Está seguro de eliminar el producto ${selNum}?`, [
    { text: "Cancelar", className: "btn-outline" },
    {
      text: "Eliminar",
      className: "btn-danger",
      onClick: () => {
        productosDB = productosDB.filter(p => p.numero !== selNum);
        renderizarProductos();
      }
    }
  ]);
}

// ==========================================
// RIU 7: PROCESAMIENTO DE PEDIDO (ADMIN)
// ==========================================
function renderizarProcesamiento() {
  const tbody = document.getElementById("tbody-procesamiento");
  tbody.innerHTML = "";
  pedidosDB.forEach(ped => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><input type="checkbox" class="chk-proc" value="${ped.id}" onchange="seleccionUnicaCheckbox(this, '.chk-proc')" /></td>
      <td>${ped.id}</td>
      <td>${ped.nombre}</td>
      <td>${ped.correo}</td>
      <td>${ped.telefono}</td>
      <td>${formatCLP(ped.total)}</td>
      <td><strong>${ped.vb}</strong> ${ped.destino ? `(${ped.destino})` : ""}</td>
    `;
    tbody.appendChild(tr);
  });
}

function iniciarPaso2Procesamiento() {
  const id = obtenerSeleccionado(".chk-proc");
  if (!id) {
    showModal("Selección Requerida (RIU 7)", "Debe seleccionar una fila del listado antes de presionar «Procesar».");
    return;
  }
  pedidoEnProcesoId = id;
  const ped = pedidosDB.find(p => p.id === id);

  const itemsHtml = ped.items.map(i => `<li>${i.cantidad}x ${i.nombre} — ${formatCLP(i.valorVenta)}</li>`).join("");
  document.getElementById("proc-readonly-details").innerHTML = `
    <p><strong>Número Pedido:</strong> ${ped.id} | <strong>RUN:</strong> ${ped.run}</p>
    <p><strong>Cliente:</strong> ${ped.nombre} | <strong>Teléfono:</strong> ${ped.telefono} | <strong>Correo:</strong> ${ped.correo}</p>
    <p><strong>Dirección:</strong> ${ped.direccion}</p>
    <p><strong>Detalle de Productos:</strong></p>
    <ul>${itemsHtml}</ul>
    <p style="margin-top:0.5rem;"><strong>Total Pedido:</strong> ${formatCLP(ped.total)}</p>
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
  document.getElementById("btn-proc-aceptar").disabled = !(vbVal && envVal);
}

function volverPaso1Procesamiento() {
  document.getElementById("proc-paso-2").classList.add("hidden");
  document.getElementById("proc-paso-1").classList.remove("hidden");
}

function aceptarProcesamiento() {
  const idx = pedidosDB.findIndex(p => p.id === pedidoEnProcesoId);
  if (idx !== -1) {
    pedidosDB[idx].vb = document.getElementById("proc-vb").value;
    pedidosDB[idx].destino = document.getElementById("proc-enviar").value;
  }
  volverPaso1Procesamiento();
  renderizarProcesamiento();
  showModal("Procesamiento Completado", `El pedido ${pedidoEnProcesoId} fue actualizado correctamente.`);
}

// Inicialización
actualizarInterfazPorPerfil();
