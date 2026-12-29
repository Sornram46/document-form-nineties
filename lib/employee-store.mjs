import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import postgres from 'postgres';

let store;
let postgresClient;

const directoryColumns = [
  'id', 'full_name', 'nickname', 'phone', 'branch', 'area', 'area_contact', 'area_phone',
  'storefront_address', 'active',
];
const pageSize = 20;

export function getEmployeeStorage() {
  if (process.env.ONBOARDING_DB_PATH) return 'sqlite-test';
  return process.env.ONBOARDING_DATABASE_URL?.trim() ? 'supabase' : 'sqlite';
}

function getStore() {
  if (store) return store;

  const databasePath = resolve(/* turbopackIgnore: true */ process.env.ONBOARDING_DB_PATH || 'data/employees.sqlite');
  mkdirSync(dirname(databasePath), { recursive: true });
  const database = new DatabaseSync(databasePath, { timeout: 3000 });

  try {
    database.exec('PRAGMA journal_mode = WAL');
    database.exec(`
      BEGIN IMMEDIATE;
      CREATE TABLE IF NOT EXISTS employees (
        id INTEGER PRIMARY KEY,
        submission_id TEXT NOT NULL UNIQUE,
        full_name TEXT NOT NULL,
        nickname TEXT,
        phone TEXT,
        branch TEXT NOT NULL,
        area TEXT,
        area_contact TEXT,
        area_phone TEXT,
        storefront_address TEXT,
        active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) STRICT;
    `);
    if (!database.prepare("SELECT 1 FROM pragma_table_info('employees') WHERE name = 'active'").get()) {
      database.exec('ALTER TABLE employees ADD COLUMN active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1))');
    }
    database.exec('COMMIT');

    store = {
      database,
      insert: database.prepare(`
        INSERT INTO employees (
          submission_id, full_name, nickname, phone, branch, area, area_contact,
          area_phone, storefront_address
        ) VALUES (
          $submission_id, $full_name, $nickname, $phone, $branch, $area, $area_contact,
          $area_phone, $storefront_address
        )
        ON CONFLICT (submission_id) DO NOTHING
        RETURNING id
      `),
      find: database.prepare(`
        SELECT id, submission_id, full_name, nickname, phone, branch, area, area_contact,
               area_phone, storefront_address
        FROM employees
        WHERE submission_id = ?
      `),
    };
    return store;
  } catch (error) {
    database.close();
    throw error;
  }
}

export async function saveEmployee(submissionId, employee) {
  const record = {
    submission_id: submissionId,
    full_name: employee.fullName,
    nickname: employee.nickname || null,
    phone: employee.phone || null,
    branch: employee.branch,
    area: employee.area || null,
    area_contact: employee.areaContact || null,
    area_phone: employee.areaPhone || null,
    storefront_address: employee.storefrontAddress || null,
  };

  const storage = getEmployeeStorage();
  if (storage === 'supabase') {
    const result = await saveToPostgres(record);
    return { ...result, storage };
  }

  const { insert, find } = getStore();
  const inserted = insert.get(record);
  if (inserted) return { id: inserted.id, status: 201, storage };

  return { ...existingEmployeeResult(record, find.get(submissionId)), storage };
}

function getPostgresStore() {
  const schema = process.env.ONBOARDING_DB_SCHEMA || 'onboarding';
  if (!/^[a-z_][a-z0-9_]{0,62}$/.test(schema)) {
    throw new Error('Invalid ONBOARDING_DB_SCHEMA');
  }

  if (!postgresClient) {
    const databaseUrl = process.env.ONBOARDING_DATABASE_URL.trim();
    const url = new URL(databaseUrl);
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname) {
      throw new Error('Invalid ONBOARDING_DATABASE_URL');
    }
    const isSupabase = url.hostname.endsWith('.pooler.supabase.com') || url.hostname.endsWith('.supabase.co');
    const ca = isSupabase ? readFileSync(resolve('supabase', 'prod-ca-2021.crt'), 'utf8') : undefined;
    postgresClient = postgres(url.href, {
      ssl: { rejectUnauthorized: true, ca },
      connect_timeout: 5,
      idle_timeout: 30,
      max: 1,
      prepare: false,
    });
  }

  const sql = postgresClient;
  return { sql, table: sql(`${schema}.employees`) };
}

async function saveToPostgres(record) {
  const { sql, table } = getPostgresStore();
  const [inserted] = await sql`
    INSERT INTO ${table} ${sql(record)}
    ON CONFLICT (submission_id) DO NOTHING
    RETURNING id
  `;
  if (inserted) return { id: rowId(inserted), status: 201 };

  const [saved] = await sql`
    SELECT ${sql(['id', ...Object.keys(record)])}
    FROM ${table}
    WHERE submission_id = ${record.submission_id}
  `;
  return existingEmployeeResult(record, saved);
}

export async function readEmployeeDirectory({ search, status, page }) {
  const pattern = `%${search.replace(/[!%_]/g, '!$&')}%`;
  const active = status === 'active' ? true : status === 'inactive' ? false : null;
  const offset = (page - 1) * pageSize;
  let totals;
  let rows;

  if (getEmployeeStorage() === 'supabase') {
    const { sql, table } = getPostgresStore();
    [totals] = await sql`SELECT count(*) AS total, count(*) FILTER (WHERE active) AS active FROM ${table}`;
    rows = await sql`
      SELECT ${sql(directoryColumns)} FROM ${table}
      WHERE (${active}::boolean IS NULL OR active = ${active})
        AND (full_name ILIKE ${pattern} ESCAPE '!' OR nickname ILIKE ${pattern} ESCAPE '!'
          OR branch ILIKE ${pattern} ESCAPE '!' OR phone ILIKE ${pattern} ESCAPE '!')
      ORDER BY id DESC LIMIT ${pageSize + 1} OFFSET ${offset}
    `;
  } else {
    const { database } = getStore();
    totals = database.prepare('SELECT count(*) AS total, count(*) FILTER (WHERE active = 1) AS active FROM employees').get();
    rows = database.prepare(`
      SELECT ${directoryColumns.join(', ')} FROM employees
      WHERE ($active IS NULL OR active = $active)
        AND (full_name LIKE $pattern ESCAPE '!' OR nickname LIKE $pattern ESCAPE '!'
          OR branch LIKE $pattern ESCAPE '!' OR phone LIKE $pattern ESCAPE '!')
      ORDER BY id DESC LIMIT $limit OFFSET $offset
    `).all({ active: active === null ? null : Number(active), pattern, limit: pageSize + 1, offset });
  }

  return {
    total: Number(totals.total),
    active: Number(totals.active),
    employees: rows.slice(0, pageSize).map((row) => ({ ...row, active: Boolean(row.active) })),
    hasNext: rows.length > pageSize,
  };
}

export async function setEmployeeActive(id, active) {
  if (getEmployeeStorage() === 'supabase') {
    const { sql, table } = getPostgresStore();
    const updated = await sql`UPDATE ${table} SET active = ${active} WHERE id = ${id} RETURNING id`;
    return updated.length === 1;
  }

  const { database } = getStore();
  return database.prepare('UPDATE employees SET active = ? WHERE id = ?').run(Number(active), id).changes === 1;
}

function existingEmployeeResult(record, saved) {
  const id = rowId(saved);
  const matches = Object.entries(record).every(([key, value]) => saved[key] === value);
  return { id, status: matches ? 200 : 409 };
}

function rowId(row) {
  const id = Number(row?.id);
  if (!Number.isSafeInteger(id) || id < 1) throw new Error('Invalid employee row id');
  return id;
}
