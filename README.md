# InventaPyme — Prototipo del sistema de gestión de inventarios

Prototipo web del Capítulo V del proyecto final ITLA: *Gestión de inventarios en pequeñas empresas
de Santo Domingo Este, República Dominicana, período académico 3-2026*.

> **Es un prototipo.** No usa SQL Server todavía: los datos se guardan en el navegador
> (`localStorage`) con la misma estructura de las seis tablas propuestas (Usuarios, Categorias,
> Proveedores, Productos, Movimientos, Detalle_Movimiento). Todos los datos iniciales son de
> demostración y no pertenecen a ninguna empresa real.

**Demo pública:** https://luisjorg.github.io/inventapyme-prototipo/ ·
**Bocetos de interfaz:** https://luisjorg.github.io/inventapyme-prototipo/diseno/bocetos.html

## Cómo iniciarlo

Opción 1: abrir `index.html` con doble clic (Chrome, Edge, Safari o Firefox).

Opción 2: servidor local:

```bash
cd ~/Documents/InventarioITLA && python3 -m http.server 8080
```

y abrir http://localhost:8080

## Credenciales de prueba

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | admin@inventapyme.do | Admin123 |
| Empleado | empleado@inventapyme.do | Empleado123 |

Restaurar los datos iniciales: en la consola del navegador ejecutar `restaurarDemo()`.

## Archivos

- `index.html`: estructura (inicio de sesión y contenedor de la aplicación).
- `styles.css`: diseño visual adaptable (escritorio, tableta y móvil).
- `app.js`: lógica, datos de demostración, permisos por rol y transacciones.

## Publicar gratis

Es un sitio estático, sin compilación:

- **Netlify Drop**: entrar en https://app.netlify.com/drop y arrastrar la carpeta `InventarioITLA`.
- **GitHub Pages**: subir la carpeta a un repositorio y activar *Settings → Pages* (rama `main`, carpeta raíz).
- **Vercel**: `npx vercel` dentro de la carpeta.

Cada visitante tiene sus propios datos (se guardan en su navegador).
