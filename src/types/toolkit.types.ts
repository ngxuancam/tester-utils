/**
 * Common types for the Tester Toolkit
 */

// File types
export type FileType = 'text' | 'image' | 'audio' | 'binary';

// Text format options
export type TextFormat = 'plain' | 'html' | 'markdown' | 'json';

// Image format options
export type ImageFormat = 'png' | 'jpeg' | 'webp';

// Position options
export type Position =
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'center';

// Storage file interface
export interface StorageFile {
  id: string;
  name: string;
  type: FileType;
  mimeType: string;
  blob: Blob;
  content?: string;
  createdAt: Date;
  parentId: string | null;
}

// Storage folder interface
export interface StorageFolder {
  id: string;
  name: string;
  parentId: string | null;
  createdAt: Date;
  isExpanded?: boolean;
}

// Preview file interface
export interface PreviewFile {
  id: string;
  name: string;
  type: FileType;
  mimeType: string;
  blob: Blob;
  content?: string;
  createdAt: Date;
}

// File size result
export interface FileSizeResult {
  bytes: number;
  formatted: string;
  unit: string;
  value: number;
}

// Text generation options
export interface TextGenerationOptions {
  paragraphs: number;
  format: TextFormat;
  includeHeadings?: boolean;
  includeLists?: boolean;
  wordsPerSentence?: { min: number; max: number };
  sentencesPerParagraph?: { min: number; max: number };
}

// Image generation options
export interface ImageGenerationOptions {
  mode: 'dimensions' | 'filesize';
  width?: number;
  height?: number;
  targetSizeMB?: number;
  format: ImageFormat;
  backgroundColor: string;
  text?: string;
}

// Audio generation options
export interface AudioGenerationOptions {
  duration: number;
  frequency: number;
}

// Storage stats
export interface StorageStats {
  totalFiles: number;
  totalFolders: number;
  totalSize: FileSizeResult;
  byType: Record<FileType, number>;
}

// Form values for generators
export interface ImageFormValues {
  mode: 'dimensions' | 'filesize';
  width: number;
  height: number;
  targetSizeMB: number;
  format: ImageFormat;
  backgroundColor: string;
  text: string;
}

export interface AudioFormValues {
  duration: number;
  frequency: number;
}

export interface TextFormValues {
  paragraphs: number;
  format: TextFormat;
  includeHeadings: boolean;
  includeLists: boolean;
  wordsMin: number;
  wordsMax: number;
  sentencesMin: number;
  sentencesMax: number;
}

// Storage note interface
export interface StorageNote {
  id: string;
  title: string;
  content: string;
  parentId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// Storage item type (for drag & drop)
export type StorageItemType = 'file' | 'folder' | 'note';

// Drag & drop item interface
export interface DragItem {
  id: string;
  type: StorageItemType;
  parentId: string | null;
}

// Tree node for file storage
export interface TreeNode {
  id: string;
  name: string;
  type: 'folder' | 'file' | 'note';
  children?: TreeNode[];
  data?: StorageFile | StorageFolder | StorageNote;
}
