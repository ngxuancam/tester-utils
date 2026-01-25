/**
 * Performance & Network Helpers Component
 * Regex Tester, Cron Parser, Timestamp Converter
 */
import { useCallback, useMemo, useState } from 'react';

import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Card,
  Code,
  CopyButton,
  Divider,
  Group,
  NumberInput,
  Paper,
  Select,
  Stack,
  Table,
  Tabs,
  Text,
  TextInput,
  Textarea,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';

import {
  IconAlertCircle,
  IconCalendar,
  IconCheck,
  IconClock,
  IconPlayerPlay,
  IconRefresh,
  IconRegex,
} from '@tabler/icons-react';
import cronstrue from 'cronstrue';

// Common regex patterns
const REGEX_PATTERNS = [
  {
    name: 'Email',
    pattern: '^[\\w.-]+@[\\w.-]+\\.[a-zA-Z]{2,}$',
    description: 'Email address',
  },
  {
    name: 'URL',
    pattern:
      "^https?:\\/\\/[\\w.-]+(?:\\.[\\w.-]+)+[\\w\\-._~:/?#[\\]@!$&'()*+,;=]*$",
    description: 'HTTP/HTTPS URL',
  },
  {
    name: 'Phone (US)',
    pattern: '^\\(?\\d{3}\\)?[-\\s]?\\d{3}[-\\s]?\\d{4}$',
    description: 'US phone number',
  },
  {
    name: 'Phone (VN)',
    pattern: '^(84|0)\\d{9,10}$',
    description: 'Vietnamese phone',
  },
  {
    name: 'Credit Card',
    pattern: '^\\d{4}[-\\s]?\\d{4}[-\\s]?\\d{4}[-\\s]?\\d{4}$',
    description: 'Credit card number',
  },
  {
    name: 'IPv4',
    pattern:
      '^(?:(?:25[0-5]|2[0-4]\\d|[01]?\\d\\d?)\\.){3}(?:25[0-5]|2[0-4]\\d|[01]?\\d\\d?)$',
    description: 'IPv4 address',
  },
  {
    name: 'IPv6',
    pattern: '^([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$',
    description: 'IPv6 address',
  },
  {
    name: 'Date (YYYY-MM-DD)',
    pattern: '^\\d{4}-\\d{2}-\\d{2}$',
    description: 'ISO date format',
  },
  {
    name: 'Time (HH:MM:SS)',
    pattern: '^\\d{2}:\\d{2}:\\d{2}$',
    description: '24-hour time',
  },
  {
    name: 'UUID',
    pattern: '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$',
    description: 'UUID v4',
  },
  {
    name: 'Hex Color',
    pattern: '^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$',
    description: 'Hex color code',
  },
  {
    name: 'Password Strong',
    pattern:
      '^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[@$!%*?&])[A-Za-z\\d@$!%*?&]{8,}$',
    description: 'Min 8 chars, uppercase, lowercase, number, special',
  },
  {
    name: 'Username',
    pattern: '^[a-zA-Z0-9_]{3,20}$',
    description: 'Alphanumeric and underscore, 3-20 chars',
  },
  {
    name: 'Slug',
    pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$',
    description: 'URL slug',
  },
  {
    name: 'HTML Tag',
    pattern: '<([a-z]+)([^>]*)>.*?<\\/\\1>',
    description: 'HTML tag pair',
  },
];

// Common cron expressions
const CRON_EXAMPLES = [
  { expression: '0 0 * * *', description: 'Every day at midnight' },
  { expression: '0 */2 * * *', description: 'Every 2 hours' },
  { expression: '0 0 * * 0', description: 'Every Sunday at midnight' },
  {
    expression: '0 9-17 * * 1-5',
    description: 'Every hour from 9 AM to 5 PM, Monday to Friday',
  },
  { expression: '0 0 1 * *', description: 'First day of every month' },
  { expression: '0 0 1 1 *', description: 'Every January 1st' },
  { expression: '*/5 * * * *', description: 'Every 5 minutes' },
  { expression: '0 0 * * 1', description: 'Every Monday at midnight' },
  {
    expression: '30 4 1,15 * *',
    description: '4:30 AM on the 1st and 15th of every month',
  },
];

export const PerformanceHelpers = () => {
  const [activeTab, setActiveTab] = useState<string | null>('regex');
  const [error, setError] = useState<string | null>(null);

  // Regex state
  const [regexPattern, setRegexPattern] = useState('');
  const [regexFlags, setRegexFlags] = useState('g');
  const [testString, setTestString] = useState('');
  const [regexResult, setRegexResult] = useState<{
    isValid: boolean;
    matches: string[];
    groups: Record<string, string>[];
  } | null>(null);

  // Cron state
  const [cronExpression, setCronExpression] = useState('0 0 * * *');
  const [cronDescription, setCronDescription] = useState('');

  // Timestamp state
  const [timestamp, setTimestamp] = useState<number>(
    Math.floor(Date.now() / 1000)
  );
  const [dateString, setDateString] = useState(new Date().toISOString());
  const [timestampFormat, setTimestampFormat] = useState<
    'seconds' | 'milliseconds'
  >('seconds');
  const [timezone, setTimezone] = useState('local');

  // Test regex
  const handleTestRegex = useCallback(() => {
    setError(null);
    try {
      const regex = new RegExp(regexPattern, regexFlags);
      const matches: string[] = [];
      const groups: Record<string, string>[] = [];

      let match;
      const testRegex = new RegExp(
        regexPattern,
        regexFlags.includes('g') ? regexFlags : regexFlags + 'g'
      );

      while ((match = testRegex.exec(testString)) !== null) {
        matches.push(match[0]);
        if (match.groups) {
          groups.push(match.groups);
        }
        // Prevent infinite loop for zero-width matches
        if (match.index === testRegex.lastIndex) {
          testRegex.lastIndex++;
        }
      }

      setRegexResult({
        isValid: true,
        matches,
        groups,
      });

      notifications.show({
        title: 'Regex Test Complete',
        message: `Found ${matches.length} match(es)`,
        color: matches.length > 0 ? 'green' : 'yellow',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid regex');
      setRegexResult({ isValid: false, matches: [], groups: [] });
    }
  }, [regexPattern, regexFlags, testString]);

  // Parse cron expression
  const handleParseCron = useCallback(() => {
    setError(null);
    try {
      const description = cronstrue.toString(cronExpression);
      setCronDescription(description);
      notifications.show({
        title: 'Cron Parsed',
        message: description,
        color: 'green',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid cron expression');
      setCronDescription('');
    }
  }, [cronExpression]);

  // Convert timestamp to date
  const handleTimestampToDate = useCallback(() => {
    setError(null);
    try {
      const ts = timestampFormat === 'seconds' ? timestamp * 1000 : timestamp;
      const date = new Date(ts);

      if (timezone === 'utc') {
        setDateString(date.toISOString());
      } else {
        setDateString(
          date.toLocaleString('en-US', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
          })
        );
      }
    } catch (err) {
      setError('Invalid timestamp');
    }
  }, [timestamp, timestampFormat, timezone]);

  // Convert date to timestamp
  const handleDateToTimestamp = useCallback(() => {
    setError(null);
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) {
        throw new Error('Invalid date');
      }
      const ts =
        timestampFormat === 'seconds'
          ? Math.floor(date.getTime() / 1000)
          : date.getTime();
      setTimestamp(ts);
    } catch (err) {
      setError('Invalid date format');
    }
  }, [dateString, timestampFormat]);

  // Set current timestamp
  const handleSetNow = useCallback(() => {
    const now = Date.now();
    setTimestamp(timestampFormat === 'seconds' ? Math.floor(now / 1000) : now);
    setDateString(new Date().toISOString());
  }, [timestampFormat]);

  // Highlight matches in test string
  const highlightedText = useMemo(() => {
    if (!regexResult || !regexResult.matches.length || !regexPattern) {
      return testString;
    }

    try {
      const regex = new RegExp(`(${regexPattern})`, regexFlags);
      return testString.replace(regex, '<<MATCH>>$1<</MATCH>>');
    } catch {
      return testString;
    }
  }, [testString, regexPattern, regexFlags, regexResult]);

  return (
    <Card shadow="sm" padding="lg" radius="md" withBorder>
      <Title order={4} mb="md">
        Performance & Network Helpers
      </Title>

      <Tabs value={activeTab} onChange={setActiveTab}>
        <Tabs.List>
          <Tabs.Tab value="regex" leftSection={<IconRegex size={16} />}>
            Regex Tester
          </Tabs.Tab>
          <Tabs.Tab value="cron" leftSection={<IconClock size={16} />}>
            Cron Parser
          </Tabs.Tab>
          <Tabs.Tab value="timestamp" leftSection={<IconCalendar size={16} />}>
            Timestamp
          </Tabs.Tab>
        </Tabs.List>

        {/* Regex Tester Tab */}
        <Tabs.Panel value="regex" pt="md">
          <Stack gap="md">
            {error && (
              <Alert
                icon={<IconAlertCircle size={16} />}
                color="red"
                withCloseButton
                onClose={() => setError(null)}>
                {error}
              </Alert>
            )}

            <Paper p="md" withBorder>
              <Stack gap="md">
                <Group align="flex-end">
                  <TextInput
                    label="Regular Expression"
                    value={regexPattern}
                    onChange={(e) => setRegexPattern(e.currentTarget.value)}
                    placeholder="Enter regex pattern..."
                    style={{ flex: 1 }}
                    styles={{ input: { fontFamily: 'monospace' } }}
                  />
                  <TextInput
                    label="Flags"
                    value={regexFlags}
                    onChange={(e) => setRegexFlags(e.currentTarget.value)}
                    placeholder="gim"
                    w={80}
                    styles={{ input: { fontFamily: 'monospace' } }}
                  />
                  <Button
                    leftSection={<IconPlayerPlay size={16} />}
                    onClick={handleTestRegex}>
                    Test
                  </Button>
                </Group>

                <Textarea
                  label="Test String"
                  value={testString}
                  onChange={(e) => setTestString(e.currentTarget.value)}
                  placeholder="Enter text to test against..."
                  minRows={5}
                  styles={{ input: { fontFamily: 'monospace' } }}
                />

                {regexResult && (
                  <Paper
                    p="sm"
                    withBorder
                    bg={regexResult.matches.length > 0 ? 'green.0' : 'gray.0'}>
                    <Group>
                      <Badge
                        color={
                          regexResult.matches.length > 0 ? 'green' : 'gray'
                        }>
                        {regexResult.matches.length} match(es)
                      </Badge>
                      {regexResult.matches.length > 0 && (
                        <Group gap="xs">
                          {regexResult.matches.slice(0, 10).map((match, i) => (
                            <Badge key={i} variant="light" color="blue">
                              {match.length > 30
                                ? match.slice(0, 30) + '...'
                                : match}
                            </Badge>
                          ))}
                          {regexResult.matches.length > 10 && (
                            <Text size="xs" c="dimmed">
                              +{regexResult.matches.length - 10} more
                            </Text>
                          )}
                        </Group>
                      )}
                    </Group>
                  </Paper>
                )}
              </Stack>
            </Paper>

            <Divider label="Common Patterns" labelPosition="center" />

            <Stack gap="xs">
              {REGEX_PATTERNS.map((pattern, i) => (
                <Paper key={i} p="xs" withBorder>
                  <Group justify="space-between" wrap="nowrap">
                    <Stack gap={0} style={{ flex: 1 }}>
                      <Group gap="xs">
                        <Text size="sm" fw={500}>
                          {pattern.name}
                        </Text>
                        <Text size="xs" c="dimmed">
                          {pattern.description}
                        </Text>
                      </Group>
                      <Code style={{ fontSize: '11px' }}>
                        {pattern.pattern}
                      </Code>
                    </Stack>
                    <ActionIcon
                      variant="light"
                      onClick={() => setRegexPattern(pattern.pattern)}>
                      <IconPlayerPlay size={14} />
                    </ActionIcon>
                  </Group>
                </Paper>
              ))}
            </Stack>
          </Stack>
        </Tabs.Panel>

        {/* Cron Parser Tab */}
        <Tabs.Panel value="cron" pt="md">
          <Stack gap="md">
            {error && (
              <Alert
                icon={<IconAlertCircle size={16} />}
                color="red"
                withCloseButton
                onClose={() => setError(null)}>
                {error}
              </Alert>
            )}

            <Paper p="md" withBorder>
              <Stack gap="md">
                <Group align="flex-end">
                  <TextInput
                    label="Cron Expression"
                    value={cronExpression}
                    onChange={(e) => setCronExpression(e.currentTarget.value)}
                    placeholder="* * * * *"
                    style={{ flex: 1 }}
                    styles={{ input: { fontFamily: 'monospace' } }}
                  />
                  <Button
                    leftSection={<IconClock size={16} />}
                    onClick={handleParseCron}>
                    Parse
                  </Button>
                </Group>

                {cronDescription && (
                  <Paper p="md" withBorder bg="blue.0">
                    <Group>
                      <IconCheck size={20} color="green" />
                      <Text size="lg">{cronDescription}</Text>
                    </Group>
                  </Paper>
                )}

                <Divider />

                <Text size="sm" c="dimmed">
                  Format: minute hour day-of-month month day-of-week
                </Text>
                <Text size="sm" c="dimmed">
                  Special characters: * (any), , (list), - (range), / (step)
                </Text>
              </Stack>
            </Paper>

            <Divider label="Examples" labelPosition="center" />

            <Stack gap="xs">
              {CRON_EXAMPLES.map((example, i) => (
                <Paper key={i} p="xs" withBorder>
                  <Group justify="space-between" wrap="nowrap">
                    <Group gap="md">
                      <Code style={{ fontSize: '12px', minWidth: '120px' }}>
                        {example.expression}
                      </Code>
                      <Text size="sm">{example.description}</Text>
                    </Group>
                    <ActionIcon
                      variant="light"
                      onClick={() => {
                        setCronExpression(example.expression);
                        setCronDescription(example.description);
                      }}>
                      <IconPlayerPlay size={14} />
                    </ActionIcon>
                  </Group>
                </Paper>
              ))}
            </Stack>
          </Stack>
        </Tabs.Panel>

        {/* Timestamp Converter Tab */}
        <Tabs.Panel value="timestamp" pt="md">
          <Stack gap="md">
            {error && (
              <Alert
                icon={<IconAlertCircle size={16} />}
                color="red"
                withCloseButton
                onClose={() => setError(null)}>
                {error}
              </Alert>
            )}

            <Paper p="md" withBorder>
              <Stack gap="md">
                <Group>
                  <Select
                    label="Format"
                    data={[
                      { value: 'seconds', label: 'Seconds' },
                      { value: 'milliseconds', label: 'Milliseconds' },
                    ]}
                    value={timestampFormat}
                    onChange={(v) =>
                      setTimestampFormat(v as 'seconds' | 'milliseconds')
                    }
                    w={150}
                  />
                  <Select
                    label="Timezone"
                    data={[
                      { value: 'local', label: 'Local' },
                      { value: 'utc', label: 'UTC' },
                    ]}
                    value={timezone}
                    onChange={(v) => setTimezone(v || 'local')}
                    w={150}
                  />
                  <Button
                    variant="light"
                    leftSection={<IconRefresh size={16} />}
                    onClick={handleSetNow}
                    mt={24}>
                    Now
                  </Button>
                </Group>

                <Divider />

                <Group grow align="flex-start">
                  <Stack gap="xs">
                    <Text size="sm" fw={500}>
                      Unix Timestamp
                    </Text>
                    <Group>
                      <NumberInput
                        value={timestamp}
                        onChange={(v) =>
                          setTimestamp(typeof v === 'number' ? v : 0)
                        }
                        hideControls
                        style={{ flex: 1 }}
                        styles={{ input: { fontFamily: 'monospace' } }}
                      />
                      <Button onClick={handleTimestampToDate}>→</Button>
                    </Group>
                    <CopyButton value={String(timestamp)}>
                      {({ copied, copy }) => (
                        <Button variant="subtle" size="xs" onClick={copy}>
                          {copied ? 'Copied!' : 'Copy Timestamp'}
                        </Button>
                      )}
                    </CopyButton>
                  </Stack>

                  <Stack gap="xs">
                    <Text size="sm" fw={500}>
                      Date/Time
                    </Text>
                    <Group>
                      <Button onClick={handleDateToTimestamp}>←</Button>
                      <TextInput
                        value={dateString}
                        onChange={(e) => setDateString(e.currentTarget.value)}
                        style={{ flex: 1 }}
                        styles={{ input: { fontFamily: 'monospace' } }}
                      />
                    </Group>
                    <CopyButton value={dateString}>
                      {({ copied, copy }) => (
                        <Button variant="subtle" size="xs" onClick={copy}>
                          {copied ? 'Copied!' : 'Copy Date'}
                        </Button>
                      )}
                    </CopyButton>
                  </Stack>
                </Group>
              </Stack>
            </Paper>

            <Paper p="md" withBorder>
              <Stack gap="sm">
                <Text size="sm" fw={500}>
                  Current Time Reference
                </Text>
                <Table>
                  <Table.Tbody>
                    <Table.Tr>
                      <Table.Td>Unix (seconds)</Table.Td>
                      <Table.Td>
                        <Code>{Math.floor(Date.now() / 1000)}</Code>
                      </Table.Td>
                    </Table.Tr>
                    <Table.Tr>
                      <Table.Td>Unix (milliseconds)</Table.Td>
                      <Table.Td>
                        <Code>{Date.now()}</Code>
                      </Table.Td>
                    </Table.Tr>
                    <Table.Tr>
                      <Table.Td>ISO 8601</Table.Td>
                      <Table.Td>
                        <Code>{new Date().toISOString()}</Code>
                      </Table.Td>
                    </Table.Tr>
                    <Table.Tr>
                      <Table.Td>Local</Table.Td>
                      <Table.Td>
                        <Code>{new Date().toLocaleString()}</Code>
                      </Table.Td>
                    </Table.Tr>
                  </Table.Tbody>
                </Table>
              </Stack>
            </Paper>
          </Stack>
        </Tabs.Panel>
      </Tabs>
    </Card>
  );
};

export default PerformanceHelpers;
