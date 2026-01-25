import { useEffect, useState } from 'react';

import {
  Alert,
  Button,
  Card,
  FileInput,
  Group,
  Image,
  Paper,
  Select,
  Slider,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';

import {
  IconAlertCircle,
  IconDownload,
  IconPalette,
  IconUpload,
} from '@tabler/icons-react';

type Position =
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'center';

// Calculate position coordinates
const getPositionCoords = (
  position: Position,
  canvasWidth: number,
  canvasHeight: number,
  overlayWidth: number,
  overlayHeight: number,
  padding: number = 20
): { x: number; y: number } => {
  switch (position) {
    case 'top-left':
      return { x: padding, y: padding };
    case 'top-right':
      return { x: canvasWidth - overlayWidth - padding, y: padding };
    case 'bottom-left':
      return { x: padding, y: canvasHeight - overlayHeight - padding };
    case 'bottom-right':
      return {
        x: canvasWidth - overlayWidth - padding,
        y: canvasHeight - overlayHeight - padding,
      };
    case 'center':
      return {
        x: (canvasWidth - overlayWidth) / 2,
        y: (canvasHeight - overlayHeight) / 2,
      };
    default:
      return {
        x: canvasWidth - overlayWidth - padding,
        y: canvasHeight - overlayHeight - padding,
      };
  }
};

// Load image from file
const loadImage = (file: File): Promise<HTMLImageElement> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new window.Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

// Brand image with logo or watermark text
const brandImageCanvas = async (
  sourceFile: File,
  logoFile: File | null,
  watermarkText: string,
  position: Position,
  opacity: number
): Promise<string> => {
  const sourceImg = await loadImage(sourceFile);

  const canvas = document.createElement('canvas');
  canvas.width = sourceImg.width;
  canvas.height = sourceImg.height;

  const ctx = canvas.getContext('2d')!;

  // Draw source image
  ctx.drawImage(sourceImg, 0, 0);

  // Set opacity
  ctx.globalAlpha = opacity;

  if (logoFile) {
    // Draw logo
    const logoImg = await loadImage(logoFile);

    // Scale logo to be max 20% of source image
    const maxSize = Math.min(sourceImg.width, sourceImg.height) * 0.2;
    const scale = Math.min(
      maxSize / logoImg.width,
      maxSize / logoImg.height,
      1
    );
    const scaledWidth = logoImg.width * scale;
    const scaledHeight = logoImg.height * scale;

    const { x, y } = getPositionCoords(
      position,
      sourceImg.width,
      sourceImg.height,
      scaledWidth,
      scaledHeight
    );

    ctx.drawImage(logoImg, x, y, scaledWidth, scaledHeight);
  }

  if (watermarkText) {
    // Draw watermark text
    const fontSize = Math.max(
      16,
      Math.min(sourceImg.width, sourceImg.height) * 0.05
    );
    ctx.font = `bold ${fontSize}px Arial, sans-serif`;

    const metrics = ctx.measureText(watermarkText);
    const textWidth = metrics.width;
    const textHeight = fontSize;

    const { x, y } = getPositionCoords(
      position,
      sourceImg.width,
      sourceImg.height,
      textWidth,
      textHeight
    );

    // Text shadow for better visibility
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillText(watermarkText, x + 2, y + textHeight + 2);

    // Main text
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.fillText(watermarkText, x, y + textHeight);
  }

  ctx.globalAlpha = 1;

  return canvas.toDataURL('image/png');
};

// Download data URL as file
const downloadDataUrl = (dataUrl: string, filename: string) => {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.click();
};

export const MediaBranding = () => {
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [watermarkText, setWatermarkText] = useState('');
  const [position, setPosition] = useState<string>('bottom-right');
  const [opacity, setOpacity] = useState(50);
  const [preview, setPreview] = useState<string | null>(null);
  const [sourcePreview, setSourcePreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Show source image preview
  useEffect(() => {
    if (sourceFile) {
      const url = URL.createObjectURL(sourceFile);
      setSourcePreview(url);
      return () => URL.revokeObjectURL(url);
    } else {
      setSourcePreview(null);
    }
  }, [sourceFile]);

  const brandImage = async () => {
    if (!sourceFile) {
      setError('Please select a source image');
      return;
    }

    if (!logoFile && !watermarkText) {
      setError('Please provide a logo or watermark text');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const dataUrl = await brandImageCanvas(
        sourceFile,
        logoFile,
        watermarkText,
        position as Position,
        opacity / 100
      );

      setPreview(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = () => {
    if (preview) {
      const filename = sourceFile
        ? `branded-${sourceFile.name.replace(/\.[^.]+$/, '')}.png`
        : 'branded.png';
      downloadDataUrl(preview, filename);
    }
  };

  return (
    <Card shadow="sm" padding="lg" radius="md" withBorder>
      <Title order={4} mb="md">
        Media Branding
      </Title>

      <Stack>
        <FileInput
          label="Source Image"
          placeholder="Click to select image"
          accept="image/*"
          value={sourceFile}
          onChange={setSourceFile}
          leftSection={<IconUpload size={16} />}
        />

        {sourcePreview && (
          <Paper p="xs" withBorder>
            <Text size="xs" c="dimmed" mb="xs">
              Source Preview:
            </Text>
            <Image
              src={sourcePreview}
              alt="Source"
              radius="sm"
              mah={150}
              fit="contain"
            />
          </Paper>
        )}

        <FileInput
          label="Logo (optional)"
          placeholder="Click to select logo"
          accept="image/*"
          value={logoFile}
          onChange={setLogoFile}
          leftSection={<IconUpload size={16} />}
        />

        <TextInput
          label="Watermark Text (optional)"
          placeholder="Your watermark text"
          value={watermarkText}
          onChange={(e) => setWatermarkText(e.target.value)}
        />

        <Select
          label="Position"
          value={position}
          onChange={(val) => setPosition(val || 'bottom-right')}
          data={[
            { value: 'top-left', label: 'Top Left' },
            { value: 'top-right', label: 'Top Right' },
            { value: 'bottom-left', label: 'Bottom Left' },
            { value: 'bottom-right', label: 'Bottom Right' },
            { value: 'center', label: 'Center' },
          ]}
        />

        <Stack gap="xs">
          <Group justify="space-between">
            <Text size="sm" fw={500}>
              Opacity
            </Text>
            <Text size="sm" c="dimmed">
              {opacity}%
            </Text>
          </Group>
          <Slider
            value={opacity}
            onChange={setOpacity}
            min={10}
            max={100}
            marks={[
              { value: 10, label: '10%' },
              { value: 50, label: '50%' },
              { value: 100, label: '100%' },
            ]}
          />
        </Stack>

        <Button
          leftSection={<IconPalette size={16} />}
          onClick={brandImage}
          disabled={!sourceFile || (!logoFile && !watermarkText)}
          loading={loading}
          mt="sm">
          Brand Image
        </Button>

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

        {preview && (
          <Paper p="md" withBorder>
            <Group justify="space-between" mb="xs">
              <Text size="sm" fw={600}>
                Result:
              </Text>
              <Button
                size="xs"
                variant="light"
                leftSection={<IconDownload size={14} />}
                onClick={handleDownload}>
                Download
              </Button>
            </Group>
            <Image src={preview} alt="Branded" radius="md" />
          </Paper>
        )}
      </Stack>
    </Card>
  );
};
