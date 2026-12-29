import { Router } from 'express';
import { z } from 'zod';
import { ApiError, asyncHandler, parseInput } from '../lib/http.js';
import { mapOrder } from '../lib/mappers.js';
import { db, run } from '../lib/supabase.js';
import { currentUser, requireRole } from '../middleware/auth.js';

export const ordersRouter = Router();

const orderSchema = z.object({
  productId: z.string().uuid('Select a product'),
  qty: z.number().int().min(1, 'Quantity must be at least 1').max(1000),
  paymentMode: z.enum(['UPI', 'Cash', 'Card', 'Bank Transfer']).default('UPI'),
  customer: z.string().trim().max(80).optional(),
  phone: z.string().trim().max(24).optional(),
});

const statusSchema = z.object({
  status: z.enum(['Paid', 'Processing', 'Shipped', 'Delivered', 'Cancelled']),
});

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function loadOrder(idOrCode: string) {
  const column = UUID_RE.test(idOrCode) ? 'id' : 'code';
  const rows = await run<Record<string, any>[]>(
    db.from('orders').select('*').eq(column, idOrCode).limit(1),
    'Load order',
  );
  if (!rows[0]) throw new ApiError(404, 'Order not found');
  return rows[0];
}

ordersRouter.get('/', asyncHandler(async (req, res) => {
  const user = currentUser(req);
  let query = db.from('orders').select('*').order('created_at', { ascending: false });
  if (user.role === 'client') query = query.eq('customer_id', user.id);
  const rows = await run<Record<string, any>[]>(query, 'List orders');
  res.json(rows.map(mapOrder));
}));

ordersRouter.get('/:id', asyncHandler(async (req, res) => {
  const user = currentUser(req);
  const order = await loadOrder(req.params.id);
  if (user.role === 'client' && order.customer_id !== user.id) {
    throw new ApiError(404, 'Order not found');
  }
  res.json(mapOrder(order));
}));

ordersRouter.post('/', asyncHandler(async (req, res) => {
  const user = currentUser(req);
  const input = parseInput(orderSchema, req.body);

  // Clients can only order for themselves, at their own name and phone.
  const isClient = user.role === 'client';
  const customerName = isClient ? user.fullName || user.email : (input.customer ?? '').trim();
  const phone = isClient ? (user.phone || input.phone || '').trim() : (input.phone ?? '').trim();

  if (!customerName) throw new ApiError(422, 'Customer name is required');
  if (phone.replace(/\D/g, '').length < 10) throw new ApiError(422, 'Enter a valid 10-digit phone number');

  const order = await run<Record<string, any>>(
    db.rpc('api_create_order', {
      p_customer_name: customerName,
      p_phone: phone,
      p_product_id: input.productId,
      p_qty: input.qty,
      p_payment_mode: input.paymentMode,
      p_customer_id: isClient ? user.id : null,
      p_actor: user.id,
    }),
    'Create order',
  );

  res.status(201).json(mapOrder(order));
}));

ordersRouter.patch('/:id/status', requireRole('admin', 'accounts'), asyncHandler(async (req, res) => {
  const input = parseInput(statusSchema, req.body);
  const existing = await loadOrder(req.params.id);

  const order = await run<Record<string, any>>(
    db.rpc('api_set_order_status', {
      p_order_id: existing.id,
      p_status: input.status,
      p_actor: currentUser(req).id,
    }),
    'Update order status',
  );

  res.json(mapOrder(order));
}));
