import * as SQLite from 'expo-sqlite';

let dbInstance = null;

export async function getDatabase() {
  if (!dbInstance) {
    dbInstance = await SQLite.openDatabaseAsync('sakhinidhi.db');
    await initSchema(dbInstance);
  }
  return dbInstance;
}

async function initSchema(db) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      village TEXT NOT NULL,
      meeting_day TEXT DEFAULT 'Thursday',
      weekly_saving INTEGER DEFAULT 100,
      interest_rate REAL DEFAULT 2.0,
      late_fine INTEGER DEFAULT 10,
      max_loan_multiple INTEGER DEFAULT 3,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      synced INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_id INTEGER,
      name TEXT NOT NULL,
      guardian_name TEXT,
      phone TEXT,
      role TEXT DEFAULT 'member',
      avatar_color TEXT DEFAULT '#165A3E',
      aadhaar_number TEXT,
      pan_number TEXT,
      has_no_pan INTEGER DEFAULT 0,
      bank_name TEXT,
      account_number TEXT,
      ifsc_code TEXT,
      ckyc_number TEXT,
      ckyc_status TEXT DEFAULT 'pending',
      photo_doc TEXT,
      aadhaar_doc TEXT,
      pan_doc TEXT,
      signature_doc TEXT,
      bank_passbook_doc TEXT,
      is_sachiv_verified INTEGER DEFAULT 0,
      synced INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS meetings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_id INTEGER,
      meeting_number INTEGER,
      date TEXT NOT NULL,
      total_attendance INTEGER DEFAULT 0,
      total_savings INTEGER DEFAULT 0,
      total_repayments INTEGER DEFAULT 0,
      status TEXT DEFAULT 'locked',
      synced INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      meeting_id INTEGER,
      member_id INTEGER,
      status TEXT DEFAULT 'present',
      synced INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS savings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      meeting_id INTEGER,
      member_id INTEGER,
      amount INTEGER NOT NULL,
      date TEXT NOT NULL,
      synced INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS loans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_id INTEGER,
      member_id INTEGER,
      principal INTEGER NOT NULL,
      interest_rate REAL DEFAULT 2.0,
      tenure_months INTEGER DEFAULT 4,
      disbursed_date TEXT NOT NULL,
      status TEXT DEFAULT 'active',
      synced INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS repayments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      loan_id INTEGER,
      member_id INTEGER,
      meeting_id INTEGER,
      amount INTEGER NOT NULL,
      principal_paid INTEGER NOT NULL,
      interest_paid INTEGER NOT NULL,
      date TEXT NOT NULL,
      synced INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      group_id INTEGER,
      action TEXT NOT NULL,
      table_name TEXT,
      record_id INTEGER,
      details TEXT,
      timestamp TEXT DEFAULT CURRENT_TIMESTAMP,
      synced INTEGER DEFAULT 0
    );
  `);

  // Migrate away any legacy plaintext pin column if present on existing devices
  try {
    const columns = await db.getAllAsync('PRAGMA table_info(groups);');
    if (Array.isArray(columns) && columns.some((col) => col.name === 'pin')) {
      await db.execAsync('UPDATE groups SET pin = NULL;');
      await db.execAsync('ALTER TABLE groups DROP COLUMN pin;');
    }
  } catch {
    // Older SQLite / mock environments without ALTER TABLE DROP COLUMN support
  }

  // Seed default group if empty
  const groupCount = await db.getFirstAsync('SELECT COUNT(*) as count FROM groups;');
  if (groupCount.count === 0) {
    await db.runAsync(`
      INSERT INTO groups (name, village, meeting_day, weekly_saving, interest_rate)
      VALUES ('सखी मंडल, जमशेदपुर', 'सुंदरनगर, पूर्वी सिंहभूम', 'Thursday', 100, 2.0);
    `);

    // Seed 10 founding SHG tribal members
    const membersList = [
      ['सीता सोरेन', 'लीडर (अध्यक्ष)', '#165A3E', '9876543210'],
      ['पार्वती मुर्मू', 'सचिव', '#E8892B', '9876543211'],
      ['सुनीता हांसदा', 'कोषाध्यक्ष', '#2563EB', '9876543212'],
      ['बहामुनी बास्के', 'सदस्य', '#7C3AED', '9876543213'],
      ['मालोती टुडू', 'सदस्य', '#059669', '9876543214'],
      ['सुमित्रा किस्कू', 'सदस्य', '#DB2777', '9876543215'],
      ['अंजली हेंब्रम', 'सदस्य', '#EA580C', '9876543216'],
      ['मीना मरांडी', 'सदस्य', '#0891B2', '9876543217'],
      ['आरती बेसरा', 'सदस्य', '#4F46E5', '9876543218'],
      ['रीता चौड़े', 'सदस्य', '#65A30D', '9876543219']
    ];

    for (const [name, role, color, phone] of membersList) {
      await db.runAsync(`
        INSERT INTO members (group_id, name, role, avatar_color, phone, ckyc_status)
        VALUES (1, ?, ?, ?, ?, 'verified');
      `, [name, role, color, phone]);
    }

    // Seed initial active loan
    await db.runAsync(`
      INSERT INTO loans (group_id, member_id, principal, interest_rate, tenure_months, disbursed_date, status)
      VALUES (1, 3, 5000, 2.0, 4, date('now', '-30 days'), 'active');
    `);
  }
}

