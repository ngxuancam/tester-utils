/**
 * Custom hooks for Tester Toolkit
 */
import { useCallback, useMemo, useState } from 'react';

import { useDebouncedValue, useLocalStorage } from '@mantine/hooks';

import type {
  FileType,
  PreviewFile,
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
 * Hook for managing file storage with localStorage persistence
 */
export const useFileStorage = () => {
  // Use localStorage for persistence
  const [files, setFiles] = useLocalStorage<StorageFile[]>({
    key: 'tester-toolkit-files',
    defaultValue: [],
    serialize: (value) => {
      // Convert Blob to base64 for storage
      return JSON.stringify(
        value.map((f) => ({
          ...f,
          blob: null, // Blobs cannot be stored in localStorage
          blobData: null,
        }))
      );
    },
    deserialize: (value) => {
      if (!value) return [];
      try {
        return JSON.parse(value);
      } catch {
        return [];
      }
    },
  });

  const [folders, setFolders] = useLocalStorage<StorageFolder[]>({
    key: 'tester-toolkit-folders',
    defaultValue: [],
  });

  // Notes storage
  const [notes, setNotes] = useLocalStorage<StorageNote[]>({
    key: 'tester-toolkit-notes',
    defaultValue: [],
  });

  // In-memory blob storage (not persisted)
  const [blobCache, setBlobCache] = useState<Map<string, Blob>>(new Map());

  // Add file to storage
  const addFile = useCallback(
    (
      name: string,
      type: FileType,
      mimeType: string,
      blob: Blob,
      content?: string,
      parentId: string | null = null
    ): StorageFile => {
      const id = generateId('file');
      const file: StorageFile = {
        id,
        name,
        type,
        mimeType,
        blob,
        content,
        createdAt: new Date(),
        parentId,
      };

      // Store blob in cache
      setBlobCache((prev) => {
        const next = new Map(prev);
        next.set(id, blob);
        return next;
      });

      setFiles((prev) => [...prev, file]);
      return file;
    },
    [setFiles]
  );

  // Delete file from storage
  const deleteFile = useCallback(
    (id: string) => {
      setBlobCache((prev) => {
        const next = new Map(prev);
        next.delete(id);
        return next;
      });
      setFiles((prev) => prev.filter((f) => f.id !== id));
    },
    [setFiles]
  );

  // Move file to different folder
  const moveFile = useCallback(
    (fileId: string, newParentId: string | null) => {
      setFiles((prev) =>
        prev.map((f) => (f.id === fileId ? { ...f, parentId: newParentId } : f))
      );
    },
    [setFiles]
  );

  // Add note
  const addNote = useCallback(
    (
      title: string,
      content: string,
      parentId: string | null = null
    ): StorageNote => {
      const note: StorageNote = {
        id: generateId('note'),
        title,
        content,
        parentId,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      setNotes((prev) => [...prev, note]);
      return note;
    },
    [setNotes]
  );

  // Update note
  const updateNote = useCallback(
    (id: string, title: string, content: string) => {
      setNotes((prev) =>
        prev.map((n) =>
          n.id === id ? { ...n, title, content, updatedAt: new Date() } : n
        )
      );
    },
    [setNotes]
  );

  // Delete note
  const deleteNote = useCallback(
    (id: string) => {
      setNotes((prev) => prev.filter((n) => n.id !== id));
    },
    [setNotes]
  );

  // Move note to different folder
  const moveNote = useCallback(
    (noteId: string, newParentId: string | null) => {
      setNotes((prev) =>
        prev.map((n) => (n.id === noteId ? { ...n, parentId: newParentId } : n))
      );
    },
    [setNotes]
  );

  // Move folder to different parent
  const moveFolder = useCallback(
    (folderId: string, newParentId: string | null) => {
      // Prevent moving folder into itself or its descendants
      const getDescendantIds = (parentId: string): string[] => {
        const children = folders.filter((f) => f.parentId === parentId);
        return [parentId, ...children.flatMap((c) => getDescendantIds(c.id))];
      };

      const descendantIds = getDescendantIds(folderId);
      if (newParentId && descendantIds.includes(newParentId)) {
        return false; // Cannot move folder into its own descendant
      }

      setFolders((prev) =>
        prev.map((f) =>
          f.id === folderId ? { ...f, parentId: newParentId } : f
        )
      );
      return true;
    },
    [folders, setFolders]
  );

  // Generic move item function
  const moveItem = useCallback(
    (
      itemId: string,
      itemType: StorageItemType,
      newParentId: string | null
    ): boolean => {
      switch (itemType) {
        case 'file':
          moveFile(itemId, newParentId);
          return true;
        case 'note':
          moveNote(itemId, newParentId);
          return true;
        case 'folder':
          return moveFolder(itemId, newParentId);
        default:
          return false;
      }
    },
    [moveFile, moveNote, moveFolder]
  );

  // Add folder
  const addFolder = useCallback(
    (name: string, parentId: string | null = null): StorageFolder => {
      const folder: StorageFolder = {
        id: generateId('folder'),
        name,
        parentId,
        createdAt: new Date(),
      };
      setFolders((prev) => [...prev, folder]);
      return folder;
    },
    [setFolders]
  );

  // Delete folder and all its contents recursively
  const deleteFolder = useCallback(
    (id: string) => {
      const getChildFolderIds = (parentId: string): string[] => {
        const children = folders.filter((f) => f.parentId === parentId);
        return [parentId, ...children.flatMap((c) => getChildFolderIds(c.id))];
      };

      const folderIdsToDelete = getChildFolderIds(id);

      // Delete blobs from cache
      files
        .filter((f) => f.parentId && folderIdsToDelete.includes(f.parentId))
        .forEach((f) => {
          setBlobCache((prev) => {
            const next = new Map(prev);
            next.delete(f.id);
            return next;
          });
        });

      setFolders((prev) =>
        prev.filter((f) => !folderIdsToDelete.includes(f.id))
      );
      setFiles((prev) =>
        prev.filter(
          (f) => f.parentId === null || !folderIdsToDelete.includes(f.parentId)
        )
      );
      // Also delete notes in deleted folders
      setNotes((prev) =>
        prev.filter(
          (n) => n.parentId === null || !folderIdsToDelete.includes(n.parentId)
        )
      );
    },
    [folders, files, setFolders, setFiles, setNotes]
  );

  // Rename folder
  const renameFolder = useCallback(
    (id: string, newName: string) => {
      setFolders((prev) =>
        prev.map((f) => (f.id === id ? { ...f, name: newName } : f))
      );
    },
    [setFolders]
  );

  // Get files in a folder
  const getFilesInFolder = useCallback(
    (folderId: string | null) => {
      return files.filter((f) => f.parentId === folderId);
    },
    [files]
  );

  // Get subfolders
  const getSubfolders = useCallback(
    (parentId: string | null) => {
      return folders.filter((f) => f.parentId === parentId);
    },
    [folders]
  );

  // Get folder size (recursive)
  const getFolderSize = useCallback(
    (folderId: string | null): number => {
      const directFiles = files.filter((f) => f.parentId === folderId);
      const directSize = directFiles.reduce(
        (acc, f) => acc + (f.blob?.size || 0),
        0
      );

      const subFolders = folders.filter((f) => f.parentId === folderId);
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
      const directCount = files.filter((f) => f.parentId === folderId).length;
      const subFolders = folders.filter((f) => f.parentId === folderId);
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
      return notes.filter((n) => n.parentId === folderId);
    },
    [notes]
  );

  // Get note count in folder (recursive)
  const getNoteCount = useCallback(
    (folderId: string | null): number => {
      const directCount = notes.filter((n) => n.parentId === folderId).length;
      const subFolders = folders.filter((f) => f.parentId === folderId);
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
    const totalSize = files.reduce((acc, f) => acc + (f.blob?.size || 0), 0);
    const byType = files.reduce(
      (acc, f) => {
        acc[f.type] = (acc[f.type] || 0) + 1;
        return acc;
      },
      {} as Record<FileType, number>
    );

    return {
      totalFiles: files.length,
      totalFolders: folders.length,
      totalSize: formatFileSize(totalSize),
      byType,
    };
  }, [files, folders]);

  // Clear all storage
  const clearStorage = useCallback(() => {
    setBlobCache(new Map());
    setFiles([]);
    setFolders([]);
    setNotes([]);
  }, [setFiles, setFolders, setNotes]);

  // Get blob from cache
  const getBlob = useCallback(
    (fileId: string): Blob | undefined => {
      return blobCache.get(fileId);
    },
    [blobCache]
  );

  return {
    files,
    folders,
    notes,
    stats,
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

/**
 * Hook for managing file preview
 */
export const useFilePreview = () => {
  const [previewFile, setPreviewFile] = useState<PreviewFile | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const openPreview = useCallback((file: PreviewFile) => {
    setPreviewFile(file);
    setIsOpen(true);
  }, []);

  const closePreview = useCallback(() => {
    setIsOpen(false);
    setPreviewFile(null);
  }, []);

  return {
    previewFile,
    isOpen,
    openPreview,
    closePreview,
    setPreviewFile,
  };
};

/**
 * Hook for debounced search
 */
export const useSearch = (delay: number = 300) => {
  const [searchValue, setSearchValue] = useState('');
  const [debouncedSearch] = useDebouncedValue(searchValue, delay);

  const clearSearch = useCallback(() => {
    setSearchValue('');
  }, []);

  return {
    searchValue,
    setSearchValue,
    debouncedSearch,
    clearSearch,
  };
};

/**
 * Hook for expanded folders state
 */
export const useExpandedFolders = () => {
  const [expandedFolders, setExpandedFolders] = useLocalStorage<string[]>({
    key: 'tester-toolkit-expanded-folders',
    defaultValue: [],
  });

  const toggleFolder = useCallback(
    (folderId: string) => {
      setExpandedFolders((prev) => {
        if (prev.includes(folderId)) {
          return prev.filter((id) => id !== folderId);
        }
        return [...prev, folderId];
      });
    },
    [setExpandedFolders]
  );

  const expandFolder = useCallback(
    (folderId: string) => {
      setExpandedFolders((prev) => {
        if (!prev.includes(folderId)) {
          return [...prev, folderId];
        }
        return prev;
      });
    },
    [setExpandedFolders]
  );

  const collapseFolder = useCallback(
    (folderId: string) => {
      setExpandedFolders((prev) => prev.filter((id) => id !== folderId));
    },
    [setExpandedFolders]
  );

  const isExpanded = useCallback(
    (folderId: string) => {
      return expandedFolders.includes(folderId);
    },
    [expandedFolders]
  );

  const collapseAll = useCallback(() => {
    setExpandedFolders([]);
  }, [setExpandedFolders]);

  const expandAll = useCallback(
    (folderIds: string[]) => {
      setExpandedFolders(folderIds);
    },
    [setExpandedFolders]
  );

  return {
    expandedFolders,
    toggleFolder,
    expandFolder,
    collapseFolder,
    isExpanded,
    collapseAll,
    expandAll,
  };
};

export default {
  useFileStorage,
  useFilePreview,
  useSearch,
  useExpandedFolders,
};
