// POST /api/money-root-check : gui email ket qua Money Root Check cho khach (Gmail cua chi Ngoan qua Apps Script, MAIL_TOKEN)
// va luu vao bang vnc_leads (funnel "money-root-check"). Google Sheet van do trang tu ghi nhu cu.
"use strict";
function body(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") { try { return JSON.parse(req.body); } catch (_) { return {}; } }
  return {};
}
const t = (s, n) => String(s == null ? "" : s).replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const RES = {"R": {"name": "Reactive", "plain": "Tiền đang quyết thay chị", "who": "Tiền về đều, nhưng đi theo việc gấp nhất trước mắt: nhập hàng, trả nhà cung cấp, chuyện nhà, tin nóng. Chị làm nhiều mà không thấy tiền đâu, và kiếm thêm vẫn thấy chưa đủ.", "hear": "Chị không kém chuyện tiền. Chị đang lo cả việc kinh doanh lẫn gia đình mà chưa có bức tranh tiền rõ ràng. Tình hình tiền là thông tin, không phải khuyết điểm.", "cost": "Khi không có con số gốc, mỗi quyết định là một phản ứng. Năm này qua năm khác, doanh thu tăng mà tài sản ròng gần như đứng yên.", "actLbl": "Việc trong 7 ngày", "act": "Dành 15 phút liệt kê tài sản và khoản nợ, rồi viết ra một con số: tài sản ròng nhà mình hôm nay.", "next": "7-Day Money Reset (199.000đ): 7 ngày, mỗi ngày 10 phút, tách tiền kinh doanh khỏi tiền nhà và trả lương cho chính mình.", "go": "reset"}, "T": {"name": "Tangled", "plain": "Tiền có, nhưng rối gốc", "who": "Chị đã cố: có tài khoản riêng, có để dành, có tài sản. Nhưng tiền kinh doanh với tiền nhà vẫn lẫn, khoản lương cho chính mình lúc có lúc không, quyết khoản lớn thì vướng chồng, vướng bố mẹ, vướng ngại.", "hear": "Chị không thiếu kỷ luật. Chị thiếu ranh giới rõ giữa các dòng tiền và một thỏa thuận chung trong nhà. Gỡ được gốc thì phần còn lại nhẹ đi rất nhiều.", "cost": "Tiền đi vòng: rút từ kinh doanh cho nhà, rồi lại bù từ nhà cho kinh doanh. Cuối năm khó trả lời tài sản tăng bao nhiêu.", "actLbl": "Quyết định trong 7 ngày", "act": "Chọn một mức lương cố định cho chính mình và một ngày chuyển mỗi tháng. Viết ra, gửi cho chồng xem.", "next": "Money Root Workshop (299.000đ, {next}): cùng 80 triệu, hai cách chia, và chị làm phiếu Money Root với số của nhà mình.", "go": "ws"}, "O": {"name": "Rooted", "plain": "Đã có gốc, giờ cho tài sản lớn", "who": "Tiền kinh doanh và tiền nhà đã tách, chị trả mình trước, khoản lớn có quy tắc, vợ chồng cùng nhìn số. Ít người ở nhóm này.", "hear": "Gốc đã vững. Câu hỏi bây giờ không còn là giữ tiền, mà là đặt tiền vào đâu theo tỷ lệ nào, và hai vợ chồng cùng một kế hoạch 12 tháng.", "cost": "", "actLbl": "Kiểm tra trong 7 ngày", "act": "Tính tỷ lệ lợi nhuận tháng trước đã chuyển vào tài sản. Từ 20% trở lên là nền tốt; dưới 20% là chỗ đầu tiên cần chỉnh. (20% là tỷ lệ chuyển vào tài sản, không phải lợi suất.)", "next": "Money Root Workshop {next}; cuối buổi có phiếu ứng tuyển cho Rooted Plan Call 30 phút.", "go": "ws"}};
const FOOT = "Kết quả này là bức tranh hôm nay, không phải nhãn cố định. Mọi kết quả về tài sản phụ thuộc lợi nhuận kinh doanh và kỷ luật của từng gia đình.";
const SCRIPT = () => require("../lib/sheet").endpoint();

const SITE = "https://moneyroot.binhantaichinh.com/";
async function guiKetQua(p) {
  const token = process.env.MAIL_TOKEN || ""; const url = SCRIPT();
  if (!token || !url) { console.error("[mrc] thieu MAIL_TOKEN hoac Apps Script"); return false; }
  const x = RES[p.loai];
  const P = (s) => `<p style="margin:0 0 14px">${s}</p>`;
  const K = (s) => `<p style="margin:18px 0 6px;font-size:13px;letter-spacing:.06em;text-transform:uppercase;color:#8A6D2F;font-weight:700">${s}</p>`;
  const nut = x.go === "reset"
    ? { href: SITE + "07-7-day-money-reset.html?utm_source=email&utm_campaign=money-root-check", label: "Xem 7-Day Money Reset" }
    : { href: SITE + "01-workshop-money-root.html?utm_source=email&utm_campaign=money-root-check", label: "Giữ chỗ Money Root Workshop" };
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#14262B;max-width:600px">
${P(`Chào chị ${esc(p.ten)},`)}
${P("Cảm ơn chị đã làm Money Root Check. Đây là kết quả đầy đủ của chị:")}
<div style="background:#F4F1EA;border-radius:10px;padding:18px 20px;margin:6px 0 10px">
<p style="margin:0;font-size:13px;color:#5B6B70">Kết quả của chị${p.diem ? " · " + esc(p.diem) + " điểm" : ""}</p>
<p style="margin:4px 0 2px;font-size:26px;font-weight:700;color:#0F2A33">${esc(x.name)}</p>
<p style="margin:0;font-style:italic">${esc(x.plain)}</p></div>
${K("Nhận diện")}${P(esc(x.who))}
${K("Điều cần nghe")}${P(esc(x.hear))}
${x.cost ? K("Cái giá đang trả") + P(esc(x.cost)) : ""}
<div style="border-left:4px solid #2F8F5B;background:#EEF6F0;padding:12px 16px;margin:16px 0"><b>${esc(x.actLbl)}</b><br>${esc(x.act)}</div>
${K("Bước tiếp")}${P(esc(p.buoc_tiep || x.next.replace("{next}", "")))}
<p style="margin:20px 0;text-align:center"><a href="${nut.href}" style="display:inline-block;padding:12px 22px;border-radius:6px;background:#0F2A33;color:#ffffff;text-decoration:none;font-weight:600">${nut.label}</a></p>
<p style="margin:0 0 14px;font-size:13px;color:#5B6B70">${esc(FOOT)}</p>
${P("Có câu hỏi gì, chị trả lời thư này hoặc nhắn Zalo 056 6503 999 nhé.")}
${P("Thương chị,<br>Thái Ngoan")}</div>`;
  const f = new URLSearchParams();
  f.append("action", "gui_email"); f.append("token", token); f.append("to", p.email);
  f.append("subject", `Kết quả Money Root Check của chị: ${x.name}`); f.append("html", html); f.append("loai", "money-root-check");
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), 8000);
  try { await fetch(url, { method: "POST", body: f, redirect: "manual", signal: ctrl.signal }); return true; }
  catch (e) { console.error("[mrc] gui email loi", e && e.message); return false; }
  finally { clearTimeout(timer); }
}
async function luu(row) {
  const url = (process.env.SUPABASE_URL || "").replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
  if (!url || !key) return;
  const h = { apikey: key, "Content-Type": "application/json", Prefer: "return=minimal" };
  if (key.startsWith("eyJ")) h.Authorization = "Bearer " + key;
  try { const r = await fetch(url + "/rest/v1/vnc_leads", { method: "POST", headers: h, body: JSON.stringify(row) }); if (!r.ok) console.error("[mrc] luu loi", r.status); }
  catch (e) { console.error("[mrc]", e && e.message); }
}
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ ok: false });
  const b = body(req);
  const email = t(b.email, 160).toLowerCase();
  const loai = { Reactive: "R", Tangled: "T", Rooted: "O" }[t(b.ketqua, 20)] || (RES[b.loai] ? b.loai : "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !loai) return res.status(400).json({ ok: false });
  const p = { email, loai, ten: t(b.fullname, 60).split(" ").pop() || "chị", diem: t(b.diem, 10), buoc_tiep: t(b.buoc_tiep, 400) };
  const [gui] = await Promise.all([guiKetQua(p), luu({
    funnel: "money-root-check", type: "lead", name: t(b.fullname, 100), phone: t(b.zalo, 15) || null, email,
    source: t(b.nguon, 80) || null, campaign: t(b.chien_dich, 120) || null,
    extra: { ketqua: RES[loai].name, diem: p.diem, traloi: t(b.traloi, 60), doanhthu: t(b.doanhthu, 40) },
  })]);
  return res.status(200).json({ ok: true, email: gui });
};
