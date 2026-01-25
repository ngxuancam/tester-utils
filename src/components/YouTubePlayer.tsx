import { useCallback, useRef, useState } from 'react';

import {
  ActionIcon,
  Alert,
  AspectRatio,
  Badge,
  Button,
  Card,
  Divider,
  Group,
  Image,
  Loader,
  Paper,
  Progress,
  Select,
  Stack,
  Text,
  TextInput,
  Title,
  Tooltip,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';

import {
  IconAlertCircle,
  IconBrandYoutube,
  IconCheck,
  IconCopy,
  IconDownload,
  IconExternalLink,
  IconInfoCircle,
  IconMusic,
  IconPlayerPlay,
  IconVideo,
} from '@tabler/icons-react';

interface YouTubeInfo {
  title: string;
  thumbnail: string;
  author: string;
  videoId: string;
  formats: Array<{
    quality: string;
    qualityLabel: string;
    container: string;
    hasVideo: boolean;
    hasAudio: boolean;
    type: 'video' | 'audio';
  }>;
}

interface DownloadResult {
  url: string;
  filename: string;
  mimeType: string;
}

type DownloadFormat = 'mp3' | 'mp4';
type VideoQuality = '1080p' | '720p' | '480p' | '360p';

export const YouTubePlayer = () => {
  const [url, setUrl] = useState('');
  const [info, setInfo] = useState<YouTubeInfo | null>(null);
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);

  // Download options
  const [format, setFormat] = useState<DownloadFormat>('mp4');
  const [quality, setQuality] = useState<VideoQuality>('720p');

  // Downloaded file for preview
  const [downloadedFile, setDownloadedFile] = useState<{
    blob: Blob;
    url: string;
    filename: string;
    mimeType: string;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  const loadInfo = useCallback(async () => {
    if (!url.trim()) return;

    setError(null);
    setLoading(true);
    setInfo(null);
    setEmbedUrl(null);
    setDownloadedFile(null);

    try {
      const response = await fetch('/api/youtube/info', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Failed to load video info');
      }

      const data: YouTubeInfo = await response.json();
      setInfo(data);

      notifications.show({
        title: 'Video Found',
        message: data.title,
        color: 'green',
        icon: <IconCheck size={16} />,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      notifications.show({
        title: 'Error',
        message,
        color: 'red',
      });
    } finally {
      setLoading(false);
    }
  }, [url]);

  const playVideo = useCallback(async () => {
    if (!url.trim()) return;

    setError(null);
    try {
      const response = await fetch('/api/youtube/embed', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Failed to get embed URL');
      }

      const data = await response.json();
      setEmbedUrl(data.embedUrl);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
    }
  }, [url]);

  const downloadVideo = useCallback(async () => {
    if (!url.trim() || !info) return;

    setError(null);
    setDownloading(true);
    setDownloadProgress(0);
    setDownloadedFile(null);

    try {
      // Step 1: Get download URL from backend
      setDownloadProgress(10);
      const response = await fetch('/api/youtube/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url,
          format,
          quality: format === 'mp4' ? quality : undefined,
        }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Failed to get download URL');
      }

      const result: DownloadResult = await response.json();
      setDownloadProgress(30);

      // Step 2: Fetch the actual file
      const fileResponse = await fetch(result.url);
      if (!fileResponse.ok) {
        throw new Error('Failed to download file');
      }

      setDownloadProgress(50);

      // Get content length for progress tracking
      const contentLength = fileResponse.headers.get('content-length');
      const total = contentLength ? parseInt(contentLength, 10) : 0;

      // Read the stream
      const reader = fileResponse.body?.getReader();
      if (!reader) {
        throw new Error('Failed to read download stream');
      }

      const chunks: BlobPart[] = [];
      let received = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        chunks.push(value);
        received += value.byteLength;

        if (total > 0) {
          const progress = 50 + Math.round((received / total) * 45);
          setDownloadProgress(Math.min(progress, 95));
        }
      }

      // Combine chunks into blob
      const blob = new Blob(chunks, { type: result.mimeType });
      const blobUrl = URL.createObjectURL(blob);

      setDownloadedFile({
        blob,
        url: blobUrl,
        filename: result.filename,
        mimeType: result.mimeType,
      });

      setDownloadProgress(100);

      notifications.show({
        title: 'Download Complete',
        message: `${result.filename} is ready for preview`,
        color: 'green',
        icon: <IconCheck size={16} />,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
      notifications.show({
        title: 'Download Failed',
        message,
        color: 'red',
      });
    } finally {
      setDownloading(false);
    }
  }, [url, info, format, quality]);

  const saveFile = useCallback(() => {
    if (!downloadedFile) return;

    const link = document.createElement('a');
    link.href = downloadedFile.url;
    link.download = downloadedFile.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    notifications.show({
      title: 'File Saved',
      message: downloadedFile.filename,
      color: 'green',
    });
  }, [downloadedFile]);

  const copyUrl = useCallback(() => {
    navigator.clipboard.writeText(url);
    notifications.show({
      title: 'Copied',
      message: 'URL copied to clipboard',
      color: 'blue',
    });
  }, [url]);

  const handleUrlChange = (value: string) => {
    setUrl(value);
  };

  const formatOptions = [
    { value: 'mp4', label: 'MP4 (Video)' },
    { value: 'mp3', label: 'MP3 (Audio Only)' },
  ];

  const qualityOptions = [
    { value: '1080p', label: '1080p (Full HD)' },
    { value: '720p', label: '720p (HD)' },
    { value: '480p', label: '480p' },
    { value: '360p', label: '360p' },
  ];

  return (
    <Card shadow="sm" padding="lg" radius="md" withBorder>
      <Title order={4} mb="md">
        YouTube Downloader
      </Title>

      <Stack gap="md">
        {/* URL Input */}
        <Group align="flex-end" gap="sm">
          <TextInput
            label="YouTube URL"
            placeholder="https://www.youtube.com/watch?v=..."
            value={url}
            onChange={(e) => handleUrlChange(e.target.value)}
            leftSection={<IconBrandYoutube size={16} />}
            rightSection={
              url && (
                <Tooltip label="Copy URL">
                  <ActionIcon variant="subtle" size="sm" onClick={copyUrl}>
                    <IconCopy size={14} />
                  </ActionIcon>
                </Tooltip>
              )
            }
            style={{ flex: 1 }}
          />
        </Group>

        {/* Action Buttons */}
        <Group gap="sm">
          <Button
            leftSection={<IconInfoCircle size={16} />}
            onClick={loadInfo}
            disabled={!url.trim()}
            loading={loading}
            variant="light">
            Get Info
          </Button>
          <Button
            leftSection={<IconPlayerPlay size={16} />}
            onClick={playVideo}
            disabled={!url.trim()}
            variant="light"
            color="red">
            Play (Embed)
          </Button>
          {info && (
            <Button
              leftSection={<IconExternalLink size={16} />}
              component="a"
              href={`https://www.youtube.com/watch?v=${info.videoId}`}
              target="_blank"
              variant="subtle">
              Open in YouTube
            </Button>
          )}
        </Group>

        {/* Error Alert */}
        {error && (
          <Alert
            icon={<IconAlertCircle size={16} />}
            title="Error"
            color="red"
            withCloseButton
            onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {/* Video Info */}
        {info && (
          <Paper p="md" withBorder>
            <Stack gap="sm">
              <Group justify="space-between" align="flex-start">
                <div>
                  <Text size="lg" fw={600}>
                    {info.title}
                  </Text>
                  <Text size="sm" c="dimmed">
                    by {info.author}
                  </Text>
                </div>
                <Badge color="red" variant="light">
                  YouTube
                </Badge>
              </Group>

              {info.thumbnail && (
                <Image
                  src={info.thumbnail}
                  alt="Thumbnail"
                  maw={480}
                  radius="md"
                />
              )}

              <Divider label="Download Options" labelPosition="center" />

              {/* Download Options */}
              <Group gap="md">
                <Select
                  label="Format"
                  data={formatOptions}
                  value={format}
                  onChange={(v) => setFormat((v as DownloadFormat) || 'mp4')}
                  leftSection={
                    format === 'mp3' ? (
                      <IconMusic size={16} />
                    ) : (
                      <IconVideo size={16} />
                    )
                  }
                  w={200}
                />
                {format === 'mp4' && (
                  <Select
                    label="Quality"
                    data={qualityOptions}
                    value={quality}
                    onChange={(v) => setQuality((v as VideoQuality) || '720p')}
                    w={200}
                  />
                )}
              </Group>

              {/* Download Progress */}
              {downloading && (
                <Stack gap="xs">
                  <Group gap="xs">
                    <Loader size="xs" />
                    <Text size="sm">Downloading...</Text>
                    <Text size="sm" c="dimmed">
                      {downloadProgress}%
                    </Text>
                  </Group>
                  <Progress value={downloadProgress} animated />
                </Stack>
              )}

              {/* Download Button */}
              <Button
                leftSection={<IconDownload size={16} />}
                onClick={downloadVideo}
                loading={downloading}
                color="green"
                fullWidth>
                Download {format.toUpperCase()}
                {format === 'mp4' && ` (${quality})`}
              </Button>
            </Stack>
          </Paper>
        )}

        {/* Downloaded File Preview */}
        {downloadedFile && (
          <Paper p="md" withBorder>
            <Stack gap="sm">
              <Group justify="space-between">
                <Text size="sm" fw={600}>
                  Downloaded: {downloadedFile.filename}
                </Text>
                <Badge color="green" variant="light">
                  Ready
                </Badge>
              </Group>

              {/* Video Preview */}
              {downloadedFile.mimeType.startsWith('video/') && (
                <AspectRatio ratio={16 / 9}>
                  <video
                    ref={videoRef}
                    src={downloadedFile.url}
                    controls
                    style={{
                      borderRadius: 'var(--mantine-radius-md)',
                      backgroundColor: '#000',
                    }}
                  />
                </AspectRatio>
              )}

              {/* Audio Preview */}
              {downloadedFile.mimeType.startsWith('audio/') && (
                <audio
                  ref={audioRef}
                  src={downloadedFile.url}
                  controls
                  style={{ width: '100%' }}
                />
              )}

              {/* Save Button */}
              <Button
                leftSection={<IconDownload size={16} />}
                onClick={saveFile}
                variant="filled">
                Save to Device
              </Button>

              <Text size="xs" c="dimmed">
                File size:{' '}
                {(downloadedFile.blob.size / (1024 * 1024)).toFixed(2)} MB
              </Text>
            </Stack>
          </Paper>
        )}

        {/* Embed Player */}
        {embedUrl && (
          <Paper p="md" withBorder>
            <Text size="sm" fw={600} mb="xs">
              Embedded Player:
            </Text>
            <AspectRatio ratio={16 / 9}>
              <iframe
                src={embedUrl}
                title="YouTube video player"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                style={{
                  border: 0,
                  borderRadius: 'var(--mantine-radius-md)',
                }}
              />
            </AspectRatio>
          </Paper>
        )}
      </Stack>
    </Card>
  );
};

export default YouTubePlayer;
