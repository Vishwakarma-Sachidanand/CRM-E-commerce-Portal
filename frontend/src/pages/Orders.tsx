import { useMemo, useState } from 'react';
import { Download, IndianRupee, Plus, Search, ShoppingBag, TrendingUp, Truck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCrm } from '../context/CrmContext';
import type { OrderStatus, PaymentMode } from '../types';
import { CreateOrderModal } from '../components/modals';
import { Avatar, Badge, EmptyState, PageHeader, SegmentedTabs } from '../components/ui';
import { cx, downloadCSV, formatDate, inr } from '../lib/utils';

const statusOptions: OrderStatus[] = ['Paid', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];
const modeTone: Record<PaymentMode, 'info' | 'warning' | 'violet' | 'success'> = {
  UPI: 'info',
  Cash: 'warning',
  Card: 'violet',
  'Bank Transfer': 'success',
};

export function Orders() {
  const { orders, updateOrderStatus, notify } = useCrm();
  const { user } = useAuth();
  const isClient = user?.role === 'client';
  const [modalOpen, setModalOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'All'>('All');
  const [search, setSearch] = useState('');

  const summary = useMemo(() => {
    const incomeOrders = orders.filter((order) => order.status !== 'Cancelled');
    const revenue = incomeOrders.reduce((total, order) => total + order.amount, 0);
    const inProgress = orders.filter((order) => ['Paid', 'Processing', 'Shipped'].includes(order.status)).length;
    return {
      count: orders.length,
      revenue,
      inProgress,
      average: incomeOrders.length ? revenue / incomeOrders.length : 0,
    };
  }, [orders]);

  const counts = useMemo(() => {
    const map = new Map<OrderStatus, number>();
    orders.forEach((order) => map.set(order.status, (map.get(order.status) ?? 0) + 1));
    return map;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders
      .filter((order) => statusFilter === 'All' || order.status === statusFilter)
      .filter((order) => !q || order.id.toLowerCase().includes(q) || order.customer.toLowerCase().includes(q) || order.item.toLowerCase().includes(q) || order.phone.includes(q))
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }, [orders, statusFilter, search]);

  const changeStatus = async (orderId: string, status: OrderStatus, customer: string) => {
    if (await updateOrderStatus(orderId, status)) {
      notify(`${orderId} for ${customer} moved to ${status}.`);
    }
  };

  const exportCsv = () => {
    const rows: Array<Array<string | number>> = [
      ['Order', 'Customer', 'Phone', 'Item', 'Qty', 'Amount', 'Payment', 'Date', 'Status'],
      ...filtered.map((order) => [order.id, order.customer, order.phone, order.item, order.qty, order.amount, order.paymentMode, order.date, order.status]),
    ];
    downloadCSV('stech-orders.csv', rows);
    notify('Order register exported as CSV.');
  };

  return (
    <div className="page">
      <PageHeader
        eyebrow="Commerce"
        title="Orders & sales"
        subtitle="Storefront orders with payment mode and fulfilment status."
        actions={
          <>
            <button type="button" className="btn btn-secondary" onClick={exportCsv}>
              <Download size={16} /> Export
            </button>
            {!isClient && (
              <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
                <Plus size={17} /> Create order
              </button>
            )}
          </>
        }
      />

      <section className="card mini-strip" aria-label="Order summary">
        <div className="mini-strip-item mini-with-icon">
          <span className="mini-icon tone-cyan"><ShoppingBag size={17} /></span>
          <div>
            <span className="mini-strip-label">Total orders</span>
            <strong>{summary.count}</strong>
          </div>
        </div>
        <div className="mini-strip-item mini-with-icon">
          <span className="mini-icon tone-mint"><IndianRupee size={17} /></span>
          <div>
            <span className="mini-strip-label">Order revenue</span>
            <strong>{inr(summary.revenue)}</strong>
          </div>
        </div>
        <div className="mini-strip-item mini-with-icon">
          <span className="mini-icon tone-amber"><Truck size={17} /></span>
          <div>
            <span className="mini-strip-label">In fulfilment</span>
            <strong>{summary.inProgress}</strong>
            <span className="mini-strip-sub">Paid, packing or on the way</span>
          </div>
        </div>
        <div className="mini-strip-item mini-with-icon">
          <span className="mini-icon tone-violet"><TrendingUp size={17} /></span>
          <div>
            <span className="mini-strip-label">Average order</span>
            <strong>{inr(summary.average)}</strong>
          </div>
        </div>
      </section>

      <section className="card card-flush">
        <div className="list-toolbar orders-toolbar">
          <SegmentedTabs
            ariaLabel="Filter orders by status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'All', label: 'All', count: orders.length },
              ...statusOptions.map((status) => ({ value: status, label: status, count: counts.get(status) ?? 0 })),
            ]}
          />
          <div className="list-tools">
            <div className="filter-input">
              <Search size={15} />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search orders" aria-label="Search orders" />
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag size={22} />}
            title="No orders in this view"
            description={isClient ? 'Orders you place from the storefront will appear here.' : 'Try another status or search term, or create a phone or walk-in order.'}
            action={isClient ? undefined : (
              <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
                <Plus size={16} /> Create order
              </button>
            )}
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table order-table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Customer</th>
                  <th>Item</th>
                  <th>Payment</th>
                  <th>Placed</th>
                  <th className="align-right">Amount</th>
                  <th>Fulfilment</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <span className="receipt-code">{order.id}</span>
                      <span className="cell-sub">Storefront</span>
                    </td>
                    <td>
                      <div className="person-cell">
                        <Avatar name={order.customer} size="sm" />
                        <div>
                          <strong>{order.customer}</strong>
                          <span>{order.phone}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="cell-main">{order.item}</span>
                      <span className="cell-sub">Qty {order.qty}</span>
                    </td>
                    <td>
                      <Badge tone={modeTone[order.paymentMode]}>{order.paymentMode}</Badge>
                    </td>
                    <td>
                      <span className="cell-main">{formatDate(order.date)}</span>
                    </td>
                    <td className="align-right">
                      <strong className="amount-cell">{inr(order.amount)}</strong>
                    </td>
                    <td>
                      {isClient ? (
                        <Badge tone={order.status === 'Cancelled' ? 'danger' : order.status === 'Delivered' ? 'success' : 'info'}>{order.status}</Badge>
                      ) : (
                        <select
                          className={cx('table-select order-status-select', `order-${order.status.toLowerCase()}`)}
                          value={order.status}
                          onChange={(event) => void changeStatus(order.id, event.target.value as OrderStatus, order.customer)}
                          aria-label={`Update order ${order.id}`}
                        >
                          {statusOptions.map((status) => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                        </select>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {!isClient && <CreateOrderModal open={modalOpen} onClose={() => setModalOpen(false)} />}
    </div>
  );
}
