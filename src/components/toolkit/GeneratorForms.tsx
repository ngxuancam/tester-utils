import { useCallback } from 'react';

import {
  Button,
  Checkbox,
  ColorInput,
  Group,
  NumberInput,
  Paper,
  SegmentedControl,
  Select,
  Stack,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';

import {
  IconAlertTriangle,
  IconCheck,
  IconEye,
  IconFileOff,
  IconFileText,
} from '@tabler/icons-react';

import type {
  AudioFormValues,
  ImageFormValues,
  ImageFormat,
  PreviewFile,
  TextFormValues,
  TextFormat,
} from '../../types/toolkit.types';
import {
  generateAudio,
  generateBigFile,
  generateCorruptFile,
  generateImage,
  generatePdf,
  generateText,
  getFileExtension,
  getMimeType,
} from '../../utils/generators';

interface GeneratorFormsProps {
  onFileGenerated: (
    name: string,
    type: 'text' | 'image' | 'audio',
    mimeType: string,
    blob: Blob,
    content?: string
  ) => void;
  previewFile: PreviewFile | null;
  setPreviewFile: (file: PreviewFile | null) => void;
  autoSaveToStorage: boolean;
  loading: boolean;
  setLoading: (loading: boolean) => void;
}

// Image Generator Form
export const ImageGeneratorForm = ({
  onFileGenerated,
  previewFile,
  setPreviewFile,
  autoSaveToStorage,
  loading,
  setLoading,
}: GeneratorFormsProps) => {
  const form = useForm<ImageFormValues>({
    mode: 'uncontrolled',
    initialValues: {
      mode: 'dimensions',
      width: 800,
      height: 600,
      targetSizeMB: 1,
      format: 'png',
      backgroundColor: '#cccccc',
      text: '',
    },
    validate: {
      width: (value) =>
        value < 1 || value > 8192 ? 'Width must be between 1 and 8192' : null,
      height: (value) =>
        value < 1 || value > 8192 ? 'Height must be between 1 and 8192' : null,
      targetSizeMB: (value) =>
        value < 0.1 || value > 50
          ? 'Target size must be between 0.1 and 50 MB'
          : null,
    },
  });

  const handleSubmit = useCallback(
    async (values: ImageFormValues) => {
      setLoading(true);
      try {
        const blob = await generateImage({
          mode: values.mode,
          width: values.width,
          height: values.height,
          targetSizeMB: values.targetSizeMB,
          format: values.format as ImageFormat,
          backgroundColor: values.backgroundColor,
          text: values.text || undefined,
        });

        const filename =
          values.mode === 'filesize'
            ? `sample-${values.targetSizeMB}mb.${values.format}`
            : `sample-${values.width}x${values.height}.${values.format}`;

        const mimeType = getMimeType('image', values.format);

        const preview: PreviewFile = {
          id: `preview-${Date.now()}`,
          name: filename,
          type: 'image',
          mimeType,
          blob,
          createdAt: new Date(),
        };

        setPreviewFile(preview);

        if (autoSaveToStorage) {
          onFileGenerated(filename, 'image', mimeType, blob);
          notifications.show({
            title: 'Image generated',
            message: `${filename} has been saved to storage`,
            color: 'green',
            icon: <IconCheck size={16} />,
          });
        }
      } catch (error) {
        notifications.show({
          title: 'Error',
          message:
            error instanceof Error ? error.message : 'Failed to generate image',
          color: 'red',
        });
      } finally {
        setLoading(false);
      }
    },
    [onFileGenerated, setPreviewFile, autoSaveToStorage, setLoading]
  );

  const mode = form.getValues().mode;

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Stack gap="md">
        <SegmentedControl
          data={[
            { value: 'dimensions', label: 'By Dimensions' },
            { value: 'filesize', label: 'By File Size' },
          ]}
          key={form.key('mode')}
          {...form.getInputProps('mode')}
          fullWidth
        />

        {mode === 'dimensions' ? (
          <Group grow>
            <NumberInput
              label="Width (px)"
              min={1}
              max={8192}
              key={form.key('width')}
              {...form.getInputProps('width')}
            />
            <NumberInput
              label="Height (px)"
              min={1}
              max={8192}
              key={form.key('height')}
              {...form.getInputProps('height')}
            />
          </Group>
        ) : (
          <NumberInput
            label="Target File Size (MB)"
            min={0.1}
            max={50}
            step={0.1}
            decimalScale={1}
            description="Generate image with approximate file size"
            key={form.key('targetSizeMB')}
            {...form.getInputProps('targetSizeMB')}
          />
        )}

        <Select
          label="Format"
          data={[
            { value: 'png', label: 'PNG' },
            { value: 'jpeg', label: 'JPEG' },
            { value: 'webp', label: 'WebP' },
          ]}
          key={form.key('format')}
          {...form.getInputProps('format')}
        />

        <ColorInput
          label="Background Color"
          key={form.key('backgroundColor')}
          {...form.getInputProps('backgroundColor')}
        />

        <TextInput
          label="Custom Text (optional)"
          placeholder="Leave empty for dimensions"
          key={form.key('text')}
          {...form.getInputProps('text')}
        />

        <Button
          type="submit"
          leftSection={<IconEye size={16} />}
          loading={loading}>
          Generate & Preview
        </Button>
      </Stack>
    </form>
  );
};

// Audio Generator Form
export const AudioGeneratorForm = ({
  onFileGenerated,
  previewFile,
  setPreviewFile,
  autoSaveToStorage,
  loading,
  setLoading,
}: GeneratorFormsProps) => {
  const form = useForm<AudioFormValues>({
    mode: 'uncontrolled',
    initialValues: {
      duration: 5,
      frequency: 440,
    },
    validate: {
      duration: (value) =>
        value < 1 || value > 60
          ? 'Duration must be between 1 and 60 seconds'
          : null,
      frequency: (value) =>
        value < 20 || value > 20000
          ? 'Frequency must be between 20 and 20000 Hz'
          : null,
    },
  });

  const handleSubmit = useCallback(
    (values: AudioFormValues) => {
      setLoading(true);
      try {
        const blob = generateAudio({
          duration: values.duration,
          frequency: values.frequency,
        });

        const filename = `sample-${values.duration}s-${values.frequency}hz.wav`;
        const mimeType = 'audio/wav';

        const preview: PreviewFile = {
          id: `preview-${Date.now()}`,
          name: filename,
          type: 'audio',
          mimeType,
          blob,
          createdAt: new Date(),
        };

        setPreviewFile(preview);

        if (autoSaveToStorage) {
          onFileGenerated(filename, 'audio', mimeType, blob);
          notifications.show({
            title: 'Audio generated',
            message: `${filename} has been saved to storage`,
            color: 'green',
            icon: <IconCheck size={16} />,
          });
        }
      } catch (error) {
        notifications.show({
          title: 'Error',
          message:
            error instanceof Error ? error.message : 'Failed to generate audio',
          color: 'red',
        });
      } finally {
        setLoading(false);
      }
    },
    [onFileGenerated, setPreviewFile, autoSaveToStorage, setLoading]
  );

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Stack gap="md">
        <NumberInput
          label="Duration (seconds)"
          min={1}
          max={60}
          description="Max 60 seconds for browser performance"
          key={form.key('duration')}
          {...form.getInputProps('duration')}
        />

        <NumberInput
          label="Frequency (Hz)"
          min={20}
          max={20000}
          key={form.key('frequency')}
          {...form.getInputProps('frequency')}
        />

        <Select
          label="Format"
          value="wav"
          data={[{ value: 'wav', label: 'WAV' }]}
          disabled
        />

        <Button
          type="submit"
          leftSection={<IconEye size={16} />}
          loading={loading}>
          Generate & Preview
        </Button>
      </Stack>
    </form>
  );
};

// Text Generator Form
export const TextGeneratorForm = ({
  onFileGenerated,
  previewFile,
  setPreviewFile,
  autoSaveToStorage,
  loading,
  setLoading,
}: GeneratorFormsProps) => {
  const form = useForm<TextFormValues>({
    mode: 'uncontrolled',
    initialValues: {
      paragraphs: 3,
      format: 'plain',
      includeHeadings: false,
      includeLists: false,
      wordsMin: 4,
      wordsMax: 16,
      sentencesMin: 4,
      sentencesMax: 8,
    },
    validate: {
      paragraphs: (value) =>
        value < 1 || value > 100
          ? 'Paragraphs must be between 1 and 100'
          : null,
      wordsMin: (value, values) =>
        value >= values.wordsMax
          ? 'Min words must be less than max words'
          : null,
      sentencesMin: (value, values) =>
        value >= values.sentencesMax
          ? 'Min sentences must be less than max sentences'
          : null,
    },
  });

  const handleSubmit = useCallback(
    (values: TextFormValues) => {
      setLoading(true);
      try {
        const text = generateText({
          paragraphs: values.paragraphs,
          format: values.format as TextFormat,
          includeHeadings: values.includeHeadings,
          includeLists: values.includeLists,
          wordsPerSentence: { min: values.wordsMin, max: values.wordsMax },
          sentencesPerParagraph: {
            min: values.sentencesMin,
            max: values.sentencesMax,
          },
        });

        const extension = getFileExtension('text', values.format);
        const mimeType = getMimeType('text', values.format);
        const filename = `lorem-${values.paragraphs}p.${extension}`;

        const blob = new Blob([text], { type: mimeType });

        const preview: PreviewFile = {
          id: `preview-${Date.now()}`,
          name: filename,
          type: 'text',
          mimeType,
          blob,
          content: text,
          createdAt: new Date(),
        };

        setPreviewFile(preview);

        if (autoSaveToStorage) {
          onFileGenerated(filename, 'text', mimeType, blob, text);
          notifications.show({
            title: 'Text generated',
            message: `${filename} has been saved to storage`,
            color: 'green',
            icon: <IconCheck size={16} />,
          });
        }
      } catch (error) {
        notifications.show({
          title: 'Error',
          message:
            error instanceof Error ? error.message : 'Failed to generate text',
          color: 'red',
        });
      } finally {
        setLoading(false);
      }
    },
    [onFileGenerated, setPreviewFile, autoSaveToStorage, setLoading]
  );

  const textFormat = form.getValues().format;

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Stack gap="md">
        <NumberInput
          label="Paragraphs"
          min={1}
          max={100}
          key={form.key('paragraphs')}
          {...form.getInputProps('paragraphs')}
        />

        <Select
          label="Format"
          data={[
            { value: 'plain', label: 'Plain Text' },
            { value: 'html', label: 'HTML' },
            { value: 'markdown', label: 'Markdown' },
            { value: 'json', label: 'JSON' },
          ]}
          key={form.key('format')}
          {...form.getInputProps('format')}
        />

        {(textFormat === 'html' || textFormat === 'markdown') && (
          <Group>
            <Checkbox
              label="Include headings"
              key={form.key('includeHeadings')}
              {...form.getInputProps('includeHeadings', { type: 'checkbox' })}
            />
            <Checkbox
              label="Include lists"
              key={form.key('includeLists')}
              {...form.getInputProps('includeLists', { type: 'checkbox' })}
            />
          </Group>
        )}

        <Paper p="sm" withBorder>
          <Text size="sm" fw={500} mb="xs">
            Advanced Options
          </Text>
          <Stack gap="xs">
            <Group grow>
              <NumberInput
                label="Min words/sentence"
                min={1}
                max={50}
                size="xs"
                key={form.key('wordsMin')}
                {...form.getInputProps('wordsMin')}
              />
              <NumberInput
                label="Max words/sentence"
                min={1}
                max={50}
                size="xs"
                key={form.key('wordsMax')}
                {...form.getInputProps('wordsMax')}
              />
            </Group>
            <Group grow>
              <NumberInput
                label="Min sentences/paragraph"
                min={1}
                max={20}
                size="xs"
                key={form.key('sentencesMin')}
                {...form.getInputProps('sentencesMin')}
              />
              <NumberInput
                label="Max sentences/paragraph"
                min={1}
                max={20}
                size="xs"
                key={form.key('sentencesMax')}
                {...form.getInputProps('sentencesMax')}
              />
            </Group>
          </Stack>
        </Paper>

        <Button
          type="submit"
          leftSection={<IconEye size={16} />}
          loading={loading}>
          Generate & Preview
        </Button>
      </Stack>
    </form>
  );
};

// Corrupt File Generator Form
interface CorruptFileFormValues {
  targetType: 'image' | 'pdf' | 'json' | 'xml' | 'zip' | 'binary';
  sizeMB: number;
  corruptionLevel: 'light' | 'medium' | 'heavy';
}

export const CorruptFileGeneratorForm = ({
  onFileGenerated,
  previewFile,
  setPreviewFile,
  autoSaveToStorage,
  loading,
  setLoading,
}: GeneratorFormsProps) => {
  const form = useForm<CorruptFileFormValues>({
    mode: 'uncontrolled',
    initialValues: {
      targetType: 'image',
      sizeMB: 0.5,
      corruptionLevel: 'medium',
    },
    validate: {
      sizeMB: (value) =>
        value < 0.01 || value > 10
          ? 'Size must be between 0.01 and 10 MB'
          : null,
    },
  });

  const handleSubmit = useCallback(
    async (values: CorruptFileFormValues) => {
      setLoading(true);
      try {
        const blob = generateCorruptFile({
          targetType: values.targetType,
          sizeMB: values.sizeMB,
          corruptionLevel: values.corruptionLevel,
        });

        const extensions: Record<string, string> = {
          image: 'jpg',
          pdf: 'pdf',
          json: 'json',
          xml: 'xml',
          zip: 'zip',
          binary: 'bin',
        };

        const filename = `corrupt-${values.targetType}-${values.corruptionLevel}.${extensions[values.targetType]}`;
        const mimeType = blob.type;

        const preview: PreviewFile = {
          id: `preview-${Date.now()}`,
          name: filename,
          type: 'image', // Generic type for preview
          mimeType,
          blob,
          createdAt: new Date(),
        };

        setPreviewFile(preview);

        if (autoSaveToStorage) {
          onFileGenerated(filename, 'image', mimeType, blob);
          notifications.show({
            title: 'Corrupt file generated',
            message: `${filename} has been saved to storage`,
            color: 'orange',
            icon: <IconAlertTriangle size={16} />,
          });
        }
      } catch (error) {
        notifications.show({
          title: 'Error',
          message:
            error instanceof Error
              ? error.message
              : 'Failed to generate corrupt file',
          color: 'red',
        });
      } finally {
        setLoading(false);
      }
    },
    [onFileGenerated, setPreviewFile, autoSaveToStorage, setLoading]
  );

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Stack gap="md">
        <Select
          label="Target File Type"
          description="The file type to simulate (with corruption)"
          data={[
            { value: 'image', label: 'Image (JPEG)' },
            { value: 'pdf', label: 'PDF Document' },
            { value: 'json', label: 'JSON File' },
            { value: 'xml', label: 'XML File' },
            { value: 'zip', label: 'ZIP Archive' },
            { value: 'binary', label: 'Binary Data' },
          ]}
          key={form.key('targetType')}
          {...form.getInputProps('targetType')}
        />

        <NumberInput
          label="File Size (MB)"
          description="Target file size in megabytes"
          min={0.01}
          max={10}
          step={0.1}
          decimalScale={2}
          key={form.key('sizeMB')}
          {...form.getInputProps('sizeMB')}
        />

        <SegmentedControl
          data={[
            { value: 'light', label: 'Light' },
            { value: 'medium', label: 'Medium' },
            { value: 'heavy', label: 'Heavy' },
          ]}
          key={form.key('corruptionLevel')}
          {...form.getInputProps('corruptionLevel')}
          fullWidth
        />

        <Paper p="sm" withBorder bg="orange.1" c="orange.9">
          <Text size="sm">
            <strong>Light:</strong> Preserves file signature, corrupts ~10% of
            data
            <br />
            <strong>Medium:</strong> Preserves some structure, corrupts ~30% of
            data
            <br />
            <strong>Heavy:</strong> Corrupts including signature, ~70% of data
          </Text>
        </Paper>

        <Button
          type="submit"
          leftSection={<IconFileOff size={16} />}
          loading={loading}
          color="orange">
          Generate Corrupt File
        </Button>
      </Stack>
    </form>
  );
};

// Big File Generator Form
interface BigFileFormValues {
  sizeMB: number;
  contentType: 'random' | 'text' | 'zeros' | 'pattern';
  format: 'bin' | 'txt' | 'dat';
}

export const BigFileGeneratorForm = ({
  onFileGenerated,
  previewFile,
  setPreviewFile,
  autoSaveToStorage,
  loading,
  setLoading,
}: GeneratorFormsProps) => {
  const form = useForm<BigFileFormValues>({
    mode: 'uncontrolled',
    initialValues: {
      sizeMB: 10,
      contentType: 'random',
      format: 'bin',
    },
    validate: {
      sizeMB: (value) =>
        value < 1 || value > 500 ? 'Size must be between 1 and 500 MB' : null,
    },
  });

  const handleSubmit = useCallback(
    async (values: BigFileFormValues) => {
      setLoading(true);
      try {
        const blob = await generateBigFile({
          sizeMB: values.sizeMB,
          contentType: values.contentType,
          format: values.format,
        });

        const filename = `bigfile-${values.sizeMB}mb-${values.contentType}.${values.format}`;
        const mimeType = blob.type;

        const preview: PreviewFile = {
          id: `preview-${Date.now()}`,
          name: filename,
          type: 'text',
          mimeType,
          blob,
          createdAt: new Date(),
        };

        setPreviewFile(preview);

        if (autoSaveToStorage) {
          onFileGenerated(filename, 'text', mimeType, blob);
          notifications.show({
            title: 'Big file generated',
            message: `${filename} (${values.sizeMB} MB) has been saved to storage`,
            color: 'green',
            icon: <IconCheck size={16} />,
          });
        }
      } catch (error) {
        notifications.show({
          title: 'Error',
          message:
            error instanceof Error
              ? error.message
              : 'Failed to generate big file',
          color: 'red',
        });
      } finally {
        setLoading(false);
      }
    },
    [onFileGenerated, setPreviewFile, autoSaveToStorage, setLoading]
  );

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Stack gap="md">
        <NumberInput
          label="File Size (MB)"
          description="Target file size in megabytes (1-500 MB)"
          min={1}
          max={500}
          step={10}
          key={form.key('sizeMB')}
          {...form.getInputProps('sizeMB')}
        />

        <Select
          label="Content Type"
          description="Type of data to fill the file with"
          data={[
            { value: 'random', label: 'Random Binary' },
            { value: 'text', label: 'Repeating Text (Lorem Ipsum)' },
            { value: 'zeros', label: 'Null Bytes (0x00)' },
            { value: 'pattern', label: 'Repeating Pattern (0-255)' },
          ]}
          key={form.key('contentType')}
          {...form.getInputProps('contentType')}
        />

        <Select
          label="Output Format"
          data={[
            { value: 'bin', label: 'Binary (.bin)' },
            { value: 'txt', label: 'Text (.txt)' },
            { value: 'dat', label: 'Data (.dat)' },
          ]}
          key={form.key('format')}
          {...form.getInputProps('format')}
        />

        <Paper p="sm" withBorder bg="blue.1" c="blue.9">
          <Text size="sm">
            Large files are generated in chunks to prevent browser freezing.
            Files over 100MB may take a few seconds to generate.
          </Text>
        </Paper>

        <Button
          type="submit"
          leftSection={<IconEye size={16} />}
          loading={loading}>
          Generate Big File
        </Button>
      </Stack>
    </form>
  );
};

// PDF Generator Form
interface PdfFormValues {
  title: string;
  content: string;
  pageCount: number;
}

export const PdfGeneratorForm = ({
  onFileGenerated,
  previewFile,
  setPreviewFile,
  autoSaveToStorage,
  loading,
  setLoading,
}: GeneratorFormsProps) => {
  const form = useForm<PdfFormValues>({
    mode: 'uncontrolled',
    initialValues: {
      title: 'Sample Document',
      content:
        'This is a sample PDF document generated for testing purposes.\n\nLorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.',
      pageCount: 1,
    },
    validate: {
      title: (value) => (value.length < 1 ? 'Title is required' : null),
      content: (value) => (value.length < 1 ? 'Content is required' : null),
      pageCount: (value) =>
        value < 1 || value > 100
          ? 'Page count must be between 1 and 100'
          : null,
    },
  });

  const handleSubmit = useCallback(
    async (values: PdfFormValues) => {
      setLoading(true);
      try {
        const blob = generatePdf({
          title: values.title,
          content: values.content,
          pageCount: values.pageCount,
        });

        const filename = `${values.title.toLowerCase().replace(/\s+/g, '-')}-${values.pageCount}pages.pdf`;
        const mimeType = 'application/pdf';

        const preview: PreviewFile = {
          id: `preview-${Date.now()}`,
          name: filename,
          type: 'text', // Using text type for preview info
          mimeType,
          blob,
          createdAt: new Date(),
        };

        setPreviewFile(preview);

        if (autoSaveToStorage) {
          onFileGenerated(filename, 'text', mimeType, blob);
          notifications.show({
            title: 'PDF generated',
            message: `${filename} has been saved to storage`,
            color: 'green',
            icon: <IconCheck size={16} />,
          });
        }
      } catch (error) {
        notifications.show({
          title: 'Error',
          message:
            error instanceof Error ? error.message : 'Failed to generate PDF',
          color: 'red',
        });
      } finally {
        setLoading(false);
      }
    },
    [onFileGenerated, setPreviewFile, autoSaveToStorage, setLoading]
  );

  return (
    <form onSubmit={form.onSubmit(handleSubmit)}>
      <Stack gap="md">
        <TextInput
          label="Document Title"
          placeholder="Enter document title"
          key={form.key('title')}
          {...form.getInputProps('title')}
        />

        <Textarea
          label="Content"
          placeholder="Enter document content..."
          minRows={5}
          maxRows={10}
          autosize
          key={form.key('content')}
          {...form.getInputProps('content')}
        />

        <NumberInput
          label="Number of Pages"
          description="Additional pages will contain excerpts of the content"
          min={1}
          max={100}
          key={form.key('pageCount')}
          {...form.getInputProps('pageCount')}
        />

        <Button
          type="submit"
          leftSection={<IconFileText size={16} />}
          loading={loading}>
          Generate PDF
        </Button>
      </Stack>
    </form>
  );
};

export default {
  ImageGeneratorForm,
  AudioGeneratorForm,
  TextGeneratorForm,
  CorruptFileGeneratorForm,
  BigFileGeneratorForm,
  PdfGeneratorForm,
};
