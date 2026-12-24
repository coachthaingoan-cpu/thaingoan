/* ===== CẤU HÌNH CHUNG: chỉ sửa ở đây ===== */
window.SITE = {
  PIXEL_ID: '1873158107039231',                                   // Meta Pixel ID, điền khi chạy quảng cáo
  PRODUCT: 'Bộ 7 Ngày Trả Mình Trước',
  PRICE_SALE: 299000,                              // giá ưu đãi
  PRICE_REGULAR: 399000,                           // giá thường, tự áp từ sau hạn
  SALE_END: '2026-12-31T23:59:59+07:00',           // hạn ưu đãi thật
  CHECKOUT: 'thanh-toan.html'
};
/* ========================================= */
document.documentElement.classList.add('js');
(function () {
  var S = window.SITE;
  S.onSale = function () { return Date.now() < new Date(S.SALE_END).getTime(); };
  S.price = function () { return S.onSale() ? S.PRICE_SALE : S.PRICE_REGULAR; };
  S.vnd = function (n) { return n.toLocaleString('vi-VN') + 'đ'; };
  S.k = function (n) { return Math.round(n / 1000) + 'k'; };

  // Pixel
  if (S.PIXEL_ID) {
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', S.PIXEL_ID); fbq('track', 'PageView');
  }
  S.track = function (ev, d, o) { try { if (window.fbq) fbq('track', ev, d || {}, o || {}); } catch (e) {} };

  // Giữ UTM qua các trang
  try {
    var q = new URLSearchParams(location.search), u = JSON.parse(localStorage.getItem('fs_utm') || '{}');
    ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','fbclid'].forEach(function (k) { if (q.get(k)) u[k] = q.get(k); });
    localStorage.setItem('fs_utm', JSON.stringify(u));
    S.utmQuery = function () { var p = new URLSearchParams(u); var s = p.toString(); return s ? '?' + s : ''; };
  } catch (e) { S.utmQuery = function () { return ''; }; }

  document.addEventListener('DOMContentLoaded', function () {
    // Giá theo hạn thật
    document.querySelectorAll('[data-price]').forEach(function (el) { el.textContent = el.dataset.price === 'k' ? S.k(S.price()) : S.vnd(S.price()); });
    document.querySelectorAll('[data-sale-only]').forEach(function (el) { el.hidden = !S.onSale(); });
    document.querySelectorAll('[data-after-sale]').forEach(function (el) { el.hidden = S.onSale(); });

    // Form đăng ký: lưu thông tin để trang thanh toán tự điền, rồi chuyển trang
    var okPhone = function (p) { return /^(0|\+?84)(3|5|7|8|9)\d{8}$/.test(String(p || '').replace(/[\s.]/g, '')); };
    var okEmail = function (m) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(m || '').trim()); };
    var buyer = {}; try { buyer = JSON.parse(localStorage.getItem('fs_buyer') || '{}'); } catch (e) {}
    var goCheckout = function () {
      S.track('InitiateCheckout', { value: S.price(), currency: 'VND', content_name: S.PRODUCT });
      var url = S.CHECKOUT + S.utmQuery();
      setTimeout(function () { location.href = url; }, 300);
    };
    document.querySelectorAll('form[data-lead]').forEach(function (f) {
      ['name', 'email', 'phone'].forEach(function (k) { if (buyer[k]) f.elements[k].value = buyer[k]; });
      f.addEventListener('submit', function (e) {
        e.preventDefault();
        var d = { name: f.elements.name.value.trim(), email: f.elements.email.value.trim(), phone: f.elements.phone.value.trim() };
        var bad = { name: d.name.length < 2, email: !okEmail(d.email), phone: !okPhone(d.phone) };
        Object.keys(bad).forEach(function (k) { f.elements[k].classList.toggle('bad', bad[k]); });
        var err = f.querySelector('.lead-err');
        if (bad.name || bad.email || bad.phone) { err.hidden = false; return; }
        err.hidden = true;
        try { localStorage.setItem('fs_buyer', JSON.stringify(d)); } catch (e2) {}
        S.track('Lead', { content_name: S.PRODUCT });
        goCheckout();
      });
    });
    // Nút mua khác: đã điền form thì sang thanh toán, chưa thì kéo lên form đầu trang
    document.querySelectorAll('[data-buy]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        var b = {}; try { b = JSON.parse(localStorage.getItem('fs_buyer') || '{}'); } catch (e3) {}
        var f = document.querySelector('form[data-lead]');
        if ((b.name && okEmail(b.email) && okPhone(b.phone)) || !f) return goCheckout();
        f.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTimeout(function () { f.elements.name.focus({ preventScroll: true }); }, 500);
      });
    });

    // Đồng hồ đếm ngược thật
    var cd = document.querySelectorAll('.cd');
    if (cd.length) {
      var end = new Date(S.SALE_END).getTime();
      var tick = function () {
        var d = Math.max(0, end - Date.now());
        if (d === 0) { document.querySelectorAll('.promo').forEach(function (p) { p.hidden = true; }); return; }
        var t = [Math.floor(d / 864e5), Math.floor(d / 36e5) % 24, Math.floor(d / 6e4) % 60, Math.floor(d / 1e3) % 60];
        var h = t[0] + ' ngày</span><span>' + String(t[1]).padStart(2, '0') + ' giờ</span><span>' + String(t[2]).padStart(2, '0') + ' phút</span><span>' + String(t[3]).padStart(2, '0') + ' giây';
        cd.forEach(function (c) { c.innerHTML = '<span>' + h + '</span>'; });
      };
      tick(); setInterval(tick, 1000);
    }

    // Hiện dần khi cuộn
    var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: .12 }) : null;
    document.querySelectorAll('.rv').forEach(function (el) { io ? io.observe(el) : el.classList.add('in'); });

    // Số tự đếm
    document.querySelectorAll('[data-count]').forEach(function (el) {
      var to = +el.dataset.count, run = function () {
        var t0 = performance.now();
        (function f(t) { var p = Math.min(1, (t - t0) / 1400), v = Math.round(to * (1 - Math.pow(1 - p, 3)));
          el.textContent = el.dataset.fmt === 'tr' ? v + ' triệu' : el.dataset.fmt === 'n' ? v.toLocaleString('vi-VN') : v.toLocaleString('vi-VN') + 'đ'; if (p < 1) requestAnimationFrame(f); })(t0);
      };
      if (!io) return run();
      var o = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { run(); o.disconnect(); } }, { threshold: .5 }); o.observe(el);
    });

    // Thanh tiến độ và nút dính
    var bar = document.querySelector('.progress'), st = document.querySelector('.sticky'), hero = document.querySelector('.hero');
    var onScroll = function () {
      var h = document.documentElement, p = h.scrollTop / (h.scrollHeight - h.clientHeight);
      if (bar) bar.style.width = (p * 100) + '%';
      if (st && hero) st.classList.toggle('on', h.scrollTop > hero.offsetHeight * .8 && p < .97);
    };
    addEventListener('scroll', onScroll, { passive: true }); onScroll();
  });
})();
/* Dải lời chứng: vuốt, tự chuyển mỗi 3 giây, dừng khi chạm, bấm để phóng to */
document.addEventListener('DOMContentLoaded', function () {
  var car = document.querySelector('.tcar'); if (!car) return;
  var tr = car.querySelector('.tcar-track'), figs = tr.querySelectorAll('figure'), dots = car.querySelectorAll('.tcar-dots i'), i = 0, hold = 0;
  var cur = function () { var c = tr.scrollLeft + tr.clientWidth / 2, best = 0, d = 1e9;
    figs.forEach(function (f, k) { var m = Math.abs(f.offsetLeft + f.offsetWidth / 2 - c); if (m < d) { d = m; best = k; } }); return best; };
  var mark = function () { i = cur(); dots.forEach(function (d, k) { d.classList.toggle('on', k === i); }); };
  var go = function (k) { var f = figs[k]; tr.scrollTo({ left: f.offsetLeft - (tr.clientWidth - f.offsetWidth) / 2, behavior: 'smooth' }); };
  tr.addEventListener('scroll', function () { clearTimeout(tr._t); tr._t = setTimeout(mark, 80); }, { passive: true });
  ['touchstart', 'pointerdown'].forEach(function (e) { tr.addEventListener(e, function () { hold = Date.now(); }, { passive: true }); });
  mark();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) setInterval(function () {
    if (Date.now() - hold < 6000 || document.hidden) return; go((cur() + 1) % figs.length); }, 3000);
  var lb = document.getElementById('lbx');
  if (lb) { figs.forEach(function (f) { f.addEventListener('click', function () { lb.querySelector('img').src = f.querySelector('img').src; lb.classList.add('on'); }); });
    lb.addEventListener('click', function () { lb.classList.remove('on'); }); }
});
