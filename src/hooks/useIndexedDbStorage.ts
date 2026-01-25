/**
 * Custom hooks for IndexedDB storage using Dexie.js
 * Provides persistent storage for files, folders, and notes with blob support
 */
import { useCallback, useEffect, useMemo, useState } from 'react';

import { useLiveQuery } from 'dexie-react-hooks';

import type {
  DbStorageFile,
  DbStorageFolder,
  DbStorageNote,
} from '../db/indexedDb';
import {
  db,
  fileOperations,
  folderOperations,
  noteOperations,
} from '../db/indexedDb';
import type {
  FileType,
  StorageFile,
  StorageFolder,
  StorageItemType,
  StorageNote,
  StorageStats,
} from '../types/toolkit.types';
import { formatFileSize } from '../utils/fileSize';

/**
 * Generate unique ID
 */
const generateId = (prefix: string): string => {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
};

/**
 * Hook for managing file storage with IndexedDB persistence
 */
export const useIndexedDbStorage = () => {
  const [isLoading, setIsLoading] = useState(true);

  // Use Dexie live queries for reactive data
  const files = useLiveQuery(() => db.files.toArray(), [], []) as StorageFile[];
  const folders = useLiveQuery(
    () => db.folders.toArray(),
    [],
    []
  ) as StorageFolder[];
  const notes = useLiveQuery(() => db.notes.toArray(), [], []) as StorageNote[];

  useEffect(() => {
    if (files !== undefined && folders !== undefined && notes !== undefined) {
      setIsLoading(false);
    }
  }, [files, folders, notes]);

  // Add file to storage
  const addFile = useCallback(
    async (
      name: string,
      type: FileType,
      mimeType: string,
      blob: Blob,
      content?: string,
      parentId: string | null = null
    ): Promise<StorageFile> => {
      const id = generateId('file');
      const file: DbStorageFile = {
        id,
        name,
        type,
        mimeType,
        blob,
        content,
        createdAt: new Date(),
        parentId,
      };

      await fileOperations.add(file);
      return file as StorageFile;
    },
    []
  );

  // Delete file from storage
  const deleteFile = useCallback(async (id: string) => {
    await fileOperations.delete(id);
  }, []);

  // Move file to different folder
  const moveFile = useCallback(
    async (fileId: string, newParentId: string | null) => {
      await fileOperations.update(fileId, { parentId: newParentId });
    },
    []
  );

  // Add note
  const addNote = useCallback(
    async (
      title: string,
      content: string,
      parentId: string | null = null
    ): Promise<StorageNote> => {
      const note: DbStorageNote = {
        id: generateId('note'),
        title,
        content,
        parentId,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      await noteOperations.add(note);
      return note as StorageNote;
    },
    []
  );

  // Update note
  const updateNote = useCallback(
    async (id: string, title: string, content: string) => {
      await noteOperations.update(id, {
        title,
        content,
        updatedAt: new Date(),
      });
    },
    []
  );

  // Delete note
  const deleteNote = useCallback(async (id: string) => {
    await noteOperations.delete(id);
  }, []);

  // Move note to different folder
  const moveNote = useCallback(
    async (noteId: string, newParentId: string | null) => {
      await noteOperations.update(noteId, { parentId: newParentId });
    },
    []
  );

  // Move folder to different parent
  const moveFolder = useCallback(
    async (folderId: string, newParentId: string | null): Promise<boolean> => {
      // Prevent moving folder into itself or its descendants
      const getDescendantIds = async (parentId: string): Promise<string[]> => {
        const children = await folderOperations.getByParentId(parentId);
        const descendantArrays = await Promise.all(
          children.map((c) => getDescendantIds(c.id))
        );
        return [parentId, ...descendantArrays.flat()];
      };

      const descendantIds = await getDescendantIds(folderId);
      if (newParentId && descendantIds.includes(newParentId)) {
        return false; // Cannot move folder into its own descendant
      }

      await folderOperations.update(folderId, { parentId: newParentId });
      return true;
    },
    []
  );

  // Generic move item function
  const moveItem = useCallback(
    async (
      itemId: string,
      itemType: StorageItemType,
      newParentId: string | null
    ): Promise<boolean> => {
      switch (itemType) {
        case 'file':
          await moveFile(itemId, newParentId);
          return true;
        case 'note':
          await moveNote(itemId, newParentId);
          return true;
        case 'folder':
          return await moveFolder(itemId, newParentId);
        default:
          return false;
      }
    },
    [moveFile, moveNote, moveFolder]
  );

  // Add folder
  const addFolder = useCallback(
    async (
      name: string,
      parentId: string | null = null
    ): Promise<StorageFolder> => {
      const folder: DbStorageFolder = {
        id: generateId('folder'),
        name,
        parentId,
        createdAt: new Date(),
      };
      await folderOperations.add(folder);
      return folder as StorageFolder;
    },
    []
  );

  // Delete folder and all its contents recursively
  const deleteFolder = useCallback(async (id: string) => {
    await folderOperations.deleteRecursive(id);
  }, []);

  // Rename folder
  const renameFolder = useCallback(async (id: string, newName: string) => {
    await folderOperations.update(id, { name: newName });
  }, []);

  // Get files in a folder
  const getFilesInFolder = useCallback(
    (folderId: string | null) => {
      return (files || []).filter((f) => f.parentId === folderId);
    },
    [files]
  );

  // Get subfolders
  const getSubfolders = useCallback(
    (parentId: string | null) => {
      return (folders || []).filter((f) => f.parentId === parentId);
    },
    [folders]
  );

  // Get folder size (recursive)
  const getFolderSize = useCallback(
    (folderId: string | null): number => {
      const directFiles = (files || []).filter((f) => f.parentId === folderId);
      const directSize = directFiles.reduce(
        (acc, f) => acc + (f.blob?.size || 0),
        0
      );

      const subFolders = (folders || []).filter((f) => f.parentId === folderId);
      const subSize = subFolders.reduce(
        (acc, f) => acc + getFolderSize(f.id),
        0
      );

      return directSize + subSize;
    },
    [files, folders]
  );

  // Get file count in folder (recursive)
  const getFileCount = useCallback(
    (folderId: string | null): number => {
      const directCount = (files || []).filter(
        (f) => f.parentId === folderId
      ).length;
      const subFolders = (folders || []).filter((f) => f.parentId === folderId);
      const subCount = subFolders.reduce(
        (acc, f) => acc + getFileCount(f.id),
        0
      );
      return directCount + subCount;
    },
    [files, folders]
  );

  // Get notes in a folder
  const getNotesInFolder = useCallback(
    (folderId: string | null) => {
      return (notes || []).filter((n) => n.parentId === folderId);
    },
    [notes]
  );

  // Get note count in folder (recursive)
  const getNoteCount = useCallback(
    (folderId: string | null): number => {
      const directCount = (notes || []).filter(
        (n) => n.parentId === folderId
      ).length;
      const subFolders = (folders || []).filter((f) => f.parentId === folderId);
      const subCount = subFolders.reduce(
        (acc, f) => acc + getNoteCount(f.id),
        0
      );
      return directCount + subCount;
    },
    [notes, folders]
  );

  // Get total item count in folder (files + notes, recursive)
  const getItemCount = useCallback(
    (folderId: string | null): number => {
      return getFileCount(folderId) + getNoteCount(folderId);
    },
    [getFileCount, getNoteCount]
  );

  // Calculate storage stats
  const stats = useMemo<StorageStats>(() => {
    const totalSize = (files || []).reduce(
      (acc, f) => acc + (f.blob?.size || 0),
      0
    );
    const byType = (files || []).reduce(
      (acc, f) => {
        acc[f.type] = (acc[f.type] || 0) + 1;
        return acc;
      },
      {} as Record<FileType, number>
    );

    return {
      totalFiles: (files || []).length,
      totalFolders: (folders || []).length,
      totalSize: formatFileSize(totalSize),
      byType,
    };
  }, [files, folders]);

  // Clear all storage
  const clearStorage = useCallback(async () => {
    await Promise.all([
      fileOperations.clear(),
      folderOperations.clear(),
      noteOperations.clear(),
    ]);
  }, []);

  // Get blob from file
  const getBlob = useCallback(
    (fileId: string): Blob | undefined => {
      const file = (files || []).find((f) => f.id === fileId);
      return file?.blob;
    },
    [files]
  );

  return {
    files: files || [],
    folders: folders || [],
    notes: notes || [],
    stats,
    isLoading,
    addFile,
    deleteFile,
    moveFile,
    addNote,
    updateNote,
    deleteNote,
    moveNote,
    addFolder,
    deleteFolder,
    renameFolder,
    moveFolder,
    moveItem,
    getFilesInFolder,
    getSubfolders,
    getNotesInFolder,
    getFolderSize,
    getFileCount,
    getNoteCount,
    getItemCount,
    clearStorage,
    getBlob,
  };
};

export default useIndexedDbStorage;
