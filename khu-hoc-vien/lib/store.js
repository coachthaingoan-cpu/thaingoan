// Shared storage + auth helpers (Vercel Blob backed). Imported by /api functions.
import { list, put, del } from '@vercel/blob';
import crypto from 'crypto';

const SECRET = (process.env.SESSION_SECRET || 'dev-secret-change-me').trim();

export function lc(email){ return String(email || '').trim().toLowerCase(); }
export function adminOk(pass){ return String(pass || '').trim() === (process.env.ADMIN_PASSWORD || 'admin').trim(); }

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
    return normalizeContent(await r.json());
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

// 7 Ngày Trả Mình Trước: luôn có bài Ngày 0 (chào mừng + Money Root Check) đứng đầu; Ngày 1 không còn làm Money Root Check.
const D0 = { id:'tmt-d0', title:'Ngày 0 · Chào mừng và chuẩn bị', videoUrl:'', duration:'', description:'Xem video chào mừng, rồi làm Money Root Check 8 câu ngay bên dưới. Làm xong biết ngay kiểu tiền của nhà mình.', materials:[] };
const D3_DESC = 'Mở tài khoản Tiền nhà và đặt tên rõ ràng, để tiền kinh doanh không còn lẫn với tiền nhà. Tài khoản Tài sản mở ở Ngày 5.';
const D1_DESC = 'Nhìn lại tháng vừa qua: tiền nhà mình đã trả cho ai trước, ai sau, và tài sản đứng thứ mấy. Rồi ghi tiền để dành tháng vừa qua (A): cả nhà chủ động để dành được bao nhiêu.';
// Bỏ tên tháng cố định và cách gọi trơn "số A, số B" trong mọi chữ của khoá 7 ngày.
function fixWords(x){ if(typeof x !== 'string') return x; return x
  .replace(/[Tt]háng 11 vừa rồi/g, m => m[0] + 'háng vừa qua').replace(/tháng 11/g, 'tháng vừa qua').replace(/Tháng 11/g, 'Tháng vừa qua')
  .replace(/[Cc]on số A(?![\w(])/g, 'tiền để dành tháng vừa qua (A)').replace(/[Cc]on số B(?![\w(])/g, 'tiền trả mình trước (B)')
  .replace(/\b[Ss]ố A(?![\w(])/g, 'tiền để dành tháng vừa qua (A)').replace(/\b[Ss]ố B(?![\w(])/g, 'tiền trả mình trước (B)'); }
export function normalizeContent(c){
  try{
    if(c){ c.settings = c.settings || {};
      if(!c.settings.siteName || /bình an tài chính/i.test(c.settings.siteName)) c.settings.siteName = 'Coach Thái Ngoan';
      if(!c.settings.siteTag || /khu học viên|góc trả mình trước/i.test(c.settings.siteTag)) c.settings.siteTag = 'Tài chính cá nhân cho nữ chủ kinh doanh'; }
    const course = c && ((c.courses || []).find(x => x.id === 'tra-minh-truoc') || (c.courses || []).find(x => /trả mình trước/i.test(x.title || '')));
    if(!course) return c;
    course.modules = course.modules || [];
    if(!course.modules.length) course.modules.push({ id:'m1', title:'7 ngày', lessons:[] });
    const all = course.modules.flatMap(m => m.lessons || []);
    if(!all.some(l => l.id === 'tmt-d0' || /ng[àa]y\s*0(?!\d)|chào mừng/i.test(l.title || ''))){
      const m0 = course.modules[0]; m0.lessons = [Object.assign({}, D0)].concat(m0.lessons || []);
    }
    const VID = { d0:'https://www.youtube.com/live/Ju71E4FDwGk', d1:'https://www.youtube.com/live/0f_vklp_444', d2:'https://www.youtube.com/live/iZ-9nx_8fe8', d3:'https://www.youtube.com/live/ItI5wrRoL8k', d4:'https://www.youtube.com/watch?v=QwTeTwqbW3s', d5:'https://www.youtube.com/watch?v=iCgWh3BOOAo', d6:'https://www.youtube.com/watch?v=KeBTrO9qYg0', d7:'https://www.youtube.com/watch?v=8vcbu1bwBoo' };
    const OLDV = /OhbPfHyQ5MY|UBs4l1bqr6I|OPs4WLO0NpE|vFy-6_GYCno|FvZ2FMG3Swg|hrDM0zsNiss|ghw-b7wr43s/;
    all.concat(course.modules[0].lessons || []).forEach(l => {
      const t = l.title || '';
      if(l.videoUrl && OLDV.test(l.videoUrl)) l.videoUrl = '';
      if(!l.videoUrl && (l.id === 'tmt-d0' || /ng[àa]y\s*0(?!\d)/i.test(t))) l.videoUrl = VID.d0;
      if(!l.videoUrl && /ng[àa]y\s*1(?!\d)/i.test(t)) l.videoUrl = VID.d1;
      for(let n = 2; n <= 7; n++){ if(!l.videoUrl && new RegExp('ng[àa]y\\s*' + n + '(?!\\d)', 'i').test(t)) l.videoUrl = VID['d' + n]; }
    });
    const ZALO = { name:'Vào nhóm Zalo "Trả Mình Trước"', url:'https://zalo.me/g/9pxatsonheua3sont7qw' };
    all.concat(course.modules[0].lessons || []).forEach(l => {
      if((l.id === 'tmt-d0' || /ng[àa]y\s*0(?!\d)/i.test(l.title || '')) && !(l.materials || []).some(m => m && /zalo\.me\/g\//.test(m.url || ''))) l.materials = [Object.assign({}, ZALO)].concat(l.materials || []);
    });
    all.forEach(l => { l.description = fixWords(l.description); l.title = fixWords(l.title); (l.materials || []).forEach(m => { if(m) { m.title = fixWords(m.title); m.label = fixWords(m.label); } }); });
    all.forEach(l => {
      const t = l.title || '', d = l.description || '';
      if(/ng[àa]y\s*1(?!\d)/i.test(t) && /money root check/i.test(d)) l.description = D1_DESC;
      if(/ng[àa]y\s*3(?!\d)/i.test(t) && /tài sản/i.test(d) && !/ngày 5/i.test(d)) l.description = D3_DESC;
    });
  }catch(e){}
  return c;
}
