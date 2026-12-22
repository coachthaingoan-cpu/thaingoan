// Trang thanh toán hỏi mỗi vài giây: đơn này đã nhận đủ tiền chưa.
import { pathFor, readAt } from '../lib/store.js';

export default async function handler(req, res){
  res.setHeader('Cache-Control', 'no-store');
  const code = String((req.query && req.query.code) || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if(!code) return res.status(400).json({ status:'error' });
  const order = await readAt(pathFor('orders', code));
  if(!order) return res.status(200).json({ status:'notfound' });
  if(order.status === 'paid') return res.status(200).json({ status:'paid', bump_ids: order.bump_ids || [] });
  if(order.got > 0) return res.status(200).json({ status:'partial', got: order.got, need: order.amount });
  return res.status(200).json({ status:'pending' });
}
