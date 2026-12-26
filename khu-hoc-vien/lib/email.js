// Gửi email giao dịch (mã đăng nhập, chào mừng).
// GHI CHÚ: bản gốc của bộ công cụ VNC chỉ dùng Brevo. Bản này ưu tiên Resend
// (RESEND_API_KEY), nếu không có thì dùng Brevo (BREVO_API_KEY).
// Chưa có khoá nào: trả {sent:false} để trang hiện mã trên màn hình (chế độ thử).
// Nếu chép bản cập nhật mới của VNC về, nhớ giữ lại file này.

const FROM_EMAIL = () => (process.env.RESEND_FROM || process.env.BREVO_SENDER || 'thaingoan@binhantaichinh.com').trim();
const FROM_NAME = () => (process.env.SENDER_NAME || process.env.BREVO_SENDER_NAME || 'Thái Ngoan · Bình An Tài Chính').trim();
const REPLY_TO = () => (process.env.REPLY_TO || process.env.BREVO_REPLY_TO || 'coachthaingoan@gmail.com').trim();

async function viaResend(key, to, subject, html){
  const r = await fetch('https://api.resend.com/emails', {
    method:'POST',
    headers:{ 'Authorization':'Bearer ' + key, 'Content-Type':'application/json' },
    body: JSON.stringify({
      from: `${FROM_NAME()} <${FROM_EMAIL()}>`,
      to: [to],
      reply_to: REPLY_TO(),
      subject,
      html
    })
  });
  if(r.ok) return { sent:true };
  return { sent:false, reason:'resend-' + r.status };
}

async function viaBrevo(key, to, subject, html){
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method:'POST',
    headers:{ 'api-key':key, 'Content-Type':'application/json', 'accept':'application/json' },
    body: JSON.stringify({
      sender:{ email:FROM_EMAIL(), name:FROM_NAME() },
      replyTo:{ email:REPLY_TO(), name:'Thái Ngoan' },
      to:[{ email:to }],
      subject,
      htmlContent: html
    })
  });
  if(r.ok) return { sent:true };
  return { sent:false, reason:'brevo-' + r.status };
}

export async function sendEmail(to, subject, html){
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const brevoKey = (process.env.BREVO_API_KEY || '').trim();
  try{
    if(resendKey) return await viaResend(resendKey, to, subject, html);
    if(brevoKey) return await viaBrevo(brevoKey, to, subject, html);
    return { sent:false, reason:'not-configured' };
  }catch(e){ return { sent:false, reason:'error' }; }
}

// Hẹn giờ gửi qua Resend (scheduled_at), trả về id để có thể hủy khi khách đã thanh toán.
export async function scheduleEmail(to, subject, html, atISO){
  const key = (process.env.RESEND_API_KEY || '').trim();
  if(!key) return { sent:false, reason:'not-configured' };
  try{
    const r = await fetch('https://api.resend.com/emails', {
      method:'POST',
      headers:{ 'Authorization':'Bearer ' + key, 'Content-Type':'application/json' },
      body: JSON.stringify({ from: `${FROM_NAME()} <${FROM_EMAIL()}>`, to:[to], reply_to: REPLY_TO(), subject, html, scheduled_at: atISO })
    });
    const j = await r.json().catch(() => ({}));
    return r.ok ? { sent:true, id:j.id } : { sent:false, reason:'resend-' + r.status };
  }catch(e){ return { sent:false, reason:'error' }; }
}

export async function cancelEmail(id){
  const key = (process.env.RESEND_API_KEY || '').trim();
  if(!key || !id) return { ok:false };
  try{
    const r = await fetch('https://api.resend.com/emails/' + encodeURIComponent(id) + '/cancel', { method:'POST', headers:{ 'Authorization':'Bearer ' + key } });
    return { ok: r.ok, status: r.status };
  }catch(e){ return { ok:false }; }
}
