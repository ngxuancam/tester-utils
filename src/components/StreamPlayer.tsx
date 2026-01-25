import { useCallback, useEffect, useRef, useState } from 'react';

import {
  ActionIcon,
  Alert,
  AspectRatio,
  Badge,
  Button,
  Card,
  Code,
  Collapse,
  CopyButton,
  Divider,
  Group,
  Paper,
  SegmentedControl,
  Select,
  Slider,
  Stack,
  Text,
  TextInput,
  Title,
  Tooltip,
} from '@mantine/core';
import { useLocalStorage } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';

import {
  IconAlertCircle,
  IconCheck,
  IconCopy,
  IconDeviceTv,
  IconLink,
  IconMaximize,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlayerStop,
  IconSettings,
  IconVolume,
  IconVolumeOff,
} from '@tabler/icons-react';
import * as dashjs from 'dashjs';
import Hls from 'hls.js';

type StreamType = 'auto' | 'hls' | 'dash' | 'mp4';

interface StreamHistory {
  url: string;
  type: StreamType;
  title?: string;
  timestamp: number;
}

// Sample streams for testing
const SAMPLE_STREAMS = [
  {
    name: 'Big Buck Bunny (HLS)',
    url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    type: 'hls' as StreamType,
  },
  {
    name: 'Sintel (DASH)',
    url: 'https://dash.akamaized.net/akamai/bbb_30fps/bbb_30fps.mpd',
    type: 'dash' as StreamType,
  },
  {
    name: 'Tears of Steel (HLS)',
    url: 'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8',
    type: 'hls' as StreamType,
  },
  {
    name: 'Live Stream Test (HLS)',
    url: 'https://cph-p2p-msl.akamaized.net/hls/live/2000341/test/master.m3u8',
    type: 'hls' as StreamType,
  },
  {
    name: 'Sample MP4',
    url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    type: 'mp4' as StreamType,
  },
];

export const StreamPlayer = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const dashPlayerRef = useRef<dashjs.MediaPlayerClass | null>(null);

  const [streamUrl, setStreamUrl] = useState('');
  const [streamType, setStreamType] = useState<StreamType>('auto');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [qualities, setQualities] = useState<
    Array<{ label: string; value: number }>
  >([]);
  const [currentQuality, setCurrentQuality] = useState<number>(-1);
  const [streamInfo, setStreamInfo] = useState<{
    type: string;
    levels?: number;
    currentLevel?: number;
  } | null>(null);

  // History with localStorage
  const [history, setHistory] = useLocalStorage<StreamHistory[]>({
    key: 'stream-player-history',
    defaultValue: [],
  });

  // Detect stream type from URL
  const detectStreamType = useCallback((url: string): StreamType => {
    const lowerUrl = url.toLowerCase();
    if (lowerUrl.includes('.m3u8') || lowerUrl.includes('hls')) {
      return 'hls';
    }
    if (lowerUrl.includes('.mpd') || lowerUrl.includes('dash')) {
      return 'dash';
    }
    if (
      lowerUrl.includes('.mp4') ||
      lowerUrl.includes('.webm') ||
      lowerUrl.includes('.ogg')
    ) {
      return 'mp4';
    }
    return 'hls'; // Default to HLS
  }, []);

  // Cleanup players
  const cleanup = useCallback(() => {
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }
    if (dashPlayerRef.current) {
      dashPlayerRef.current.reset();
      dashPlayerRef.current = null;
    }
    setQualities([]);
    setCurrentQuality(-1);
    setStreamInfo(null);
  }, []);

  // Initialize HLS player
  const initHls = useCallback(
    (url: string) => {
      const video = videoRef.current;
      if (!video) return;

      cleanup();

      if (Hls.isSupported()) {
        const hls = new Hls({
          enableWorker: true,
          lowLatencyMode: true,
        });

        hls.loadSource(url);
        hls.attachMedia(video);

        hls.on(Hls.Events.MANIFEST_PARSED, (_, data) => {
          setIsLoading(false);
          setStreamInfo({
            type: 'HLS',
            levels: data.levels.length,
          });

          // Get quality levels
          const levels = data.levels.map((level, index) => ({
            label: level.height ? `${level.height}p` : `Level ${index}`,
            value: index,
          }));
          levels.unshift({ label: 'Auto', value: -1 });
          setQualities(levels);

          video.play().catch(() => {});
          setIsPlaying(true);
        });

        hls.on(Hls.Events.LEVEL_SWITCHED, (_, data) => {
          setCurrentQuality(data.level);
          setStreamInfo((prev) => ({
            ...prev!,
            currentLevel: data.level,
          }));
        });

        hls.on(Hls.Events.ERROR, (_, data) => {
          if (data.fatal) {
            setError(`HLS Error: ${data.details}`);
            setIsLoading(false);
          }
        });

        hlsRef.current = hls;
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        // Safari native HLS support
        video.src = url;
        video.addEventListener('loadedmetadata', () => {
          setIsLoading(false);
          setStreamInfo({ type: 'HLS (Native)' });
          video.play().catch(() => {});
          setIsPlaying(true);
        });
      } else {
        setError('HLS is not supported in this browser');
        setIsLoading(false);
      }
    },
    [cleanup]
  );

  // Initialize DASH player
  const initDash = useCallback(
    (url: string) => {
      const video = videoRef.current;
      if (!video) return;

      cleanup();

      const player = dashjs.MediaPlayer().create();
      player.initialize(video, url, true);

      player.on(dashjs.MediaPlayer.events.STREAM_INITIALIZED, () => {
        setIsLoading(false);
        setStreamInfo({ type: 'DASH' });

        // Get quality levels from video element tracks (simplified for dash.js v5)
        try {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const videoQualities =
            (player as any).getRepresentationsByType?.('video') || [];
          if (videoQualities.length > 0) {
            const levels = videoQualities.map(
              (
                info: { height?: number; bandwidth?: number },
                index: number
              ) => ({
                label: info.height
                  ? `${info.height}p`
                  : `${Math.round((info.bandwidth || 0) / 1000)}kbps`,
                value: index,
              })
            );
            levels.unshift({ label: 'Auto', value: -1 });
            setQualities(levels);
          }
        } catch {
          // Quality selection not available
        }

        setIsPlaying(true);
      });

      player.on(
        dashjs.MediaPlayer.events.ERROR,
        (e: { error?: { message?: string } }) => {
          setError(`DASH Error: ${e.error?.message || 'Unknown error'}`);
          setIsLoading(false);
        }
      );

      dashPlayerRef.current = player;
    },
    [cleanup]
  );

  // Initialize MP4/direct video
  const initMp4 = useCallback(
    (url: string) => {
      const video = videoRef.current;
      if (!video) return;

      cleanup();

      video.src = url;
      video.load();

      video.addEventListener(
        'loadedmetadata',
        () => {
          setIsLoading(false);
          setStreamInfo({ type: 'MP4/Direct' });
          video.play().catch(() => {});
          setIsPlaying(true);
        },
        { once: true }
      );

      video.addEventListener(
        'error',
        () => {
          setError('Failed to load video');
          setIsLoading(false);
        },
        { once: true }
      );
    },
    [cleanup]
  );

  // Play stream
  const playStream = useCallback(() => {
    if (!streamUrl.trim()) {
      setError('Please enter a stream URL');
      return;
    }

    setError(null);
    setIsLoading(true);

    const type =
      streamType === 'auto' ? detectStreamType(streamUrl) : streamType;

    // Add to history
    const newHistory: StreamHistory = {
      url: streamUrl,
      type,
      timestamp: Date.now(),
    };
    setHistory((prev) => {
      const filtered = prev.filter((h) => h.url !== streamUrl);
      return [newHistory, ...filtered].slice(0, 10);
    });

    switch (type) {
      case 'hls':
        initHls(streamUrl);
        break;
      case 'dash':
        initDash(streamUrl);
        break;
      case 'mp4':
        initMp4(streamUrl);
        break;
      default:
        initHls(streamUrl);
    }

    notifications.show({
      title: 'Loading Stream',
      message: `Type: ${type.toUpperCase()}`,
      color: 'blue',
    });
  }, [
    streamUrl,
    streamType,
    detectStreamType,
    initHls,
    initDash,
    initMp4,
    setHistory,
  ]);

  // Stop stream
  const stopStream = useCallback(() => {
    cleanup();
    if (videoRef.current) {
      videoRef.current.src = '';
      videoRef.current.load();
    }
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, [cleanup]);

  // Toggle play/pause
  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      video.play().catch(() => {});
      setIsPlaying(true);
    } else {
      video.pause();
      setIsPlaying(false);
    }
  }, []);

  // Toggle mute
  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    video.muted = !video.muted;
    setIsMuted(video.muted);
  }, []);

  // Change quality
  const changeQuality = useCallback((quality: number) => {
    if (hlsRef.current) {
      hlsRef.current.currentLevel = quality;
      setCurrentQuality(quality);
    } else if (dashPlayerRef.current) {
      if (quality === -1) {
        dashPlayerRef.current.updateSettings({
          streaming: { abr: { autoSwitchBitrate: { video: true } } },
        });
      } else {
        dashPlayerRef.current.updateSettings({
          streaming: { abr: { autoSwitchBitrate: { video: false } } },
        });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (dashPlayerRef.current as any).setRepresentationForTypeByIndex?.(
          'video',
          quality
        );
      }
      setCurrentQuality(quality);
    }
  }, []);

  // Toggle fullscreen
  const toggleFullscreen = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      video.requestFullscreen();
    }
  }, []);

  // Handle volume change
  const handleVolumeChange = useCallback((value: number) => {
    const video = videoRef.current;
    if (!video) return;

    video.volume = value;
    setVolume(value);
    setIsMuted(value === 0);
  }, []);

  // Load sample stream and auto-play
  const loadSample = useCallback(
    (sample: (typeof SAMPLE_STREAMS)[0]) => {
      setStreamUrl(sample.url);
      setStreamType(sample.type);

      // Auto-play after setting URL
      setError(null);
      setIsLoading(true);

      // Add to history
      const newHistory: StreamHistory = {
        url: sample.url,
        type: sample.type,
        title: sample.name,
        timestamp: Date.now(),
      };
      setHistory((prev) => {
        const filtered = prev.filter((h) => h.url !== sample.url);
        return [newHistory, ...filtered].slice(0, 10);
      });

      switch (sample.type) {
        case 'hls':
          initHls(sample.url);
          break;
        case 'dash':
          initDash(sample.url);
          break;
        case 'mp4':
          initMp4(sample.url);
          break;
        default:
          initHls(sample.url);
      }

      notifications.show({
        title: 'Loading Sample Stream',
        message: sample.name,
        color: 'blue',
      });
    },
    [initHls, initDash, initMp4, setHistory]
  );

  // Video event listeners
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handleTimeUpdate = () => setCurrentTime(video.currentTime);
    const handleDurationChange = () => setDuration(video.duration);
    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleVolumeChange = () => {
      setVolume(video.volume);
      setIsMuted(video.muted);
    };

    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('durationchange', handleDurationChange);
    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('volumechange', handleVolumeChange);

    return () => {
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('durationchange', handleDurationChange);
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('volumechange', handleVolumeChange);
    };
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  // Format time
  const formatTime = (seconds: number): string => {
    if (!isFinite(seconds)) return 'Live';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    if (h > 0) {
      return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <Card shadow="sm" padding="lg" radius="md" withBorder>
      <Title order={4} mb="md">
        Stream Player (HLS/DASH/MP4)
      </Title>

      <Stack gap="md">
        {/* Stream URL Input */}
        <Group align="flex-end" gap="sm">
          <TextInput
            label="Stream URL"
            placeholder="https://example.com/stream.m3u8"
            value={streamUrl}
            onChange={(e) => setStreamUrl(e.target.value)}
            leftSection={<IconLink size={16} />}
            rightSection={
              streamUrl && (
                <CopyButton value={streamUrl}>
                  {({ copied, copy }) => (
                    <Tooltip label={copied ? 'Copied' : 'Copy'}>
                      <ActionIcon variant="subtle" size="sm" onClick={copy}>
                        {copied ? (
                          <IconCheck size={14} />
                        ) : (
                          <IconCopy size={14} />
                        )}
                      </ActionIcon>
                    </Tooltip>
                  )}
                </CopyButton>
              )
            }
            style={{ flex: 1 }}
            onKeyDown={(e) => e.key === 'Enter' && playStream()}
          />
        </Group>

        {/* Stream Type Selector */}
        <Group gap="md">
          <SegmentedControl
            value={streamType}
            onChange={(v) => setStreamType(v as StreamType)}
            data={[
              { label: 'Auto', value: 'auto' },
              { label: 'HLS', value: 'hls' },
              { label: 'DASH', value: 'dash' },
              { label: 'MP4', value: 'mp4' },
            ]}
          />
          <Button
            leftSection={<IconPlayerPlay size={16} />}
            onClick={playStream}
            loading={isLoading}
            disabled={!streamUrl.trim()}>
            Play
          </Button>
          <Button
            leftSection={<IconPlayerStop size={16} />}
            onClick={stopStream}
            variant="light"
            color="red">
            Stop
          </Button>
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

        {/* Video Player */}
        <Paper p="xs" withBorder radius="md" bg="dark.9">
          <AspectRatio ratio={16 / 9}>
            <video
              ref={videoRef}
              controls={false}
              style={{
                width: '100%',
                height: '100%',
                backgroundColor: '#000',
                borderRadius: 'var(--mantine-radius-md)',
              }}
              onClick={togglePlay}
            />
          </AspectRatio>

          {/* Custom Controls */}
          <Group justify="space-between" mt="xs" px="xs">
            <Group gap="xs">
              <ActionIcon variant="subtle" onClick={togglePlay}>
                {isPlaying ? (
                  <IconPlayerPause size={18} />
                ) : (
                  <IconPlayerPlay size={18} />
                )}
              </ActionIcon>
              <ActionIcon variant="subtle" onClick={toggleMute}>
                {isMuted ? (
                  <IconVolumeOff size={18} />
                ) : (
                  <IconVolume size={18} />
                )}
              </ActionIcon>
              <Slider
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                min={0}
                max={1}
                step={0.1}
                w={80}
                size="xs"
              />
              <Text size="xs" c="dimmed">
                {formatTime(currentTime)} / {formatTime(duration)}
              </Text>
            </Group>

            <Group gap="xs">
              {streamInfo && (
                <Badge variant="light" size="sm">
                  {streamInfo.type}
                </Badge>
              )}
              {qualities.length > 0 && (
                <Select
                  size="xs"
                  w={100}
                  data={qualities.map((q) => ({
                    value: String(q.value),
                    label: q.label,
                  }))}
                  value={String(currentQuality)}
                  onChange={(v) => changeQuality(parseInt(v || '-1'))}
                />
              )}
              <ActionIcon
                variant="subtle"
                onClick={() => setShowSettings((v) => !v)}>
                <IconSettings size={18} />
              </ActionIcon>
              <ActionIcon variant="subtle" onClick={toggleFullscreen}>
                <IconMaximize size={18} />
              </ActionIcon>
            </Group>
          </Group>
        </Paper>

        {/* Settings Panel */}
        <Collapse in={showSettings}>
          <Paper p="md" withBorder>
            <Text size="sm" fw={600} mb="sm">
              Stream Info
            </Text>
            {streamInfo && (
              <Stack gap="xs">
                <Text size="xs">Type: {streamInfo.type}</Text>
                {streamInfo.levels && (
                  <Text size="xs">Quality Levels: {streamInfo.levels}</Text>
                )}
                <Code block>{streamUrl}</Code>
              </Stack>
            )}
          </Paper>
        </Collapse>

        <Divider label="Sample Streams" labelPosition="center" />

        {/* Sample Streams */}
        <Stack gap="xs">
          {SAMPLE_STREAMS.map((sample, index) => (
            <Paper
              key={index}
              p="sm"
              withBorder
              style={{ cursor: 'pointer' }}
              onClick={() => loadSample(sample)}>
              <Group justify="space-between">
                <Group gap="xs">
                  <IconDeviceTv size={16} />
                  <Text size="sm">{sample.name}</Text>
                </Group>
                <Badge size="xs" variant="light">
                  {sample.type.toUpperCase()}
                </Badge>
              </Group>
            </Paper>
          ))}
        </Stack>

        {/* History */}
        {history.length > 0 && (
          <>
            <Divider label="Recent Streams" labelPosition="center" />
            <Stack gap="xs">
              {history.slice(0, 5).map((item, index) => (
                <Paper
                  key={index}
                  p="sm"
                  withBorder
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    setStreamUrl(item.url);
                    setStreamType(item.type);
                  }}>
                  <Group justify="space-between">
                    <Text size="xs" truncate style={{ maxWidth: 400 }}>
                      {item.url}
                    </Text>
                    <Group gap="xs">
                      <Badge size="xs" variant="light">
                        {item.type.toUpperCase()}
                      </Badge>
                      <Text size="xs" c="dimmed">
                        {new Date(item.timestamp).toLocaleDateString()}
                      </Text>
                    </Group>
                  </Group>
                </Paper>
              ))}
            </Stack>
          </>
        )}
      </Stack>
    </Card>
  );
};

export default StreamPlayer;
