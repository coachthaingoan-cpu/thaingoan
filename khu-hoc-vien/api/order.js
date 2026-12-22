// Called by the sales page to register a pending order before payment.
// Returns an order code to embed in the VietQR transfer memo. CORS-enabled (sales page is another origin).
import crypto from 'crypto';
import { lc, pathFor, writeAt } from '../lib/store.js';

export default async function handler(req, res){
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  if(req.method === 'OPTIONS') return res.status(200).end();
  if(req.method !== 'POST') return res.status(405).json({ ok:false });

  let body = req.body; if(typeof body === 'string'){ try{ body = JSON.parse(body); }catch(e){ body = {}; } } body = body || {};
  const email = lc(body.email);
  if(!email || email.indexOf('@') < 0) return res.status(400).json({ ok:false, error:'email' });

  const code = 'DH' + crypto.randomInt(100000, 1000000);
  const order = {
    code, email, name: body.name || '', phone: body.phone || '',
    courseId: body.courseId || '', amount: Number(body.amount) || 0,
    status: 'pending', createdAt: Date.now()
  };
  await writeAt(pathFor('orders', code), order);
  return res.status(200).json({ ok:true, code, memo: code });
}
