import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { z } from 'zod';
import { closeDatabase, getSqlite, openDatabase, schemaV2, migrationV3 } from '../db/client';

const databaseName = 'elite-ledger.sqlite';
const stageName = '.trackbuddy-restore-stage';
const rollbackName = '.trackbuddy-restore-rollback';
const markerName = '.trackbuddy-restore-pending';
const fileSchema = z.object({ name: z.string().regex(/^[A-Za-z0-9_-]+\.[A-Za-z0-9]+$/), sha256: z.string().regex(/^[a-f0-9]{64}$/) });
const manifestSchema = z.object({ format: z.literal('trackbuddy-backup'), version: z.literal(1), createdAt: z.string(), database: z.object({ sha256: z.string().regex(/^[a-f0-9]{64}$/) }), attachments: z.array(fileSchema) });
type Manifest = z.infer<typeof manifestSchema>;

function hashFile(file: string): string {
  const hash = createHash('sha256'), fd = fs.openSync(file, 'r'), buffer = Buffer.allocUnsafe(1024 * 1024);
  try { let count: number; while ((count = fs.readSync(fd, buffer, 0, buffer.length, null)) > 0) hash.update(buffer.subarray(0, count)); } finally { fs.closeSync(fd); }
  return hash.digest('hex');
}
function requireFile(file: string) {
  const stat = fs.lstatSync(file);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('Backup contains an invalid file.');
}
function safeName(name: string): string { return fileSchema.shape.name.parse(name); }
function inside(child: string, parent: string): boolean { const relative = path.relative(parent, child); return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative)); }

export function createLocalBackup(userDataPath: string, destinationRoot: string, liveOnly=false): string {
  const root = fs.realpathSync(destinationRoot), dataRoot = fs.realpathSync(userDataPath);
  if (inside(root, dataRoot)) throw new Error('Choose a backup location outside the app data folder.');
  const target = path.join(root, `Tillgrove-backup-${new Date().toISOString().replace(/[:.]/g, '-')}-${randomUUID().slice(0, 8)}`);
  fs.mkdirSync(target);
  try {
    const dbPath = path.join(target, databaseName), targetAttachments = path.join(target, 'attachments');
    fs.mkdirSync(targetAttachments);
    const attachmentRoot = path.join(dataRoot, 'attachments');
    const attachmentRootStat = fs.lstatSync(attachmentRoot);
    if (!attachmentRootStat.isDirectory() || attachmentRootStat.isSymbolicLink()) throw new Error('The current attachment folder is invalid.');
    if(liveOnly){
      const targetDb=new DatabaseSync(dbPath);
      try {
        targetDb.exec(schemaV2+migrationV3);
        copyKind(targetDb,path.join(dataRoot,databaseName),'live');
      } finally {targetDb.close()}
    }else getSqlite().prepare('VACUUM INTO ?').run(dbPath);
    const names = getSqlite().prepare('SELECT DISTINCT stored_name FROM attachments '+(liveOnly?"WHERE workspace_id IN (SELECT id FROM workspaces WHERE kind='live') ":"")+'ORDER BY stored_name').all() as { stored_name: string }[];
    const attachments = names.map(({ stored_name }) => {
      const name = safeName(stored_name), source = path.join(dataRoot, 'attachments', name), destination = path.join(targetAttachments, name);
      requireFile(source); fs.copyFileSync(source, destination, fs.constants.COPYFILE_EXCL);
      return { name, sha256: hashFile(destination) };
    });
    const manifest: Manifest = { format: 'trackbuddy-backup', version: 1, createdAt: new Date().toISOString(), database: { sha256: hashFile(dbPath) }, attachments };
    fs.writeFileSync(path.join(target, 'manifest.json'), JSON.stringify(manifest, null, 2), { flag: 'wx' });
    return target;
  } catch (error) { fs.rmSync(target, { recursive: true, force: true }); throw error; }
}

function validateBackup(directory: string): Manifest {
  const root = fs.realpathSync(directory), manifestFile = path.join(root, 'manifest.json');
  requireFile(manifestFile);
  if (fs.statSync(manifestFile).size > 10 * 1024 * 1024) throw new Error('Backup manifest is too large.');
  const manifest = manifestSchema.parse(JSON.parse(fs.readFileSync(manifestFile, 'utf8')));
  const attachmentDirectory = fs.lstatSync(path.join(root, 'attachments'));
  if (!attachmentDirectory.isDirectory() || attachmentDirectory.isSymbolicLink()) throw new Error('Backup attachment folder is invalid.');
  const database = path.join(root, databaseName); requireFile(database);
  if (hashFile(database) !== manifest.database.sha256) throw new Error('Backup database checksum does not match.');
  if (new Set(manifest.attachments.map((item) => item.name)).size !== manifest.attachments.length) throw new Error('Backup contains duplicate attachment names.');
  for (const item of manifest.attachments) { const file = path.join(root, 'attachments', safeName(item.name)); requireFile(file); if (hashFile(file) !== item.sha256) throw new Error(`Backup attachment ${item.name} is damaged.`); }
  const databaseProbe = new DatabaseSync(database, { readOnly: true });
  try {
    const version = Number((databaseProbe.prepare('PRAGMA user_version').get() as { user_version: number }).user_version);
    const integrity = databaseProbe.prepare('PRAGMA quick_check').get() as { quick_check: string };
    if (![2,3].includes(version) || integrity.quick_check !== 'ok') throw new Error('Backup database is unsupported or damaged.');
    const names = databaseProbe.prepare('SELECT DISTINCT stored_name FROM attachments ORDER BY stored_name').all() as { stored_name: string }[];
    const expected = names.map((item) => safeName(item.stored_name)).sort(), actual = manifest.attachments.map((item) => item.name).sort();
    if (JSON.stringify(expected) !== JSON.stringify(actual)) throw new Error('Backup does not contain every referenced attachment.');
  } finally { databaseProbe.close(); }
  return manifest;
}

export function recoverInterruptedRestore(userDataPath: string): void {
  const marker = path.join(userDataPath, markerName), rollback = path.join(userDataPath, rollbackName);
  if (!fs.existsSync(marker)) return;
  for (const name of [databaseName, 'attachments']) {
    const old = path.join(rollback, name), current = path.join(userDataPath, name);
    if (fs.existsSync(old)) { fs.rmSync(current, { recursive: true, force: true }); fs.renameSync(old, current); }
  }
  fs.rmSync(path.join(userDataPath, stageName), { recursive: true, force: true });
  fs.rmSync(marker, { force: true });
}

export function restoreLocalBackup(userDataPath: string, directory: string, cloudRestore=false): void {
  const source = fs.realpathSync(directory), dataRoot = fs.realpathSync(userDataPath);
  if (inside(source, dataRoot)) throw new Error('Choose a backup outside the app data folder.');
  const manifest = validateBackup(source), stage = path.join(dataRoot, stageName), rollback = path.join(dataRoot, rollbackName), marker = path.join(dataRoot, markerName);
  if (fs.existsSync(marker)) throw new Error('An interrupted restore must be recovered before continuing.');
  if (fs.existsSync(rollback)) fs.renameSync(rollback, path.join(dataRoot, `pre-restore-${randomUUID()}`));
  if (fs.existsSync(stage)) fs.rmSync(stage, { recursive: true, force: true });
  fs.mkdirSync(path.join(stage, 'attachments'), { recursive: true });
  try {
    fs.copyFileSync(path.join(source, databaseName), path.join(stage, databaseName), fs.constants.COPYFILE_EXCL);
    for (const item of manifest.attachments) fs.copyFileSync(path.join(source, 'attachments', item.name), path.join(stage, 'attachments', item.name), fs.constants.COPYFILE_EXCL);
    fs.copyFileSync(path.join(source, 'manifest.json'), path.join(stage, 'manifest.json'), fs.constants.COPYFILE_EXCL);
    validateBackup(stage);
    fs.mkdirSync(path.join(dataRoot, 'attachments'), { recursive: true });
    const currentAttachments = fs.lstatSync(path.join(dataRoot, 'attachments'));
    if (!currentAttachments.isDirectory() || currentAttachments.isSymbolicLink()) throw new Error('The current attachment folder is invalid.');
    const staged=new DatabaseSync(path.join(stage,databaseName));
    try {
      if(staged.prepare('PRAGMA user_version').get()?.user_version===2)staged.exec('BEGIN;'+migrationV3+'COMMIT;');
      if(cloudRestore){
        if(staged.prepare("SELECT id FROM workspaces WHERE kind!='live'").get())throw Error('Mixed cloud snapshot cannot safely replace live records.');
        if(staged.prepare("SELECT name FROM sqlite_master WHERE type IN ('trigger','view')").get())throw Error('Unexpected cloud database objects.');
        staged.exec("DELETE FROM achievements; DELETE FROM settings WHERE key LIKE 'guide:%' OR key LIKE 'demo:%';");
        copyKind(staged,path.join(dataRoot,databaseName),'practice');
        for(const item of staged.prepare("SELECT DISTINCT stored_name FROM attachments WHERE workspace_id IN (SELECT id FROM workspaces WHERE kind='practice')").all()){
          const name=safeName(String(item.stored_name)),file=path.join(dataRoot,'attachments',name);
          requireFile(file);
          fs.copyFileSync(file,path.join(stage,'attachments',name),fs.constants.COPYFILE_EXCL);
        }
      }
      if(staged.prepare('PRAGMA foreign_key_check').get()||staged.prepare('PRAGMA integrity_check').get()?.integrity_check!=='ok')throw Error('Restored database failed validation.');
    } finally {staged.close()}
    fs.mkdirSync(rollback);
    fs.writeFileSync(marker, 'restore in progress', { flag: 'wx' });
    closeDatabase();
    if (['-wal', '-shm'].some((suffix) => fs.existsSync(path.join(dataRoot, `${databaseName}${suffix}`)))) throw new Error('Close any other Tillgrove processes before restoring.');
    fs.renameSync(path.join(dataRoot, databaseName), path.join(rollback, databaseName));
    const attachments = path.join(dataRoot, 'attachments');
    if (fs.existsSync(attachments)) fs.renameSync(attachments, path.join(rollback, 'attachments'));
    fs.renameSync(path.join(stage, databaseName), path.join(dataRoot, databaseName));
    fs.renameSync(path.join(stage, 'attachments'), attachments);
    fs.rmSync(marker);
    fs.rmSync(stage, { recursive: true, force: true });
  } catch (error) { recoverInterruptedRestore(dataRoot); if (!fs.existsSync(marker)) openDatabase(dataRoot); throw error; }
}

/** Build a new database from an allowlist so discarded SQLite pages never enter a vault. */
function copyKind(db:DatabaseSync,source:string,kind:'live'|'practice'){
 db.prepare('ATTACH DATABASE ? AS src').run(source);
 const ids=`SELECT id FROM src.workspaces WHERE kind='${kind}'`;
 db.exec('PRAGMA foreign_keys=ON; BEGIN;');
 try {
  db.exec(`INSERT INTO main.workspaces SELECT * FROM src.workspaces WHERE id IN (${ids})`);
  for(const table of ['accounts','categories','journal_entries','contacts','tax_rates','documents','recurring_rules','budgets','attachments','audit_log']){
   db.exec(`INSERT INTO main.${table} SELECT * FROM src.${table} WHERE workspace_id IN (${ids})`);
  }
  for(const [table,column,parent] of [['document_lines','document_id','documents'],['journal_lines','journal_id','journal_entries'],['recurring_occurrences','rule_id','recurring_rules']]){
   db.exec(`INSERT INTO main.${table} SELECT * FROM src.${table} WHERE ${column} IN (SELECT id FROM src.${parent} WHERE workspace_id IN (${ids}))`);
  }
  db.exec(`INSERT INTO main.settings SELECT * FROM src.settings WHERE key IN (SELECT 'exchange-rates:'||id FROM src.workspaces WHERE id IN (${ids}))`);
  if(kind==='live'){
   db.exec("INSERT INTO main.settings SELECT * FROM src.settings WHERE key IN ('pin_verifier','app_theme'); INSERT INTO main.webauthn_credentials SELECT * FROM src.webauthn_credentials;");
  }else{
   db.exec("INSERT INTO main.achievements SELECT * FROM src.achievements; INSERT INTO main.settings SELECT * FROM src.settings WHERE key LIKE 'guide:%' OR key LIKE 'demo:%';");
  }
  if(db.prepare('PRAGMA main.foreign_key_check').get()||db.prepare('SELECT 1 FROM main.attachments a LEFT JOIN main.journal_entries j ON a.journal_id=j.id AND a.workspace_id=j.workspace_id WHERE j.id IS NULL').get())throw Error('Inconsistent workspace references.');
  db.exec('COMMIT');
 }catch(error){db.exec('ROLLBACK');throw error}
 finally{db.exec('DETACH DATABASE src')}
}
