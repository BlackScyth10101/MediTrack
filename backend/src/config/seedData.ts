import bcrypt from 'bcryptjs';
import { DatabaseManager } from '../patterns/singleton/DatabaseManager';

// Ensure SQLite schema and initial demo data
export async function ensureSqliteSchemaAndSeed(): Promise<void> {
  const dbManager = DatabaseManager.getInstance();
  await dbManager.initialize();

  if (dbManager.getMode() !== 'sqlite') {
    return;
  }

  const db = dbManager.getSqliteDb();

  db.run(`
    CREATE TABLE IF NOT EXISTS USERS (
      user_id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('CUSTOMER', 'VENDOR', 'ADMIN', 'RIDER')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS ADMINS (
      admin_id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      username TEXT NOT NULL,
      access_level TEXT NOT NULL DEFAULT 'SUPER_ADMIN',
      FOREIGN KEY (user_id) REFERENCES USERS(user_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS CUSTOMERS (
      customer_id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      delivery_address TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (user_id) REFERENCES USERS(user_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS VENDORS (
      vendor_id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      pharmacy_name TEXT NOT NULL,
      trade_license_no TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL DEFAULT '',
      discount_percent INTEGER NOT NULL DEFAULT 0 CHECK(discount_percent >= 0 AND discount_percent <= 5),
      pending_discount_percent INTEGER NULL CHECK(pending_discount_percent IS NULL OR (pending_discount_percent >= 0 AND pending_discount_percent <= 5)),
      contract_accepted INTEGER NOT NULL DEFAULT 1,
      commission_rate REAL NOT NULL DEFAULT 3.0,
      is_approved INTEGER NOT NULL DEFAULT 0,
      verified_by_admin_id INTEGER NULL,
      FOREIGN KEY (user_id) REFERENCES USERS(user_id) ON DELETE CASCADE,
      FOREIGN KEY (verified_by_admin_id) REFERENCES ADMINS(admin_id)
    );

    CREATE TABLE IF NOT EXISTS RIDERS (
      rider_id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      vehicle_type TEXT NOT NULL DEFAULT 'Motorcycle',
      FOREIGN KEY (user_id) REFERENCES USERS(user_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS USER_SUBSCRIPTIONS (
      subscription_id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      is_subscribed INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES USERS(user_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS MEDICINES (
      medicine_id INTEGER PRIMARY KEY AUTOINCREMENT,
      generic_name TEXT NOT NULL,
      brand_name TEXT NOT NULL,
      dosage_strength TEXT NOT NULL,
      therapeutic_category TEXT NOT NULL,
      indications TEXT NOT NULL,
      contraindications TEXT NOT NULL,
      unit_price REAL NOT NULL,
      curated_by_admin_id INTEGER NOT NULL,
      manufacturer TEXT DEFAULT '',
      pack_info TEXT DEFAULT '',
      pharmacology TEXT DEFAULT '',
      dosage_admin TEXT DEFAULT '',
      interaction TEXT DEFAULT '',
      side_effects TEXT DEFAULT '',
      pregnancy_lactation TEXT DEFAULT '',
      precautions TEXT DEFAULT '',
      overdose_effects TEXT DEFAULT '',
      storage_conditions TEXT DEFAULT '',
      image_url TEXT DEFAULT '/medicines/tablet-pack.svg',
      FOREIGN KEY (curated_by_admin_id) REFERENCES ADMINS(admin_id)
    );

    CREATE TABLE IF NOT EXISTS VENDOR_INVENTORY (
      inventory_id INTEGER PRIMARY KEY AUTOINCREMENT,
      vendor_id INTEGER NOT NULL,
      medicine_id INTEGER NOT NULL,
      batch_no TEXT NOT NULL,
      expiry_date DATE NOT NULL,
      unit_price REAL NOT NULL,
      stock_quantity INTEGER NOT NULL CHECK(stock_quantity >= 0),
      is_active INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (vendor_id) REFERENCES VENDORS(vendor_id) ON DELETE CASCADE,
      FOREIGN KEY (medicine_id) REFERENCES MEDICINES(medicine_id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ORDERS (
      order_id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL,
      rider_id INTEGER NULL,
      total_amount REAL NOT NULL,
      delivery_tier TEXT NOT NULL DEFAULT 'normal',
      delivery_charge REAL NOT NULL DEFAULT 40.0,
      delivery_stage TEXT NOT NULL DEFAULT 'UNASSIGNED',
      order_state TEXT NOT NULL DEFAULT 'PLACED',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (customer_id) REFERENCES CUSTOMERS(customer_id),
      FOREIGN KEY (rider_id) REFERENCES RIDERS(rider_id)
    );

    CREATE TABLE IF NOT EXISTS SUB_ORDERS (
      sub_order_id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      vendor_id INTEGER NOT NULL,
      status_code TEXT NOT NULL DEFAULT 'PENDING',
      sub_total REAL NOT NULL DEFAULT 0,
      specialized_surcharge REAL NOT NULL DEFAULT 0,
      FOREIGN KEY (order_id) REFERENCES ORDERS(order_id) ON DELETE CASCADE,
      FOREIGN KEY (vendor_id) REFERENCES VENDORS(vendor_id)
    );

    CREATE TABLE IF NOT EXISTS ORDER_ITEMS (
      item_id INTEGER PRIMARY KEY AUTOINCREMENT,
      sub_order_id INTEGER NOT NULL,
      medicine_id INTEGER NOT NULL,
      quantity_purchased INTEGER NOT NULL,
      batch_allocated TEXT NOT NULL,
      unit_price REAL NOT NULL,
      FOREIGN KEY (sub_order_id) REFERENCES SUB_ORDERS(sub_order_id) ON DELETE CASCADE,
      FOREIGN KEY (medicine_id) REFERENCES MEDICINES(medicine_id)
    );

    CREATE TABLE IF NOT EXISTS USER_UPDATES (
      update_id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      medicine_id INTEGER NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES USERS(user_id) ON DELETE CASCADE,
      FOREIGN KEY (medicine_id) REFERENCES MEDICINES(medicine_id) ON DELETE SET NULL
    );
  `);

  const countRes = db.exec('SELECT COUNT(*) FROM USERS');
  const userCount = Number(countRes[0]?.values?.[0]?.[0] ?? 0);
  if (userCount > 0) {
    return;
  }

  const adminHash = await bcrypt.hash('Admin@123', 10);
  const customerHash = await bcrypt.hash('Customer@123', 10);
  const vendorHash = await bcrypt.hash('Vendor@123', 10);
  const riderHash = await bcrypt.hash('Rider@123', 10);

  const users: Array<[number, string, string, string, string]> = [
    [1, 'admin@meditrack.bd', 'dgda_admin', adminHash, 'ADMIN'],
    [2, 'customer@meditrack.bd', 'hasin_customer', customerHash, 'CUSTOMER'],
    [3, 'vendor1@meditrack.bd', 'dhanmondi_care', vendorHash, 'VENDOR'],
    [4, 'vendor2@meditrack.bd', 'gulshan_mediplus', vendorHash, 'VENDOR'],
    [5, 'vendor3@meditrack.bd', 'uttara_health', vendorHash, 'VENDOR'],
    [6, 'pending@meditrack.bd', 'banani_wellness', vendorHash, 'VENDOR'],
    [7, 'rider@meditrack.bd', 'karim_rider', riderHash, 'RIDER'],
  ];

  for (const u of users) {
    await dbManager.query(
      'INSERT INTO USERS (user_id, email, username, password_hash, role) VALUES (?, ?, ?, ?, ?)',
      u
    );
    await dbManager.query(
      'INSERT INTO USER_SUBSCRIPTIONS (user_id, is_subscribed) VALUES (?, 1)',
      [u[0]]
    );
  }

  await dbManager.query(
    'INSERT INTO ADMINS (admin_id, user_id, username, access_level) VALUES (1, 1, ?, ?)',
    ['dgda_admin', 'SUPER_ADMIN']
  );
  await dbManager.query(
    'INSERT INTO CUSTOMERS (customer_id, user_id, full_name, delivery_address, phone) VALUES (1, 2, ?, ?, ?)',
    ['Hasin Anzum Inan', 'House 14, Road 6, Dhanmondi, Dhaka', '+8801711100001']
  );

  const vendors: Array<[number, number, string, string, string, number, number, number | null]> = [
    [1, 3, 'Dhanmondi Care Pharmacy', 'DGDA-DHK-1001', '+8801711100002', 0, 1, 1],
    [2, 4, 'Gulshan MediPlus Pharmacy', 'DGDA-DHK-1002', '+8801711100003', 1, 1, 1],
    [3, 5, 'Uttara Health Mart', 'DGDA-DHK-1003', '+8801711100004', 5, 1, 1],
    [4, 6, 'Banani Wellness Pharma', 'DGDA-DHK-1004', '+8801711100005', 2, 0, null],
  ];
  for (const v of vendors) {
    await dbManager.query(
      'INSERT INTO VENDORS (vendor_id, user_id, pharmacy_name, trade_license_no, phone, discount_percent, is_approved, verified_by_admin_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      v
    );
  }

  await dbManager.query(
    'INSERT INTO RIDERS (rider_id, user_id, full_name, phone, vehicle_type) VALUES (1, 7, ?, ?, ?)',
    ['Karim Ahmed', '+8801711100006', 'Motorcycle']
  );
}
