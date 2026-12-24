// Ghi 1 dòng vào Google Sheet "Money Root - Dang ky" qua Apps Script đã có của chị.
// Apps Script tạo tab theo tên trong trường "source" và tự thêm cột theo tên trường.
const DEFAULT = 'https://script.google.com/macros/s/AKfycbzVv_4f-BZKnlcRw48q89jmtYKAjD6To7Qu_i4j21tG2KSu9RdLm1yz0vMdY--Nlb8pPw/exec';
const vnd = n => (Number(n) || 0).toLocaleString('vi-VN');
const pkg = o => ['7 Ngày Trả Mình Trước'].concat(o.bumps || []).join(' + ');

export async function sheetRow(source, o, extra = {}, ms = 8000){
  const url = (process.env.SHEET_ENDPOINT || DEFAULT).trim();
  if(!url || url === 'off') return { skipped: 'off' };
  const u = o.utm || {};
  const f = new URLSearchParams();
  const put = (k, v) => f.append(k, v == null ? '' : String(v));
  put('source', source);
  put('ma_don', o.code); put('fullname', o.name); put('zalo', o.phone); put('email', o.email);
  put('goi', pkg(o)); put('so_tien', vnd(o.amount));
  for(const [k, v] of Object.entries(extra)) put(k, v);
  put('nguon', u.utm_source || u.source || 'truc-tiep'); put('chien_dich', u.utm_campaign || u.campaign || ''); put('mau_quang_cao', u.utm_content || u.content || '');
  const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), ms);
  try{ const r = await fetch(url, { method:'POST', body: f, redirect:'manual', signal: ctrl.signal }); return { ok: r.status < 400, status: r.status }; }
  catch(e){ return { ok:false, error: String((e && e.message) || e) }; }
  finally{ clearTimeout(t); }
}
