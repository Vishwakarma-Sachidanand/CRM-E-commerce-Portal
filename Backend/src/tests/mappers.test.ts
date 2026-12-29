import { describe, expect, it } from 'vitest';
import { buildAttendanceMap, mapOrder, mapSettings, mapUser } from '../lib/mappers.js';

describe('API mappers', () => {
  it('maps order rows to the client shape using the order code as id', () => {
    const order = mapOrder({
      id: '70000000-0000-4000-8000-000000000001',
      code: 'ST-1048',
      customer_name: 'Priya Verma',
      phone: '+91 98110 45231',
      customer_id: null,
      product_id: '40000000-0000-4000-8000-000000000001',
      item_name: 'Advanced Excel Course',
      qty: 1,
      unit_price: '4999.00',
      amount: '4999.00',
      status: 'Paid',
      payment_mode: 'UPI',
      ordered_on: '2026-12-28',
      created_at: '2026-12-28T10:00:00.000Z',
    });

    expect(order.id).toBe('ST-1048');
    expect(order.amount).toBe(4999);
    expect(order.unitPrice).toBe(4999);
    expect(order.status).toBe('Paid');
  });

  it('groups attendance rows by date and batch', () => {
    const map = buildAttendanceMap([
      { batch_id: 'b1', student_id: 's1', session_date: '2026-12-28', status: 'Present' },
      { batch_id: 'b1', student_id: 's2', session_date: '2026-12-28', status: 'Absent' },
      { batch_id: 'b2', student_id: 's3', session_date: '2026-12-27', status: 'Late' },
    ]);

    expect(map['2026-12-28|b1']).toEqual({ s1: 'Present', s2: 'Absent' });
    expect(map['2026-12-27|b2']).toEqual({ s3: 'Late' });
  });

  it('merges per-user preferences into settings', () => {
    const settings = mapSettings(
      {
        institute_name: 'STech AI Coaching Centre',
        institute_phone: '+91 99683 99778',
        address: 'Yamuna Vihar, Delhi',
        admin_name: 'Shailesh Sharma',
        admin_role: 'Administrator',
        email_notifications: true,
        payment_alerts: true,
        low_stock_alerts: true,
        weekly_digest: false,
        low_stock_threshold: 10,
      },
      { fullName: 'Anand', role: 'admin', preferences: { hiddenTabs: ['assistant'], sidebarCompact: true } },
    );

    expect(settings.instituteName).toBe('STech AI Coaching Centre');
    expect(settings.hiddenTabs).toEqual(['assistant']);
    expect(settings.sidebarCompact).toBe(true);
    expect(settings.signedInRole).toBe('admin');
  });

  it('maps profile rows and defaults preferences', () => {
    const user = mapUser({
      id: 'u1',
      full_name: 'Priya Verma',
      email: 'priya@example.com',
      phone: '',
      role: 'client',
      is_active: true,
      preferences: null,
      created_at: '2026-12-01T00:00:00.000Z',
    });
    expect(user.preferences).toEqual({ hiddenTabs: [], sidebarCompact: false });
    expect(user.role).toBe('client');
  });
});
