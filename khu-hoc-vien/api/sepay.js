// SePay webhook receiver. When a transfer arrives, match its memo to a pending order,
// mark it paid, create/enroll the student account, and email them the welcome/login note.
import { lc, pathFor, readAt, writeAt, listKind } from '../lib/store.js';
import { sendEmail } from '../lib/email.js';

export default async function handler(req, res){
  res.setHeader('Cache-Control', 'no-store');
  if(req.method !== 'POST') return res.status(405).json({ success:false });

  // SePay sends:  Authorization: Apikey <SEPAY_WEBHOOK_KEY>
  const expected = (process.env.SEPAY_WEBHOOK_KEY || '').trim();
  if(expected){
    const auth = String(req.headers['authorization'] || '');
    if(auth !== 'Apikey ' + expected) return res.status(401).json({ success:false });
  }

  let body = req.body; if(typeof body === 'string'){ try{ body = JSON.parse(body); }catch(e){ body = {}; } } body = body || {};
  // only incoming transfers
  if(body.transferType && body.transferType !== 'in') return res.status(200).json({ success:true, note:'not incoming' });

  const content = String(body.content || body.description || body.code || '').toUpperCase();
  const amount = Number(body.transferAmount || body.amount || 0);

  const orders = await listKind('orders');
  const order = orders.find(o => o.status === 'pending' && content.includes(String(o.code).toUpperCase()));
  if(!order) return res.status(200).json({ success:true, note:'no matching order' });

  // chỉ mở khoá khi số tiền chuyển đủ giá trị đơn
  if(order.amount && amount < order.amount) return res.status(200).json({ success:true, note:'amount too low' });

  order.status = 'paid'; order.paidAt = Date.now(); order.paidAmount = amount;
  await writeAt(pathFor('orders', order.code), order);

  const email = lc(order.email);
  let user = await readAt(pathFor('users', email)) || { email, name: order.name || '', courses: [], createdAt: Date.now() };
  if(order.name) user.name = order.name;
  if(order.courseId && !(user.courses || []).includes(order.courseId)) user.courses = (user.courses || []).concat([order.courseId]);
  await writeAt(pathFor('users', email), user);

  await sendEmail(email, 'Chị đã có quyền vào 7 Ngày Trả Mình Trước',
    `<p>Chào chị ${user.name || ''},</p>
     <p>Ngoan đã nhận được thanh toán. Tài khoản khu học viên của chị đã mở.</p>
     <p><a href="https://hoc.binhantaichinh.com/" style="display:inline-block;background:#B8914A;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px">Vào khu học viên</a></p><p>Chị vào khu học viên tại <a href="https://hoc.binhantaichinh.com/">hoc.binhantaichinh.com</a>, nhập chính email này (<b>${email}</b>), rồi nhập mã 6 số Ngoan gửi về email. Không thấy mã thì chị xem cả mục Spam nhé.</p><p>Ngoan · Bình An Tài Chính</p>`);

  return res.status(200).json({ success:true });
}
