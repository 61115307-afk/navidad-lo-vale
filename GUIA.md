# Navidad lo Vale — guía

Estado: **modo prueba**. Los pedidos solo se ven en el mismo navegador donde se hicieron.
Para recibir pedidos de clientes en tu celular, completa estos pasos.

## 1. Firebase (plan Spark, gratis)
1. console.firebase.google.com → Crear proyecto.
2. Agrega una app **Web** y copia sus datos en `config.js`.
3. Firestore Database → Crear base de datos (modo producción).
4. Authentication → activa **Correo/contraseña** → agrega tu usuario y copia su **UID**.
5. En `firestore.rules` cambia `TU_UID` por tu UID y publica esas reglas en Firestore → Reglas.
6. Entra a `panel.html` con tu usuario → Productos → "Cargar productos de ejemplo".

## 2. Publicar
Con Node.js instalado: `npm i -g firebase-tools`, `firebase login`, `firebase use --add`, `firebase deploy`.

## 3. Instalar en Android
Chrome → abre `tu-direccion/panel.html` → menú ⋮ → **Instalar app**.

## 4. Avisos con la app cerrada
1. Firebase → Configuración → Cloud Messaging → genera el **certificado web push** y pégalo en `VAPID_KEY`.
2. Configuración → Cuentas de servicio → Generar clave privada. **No la subas a GitHub.**
3. Cloudflare → Workers → crea uno con `worker.js`.
4. En el Worker agrega el secreto `SERVICE_ACCOUNT` (el JSON completo) y la variable `ORIGEN` (tu dirección, sin / final).
5. Pega la dirección del Worker en `WORKER_URL`, vuelve a publicar y toca **Activar avisos** en la app.

## Antes de vender
- Cambia productos y precios ficticios.
- El total lo calcula el celular del cliente: **revisa precios antes de cobrar**.
- El formulario es público; si recibes spam, activa Firebase App Check.
