// Gửi thư bài hằng ngày cho người mua 7 Ngày Trả Mình Trước.
// Vercel Cron gọi mỗi ngày lúc 0h UTC (7h sáng Việt Nam). Ngày mua là ngày 0, thư Ngày 1 đi sáng hôm sau.
// Mỗi đơn ghi lại thư đã gửi (order.drip), nên gọi lại nhiều lần trong ngày cũng không gửi trùng.
// /api/drip?preview=1..7  xem trước thư trên trình duyệt (không gửi).
// /api/drip?unsub=<mã>     khách bấm hủy nhận thư.
import { listKind, readAt, writeAt, pathFor, sign, verify } from '../lib/store.js';
import { sendEmail } from '../lib/email.js';

const GOC = 'https://hoc.binhantaichinh.com/';
const CALL = 'https://moneyroot.binhantaichinh.com/ung-tuyen';
const BASE = 'https://hoc.binhantaichinh.com';
const ZALO = 'https://zalo.me/g/9pxatsonheua3sont7qw';

const EMAILS = {
  1: { subject: 'Ngày 1: tài sản nhà mình đang đứng thứ mấy?', preview: 'Tiền về, ai được trả trước, và ai luôn đứng cuối hàng.', body: [
    'Tháng vừa qua, tiền về, ai được trả trước?',
    'Nhà cung cấp, nhân viên, mặt bằng, tiền chợ, tiền học của con, biếu bố mẹ. Ai cũng có phần. Còn phần để dành cho nhà mình, nếu có, thường đứng ở cuối hàng.',
    'Không phải vì chị không muốn để dành. Mà vì chưa ai xếp lại hàng người nhận tiền đó. Hai nhà cùng có một số tiền về như nhau, chỉ khác nhau ở thứ tự trả, một năm sau đã chênh nhau rất xa.',
    'Bài hôm nay giúp chị nhìn thấy hàng người nhận tiền đó của nhà mình. Mọi thứ của 6 ngày sau đều bắt đầu từ đây.',
    ['Video Ngày 1 chị xem ở đây: ', 'Vào bài Ngày 1', GOC],
    'Hẹn chị ngày mai.' ] },
  2: { subject: 'Ngày 2: câu nói nào đang quyết tiền thay chị?', preview: 'Có những quyết định tiền mình tưởng là của mình, mà không phải.', body: [
    'Hôm qua chị đã thấy tài sản nhà mình đứng thứ mấy. Hôm nay là câu hỏi tiếp theo: <b>vì sao nó đứng ở đó?</b>',
    'Nhiều khi không phải vì thiếu tiền. Mà vì có một câu nói cũ đang quyết thay mình. “Lời bao nhiêu lại đổ vào hàng.” “Đợi kinh doanh ổn rồi tính.” Những câu này nghe rất hợp lý, nên mình làm theo mà không để ý.',
    'Câu nói cũ lộ ra rõ nhất ở những khoản chi lớn quyết trong một buổi tối. Bài hôm nay giúp chị gọi tên nó, và có một cách đơn giản để lần sau không bị nó quyết thay nữa.',
    ['Video Ngày 2 chị xem ở đây: ', 'Vào bài Ngày 2', GOC] ] },
  3: { subject: 'Ngày 3: tháng này kinh doanh lãi thật bao nhiêu?', preview: 'Câu hỏi đơn giản mà rất nhiều chị chưa trả lời được.', body: [
    'Nếu hôm nay ai đó hỏi chị: “Tháng này việc kinh doanh lãi thật bao nhiêu?”, chị trả lời được ngay không?',
    'Với nhiều chị, câu trả lời là “chưa chắc”. Không phải vì chị không giỏi tính toán. Mà vì tiền kinh doanh và tiền nhà đang nằm chung một túi. Tiền vào một chỗ, ra một chỗ, nên phần lãi thật không bao giờ hiện ra.',
    'Bài hôm nay là bước đầu tiên để tách hai thứ đó ra. Việc nhỏ, làm trong 10 phút, nhưng là nền cho mọi bước sau.',
    ['Video Ngày 3 chị xem ở đây: ', 'Vào bài Ngày 3', GOC] ] },
  4: { subject: 'Ngày 4: người làm 12 tiếng chưa có lương', preview: 'Trong việc kinh doanh của chị có một người chưa bao giờ được trả lương.', body: [
    'Trong việc kinh doanh của chị có một người làm 12 tiếng mỗi ngày, nghĩ về công việc cả lúc nằm xuống, mà chưa bao giờ có lương cố định. Người đó là chị.',
    'Khi chủ không có lương, tiền nhà lấy theo kiểu cần đâu rút đó. Tháng đông khách thì rút nhiều, tháng vắng thì nhịn. Cả nhà vì vậy cũng lên xuống theo việc kinh doanh.',
    'Hôm nay mình trả lương cho người đó. Và Ngoan sẽ xem con số của chị, phản hồi riêng cho chị.',
    ['Video Ngày 4 chị xem ở đây: ', 'Vào bài Ngày 4', GOC] ] },
  5: { subject: 'Ngày 5: trả cho chị của 10 năm sau', preview: 'Đợi cuối tháng xem còn bao nhiêu, thường là không còn bao nhiêu.', body: [
    'Hôm nay là ngày quan trọng nhất của 7 ngày. Mình trả cho một người chưa ai trả bao giờ: chị của 10 năm sau.',
    'Phần lớn các chị đều muốn để dành. Nhưng nếu đợi cuối tháng xem còn bao nhiêu, thì thường không còn bao nhiêu. Không phải vì thiếu ý chí. Mà vì tiền luôn có chỗ để đi trước.',
    'Bài hôm nay chỉ chị cách để phần cho tương lai đi trước, mà không cần nhớ, không cần cố.',
    ['Video Ngày 5 chị xem ở đây: ', 'Vào bài Ngày 5', GOC] ] },
  6: { subject: 'Ngày 6: chị không phải gánh một mình', preview: 'Chuyện tiền trong nhà, ai cũng có phần, mà thường chỉ một người lo.', body: [
    'Năm ngày qua chị đã làm phần của mình. Hôm nay mình nhìn sang một chuyện nhiều chị giữ trong lòng.',
    'Chuyện tiền trong nhà, ai cũng có phần, mà thường chỉ một người lo. Muốn nói thì sợ thành cãi nhau. Không nói thì một mình gánh.',
    'Bài hôm nay giúp chị mở lời nhẹ nhàng, để chuyện tiền thành chuyện hai người cùng nhìn, không phải chuyện ai trách ai. Chưa sẵn sàng hôm nay cũng không sao, phần của chị vẫn chạy đều.',
    ['Video Ngày 6 chị xem ở đây: ', 'Vào bài Ngày 6', GOC] ] },
  7: { subject: 'Ngày 7: nhìn lại 6 ngày trên một trang', preview: 'Ngày cuối, mình ghép các mảnh lại với nhau.', body: [
    'Hôm nay là ngày cuối. Sáu ngày qua chị đã có từng mảnh. Hôm nay mình ghép lại thành một trang, để chị nhìn thấy nhà mình đã đổi khác thế nào sau 7 ngày, bằng con số.',
    ['Video Ngày 7 chị xem ở đây: ', 'Vào bài Ngày 7', GOC],
    'Từ đây, việc chính là giữ cho mọi thứ chạy đều qua Tết, qua tháng nhập hàng lớn, qua tháng vắng khách. Và cho phần tiền đã để dành một chỗ để lớn lên.',
    'Ngoan làm phần này cùng một nhóm nhỏ các chị chủ kinh doanh trong 12 tuần. Ngoan chọn người qua một cuộc gọi 30 phút, để hai bên xem có hợp nhau không.',
    ['Nếu chị muốn đi tiếp: ', 'Đặt cuộc gọi', CALL],
    'Cảm ơn chị đã đi cùng Ngoan trọn 7 ngày.' ] },
};

const SIGN = ['Thân mến,', 'Thái Ngoan - Coach tài chính gia đình cho nữ chủ kinh doanh'];
const FOOT = [
  'Những con số và câu chuyện trong thư là trải nghiệm của riêng Ngoan hoặc của từng người tham gia, không phải lời hứa chị sẽ có kết quả giống vậy.',
  'Nội dung trong thư là chia sẻ cá nhân, không phải tư vấn tài chính, pháp lý hay tâm lý. Ngoan không giới thiệu sản phẩm đầu tư và không hứa lợi suất.',
];

const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]));
const P = 'margin:0 0 16px;font-size:16px;line-height:1.65;color:#222';
const S = 'margin:0 0 10px;font-size:12.5px;line-height:1.55;color:#777';

function givenName(name){ const p = String(name || '').trim().split(/\s+/); return p.length ? p[p.length - 1] : ''; }

function render(day, name, unsubUrl){
  const e = EMAILS[day];
  const hi = name ? `Chào chị ${esc(name)},` : 'Chào chị,';
  const body = e.body.map(b => Array.isArray(b)
    ? `<p style="${P}">${esc(b[0])}<a href="${b[2]}" style="color:#1F5FA8;text-decoration:underline">${esc(b[1])}</a></p>`
    : `<p style="${P}">${b}</p>`).join('');
  return `<div style="display:none;max-height:0;overflow:hidden">${esc(e.preview)}</div>
<div style="max-width:560px;margin:0 auto;padding:8px 4px;font-family:-apple-system,Segoe UI,Arial,sans-serif">
<p style="${P}">${hi}</p>${body}
<p style="${P}">Làm xong, chị báo “Xong Ngày ${day}” trong <a href="${ZALO}" style="color:#1F5FA8;text-decoration:underline">nhóm Zalo Trả Mình Trước</a> nha. Kẹt chỗ nào cứ hỏi trong nhóm.</p>
<p style="${P};margin-bottom:2px">${SIGN[0]}</p><p style="${P};margin-top:0">${SIGN[1]}</p>
<div style="margin-top:28px">${FOOT.map(f => `<p style="${S}">${f}</p>`).join('')}
<p style="${S}">Chị nhận thư này vì đã tham gia 7 Ngày Trả Mình Trước. Nếu thư không còn hợp với chị nữa, chị <a href="${unsubUrl}" style="color:#777">bấm hủy ở đây</a> nhé, không sao cả.</p></div></div>`;
}

const DAY = 86400000, VN = 7 * 3600000;
const vnDay = t => Math.floor((t + VN) / DAY);

export default async function handler(req, res){
  const q = req.query || {};
  if(q.preview){
    const d = Number(q.preview);
    if(!EMAILS[d]) return res.status(404).send('Không có thư này');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(`<title>${esc(EMAILS[d].subject)}</title><p style="font:13px Arial;color:#888">Tiêu đề: <b>${esc(EMAILS[d].subject)}</b></p>` + render(d, 'Hoa', '#'));
  }
  if(q.unsub){
    const p = verify(q.unsub);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    if(!p || !p.o) return res.status(400).send('Link hủy không hợp lệ.');
    const o = await readAt(pathFor('orders', p.o));
    if(o){ o.dripStop = true; await writeAt(pathFor('orders', p.o), o); }
    return res.status(200).send('<div style="font:17px/1.6 Arial;max-width:480px;margin:60px auto;padding:0 20px">Ngoan đã dừng gửi thư bài hằng ngày cho chị. Các bài vẫn nằm trong Góc Trả Mình Trước, chị vào học lúc nào cũng được.</div>');
  }

  const today = vnDay(Date.now());
  const orders = await listKind('orders');
  const out = [];
  // Một email chỉ nhận một chuỗi thư: tính theo đơn đã thanh toán sớm nhất của email đó.
  const first = new Map();
  for(const o of orders){
    if(!o || o.status !== 'paid' || !o.email || !o.paidAt) continue;
    if(o.courseId && o.courseId !== 'tra-minh-truoc') continue;
    const k = String(o.email).trim().toLowerCase();
    const cur = first.get(k);
    if(!cur || o.paidAt < cur.paidAt) first.set(k, o);
  }
  const stopped = new Set(orders.filter(o => o && o.dripStop && o.email).map(o => String(o.email).trim().toLowerCase()));
  for(const [k, o] of first){
    if(stopped.has(k)) continue;
    const day = today - vnDay(o.paidAt);
    if(day < 1 || day > 7) continue;
    o.drip = o.drip || [];
    if(o.drip.includes(day)) continue;
    const unsub = `${BASE}/api/drip?unsub=${encodeURIComponent(sign({ o: o.code }))}`;
    const r = await sendEmail(String(o.email).trim().toLowerCase(), EMAILS[day].subject, render(day, givenName(o.name), unsub));
    if(r.sent){ o.drip.push(day); await writeAt(pathFor('orders', o.code), o); }
    out.push({ code: o.code, day, sent: r.sent, reason: r.reason });
  }
  return res.status(200).json({ ok: true, today, results: out });
}
