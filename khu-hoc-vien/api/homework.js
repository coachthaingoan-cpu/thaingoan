// Nộp bài và chữa bài.
// Học viên (token): submit, mine. Chủ (mật khẩu quản trị): list, feedback.
// Mỗi bài nộp lưu ở hw/<hmac(email|lessonId)>.json, nộp lại thì ghi đè (giữ lời chữa cũ).
import { lc, pathFor, readAt, writeAt, listKind, readContent, verify, adminOk } from '../lib/store.js';
import { sendEmail } from '../lib/email.js';
import { put } from '@vercel/blob';
import crypto from 'crypto';

function cleanData(d){
  const out = {};
  if(!d || typeof d !== 'object') return out;
  Object.keys(d).slice(0, 40).forEach(k => {
    if(!/^[a-z0-9_]{1,20}$/i.test(k)) return;
    const v = String(d[k] == null ? '' : d[k]).slice(0, 2000);
    if(v) out[k] = v;
  });
  return out;
}
async function saveImages(email, imgs){
  const urls = [];
  for(const u of (Array.isArray(imgs) ? imgs.slice(0, 3) : [])){
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(u || ''));
    if(!m) continue;
    const buf = Buffer.from(m[1], 'base64');
    if(buf.length < 100 || buf.length > 2.5 * 1024 * 1024) continue;
    const h = crypto.createHash('sha256').update(email + Date.now() + Math.random()).digest('hex').slice(0, 24);
    try{ const r = await put(`hwimg/${h}.jpg`, buf, { access:'public', addRandomSuffix:true, contentType:'image/jpeg' }); urls.push(r.url); }catch(e){}
  }
  return urls;
}

const OWNER = () => (process.env.OWNER_EMAIL || process.env.REPLY_TO || 'coachthaingoan@gmail.com').trim();
const SITE = 'https://hoc.binhantaichinh.com/';
const MAX = 6000;

function esc(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c])); }
function nl(s){ return esc(s).replace(/\n/g, '<br>'); }
function findLesson(content, courseIds, lessonId){
  for(const c of ((content && content.courses) || [])){
    if(courseIds && !courseIds.includes(c.id)) continue;
    for(const m of (c.modules || [])) for(const l of (m.lessons || [])) if(l.id === lessonId) return { course: c, lesson: l };
  }
  return null;
}

export default async function handler(req, res){
  res.setHeader('Cache-Control', 'no-store');
  if(req.method !== 'POST') return res.status(405).json({ ok:false });
  let body = req.body; if(typeof body === 'string'){ try{ body = JSON.parse(body); }catch(e){ body = {}; } } body = body || {};
  const action = body.action;

  // ---------- học viên ----------
  if(action === 'submit' || action === 'mine'){
    const p = verify(body.token);
    if(!p) return res.status(401).json({ ok:false });
    const user = await readAt(pathFor('users', p.email));
    if(!user) return res.status(401).json({ ok:false });

    if(action === 'mine'){
      const all = await listKind('hw');
      const mine = all.filter(h => h.email === user.email).map(h => ({ lessonId:h.lessonId, text:h.text, data:h.data || {}, images:h.images || [], submittedAt:h.submittedAt, feedback:h.feedback || '', feedbackAt:h.feedbackAt || 0 }));
      return res.status(200).json({ ok:true, items: mine });
    }

    const text = String(body.text || '').trim().slice(0, MAX);
    const data = cleanData(body.data);
    const hasImg = Array.isArray(body.images) && body.images.length > 0;
    if(!text && !Object.keys(data).length && !hasImg) return res.status(400).json({ ok:false, error:'empty' });
    const content = await readContent();
    const found = findLesson(content, user.courses || [], String(body.lessonId || ''));
    if(!found) return res.status(403).json({ ok:false });
    const key = user.email + '|' + found.lesson.id;
    const old = await readAt(pathFor('hw', key));
    const newImgs = await saveImages(user.email, body.images);
    const images = ((old && old.images) || []).concat(newImgs).slice(-6);
    const rec = {
      email: user.email, name: user.name || '',
      courseId: found.course.id, courseTitle: found.course.title || '',
      lessonId: found.lesson.id, lessonTitle: found.lesson.title || '',
      text, data, images, submittedAt: Date.now(),
      feedback: old ? (old.feedback || '') : '', feedbackAt: old ? (old.feedbackAt || 0) : 0,
      resubmitted: !!old,
      status: 'new'
    };
    await writeAt(pathFor('hw', key), rec);
    try{
      await sendEmail(OWNER(), `Bài nộp ${old ? 'lại' : 'mới'} · ${rec.name || rec.email} · ${rec.lessonTitle}`,
        `<p><b>${esc(rec.name || rec.email)}</b> (${esc(rec.email)}) vừa ${old ? 'nộp lại' : 'nộp'} bài <b>${esc(rec.lessonTitle)}</b>.</p>
         <div style="border-left:3px solid #B8914A;padding:10px 14px;background:#faf6ee;margin:12px 0">${nl(text || '(bài nộp bằng ảnh)')}</div>${newImgs.length ? `<p>Kèm ${newImgs.length} ảnh: ${newImgs.map((u, i) => `<a href="${u}">ảnh ${i + 1}</a>`).join(', ')}</p>` : ''}
         <p><a href="${SITE}" style="display:inline-block;background:#B8914A;color:#fff;text-decoration:none;font-weight:700;padding:11px 20px;border-radius:10px">Mở trang quản trị để chữa bài</a></p>
         <p style="font-size:13px;color:#666">Vào trang, đăng nhập quản trị, chọn tab Bài nộp.</p>`);
    }catch(e){}
    return res.status(200).json({ ok:true, submittedAt: rec.submittedAt, images });
  }

  // ---------- chủ ----------
  if(!adminOk(body.password)) return res.status(401).json({ ok:false });

  if(action === 'list'){
    const all = await listKind('hw');
    all.sort((a, b) => (b.submittedAt || 0) - (a.submittedAt || 0));
    return res.status(200).json({ ok:true, items: all });
  }

  if(action === 'feedback'){
    const email = lc(body.email), lessonId = String(body.lessonId || '');
    const fb = String(body.feedback || '').trim().slice(0, MAX);
    if(!email || !lessonId || !fb) return res.status(400).json({ ok:false });
    const rec = await readAt(pathFor('hw', email + '|' + lessonId));
    if(!rec) return res.status(404).json({ ok:false });
    rec.feedback = fb; rec.feedbackAt = Date.now(); rec.status = 'done';
    await writeAt(pathFor('hw', email + '|' + lessonId), rec);
    let mailed = false;
    try{
      const r = await sendEmail(rec.email, `Ngoan đã chữa bài ${rec.lessonTitle} của chị`,
        `<p>Chào chị ${esc(rec.name || '')},</p><p>Ngoan đã xem bài <b>${esc(rec.lessonTitle)}</b> của chị. Lời chữa:</p>
         <div style="border-left:3px solid #B8914A;padding:10px 14px;background:#faf6ee;margin:12px 0">${nl(fb)}</div>
         <p>Chị xem lại cùng bài làm của mình ngay dưới video trong Góc Trả Mình Trước:</p>
         <p><a href="${SITE}" style="display:inline-block;background:#B8914A;color:#fff;text-decoration:none;font-weight:700;padding:11px 20px;border-radius:10px">Vào Góc Trả Mình Trước</a></p>
         <p>Ngoan · Bình An Tài Chính</p>`);
      mailed = !!(r && r.sent);
    }catch(e){}
    return res.status(200).json({ ok:true, mailed });
  }

  return res.status(400).json({ ok:false });
}
