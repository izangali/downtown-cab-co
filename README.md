# Down Town Cab Co.

Web oficial y portal interno de **Down Town Cab Co.**

## Contenido

- **Web pública** (`index.html`): inicio, sobre nosotros, contacto y acceso al portal.
- **Portal interno** (`portal.html`): acceso por empleado con paneles por rol.
- **Estilos** (`styles.css`) y lógica del portal (`app.js`).
- **Logo** en `assets/logo.png`.

## Roles del portal

- **Empleado**: dashboard, perfil, actividades, historial, ausencias, rango, infracciones, bonificaciones, comunicados y notificaciones.
- **RRHH**: gestión de empleados, contrataciones, rangos, infracciones, observaciones, ausencias, bonificaciones, actividad de plantilla y comunicados.
- **Admin**: resumen general, gestión de empleados, rangos y permisos, RRHH, contabilidad, analíticas web, flota, comunicados, auditoría y configuración.

## Cuentas demo

- Admin: `admin` / `admin123`
- RRHH: `rrhh` / `rrhh123`
- Empleado: `empleado` / `empleado123`

## Despliegue en Vercel

Proyecto estático (sin build). Importa el repositorio en Vercel y despliégalo tal cual (framework: *Other*, sin comando de build).

## Nota

Los datos del portal se guardan en `localStorage` del navegador (demo local). Para producción real se recomienda conectar backend/base de datos y autenticación segura.
