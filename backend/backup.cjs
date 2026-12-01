require('dotenv/config');
const { execFileSync } = require('node:child_process');
const { mkdirSync } = require('node:fs');
const { resolve } = require('node:path');

const url = process.env.DATABASE_URL;
if (!url?.startsWith('file:') || url.includes('?')) throw new Error('Yedek için yerel SQLite dosya yolu gerekli.');
const db = resolve('prisma', url.slice(5));
const directory = resolve(process.env.BACKUP_DIRECTORY ?? 'data/backups');
mkdirSync(directory, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const target = resolve(directory, 'app-' + stamp + '.db');
execFileSync('sqlite3', [db, '.backup ' + JSON.stringify(target)], { stdio: 'inherit' });
console.log(target);
