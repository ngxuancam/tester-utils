/**
 * YouTube download utilities using Cobalt API or yt-dlp
 */

export interface YouTubeInfo {
  title: string;
  duration: number;
  thumbnail: string;
  author: string;
  videoId: string;
  formats: YouTubeFormat[];
}

export interface YouTubeFormat {
  quality: string;
  qualityLabel: string;
  container: string;
  hasVideo: boolean;
  hasAudio: boolean;
  filesize?: number;
  type: 'video' | 'audio';
}

export interface DownloadOptions {
  url: string;
  format: 'mp3' | 'mp4';
  quality?: string;
}

export interface DownloadResult {
  url: string;
  filename: string;
  mimeType: string;
}

// Get video info via oEmbed API (doesn't require signature extraction)
export const getYouTubeInfo = async (url: string): Promise<YouTubeInfo> => {
  try {
    const videoId = extractVideoId(url);
    if (!videoId) {
      throw new Error('Invalid YouTube URL');
    }

    // Use oEmbed endpoint which doesn't require authentication
    const response = await fetch(
      `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`
    );

    if (!response.ok) {
      throw new Error('Failed to fetch video info');
    }

    const data = await response.json();

    // Default formats available through cobalt API
    const defaultFormats: YouTubeFormat[] = [
      {
        quality: '1080p',
        qualityLabel: '1080p (Full HD)',
        container: 'mp4',
        hasVideo: true,
        hasAudio: true,
        type: 'video',
      },
      {
        quality: '720p',
        qualityLabel: '720p (HD)',
        container: 'mp4',
        hasVideo: true,
        hasAudio: true,
        type: 'video',
      },
      {
        quality: '480p',
        qualityLabel: '480p',
        container: 'mp4',
        hasVideo: true,
        hasAudio: true,
        type: 'video',
      },
      {
        quality: '360p',
        qualityLabel: '360p',
        container: 'mp4',
        hasVideo: true,
        hasAudio: true,
        type: 'video',
      },
      {
        quality: 'audio',
        qualityLabel: 'Audio Only (MP3)',
        container: 'mp3',
        hasVideo: false,
        hasAudio: true,
        type: 'audio',
      },
    ];

    return {
      title: data.title || 'Unknown Title',
      duration: 0, // oEmbed doesn't provide duration
      thumbnail: data.thumbnail_url || '',
      author: data.author_name || 'Unknown',
      videoId,
      formats: defaultFormats,
    };
  } catch (error) {
    throw new Error(`Failed to get YouTube info: ${String(error)}`);
  }
};

// Extract video ID from YouTube URL
const extractVideoId = (url: string): string | null => {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/)([^\s&?]+)/,
    /^([a-zA-Z0-9_-]{11})$/,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }

  return null;
};

// Create embed URL for streaming
export const getYouTubeEmbedUrl = (url: string): string => {
  const videoId = extractVideoId(url);
  if (!videoId) {
    throw new Error('Invalid YouTube URL');
  }
  return `https://www.youtube.com/embed/${videoId}`;
};

// Download YouTube video using Cobalt API (free, no auth required)
// https://github.com/imputnet/cobalt
export const downloadYouTubeVideo = async (
  options: DownloadOptions
): Promise<DownloadResult> => {
  const { url, format, quality } = options;
  const videoId = extractVideoId(url);

  if (!videoId) {
    throw new Error('Invalid YouTube URL');
  }

  // Cobalt API endpoint
  const cobaltApiUrl = 'https://api.cobalt.tools/api/json';

  // Map quality to cobalt format
  const getQualityValue = (): string => {
    if (format === 'mp3') return '128'; // Audio bitrate
    switch (quality) {
      case '1080p':
        return '1080';
      case '720p':
        return '720';
      case '480p':
        return '480';
      case '360p':
        return '360';
      default:
        return '720';
    }
  };

  const requestBody = {
    url: `https://www.youtube.com/watch?v=${videoId}`,
    vCodec: 'h264',
    vQuality: getQualityValue(),
    aFormat: format === 'mp3' ? 'mp3' : 'mp3',
    isAudioOnly: format === 'mp3',
    isNoTTWatermark: true,
    isTTFullAudio: false,
    disableMetadata: false,
  };

  const response = await fetch(cobaltApiUrl, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    const errorData = await response.text();
    throw new Error(`Cobalt API error: ${errorData}`);
  }

  const data = await response.json();

  if (data.status === 'error') {
    throw new Error(data.text || 'Failed to get download URL');
  }

  if (data.status === 'rate-limit') {
    throw new Error('Rate limited. Please try again later.');
  }

  // Cobalt returns either direct URL or stream URL
  const downloadUrl = data.url || data.audio;

  if (!downloadUrl) {
    throw new Error('No download URL returned');
  }

  const extension = format === 'mp3' ? 'mp3' : 'mp4';
  const mimeType = format === 'mp3' ? 'audio/mpeg' : 'video/mp4';

  return {
    url: downloadUrl,
    filename: `youtube_${videoId}_${quality || 'audio'}.${extension}`,
    mimeType,
  };
};

// Alternative: Use yt-dlp if available on system
export const downloadWithYtDlp = async (
  options: DownloadOptions
): Promise<Buffer> => {
  const { url, format, quality } = options;
  const videoId = extractVideoId(url);

  if (!videoId) {
    throw new Error('Invalid YouTube URL');
  }

  const formatArg =
    format === 'mp3'
      ? '-x --audio-format mp3'
      : `-f "bestvideo[height<=${quality?.replace('p', '') || '720'}]+bestaudio/best"`;

  const proc = Bun.spawn(['yt-dlp', formatArg, '-o', '-', url], {
    stdout: 'pipe',
    stderr: 'pipe',
  });

  const output = await new Response(proc.stdout).arrayBuffer();
  const exitCode = await proc.exited;

  if (exitCode !== 0) {
    const stderr = await new Response(proc.stderr).text();
    throw new Error(`yt-dlp failed: ${stderr}`);
  }

  return Buffer.from(output);
};

// Check if yt-dlp is available
export const isYtDlpAvailable = async (): Promise<boolean> => {
  try {
    const proc = Bun.spawn(['yt-dlp', '--version'], {
      stdout: 'pipe',
      stderr: 'pipe',
    });
    await proc.exited;
    return proc.exitCode === 0;
  } catch {
    return false;
  }
};

export const getYouTubeStream = (): Readable => {
  throw new Error(
    'YouTube streaming requires external setup (yt-dlp). Use YouTube embed instead.'
  );
};

export const downloadYouTubeAudio = (): Readable => {
  throw new Error(
    'YouTube audio download requires external setup (yt-dlp). Use YouTube embed instead.'
  );
};
