// Trang thanh toán gọi vào đây để tạo đơn chờ thanh toán.
// Giá được tính ở máy chủ (không tin số tiền từ trình duyệt), trả về mã đơn để ghi vào nội dung chuyển khoản.
import { sheetRow } from '../lib/sheet.js';
import crypto from 'crypto';
import { lc, pathFor, writeAt, readAt } from '../lib/store.js';
import { scheduleEmail } from '../lib/email.js';
import { SUBJECT as NHAC_SUBJECT, HTML as NHAC_HTML } from '../lib/thu-chua-mua.js';

const NHAC_SAU_PHUT = 30; // gửi thư mời sau 30 phút nếu khách chưa chuyển khoản

const COURSE_ID = 'tra-minh-truoc';
const PRICE_SALE = 299000, PRICE_REGULAR = 399000;
const SALE_END = new Date('2026-12-31T23:59:59+07:00').getTime();
const BUMPS = {
  b1: { name: 'Bộ Giữ Lương Chủ 2027', price: 159000 },
  b2: { name: '60 phút 1-1 lập kế hoạch tài chính gia đình 2027', price: 999000 }
};

export default async function handler(req, res){
  res.setHeader('Cache-Control', 'no-store');
  if(req.method !== 'POST') return res.status(405).json({ ok:false });

  let body = req.body; if(typeof body === 'string'){ try{ body = JSON.parse(body); }catch(e){ body = {}; } } body = body || {};
  const email = lc(body.email);
  if(!email || email.indexOf('@') < 0) return res.status(400).json({ ok:false, error:'email' });

  // Mua thêm món kèm từ trang học (học viên đã có khoá): chỉ tính tiền món kèm.
  const addon = BUMPS[body.addon] ? String(body.addon) : '';
  const price = addon ? 0 : (Date.now() < SALE_END ? PRICE_SALE : PRICE_REGULAR);
  const bumpIds = addon ? [addon] : (Array.isArray(body.bump_ids) ? body.bump_ids : []).filter(id => BUMPS[id]);
  const amount = price + bumpIds.reduce((s, id) => s + BUMPS[id].price, 0);

  const code = 'TMT' + crypto.randomInt(1000000, 10000000);
  const order = {
    code, email,
    name: String(body.name || '').slice(0, 80),
    phone: String(body.phone || '').slice(0, 20),
    courseId: COURSE_ID, price, amount,
    bump_ids: bumpIds, bumps: bumpIds.map(id => BUMPS[id].name),
    utm: (body.utm && typeof body.utm === 'object') ? body.utm : {},
    fbp: String(body.fbp || '').slice(0, 120), fbc: String(body.fbc || '').slice(0, 200),
    ip: String((req.headers['x-forwarded-for'] || '').split(',')[0] || '').trim().slice(0, 60),
    ua: String(req.headers['user-agent'] || '').slice(0, 300),
    status: 'pending', got: 0, createdAt: Date.now(), addon: !!addon
  };
  await writeAt(pathFor('orders', code), order);
  try{ await sheetRow('7-ngay-cho-thanh-toan', order, { trang_thai: 'Chờ thanh toán' }, 3000); }catch(e){}
  // Hẹn thư mời cho người chưa chuyển khoản: mỗi email chỉ một lần, chỉ trong đợt giá 299k.
  try{
    const at = Date.now() + NHAC_SAU_PHUT * 60000;
    if(at < SALE_END && !addon){
      const mk = pathFor('nhac-chua-mua', email);
      const user = await readAt(pathFor('users', email));
      const daMua = user && (user.courses || []).includes(COURSE_ID);
      if(!daMua && !(await readAt(mk))){
        const r = await scheduleEmail(email, NHAC_SUBJECT, NHAC_HTML, new Date(at).toISOString());
        if(r.sent) await writeAt(mk, { email, code, id: r.id, at, createdAt: Date.now() });
      }
    }
  }catch(e){}
  return res.status(200).json({ ok:true, code, amount, price });
}
