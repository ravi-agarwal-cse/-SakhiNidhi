// In-memory mock for expo-sqlite supporting full relational schema and queries

function parseSqlValues(str) {
  const values = [];
  let current = '';
  let inQuote = false;
  let quoteChar = '';

  for (let i = 0; i < str.length; i++) {
    const char = str[i];
    if ((char === "'" || char === '"') && (i === 0 || str[i - 1] !== '\\')) {
      if (!inQuote) {
        inQuote = true;
        quoteChar = char;
      } else if (quoteChar === char) {
        inQuote = false;
      } else {
        current += char;
      }
    } else if (char === ',' && !inQuote) {
      values.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  if (current.trim().length > 0) {
    values.push(current.trim());
  }
  return values;
}

export class MockSQLiteDatabase {
  constructor(name = 'sakhinidhi.db') {
    this.name = name;
    this.schema = new Set([
      'groups',
      'members',
      'meetings',
      'attendance',
      'savings',
      'loans',
      'repayments',
      'audit_log'
    ]);
    this.tables = {
      groups: [],
      members: [],
      meetings: [],
      attendance: [],
      savings: [],
      loans: [],
      repayments: [],
      audit_log: []
    };
    this.autoIncrement = {
      groups: 0,
      members: 0,
      meetings: 0,
      attendance: 0,
      savings: 0,
      loans: 0,
      repayments: 0,
      audit_log: 0
    };
    this.seedDefaultData();
  }

  seedDefaultData() {
    this.tables.groups = [{
      id: 1,
      name: 'सखी मंडल, जमशेदपुर',
      village: 'सुंदरनगर, पूर्वी सिंहभूम',
      meeting_day: 'Thursday',
      weekly_saving: 100,
      interest_rate: 2.0,
      late_fine: 10,
      max_loan_multiple: 3,
      created_at: '2026-11-24 10:00:00',
      synced: 0
    }];
    this.autoIncrement.groups = 1;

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

    this.tables.members = membersList.map(([name, role, color, phone], idx) => ({
      id: idx + 1,
      group_id: 1,
      name,
      guardian_name: null,
      phone,
      role,
      avatar_color: color,
      aadhaar_number: null,
      pan_number: null,
      has_no_pan: 0,
      bank_name: null,
      account_number: null,
      ifsc_code: null,
      ckyc_number: null,
      ckyc_status: 'verified',
      photo_doc: null,
      aadhaar_doc: null,
      pan_doc: null,
      signature_doc: null,
      bank_passbook_doc: null,
      is_sachiv_verified: 0,
      synced: 0
    }));
    this.autoIncrement.members = membersList.length;

    this.tables.loans = [{
      id: 1,
      group_id: 1,
      member_id: 3,
      principal: 5000,
      interest_rate: 2.0,
      tenure_months: 4,
      disbursed_date: '2026-10-25',
      status: 'active',
      synced: 0
    }];
    this.autoIncrement.loans = 1;

    this.tables.meetings = [];
    this.autoIncrement.meetings = 0;
    this.tables.attendance = [];
    this.autoIncrement.attendance = 0;
    this.tables.savings = [];
    this.autoIncrement.savings = 0;
    this.tables.repayments = [];
    this.autoIncrement.repayments = 0;
    this.tables.audit_log = [];
    this.autoIncrement.audit_log = 0;
  }

  reset(empty = false) {
    for (const key of Object.keys(this.tables)) {
      this.tables[key] = [];
      this.autoIncrement[key] = 0;
    }
    if (!empty) {
      this.seedDefaultData();
    }
  }

  _cloneTables() {
    const clone = {};
    for (const key of Object.keys(this.tables)) {
      clone[key] = this.tables[key].map(row => ({ ...row }));
    }
    return clone;
  }

  _matchesWhere(row, wherePart, params = []) {
    if (!wherePart || wherePart.trim() === '') return true;
    const lower = wherePart.replace(/;$/, '').toLowerCase().trim();

    // Support AND conjunctions
    const conditions = lower.split(/\s+and\s+/);
    let paramIdx = 0;

    for (const cond of conditions) {
      const trimmed = cond.trim();

      // id = ?
      if (trimmed === 'id = ?' || trimmed === 'id=?') {
        const targetId = Number(params[paramIdx++]);
        if (row.id !== targetId) return false;
      }
      // id = 123
      else if (trimmed.match(/^id\s*=\s*(\d+)$/)) {
        const targetId = Number(trimmed.match(/^id\s*=\s*(\d+)$/)[1]);
        if (row.id !== targetId) return false;
      }
      // id IN (...)
      else if (trimmed.includes('id in (')) {
        const match = trimmed.match(/id\s+in\s*\(([^)]+)\)/);
        if (match) {
          const ids = match[1].split(',').map(s => {
            const v = s.trim();
            return v === '?' ? Number(params[paramIdx++]) : Number(v);
          });
          if (!ids.includes(row.id)) return false;
        }
      }
      // synced = 0 / 1 / ?
      else if (trimmed === 'synced = 0' || trimmed === 'synced=0') {
        if (row.synced !== 0) return false;
      } else if (trimmed === 'synced = 1' || trimmed === 'synced=1') {
        if (row.synced !== 1) return false;
      } else if (trimmed === 'synced = ?' || trimmed === 'synced=?') {
        if (row.synced !== Number(params[paramIdx++])) return false;
      }
      // status = 'active' / 'closed' / ?
      else if (trimmed.includes('status = ?') || trimmed.includes('status=?')) {
        if (row.status !== String(params[paramIdx++])) return false;
      } else if (trimmed.match(/status\s*=\s*['"]([^'"]+)['"]/)) {
        const val = trimmed.match(/status\s*=\s*['"]([^'"]+)['"]/)[1];
        if (row.status !== val) return false;
      }
      // member_id = ? / \d+
      else if (trimmed === 'member_id = ?' || trimmed === 'member_id=?') {
        if (row.member_id !== Number(params[paramIdx++])) return false;
      } else if (trimmed.match(/member_id\s*=\s*(\d+)/)) {
        const val = Number(trimmed.match(/member_id\s*=\s*(\d+)/)[1]);
        if (row.member_id !== val) return false;
      }
      // meeting_id = ? / \d+
      else if (trimmed === 'meeting_id = ?' || trimmed === 'meeting_id=?') {
        if (row.meeting_id !== Number(params[paramIdx++])) return false;
      } else if (trimmed.match(/meeting_id\s*=\s*(\d+)/)) {
        const val = Number(trimmed.match(/meeting_id\s*=\s*(\d+)/)[1]);
        if (row.meeting_id !== val) return false;
      }
      // loan_id = ? / \d+
      else if (trimmed === 'loan_id = ?' || trimmed === 'loan_id=?') {
        if (row.loan_id !== Number(params[paramIdx++])) return false;
      } else if (trimmed.match(/loan_id\s*=\s*(\d+)/)) {
        const val = Number(trimmed.match(/loan_id\s*=\s*(\d+)/)[1]);
        if (row.loan_id !== val) return false;
      }
      // group_id = ? / \d+
      else if (trimmed === 'group_id = ?' || trimmed === 'group_id=?') {
        if (row.group_id !== Number(params[paramIdx++])) return false;
      } else if (trimmed.match(/group_id\s*=\s*(\d+)/)) {
        const val = Number(trimmed.match(/group_id\s*=\s*(\d+)/)[1]);
        if (row.group_id !== val) return false;
      }
      // name = '...' / name = ?
      else if (trimmed === 'name = ?' || trimmed === 'name=?') {
        if (row.name !== String(params[paramIdx++])) return false;
      } else if (trimmed.match(/name\s*=\s*['"]([^'"]+)['"]/)) {
        const val = trimmed.match(/name\s*=\s*['"]([^'"]+)['"]/)[1];
        if (row.name !== val) return false;
      }
      // Unrecognized condition defaults to false to prevent destructive mutations
      else {
        return false;
      }
    }
    return true;
  }

  async withTransactionAsync(callback) {
    const snapshot = this._cloneTables();
    const autoIncSnapshot = { ...this.autoIncrement };
    try {
      const result = await callback();
      return result;
    } catch (err) {
      this.tables = snapshot;
      this.autoIncrement = autoIncSnapshot;
      throw err;
    }
  }

  async execAsync(sql) {
    if (!sql || typeof sql !== 'string') return Promise.resolve();
    const statements = sql
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0);

    for (const stmt of statements) {
      const lower = stmt.toLowerCase();
      if (lower.startsWith('pragma')) {
        continue;
      }
      if (lower.startsWith('create table if not exists') || lower.startsWith('create table')) {
        const match = stmt.match(/create\s+table\s+(?:if\s+not\s+exists\s+)?(\w+)/i);
        if (match && match[1]) {
          const tableName = match[1].toLowerCase();
          this.schema.add(tableName);
          if (!this.tables[tableName]) {
            this.tables[tableName] = [];
            this.autoIncrement[tableName] = 0;
          }
        }
      } else if (lower.startsWith('update')) {
        // e.g. UPDATE meetings SET synced = 1 WHERE synced = 0;
        const match = stmt.match(/update\s+(\w+)\s+set\s+([^;]+)/i);
        if (match) {
          const tableName = match[1].toLowerCase();
          if (this.tables[tableName]) {
            const setClause = match[2].toLowerCase();
            if (setClause.includes('synced = 1') && setClause.includes('where synced = 0')) {
              for (const row of this.tables[tableName]) {
                if (row.synced === 0) row.synced = 1;
              }
            }
          }
        }
      } else if (lower.startsWith('insert into')) {
        await this.runAsync(stmt);
      }
    }
    return Promise.resolve();
  }

  async runAsync(sql, params = []) {
    const lower = sql.toLowerCase().trim();

    if (lower.startsWith('insert into')) {
      const match = sql.match(/insert\s+into\s+(\w+)\s*(?:\(([^)]+)\))?\s*values\s*\(([^)]+)\)/is);
      if (match) {
        const tableName = match[1].toLowerCase();
        if (!this.tables[tableName]) {
          this.tables[tableName] = [];
          this.autoIncrement[tableName] = 0;
        }

        const id = ++this.autoIncrement[tableName];
        const newRow = { id, synced: 0 };

        if (match[2]) {
          const cols = match[2].split(',').map(c => c.trim());
          let paramIdx = 0;
          const valStrings = parseSqlValues(match[3]);

          for (let i = 0; i < cols.length; i++) {
            const col = cols[i];
            const rawVal = valStrings[i];
            if (rawVal === '?') {
              newRow[col] = params[paramIdx++];
            } else if (rawVal !== undefined) {
              let val = rawVal.replace(/^['"]|['"]$/g, '');
              if (!isNaN(val) && rawVal.trim() !== '' && !rawVal.includes("'")) {
                val = Number(val);
              }
              newRow[col] = val;
            }
          }
        }

        this.tables[tableName].push(newRow);
        return Promise.resolve({ lastInsertRowId: id, changes: 1 });
      }
    }

    if (lower.startsWith('update')) {
      const match = sql.match(/update\s+(\w+)\s+set\s+(.+)\s+where\s+(.+)/is);
      if (match) {
        const tableName = match[1].toLowerCase();
        const setPart = match[2];
        const wherePart = match[3].replace(/;$/, '').trim();
        const rows = this.tables[tableName] || [];

        const setAssignments = parseSqlValues(setPart);
        let changes = 0;

        // Separate SET params from WHERE params
        const numSetParams = setAssignments.filter(a => a.includes('=?') || a.includes('= ?')).length;
        const setParams = params.slice(0, numSetParams);
        const whereParams = params.slice(numSetParams);

        for (const row of rows) {
          if (this._matchesWhere(row, wherePart, whereParams)) {
            changes++;
            let localSetIdx = 0;
            for (const assign of setAssignments) {
              const [col, rawVal] = assign.split('=').map(x => x.trim());
              if (rawVal === '?') {
                row[col] = setParams[localSetIdx++];
              } else if (rawVal !== undefined) {
                let v = rawVal.replace(/^['"]|['"]$/g, '');
                if (!isNaN(v) && !rawVal.includes("'")) v = Number(v);
                row[col] = v;
              }
            }
          }
        }
        return Promise.resolve({ changes });
      }
    }

    if (lower.startsWith('delete from')) {
      const match = sql.match(/delete\s+from\s+(\w+)(?:\s+where\s+(.+))?/is);
      if (match) {
        const tableName = match[1].toLowerCase();
        const rows = this.tables[tableName] || [];
        const initialLen = rows.length;
        if (!match[2]) {
          this.tables[tableName] = [];
          return Promise.resolve({ changes: initialLen });
        }
        const wherePart = match[2].replace(/;$/, '').trim();
        this.tables[tableName] = rows.filter(r => !this._matchesWhere(r, wherePart, params));
        return Promise.resolve({ changes: initialLen - this.tables[tableName].length });
      }
    }

    return Promise.resolve({ lastInsertRowId: 1, changes: 1 });
  }

  async getAllAsync(sql, params = []) {
    const lower = sql.toLowerCase().trim();

    // Check for JOIN loans and members
    if (lower.includes('from loans') && lower.includes('join members')) {
      const loans = this.tables.loans || [];
      const members = this.tables.members || [];
      return Promise.resolve(
        loans.map(loan => {
          const member = members.find(m => m.id === loan.member_id) || {};
          return {
            ...loan,
            borrower_name: member.name || 'सदस्य',
            avatar_color: member.avatar_color || '#165A3E'
          };
        })
      );
    }

    // Generic table select: SELECT * FROM <table> WHERE ...
    const match = sql.match(/select\s+(?:distinct\s+)?(.+?)\s+from\s+(\w+)(?:\s+where\s+([^;]+?))?(?:\s+order\s+by\s+([^;]+))?(?:\s+limit\s+\d+)?;/is)
      || sql.match(/select\s+(?:distinct\s+)?(.+?)\s+from\s+(\w+)(?:\s+where\s+(.+))?/is);

    if (match) {
      const tableName = match[2].toLowerCase();
      let rows = (this.tables[tableName] || []).map(r => ({ ...r }));
      const whereClause = match[3] ? match[3].toLowerCase() : null;

      if (whereClause) {
        if (whereClause.includes('group_id = ?')) {
          const gId = Number(params[0]);
          rows = rows.filter(r => r.group_id === gId);
        } else if (whereClause.includes('id = ?') || whereClause.includes('id=?')) {
          const targetId = Number(params[0]);
          rows = rows.filter(r => r.id === targetId);
        } else if (whereClause.match(/id\s*=\s*(\d+)/)) {
          const targetId = Number(whereClause.match(/id\s*=\s*(\d+)/)[1]);
          rows = rows.filter(r => r.id === targetId);
        } else if (whereClause.includes('synced = 0')) {
          rows = rows.filter(r => r.synced === 0);
        } else if (whereClause.includes('status = ?') || whereClause.includes('status=?')) {
          const statusVal = params[0] || 'active';
          rows = rows.filter(r => r.status === statusVal);
        } else if (whereClause.includes("status = 'active'") || whereClause.includes('status="active"')) {
          rows = rows.filter(r => r.status === 'active');
        } else if (whereClause.includes('member_id = ?')) {
          const mId = Number(params[0]);
          rows = rows.filter(r => r.member_id === mId);
        }
      }

      if (lower.includes('order by name asc')) {
        rows.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      } else if (lower.includes('order by id asc')) {
        rows.sort((a, b) => (a.id || 0) - (b.id || 0));
      } else if (lower.includes('order by id desc')) {
        rows.sort((a, b) => (b.id || 0) - (a.id || 0));
      }

      return Promise.resolve(rows);
    }

    return Promise.resolve([]);
  }

  async getFirstAsync(sql, params = []) {
    const lower = sql.toLowerCase().trim();

    // SELECT COUNT(*) as count FROM groups;
    if (lower.includes('count(*)') && lower.includes('from groups')) {
      const count = this.tables.groups ? this.tables.groups.length : 0;
      return Promise.resolve({ count });
    }

    // SELECT COUNT(*) FROM <table_name> WHERE synced = 0
    if (lower.includes('count(*)') && lower.includes('where synced = 0')) {
      const match = sql.match(/from\s+(\w+)/i);
      const tableName = match ? match[1].toLowerCase() : '';
      const count = (this.tables[tableName] || []).filter(r => r.synced === 0).length;
      return Promise.resolve({ count });
    }

    // SELECT SUM(...) FROM ... WHERE ...
    const sumMatch = sql.match(/select\s+sum\((\w+)\)\s+(?:as\s+\w+\s+)?from\s+(\w+)(?:\s+where\s+([^;]+))?/is);
    if (sumMatch) {
      const col = sumMatch[1].toLowerCase();
      const tableName = sumMatch[2].toLowerCase();
      const wherePart = sumMatch[3] ? sumMatch[3].trim() : null;
      let rows = this.tables[tableName] || [];
      if (wherePart) {
        rows = rows.filter(r => this._matchesWhere(r, wherePart, params));
      }
      const total = rows.reduce((sum, r) => sum + (Number(r[col]) || 0), 0);
      return Promise.resolve({ total });
    }

    // SELECT * FROM groups LIMIT 1
    if (lower.includes('from groups') && (lower.includes('limit 1') || !lower.includes('where'))) {
      return Promise.resolve(this.tables.groups[0] || null);
    }

    const all = await this.getAllAsync(sql, params);
    return Promise.resolve(all[0] || null);
  }
}

let activeInstance = null;

export function openDatabaseAsync(name = 'sakhinidhi.db') {
  if (!activeInstance || activeInstance.name !== name) {
    activeInstance = new MockSQLiteDatabase(name);
  }
  return Promise.resolve(activeInstance);
}

export function getMockDatabaseInstance() {
  if (!activeInstance) {
    activeInstance = new MockSQLiteDatabase('sakhinidhi.db');
  }
  return activeInstance;
}

export function resetMockDatabase(empty = false) {
  if (activeInstance) {
    activeInstance.reset(empty);
  }
}

export default {
  MockSQLiteDatabase,
  openDatabaseAsync,
  getMockDatabaseInstance,
  resetMockDatabase
};
