// Gửi 4 email xác nhận bằng Gmail của chị Ngoan (qua Google Apps Script), thay cho chuỗi email Kit
// sau khi Kit hết dùng thử (08/12/2026). Bật bằng biến môi trường MAIL_VIA_GMAIL=on và MAIL_TOKEN
// (trùng với MAIL_TOKEN trong Apps Script). Apps Script nhận action=gui_email và gọi MailApp.sendEmail.
"use strict";

const ZOOM1 = "https://us06web.zoom.us/j/84339120743?pwd=0MmidJkKoelbwHar4F9s830EzPqoFC.1";
const ZOOM2 = "https://us06web.zoom.us/j/84715944503?pwd=EyDzxZZSoNHCllVqOxsNkpYc5po0h7.1";
const ZALO_FREE = "https://zalo.me/g/5rj2pw3wbky4n6lxbcnw";
const ZALO_VIP = "https://zalo.me/g/zrbxfb8sursmu7rbqnvd";
const ZALO_HELP = "https://zalo.me/0914309986";
const SITE = "https://moneyroot.binhantaichinh.com";

function on() { return /^(1|on|true|yes)$/i.test(String(process.env.MAIL_VIA_GMAIL || "")); }
function endpoint() { const e = require("./sheet").endpoint(); return e || "https://script.google.com/macros/s/AKfycbzVv_4f-BZKnlcRw48q89jmtYKAjD6To7Qu_i4j21tG2KSu9RdLm1yz0vMdY--Nlb8pPw/exec"; }
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }
function given(full) { const p = String(full || "").trim().split(/\s+/); return p.length ? p[p.length - 1] : ""; }

const a = (href, text) => `<a href="${href}" style="color:#7A5C24;text-decoration:underline">${text}</a>`;
const btn = (href, text) => `<p style="margin:20px 0;text-align:center"><a href="${href}" style="display:inline-block;padding:12px 22px;border-radius:6px;background:#0F2A33;color:#ffffff;text-decoration:none;font-weight:600">${text}</a></p>`;
const p = (html) => `<p style="margin:0 0 14px">${html}</p>`;
const h3 = (t) => `<h3 style="margin:22px 0 8px;font-size:17px;color:#0F2A33">${t}</h3>`;
const ul = (items, ordered) => `<${ordered ? "ol" : "ul"} style="margin:0 0 14px;padding-left:22px">${items.map((i) => `<li style="margin:0 0 6px">${i}</li>`).join("")}</${ordered ? "ol" : "ul"}>`;
const reply = (lead, rest) => p(`<b>${lead}</b> ${rest}`);
function wrap(body) {
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#14262B;max-width:600px">${body}</div>`;
}

const T = {
  free(nm) {
    return {
      subject: "Chị ơi, chỗ buổi 1 tối Thứ Năm 10/12 đã giữ cho chị rồi",
      html: wrap([
        p(`Chào chị ${esc(nm)},`),
        p("Chúc mừng chị đã giữ chỗ thành công Money Root Workshop."),
        p("Ngoan biết tối nào các chị làm chủ cũng có việc của nhà, việc của con, nên 90 phút chị dành ra là quý lắm. Ngoan rất cảm kích về điều này!"),
        p("Dưới đây là thông tin Workshop:"),
        p("<b>Mình gặp nhau lúc:</b> 20h00 đến 21h30, Thứ Năm 10/12/2026, trên Zoom."),
        ul([`Link vào phòng: ${a(ZOOM1, "bấm vào đây")}`, "ID 843 3912 0743, mật khẩu 780573"]),
        h3("3 việc nhỏ chị làm giúp Ngoan"),
        ul([`Vào nhóm Zalo của buổi live: ${a(ZALO_FREE, "bấm vào đây")}. Mình nhắc lịch trong nhóm.`, "Nếu thư này lạc vào mục Quảng cáo hay Spam, chị kéo sang Hộp thư chính để hôm đó không lỡ thư nhắc.", "Đặt lời nhắc 20h00 ngày 10/12 trên điện thoại."], true),
        h3("Một con số chị nhẩm trước"),
        p("Tiền về tay chị tháng 11: tổng số chị rút ra từ việc kinh doanh để chi cho nhà và cho mình. Số tròn là đủ, không chắc thì ghi \"ước\". Số này chỉ nằm trên giấy của chị."),
        p("Ra về sau buổi 1, chị có con số trả mình trước đầu tiên cho tháng 12."),
        p(`Cần hỗ trợ, chị trả lời thư này hoặc nhắn Zalo ${a(ZALO_HELP, "0914 309 986")} nhé.`),
        reply("Một việc cuối, mất 5 giây: chị bấm Trả lời và gõ \"Đã nhận\" giúp Ngoan nhé.", "Nhờ 2 chữ này, thư nhắc link phòng các ngày sau sẽ về thẳng Hộp thư chính của chị, không lạc vào Spam."),
        p("Hẹn gặp chị tối Thứ Năm,<br>Thái Ngoan"),
        p(`<i>P.S. Tối Thứ Sáu 11/12 có buổi 2 dành cho vé VIP, làm ngay trên số của nhà mình. Chị muốn xem thêm thì ${a(SITE + "/01-workshop-money-root.html?free=1&utm_source=email&utm_campaign=f1", "bấm vào đây")}. Không nâng cấp, chị vẫn học trọn buổi 1.</i>`),
      ].join("")),
    };
  },
  ws(nm) {
    return {
      subject: "Chị ơi, vé VIP của chị đã xác nhận: hẹn chị tối 10/12 và 11/12",
      html: wrap([
        p(`Chào chị ${esc(nm)},`),
        p("Mình là Thái Ngoan đây. Mình đã nhận được tiền vé của chị, và vé VIP Money Root Workshop của chị đã được xác nhận, gồm cả 2 buổi."),
        p("Mình biết các chị làm chủ bận lắm, tối nào cũng có việc của nhà, việc của con. Nên cảm ơn chị đã chọn dành 2 buổi tối này cho tiền nhà mình."),
        p(`<b>Buổi 1:</b> 20h00 đến 21h30, Thứ Năm 10/12/2026. ${a(ZOOM1, "Link phòng buổi 1")} (ID 843 3912 0743, mật khẩu 780573).`),
        p(`<b>Buổi 2 (chỉ dành cho vé VIP):</b> 20h00 đến 21h30, Thứ Sáu 11/12/2026. ${a(ZOOM2, "Link phòng buổi 2")} (ID 847 1594 4503, mật khẩu 268559). Phòng buổi 2 khác phòng buổi 1 nhé chị.`),
        h3("3 việc nhỏ chị làm giúp Ngoan:"),
        ul([`Vào nhóm Zalo vé VIP: ${a(ZALO_VIP, "bấm vào đây")}. Mình nhắc lịch và gửi tài liệu trong nhóm.`, "Nếu thư này lạc vào mục Quảng cáo hay Spam, chị kéo nó sang Hộp thư chính, để hôm đó không lỡ link Zoom.", "Đặt lời nhắc 20h00 ngày 10/12 và 11/12 trên điện thoại."], true),
        h3("Nếu chị muốn chuẩn bị trước"),
        p("Trong buổi 2, chị sẽ làm phiếu với số của chính nhà mình. Chị nhẩm trước 2 con số là đủ, số tròn thôi:"),
        ul(["Tiền về tay chị tháng 11: khoản chị trả cho mình và lợi nhuận rút ra.", "Tháng vừa rồi số tiền đó đã đi đâu: chi gia đình, chi tận hưởng, cho vay, đổ lại vào hàng, không rõ đi đâu, phần vào tài sản."]),
        p("Không nhớ chính xác cũng không sao, chị ghi \"ước\". Số này là của riêng chị, không cần cho ai biết."),
        p("Trước buổi 2 mình gửi chị phiếu Money Root 5 bước, và sáng mỗi buổi mình gửi lại link phòng."),
        p(`Có gì chưa rõ, chị cứ trả lời thư này hoặc nhắn Zalo ${a(ZALO_HELP, "0914 309 986")} cho mình nhé.`),
        reply("Một việc cuối, mất 5 giây: chị bấm Trả lời và gõ \"Đã nhận\" giúp Ngoan nhé.", "Nhờ 2 chữ này, phiếu Money Root và thư nhắc link phòng sau sẽ về thẳng Hộp thư chính của chị, không lạc vào Spam."),
        p("Hẹn gặp chị tối 10/12,<br>Thái Ngoan"),
      ].join("")),
    };
  },
  vip(nm) {
    return {
      subject: "Chào chị, gói VIP Plus của chị đã sẵn sàng cho 10/12 và 11/12",
      html: wrap([
        p(`Chào chị ${esc(nm)},`),
        p("Mình đã nhận 200.000đ gói VIP Plus của chị. Cảm ơn chị nhiều nhé. Mình rất vui vì 2 buổi tối 10/12 và 11/12 sẽ có chị ngồi hàng ghế đầu."),
        h3("Những gì mình chuẩn bị riêng cho chị"),
        ul([
          `<b>Bảng tự tính phiếu Money Root:</b> chị chỉ cần nhập số tròn, bảng tự chia lại theo thứ tự trả và ra con số của nhà mình. Tháng sau chị mở lại để so. ${a(SITE + "/bang-tu-tinh-mr0812.html", "Mở bảng tại đây")}.`,
          `<b>Câu hỏi của chị được trả lời trước:</b> chị đang băn khoăn điều gì về tiền nhà mình, chị nhắn trước cho mình qua Zalo ${a(ZALO_HELP, "0914 309 986")} trước buổi 2. Phần hỏi đáp buổi 2, mình trả lời câu của chị trước.`,
          "<b>Bản ghi xem lại 60 ngày, có chia mốc:</b> lỡ đoạn nào, chị mở đúng đoạn đó xem lại. Mình gửi qua email trong 24 giờ sau mỗi buổi.",
        ], true),
        p(`<b>Nhóm Zalo VIP của mình:</b> ${a(ZALO_VIP, "chị bấm vào đây")}. Mình ghim sẵn bảng tự tính trong nhóm.`),
        p("Mình gặp nhau lúc 20h00 Thứ Năm 10/12 và Thứ Sáu 11/12/2026 trên Zoom. Sáng mỗi buổi mình gửi lại link vào phòng cho chị."),
        reply("Chị nhận được thư này thì bấm Trả lời, gõ \"Đã nhận\" giúp Ngoan nhé.", "Như vậy bản ghi và thư nhắc link phòng sau sẽ về thẳng Hộp thư chính, không lạc vào Spam."),
        p("Hẹn gặp chị,<br>Thái Ngoan"),
        p("<i>P.S. Nếu rảnh, trước buổi 2 chị thử nhập số tháng 11 vào bảng tự tính nhé. Vào buổi chị sẽ theo kịp nhẹ nhàng hơn nhiều.</i>"),
      ].join("")),
    };
  },
  kit(nm) {
    return {
      subject: "Money Date Kit của chị đây: 15 phút nói chuyện tiền với anh nhà",
      html: wrap([
        p(`Chào chị ${esc(nm)},`),
        p("Cảm ơn chị đã thêm Money Date Kit vào đơn. Mình gửi chị ngay đây:"),
        btn(SITE + "/tai-lieu/money-date-kit-mr0812.pdf", "Mở Money Date Kit"),
        p("Nhiều chị kể với mình: không phải không muốn nói chuyện tiền với chồng, mà là không biết mở lời sao cho khỏi lời qua tiếng lại. Kit này làm đúng việc đó: 15 phút, một trang số, một quyết định."),
        h3("Cách dùng trong 7 ngày sau buổi live"),
        ul(["Chọn 15 phút trong tuần, lúc hai vợ chồng đều thảnh thơi, con đã ngủ.", "Mở lời bằng 3 câu trong kịch bản. Chị sửa thành lời quen miệng của mình cũng được.", "Cùng điền bảng mẫu: tiền về, tiền đi, và một quyết định cho tháng sau."], true),
        p("Buổi đầu không cần hoàn hảo đâu chị. Chỉ cần hai vợ chồng cùng nhìn một con số là đã là một bước lớn rồi."),
        reply("Chị mở được file thì bấm Trả lời, gõ \"Đã nhận\" giúp Ngoan nhé.", "Ngoan yên tâm là Kit đã tới tay chị, và các thư sau sẽ về thẳng Hộp thư chính, không lạc vào Spam."),
        p("Hẹn gặp chị tối 10/12,<br>Thái Ngoan"),
      ].join("")),
    };
  },
};

async function send(kind, person) {
  if (!on()) return { skipped: "MAIL_VIA_GMAIL tắt" };
  const token = process.env.MAIL_TOKEN || "";
  if (!token) return { skipped: "chưa có MAIL_TOKEN" };
  const t = T[kind];
  if (!t || !person || !person.email) return { skipped: "không có mẫu hoặc email" };
  const nm = given(person.name) || "chị";
  const m = t(nm);
  const f = new URLSearchParams();
  f.append("action", "gui_email");
  f.append("token", token);
  f.append("to", person.email);
  f.append("subject", m.subject);
  f.append("html", m.html);
  f.append("loai", kind);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(endpoint(), { method: "POST", body: f, redirect: "manual", signal: ctrl.signal });
    return { ok: r.status < 400, status: r.status };
  } catch (e) {
    return { ok: false, error: String((e && e.message) || e) };
  } finally {
    clearTimeout(timer);
  }
}

// Loại email theo bump của đơn đã thanh toán: WS (vé VIP), VIP (VIP Plus), KIT (Money Date Kit).
function kindsForBumps(bumps) {
  const out = [];
  for (const b of bumps || []) {
    const k = String(b).toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (k === "WS") out.push("ws");
    else if (k === "VIP") out.push("vip");
    else if (k === "KIT") out.push("kit");
  }
  return Array.from(new Set(out));
}

module.exports = { on, send, kindsForBumps, templates: T };
