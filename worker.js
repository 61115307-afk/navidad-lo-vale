// Cloudflare Worker: envía el aviso al celular cuando llega un pedido.
// Variable secreta: SERVICE_ACCOUNT (contenido del JSON de la cuenta de servicio). NUNCA lo subas a GitHub.
// Variable: ORIGEN (ej. https://tuproyecto.web.app)
const b64 = x => btoa(String.fromCharCode(...new Uint8Array(x))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const enc = o => b64(new TextEncoder().encode(JSON.stringify(o)));

async function acceso(sa) {
  const t = Math.floor(Date.now()/1000);
  const base = enc({alg:"RS256",typ:"JWT"}) + "." + enc({iss:sa.client_email, aud:"https://oauth2.googleapis.com/token", iat:t, exp:t+3600,
    scope:"https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging"});
  const der = Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----|\s/g,"")), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, {name:"RSASSA-PKCS1-v1_5", hash:"SHA-256"}, false, ["sign"]);
  const firma = b64(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(base)));
  const r = await fetch("https://oauth2.googleapis.com/token", {method:"POST",
    body: new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: base+"."+firma})});
  if (!r.ok) throw new Error("token");
  return (await r.json()).access_token;
}

export default {
  async fetch(req, env) {
    const cab = {"Access-Control-Allow-Origin": env.ORIGEN};
    const fin = s => new Response(null, {status:s, headers:cab});
    if (req.method !== "POST") return fin(405);
    try {
      const { id } = await req.json();
      if (!/^[A-Za-z0-9]{20}$/.test(id)) return fin(400);
      const sa = JSON.parse(env.SERVICE_ACCOUNT);
      const h = {Authorization: "Bearer " + await acceso(sa), "Content-Type":"application/json"};
      const db = `https://firestore.googleapis.com/v1/projects/${sa.project_id}/databases/(default)/documents`;
      const p = await fetch(`${db}/pedidos/${id}`, {headers:h});
      if (!p.ok) return fin(404);
      const f = (await p.json()).fields;
      // Solo pedidos recientes, para que no se repitan avisos antiguos
      if (Date.now() - Number(f.creado.integerValue) > 120000) return fin(410);
      // El registro en "avisados" solo puede crearse una vez
      const marca = await fetch(`${db}/avisados?documentId=${id}`, {method:"POST", headers:h, body:"{}"});
      if (!marca.ok) return fin(409);
      const d = await fetch(`${db}/privado/dispositivo`, {headers:h});
      if (!d.ok) return fin(404);
      const token = (await d.json()).fields.token.stringValue;
      const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {method:"POST", headers:h,
        body: JSON.stringify({message:{token, data:{titulo:"🎄 Nuevo pedido", texto: f.nombre.stringValue}, webpush:{headers:{Urgency:"high"}}}})});
      return fin(r.ok ? 204 : 502);
    } catch { return fin(500); }
  }
};
