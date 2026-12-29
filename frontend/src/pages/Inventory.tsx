import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Boxes, Download, IndianRupee, Package, Plus, Search, SlidersHorizontal, TriangleAlert } from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import { Badge, EmptyState, Field, Modal, PageHeader, ProgressBar } from '../components/ui';
import { clamp, cx, downloadCSV, inr, LOW_STOCK_THRESHOLD } from '../lib/utils';

function RestockModal({
  open,
  onClose,
  initialProductId,
}: {
  open: boolean;
  onClose: () => void;
  initialProductId?: string;
}) {
  const { products, adjustStock, notify } = useCrm();
  const [productId, setProductId] = useState('');
  const [mode, setMode] = useState<'add' | 'set'>('add');
  const [quantity, setQuantity] = useState('10');

  useEffect(() => {
    if (!open) return;
    const lowStock = products.find((product) => product.stock <= LOW_STOCK_THRESHOLD);
    const preferred = initialProductId && products.some((product) => product.id === initialProductId) ? initialProductId : (lowStock?.id ?? products[0]?.id ?? '');
    setProductId(preferred);
    setMode('add');
    setQuantity('10');
  }, [open, initialProductId, products]);

  const selected = products.find((product) => product.id === productId);
  const qtyValue = Number(quantity);
  const projected = selected ? (mode === 'add' ? selected.stock + (Number.isFinite(qtyValue) ? qtyValue : 0) : qtyValue) : 0;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!selected || !Number.isFinite(qtyValue)) {
      notify('Choose a product and enter a valid quantity.', 'warning');
      return;
    }
    if (mode === 'add' && qtyValue <= 0) {
      notify('Add at least one unit to the stock.', 'warning');
      return;
    }
    if (mode === 'set' && qtyValue < 0) {
      notify('Stock cannot be negative.', 'warning');
      return;
    }
    if (await adjustStock(selected.id, mode, qtyValue)) {
      notify(`${selected.name} stock updated to ${Math.max(0, projected)} units.`);
      onClose();
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Adjust stock" description="Add a fresh delivery or set the exact shelf count after a physical check." size="md">
      {products.length === 0 ? (
        <p className="muted-copy">Add a product before adjusting stock.</p>
      ) : (
        <form className="form-grid" onSubmit={submit}>
          <Field label="Product" className="span-2">
            <select className="input" value={productId} onChange={(event) => setProductId(event.target.value)} required>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} · {product.stock} in stock
                </option>
              ))}
            </select>
          </Field>
          <Field label="Adjustment type">
            <select className="input" value={mode} onChange={(event) => setMode(event.target.value as 'add' | 'set')}>
              <option value="add">Add new stock</option>
              <option value="set">Set exact stock count</option>
            </select>
          </Field>
          <Field label={mode === 'add' ? 'Units to add' : 'New stock count'}>
            <input className="input" type="number" min={mode === 'add' ? 1 : 0} step={1} value={quantity} onChange={(event) => setQuantity(event.target.value)} required autoFocus />
          </Field>
          {selected && (
            <div className="order-summary span-2">
              <div>
                <span>Current stock</span>
                <strong>{selected.stock} units</strong>
              </div>
              <div>
                <span>After update</span>
                <strong className={projected <= LOW_STOCK_THRESHOLD ? 'text-warm' : 'text-mint'}>{Math.max(0, Math.round(projected || 0))} units</strong>
              </div>
            </div>
          )}
          <div className="form-actions span-2">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              <Boxes size={16} /> Update stock
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export function Inventory() {
  const { products, notify } = useCrm();
  const [modalOpen, setModalOpen] = useState(false);
  const [stockFor, setStockFor] = useState<string | undefined>(undefined);
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out' | 'healthy'>('all');
  const [categoryFilter, setCategoryFilter] = useState('All');

  const categories = useMemo(() => Array.from(new Set(products.map((product) => product.category))), [products]);
  const maxStock = Math.max(...products.map((product) => product.stock), 40);

  const summary = useMemo(() => {
    const units = products.reduce((total, product) => total + product.stock, 0);
    const value = products.reduce((total, product) => total + product.stock * product.price, 0);
    const low = products.filter((product) => product.stock > 0 && product.stock <= LOW_STOCK_THRESHOLD).length;
    const out = products.filter((product) => product.stock <= 0).length;
    return { skus: products.length, units, value, low, out };
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((product) => categoryFilter === 'All' || product.category === categoryFilter)
      .filter((product) => {
        if (stockFilter === 'low') return product.stock > 0 && product.stock <= LOW_STOCK_THRESHOLD;
        if (stockFilter === 'out') return product.stock <= 0;
        if (stockFilter === 'healthy') return product.stock > LOW_STOCK_THRESHOLD;
        return true;
      })
      .filter((product) => !q || product.name.toLowerCase().includes(q) || product.sku.toLowerCase().includes(q));
  }, [products, search, stockFilter, categoryFilter]);

  const openAdjust = (productId?: string) => {
    setStockFor(productId);
    setModalOpen(true);
  };

  const exportCsv = () => {
    const rows: Array<Array<string | number>> = [
      ['Product', 'SKU', 'Category', 'Unit price', 'Stock', 'Stock value', 'Status'],
      ...filtered.map((product) => [
        product.name,
        product.sku,
        product.category,
        product.price,
        product.stock,
        product.stock * product.price,
        product.stock <= 0 ? 'Out of stock' : product.stock <= LOW_STOCK_THRESHOLD ? 'Low stock' : 'In stock',
      ]),
    ];
    downloadCSV('stech-inventory.csv', rows);
    notify('Inventory snapshot exported as CSV.');
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Stock room"
        title="Inventory"
        subtitle="Stock levels and reorder status for every product."
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={exportCsv}>
              <Download size={16} /> Export stock
            </button>
            <button type="button" className="btn btn-primary" onClick={() => openAdjust()}>
              <Plus size={17} /> Adjust stock
            </button>
          </>
        }
      />

      <section className="card mini-strip" aria-label="Inventory summary">
        <div className="mini-strip-item mini-with-icon">
          <span className="mini-icon tone-cyan"><Package size={17} /></span>
          <div>
            <span className="mini-strip-label">Products tracked</span>
            <strong>{summary.skus}</strong>
          </div>
        </div>
        <div className="mini-strip-item mini-with-icon">
          <span className="mini-icon tone-violet"><Boxes size={17} /></span>
          <div>
            <span className="mini-strip-label">Units on hand</span>
            <strong>{summary.units}</strong>
          </div>
        </div>
        <div className="mini-strip-item mini-with-icon">
          <span className="mini-icon tone-mint"><IndianRupee size={17} /></span>
          <div>
            <span className="mini-strip-label">Stock value</span>
            <strong>{inr(summary.value)}</strong>
          </div>
        </div>
        <div className="mini-strip-item mini-with-icon">
          <span className="mini-icon tone-amber"><TriangleAlert size={17} /></span>
          <div>
            <span className="mini-strip-label">Needs attention</span>
            <strong className={summary.low || summary.out ? 'text-warm' : 'text-mint'}>{summary.low + summary.out}</strong>
            <span className="mini-strip-sub">{summary.low} low · {summary.out} out of stock</span>
          </div>
        </div>
      </section>

      <section className="card card-flush">
        <div className="list-toolbar">
          <div className="list-tools inventory-tools">
            <div className="filter-input">
              <Search size={15} />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search product or SKU" aria-label="Search inventory" />
            </div>
            <select className="input compact-select" value={stockFilter} onChange={(event) => setStockFilter(event.target.value as typeof stockFilter)} aria-label="Filter stock status">
              <option value="all">All stock states</option>
              <option value="low">Low stock</option>
              <option value="out">Out of stock</option>
              <option value="healthy">Healthy stock</option>
            </select>
            <select className="input compact-select" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} aria-label="Filter by category">
              <option value="All">All categories</option>
              {categories.map((category) => (
                <option key={category}>{category}</option>
              ))}
            </select>
            <span className="toolbar-count">{filtered.length} of {products.length} products</span>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<Boxes size={22} />}
            title="No stock matches this view"
            description="Try a different stock state or category, or publish a new product to the catalogue."
            action={
              <button type="button" className="btn btn-secondary" onClick={() => { setStockFilter('all'); setCategoryFilter('All'); setSearch(''); }}>
                Clear filters
              </button>
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table inventory-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Unit price</th>
                  <th>Stock level</th>
                  <th>Stock value</th>
                  <th>Status</th>
                  <th className="align-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((product) => {
                  const isOut = product.stock <= 0;
                  const isLow = product.stock > 0 && product.stock <= LOW_STOCK_THRESHOLD;
                  const tone = isOut ? 'danger' : isLow ? 'warning' : 'success';
                  const barTone = isOut ? 'rose' : isLow ? 'amber' : 'mint';
                  return (
                    <tr key={product.id}>
                      <td>
                        <div className="person-cell">
                          <span className={cx('inventory-glyph', `tone-${product.accent}`)}>
                            <Package size={16} />
                          </span>
                          <div>
                            <strong>{product.name}</strong>
                            <span>{product.sku}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="cell-main">{product.category}</span>
                      </td>
                      <td>
                        <span className="cell-main">{inr(product.price)}</span>
                      </td>
                      <td>
                        <div className="stock-cell">
                          <div className="stock-cell-top">
                            <strong>{product.stock} units</strong>
                            <span className={isOut || isLow ? 'text-warm' : 'muted'}>{isOut ? '0%' : `${clamp(Math.round((product.stock / maxStock) * 100), 0, 100)}%`}</span>
                          </div>
                          <ProgressBar value={(product.stock / maxStock) * 100} tone={barTone} />
                        </div>
                      </td>
                      <td>
                        <strong className="amount-cell">{inr(product.stock * product.price)}</strong>
                      </td>
                      <td>
                        <Badge tone={tone} dot>
                          {isOut ? 'Out of stock' : isLow ? 'Low stock' : 'In stock'}
                        </Badge>
                      </td>
                      <td className="align-right">
                        <button type="button" className="btn btn-small btn-soft" onClick={() => openAdjust(product.id)}>
                          <SlidersHorizontal size={14} /> Adjust
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <RestockModal open={modalOpen} onClose={() => setModalOpen(false)} initialProductId={stockFor} />
    </div>
  );
}
