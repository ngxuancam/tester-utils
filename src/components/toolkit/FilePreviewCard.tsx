import { useEffect, useMemo, useState } from 'react';

import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Center,
  Code,
  CopyButton,
  Divider,
  Group,
  Image,
  Loader,
  Modal,
  Paper,
  ScrollArea,
  Stack,
  Text,
  Tooltip,
} from '@mantine/core';

import {
  IconCheck,
  IconCopy,
  IconDownload,
  IconFile,
  IconFileText,
  IconMaximize,
  IconMusic,
  IconPhoto,
  IconX,
} from '@tabler/icons-react';

import type { FileType, PreviewFile } from '../../types/toolkit.types';
import { formatFileSize, formatFileSizeExact } from '../../utils/fileSize';

interface FilePreviewProps {
  file: PreviewFile;
  onDownload?: () => void;
  onDelete?: () => void;
  compact?: boolean;
}

// Get icon based on file type
const getFileIcon = (type: FileType) => {
  switch (type) {
    case 'image':
      return <IconPhoto size={16} />;
    case 'audio':
      return <IconMusic size={16} />;
    case 'text':
      return <IconFileText size={16} />;
    default:
      return <IconFile size={16} />;
  }
};

// Get badge color based on file type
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

export const FilePreviewCard = ({
  file,
  onDownload,
  onDelete,
  compact = false,
}: FilePreviewProps) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // Create object URL for blob preview
  useEffect(() => {
    if ((file.type === 'image' || file.type === 'audio') && file.blob) {
      const url = URL.createObjectURL(file.blob);
      setPreviewUrl(url);
      setLoading(false);
      return () => URL.revokeObjectURL(url);
    }
    setLoading(false);
    return undefined;
  }, [file]);

  // Get file size info
  const sizeInfo = useMemo(
    () => formatFileSize(file.blob?.size || 0),
    [file.blob?.size]
  );
  const exactSize = useMemo(
    () => formatFileSizeExact(file.blob?.size || 0),
    [file.blob?.size]
  );

  // Handle download
  const handleDownload = () => {
    if (!file.blob) return;
    const url = URL.createObjectURL(file.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onDownload?.();
  };

  // Render preview content based on type
  const renderPreviewContent = (isFullscreen = false) => {
    switch (file.type) {
      case 'text':
        return (
          <ScrollArea h={isFullscreen ? '70vh' : compact ? 150 : 300}>
            <Code
              block
              style={{
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
                overflowWrap: 'break-word',
                fontFamily: 'monospace',
                fontSize: isFullscreen ? '14px' : '12px',
                lineHeight: 1.6,
              }}>
              {file.content || 'No content available'}
            </Code>
          </ScrollArea>
        );

      case 'image':
        if (!previewUrl) {
          return (
            <Center h={compact ? 100 : 200}>
              <Loader size="sm" />
            </Center>
          );
        }
        return (
          <Box
            style={{
              maxHeight: isFullscreen ? '70vh' : compact ? 150 : 300,
              overflow: 'hidden',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
            }}>
            <Image
              src={previewUrl}
              alt={file.name}
              fit="contain"
              style={{
                maxWidth: '100%',
                maxHeight: isFullscreen ? '70vh' : compact ? 150 : 300,
              }}
            />
          </Box>
        );

      case 'audio':
        if (!previewUrl) {
          return (
            <Center h={compact ? 50 : 80}>
              <Loader size="sm" />
            </Center>
          );
        }
        return (
          <Box p="md">
            <audio controls style={{ width: '100%' }} src={previewUrl}>
              Your browser does not support the audio element.
            </audio>
          </Box>
        );

      default:
        return (
          <Center h={compact ? 100 : 150}>
            <Stack align="center" gap="xs">
              <IconFile size={32} color="gray" />
              <Text size="sm" c="dimmed">
                Binary file - Preview not available
              </Text>
            </Stack>
          </Center>
        );
    }
  };

  if (loading) {
    return (
      <Paper p="md" withBorder>
        <Center h={100}>
          <Loader size="sm" />
        </Center>
      </Paper>
    );
  }

  return (
    <>
      <Paper p="md" withBorder radius="md">
        <Stack gap="sm">
          {/* Header with file info */}
          <Group justify="space-between" wrap="nowrap">
            <Group gap="sm" wrap="nowrap" style={{ overflow: 'hidden' }}>
              {getFileIcon(file.type)}
              <Box style={{ overflow: 'hidden' }}>
                <Text size="sm" fw={600} truncate>
                  {file.name}
                </Text>
                <Tooltip label={exactSize}>
                  <Text size="xs" c="dimmed">
                    {sizeInfo.formatted}
                  </Text>
                </Tooltip>
              </Box>
            </Group>
            <Group gap="xs" wrap="nowrap">
              <Badge size="sm" color={getTypeColor(file.type)} variant="light">
                {file.mimeType.split('/')[1]?.toUpperCase() ||
                  file.type.toUpperCase()}
              </Badge>
            </Group>
          </Group>

          <Divider />

          {/* Preview content */}
          {renderPreviewContent()}

          <Divider />

          {/* Action buttons */}
          <Group justify="space-between" wrap="nowrap">
            <Group gap="xs">
              {file.type === 'text' && file.content && (
                <CopyButton value={file.content}>
                  {({ copied, copy }) => (
                    <Tooltip label={copied ? 'Copied!' : 'Copy content'}>
                      <ActionIcon
                        variant="light"
                        color={copied ? 'teal' : 'gray'}
                        onClick={copy}
                        size="md">
                        {copied ? (
                          <IconCheck size={16} />
                        ) : (
                          <IconCopy size={16} />
                        )}
                      </ActionIcon>
                    </Tooltip>
                  )}
                </CopyButton>
              )}

              {(file.type === 'text' || file.type === 'image') && (
                <Tooltip label="Fullscreen">
                  <ActionIcon
                    variant="light"
                    color="gray"
                    onClick={() => setFullscreenOpen(true)}
                    size="md">
                    <IconMaximize size={16} />
                  </ActionIcon>
                </Tooltip>
              )}
            </Group>

            <Group gap="xs">
              {onDelete && (
                <Tooltip label="Delete">
                  <ActionIcon
                    variant="light"
                    color="red"
                    onClick={onDelete}
                    size="md">
                    <IconX size={16} />
                  </ActionIcon>
                </Tooltip>
              )}
              <Button
                size="xs"
                variant="light"
                leftSection={<IconDownload size={14} />}
                onClick={handleDownload}>
                Download
              </Button>
            </Group>
          </Group>
        </Stack>
      </Paper>

      {/* Fullscreen modal */}
      <Modal
        opened={fullscreenOpen}
        onClose={() => setFullscreenOpen(false)}
        size="xl"
        title={
          <Group gap="sm">
            {getFileIcon(file.type)}
            <Text fw={600}>{file.name}</Text>
            <Badge size="sm" color={getTypeColor(file.type)} variant="light">
              {exactSize}
            </Badge>
          </Group>
        }>
        <Stack gap="md">
          {renderPreviewContent(true)}
          <Group justify="flex-end" gap="xs">
            {file.type === 'text' && file.content && (
              <CopyButton value={file.content}>
                {({ copied, copy }) => (
                  <Button
                    variant="light"
                    color={copied ? 'teal' : 'gray'}
                    onClick={copy}
                    leftSection={
                      copied ? <IconCheck size={16} /> : <IconCopy size={16} />
                    }>
                    {copied ? 'Copied!' : 'Copy'}
                  </Button>
                )}
              </CopyButton>
            )}
            <Button
              variant="filled"
              leftSection={<IconDownload size={16} />}
              onClick={handleDownload}>
              Download
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
};

export default FilePreviewCard;
