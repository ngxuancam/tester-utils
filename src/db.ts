import { Database } from 'bun:sqlite';
import { join } from 'path';

const db = new Database(join(process.cwd(), 'data.db'));

// Enable foreign keys
db.run('PRAGMA foreign_keys = ON');

// Initialize schema
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    fingerprint TEXT UNIQUE NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_seen DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS workspaces (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS note_groups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    workspace_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (workspace_id) REFERENCES workspaces(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    group_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (group_id) REFERENCES note_groups(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_users_fingerprint ON users(fingerprint);
  CREATE INDEX IF NOT EXISTS idx_workspaces_user ON workspaces(user_id);
  CREATE INDEX IF NOT EXISTS idx_note_groups_workspace ON note_groups(workspace_id);
  CREATE INDEX IF NOT EXISTS idx_notes_group ON notes(group_id);
`);

// User queries
export const findOrCreateUser = (fingerprint: string) => {
  const stmt = db.prepare(`
    INSERT INTO users (fingerprint) VALUES (?)
    ON CONFLICT(fingerprint) DO UPDATE SET last_seen = CURRENT_TIMESTAMP
    RETURNING *
  `);
  return stmt.get(fingerprint);
};

export const getUser = (id: number) => {
  const stmt = db.prepare('SELECT * FROM users WHERE id = ?');
  return stmt.get(id);
};

// Workspace queries
export const createWorkspace = (userId: number, name: string) => {
  const stmt = db.prepare(
    'INSERT INTO workspaces (user_id, name) VALUES (?, ?) RETURNING *'
  );
  return stmt.get(userId, name);
};

export const getWorkspaces = (userId: number) => {
  const stmt = db.prepare('SELECT * FROM workspaces WHERE user_id = ?');
  return stmt.all(userId);
};

export const deleteWorkspace = (id: number, userId: number) => {
  const stmt = db.prepare(
    'DELETE FROM workspaces WHERE id = ? AND user_id = ?'
  );
  return stmt.run(id, userId);
};

// Note group queries
export const createNoteGroup = (workspaceId: number, name: string) => {
  const stmt = db.prepare(
    'INSERT INTO note_groups (workspace_id, name) VALUES (?, ?) RETURNING *'
  );
  return stmt.get(workspaceId, name);
};

export const getNoteGroups = (workspaceId: number) => {
  const stmt = db.prepare('SELECT * FROM note_groups WHERE workspace_id = ?');
  return stmt.all(workspaceId);
};

export const deleteNoteGroup = (id: number) => {
  const stmt = db.prepare('DELETE FROM note_groups WHERE id = ?');
  return stmt.run(id);
};

// Note queries
export const createNote = (groupId: number, title: string, content: string) => {
  const stmt = db.prepare(
    'INSERT INTO notes (group_id, title, content) VALUES (?, ?, ?) RETURNING *'
  );
  return stmt.get(groupId, title, content);
};

export const getNotes = (groupId: number) => {
  const stmt = db.prepare('SELECT * FROM notes WHERE group_id = ?');
  return stmt.all(groupId);
};

export const updateNote = (id: number, title: string, content: string) => {
  const stmt = db.prepare(
    'UPDATE notes SET title = ?, content = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? RETURNING *'
  );
  return stmt.get(title, content, id);
};

export const deleteNote = (id: number) => {
  const stmt = db.prepare('DELETE FROM notes WHERE id = ?');
  return stmt.run(id);
};

export default db;
