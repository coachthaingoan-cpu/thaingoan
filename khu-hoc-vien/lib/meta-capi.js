// Gửi lượt Mua hàng thẳng từ máy chủ lên Meta (Conversions API) khi SePay xác nhận tiền về.
// event_id = mã đơn, trùng eventID mà trang thanh toán bắn từ trình duyệt, nên Meta gộp lại, không đếm hai lần.
// Cần biến môi trường META_CAPI_TOKEN (chị tạo trong Trình quản lý sự kiện, dán vào Vercel). Chưa có thì bỏ qua.
import crypto from 'crypto';
const sha = s => crypto.createHash('sha256').update(String(s)).digest('hex');
function normPhone(p){ let d = String(p || '').replace(/\D/g, ''); if(!d) return ''; if(d.startsWith('0')) d = '84' + d.slice(1); return d; }

export async function sendPurchase(o){
  const token = (process.env.META_CAPI_TOKEN || '').trim();
  if(!token) return { skipped: 'no-token' };
  const pixel = (process.env.META_PIXEL_ID || '2207963839391469').trim();
  const ud = {};
  const email = String(o.email || '').trim().toLowerCase();
  if(email) ud.em = [sha(email)];
  const ph = normPhone(o.phone); if(ph) ud.ph = [sha(ph)];
  const parts = String(o.name || '').trim().toLowerCase().normalize('NFC').split(/\s+/).filter(Boolean);
  if(parts.length){ ud.fn = [sha(parts[parts.length - 1])]; if(parts.length > 1) ud.ln = [sha(parts[0])]; }
  ud.country = [sha('vn')];
  ud.external_id = [sha(email || ph || o.code)];
  if(o.fbp) ud.fbp = o.fbp;
  if(o.fbc) ud.fbc = o.fbc;
  if(o.ip) ud.client_ip_address = o.ip;
  if(o.ua) ud.client_user_agent = o.ua;
  const body = { data: [{
    event_name: 'Purchase', event_time: Math.floor((o.paidAt || Date.now()) / 1000), event_id: o.code,
    action_source: 'website', event_source_url: 'https://hoc.binhantaichinh.com/tra-minh-truoc/thanh-toan.html',
    user_data: ud,
    custom_data: { value: Number(o.paidAmount || o.amount) || 0, currency: 'VND', content_name: '7 Ngày Trả Mình Trước', order_id: o.code }
  }] };
  if(process.env.META_TEST_EVENT_CODE) body.test_event_code = process.env.META_TEST_EVENT_CODE.trim();
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 6000);
  try{
    const r = await fetch(`https://graph.facebook.com/v21.0/${pixel}/events?access_token=${encodeURIComponent(token)}`, { method:'POST', headers:{ 'Content-Type':'application/json' }, body: JSON.stringify(body), signal: ctrl.signal });
    const txt = await r.text();
    return r.ok ? { ok: true } : { ok: false, error: txt.slice(0, 300) };
  }catch(e){ return { ok: false, error: String((e && e.message) || e) }; }
  finally{ clearTimeout(t); }
}
