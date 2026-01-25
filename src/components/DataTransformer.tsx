/**
 * Data Transformer Component
 * Convert data between JSON, CSV, XML, YAML formats
 * Generate SQL INSERT statements
 */
import { useCallback, useState } from 'react';

import {
  ActionIcon,
  Alert,
  Button,
  Card,
  CopyButton,
  Group,
  Paper,
  Select,
  Stack,
  Switch,
  Tabs,
  Text,
  TextInput,
  Textarea,
  Title,
  Tooltip,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';

import {
  IconAlertCircle,
  IconArrowsExchange,
  IconCheck,
  IconCopy,
  IconDatabase,
  IconDownload,
  IconTransform,
  IconTrash,
} from '@tabler/icons-react';
import { XMLBuilder, XMLParser } from 'fast-xml-parser';
import * as yaml from 'js-yaml';

type DataFormat = 'json' | 'csv' | 'xml' | 'yaml';

interface ConversionResult {
  success: boolean;
  data?: string;
  error?: string;
}

// Parse CSV to array of objects
const parseCSV = (csv: string): Record<string, string>[] => {
  const lines = csv.trim().split('\n');
  if (lines.length === 0) return [];

  const firstLine = lines[0];
  if (!firstLine) return [];

  const headers = firstLine
    .split(',')
    .map((h) => h.trim().replace(/^"|"$/g, ''));
  const result: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;

    const values = line.split(',').map((v) => v.trim().replace(/^"|"$/g, ''));
    const obj: Record<string, string> = {};
    headers.forEach((header, index) => {
      obj[header] = values[index] || '';
    });
    result.push(obj);
  }

  return result;
};

// Convert array of objects to CSV
const toCSV = (data: Record<string, unknown>[]): string => {
  if (data.length === 0) return '';

  const firstRow = data[0];
  if (!firstRow) return '';

  const headers = Object.keys(firstRow);
  const csvLines = [headers.map((h) => `"${h}"`).join(',')];

  for (const row of data) {
    const values = headers.map((h) => {
      const val = row[h];
      if (typeof val === 'string') return `"${val.replace(/"/g, '""')}"`;
      if (val === null || val === undefined) return '';
      return `"${String(val)}"`;
    });
    csvLines.push(values.join(','));
  }

  return csvLines.join('\n');
};

// Convert data to XML
const toXML = (data: unknown, rootName: string = 'root'): string => {
  const builder = new XMLBuilder({
    format: true,
    indentBy: '  ',
    arrayNodeName: 'item',
  });

  const wrapped = { [rootName]: data };
  return builder.build(wrapped);
};

// Parse XML to object
const parseXML = (xml: string): unknown => {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
  });
  return parser.parse(xml);
};

// Generate SQL INSERT statements
const generateSQLInsert = (
  data: Record<string, unknown>[],
  tableName: string,
  options: {
    includeNull: boolean;
    quoteStrings: boolean;
    batchSize: number;
  }
): string => {
  if (data.length === 0) return '';

  const firstRow = data[0];
  if (!firstRow) return '';

  const columns = Object.keys(firstRow);
  const columnList = columns.map((c) => `\`${c}\``).join(', ');

  const formatValue = (val: unknown): string => {
    if (val === null || val === undefined) {
      return options.includeNull ? 'NULL' : "''";
    }
    if (typeof val === 'number') return String(val);
    if (typeof val === 'boolean') return val ? '1' : '0';
    if (options.quoteStrings) {
      return `'${String(val).replace(/'/g, "''")}'`;
    }
    return String(val);
  };

  const statements: string[] = [];

  for (let i = 0; i < data.length; i += options.batchSize) {
    const batch = data.slice(i, i + options.batchSize);
    const values = batch.map((row) => {
      const rowValues = columns.map((c) => formatValue(row[c]));
      return `(${rowValues.join(', ')})`;
    });

    statements.push(
      `INSERT INTO \`${tableName}\` (${columnList})\nVALUES\n  ${values.join(',\n  ')};`
    );
  }

  return statements.join('\n\n');
};

export const DataTransformer = () => {
  const [activeTab, setActiveTab] = useState<string | null>('converter');
  const [inputData, setInputData] = useState('');
  const [outputData, setOutputData] = useState('');
  const [sourceFormat, setSourceFormat] = useState<DataFormat>('json');
  const [targetFormat, setTargetFormat] = useState<DataFormat>('csv');
  const [error, setError] = useState<string | null>(null);

  // SQL Generator state
  const [sqlInput, setSqlInput] = useState('');
  const [sqlOutput, setSqlOutput] = useState('');
  const [tableName, setTableName] = useState('table_name');
  const [includeNull, setIncludeNull] = useState(true);
  const [quoteStrings, setQuoteStrings] = useState(true);
  const [batchSize, setBatchSize] = useState(100);

  // Convert data between formats
  const convertData = useCallback((): ConversionResult => {
    if (!inputData.trim()) {
      return { success: false, error: 'Input data is empty' };
    }

    try {
      let parsedData: unknown;

      // Parse source format
      switch (sourceFormat) {
        case 'json':
          parsedData = JSON.parse(inputData);
          break;
        case 'csv':
          parsedData = parseCSV(inputData);
          break;
        case 'xml':
          parsedData = parseXML(inputData);
          break;
        case 'yaml':
          parsedData = yaml.load(inputData);
          break;
      }

      // Convert to target format
      let result: string;
      switch (targetFormat) {
        case 'json':
          result = JSON.stringify(parsedData, null, 2);
          break;
        case 'csv':
          if (!Array.isArray(parsedData)) {
            return {
              success: false,
              error: 'Data must be an array for CSV conversion',
            };
          }
          result = toCSV(parsedData as Record<string, unknown>[]);
          break;
        case 'xml':
          result = toXML(parsedData);
          break;
        case 'yaml':
          result = yaml.dump(parsedData, { indent: 2 });
          break;
        default:
          result = '';
      }

      return { success: true, data: result };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : 'Conversion failed',
      };
    }
  }, [inputData, sourceFormat, targetFormat]);

  // Handle conversion
  const handleConvert = useCallback(() => {
    setError(null);
    const result = convertData();
    if (result.success && result.data) {
      setOutputData(result.data);
      notifications.show({
        title: 'Conversion Successful',
        message: `Converted from ${sourceFormat.toUpperCase()} to ${targetFormat.toUpperCase()}`,
        color: 'green',
      });
    } else {
      setError(result.error || 'Unknown error');
    }
  }, [convertData, sourceFormat, targetFormat]);

  // Swap formats
  const handleSwap = useCallback(() => {
    setSourceFormat(targetFormat);
    setTargetFormat(sourceFormat);
    setInputData(outputData);
    setOutputData(inputData);
  }, [sourceFormat, targetFormat, inputData, outputData]);

  // Generate SQL INSERT
  const handleGenerateSQL = useCallback(() => {
    setError(null);
    try {
      const parsed = JSON.parse(sqlInput);
      const data = Array.isArray(parsed) ? parsed : [parsed];

      const sql = generateSQLInsert(data, tableName, {
        includeNull,
        quoteStrings,
        batchSize,
      });

      setSqlOutput(sql);
      notifications.show({
        title: 'SQL Generated',
        message: `Generated ${data.length} row(s)`,
        color: 'green',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid JSON');
    }
  }, [sqlInput, tableName, includeNull, quoteStrings, batchSize]);

  // Download output
  const handleDownload = useCallback((content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  // Format options for select
  const formatOptions = [
    { value: 'json', label: 'JSON' },
    { value: 'csv', label: 'CSV' },
    { value: 'xml', label: 'XML' },
    { value: 'yaml', label: 'YAML' },
  ];

  return (
    <Card shadow="sm" padding="lg" radius="md" withBorder>
      <Title order={4} mb="md">
        Data Transformer
      </Title>

      <Tabs value={activeTab} onChange={setActiveTab}>
        <Tabs.List>
          <Tabs.Tab
            value="converter"
            leftSection={<IconArrowsExchange size={16} />}>
            Format Converter
          </Tabs.Tab>
          <Tabs.Tab value="sql" leftSection={<IconDatabase size={16} />}>
            SQL Generator
          </Tabs.Tab>
        </Tabs.List>

        {/* Format Converter Tab */}
        <Tabs.Panel value="converter" pt="md">
          <Stack gap="md">
            {/* Format selectors */}
            <Group gap="md" align="flex-end">
              <Select
                label="Source Format"
                data={formatOptions}
                value={sourceFormat}
                onChange={(v) => setSourceFormat(v as DataFormat)}
                w={150}
              />
              <ActionIcon
                variant="light"
                size="lg"
                onClick={handleSwap}
                title="Swap formats">
                <IconArrowsExchange size={18} />
              </ActionIcon>
              <Select
                label="Target Format"
                data={formatOptions}
                value={targetFormat}
                onChange={(v) => setTargetFormat(v as DataFormat)}
                w={150}
              />
              <Button
                leftSection={<IconTransform size={16} />}
                onClick={handleConvert}>
                Convert
              </Button>
            </Group>

            {/* Error alert */}
            {error && (
              <Alert
                icon={<IconAlertCircle size={16} />}
                color="red"
                title="Error"
                withCloseButton
                onClose={() => setError(null)}>
                {error}
              </Alert>
            )}

            {/* Input/Output areas */}
            <Group grow align="stretch" gap="md">
              <Stack gap="xs">
                <Group justify="space-between">
                  <Text size="sm" fw={500}>
                    Input ({sourceFormat.toUpperCase()})
                  </Text>
                  <ActionIcon
                    variant="subtle"
                    size="sm"
                    onClick={() => setInputData('')}>
                    <IconTrash size={14} />
                  </ActionIcon>
                </Group>
                <Textarea
                  value={inputData}
                  onChange={(e) => setInputData(e.currentTarget.value)}
                  placeholder={`Paste your ${sourceFormat.toUpperCase()} data here...`}
                  minRows={15}
                  autosize
                  styles={{ input: { fontFamily: 'monospace' } }}
                />
              </Stack>

              <Stack gap="xs">
                <Group justify="space-between">
                  <Text size="sm" fw={500}>
                    Output ({targetFormat.toUpperCase()})
                  </Text>
                  <Group gap="xs">
                    <CopyButton value={outputData}>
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
                    <ActionIcon
                      variant="subtle"
                      size="sm"
                      onClick={() =>
                        handleDownload(outputData, `output.${targetFormat}`)
                      }>
                      <IconDownload size={14} />
                    </ActionIcon>
                  </Group>
                </Group>
                <Textarea
                  value={outputData}
                  readOnly
                  placeholder="Converted output will appear here..."
                  minRows={15}
                  autosize
                  styles={{ input: { fontFamily: 'monospace' } }}
                />
              </Stack>
            </Group>
          </Stack>
        </Tabs.Panel>

        {/* SQL Generator Tab */}
        <Tabs.Panel value="sql" pt="md">
          <Stack gap="md">
            {/* Options */}
            <Paper p="md" withBorder>
              <Group gap="lg">
                <TextInput
                  label="Table Name"
                  value={tableName}
                  onChange={(e) => setTableName(e.currentTarget.value)}
                  w={200}
                />
                <Switch
                  label="Include NULL"
                  checked={includeNull}
                  onChange={(e) => setIncludeNull(e.currentTarget.checked)}
                />
                <Switch
                  label="Quote Strings"
                  checked={quoteStrings}
                  onChange={(e) => setQuoteStrings(e.currentTarget.checked)}
                />
                <Select
                  label="Batch Size"
                  data={['1', '10', '50', '100', '500', '1000']}
                  value={String(batchSize)}
                  onChange={(v) => setBatchSize(parseInt(v || '100'))}
                  w={100}
                />
              </Group>
            </Paper>

            <Button
              leftSection={<IconDatabase size={16} />}
              onClick={handleGenerateSQL}>
              Generate INSERT Statements
            </Button>

            {/* Error alert */}
            {error && (
              <Alert
                icon={<IconAlertCircle size={16} />}
                color="red"
                title="Error"
                withCloseButton
                onClose={() => setError(null)}>
                {error}
              </Alert>
            )}

            {/* Input/Output areas */}
            <Group grow align="stretch" gap="md">
              <Stack gap="xs">
                <Text size="sm" fw={500}>
                  JSON Input
                </Text>
                <Textarea
                  value={sqlInput}
                  onChange={(e) => setSqlInput(e.currentTarget.value)}
                  placeholder='[{"id": 1, "name": "John"}, {"id": 2, "name": "Jane"}]'
                  minRows={15}
                  autosize
                  styles={{ input: { fontFamily: 'monospace' } }}
                />
              </Stack>

              <Stack gap="xs">
                <Group justify="space-between">
                  <Text size="sm" fw={500}>
                    SQL Output
                  </Text>
                  <Group gap="xs">
                    <CopyButton value={sqlOutput}>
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
                    <ActionIcon
                      variant="subtle"
                      size="sm"
                      onClick={() => handleDownload(sqlOutput, 'insert.sql')}>
                      <IconDownload size={14} />
                    </ActionIcon>
                  </Group>
                </Group>
                <Textarea
                  value={sqlOutput}
                  readOnly
                  placeholder="Generated SQL will appear here..."
                  minRows={15}
                  autosize
                  styles={{ input: { fontFamily: 'monospace' } }}
                />
              </Stack>
            </Group>
          </Stack>
        </Tabs.Panel>
      </Tabs>
    </Card>
  );
};

export default DataTransformer;
