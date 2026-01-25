/**
 * Workspace Export/Import utilities
 * Export/Import entire workspace structure as ZIP file
 */
import JSZip from 'jszip';

import type {
  DbStorageFile,
  DbStorageFolder,
  DbStorageNote,
} from '../db/indexedDb';

export interface WorkspaceExport {
  version: string;
  exportedAt: string;
  folders: DbStorageFolder[];
  files: Array<Omit<DbStorageFile, 'blob'> & { fileName: string }>;
  notes: DbStorageNote[];
}

/**
 * Export workspace to ZIP file
 */
export const exportWorkspace = async (
  files: DbStorageFile[],
  folders: DbStorageFolder[],
  notes: DbStorageNote[]
): Promise<Blob> => {
  const zip = new JSZip();

  // Create manifest
  const manifest: WorkspaceExport = {
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    folders: folders.map((f) => ({
      id: f.id,
      name: f.name,
      parentId: f.parentId,
      createdAt: f.createdAt,
    })),
    files: files.map((f) => ({
      id: f.id,
      name: f.name,
      type: f.type,
      mimeType: f.mimeType,
      content: f.content,
      createdAt: f.createdAt,
      parentId: f.parentId,
      fileName: `files/${f.id}_${f.name}`,
    })),
    notes: notes.map((n) => ({
      id: n.id,
      title: n.title,
      content: n.content,
      parentId: n.parentId,
      createdAt: n.createdAt,
      updatedAt: n.updatedAt,
    })),
  };

  // Add manifest
  zip.file('manifest.json', JSON.stringify(manifest, null, 2));

  // Add files folder
  const filesFolder = zip.folder('files');
  if (filesFolder) {
    for (const file of files) {
      if (file.blob) {
        filesFolder.file(`${file.id}_${file.name}`, file.blob);
      }
    }
  }

  // Generate ZIP
  return await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
};

/**
 * Import workspace from ZIP file
 */
export const importWorkspace = async (
  zipFile: File
): Promise<{
  folders: DbStorageFolder[];
  files: DbStorageFile[];
  notes: DbStorageNote[];
}> => {
  const zip = await JSZip.loadAsync(zipFile);

  // Read manifest
  const manifestFile = zip.file('manifest.json');
  if (!manifestFile) {
    throw new Error('Invalid workspace file: manifest.json not found');
  }

  const manifestContent = await manifestFile.async('string');
  const manifest: WorkspaceExport = JSON.parse(manifestContent);

  if (!manifest.version) {
    throw new Error('Invalid manifest: version not found');
  }

  // Parse folders
  const folders: DbStorageFolder[] = manifest.folders.map((f) => ({
    ...f,
    createdAt: new Date(f.createdAt),
  }));

  // Parse notes
  const notes: DbStorageNote[] = manifest.notes.map((n) => ({
    ...n,
    createdAt: new Date(n.createdAt),
    updatedAt: new Date(n.updatedAt),
  }));

  // Parse files with blobs
  const files: DbStorageFile[] = [];
  for (const fileInfo of manifest.files) {
    const fileEntry = zip.file(fileInfo.fileName);
    if (fileEntry) {
      const blob = await fileEntry.async('blob');
      files.push({
        id: fileInfo.id,
        name: fileInfo.name,
        type: fileInfo.type,
        mimeType: fileInfo.mimeType,
        content: fileInfo.content,
        createdAt: new Date(fileInfo.createdAt),
        parentId: fileInfo.parentId,
        blob: new Blob([blob], { type: fileInfo.mimeType }),
      });
    }
  }

  return { folders, files, notes };
};

/**
 * Download blob as file
 */
export const downloadBlob = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

/**
 * Generate workspace export filename
 */
export const generateExportFilename = (): string => {
  const date = new Date().toISOString().split('T')[0];
  return `tester-utils-workspace-${date}.zip`;
};
