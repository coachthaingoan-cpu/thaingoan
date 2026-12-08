// Ghi đơn đã thanh toán vào Google Sheet (qua Apps Script) ngay khi SePay báo tiền về.
// Trước đây chỉ trang thanh toán ghi sheet khi khách bấm "Tôi đã chuyển khoản";
// từ khi SePay tự xác nhận, trang chuyển đi trước khi khách kịp bấm nên đơn không vào sheet.
"use strict";

const DEFAULT_ENDPOINT = "https://script.google.com/macros/s/AKfycbzVv_4f-BZKnlcRw48q89jmtYKAjD6To7Qu_i4j21tG2KSu9RdLm1yz0vMdY--Nlb8pPw/exec";

function endpoint() {
  const v = process.env.SHEET_ENDPOINT;
  if (v === "off") return "";
  return v && v.trim() ? v.trim() : DEFAULT_ENDPOINT;
}

async function sendPaidOrder(row) {
  const url = endpoint();
  if (!url) return { skipped: "SHEET_ENDPOINT=off" };
  const f = new URLSearchParams();
  const put = (k, v) => f.append(k, v == null ? "" : String(v));
  put("source", "don-hang");
  put("fullname", row.name);
  put("zalo", row.phone);
  put("email", row.email);
  put("goi", row.items);
  put("so_tien", row.received || row.amount);
  put("noi_dung_ck", row.code);
  put("trang", "sepay-webhook");
  // Apps Script (bản 7, 01/12/2026) giữ trang_thai do máy chủ gửi; đơn thiếu trang_thai mới thành "Chờ xác nhận".
  put("trang_thai", "Đã thanh toán");
  put("xac_nhan_tien", "Đã nhận tiền (SePay)");
  put("nguon", row.source || "truc-tiep");
  put("chien_dich", row.campaign);
  put("mau_quang_cao", row.ad);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    // Apps Script chạy doPost ngay ở yêu cầu đầu tiên rồi trả 302; không cần theo redirect.
    const r = await fetch(url, { method: "POST", body: f, redirect: "manual", signal: ctrl.signal });
    return { ok: r.status < 400, status: r.status };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e) };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { sendPaidOrder, endpoint };
