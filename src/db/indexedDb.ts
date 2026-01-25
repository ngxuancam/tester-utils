/**
 * IndexedDB storage using Dexie.js
 * Provides persistent storage for files, folders, and notes
 */
import Dexie, { type EntityTable } from 'dexie';

import type { FileType } from '../types/toolkit.types';

// Database schema interfaces
export interface DbStorageFile {
  id: string;
  name: string;
  type: FileType;
  mimeType: string;
  blob: Blob;
  content?: string;
  createdAt: Date;
  parentId: string | null;
}

export interface DbStorageFolder {
  id: string;
  name: string;
  parentId: string | null;
  createdAt: Date;
}

export interface DbStorageNote {
  id: string;
  title: string;
  content: string;
  parentId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface DbApiRequest {
  id: string;
  method: string;
  url: string;
  headers: Record<string, string>;
  body?: string;
  response?: {
    status: number;
    statusText: string;
    headers: Record<string, string>;
    body: string;
    time: number;
  };
  createdAt: Date;
}

export interface DbEnvironment {
  id: string;
  name: string;
  variables: Record<string, string>;
  isActive: boolean;
  createdAt: Date;
}

// Dexie database class
class TesterUtilsDb extends Dexie {
  files!: EntityTable<DbStorageFile, 'id'>;
  folders!: EntityTable<DbStorageFolder, 'id'>;
  notes!: EntityTable<DbStorageNote, 'id'>;
  apiRequests!: EntityTable<DbApiRequest, 'id'>;
  environments!: EntityTable<DbEnvironment, 'id'>;

  constructor() {
    super('TesterUtilsDb');

    this.version(1).stores({
      files: 'id, name, type, parentId, createdAt',
      folders: 'id, name, parentId, createdAt',
      notes: 'id, title, parentId, createdAt, updatedAt',
      apiRequests: 'id, method, url, createdAt',
      environments: 'id, name, isActive, createdAt',
    });
  }
}

// Singleton instance
export const db = new TesterUtilsDb();

// File operations
export const fileOperations = {
  async getAll(): Promise<DbStorageFile[]> {
    return await db.files.toArray();
  },

  async getById(id: string): Promise<DbStorageFile | undefined> {
    return await db.files.get(id);
  },

  async getByParentId(parentId: string | null): Promise<DbStorageFile[]> {
    return await db.files
      .where('parentId')
      .equals(parentId ?? '')
      .toArray();
  },

  async add(file: DbStorageFile): Promise<string> {
    return await db.files.add(file);
  },

  async update(id: string, updates: Partial<DbStorageFile>): Promise<number> {
    return await db.files.update(id, updates);
  },

  async delete(id: string): Promise<void> {
    await db.files.delete(id);
  },

  async deleteByParentId(parentId: string): Promise<number> {
    return await db.files.where('parentId').equals(parentId).delete();
  },

  async clear(): Promise<void> {
    await db.files.clear();
  },
};

// Folder operations
export const folderOperations = {
  async getAll(): Promise<DbStorageFolder[]> {
    return await db.folders.toArray();
  },

  async getById(id: string): Promise<DbStorageFolder | undefined> {
    return await db.folders.get(id);
  },

  async getByParentId(parentId: string | null): Promise<DbStorageFolder[]> {
    return await db.folders
      .where('parentId')
      .equals(parentId ?? '')
      .toArray();
  },

  async add(folder: DbStorageFolder): Promise<string> {
    return await db.folders.add(folder);
  },

  async update(id: string, updates: Partial<DbStorageFolder>): Promise<number> {
    return await db.folders.update(id, updates);
  },

  async delete(id: string): Promise<void> {
    await db.folders.delete(id);
  },

  async clear(): Promise<void> {
    await db.folders.clear();
  },

  // Recursively delete folder and all contents
  async deleteRecursive(id: string): Promise<void> {
    // Get all subfolders
    const subfolders = await this.getByParentId(id);
    for (const subfolder of subfolders) {
      await this.deleteRecursive(subfolder.id);
    }

    // Delete all files in this folder
    await fileOperations.deleteByParentId(id);

    // Delete all notes in this folder
    await noteOperations.deleteByParentId(id);

    // Delete the folder itself
    await this.delete(id);
  },
};

// Note operations
export const noteOperations = {
  async getAll(): Promise<DbStorageNote[]> {
    return await db.notes.toArray();
  },

  async getById(id: string): Promise<DbStorageNote | undefined> {
    return await db.notes.get(id);
  },

  async getByParentId(parentId: string | null): Promise<DbStorageNote[]> {
    return await db.notes
      .where('parentId')
      .equals(parentId ?? '')
      .toArray();
  },

  async add(note: DbStorageNote): Promise<string> {
    return await db.notes.add(note);
  },

  async update(id: string, updates: Partial<DbStorageNote>): Promise<number> {
    return await db.notes.update(id, updates);
  },

  async delete(id: string): Promise<void> {
    await db.notes.delete(id);
  },

  async deleteByParentId(parentId: string): Promise<number> {
    return await db.notes.where('parentId').equals(parentId).delete();
  },

  async clear(): Promise<void> {
    await db.notes.clear();
  },
};

// API Request operations
export const apiRequestOperations = {
  async getAll(): Promise<DbApiRequest[]> {
    return await db.apiRequests.orderBy('createdAt').reverse().toArray();
  },

  async getRecent(limit: number = 50): Promise<DbApiRequest[]> {
    return await db.apiRequests
      .orderBy('createdAt')
      .reverse()
      .limit(limit)
      .toArray();
  },

  async add(request: DbApiRequest): Promise<string> {
    // Keep only last 50 requests
    const count = await db.apiRequests.count();
    if (count >= 50) {
      const oldest = await db.apiRequests.orderBy('createdAt').first();
      if (oldest) {
        await db.apiRequests.delete(oldest.id);
      }
    }
    return await db.apiRequests.add(request);
  },

  async delete(id: string): Promise<void> {
    await db.apiRequests.delete(id);
  },

  async clear(): Promise<void> {
    await db.apiRequests.clear();
  },
};

// Environment operations
export const environmentOperations = {
  async getAll(): Promise<DbEnvironment[]> {
    return await db.environments.toArray();
  },

  async getActive(): Promise<DbEnvironment | undefined> {
    return await db.environments.where('isActive').equals(1).first();
  },

  async add(env: DbEnvironment): Promise<string> {
    return await db.environments.add(env);
  },

  async update(id: string, updates: Partial<DbEnvironment>): Promise<number> {
    return await db.environments.update(id, updates);
  },

  async setActive(id: string): Promise<void> {
    // Deactivate all environments
    await db.environments.toCollection().modify({ isActive: false });
    // Activate the selected one
    await db.environments.update(id, { isActive: true });
  },

  async delete(id: string): Promise<void> {
    await db.environments.delete(id);
  },

  async clear(): Promise<void> {
    await db.environments.clear();
  },
};

// Clear all data
export const clearAllData = async (): Promise<void> => {
  await Promise.all([
    db.files.clear(),
    db.folders.clear(),
    db.notes.clear(),
    db.apiRequests.clear(),
    db.environments.clear(),
  ]);
};

export default db;
