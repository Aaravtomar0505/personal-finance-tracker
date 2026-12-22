const bcrypt = require('bcryptjs');
const { query, connectDB } = require('../config/db');

const DEFAULT_CATEGORIES = [
  { name: 'Salary', type: 'income', color: '#10b981', icon: '💼' },
  { name: 'Freelance', type: 'income', color: '#06b6d4', icon: '💻' },
  { name: 'Investment', type: 'income', color: '#8b5cf6', icon: '📈' },
  { name: 'Food', type: 'expense', color: '#f97316', icon: '🍔' },
  { name: 'Transport', type: 'expense', color: '#3b82f6', icon: '🚌' },
  { name: 'Entertainment', type: 'expense', color: '#ec4899', icon: '🎬' },
  { name: 'Shopping', type: 'expense', color: '#eab308', icon: '🛍️' },
  { name: 'Bills', type: 'expense', color: '#ef4444', icon: '💡' },
  { name: 'Health', type: 'expense', color: '#14b8a6', icon: '🏥' },
  { name: 'Other', type: 'expense', color: '#64748b', icon: '📦' },
];

const DEMO_USERS = [
  {
    name: 'Admin User',
    email: 'admin@finance.com',
    password: 'Password@123',
    role: 'admin',
  },
  {
    name: 'Aarav Sharma',
    email: 'user@finance.com',
    password: 'Password@123',
    role: 'user',
  },
  {
    name: 'Guest Viewer',
    email: 'viewer@finance.com',
    password: 'Password@123',
    role: 'read-only',
  },
];

function formatDate(dateObj) {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, '0');
  const day = String(dateObj.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

async function seedCategories() {
  for (const cat of DEFAULT_CATEGORIES) {
    await query(
      `INSERT INTO categories (name, type, color, icon)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (name) DO NOTHING`,
      [cat.name, cat.type, cat.color, cat.icon]
    );
  }
  const result = await query('SELECT id, name, type FROM categories ORDER BY id ASC');
  return result.rows;
}

async function seedUsers() {
  const usersByEmail = {};
  for (const user of DEMO_USERS) {
    const existing = await query('SELECT id, email, role FROM users WHERE email = $1', [
      user.email,
    ]);
    if (existing.rows.length > 0) {
      usersByEmail[user.email] = existing.rows[0];
      continue;
    }
    const passwordHash = await bcrypt.hash(user.password, 10);
    const inserted = await query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING id, email, role`,
      [user.name, user.email, passwordHash, user.role]
    );
    usersByEmail[user.email] = inserted.rows[0];
  }
  return usersByEmail;
}

/**
 * Generates deterministic realistic transactions spanning the past 12 months
 * so charts, pagination, and virtual scrolling look rich immediately on first run.
 */
async function seedTransactions(usersByEmail, categories) {
  const countRes = await query('SELECT COUNT(*) AS cnt FROM transactions');
  if (Number(countRes.rows[0].cnt) > 0) {
    return;
  }

  const catMap = {};
  categories.forEach((c) => {
    catMap[c.name] = c.id;
  });

  const now = new Date();
  const templates = [
    { title: 'Monthly Salary', category: 'Salary', type: 'income', amount: 4200, day: 1 },
    { title: 'Freelance UI Fix', category: 'Freelance', type: 'income', amount: 650, day: 14 },
    { title: 'Apartment Rent & Bills', category: 'Bills', type: 'expense', amount: 1150, day: 3 },
    { title: 'Grocery Run', category: 'Food', type: 'expense', amount: 145, day: 6 },
    { title: 'Metro & Bus Pass', category: 'Transport', type: 'expense', amount: 65, day: 8 },
    { title: 'Movie Night & Snacks', category: 'Entertainment', type: 'expense', amount: 48, day: 11 },
    { title: 'Restaurant Dinner', category: 'Food', type: 'expense', amount: 72, day: 15 },
    { title: 'Online Clothes Order', category: 'Shopping', type: 'expense', amount: 120, day: 18 },
    { title: 'Pharmacy & Checkup', category: 'Health', type: 'expense', amount: 55, day: 21 },
    { title: 'Fuel / Ride Share', category: 'Transport', type: 'expense', amount: 88, day: 24 },
    { title: 'Electricity & Internet', category: 'Bills', type: 'expense', amount: 110, day: 26 },
  ];

  const rowsToInsert = [];

  for (const email of Object.keys(usersByEmail)) {
    const user = usersByEmail[email];
    const scale = user.role === 'admin' ? 1.25 : user.role === 'read-only' ? 0.85 : 1.0;

    for (let monthsAgo = 0; monthsAgo < 12; monthsAgo += 1) {
      const baseDate = new Date(now.getFullYear(), now.getMonth() - monthsAgo, 1);

      templates.forEach((tpl, idx) => {
        // Skip freelance income on some months to make the line/bar chart look natural
        if (tpl.category === 'Freelance' && monthsAgo % 2 === 1) return;

        // Slight deterministic variation per month
        const jitter = 1 + (((monthsAgo * 7 + idx * 3) % 9) - 4) * 0.04;
        const amount = Number((tpl.amount * scale * jitter).toFixed(2));
        const txDate = new Date(baseDate.getFullYear(), baseDate.getMonth(), tpl.day);

        // Don't create dates in the future
        if (txDate > now) return;

        rowsToInsert.push({
          userId: user.id,
          categoryId: catMap[tpl.category],
          title: tpl.title,
          amount,
          type: tpl.type,
          date: formatDate(txDate),
          notes: `Sample ${tpl.category.toLowerCase()} record`,
        });
      });

      // Occasional dividend / investment income
      if (monthsAgo % 3 === 0) {
        const divDate = new Date(baseDate.getFullYear(), baseDate.getMonth(), 20);
        if (divDate <= now) {
          rowsToInsert.push({
            userId: user.id,
            categoryId: catMap.Investment,
            title: 'Index Fund Dividend',
            amount: Number((210 * scale).toFixed(2)),
            type: 'income',
            date: formatDate(divDate),
            notes: 'Quarterly payout',
          });
        }
      }
    }
  }

  for (const row of rowsToInsert) {
    await query(
      `INSERT INTO transactions
         (user_id, category_id, title, amount, type, transaction_date, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [row.userId, row.categoryId, row.title, row.amount, row.type, row.date, row.notes]
    );
  }

  console.log(`[Seed] Inserted ${rowsToInsert.length} demo transactions`);
}

async function seedDatabase() {
  const categories = await seedCategories();
  const usersByEmail = await seedUsers();
  await seedTransactions(usersByEmail, categories);
  console.log('[Seed] Database ready with demo accounts (admin / user / read-only)');
}

// Allow running standalone via: npm run seed
if (require.main === module) {
  require('dotenv').config();
  connectDB()
    .then(() => seedDatabase())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Seed] Error:', err);
      process.exit(1);
    });
}

module.exports = { seedDatabase };
