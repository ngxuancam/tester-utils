import { useCallback, useState } from 'react';

import {
  Badge,
  Button,
  Card,
  Checkbox,
  Divider,
  FileInput,
  Group,
  Loader,
  Menu,
  Modal,
  Paper,
  Stack,
  Tabs,
  Text,
  Title,
} from '@mantine/core';
import { useLocalStorage } from '@mantine/hooks';
import { Notifications, notifications } from '@mantine/notifications';

import {
  IconDotsVertical,
  IconDownload,
  IconFileText,
  IconFolder,
  IconMusic,
  IconPhoto,
  IconPlus,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';

import { db } from '../../db/indexedDb';
import { useIndexedDbStorage } from '../../hooks/useIndexedDbStorage';
import { useExpandedFolders, useFilePreview } from '../../hooks/useToolkit';
import type { FileType, StorageFile } from '../../types/toolkit.types';
import {
  downloadBlob,
  exportWorkspace,
  generateExportFilename,
  importWorkspace,
} from '../../utils/workspace';
import { FilePreviewCard } from './FilePreviewCard';
import { FileStorageTree } from './FileStorageTree';
import {
  AudioGeneratorForm,
  BigFileGeneratorForm,
  CorruptFileGeneratorForm,
  ImageGeneratorForm,
  PdfGeneratorForm,
  TextGeneratorForm,
} from './GeneratorForms';

export const TesterToolkit = () => {
  const [activeTab, setActiveTab] = useState<string | null>('generator');
  const [loading, setLoading] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  // Auto-save preference with localStorage persistence
  const [autoSaveToStorage, setAutoSaveToStorage] = useLocalStorage({
    key: 'tester-toolkit-auto-save',
    defaultValue: true,
  });

  // Current folder for saving files
  const [currentFolderId, setCurrentFolderId] = useLocalStorage<string | null>({
    key: 'tester-toolkit-current-folder',
    defaultValue: null,
  });

  // File storage hook with IndexedDB
  const {
    files,
    folders,
    notes,
    stats,
    isLoading: storageLoading,
    addFile,
    deleteFile,
    addNote,
    updateNote,
    deleteNote,
    addFolder,
    deleteFolder,
    renameFolder,
    moveItem,
    getFolderSize,
    getItemCount,
    clearStorage,
  } = useIndexedDbStorage();

  // File preview hook
  const { previewFile, setPreviewFile } = useFilePreview();

  // Expanded folders hook
  const { expandedFolders, toggleFolder, expandFolder } = useExpandedFolders();

  // Handle file generation
  const handleFileGenerated = useCallback(
    (
      name: string,
      type: FileType,
      mimeType: string,
      blob: Blob,
      content?: string
    ) => {
      addFile(name, type, mimeType, blob, content, currentFolderId);

      // Auto-expand parent folder if exists
      if (currentFolderId) {
        expandFolder(currentFolderId);
      }
    },
    [addFile, currentFolderId, expandFolder]
  );

  // Handle add folder
  const handleAddFolder = useCallback(
    (name: string, parentId: string | null) => {
      addFolder(name, parentId);
      if (parentId) {
        expandFolder(parentId);
      }
    },
    [addFolder, expandFolder]
  );

  // Handle delete file from preview (also removes from storage)
  const handleDeletePreviewFile = useCallback(() => {
    if (previewFile) {
      deleteFile(previewFile.id);
      setPreviewFile(null);
    }
  }, [previewFile, deleteFile, setPreviewFile]);

  // Handle delete file from storage (also clears preview if same file)
  const handleDeleteStorageFile = useCallback(
    (id: string) => {
      deleteFile(id);
      // Clear preview if the deleted file is currently being previewed
      if (previewFile && previewFile.id === id) {
        setPreviewFile(null);
      }
    },
    [deleteFile, previewFile, setPreviewFile]
  );

  // Handle export workspace
  const handleExport = useCallback(async () => {
    setIsExporting(true);
    try {
      const zipBlob = await exportWorkspace(
        files as unknown as import('../../db/indexedDb').DbStorageFile[],
        folders as unknown as import('../../db/indexedDb').DbStorageFolder[],
        notes as unknown as import('../../db/indexedDb').DbStorageNote[]
      );
      downloadBlob(zipBlob, generateExportFilename());
      notifications.show({
        title: 'Export Successful',
        message: `Workspace exported with ${files.length} files, ${folders.length} folders, ${notes.length} notes`,
        color: 'green',
      });
    } catch (error) {
      notifications.show({
        title: 'Export Failed',
        message: error instanceof Error ? error.message : 'Unknown error',
        color: 'red',
      });
    } finally {
      setIsExporting(false);
    }
  }, [files, folders, notes]);

  // Handle import workspace
  const handleImport = useCallback(async () => {
    if (!importFile) return;

    setIsImporting(true);
    try {
      const {
        files: importedFiles,
        folders: importedFolders,
        notes: importedNotes,
      } = await importWorkspace(importFile);

      // Add to database
      for (const folder of importedFolders) {
        await db.folders.put(folder);
      }
      for (const file of importedFiles) {
        await db.files.put(file);
      }
      for (const note of importedNotes) {
        await db.notes.put(note);
      }

      notifications.show({
        title: 'Import Successful',
        message: `Imported ${importedFiles.length} files, ${importedFolders.length} folders, ${importedNotes.length} notes`,
        color: 'green',
      });

      setImportModalOpen(false);
      setImportFile(null);
    } catch (error) {
      notifications.show({
        title: 'Import Failed',
        message: error instanceof Error ? error.message : 'Unknown error',
        color: 'red',
      });
    } finally {
      setIsImporting(false);
    }
  }, [importFile]);

  // Handle clear storage
  const handleClearStorage = useCallback(async () => {
    if (
      window.confirm(
        'Are you sure you want to clear all storage? This cannot be undone.'
      )
    ) {
      await clearStorage();
      setPreviewFile(null);
      notifications.show({
        title: 'Storage Cleared',
        message: 'All files, folders, and notes have been deleted',
        color: 'orange',
      });
    }
  }, [clearStorage, setPreviewFile]);

  // Generator props
  const generatorProps = {
    onFileGenerated: handleFileGenerated,
    previewFile,
    setPreviewFile,
    autoSaveToStorage,
    loading,
    setLoading,
  };

  return (
    <>
      {/* Notifications provider - should be at root level but included here for standalone use */}
      <Notifications position="top-right" />

      {/* Import Modal */}
      <Modal
        opened={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        title="Import Workspace">
        <Stack gap="md">
          <Text size="sm" c="dimmed">
            Select a workspace ZIP file to import. This will add the imported
            content to your existing storage.
          </Text>
          <FileInput
            label="Workspace File"
            placeholder="Select .zip file"
            accept=".zip"
            value={importFile}
            onChange={setImportFile}
          />
          <Group justify="flex-end">
            <Button variant="light" onClick={() => setImportModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleImport}
              loading={isImporting}
              disabled={!importFile}>
              Import
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Card shadow="sm" padding="lg" radius="md" withBorder>
        <Stack gap="md">
          <Group justify="space-between">
            <Title order={4}>Tester Toolkit</Title>
            <Group gap="xs">
              <Badge variant="light" color="blue">
                {stats.totalFiles} files
              </Badge>
              <Badge variant="light" color="gray">
                {stats.totalSize.formatted}
              </Badge>
              <Menu position="bottom-end" shadow="md">
                <Menu.Target>
                  <Button variant="subtle" size="xs" px="xs">
                    <IconDotsVertical size={16} />
                  </Button>
                </Menu.Target>
                <Menu.Dropdown>
                  <Menu.Item
                    leftSection={<IconDownload size={14} />}
                    onClick={handleExport}
                    disabled={
                      isExporting ||
                      (files.length === 0 &&
                        folders.length === 0 &&
                        notes.length === 0)
                    }>
                    {isExporting ? 'Exporting...' : 'Export Workspace'}
                  </Menu.Item>
                  <Menu.Item
                    leftSection={<IconUpload size={14} />}
                    onClick={() => setImportModalOpen(true)}>
                    Import Workspace
                  </Menu.Item>
                  <Menu.Divider />
                  <Menu.Item
                    leftSection={<IconTrash size={14} />}
                    color="red"
                    onClick={handleClearStorage}
                    disabled={
                      files.length === 0 &&
                      folders.length === 0 &&
                      notes.length === 0
                    }>
                    Clear All Storage
                  </Menu.Item>
                </Menu.Dropdown>
              </Menu>
            </Group>
          </Group>

          {storageLoading && (
            <Paper p="md" withBorder>
              <Group justify="center">
                <Loader size="sm" />
                <Text size="sm" c="dimmed">
                  Loading storage...
                </Text>
              </Group>
            </Paper>
          )}

          <Tabs value={activeTab} onChange={setActiveTab}>
            <Tabs.List>
              <Tabs.Tab value="generator" leftSection={<IconPlus size={16} />}>
                Generate
              </Tabs.Tab>
              <Tabs.Tab value="storage" leftSection={<IconFolder size={16} />}>
                Storage
              </Tabs.Tab>
            </Tabs.List>

            <Tabs.Panel value="generator" pt="md">
              <Stack gap="md">
                {/* Auto-save toggle */}
                <Paper p="sm" withBorder>
                  <Checkbox
                    label="Auto-save generated files to storage"
                    checked={autoSaveToStorage}
                    onChange={(e) =>
                      setAutoSaveToStorage(e.currentTarget.checked)
                    }
                  />
                </Paper>

                {/* Generation options */}
                <Tabs defaultValue="image">
                  <Tabs.List>
                    <Tabs.Tab
                      value="image"
                      leftSection={<IconPhoto size={16} />}>
                      Image
                    </Tabs.Tab>
                    <Tabs.Tab
                      value="audio"
                      leftSection={<IconMusic size={16} />}>
                      Audio
                    </Tabs.Tab>
                    <Tabs.Tab
                      value="text"
                      leftSection={<IconFileText size={16} />}>
                      Text
                    </Tabs.Tab>
                    <Tabs.Tab value="corrupt" c="orange">
                      Corrupt
                    </Tabs.Tab>
                    <Tabs.Tab value="bigfile" c="blue">
                      Big File
                    </Tabs.Tab>
                    <Tabs.Tab value="pdf" c="red">
                      PDF
                    </Tabs.Tab>
                  </Tabs.List>

                  <Tabs.Panel value="image" pt="md">
                    <ImageGeneratorForm {...generatorProps} />
                  </Tabs.Panel>

                  <Tabs.Panel value="audio" pt="md">
                    <AudioGeneratorForm {...generatorProps} />
                  </Tabs.Panel>

                  <Tabs.Panel value="text" pt="md">
                    <TextGeneratorForm {...generatorProps} />
                  </Tabs.Panel>

                  <Tabs.Panel value="corrupt" pt="md">
                    <CorruptFileGeneratorForm {...generatorProps} />
                  </Tabs.Panel>

                  <Tabs.Panel value="bigfile" pt="md">
                    <BigFileGeneratorForm {...generatorProps} />
                  </Tabs.Panel>

                  <Tabs.Panel value="pdf" pt="md">
                    <PdfGeneratorForm {...generatorProps} />
                  </Tabs.Panel>
                </Tabs>

                {/* Preview area */}
                {previewFile && (
                  <>
                    <Divider label="Preview" labelPosition="center" />
                    <FilePreviewCard
                      file={previewFile}
                      onDelete={handleDeletePreviewFile}
                    />
                  </>
                )}
              </Stack>
            </Tabs.Panel>

            <Tabs.Panel value="storage" pt="md">
              <FileStorageTree
                files={files as StorageFile[]}
                folders={folders}
                notes={notes}
                expandedFolders={expandedFolders}
                onToggleFolder={toggleFolder}
                onAddFolder={handleAddFolder}
                onDeleteFolder={deleteFolder}
                onRenameFolder={renameFolder}
                onDeleteFile={handleDeleteStorageFile}
                onAddNote={addNote}
                onUpdateNote={updateNote}
                onDeleteNote={deleteNote}
                onMoveItem={moveItem}
                getFolderSize={getFolderSize}
                getItemCount={getItemCount}
              />
            </Tabs.Panel>
          </Tabs>
        </Stack>
      </Card>
    </>
  );
};

export default TesterToolkit;
