# Jarusa

Tienda en línea de cosméticos con opciones de accesibilidad para personas con daltonismo, baja visión, ceguera o discapacidad auditiva. Proyecto final del curso Interacción Hombre-Máquina.

## Qué incluye

**Tienda:** catálogo con buscador y categorías, carrito, pago simulado (tarjeta, Yape, Plin o contra entrega) y página de novedades.

**Accesibilidad** (icono de la persona, arriba a la derecha):
- Temas para protanopía, deuteranopía y tritanopía
- Tema claro, oscuro y de alto contraste
- Texto más grande y temperatura de color
- Modo lector de pantalla
- Avisos visuales, con sonido o vibración opcionales
- Compra fácil: todo el proceso de compra en una sola página, pensado para lector de pantalla. Se abre con Alt + Mayús + E

**Cuenta de cliente:** pedidos, direcciones, lista de deseos, puntos y notificaciones.

**Administración:** productos, pedidos, clientes, reportes, anuncios y mensajes.

## Tecnologías

- React, React Router, Vite y Tailwind CSS
- Node.js con Express
- SQLite (better-sqlite3)

## Cómo ejecutarlo

Se necesita Node.js 24.

```bash
npm install
npm run dev
```

Abrir http://localhost:5173. La base de datos se crea sola la primera vez.

Para usar la versión compilada:

```bash
npm start
```

Abrir http://localhost:3001.

## Despliegue en Vercel

Vercel publica la web compilada y ejecuta la API como función (`api/index.js`). La configuración está en `vercel.json`, así que solo hay que importar el repositorio.

En Vercel la base SQLite es temporal: los anuncios, mensajes y listas de deseos pueden volver a los datos iniciales cuando la función se reinicia.

## Cuentas de prueba

| Rol | Correo | Contraseña |
|---|---|---|
| Cliente | user@hola.com | user12345 |
| Administrador | admin@hola.com | admin12345 |

Para probar el pago con tarjeta sirve 4242 4242 4242 4242 con cualquier fecha futura. Una tarjeta terminada en 0000 simula un pago rechazado.

## Otros comandos

| Comando | Qué hace |
|---|---|
| `npm test` | Ejecuta las pruebas |
| `npm run build` | Compila la web en `dist/` |
| `npm run db:reset` | Borra la base de datos y la crea de nuevo (con el servidor apagado) |

## Carpetas

```
api/      entrada de la API en Vercel
public/   imágenes
server/   API y base de datos
src/      interfaz (admin, auth, components, user)
tests/    pruebas
```

## Limitaciones

- El inicio de sesión es solo de demostración y no es seguro para datos reales.
- Los pagos son simulados.
- Las cuentas, los pedidos, el carrito y el stock se guardan en el navegador. Los precios, anuncios, listas de deseos, notificaciones y mensajes se guardan en SQLite.
- El código para recuperar la contraseña se muestra en pantalla porque no hay servicio de correo.
