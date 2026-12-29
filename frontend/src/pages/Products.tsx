import { useMemo, useState, type ReactNode } from 'react';
import {
  BarChart3,
  BookOpen,
  Code2,
  Database,
  FileText,
  Laptop,
  Package,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Table2,
} from 'lucide-react';
import { useCrm } from '../context/CrmContext';
import type { Product, ProductCategory } from '../types';
import { CreateOrderModal, ProductFormModal } from '../components/modals';
import { Badge, EmptyState, PageHeader } from '../components/ui';
import { cx, inr } from '../lib/utils';

const categoryOptions: Array<'All' | ProductCategory> = [
  'All',
  'Online Course',
  'Recorded Course',
  'Study Material',
  'Books',
  'Accessories',
  'Digital Product',
];

function productIcon(key: string): ReactNode {
  switch (key) {
    case 'table':
      return <Table2 size={42} />;
    case 'code':
      return <Code2 size={42} />;
    case 'book':
      return <BookOpen size={42} />;
    case 'database':
      return <Database size={42} />;
    case 'chart':
      return <BarChart3 size={42} />;
    case 'laptop':
      return <Laptop size={42} />;
    case 'file':
      return <FileText size={42} />;
    case 'spark':
      return <Sparkles size={42} />;
    default:
      return <Package size={42} />;
  }
}

function stockBadge(stock: number) {
  if (stock <= 0) return <Badge tone="danger" dot>Out of stock</Badge>;
  if (stock <= 15) return <Badge tone="warning" dot>Low stock · {stock} left</Badge>;
  return <Badge tone="success" dot>{stock} in stock</Badge>;
}

export function Products() {
  const { products } = useCrm();
  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [orderOpen, setOrderOpen] = useState(false);
  const [orderProductId, setOrderProductId] = useState<string | undefined>(undefined);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | ProductCategory>('All');
  const [sort, setSort] = useState<'featured' | 'price-low' | 'price-high' | 'stock-low'>('featured');

  const summary = useMemo(() => {
    const units = products.reduce((total, product) => total + product.stock, 0);
    const catalogueValue = products.reduce((total, product) => total + product.stock * product.price, 0);
    const lowStock = products.filter((product) => product.stock <= 15).length;
    return { count: products.length, units, catalogueValue, lowStock };
  }, [products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products
      .filter((product) => category === 'All' || product.category === category)
      .filter((product) => !q || product.name.toLowerCase().includes(q) || product.sku.toLowerCase().includes(q) || product.category.toLowerCase().includes(q));
    if (sort === 'price-low') return [...list].sort((a, b) => a.price - b.price);
    if (sort === 'price-high') return [...list].sort((a, b) => b.price - a.price);
    if (sort === 'stock-low') return [...list].sort((a, b) => a.stock - b.stock);
    return list;
  }, [products, search, category, sort]);

  const openCreate = () => {
    setEditingProduct(null);
    setFormOpen(true);
  };

  const openEdit = (product: Product) => {
    setEditingProduct(product);
    setFormOpen(true);
  };

  const openOrder = (productId: string) => {
    setOrderProductId(productId);
    setOrderOpen(true);
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Storefront catalogue"
        title="Products"
        subtitle="Courses, books, study material and kits available for sale."
        actions={
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <Plus size={17} /> Add product
          </button>
        }
      />

      <section className="card mini-strip" aria-label="Catalogue summary">
        <div className="mini-strip-item">
          <span className="mini-strip-label">Live products</span>
          <strong>{summary.count}</strong>
        </div>
        <div className="mini-strip-item">
          <span className="mini-strip-label">Units in stock</span>
          <strong>{summary.units}</strong>
        </div>
        <div className="mini-strip-item">
          <span className="mini-strip-label">Catalogue value</span>
          <strong>{inr(summary.catalogueValue)}</strong>
          <span className="mini-strip-sub">At current selling price</span>
        </div>
        <div className="mini-strip-item">
          <span className="mini-strip-label">Need restocking</span>
          <strong className={summary.lowStock ? 'text-warm' : 'text-mint'}>{summary.lowStock}</strong>
          <span className="mini-strip-sub">15 units or fewer</span>
        </div>
      </section>

      <section className="card product-toolbar">
        <div className="filter-input product-search">
          <Search size={15} />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search products or SKU" aria-label="Search products" />
        </div>
        <div className="product-toolbar-right">
          <select className="input compact-select" value={category} onChange={(event) => setCategory(event.target.value as 'All' | ProductCategory)} aria-label="Filter by category">
            {categoryOptions.map((option) => (
              <option key={option} value={option}>
                {option === 'All' ? 'All categories' : option}
              </option>
            ))}
          </select>
          <select className="input compact-select" value={sort} onChange={(event) => setSort(event.target.value as typeof sort)} aria-label="Sort products">
            <option value="featured">Featured order</option>
            <option value="price-low">Price: low to high</option>
            <option value="price-high">Price: high to low</option>
            <option value="stock-low">Stock: low first</option>
          </select>
          <span className="toolbar-count">{filtered.length} of {products.length}</span>
        </div>
      </section>

      {filtered.length === 0 ? (
        <section className="card">
          <EmptyState
            icon={<Package size={22} />}
            title="No products in this view"
            description="Clear the category or search filter, or publish a new product to the storefront."
            action={
              <button type="button" className="btn btn-primary" onClick={openCreate}>
                <Plus size={16} /> Add product
              </button>
            }
          />
        </section>
      ) : (
        <section className="product-grid">
          {filtered.map((product) => (
            <article className={cx('card product-card', `tone-${product.accent}`, product.stock <= 0 && 'is-sold-out')} key={product.id}>
              <div className={cx('product-art', `tone-${product.accent}`)}>
                <span className="product-art-icon">{productIcon(product.icon)}</span>
                <span className="product-art-category">{product.category}</span>
                <span className="product-art-sku">{product.sku}</span>
              </div>
              <div className="product-body">
                <div className="product-title-row">
                  <h3>{product.name}</h3>
                  <button type="button" className="icon-btn product-edit" onClick={() => openEdit(product)} aria-label={`Edit ${product.name}`}>
                    <Pencil size={15} />
                  </button>
                </div>
                <p>{product.description}</p>
                <div className="product-stock-row">{stockBadge(product.stock)}</div>
                <div className="product-foot">
                  <div className="product-price">
                    <span>Price</span>
                    <strong>{inr(product.price)}</strong>
                  </div>
                  <button
                    type="button"
                    className="btn btn-tonal btn-small"
                    onClick={() => openOrder(product.id)}
                    disabled={product.stock <= 0}
                    title={product.stock <= 0 ? 'Restock this product before creating an order' : 'Create an order for this product'}
                  >
                    <ShoppingBag size={14} /> Create order
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}

      <ProductFormModal open={formOpen} onClose={() => setFormOpen(false)} product={editingProduct} />
      <CreateOrderModal open={orderOpen} onClose={() => setOrderOpen(false)} initialProductId={orderProductId} />
    </div>
  );
}
