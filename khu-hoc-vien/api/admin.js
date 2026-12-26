// Admin: manage students (enroll/unenroll/remove) and view orders. Password-gated.
import { lc, pathFor, readAt, writeAt, deleteAt, listKind, adminOk } from '../lib/store.js';

export default async function handler(req, res){
  res.setHeader('Cache-Control', 'no-store');
  if(req.method !== 'POST') return res.status(405).json({ ok:false });
  let body = req.body; if(typeof body === 'string'){ try{ body = JSON.parse(body); }catch(e){ body = {}; } } body = body || {};
  if(!adminOk(body.password)) return res.status(401).json({ ok:false });
  const action = body.action;

  if(action === 'list-users'){
    const users = await listKind('users');
    users.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    return res.status(200).json({ ok:true, users: users.map(u => { const { pwHash, pwSalt, ...rest } = u || {}; return Object.assign(rest, { hasPassword: !!pwHash }); }) });
  }
  if(action === 'enroll'){
    const email = lc(body.email);
    if(!email || email.indexOf('@') < 0) return res.status(400).json({ ok:false, error:'email' });
    let user = await readAt(pathFor('users', email)) || { email, name: body.name || '', courses: [], createdAt: Date.now() };
    if(body.name) user.name = body.name;
    const cid = body.courseId;
    if(cid && !(user.courses || []).includes(cid)) user.courses = (user.courses || []).concat([cid]);
    await writeAt(pathFor('users', email), user);
    return res.status(200).json({ ok:true, user });
  }
  if(action === 'unenroll'){
    const email = lc(body.email);
    const user = await readAt(pathFor('users', email));
    if(user){ user.courses = (user.courses || []).filter(c => c !== body.courseId); await writeAt(pathFor('users', email), user); }
    return res.status(200).json({ ok:true });
  }
  if(action === 'remove-user'){
    await deleteAt(pathFor('users', lc(body.email)));
    return res.status(200).json({ ok:true });
  }
  if(action === 'list-orders'){
    const orders = await listKind('orders');
    orders.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    return res.status(200).json({ ok:true, orders });
  }
  if(action === 'remove-order'){
    await deleteAt(pathFor('orders', String(body.code || '')));
    return res.status(200).json({ ok:true });
  }
  return res.status(400).json({ ok:false });
}
