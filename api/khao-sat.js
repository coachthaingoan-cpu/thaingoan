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
  const row = {
    funnel: "khao-sat-12-2026", type: "lead", name, phone: zalo,
    source: t(b.source, 80) || null, campaign: t(b.campaign, 120) || null,
    extra: {
      nganh: t(b.nganh, 120), so_nam: t(b.so_nam, 40), gia_dinh: t(b.gia_dinh, 60), thanh_pho: t(b.thanh_pho, 80),
      doanh_thu: t(b.doanh_thu, 40), tien_ve_tay: t(b.tien_ve_tay, 40), du_hang_thang: t(b.du_hang_thang, 60),
      tien_du_o_dau: list(b.tien_du_o_dau), van_de: t(b.van_de, 2000), da_thu: t(b.da_thu, 2000),
      hinh_dung: t(b.hinh_dung, 2000), diem_quan_trong: t(b.diem_quan_trong, 4), khi_nao: t(b.khi_nao, 40),
      khung_gio: list(b.khung_gio), dong_y_ghi_am: t(b.dong_y_ghi_am, 10), ua: t(req.headers["user-agent"], 200),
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
  return res.status(200).json({ ok: true });
};
