// Student auth: passwordless email OTP. Accounts must already exist (created by payment/admin).
import crypto from 'crypto';
import { lc, pathFor, readAt, writeAt, deleteAt, readContent, sign, verify } from '../lib/store.js';
import { sendEmail } from '../lib/email.js';

function gen6(){ return ('' + crypto.randomInt(0, 1000000)).padStart(6, '0'); }

export default async function handler(req, res){
  res.setHeader('Cache-Control', 'no-store');
  if(req.method !== 'POST') return res.status(405).json({ ok:false });
  let body = req.body; if(typeof body === 'string'){ try{ body = JSON.parse(body); }catch(e){ body = {}; } } body = body || {};
  const action = body.action;

  if(action === 'request-otp'){
    const email = lc(body.email);
    if(!email || email.indexOf('@') < 0) return res.status(400).json({ ok:false, error:'email' });
    const user = await readAt(pathFor('users', email));
    if(!user) return res.status(200).json({ ok:false, notfound:true });
    const code = gen6();
    const codeHash = crypto.createHash('sha256').update(code).digest('hex');
    await writeAt(pathFor('otp', email), { codeHash, exp: Date.now() + 10*60*1000, tries: 0 });
    const mail = await sendEmail(email, 'Mã đăng nhập khu học viên Bình An Tài Chính',
      `<p>Chào chị ${user.name || ''},</p><p>Mã đăng nhập của chị là:</p>
       <p style="font-size:30px;font-weight:800;letter-spacing:6px;color:#7A5C24">${code}</p>
       <p>Mã có hiệu lực trong 10 phút. Chị quay lại trang đăng nhập và gõ mã này:</p><p><a href="https://hoc.binhantaichinh.com/" style="display:inline-block;background:#B8914A;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px">Vào khu học viên</a></p><p style="font-size:13px;color:#666">Hoặc mở link: <a href="https://hoc.binhantaichinh.com/">hoc.binhantaichinh.com</a></p><p>Nếu chị không yêu cầu mã này, chị bỏ qua email nhé.</p><p>Ngoan · Bình An Tài Chính</p>`);
    const resp = { ok:true };
    if(!mail.sent){ resp.emailNotConfigured = true; resp.devCode = code; } // setup/test mode
    return res.status(200).json(resp);
  }

  if(action === 'verify-otp'){
    const email = lc(body.email);
    const code = String(body.code || '').trim();
    const rec = await readAt(pathFor('otp', email));
    if(!rec) return res.status(200).json({ ok:false });
    if(Date.now() > rec.exp){ await deleteAt(pathFor('otp', email)); return res.status(200).json({ ok:false, expired:true }); }
    if(rec.tries >= 5){ await deleteAt(pathFor('otp', email)); return res.status(200).json({ ok:false, locked:true }); }
    const h = crypto.createHash('sha256').update(code).digest('hex');
    if(h !== rec.codeHash){ rec.tries++; await writeAt(pathFor('otp', email), rec); return res.status(200).json({ ok:false }); }
    await deleteAt(pathFor('otp', email));
    const user = await readAt(pathFor('users', email));
    if(!user) return res.status(200).json({ ok:false });
    user.lastLogin = Date.now(); await writeAt(pathFor('users', email), user);
    const token = sign({ email, exp: Date.now() + 30*24*3600*1000 });
    return res.status(200).json({ ok:true, token, name: user.name || '' });
  }

  if(action === 'me'){
    const p = verify(body.token);
    if(!p) return res.status(401).json({ ok:false });
    const user = await readAt(pathFor('users', p.email));
    if(!user) return res.status(401).json({ ok:false });
    const content = await readContent();
    const all = (content && content.courses) || [];
    const mine = all.filter(c => (user.courses || []).includes(c.id));
    return res.status(200).json({ ok:true, user: { email:user.email, name:user.name || '' }, courses: mine });
  }

  return res.status(400).json({ ok:false });
}
