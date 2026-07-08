# La Chingadita 🌶️

Bienvenido al repositorio oficial de **La Chingadita**, una plataforma de e-commerce diseñada para ofrecer la mejor experiencia de compra de productos artesanales, destacando nuestras variedades de chile Habanero y Haraketo.

## 🚀 Características Principales

- **Tienda en Línea Dinámica:** Catálogo de productos optimizado para una fácil diferenciación visual entre variedades (Habanero, Haraketo) y presentaciones (10g, 40g).
- **Sistema de Incentivos Gamificado:** 
  - Validador de descuentos por umbral que soporta surtidos mixtos de productos.
  - Barra de progreso interactiva en el carrito de compras diseñada para motivar a los clientes a alcanzar mayores niveles de descuento.
- **Sección "Proceso Artesanal":** Storytelling visual que destaca el proceso de producción mediante imágenes de alta calidad, incrementando el valor de la marca.
- **Panel de Administración (Dashboard):** Interfaz dedicada (`admin.html`) para la gestión de productos, inventario y visualización de ventas.
- **Análisis de Datos:** Sistema de tracking y analíticas (`analytics.js`) para monitorizar el rendimiento de la tienda.
- **Arquitectura Modular:** Separación clara de responsabilidades con base de datos independiente (`db.js`) y gestión del estado de la tienda (`store.js`).

## 🛠️ Tecnologías Utilizadas

- **Frontend Core:** HTML5, CSS3 y JavaScript (Vanilla).
- **Diseño UI/UX:** Enfoque moderno y premium, utilizando micro-animaciones, gráficos en formato SVG interactivos y un diseño web altamente responsivo.
- **Backend/DB:** Integración asíncrona preparada para conectarse a servicios de base de datos (`db.js`).

## 📂 Estructura del Proyecto

```text
La Chingadita/
├── index.html        # Página principal de la tienda (Storefront)
├── admin.html        # Panel de control y administración
├── styles.css        # Sistema de diseño, tokens y utilidades CSS
├── app.js            # Lógica principal y control de la interfaz
├── store.js          # Motor del carrito de compras y reglas de negocio
├── admin.js          # Control de panel de administrador
├── db.js             # Módulo de integración de base de datos
├── analytics.js      # Métricas y seguimiento de usuarios
└── assets/           # Recursos visuales (imágenes del proceso artesanal, SVGs)
```

## 💻 Instalación y Uso Local

Para ejecutar el proyecto en tu entorno local:

1. Clona este repositorio:
   ```bash
   git clone https://github.com/tu-usuario/la-chingadita.git
   ```
2. Navega al directorio del proyecto:
   ```bash
   cd "La Chingadita"
   ```
3. Ejecuta el proyecto abriendo el archivo `index.html` en tu navegador de preferencia, o utiliza herramientas como **Live Server** (extensión de VS Code) para una mejor experiencia de desarrollo.

---
**La Chingadita** - *Sabor artesanal, experiencia premium.*
