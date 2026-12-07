# Sistema de Gestión de Pedidos - Cadena de Supermercados
**Evaluación 3 - Interfaces de Usuario (2026)**  
**Universidad de Talca - Escuela de Ingeniería Informática Empresarial**  
**Académico:** M. Sc. Sergio Antonio Baltierra Valenzuela  

## Integrantes del Equipo
- **Víctor Araneda** *(Jefe de Grupo)*
- **Benjamín Meléndez**
- **Joaquín Zapata**

## Enlace al Repositorio Público
- https://github.com/joaquinzapata111-art/evaluacion3-interfaces-supermercado

## Descripción del Proyecto
Aplicación web frontend desarrollada en **HTML5, CSS3 y JavaScript** puro (`vanilla JS`), concebida para ejecutarse 100% en local en el navegador sin servidor backend, base de datos ni persistencia entre recargas. Implementa las interfaces gráficas de usuario y reglas de negocio definidas en los Requerimientos de Interfaz de Usuario (`RIU 1` al `RIU 10`, incluyendo `RIU 6.1` a `RIU 6.3`), con una interfaz oscura de bajo deslumbramiento (recuadros azul grisáceos opacos y acentos verdes suaves).

## Funcionalidades y Reglas Implementadas
- **Estructura Base (`RIU 1`):** Cabecera (`HEAD`) con logo a la izquierda, botón de cerrar sesión (`Logout`) siempre visible al iniciar sesión y barra de navegación sincronizada con el pie de página (`FOOT`), incluyendo enlaces de interés (Portal Corporativo, Repositorio GitHub, Instagram y LinkedIn).
- **Control de Acceso y Perfiles (`RIU 2`, `RIU 3`, `RIU 8`, `RIU 9`, `RIU 10`):** Inicio de sesión con bloqueo por modal tras 3 intentos fallidos consecutivos, mensaje de bienvenida tras autenticar, separación estricta de menús/vistas entre `admin` y `user` y bloqueo de acceso cruzado mediante hash/URL.
- **Gestión de Pedidos (`RIU 4` y `RIU 5`):** Formulario con validación y formateo asistido para nombre completo (nombre y apellido, solo texto), RUN/RUT chileno predictivo (7 u 8 dígitos y conversión automática de `k` a `K`), teléfono con prefijo editable `+56 9` y separación automática, correo electrónico y dirección; buscador de productos por palabra consecutiva desde 3 letras excluyendo stock `0` o deshabilitados; cálculo automático en CLP (`Cantidad × Valor Unitario` y total); tabla de mínimo 5 filas con scroll sobre 10 filas, control de eliminación de filas y vista de pedidos ingresados con selección única para editar o eliminar.
- **Administración de Productos y Procesamiento (`RIU 6` y `RIU 7`):** Listado y formulario de ingreso/edición/eliminación de productos con deshabilitación automática al llegar a stock `0` y bloqueo de cambio de valor o deshabilitación cuando un producto está asociado a pedidos; procesamiento de pedidos en dos pasos (selección con checkbox único y vista de solo lectura con `V.B.` y destino `Producción` / `Bodega`).

## Estructura del Proyecto
```text
├── index.html          # Estructura semántica (HEAD, BODY, FOOT) y vistas del sistema
├── css/
│   └── styles.css      # Paleta oscura, diseño responsivo, tablas y componentes modales
├── js/
│   └── app.js          # Lógica de negocio frontend, formateadores, validaciones y control de perfiles
└── README.md           # Documentación de ejecución, alcance y credenciales de prueba
