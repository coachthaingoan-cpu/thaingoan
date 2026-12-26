// Gửi một lần thư mời 7 Ngày Trả Mình Trước cho danh sách Kit, qua Resend (thaingoan@binhantaichinh.com).
// Chỉ gửi cho email nằm trong danh sách băm ALLOW. Mỗi email chỉ gửi một lần (ghi dấu), bỏ người đã mua.
// Sau khi dùng xong có thể xóa file này và trang gui-thu.html.
import { lc, pathFor, readAt, writeAt } from '../lib/store.js';
import { SUBJECT, HTML } from '../lib/thu-chua-mua.js';
import { ALLOW } from '../lib/ds-thu-26-12.js';
import crypto from 'crypto';
const hh = e => crypto.createHash('sha256').update('bat26:' + e).digest('hex').slice(0, 24);

const FROM = () => `${(process.env.SENDER_NAME || 'Thái Ngoan · Bình An Tài Chính').trim()} <${(process.env.RESEND_FROM || 'thaingoan@binhantaichinh.com').trim()}>`;
const REPLY = () => (process.env.REPLY_TO || 'coachthaingoan@gmail.com').trim();
const html = () => HTML.replace(/utm_source=email&amp;utm_medium=auto|utm_source=email&utm_medium=auto/g, 'utm_source=email&utm_medium=danh-sach').replace(/utm_content=nhac-tu-dong/g, 'utm_content=thu-26-12').replace('Chị nhận thư này vì đã điền thông tin đăng ký 7 Ngày Trả Mình Trước.', 'Chị nhận thư này vì đã để lại email ở Học viện Bình An Tài Chính.');

export default async function handler(req, res){
  res.setHeader('Cache-Control', 'no-store');
  if(req.method !== 'POST') return res.status(405).json({ ok:false });
  let b = req.body; if(typeof b === 'string'){ try{ b = JSON.parse(b); }catch(e){ b = {}; } } b = b || {};
  const key = (process.env.RESEND_API_KEY || '').trim();
  if(!key) return res.status(500).json({ ok:false, error:'resend' });
  const list = [...new Set((Array.isArray(b.emails) ? b.emails : []).map(lc).filter(e => ALLOW.has(hh(e))))].slice(0, 25);
  const todo = [], skipped = [];
  for(const e of list){
    const done = await readAt(pathFor('gui-thu-26-12', e));
    const u = await readAt(pathFor('users', e));
    if(done || (u && (u.courses || []).includes('tra-minh-truoc'))) skipped.push(e); else todo.push(e);
  }
  if(!todo.length) return res.status(200).json({ ok:true, sent:0, skipped:skipped.length });
  const H = html();
  const r = await fetch('https://api.resend.com/emails/batch', {
    method:'POST', headers:{ 'Authorization':'Bearer ' + key, 'Content-Type':'application/json' },
    body: JSON.stringify(todo.map(to => ({ from: FROM(), to:[to], reply_to: REPLY(), subject: SUBJECT, html: H })))
  });
  const j = await r.json().catch(() => ({}));
  if(!r.ok) return res.status(200).json({ ok:false, status:r.status, error: j && (j.message || j.name), sent:0, skipped:skipped.length });
  for(const e of todo){
    await writeAt(pathFor('gui-thu-26-12', e), { email:e, at:Date.now() });
    const mk = pathFor('nhac-chua-mua', e);
    if(!(await readAt(mk))) await writeAt(mk, { email:e, sentAt:Date.now(), via:'thu-26-12' });
  }
  return res.status(200).json({ ok:true, sent: todo.length, skipped: skipped.length });
}
