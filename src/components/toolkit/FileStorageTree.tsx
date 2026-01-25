import { useCallback, useMemo, useState } from 'react';

import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Divider,
  Group,
  Menu,
  Modal,
  Paper,
  ScrollArea,
  Stack,
  Text,
  TextInput,
  Textarea,
  ThemeIcon,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { useDebouncedValue } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';

import {
  IconCheck,
  IconChevronDown,
  IconChevronRight,
  IconDotsVertical,
  IconDownload,
  IconEdit,
  IconFile,
  IconFileText,
  IconFolder,
  IconFolderOpen,
  IconFolderPlus,
  IconGripVertical,
  IconMusic,
  IconNote,
  IconPhoto,
  IconSearch,
  IconTrash,
} from '@tabler/icons-react';

import type {
  FileType,
  StorageFile,
  StorageFolder,
  StorageItemType,
  StorageNote,
} from '../../types/toolkit.types';
import { formatFileSize } from '../../utils/fileSize';
import { downloadBlob } from '../../utils/generators';
import { FilePreviewCard } from './FilePreviewCard';

interface FileStorageTreeProps {
  files: StorageFile[];
  folders: StorageFolder[];
  notes: StorageNote[];
  expandedFolders: string[];
  onToggleFolder: (folderId: string) => void;
  onAddFolder: (name: string, parentId: string | null) => void;
  onDeleteFolder: (id: string) => void;
  onRenameFolder: (id: string, newName: string) => void;
  onDeleteFile: (id: string) => void;
  onAddNote: (title: string, content: string, parentId: string | null) => void;
  onUpdateNote: (id: string, title: string, content: string) => void;
  onDeleteNote: (id: string) => void;
  onMoveItem: (
    itemId: string,
    itemType: StorageItemType,
    newParentId: string | null
  ) => boolean | Promise<boolean>;
  getFolderSize: (folderId: string | null) => number;
  getItemCount: (folderId: string | null) => number;
}

// Get icon based on file type
const getFileIcon = (type: FileType, size = 14) => {
  switch (type) {
    case 'image':
      return <IconPhoto size={size} />;
    case 'audio':
      return <IconMusic size={size} />;
    case 'text':
      return <IconFileText size={size} />;
    default:
      return <IconFile size={size} />;
  }
};

// Get color based on file type
const getTypeColor = (type: FileType) => {
  switch (type) {
    case 'image':
      return 'blue';
    case 'audio':
      return 'violet';
    case 'text':
      return 'green';
    default:
      return 'gray';
  }
};

// Draggable tree item component
interface DraggableItemProps {
  id: string;
  type: StorageItemType;
  parentId: string | null;
  children: React.ReactNode;
  onDragStart: (
    id: string,
    type: StorageItemType,
    parentId: string | null
  ) => void;
  onDragEnd: () => void;
  onDrop: (targetId: string | null) => void;
  isDragging: boolean;
  isDropTarget: boolean;
  level: number;
}

const DraggableItem = ({
  id,
  type,
  parentId,
  children,
  onDragStart,
  onDragEnd,
  onDrop,
  isDragging,
  isDropTarget,
  level,
}: DraggableItemProps) => {
  const handleDragStart = (e: React.DragEvent) => {
    e.dataTransfer.setData(
      'text/plain',
      JSON.stringify({ id, type, parentId })
    );
    e.dataTransfer.effectAllowed = 'move';
    onDragStart(id, type, parentId);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    onDrop(type === 'folder' ? id : parentId);
  };

  return (
    <Box
      draggable
      onDragStart={handleDragStart}
      onDragEnd={onDragEnd}
      onDragOver={type === 'folder' ? handleDragOver : undefined}
      onDrop={type === 'folder' ? handleDrop : undefined}
      style={{
        opacity: isDragging ? 0.5 : 1,
        backgroundColor: isDropTarget
          ? 'var(--mantine-color-blue-light)'
          : undefined,
        cursor: 'grab',
        paddingLeft: `${12 + level * 20}px`,
      }}>
      {children}
    </Box>
  );
};

export const FileStorageTree = ({
  files,
  folders,
  notes,
  expandedFolders,
  onToggleFolder,
  onAddFolder,
  onDeleteFolder,
  onRenameFolder,
  onDeleteFile,
  onAddNote,
  onUpdateNote,
  onDeleteNote,
  onMoveItem,
  getFolderSize,
  getItemCount,
}: FileStorageTreeProps) => {
  const [selectedFile, setSelectedFile] = useState<StorageFile | null>(null);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch] = useDebouncedValue(searchQuery, 300);

  // Drag & drop state
  const [dragItem, setDragItem] = useState<{
    id: string;
    type: StorageItemType;
    parentId: string | null;
  } | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  // Note editing state
  const [editingNote, setEditingNote] = useState<StorageNote | null>(null);
  const [noteModalOpen, setNoteModalOpen] = useState(false);

  // New folder form
  const newFolderForm = useForm({
    mode: 'uncontrolled',
    initialValues: { name: '' },
    validate: {
      name: (value) =>
        value.trim().length === 0 ? 'Folder name is required' : null,
    },
  });

  // Rename folder form
  const renameFolderForm = useForm({
    mode: 'uncontrolled',
    initialValues: { name: '' },
    validate: {
      name: (value) =>
        value.trim().length === 0 ? 'Folder name is required' : null,
    },
  });

  // Note form
  const noteForm = useForm({
    mode: 'uncontrolled',
    initialValues: { title: '', content: '' },
    validate: {
      title: (value) =>
        value.trim().length === 0 ? 'Title is required' : null,
    },
  });

  const [newFolderModalOpen, setNewFolderModalOpen] = useState(false);
  const [renameFolderModalOpen, setRenameFolderModalOpen] = useState(false);
  const [renameFolderId, setRenameFolderId] = useState<string | null>(null);

  // Drag handlers
  const handleDragStart = useCallback(
    (id: string, type: StorageItemType, parentId: string | null) => {
      setDragItem({ id, type, parentId });
    },
    []
  );

  const handleDragEnd = useCallback(() => {
    setDragItem(null);
    setDropTargetId(null);
  }, []);

  const handleDrop = useCallback(
    (targetFolderId: string | null) => {
      if (!dragItem) return;

      // Don't drop on same parent
      if (dragItem.parentId === targetFolderId) {
        handleDragEnd();
        return;
      }

      // Don't drop folder into itself
      if (dragItem.type === 'folder' && dragItem.id === targetFolderId) {
        handleDragEnd();
        return;
      }

      const success = onMoveItem(dragItem.id, dragItem.type, targetFolderId);

      if (success) {
        notifications.show({
          title: 'Item moved',
          message: `${dragItem.type} has been moved`,
          color: 'green',
          icon: <IconCheck size={16} />,
        });
      } else {
        notifications.show({
          title: 'Cannot move',
          message: 'Cannot move folder into its own descendant',
          color: 'red',
        });
      }

      handleDragEnd();
    },
    [dragItem, onMoveItem, handleDragEnd]
  );

  // Handle root drop (for moving to root level)
  const handleRootDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      handleDrop(null);
    },
    [handleDrop]
  );

  const handleRootDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }, []);

  // Handle create folder
  const handleCreateFolder = useCallback(
    (values: { name: string }) => {
      onAddFolder(values.name.trim(), selectedFolderId);
      notifications.show({
        title: 'Folder created',
        message: `Folder "${values.name}" has been created`,
        color: 'green',
        icon: <IconCheck size={16} />,
      });
      newFolderForm.reset();
      setNewFolderModalOpen(false);
    },
    [selectedFolderId, onAddFolder, newFolderForm]
  );

  // Handle rename folder
  const handleRenameFolder = useCallback(
    (values: { name: string }) => {
      if (renameFolderId) {
        onRenameFolder(renameFolderId, values.name.trim());
        notifications.show({
          title: 'Folder renamed',
          message: `Folder has been renamed to "${values.name}"`,
          color: 'green',
          icon: <IconCheck size={16} />,
        });
        renameFolderForm.reset();
        setRenameFolderModalOpen(false);
        setRenameFolderId(null);
      }
    },
    [renameFolderId, onRenameFolder, renameFolderForm]
  );

  // Open rename modal
  const openRenameModal = useCallback(
    (folder: StorageFolder) => {
      setRenameFolderId(folder.id);
      renameFolderForm.setFieldValue('name', folder.name);
      setRenameFolderModalOpen(true);
    },
    [renameFolderForm]
  );

  // Handle delete folder
  const handleDeleteFolder = useCallback(
    (folder: StorageFolder) => {
      const itemCount = getItemCount(folder.id);
      onDeleteFolder(folder.id);
      notifications.show({
        title: 'Folder deleted',
        message: `Folder "${folder.name}" and ${itemCount} items have been deleted`,
        color: 'red',
      });
    },
    [onDeleteFolder, getItemCount]
  );

  // Handle delete file
  const handleDeleteFile = useCallback(
    (file: StorageFile) => {
      onDeleteFile(file.id);
      notifications.show({
        title: 'File deleted',
        message: `File "${file.name}" has been deleted`,
        color: 'red',
      });
    },
    [onDeleteFile]
  );

  // Handle create/update note
  const handleSaveNote = useCallback(
    (values: { title: string; content: string }) => {
      if (editingNote) {
        onUpdateNote(editingNote.id, values.title.trim(), values.content);
        notifications.show({
          title: 'Note updated',
          message: `Note "${values.title}" has been updated`,
          color: 'green',
          icon: <IconCheck size={16} />,
        });
      } else {
        onAddNote(values.title.trim(), values.content, selectedFolderId);
        notifications.show({
          title: 'Note created',
          message: `Note "${values.title}" has been created`,
          color: 'green',
          icon: <IconCheck size={16} />,
        });
      }
      noteForm.reset();
      setNoteModalOpen(false);
      setEditingNote(null);
    },
    [editingNote, selectedFolderId, onAddNote, onUpdateNote, noteForm]
  );

  // Open note modal for editing
  const openNoteModal = useCallback(
    (note?: StorageNote) => {
      if (note) {
        setEditingNote(note);
        noteForm.setFieldValue('title', note.title);
        noteForm.setFieldValue('content', note.content);
      } else {
        setEditingNote(null);
        noteForm.reset();
      }
      setNoteModalOpen(true);
    },
    [noteForm]
  );

  // Handle delete note
  const handleDeleteNote = useCallback(
    (note: StorageNote) => {
      onDeleteNote(note.id);
      notifications.show({
        title: 'Note deleted',
        message: `Note "${note.title}" has been deleted`,
        color: 'red',
      });
    },
    [onDeleteNote]
  );

  // Filter items based on search
  const filteredFiles = useMemo(() => {
    if (!debouncedSearch.trim()) return files;
    const query = debouncedSearch.toLowerCase();
    return files.filter(
      (f) =>
        f.name.toLowerCase().includes(query) ||
        f.type.toLowerCase().includes(query)
    );
  }, [files, debouncedSearch]);

  const filteredNotes = useMemo(() => {
    if (!debouncedSearch.trim()) return notes;
    const query = debouncedSearch.toLowerCase();
    return notes.filter(
      (n) =>
        n.title.toLowerCase().includes(query) ||
        n.content.toLowerCase().includes(query)
    );
  }, [notes, debouncedSearch]);

  // Build tree structure for rendering
  const renderTree = useCallback(
    (parentId: string | null, level: number = 0): React.ReactNode => {
      const childFolders = folders.filter((f) => f.parentId === parentId);
      const childFiles = (debouncedSearch ? filteredFiles : files).filter(
        (f) => f.parentId === parentId
      );
      const childNotes = (debouncedSearch ? filteredNotes : notes).filter(
        (n) => n.parentId === parentId
      );

      return (
        <>
          {/* Folders */}
          {childFolders.map((folder) => {
            const isExpanded = expandedFolders.includes(folder.id);
            const isSelected = selectedFolderId === folder.id;
            const folderSize = getFolderSize(folder.id);
            const itemCount = getItemCount(folder.id);
            const isDragging = dragItem?.id === folder.id;
            const isDropTarget = dropTargetId === folder.id;

            return (
              <Box key={folder.id}>
                <DraggableItem
                  id={folder.id}
                  type="folder"
                  parentId={folder.parentId}
                  onDragStart={handleDragStart}
                  onDragEnd={handleDragEnd}
                  onDrop={handleDrop}
                  isDragging={isDragging}
                  isDropTarget={isDropTarget}
                  level={level}>
                  <Box
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setSelectedFolderId(folder.id);
                      onToggleFolder(folder.id);
                    }}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '4px',
                      backgroundColor: isSelected
                        ? 'var(--mantine-color-blue-light)'
                        : undefined,
                      cursor: 'pointer',
                    }}>
                    <Group justify="space-between" wrap="nowrap">
                      <Group gap="xs" wrap="nowrap">
                        <IconGripVertical size={12} style={{ opacity: 0.5 }} />
                        <ActionIcon variant="subtle" size="sm" color="gray">
                          {isExpanded ? (
                            <IconChevronDown size={14} />
                          ) : (
                            <IconChevronRight size={14} />
                          )}
                        </ActionIcon>
                        <ThemeIcon variant="light" color="yellow" size="sm">
                          {isExpanded ? (
                            <IconFolderOpen size={14} />
                          ) : (
                            <IconFolder size={14} />
                          )}
                        </ThemeIcon>
                        <Text size="sm" fw={500}>
                          {folder.name}
                        </Text>
                        {itemCount > 0 && (
                          <Badge size="xs" variant="light" color="gray">
                            {itemCount}
                          </Badge>
                        )}
                      </Group>
                      <Group gap="xs" wrap="nowrap">
                        <Text size="xs" c="dimmed">
                          {formatFileSize(folderSize).formatted}
                        </Text>
                        <Menu position="bottom-end" shadow="md">
                          <Menu.Target>
                            <ActionIcon
                              variant="subtle"
                              size="sm"
                              color="gray"
                              onClick={(e) => e.stopPropagation()}>
                              <IconDotsVertical size={14} />
                            </ActionIcon>
                          </Menu.Target>
                          <Menu.Dropdown>
                            <Menu.Item
                              leftSection={<IconEdit size={14} />}
                              onClick={() => openRenameModal(folder)}>
                              Rename
                            </Menu.Item>
                            <Menu.Item
                              leftSection={<IconFolderPlus size={14} />}
                              onClick={() => {
                                setSelectedFolderId(folder.id);
                                setNewFolderModalOpen(true);
                              }}>
                              New Subfolder
                            </Menu.Item>
                            <Menu.Item
                              leftSection={<IconNote size={14} />}
                              onClick={() => {
                                setSelectedFolderId(folder.id);
                                openNoteModal();
                              }}>
                              New Note
                            </Menu.Item>
                            <Menu.Divider />
                            <Menu.Item
                              leftSection={<IconTrash size={14} />}
                              color="red"
                              onClick={() => handleDeleteFolder(folder)}>
                              Delete
                            </Menu.Item>
                          </Menu.Dropdown>
                        </Menu>
                      </Group>
                    </Group>
                  </Box>
                </DraggableItem>

                {/* Render children if expanded */}
                {isExpanded && renderTree(folder.id, level + 1)}
              </Box>
            );
          })}

          {/* Notes */}
          {childNotes.map((note) => {
            const isDragging = dragItem?.id === note.id;

            return (
              <DraggableItem
                key={note.id}
                id={note.id}
                type="note"
                parentId={note.parentId}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
                onDrop={handleDrop}
                isDragging={isDragging}
                isDropTarget={false}
                level={level}>
                <Box
                  role="button"
                  tabIndex={0}
                  onClick={() => openNoteModal(note)}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '4px',
                    cursor: 'pointer',
                  }}>
                  <Group justify="space-between" wrap="nowrap">
                    <Group
                      gap="xs"
                      wrap="nowrap"
                      style={{ overflow: 'hidden' }}>
                      <IconGripVertical size={12} style={{ opacity: 0.5 }} />
                      <ThemeIcon variant="light" color="orange" size="sm">
                        <IconNote size={14} />
                      </ThemeIcon>
                      <Text size="sm" truncate>
                        {note.title}
                      </Text>
                    </Group>
                    <Group gap="xs" wrap="nowrap">
                      <Text size="xs" c="dimmed">
                        {new Date(note.updatedAt).toLocaleDateString()}
                      </Text>
                      <Menu position="bottom-end" shadow="md">
                        <Menu.Target>
                          <ActionIcon
                            variant="subtle"
                            size="sm"
                            color="gray"
                            onClick={(e) => e.stopPropagation()}>
                            <IconDotsVertical size={14} />
                          </ActionIcon>
                        </Menu.Target>
                        <Menu.Dropdown>
                          <Menu.Item
                            leftSection={<IconEdit size={14} />}
                            onClick={() => openNoteModal(note)}>
                            Edit
                          </Menu.Item>
                          <Menu.Divider />
                          <Menu.Item
                            leftSection={<IconTrash size={14} />}
                            color="red"
                            onClick={() => handleDeleteNote(note)}>
                            Delete
                          </Menu.Item>
                        </Menu.Dropdown>
                      </Menu>
                    </Group>
                  </Group>
                </Box>
              </DraggableItem>
            );
          })}

          {/* Files */}
          {childFiles.map((file) => {
            const isDragging = dragItem?.id === file.id;

            return (
              <DraggableItem
                key={file.id}
                id={file.id}
                type="file"
                parentId={file.parentId}
                onDragStart={handleDragStart}
                onDragEnd={handleDragEnd}
                onDrop={handleDrop}
                isDragging={isDragging}
                isDropTarget={false}
                level={level}>
                <Box
                  role="button"
                  tabIndex={0}
                  onClick={() => {
                    setSelectedFile(file);
                    setPreviewModalOpen(true);
                  }}
                  style={{
                    padding: '8px 12px',
                    borderRadius: '4px',
                    cursor: 'pointer',
                  }}>
                  <Group justify="space-between" wrap="nowrap">
                    <Group
                      gap="xs"
                      wrap="nowrap"
                      style={{ overflow: 'hidden' }}>
                      <IconGripVertical size={12} style={{ opacity: 0.5 }} />
                      <ThemeIcon
                        variant="light"
                        color={getTypeColor(file.type)}
                        size="sm">
                        {getFileIcon(file.type)}
                      </ThemeIcon>
                      <Text size="sm" truncate>
                        {file.name}
                      </Text>
                    </Group>
                    <Group gap="xs" wrap="nowrap">
                      <Text size="xs" c="dimmed">
                        {formatFileSize(file.blob?.size || 0).formatted}
                      </Text>
                      <Menu position="bottom-end" shadow="md">
                        <Menu.Target>
                          <ActionIcon
                            variant="subtle"
                            size="sm"
                            color="gray"
                            onClick={(e) => e.stopPropagation()}>
                            <IconDotsVertical size={14} />
                          </ActionIcon>
                        </Menu.Target>
                        <Menu.Dropdown>
                          <Menu.Item
                            leftSection={<IconDownload size={14} />}
                            onClick={() => {
                              if (file.blob) {
                                downloadBlob(file.blob, file.name);
                                notifications.show({
                                  title: 'Download started',
                                  message: `Downloading "${file.name}"`,
                                  color: 'blue',
                                });
                              }
                            }}>
                            Download
                          </Menu.Item>
                          <Menu.Divider />
                          <Menu.Item
                            leftSection={<IconTrash size={14} />}
                            color="red"
                            onClick={() => handleDeleteFile(file)}>
                            Delete
                          </Menu.Item>
                        </Menu.Dropdown>
                      </Menu>
                    </Group>
                  </Group>
                </Box>
              </DraggableItem>
            );
          })}
        </>
      );
    },
    [
      folders,
      files,
      notes,
      filteredFiles,
      filteredNotes,
      debouncedSearch,
      expandedFolders,
      selectedFolderId,
      getFolderSize,
      getItemCount,
      onToggleFolder,
      openRenameModal,
      openNoteModal,
      handleDeleteFolder,
      handleDeleteFile,
      handleDeleteNote,
      dragItem,
      dropTargetId,
      handleDragStart,
      handleDragEnd,
      handleDrop,
    ]
  );

  // Calculate total storage size
  const totalSize = useMemo(() => {
    return files.reduce((acc, f) => acc + (f.blob?.size || 0), 0);
  }, [files]);

  return (
    <>
      <Paper p="md" withBorder radius="md">
        <Stack gap="md">
          {/* Header */}
          <Group justify="space-between">
            <Group gap="xs">
              <ThemeIcon variant="light" size="lg" color="blue">
                <IconFolder size={20} />
              </ThemeIcon>
              <Box>
                <Text fw={600}>File Storage</Text>
                <Text size="xs" c="dimmed">
                  {files.length} files • {notes.length} notes •{' '}
                  {formatFileSize(totalSize).formatted}
                </Text>
              </Box>
            </Group>
            <Group gap="xs">
              <Button
                size="xs"
                variant="light"
                leftSection={<IconNote size={14} />}
                onClick={() => {
                  setSelectedFolderId(null);
                  openNoteModal();
                }}>
                New Note
              </Button>
              <Button
                size="xs"
                variant="light"
                leftSection={<IconFolderPlus size={14} />}
                onClick={() => {
                  setSelectedFolderId(null);
                  setNewFolderModalOpen(true);
                }}>
                New Folder
              </Button>
            </Group>
          </Group>

          {/* Search */}
          <TextInput
            placeholder="Search files and notes..."
            leftSection={<IconSearch size={16} />}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            size="sm"
          />

          <Divider />

          {/* Tree View with Drop Zone */}
          <ScrollArea h={400}>
            <Box
              onDragOver={handleRootDragOver}
              onDrop={handleRootDrop}
              style={{
                minHeight: 100,
                backgroundColor:
                  dragItem && !dropTargetId
                    ? 'var(--mantine-color-blue-light)'
                    : undefined,
                borderRadius: '4px',
                transition: 'background-color 0.2s',
              }}>
              {folders.length === 0 &&
              files.length === 0 &&
              notes.length === 0 ? (
                <Text size="sm" c="dimmed" ta="center" py="xl">
                  No items yet. Create a folder or note to get started.
                </Text>
              ) : (
                renderTree(null, 0)
              )}

              {/* Drop hint */}
              {dragItem && (
                <Text size="xs" c="dimmed" ta="center" py="sm">
                  Drop here to move to root level
                </Text>
              )}
            </Box>
          </ScrollArea>
        </Stack>
      </Paper>

      {/* New Folder Modal */}
      <Modal
        opened={newFolderModalOpen}
        onClose={() => setNewFolderModalOpen(false)}
        title="Create New Folder">
        <form onSubmit={newFolderForm.onSubmit(handleCreateFolder)}>
          <Stack gap="md">
            <TextInput
              label="Folder Name"
              placeholder="Enter folder name"
              {...newFolderForm.getInputProps('name')}
            />
            <Group justify="flex-end">
              <Button
                variant="light"
                onClick={() => setNewFolderModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Create</Button>
            </Group>
          </Stack>
        </form>
      </Modal>

      {/* Rename Folder Modal */}
      <Modal
        opened={renameFolderModalOpen}
        onClose={() => setRenameFolderModalOpen(false)}
        title="Rename Folder">
        <form onSubmit={renameFolderForm.onSubmit(handleRenameFolder)}>
          <Stack gap="md">
            <TextInput
              label="New Folder Name"
              placeholder="Enter new folder name"
              {...renameFolderForm.getInputProps('name')}
            />
            <Group justify="flex-end">
              <Button
                variant="light"
                onClick={() => setRenameFolderModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Rename</Button>
            </Group>
          </Stack>
        </form>
      </Modal>

      {/* Note Modal */}
      <Modal
        opened={noteModalOpen}
        onClose={() => {
          setNoteModalOpen(false);
          setEditingNote(null);
          noteForm.reset();
        }}
        title={editingNote ? 'Edit Note' : 'Create New Note'}
        size="lg">
        <form onSubmit={noteForm.onSubmit(handleSaveNote)}>
          <Stack gap="md">
            <TextInput
              label="Title"
              placeholder="Enter note title"
              {...noteForm.getInputProps('title')}
            />
            <Textarea
              label="Content"
              placeholder="Enter note content..."
              minRows={8}
              autosize
              {...noteForm.getInputProps('content')}
            />
            <Group justify="flex-end">
              <Button
                variant="light"
                onClick={() => {
                  setNoteModalOpen(false);
                  setEditingNote(null);
                  noteForm.reset();
                }}>
                Cancel
              </Button>
              <Button type="submit">{editingNote ? 'Update' : 'Create'}</Button>
            </Group>
          </Stack>
        </form>
      </Modal>

      {/* File Preview Modal */}
      <Modal
        opened={previewModalOpen}
        onClose={() => {
          setPreviewModalOpen(false);
          setSelectedFile(null);
        }}
        title={selectedFile?.name || 'File Preview'}
        size="xl">
        {selectedFile && (
          <FilePreviewCard
            file={{
              id: selectedFile.id,
              name: selectedFile.name,
              type: selectedFile.type,
              mimeType: selectedFile.mimeType,
              blob: selectedFile.blob,
              content: selectedFile.content,
              createdAt: selectedFile.createdAt,
            }}
            onDelete={() => {
              handleDeleteFile(selectedFile);
              setPreviewModalOpen(false);
              setSelectedFile(null);
            }}
          />
        )}
      </Modal>
    </>
  );
};

export default FileStorageTree;
