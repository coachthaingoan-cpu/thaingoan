// Student auth: email + mật khẩu (chính), mã 6 số qua email (khi quên hoặc chưa đặt mật khẩu).
// Tài khoản phải có sẵn (tạo khi thanh toán hoặc admin thêm).
import crypto from 'crypto';
import { lc, pathFor, readAt, writeAt, deleteAt, readContent, sign, verify, listKind } from '../lib/store.js';
import { sendEmail } from '../lib/email.js';

const SESSION_MS = 90*24*3600*1000;
function hashPw(pw, salt){ return crypto.scryptSync(String(pw), salt, 32).toString('hex'); }
function okPw(pw){ return typeof pw === 'string' && pw.length >= 6 && pw.length <= 100; }
function setPw(user, pw){ const salt = crypto.randomBytes(16).toString('hex'); user.pwSalt = salt; user.pwHash = hashPw(pw, salt); user.pwSetAt = Date.now(); }
function checkPw(user, pw){ if(!user || !user.pwHash || !user.pwSalt) return false; const a = Buffer.from(hashPw(pw, user.pwSalt), 'hex'), b = Buffer.from(user.pwHash, 'hex'); return a.length === b.length && crypto.timingSafeEqual(a, b); }
function session(email){ return sign({ email, exp: Date.now() + SESSION_MS }); }
function vnDay(t){ return Math.floor((t + 7*3600*1000) / 86400000); }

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
    const old = await readAt(pathFor('otp', email));
    const today = vnDay(Date.now());
    const sentToday = old && old.day === today ? (old.sentToday || 0) : 0;
    if(old && old.sentAt && Date.now() - old.sentAt < 60*1000 && Date.now() < old.exp) return res.status(200).json({ ok:true, cooldown:true });
    if(sentToday >= 5) return res.status(200).json({ ok:false, limit:true });
    const code = gen6();
    const codeHash = crypto.createHash('sha256').update(code).digest('hex');
    await writeAt(pathFor('otp', email), { codeHash, exp: Date.now() + 10*60*1000, tries: 0, sentAt: Date.now(), day: today, sentToday: sentToday + 1 });
    const mail = await sendEmail(email, 'Mã vào Góc Trả Mình Trước của chị',
      `<p>Chào chị ${user.name || ''},</p><p>Mã của chị là:</p>
       <p style="font-size:30px;font-weight:800;letter-spacing:6px;color:#7A5C24">${code}</p>
       <p>Mã có hiệu lực trong 10 phút. Chị quay lại trang đăng nhập và gõ mã này:</p><p><a href="https://hoc.binhantaichinh.com/" style="display:inline-block;background:#B8914A;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px">Vào Góc Trả Mình Trước</a></p><p style="font-size:13px;color:#666">Hoặc mở link: <a href="https://hoc.binhantaichinh.com/">hoc.binhantaichinh.com</a></p><p>Nếu chị không yêu cầu mã này, chị bỏ qua email nhé.</p><p>Ngoan · Bình An Tài Chính</p>`);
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
    return res.status(200).json({ ok:true, token: session(email), name: user.name || '', hasPassword: !!user.pwHash });
  }

  if(action === 'login-password'){
    const email = lc(body.email);
    const user = email ? await readAt(pathFor('users', email)) : null;
    if(!user) return res.status(200).json({ ok:false, notfound:true });
    if(!user.pwHash) return res.status(200).json({ ok:false, noPassword:true });
    if(user.pwLockUntil && Date.now() < user.pwLockUntil) return res.status(200).json({ ok:false, locked:true });
    if(!checkPw(user, body.password)){
      user.pwFails = (user.pwFails || 0) + 1;
      if(user.pwFails >= 5){ user.pwLockUntil = Date.now() + 15*60*1000; user.pwFails = 0; }
      await writeAt(pathFor('users', email), user);
      return res.status(200).json({ ok:false, wrong:true });
    }
    user.pwFails = 0; user.pwLockUntil = 0; user.lastLogin = Date.now();
    await writeAt(pathFor('users', email), user);
    return res.status(200).json({ ok:true, token: session(email), name: user.name || '', hasPassword: true });
  }

  // Đã đăng nhập (bằng mã email hoặc mật khẩu) thì đặt / đổi mật khẩu.
  if(action === 'set-password'){
    const p = verify(body.token);
    if(!p) return res.status(401).json({ ok:false });
    if(!okPw(body.password)) return res.status(200).json({ ok:false, weak:true });
    const user = await readAt(pathFor('users', p.email));
    if(!user) return res.status(401).json({ ok:false });
    setPw(user, body.password); user.pwFails = 0; user.pwLockUntil = 0;
    await writeAt(pathFor('users', p.email), user);
    return res.status(200).json({ ok:true, token: session(p.email) });
  }

  // Trang cảm ơn: đặt mật khẩu lần đầu bằng mã đơn đã thanh toán (chỉ khi chưa có mật khẩu, trong 7 ngày sau khi mua).
  if(action === 'set-password-order'){
    const code = String(body.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if(!okPw(body.password)) return res.status(200).json({ ok:false, weak:true });
    const order = code ? await readAt(pathFor('orders', code)) : null;
    if(!order) return res.status(200).json({ ok:false, notfound:true });
    if(order.status !== 'paid') return res.status(200).json({ ok:false, unpaid:true });
    if(Date.now() - (order.paidAt || 0) > 7*24*3600*1000) return res.status(200).json({ ok:false, old:true });
    const email = lc(order.email);
    const user = await readAt(pathFor('users', email));
    if(!user) return res.status(200).json({ ok:false, notfound:true });
    if(user.pwHash) return res.status(200).json({ ok:false, hasPassword:true, email });
    setPw(user, body.password); user.lastLogin = Date.now();
    await writeAt(pathFor('users', email), user);
    return res.status(200).json({ ok:true, token: session(email), email });
  }

  if(action === 'me'){
    const p = verify(body.token);
    if(!p) return res.status(401).json({ ok:false });
    const user = await readAt(pathFor('users', p.email));
    if(!user) return res.status(401).json({ ok:false });
    // Món kèm đã mua: đơn cũ chưa ghi vào hồ sơ thì tìm một lần trong danh sách đơn rồi lưu lại.
    if(!Array.isArray(user.bumps)){
      try{
        const orders = await listKind('orders');
        const b = new Set();
        orders.filter(o => o && o.status === 'paid' && String(o.email || '').toLowerCase() === user.email).forEach(o => (o.bump_ids || []).forEach(id => b.add(id)));
        user.bumps = Array.from(b);
        await writeAt(pathFor('users', user.email), user);
      }catch(e){ user.bumps = []; }
    }
    const content = await readContent();
    const all = (content && content.courses) || [];
    const mine = all.filter(c => (user.courses || []).includes(c.id));
    return res.status(200).json({ ok:true, user: { email:user.email, name:user.name || '', hasPassword: !!user.pwHash, bumps: user.bumps || [] }, courses: mine });
  }

  return res.status(400).json({ ok:false });
}
