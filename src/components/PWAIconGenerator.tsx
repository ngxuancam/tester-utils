import { useCallback, useState } from 'react';

import {
  ActionIcon,
  Badge,
  Button,
  Card,
  FileInput,
  Group,
  Image,
  Paper,
  Progress,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';

import {
  IconCheck,
  IconDownload,
  IconPhoto,
  IconTrash,
  IconUpload,
} from '@tabler/icons-react';
import JSZip from 'jszip';

// PWA icon sizes required for manifest
const ICON_SIZES = [72, 96, 128, 144, 152, 192, 384, 512];

// Favicon sizes
const FAVICON_SIZES = [16, 32, 48, 64, 128, 256];

// Apple touch icon sizes
const APPLE_SIZES = [120, 152, 167, 180];

interface GeneratedIcon {
  size: number;
  name: string;
  blob: Blob;
  url: string;
  category: 'pwa' | 'favicon' | 'apple';
}

export function PWAIconGenerator() {
  const [sourceImage, setSourceImage] = useState<string | null>(null);
  const [sourceFile, setSourceFile] = useState<File | null>(null);
  const [generatedIcons, setGeneratedIcons] = useState<GeneratedIcon[]>([]);
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState(0);

  // Load image from file
  const handleFileChange = useCallback((file: File | null) => {
    if (!file) {
      setSourceImage(null);
      setSourceFile(null);
      setGeneratedIcons([]);
      return;
    }

    setSourceFile(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      setSourceImage(e.target?.result as string);
      setGeneratedIcons([]);
    };
    reader.readAsDataURL(file);
  }, []);

  // Use default logo
  const useDefaultLogo = useCallback(async () => {
    try {
      // Fetch the logo.svg from the app
      const response = await fetch('/logo.svg');
      const svgText = await response.text();

      // Convert SVG to data URL
      const svgBlob = new Blob([svgText], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(svgBlob);

      setSourceImage(url);
      setSourceFile(new File([svgBlob], 'logo.svg', { type: 'image/svg+xml' }));
      setGeneratedIcons([]);

      notifications.show({
        title: 'Logo loaded',
        message: 'Using default app logo',
        color: 'green',
      });
    } catch (error) {
      notifications.show({
        title: 'Error',
        message: 'Failed to load default logo',
        color: 'red',
      });
    }
  }, []);

  // Generate icon at specific size
  const generateIcon = useCallback(
    async (
      img: HTMLImageElement,
      size: number,
      category: 'pwa' | 'favicon' | 'apple'
    ): Promise<GeneratedIcon> => {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas context not available');
      }

      // Fill with transparent background
      ctx.clearRect(0, 0, size, size);

      // Calculate scaling to fit the image in the center
      const scale = Math.min(size / img.width, size / img.height);
      const scaledWidth = img.width * scale;
      const scaledHeight = img.height * scale;
      const x = (size - scaledWidth) / 2;
      const y = (size - scaledHeight) / 2;

      // Enable image smoothing for better quality
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // Draw the image
      ctx.drawImage(img, x, y, scaledWidth, scaledHeight);

      // Convert to blob
      return new Promise((resolve, reject) => {
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Failed to generate icon'));
              return;
            }

            const prefix =
              category === 'pwa'
                ? 'icon'
                : category === 'apple'
                  ? 'apple-touch-icon'
                  : 'favicon';

            resolve({
              size,
              name: `${prefix}-${size}x${size}.png`,
              blob,
              url: URL.createObjectURL(blob),
              category,
            });
          },
          'image/png',
          1.0
        );
      });
    },
    []
  );

  // Generate all icons
  const handleGenerate = useCallback(async () => {
    if (!sourceImage) {
      notifications.show({
        title: 'Error',
        message: 'Please select a source image first',
        color: 'red',
      });
      return;
    }

    setGenerating(true);
    setProgress(0);

    try {
      // Clean up old URLs
      for (const icon of generatedIcons) {
        URL.revokeObjectURL(icon.url);
      }

      // Load image
      const img = new window.Image();
      img.crossOrigin = 'anonymous';

      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Failed to load image'));
        img.src = sourceImage;
      });

      const allSizes = [
        ...ICON_SIZES.map((s) => ({ size: s, category: 'pwa' as const })),
        ...FAVICON_SIZES.map((s) => ({
          size: s,
          category: 'favicon' as const,
        })),
        ...APPLE_SIZES.map((s) => ({ size: s, category: 'apple' as const })),
      ];

      const icons: GeneratedIcon[] = [];
      let completed = 0;

      for (const { size, category } of allSizes) {
        const icon = await generateIcon(img, size, category);
        icons.push(icon);
        completed++;
        setProgress((completed / allSizes.length) * 100);
      }

      setGeneratedIcons(icons);

      notifications.show({
        title: 'Success',
        message: `Generated ${icons.length} icons`,
        color: 'green',
        icon: <IconCheck size={16} />,
      });
    } catch (error) {
      notifications.show({
        title: 'Error',
        message:
          error instanceof Error ? error.message : 'Failed to generate icons',
        color: 'red',
      });
    } finally {
      setGenerating(false);
    }
  }, [sourceImage, generatedIcons, generateIcon]);

  // Download single icon
  const downloadIcon = useCallback((icon: GeneratedIcon) => {
    const a = document.createElement('a');
    a.href = icon.url;
    a.download = icon.name;
    a.click();
  }, []);

  // Download all icons as ZIP
  const downloadAll = useCallback(async () => {
    if (generatedIcons.length === 0) return;

    try {
      const zip = new JSZip();

      // Create folders
      const pwaFolder = zip.folder('icons');
      const faviconFolder = zip.folder('favicons');
      const appleFolder = zip.folder('apple-touch-icons');

      for (const icon of generatedIcons) {
        const folder =
          icon.category === 'pwa'
            ? pwaFolder
            : icon.category === 'apple'
              ? appleFolder
              : faviconFolder;

        folder?.file(icon.name, icon.blob);
      }

      // Generate manifest snippet
      const manifestIcons = generatedIcons
        .filter((i) => i.category === 'pwa')
        .map((i) => ({
          src: `/icons/${i.name}`,
          sizes: `${i.size}x${i.size}`,
          type: 'image/png',
          purpose: 'any maskable',
        }));

      zip.file('manifest-icons.json', JSON.stringify(manifestIcons, null, 2));

      // Generate HTML snippet
      const htmlSnippet = `<!-- PWA Icons -->
<link rel="manifest" href="/manifest.json" />
<link rel="icon" type="image/png" sizes="32x32" href="/favicons/favicon-32x32.png" />
<link rel="icon" type="image/png" sizes="16x16" href="/favicons/favicon-16x16.png" />

<!-- Apple Touch Icons -->
${generatedIcons
  .filter((i) => i.category === 'apple')
  .map(
    (i) =>
      `<link rel="apple-touch-icon" sizes="${i.size}x${i.size}" href="/apple-touch-icons/${i.name}" />`
  )
  .join('\n')}
`;

      zip.file('html-snippet.html', htmlSnippet);

      // Download ZIP
      const content = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(content);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'pwa-icons.zip';
      a.click();
      URL.revokeObjectURL(url);

      notifications.show({
        title: 'Downloaded',
        message: 'All icons packed in ZIP file',
        color: 'green',
      });
    } catch (error) {
      notifications.show({
        title: 'Error',
        message: 'Failed to create ZIP file',
        color: 'red',
      });
    }
  }, [generatedIcons]);

  // Clear all
  const clearAll = useCallback(() => {
    for (const icon of generatedIcons) {
      URL.revokeObjectURL(icon.url);
    }
    if (sourceImage) {
      URL.revokeObjectURL(sourceImage);
    }
    setSourceImage(null);
    setSourceFile(null);
    setGeneratedIcons([]);
    setProgress(0);
  }, [generatedIcons, sourceImage]);

  const pwaIcons = generatedIcons.filter((i) => i.category === 'pwa');
  const faviconIcons = generatedIcons.filter((i) => i.category === 'favicon');
  const appleIcons = generatedIcons.filter((i) => i.category === 'apple');

  return (
    <Card shadow="sm" padding="lg" radius="md" withBorder>
      <Stack gap="md">
        <Group justify="space-between">
          <Title order={4}>PWA Icon Generator</Title>
          {(sourceImage || generatedIcons.length > 0) && (
            <ActionIcon variant="subtle" color="red" onClick={clearAll}>
              <IconTrash size={18} />
            </ActionIcon>
          )}
        </Group>

        <Text size="sm" c="dimmed">
          Generate all required PWA, favicon, and Apple touch icons from a
          single source image. Recommended: use a square image at least 512x512
          pixels.
        </Text>

        {/* Source image selection */}
        <Paper p="md" withBorder>
          <Stack gap="md">
            <Group>
              <FileInput
                label="Source Image"
                placeholder="Select PNG, SVG, or JPG"
                accept="image/png,image/svg+xml,image/jpeg"
                leftSection={<IconPhoto size={16} />}
                value={sourceFile}
                onChange={handleFileChange}
                style={{ flex: 1 }}
              />
              <Button
                variant="light"
                leftSection={<IconUpload size={16} />}
                onClick={useDefaultLogo}
                mt={24}>
                Use App Logo
              </Button>
            </Group>

            {sourceImage && (
              <Group>
                <Paper p="xs" withBorder>
                  <Image
                    src={sourceImage}
                    alt="Source"
                    h={100}
                    w={100}
                    fit="contain"
                    style={{ background: 'var(--mantine-color-gray-1)' }}
                  />
                </Paper>
                <Stack gap="xs">
                  <Text size="sm" fw={500}>
                    Source image loaded
                  </Text>
                  <Text size="xs" c="dimmed">
                    Click Generate to create all icon sizes
                  </Text>
                </Stack>
              </Group>
            )}
          </Stack>
        </Paper>

        {/* Generate button */}
        <Button
          leftSection={<IconPhoto size={16} />}
          onClick={handleGenerate}
          loading={generating}
          disabled={!sourceImage}>
          Generate All Icons
        </Button>

        {/* Progress */}
        {generating && <Progress value={progress} animated striped />}

        {/* Generated icons */}
        {generatedIcons.length > 0 && (
          <>
            <Group justify="space-between">
              <Text fw={500}>Generated Icons ({generatedIcons.length})</Text>
              <Button
                variant="light"
                size="sm"
                leftSection={<IconDownload size={16} />}
                onClick={downloadAll}>
                Download All (ZIP)
              </Button>
            </Group>

            {/* PWA Icons */}
            {pwaIcons.length > 0 && (
              <Paper p="md" withBorder>
                <Stack gap="sm">
                  <Group>
                    <Badge color="blue">PWA Icons</Badge>
                    <Text size="xs" c="dimmed">
                      For manifest.json
                    </Text>
                  </Group>
                  <SimpleGrid
                    cols={{ base: 3, sm: 4, md: 6, lg: 8 }}
                    spacing="xs">
                    {pwaIcons.map((icon) => (
                      <Paper
                        key={icon.name}
                        p="xs"
                        withBorder
                        style={{ cursor: 'pointer', textAlign: 'center' }}
                        onClick={() => downloadIcon(icon)}>
                        <Image
                          src={icon.url}
                          alt={icon.name}
                          h={48}
                          w={48}
                          fit="contain"
                          mx="auto"
                          style={{ background: 'var(--mantine-color-gray-1)' }}
                        />
                        <Text size="xs" mt={4}>
                          {icon.size}px
                        </Text>
                      </Paper>
                    ))}
                  </SimpleGrid>
                </Stack>
              </Paper>
            )}

            {/* Favicon Icons */}
            {faviconIcons.length > 0 && (
              <Paper p="md" withBorder>
                <Stack gap="sm">
                  <Group>
                    <Badge color="green">Favicons</Badge>
                    <Text size="xs" c="dimmed">
                      For browser tabs
                    </Text>
                  </Group>
                  <SimpleGrid
                    cols={{ base: 3, sm: 4, md: 6, lg: 8 }}
                    spacing="xs">
                    {faviconIcons.map((icon) => (
                      <Paper
                        key={icon.name}
                        p="xs"
                        withBorder
                        style={{ cursor: 'pointer', textAlign: 'center' }}
                        onClick={() => downloadIcon(icon)}>
                        <Image
                          src={icon.url}
                          alt={icon.name}
                          h={32}
                          w={32}
                          fit="contain"
                          mx="auto"
                          style={{ background: 'var(--mantine-color-gray-1)' }}
                        />
                        <Text size="xs" mt={4}>
                          {icon.size}px
                        </Text>
                      </Paper>
                    ))}
                  </SimpleGrid>
                </Stack>
              </Paper>
            )}

            {/* Apple Touch Icons */}
            {appleIcons.length > 0 && (
              <Paper p="md" withBorder>
                <Stack gap="sm">
                  <Group>
                    <Badge color="gray">Apple Touch Icons</Badge>
                    <Text size="xs" c="dimmed">
                      For iOS devices
                    </Text>
                  </Group>
                  <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="xs">
                    {appleIcons.map((icon) => (
                      <Paper
                        key={icon.name}
                        p="xs"
                        withBorder
                        style={{ cursor: 'pointer', textAlign: 'center' }}
                        onClick={() => downloadIcon(icon)}>
                        <Image
                          src={icon.url}
                          alt={icon.name}
                          h={48}
                          w={48}
                          fit="contain"
                          mx="auto"
                          style={{ background: 'var(--mantine-color-gray-1)' }}
                        />
                        <Text size="xs" mt={4}>
                          {icon.size}px
                        </Text>
                      </Paper>
                    ))}
                  </SimpleGrid>
                </Stack>
              </Paper>
            )}
          </>
        )}
      </Stack>
    </Card>
  );
}
