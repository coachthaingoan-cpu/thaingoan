// Shared storage + auth helpers (Vercel Blob backed). Imported by /api functions.
import { list, put, del } from '@vercel/blob';
import crypto from 'crypto';

const SECRET = (process.env.SESSION_SECRET || 'dev-secret-change-me').trim();

export function lc(email){ return String(email || '').trim().toLowerCase(); }
export function adminOk(pass){ return String(pass || '') === (process.env.ADMIN_PASSWORD || 'admin').trim(); }

// deterministic-but-secret path so user/order data can't be guessed even if the store base URL leaks
export function pathFor(kind, key){
  const h = crypto.createHmac('sha256', SECRET).update(kind + ':' + String(key)).digest('hex');
  return `${kind}/${h}.json`;
}

export async function readAt(path){
  try{
    const { blobs } = await list({ prefix: path, limit: 1 });
    if(!blobs.length) return null;
    const r = await fetch(blobs[0].url, { cache: 'no-store' });
    if(!r.ok) return null;
    return await r.json();
  }catch(e){ return null; }
}
export async function writeAt(path, data){
  return put(path, JSON.stringify(data), { access:'public', addRandomSuffix:false, allowOverwrite:true, contentType:'application/json' });
}
export async function deleteAt(path){
  try{ const { blobs } = await list({ prefix: path, limit: 1 }); if(blobs.length) await del(blobs[0].url); }catch(e){}
}
export async function listKind(kind){
  try{
    const { blobs } = await list({ prefix: kind + '/', limit: 1000 });
    const out = [];
    for(const b of blobs){ try{ const r = await fetch(b.url, { cache:'no-store' }); if(r.ok) out.push(await r.json()); }catch(e){} }
    return out;
  }catch(e){ return []; }
}

// content (courses + settings) - newest wins, random-suffix so internal blob URL isn't reused/guessable
const CONTENT = 'portal-content';
export async function readContent(){
  try{
    const { blobs } = await list({ prefix: CONTENT, limit: 100 });
    if(!blobs.length) return null;
    blobs.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
    const r = await fetch(blobs[0].url, { cache:'no-store' });
    if(!r.ok) return null;
    return await r.json();
  }catch(e){ return null; }
}
export async function writeContent(data){
  try{ const { blobs } = await list({ prefix: CONTENT, limit: 100 }); if(blobs.length) await del(blobs.map(b => b.url)); }catch(e){}
  return put(`${CONTENT}-${Date.now()}.json`, JSON.stringify(data), { access:'public', addRandomSuffix:true, contentType:'application/json' });
}

// signed session tokens (HMAC)
export function sign(payload){
  const b = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(b).digest('base64url');
  return b + '.' + sig;
}
export function verify(token){
  if(!token || String(token).indexOf('.') < 0) return null;
  const [b, sig] = String(token).split('.');
  const exp = crypto.createHmac('sha256', SECRET).update(b).digest('base64url');
  if(exp !== sig) return null;
  try{ const p = JSON.parse(Buffer.from(b, 'base64url').toString()); if(p.exp && Date.now() > p.exp) return null; return p; }catch(e){ return null; }
}
