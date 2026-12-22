// Course content (courses + settings). GET = public branding only. Admin actions need password.
import { readContent, writeContent, adminOk } from '../lib/store.js';

export default async function handler(req, res){
  res.setHeader('Cache-Control', 'no-store');

  if(req.method === 'GET'){
    const c = await readContent();
    return res.status(200).json({ settings: (c && c.settings) || null });
  }

  if(req.method === 'POST'){
    let body = req.body; if(typeof body === 'string'){ try{ body = JSON.parse(body); }catch(e){ body = {}; } } body = body || {};
    if(body.action === 'login') return res.status(200).json({ ok: adminOk(body.password) });
    if(!adminOk(body.password)) return res.status(401).json({ ok:false });
    if(body.action === 'get'){ const c = await readContent(); return res.status(200).json({ ok:true, data: c || { settings:null, courses:[] } }); }
    if(body.action === 'save'){ if(!body.data) return res.status(400).json({ ok:false }); await writeContent(body.data); return res.status(200).json({ ok:true }); }
    return res.status(400).json({ ok:false });
  }

  return res.status(405).json({ ok:false });
}
