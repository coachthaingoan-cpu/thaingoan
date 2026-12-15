// POST /api/khao-sat : luu phieu dang ky tro chuyen khao sat (12/2026) vao bang vnc_leads (Supabase),
// funnel = "khao-sat-12-2026". Khong gan tag Kit, khong gui email workshop.
"use strict";
function body(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch (_) { return {}; } }
  return {};
}
const t = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const list = (x) => (Array.isArray(x) ? x : [x]).filter(Boolean).map((v) => t(v, 80)).slice(0, 10).join(", ");
function phone(p) {
  let s = String(p == null ? "" : p).replace(/[^\d+]/g, "");
  if (s.startsWith("+84")) s = "0" + s.slice(3);
  else if (/^84\d{9}$/.test(s)) s = "0" + s.slice(2);
  return /^0\d{9}$/.test(s) ? s : "";
}

// Email bao cho chi Ngoan moi khi co phieu moi (gui bang Gmail cua chi qua Apps Script, dung MAIL_TOKEN).
const NHAN = {
  so_nam: { "duoi-1-nam": "Dưới 1 năm", "1-3-nam": "1–3 năm", "3-5-nam": "3–5 năm", "tren-5-nam": "Trên 5 năm" },
  gia_dinh: { "doc-than": "Độc thân", "co-chong-chua-con": "Có chồng, chưa con", "co-chong-va-con": "Có chồng và con", "khac": "Hoàn cảnh khác" },
  doanh_thu: { "duoi-100tr": "Dưới 100 triệu", "100-300tr": "100–300 triệu", "300tr-1ty": "300 triệu–1 tỷ", "tren-1ty": "Trên 1 tỷ" },
  tien_ve_tay: { "duoi-30tr": "Dưới 30 triệu", "30-60tr": "30–60 triệu", "60-150tr": "60–150 triệu", "tren-150tr": "Trên 150 triệu", "chua-tinh-duoc": "Chưa tính được" },
  du_hang_thang: { "thuong-thieu": "Thường thiếu", "vua-du": "Vừa đủ", "du-khong-deu": "Có dư nhưng không đều", "du-deu-chua-biet": "Dư đều, chưa biết đưa đi đâu", "du-deu-co-ke-hoach": "Dư đều, đã có kế hoạch" },
  khi_nao: { "ngay-bay-gio": "Ngay bây giờ", "trong-3-thang": "Trong 3 tháng", "3-6-thang": "3–6 tháng", "chua-biet": "Chưa biết" },
};
const nhan = (k, v) => (v ? String(v).split(", ").map((x) => (NHAN[k] && NHAN[k][x]) || x).join(", ") : "—");
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function danhGia(x) {
  const ok = [], thieu = [];
  (["3-5-nam", "tren-5-nam"].includes(x.so_nam) ? ok : thieu).push("kinh doanh từ 3 năm");
  (["co-chong-chua-con", "co-chong-va-con"].includes(x.gia_dinh) ? ok : thieu).push("có gia đình");
  (["60-150tr", "tren-150tr"].includes(x.tien_ve_tay) ? ok : thieu).push("tiền về tay từ 60 triệu");
  (["du-khong-deu", "du-deu-chua-biet", "du-deu-co-ke-hoach"].includes(x.du_hang_thang) ? ok : thieu).push("có tiền dư");
  const muc = thieu.length === 0 ? "Ưu tiên 1" : thieu.length === 1 && ok.includes("có tiền dư") ? "Ưu tiên 2" : "Chưa đúng chân dung";
  return { muc, thieu };
}
async function baoChiNgoan(row) {
  const token = process.env.MAIL_TOKEN || "";
  const to = process.env.KHAO_SAT_NOTIFY || "";
  if (!token || !to) return;
  const x = row.extra, d = danhGia(x);
  const dong = (k, v) => `<tr><td style="padding:6px 10px;border-bottom:1px solid #eee;color:#4A5C61;vertical-align:top;white-space:nowrap">${k}</td><td style="padding:6px 10px;border-bottom:1px solid #eee">${esc(v) || "—"}</td></tr>`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#14262B;max-width:640px">
<p><b>${esc(d.muc)}</b>${d.thieu.length ? " · Chưa đạt: " + esc(d.thieu.join(", ")) : ""}</p>
<table style="border-collapse:collapse;width:100%">
${dong("Tên", row.name)}${dong("Zalo", row.phone)}${dong("Ngành", x.nganh)}${dong("Số năm", nhan("so_nam", x.so_nam))}${dong("Gia đình", nhan("gia_dinh", x.gia_dinh))}${dong("Thành phố", x.thanh_pho)}
${dong("Doanh thu/tháng", nhan("doanh_thu", x.doanh_thu))}${dong("Tiền về tay/tháng", nhan("tien_ve_tay", x.tien_ve_tay))}${dong("Sau chi tiêu nhà", nhan("du_hang_thang", x.du_hang_thang))}${dong("Tiền dư nằm ở", x.tien_du_o_dau)}
${dong("Vấn đề lớn nhất", x.van_de)}${dong("Đã thử", x.da_thu)}${dong("Hình dung 6–12 tháng", x.hinh_dung)}${dong("Điểm quan trọng", x.diem_quan_trong)}${dong("Muốn thay đổi", nhan("khi_nao", x.khi_nao))}${dong("Khung giờ", x.khung_gio)}${dong("Nguồn", row.source)}
</table>
<p style="margin-top:14px"><a href="https://zalo.me/${esc(row.phone)}">Mở Zalo ${esc(row.phone)}</a></p></div>`;
  const f = new URLSearchParams();
  f.append("action", "gui_email"); f.append("token", token); f.append("to", to);
  f.append("subject", `Phiếu khảo sát mới: ${row.name} · ${d.muc}`); f.append("html", html); f.append("loai", "khao-sat");
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 8000);
  try { await fetch(require("../lib/sheet").endpoint() || "https://script.google.com/macros/s/AKfycbzVv_4f-BZKnlcRw48q89jmtYKAjD6To7Qu_i4j21tG2KSu9RdLm1yz0vMdY--Nlb8pPw/exec", { method: "POST", body: f, redirect: "manual", signal: ctrl.signal }); }
  catch (e) { console.error("[khao-sat] gui email bao loi", e && e.message); }
  finally { clearTimeout(timer); }
}

const SCRIPT = () => require("../lib/sheet").endpoint();
async function post(f) {
  const url = SCRIPT(); if (!url) return;
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 8000);
  try { await fetch(url, { method: "POST", body: f, redirect: "manual", signal: ctrl.signal }); }
  catch (e) { console.error("[khao-sat] apps script loi", e && e.message); }
  finally { clearTimeout(timer); }
}
// Ghi 1 dong vao Google Sheet "Money Root - Dang ky" (cung Apps Script voi cac phieu khac), nguon "11-khao-sat".
async function ghiSheet(row) {
  const x = row.extra, f = new URLSearchParams();
  const put = (k, v) => f.append(k, v == null ? "" : String(v));
  put("source", "11-khao-sat"); put("fullname", row.name); put("zalo", row.phone); put("email", row.email || "");
  put("muc_uu_tien", danhGia(x).muc); put("nganh", x.nganh); put("so_nam", nhan("so_nam", x.so_nam));
  put("gia_dinh", nhan("gia_dinh", x.gia_dinh)); put("thanh_pho", x.thanh_pho); put("doanh_thu", nhan("doanh_thu", x.doanh_thu));
  put("tien_ve_tay", nhan("tien_ve_tay", x.tien_ve_tay)); put("sau_chi_tieu", nhan("du_hang_thang", x.du_hang_thang));
  put("tien_du_o_dau", x.tien_du_o_dau); put("van_de", x.van_de); put("da_thu", x.da_thu); put("hinh_dung", x.hinh_dung);
  put("diem_quan_trong", x.diem_quan_trong); put("khi_nao", nhan("khi_nao", x.khi_nao)); put("khung_gio", x.khung_gio);
  put("nguon", row.source || "truc-tiep"); put("chien_dich", row.campaign || "");
  await post(f);
}
// Thu xac nhan cho khach (neu khach de lai dia chi), gui qua Apps Script bang MAIL_TOKEN.
async function xacNhanKhach(row) {
  const token = process.env.MAIL_TOKEN || "";
  if (!token || !row.email) return;
  const p = (h) => `<p style="margin:0 0 14px">${h}</p>`;
  const ten = esc(String(row.name).trim().split(/\s+/).pop() || "chị");
  const uuTien = danhGia(row.extra).muc !== "Chưa đúng chân dung";
  const lich = `https://calendly.com/coachthaingoan/coachthaingoan?name=${encodeURIComponent(row.name)}&email=${encodeURIComponent(row.email)}`;
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#14262B;max-width:600px">
${p(`Chào chị ${ten},`)}
${p("Ngoan đã nhận phiếu đăng ký trò chuyện 1-1 của chị. Cảm ơn chị đã chia sẻ rất thật về chuyện tiền của nhà mình.")}
${uuTien
  ? p("Chị chọn giúp Ngoan một giờ trò chuyện (30 phút qua Zoom, chiều Thứ Tư, Thứ Năm hoặc Thứ Sáu, 15h–17h). Chọn xong, lịch và link Zoom gửi về email của chị:") +
    `<p style="margin:20px 0;text-align:center"><a href="${lich}" style="display:inline-block;padding:12px 22px;border-radius:6px;background:#2F8F5B;color:#ffffff;text-decoration:none;font-weight:600">Chọn giờ trò chuyện với Ngoan</a></p>`
  : p("Trong 24 giờ, trợ lý của Ngoan sẽ nhắn Zalo cho chị từ số <b>056 6503 999</b> để trao đổi tiếp.")}
${p("Trước buổi trò chuyện, chị làm giúp Ngoan bài Money Root Check (khoảng 4 phút). Trong 10 phút mentor, Ngoan sẽ đọc kết quả cùng chị và lên lộ trình cho nhà mình:")}
<p style="margin:20px 0;text-align:center"><a href="https://moneyroot.binhantaichinh.com/06-money-root-check.html?utm_source=email&utm_campaign=khao-sat" style="display:inline-block;padding:12px 22px;border-radius:6px;background:#0F2A33;color:#ffffff;text-decoration:none;font-weight:600">Làm Money Root Check</a></p>
${p("Cần đổi giờ hay hỏi gì, chị trả lời thư này hoặc nhắn Zalo 056 6503 999 nhé.")}
${p("Hẹn sớm được trò chuyện cùng chị,<br>Thái Ngoan")}</div>`;
  const f = new URLSearchParams();
  f.append("action", "gui_email"); f.append("token", token); f.append("to", row.email);
  f.append("subject", "Ngoan đã nhận phiếu của chị: hẹn chị buổi trò chuyện 1-1"); f.append("html", html); f.append("loai", "khao-sat-xac-nhan");
  await post(f);
}

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ ok: false });
  const b = body(req);
  if (b.website) return res.status(200).json({ ok: true });
  const name = t(b.name, 100);
  const zalo = phone(b.zalo);
  if (!name) return res.status(400).json({ ok: false, error: "Chị ghi tên giúp Ngoan nhé." });
  if (!zalo) return res.status(400).json({ ok: false, error: "Chị ghi số Zalo 10 số giúp Ngoan nhé." });
  if (t(b.van_de, 10).length < 3) return res.status(400).json({ ok: false, error: "Chị kể giúp Ngoan vấn đề lớn nhất nhé." });
  const url = (process.env.SUPABASE_URL || "").replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !key) return res.status(500).json({ ok: false, error: "Lưu chưa được, chị nhắn Zalo 056 6503 999 giúp Ngoan." });
  const em = t(b.email, 160).toLowerCase();
  const email = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em) ? em : null;
  const row = {
    funnel: "khao-sat-12-2026", type: "lead", name, phone: zalo, email,
    source: t(b.source, 80) || null, campaign: t(b.campaign, 120) || null,
    extra: {
      nganh: t(b.nganh, 120), so_nam: t(b.so_nam, 40), gia_dinh: t(b.gia_dinh, 60), thanh_pho: t(b.thanh_pho, 80),
      doanh_thu: t(b.doanh_thu, 40), tien_ve_tay: t(b.tien_ve_tay, 40), du_hang_thang: t(b.du_hang_thang, 60),
      tien_du_o_dau: list(b.tien_du_o_dau), van_de: t(b.van_de, 2000), da_thu: t(b.da_thu, 2000),
      hinh_dung: t(b.hinh_dung, 2000), diem_quan_trong: t(b.diem_quan_trong, 4), khi_nao: t(b.khi_nao, 40),
      khung_gio: list(b.khung_gio), ua: t(req.headers["user-agent"], 200),
    },
  };
  const h = { apikey: key, "Content-Type": "application/json", Prefer: "return=minimal" };
  if (key.startsWith("eyJ")) h.Authorization = "Bearer " + key;
  try {
    const r = await fetch(url + "/rest/v1/vnc_leads", { method: "POST", headers: h, body: JSON.stringify(row) });
    if (!r.ok) {
      console.error("[khao-sat] luu loi", r.status, (await r.text()).slice(0, 300));
      return res.status(500).json({ ok: false, error: "Lưu chưa được, chị thử lại giúp Ngoan." });
    }
  } catch (e) {
    console.error("[khao-sat]", e && e.message);
    return res.status(500).json({ ok: false, error: "Lưu chưa được, chị thử lại giúp Ngoan." });
  }
  await Promise.all([baoChiNgoan(row), ghiSheet(row), xacNhanKhach(row)]);
  const muc = danhGia(row.extra).muc;
  return res.status(200).json({ ok: true, lich: muc !== "Chưa đúng chân dung" });
};
