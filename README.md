# Sistema de Gestión de Pedidos — Cadena de Supermercados
**Evaluación 3 — Interfaces de Usuario (2026)**  
**Universidad de Talca — Facultad de Economía y Negocios — Ingeniería Informática Empresarial**  
**Académico:** M. Sc. Sergio Antonio Baltierra Valenzuela  

## Integrantes del Equipo
- **Víctor Araneda** *(Jefe de Grupo)*
- **Benjamín Meléndez**
- **Joaquín Zapata**

## Enlace al Repositorio Público
- https://github.com/joaquinzapata111-art/evaluacion3-interfaces-supermercado

## Ejecución del Proyecto
El proyecto está desarrollado en **HTML5, CSS3 y JavaScript puro (`vanilla JS`)** sin dependencias externas ni servidor requerido:
1. Descargar o clonar el repositorio.
2. Abrir `index.html` directamente en cualquier navegador moderno (Chrome, Edge, Firefox) o levantar un servidor estático local (`npx serve .` / Live Server).

## Credenciales de Prueba (`RIU 2`, `RIU 3`, `RIU 8`, `RIU 9`, `RIU 10`)
| Perfil | Usuario | Contraseña | Vistas Habilitadas |
| :--- | :--- | :--- | :--- |
| **Administrador (`admin`)** | `admin` | `admin123` | `Home`, `Productos`, `Procesamiento de Pedido` |
| **Usuario (`user`)** | `user` | `user123` | `Home`, `Pedidos`, `Pedido Ingresado` |

## Matriz de Cumplimiento de Requerimientos (`RIU 1` – `RIU 10`)
- **`RIU 1` (Estructura Base):** `HEAD` con logotipo superior izquierdo, botón `Logout` superior derecho y menú de navegación sincronizado con los hipervínculos del `FOOT`, copyright y redes sociales en todas las vistas.
- **`RIU 2` (Control de Acceso y Dashboard):** Login con validación de existencia en base de datos, bloqueo por ventana modal tras 3 intentos fallidos consecutivos, saludo `Bienvenido USUARIO (...)`, indicadores operativos y cierre de sesión que retorna al formulario inicial.
- **`RIU 3`, `RIU 8`, `RIU 9`, `RIU 10` (Seguridad por Perfiles):** Separación estricta de menús y bloqueo de navegación cruzada incluso manipulando el hash/URL (`#productos`, `#procesamiento`, `#pedidos`, `#pedidos-ingresados`).
- **`RIU 4` (Vista Pedidos):** Panel informativo de productos habilitados con stock disponible para solicitar; formulario obligatorio con formateo y validación de nombre completo (solo texto, máx. 255), RUN chileno con módulo 11 (`12.345.678-K`), teléfono (`+56987654321`, máx. 12 dígitos), correo y dirección. Tabla detalle de 5 filas iniciales, scroll vertical sobre 10 filas, buscador predictivo desde 3 letras consecutivas excluyendo productos sin stock o deshabilitados, cálculo automático en **CLP**, botón `Borrar` con modal y botón `Enviar` con modal de error y resaltado de campos.
- **`RIU 5` (Vista Pedidos Ingresados):** Visualización exclusiva de los pedidos ingresados por el usuario activo con columnas exactas (`NUMERO PEDIDO`, `NOMBRE COMPLETO`, `CORREO`, `TELEFONO`, `TOTAL`), selección única por checkbox y botones `Editar` y `Eliminar` (con modal de confirmación).
- **`RIU 6`, `6.1`, `6.2`, `6.3` (Vista Productos):** Tabla con `PRODUCTO_NUMERO`, `NOMBRE`, `CANTIDAD`, `VALOR`, `ESTADO`, botones `Ingresar`, `Editar` y `Eliminar`, subformulario con `Borrar` (modal), `Guardar` y `Volver` (modal), deshabilitación automática al llegar a cantidad `0` y bloqueo de deshabilitación o cambio de precio cuando el producto está asociado a pedidos.
- **`RIU 7` (Procesamiento de Pedido en 2 Pasos):** Paso 1 con listado global y checkbox único + botón `Procesar`; Paso 2 con ficha completa en modo solo lectura, selectores `V.B.` (`Si` / `No` / `Pendiente`) y `Enviar` (`Producción` / `Bodega`, deshabilitado hasta elegir `V.B.`), y botones `Volver` y `Aceptar`.
