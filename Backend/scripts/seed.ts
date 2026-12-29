import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { seedDemoData } from '../src/services/seed.js';

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in Backend/.env');
  process.exit(1);
}

const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? 'admin@stechcoaching.in').toLowerCase();
const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'Stech@2026';
const adminName = process.env.SEED_ADMIN_NAME ?? 'Shailesh Sharma';
const demoPassword = process.env.SEED_DEMO_PASSWORD ?? 'Stech@2026';

async function findUserByEmail(email: string) {
  let page = 1;
  while (page <= 10) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const match = data.users.find((user) => user.email?.toLowerCase() === email);
    if (match) return match;
    if (data.users.length < 200) return null;
    page += 1;
  }
  return null;
}

async function upsertAccount(
  email: string,
  password: string,
  fullName: string,
  role: 'admin' | 'counsellor' | 'accounts' | 'client',
  phone = '',
) {
  let user = await findUserByEmail(email);
  if (!user) {
    const { data, error } = await db.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (error) throw error;
    user = data.user;
    console.log(`  created ${role}: ${email}`);
  } else {
    console.log(`  exists  ${role}: ${email}`);
  }

  const { error: profileError } = await db
    .from('profiles')
    .upsert({ id: user.id, email, full_name: fullName, phone, role, is_active: true }, { onConflict: 'id' });
  if (profileError) throw profileError;
  return user;
}

try {
  console.log('Seeding demo dataset...');
  const admin = await upsertAccount(adminEmail, adminPassword, adminName, 'admin');
  await seedDemoData(admin.id);
  console.log('  demo courses, students, fees, products and orders inserted');

  console.log('Demo accounts for role testing:');
  await upsertAccount('counsellor@stechcoaching.in', demoPassword, 'Ankit Verma', 'counsellor');
  await upsertAccount('accounts@stechcoaching.in', demoPassword, 'Ritu Mehra', 'accounts');
  const client = await upsertAccount('student@stechcoaching.in', demoPassword, 'Priya Verma', 'client', '+91 98110 45231');

  // Link the client account to a demo student record so the portal shows course and fees.
  const { error: linkError } = await db
    .from('students')
    .update({ user_id: client.id, email: 'student@stechcoaching.in' })
    .eq('name', 'Priya Verma');
  if (linkError) throw linkError;

  console.log('\nDone. Sign in with:');
  console.log(`  admin      ${adminEmail} / ${adminPassword}`);
  console.log(`  counsellor counsellor@stechcoaching.in / ${demoPassword}`);
  console.log(`  accounts   accounts@stechcoaching.in / ${demoPassword}`);
  console.log(`  client     student@stechcoaching.in / ${demoPassword}`);
} catch (error) {
  console.error('Seed failed:', error.message ?? error);
  process.exit(1);
}
