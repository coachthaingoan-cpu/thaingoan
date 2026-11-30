/* Nguồn đăng ký: ghi nhớ khách đến từ đâu (quảng cáo nào) để gửi kèm vào Google Sheet.
   - Có utm trên link (link quảng cáo): lấy utm_source / utm_campaign / utm_content.
   - Không có utm: đoán theo trang trước đó (facebook, zalo, google...) hoặc "truc-tiep".
   Nhớ 30 ngày trên máy khách, nên khách bấm quảng cáo hôm nay, mai quay lại đăng ký vẫn ra đúng quảng cáo.
   Dùng: window.mrNguon() -> { nguon, chien_dich, mau_quang_cao } */
(function () {
  if (window.mrNguon) return;
  var KEY = 'mr_nguon', DAYS = 30;
  function read() {
    try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o && o.t && Date.now() - o.t < DAYS * 864e5) return o; } catch (x) {}
    try { var s = JSON.parse(sessionStorage.getItem('mr_utm') || 'null'); if (s && s.source) return { nguon: s.source, chien_dich: s.campaign || '', mau_quang_cao: s.ad || '', t: Date.now() }; } catch (x) {}
    return null;
  }
  function save(o) { o.t = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (x) {} }
  function fromRef() {
    var r = '';
    try { r = document.referrer ? new URL(document.referrer).hostname.replace(/^www\.|^m\.|^l\.|^lm\./, '') : ''; } catch (x) {}
    if (!r || r === location.hostname) return '';
    if (/facebook|fb\.|messenger/.test(r)) return 'facebook (không có mã quảng cáo)';
    if (/instagram/.test(r)) return 'instagram (không có mã quảng cáo)';
    if (/zalo/.test(r)) return 'zalo';
    if (/google/.test(r)) return 'google';
    if (/youtube/.test(r)) return 'youtube';
    if (/tiktok/.test(r)) return 'tiktok';
    return r;
  }
  try {
    var q = new URLSearchParams(location.search);
    if (q.get('utm_source')) {
      save({ nguon: q.get('utm_source'), chien_dich: (q.get('utm_campaign') || '').replace(/\+/g, ' '), mau_quang_cao: q.get('utm_content') || '' });
    } else if (!read()) {
      var g = fromRef();
      if (g) save({ nguon: g, chien_dich: '', mau_quang_cao: '' });
    }
  } catch (x) {}
  window.mrNguon = function () {
    var o = read();
    return { nguon: (o && o.nguon) || 'truc-tiep', chien_dich: (o && o.chien_dich) || '', mau_quang_cao: (o && o.mau_quang_cao) || '' };
  };
})();
