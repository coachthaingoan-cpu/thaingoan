// SePay webhook receiver. When a transfer arrives, match its memo to a pending order,
// mark it paid, create/enroll the student account, and email them the welcome/login note.
import { lc, pathFor, readAt, writeAt, listKind } from '../lib/store.js';
import { sendEmail, cancelEmail } from '../lib/email.js';
import { sendPurchase } from '../lib/meta-capi.js';
import { sheetRow } from '../lib/sheet.js';

const esc = t => String(t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export default async function handler(req, res){
  res.setHeader('Cache-Control', 'no-store');
  if(req.method !== 'POST') return res.status(405).json({ success:false });

  // SePay sends:  Authorization: Apikey <SEPAY_WEBHOOK_KEY>
  // Bắt buộc có khoá: không có khoá thì ai cũng giả được "tiền về".
  const expected = (process.env.SEPAY_WEBHOOK_KEY || '').trim();
  if(!expected) return res.status(503).json({ success:false, error:'SEPAY_WEBHOOK_KEY chưa cài' });
  const auth = String(req.headers['authorization'] || '').replace(/^\s*apikey\s+/i, '').trim();
  if(auth !== expected) return res.status(401).json({ success:false });

  let body = req.body; if(typeof body === 'string'){ try{ body = JSON.parse(body); }catch(e){ body = {}; } } body = body || {};
  // only incoming transfers
  if(body.transferType && body.transferType !== 'in') return res.status(200).json({ success:true, note:'not incoming' });

  const content = String(body.content || body.description || body.code || '').toUpperCase();
  const amount = Number(body.transferAmount || body.amount || 0);

  const orders = await listKind('orders');
  const order = orders.find(o => o.status === 'pending' && content.includes(String(o.code).toUpperCase()));
  if(!order) return res.status(200).json({ success:true, note:'no matching order' });

  // chống SePay gửi trùng một giao dịch
  const txId = String(body.id || body.referenceCode || '');
  order.txIds = order.txIds || [];
  if(txId && order.txIds.includes(txId)) return res.status(200).json({ success:true, note:'duplicate' });
  if(txId) order.txIds.push(txId);

  // cộng dồn: khách có thể chuyển thiếu rồi chuyển thêm cùng nội dung
  order.got = (Number(order.got) || 0) + amount;
  if(order.amount && order.got < order.amount){
    await writeAt(pathFor('orders', order.code), order);
    return res.status(200).json({ success:true, note:'partial' });
  }

  order.status = 'paid'; order.paidAt = Date.now(); order.paidAmount = order.got;
  await writeAt(pathFor('orders', order.code), order);

  const email = lc(order.email);
  let user = await readAt(pathFor('users', email)) || { email, name: order.name || '', courses: [], createdAt: Date.now() };
  if(order.name) user.name = order.name;
  if(order.courseId && !(user.courses || []).includes(order.courseId)) user.courses = (user.courses || []).concat([order.courseId]);
  user.bumps = Array.from(new Set((user.bumps || []).concat(order.bump_ids || [])));
  await writeAt(pathFor('users', email), user);
  // Đã thanh toán: hủy thư mời đang hẹn giờ (nếu chưa gửi).
  try{ const mk = await readAt(pathFor('nhac-chua-mua', email)); if(mk && mk.id && !mk.cancelled && Date.now() < mk.at){ const c = await cancelEmail(mk.id); mk.cancelled = c.ok; await writeAt(pathFor('nhac-chua-mua', email), mk); } }catch(e){}

  const addonHtml = `<p>Chào chị ${esc(user.name || '')},</p>
     <p>Ngoan đã nhận được thanh toán cho đơn <b>${order.code}</b>. Cảm ơn chị đã chọn thêm.</p>
     ${(order.bump_ids || []).includes('b1') ? '<p><b>Bộ Giữ Lương Chủ 2027</b> của chị đã mở trong mục "Quà của chị" ở Góc Trả Mình Trước. Chị tải ngay ở đây: <a href="https://hoc.binhantaichinh.com/tra-minh-truoc/tai-lieu/so-tay-giu-luong-chu-2027.pdf">Sổ tay Tháng khó vẫn giữ lương chủ</a> và <a href="https://hoc.binhantaichinh.com/tra-minh-truoc/tai-lieu/giu-nhip-12-thang-2027.xlsx">Bảng Giữ nhịp 12 tháng 2027</a>.</p>' : ''}
     ${(order.bump_ids || []).includes('b2') ? '<p><b>60 phút 1-1 lập kế hoạch tài chính gia đình 2027</b>: chị chọn giờ ở đây <a href="https://calendly.com/coachthaingoan/coachthaingoan">https://calendly.com/coachthaingoan/coachthaingoan</a>. Trước buổi, chị làm xong Ngày 1 đến Ngày 5 để Ngoan lập kế hoạch trên con số thật của nhà mình.</p>' : ''}
     <p>Ngoan · Bình An Tài Chính</p>`;
  const welcome = order.addon
    ? await sendEmail(email, 'Món chị chọn thêm đã sẵn sàng', addonHtml)
    : await sendEmail(email, 'Chị đã có quyền vào 7 Ngày Trả Mình Trước',
    `<p>Chào chị ${esc(user.name || '')},</p>
     <p>Ngoan đã nhận được thanh toán cho đơn <b>${order.code}</b>. Góc Trả Mình Trước của chị đã mở, cả 7 bài đang chờ chị.</p>
     <p><b>Vào nhóm Zalo "Trả Mình Trước":</b> <a href="https://zalo.me/g/9pxatsonheua3sont7qw">bấm vào đây để vào nhóm</a>. Kẹt chỗ nào chị hỏi trong nhóm, làm xong mỗi ngày chị báo "Xong Ngày ..." để giữ nhịp.</p>
     <p><b>Quà đi kèm của chị:</b></p>
     <p><a href="https://hoc.binhantaichinh.com/tra-minh-truoc/tai-lieu/money-date-kit.pdf">Money Date Kit</a>: 3 câu mở lời và cách ngồi xem con số cùng nhau, dùng ở Ngày 6.<br><a href="https://hoc.binhantaichinh.com/tra-minh-truoc/tai-lieu/so-tet-binh-an-2027.pdf">Sổ Tết Bình An 2027</a>: tách tiền Tết kinh doanh và tiền Tết nhà, giữ lương chủ qua Tết.<br><a href="https://www.youtube.com/live/JPooeYwidB0">Masterclass "Vợ hiểu tiền, gia đình bình yên"</a>: bản ghi xem lại.</p>
     ${(order.bump_ids || []).includes('b1') ? '<p>Chị đã chọn thêm <b>Bộ Giữ Lương Chủ 2027</b>. Chị tải ở đây: <a href="https://hoc.binhantaichinh.com/tra-minh-truoc/tai-lieu/so-tay-giu-luong-chu-2027.pdf">Sổ tay Tháng khó vẫn giữ lương chủ</a> và <a href="https://hoc.binhantaichinh.com/tra-minh-truoc/tai-lieu/giu-nhip-12-thang-2027.xlsx">Bảng Giữ nhịp 12 tháng 2027</a> (mở bằng Google Sheets hoặc Excel).</p>' : ''}
     ${(order.bump_ids || []).includes('b2') ? '<p>Chị đã chọn thêm <b>60 phút 1-1 lập kế hoạch tài chính gia đình 2027</b>. Chị chọn giờ ở đây: <a href="https://calendly.com/coachthaingoan/coachthaingoan">https://calendly.com/coachthaingoan/coachthaingoan</a>. Trước buổi, chị làm xong Ngày 1 đến Ngày 5 để Ngoan lập kế hoạch năm 2027 trên lương chủ và con số thật của nhà mình.</p>' : ''}
     <p><a href="https://hoc.binhantaichinh.com/" style="display:inline-block;background:#B8914A;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px">Vào Góc Trả Mình Trước</a></p><p>Chị vào Góc Trả Mình Trước tại <a href="https://hoc.binhantaichinh.com/">hoc.binhantaichinh.com</a>, nhập chính email này (<b>${email}</b>), và mật khẩu chị đã đặt ở trang cảm ơn. Chưa đặt hoặc quên mật khẩu thì chị bấm "Nhận mã qua email" ở trang đăng nhập.</p><p>Ngoan · Bình An Tài Chính</p>`);

  try{ order.welcome = { sent: !!(welcome && welcome.sent), id: (welcome && welcome.id) || '', reason: (welcome && welcome.reason) || '', at: Date.now() }; await writeAt(pathFor('orders', order.code), order); }catch(e){}

  try{ const c = await sendPurchase(order); order.capi = c.ok ? 'ok' : (c.skipped || c.error); await writeAt(pathFor('orders', order.code), order); }catch(e){}

  try{ await sheetRow('7-ngay-da-thanh-toan', order, { trang_thai: 'Đã thanh toán', so_tien_nhan: (Number(order.paidAmount) || 0).toLocaleString('vi-VN'), mon_kem: (order.bumps || []).join(', ') }); }catch(e){}

  // báo cho chủ: có đơn mới đã thanh toán
  const owner = (process.env.OWNER_EMAIL || process.env.REPLY_TO || 'coachthaingoan@gmail.com').trim();
  const vnd = n => Number(n || 0).toLocaleString('vi-VN') + 'đ';
  try{
    await sendEmail(owner, `Đơn mới ${vnd(order.paidAmount)} · ${order.name || email} · 7 Ngày Trả Mình Trước`,
      `<p><b>Có khách vừa thanh toán xong.</b></p>
       <table cellpadding="6" style="border-collapse:collapse;font-size:15px">
       <tr><td>Mã đơn</td><td><b>${order.code}</b></td></tr>
       <tr><td>Khách</td><td>${esc(order.name || '')}</td></tr>
       <tr><td>Email</td><td>${esc(email)}</td></tr>
       <tr><td>Zalo</td><td>${esc(order.phone || '')}</td></tr>
       <tr><td>Số tiền</td><td><b>${vnd(order.paidAmount)}</b></td></tr>
       <tr><td>Món kèm</td><td>${esc((order.bumps || []).join(', ') || 'Không')}</td></tr>
       <tr><td>Nguồn</td><td>${esc([order.utm && order.utm.utm_source, order.utm && order.utm.utm_campaign].filter(Boolean).join(' / ') || 'không rõ')}</td></tr>
       </table>
       ${(order.bump_ids || []).includes('b1') ? '<p><b>Khách chọn Bộ Giữ Lương Chủ 2027: đã gửi link sổ tay và bảng trong email chào mừng.</b></p>' : ''}
       ${(order.bump_ids || []).includes('b2') ? '<p><b>Khách chọn 60 phút 1-1 lập kế hoạch tài chính gia đình 2027: đã gửi link Calendly trong email, kiểm khách đặt lịch chưa.</b></p>' : ''}
       <p>Khách đã được mở khoá và nhận email vào học. Xem tất cả đơn ở <a href="https://hoc.binhantaichinh.com/">hoc.binhantaichinh.com</a> → Đăng nhập quản trị → Đơn hàng.</p>`);
  }catch(e){}

  return res.status(200).json({ success:true });
}
