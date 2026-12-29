import { Router } from 'express';
import { z } from 'zod';
import { ApiError, asyncHandler, parseInput, parseUuid } from '../lib/http.js';
import { mapProduct } from '../lib/mappers.js';
import { db, run } from '../lib/supabase.js';
import { currentUser, requireRole } from '../middleware/auth.js';

export const productsRouter = Router();

const accentSchema = z.enum(['cyan', 'blue', 'mint', 'violet', 'amber', 'rose']);
const categorySchema = z.enum(['Online Course', 'Recorded Course', 'Study Material', 'Books', 'Accessories', 'Digital Product']);

const productSchema = z.object({
  name: z.string().trim().min(2, 'Product name is required').max(120),
  category: categorySchema.default('Study Material'),
  price: z.number().min(0, 'Price cannot be negative').max(10000000),
  stock: z.number().int().min(0, 'Stock cannot be negative').max(1000000),
  sku: z.string().trim().min(2, 'SKU is required').max(40),
  accent: accentSchema.default('blue'),
  icon: z.string().trim().max(40).default('book'),
  description: z.string().trim().max(1000).default(''),
  isActive: z.boolean().optional(),
});

const stockSchema = z.object({
  mode: z.enum(['add', 'set']),
  quantity: z.number().int().min(0).max(1000000),
  note: z.string().trim().max(200).default(''),
});

productsRouter.get('/', asyncHandler(async (req, res) => {
  const user = currentUser(req);
  let query = db.from('products').select('*').order('created_at', { ascending: true });
  if (user.role === 'client') query = query.eq('is_active', true);
  const rows = await run<Record<string, any>[]>(query, 'List products');
  res.json(rows.map(mapProduct));
}));

productsRouter.post('/', requireRole('admin', 'accounts'), asyncHandler(async (req, res) => {
  const user = currentUser(req);
  const input = parseInput(productSchema, req.body);

  const product = await run<Record<string, any>>(
    db.from('products').insert({
      name: input.name,
      category: input.category,
      price: input.price,
      stock: input.stock,
      sku: input.sku.toUpperCase(),
      accent: input.accent,
      icon: input.icon,
      description: input.description,
      is_active: input.isActive ?? true,
      created_by: user.id,
    }).select('*').single(),
    'Create product',
  );

  if (input.stock > 0) {
    await run(db.from('stock_movements').insert({
      product_id: product.id,
      delta: input.stock,
      reason: 'restock',
      note: 'Opening stock',
      created_by: user.id,
    }), 'Log stock movement');
  }

  await run(db.rpc('record_activity', {
    p_type: 'inventory',
    p_title: `New product added: ${product.name}`,
    p_meta: `${product.category} · ${product.stock} units in stock`,
    p_actor: user.id,
  }), 'Log activity');

  res.status(201).json(mapProduct(product));
}));

productsRouter.patch('/:id', requireRole('admin', 'accounts'), asyncHandler(async (req, res) => {
  const user = currentUser(req);
  const id = parseUuid(req.params.id, 'product id');
  const input = parseInput(productSchema.partial(), req.body);
  const existingRows = await run<Record<string, any>[]>(db.from('products').select('*').eq('id', id).limit(1), 'Load product');
  if (!existingRows[0]) throw new ApiError(404, 'Product not found');
  const previousStock = existingRows[0].stock as number;
  const patch: Record<string, unknown> = {};
  if (input.name !== undefined) patch.name = input.name;
  if (input.category !== undefined) patch.category = input.category;
  if (input.price !== undefined) patch.price = input.price;
  if (input.stock !== undefined) patch.stock = input.stock;
  if (input.sku !== undefined) patch.sku = input.sku.toUpperCase();
  if (input.accent !== undefined) patch.accent = input.accent;
  if (input.icon !== undefined) patch.icon = input.icon;
  if (input.description !== undefined) patch.description = input.description;
  if (input.isActive !== undefined) patch.is_active = input.isActive;

  const rows = await run<Record<string, any>[]>(
    db.from('products').update(patch).eq('id', id).select('*'),
    'Update product',
  );
  if (!rows[0]) throw new ApiError(404, 'Product not found');

  const nextStock = rows[0].stock as number;
  if (input.stock !== undefined && nextStock !== previousStock) {
    await run(db.from('stock_movements').insert({
      product_id: id,
      delta: nextStock - previousStock,
      reason: 'adjustment',
      note: 'Stock changed while editing the product',
      created_by: user.id,
    }), 'Log stock movement');
  }

  res.json(mapProduct(rows[0]));
}));

productsRouter.delete('/:id', requireRole('admin'), asyncHandler(async (req, res) => {
  const id = parseUuid(req.params.id, 'product id');
  const rows = await run<Record<string, any>[]>(db.from('products').delete().eq('id', id).select('id'), 'Delete product');
  if (!rows[0]) throw new ApiError(404, 'Product not found');
  res.status(204).end();
}));

productsRouter.post('/:id/stock', requireRole('admin', 'accounts'), asyncHandler(async (req, res) => {
  const id = parseUuid(req.params.id, 'product id');
  const input = parseInput(stockSchema, req.body);

  const product = await run<Record<string, any>>(
    db.rpc('api_adjust_stock', {
      p_product_id: id,
      p_mode: input.mode,
      p_quantity: input.quantity,
      p_note: input.note,
      p_actor: currentUser(req).id,
    }),
    'Adjust stock',
  );

  res.json(mapProduct(product));
}));
