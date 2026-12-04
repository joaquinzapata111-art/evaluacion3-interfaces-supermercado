# Sistema de Gestión de Pedidos - Cadena de Supermercados
**Evaluación 3 - Interfaces de Usuario (2026)**  
**Universidad de Talca - Escuela de Ingeniería Informática Empresarial**  
**Académico:** M. Sc. Sergio Antonio Baltierra Valenzuela  

## Integrantes del Equipo
* **Víctor Araneda** *(Jefe de Grupo)*
* **Benjamín Meléndez**
* **Joaquín Zapata**

## Enlace al Repositorio Público
* https://github.com/joaquinzapata111-art/evaluacion3-interfaces-supermercado

## Descripción del Proyecto
Aplicación web frontend desarrollada en **HTML5, CSS3 y JavaScript** modular que implementa las interfaces gráficas de usuario y reglas de negocio definidas en los Requerimientos de Interfaz de Usuario (`RIU 1` al `RIU 10`, incluyendo `RIU 6.1` a `RIU 6.3`).

## Estructura del Proyecto
```text
├── index.html          # Estructura semántica (HEAD, BODY, FOOT) y vistas del sistema
├── css/
│   └── styles.css      # Estilos responsivos, variables de diseño y componentes modales
├── js/
│   └── app.js          # Lógica de negocio, validaciones, control de perfiles y estado
└── README.md           # Documentación de ejecución y credenciales de prueba
```

## Instrucciones de Ejecución
1. Clonar o descargar el repositorio.
2. Abrir el archivo `index.html` en cualquier navegador web moderno (Chrome, Edge, Firefox, Opera).
3. No requiere instalación de dependencias externas ni servidores backend.

## Credenciales de Prueba (RIU 2 y RIU 3)
| Perfil | Usuario | Contraseña | Vistas Habilitadas |
| :--- | :--- | :--- | :--- |
| **Administrador** | `admin` | `admin123` | Home, Productos, Procesamiento de Pedido |
| **Usuario Estándar** | `user` | `user123` | Home, Pedidos, Pedidos Ingresados |

*(Nota: Al fallar 3 veces consecutivas el inicio de sesión, la cuenta se bloquea mediante alerta modal según el RIU 2).*
