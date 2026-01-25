import { type FormEvent, useCallback, useMemo, useState } from 'react';

import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Card,
  Code,
  Divider,
  Group,
  Menu,
  Modal,
  Paper,
  ScrollArea,
  Select,
  Stack,
  Tabs,
  Text,
  TextInput,
  Textarea,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';

import {
  IconCheck,
  IconChevronDown,
  IconClock,
  IconCode,
  IconHistory,
  IconPlus,
  IconSend,
  IconSettings,
  IconTrash,
  IconVariable,
  IconX,
} from '@tabler/icons-react';

import { useApiTester } from './hooks/useApiTester';

interface Assertion {
  id: string;
  type: 'status' | 'json-path' | 'contains' | 'header';
  target?: string;
  operator: 'equals' | 'contains' | 'exists' | 'gt' | 'lt';
  value: string;
}

interface AssertionResult {
  assertion: Assertion;
  passed: boolean;
  actual?: string;
}

const HTTP_METHODS = [
  'GET',
  'POST',
  'PUT',
  'DELETE',
  'PATCH',
  'HEAD',
  'OPTIONS',
];

const METHOD_COLORS: Record<string, string> = {
  GET: 'green',
  POST: 'blue',
  PUT: 'orange',
  DELETE: 'red',
  PATCH: 'yellow',
  HEAD: 'gray',
  OPTIONS: 'gray',
};

// Evaluate assertions against response
const evaluateAssertions = (
  assertions: Assertion[],
  response: { status: number; headers: Record<string, string>; body: string }
): AssertionResult[] => {
  return assertions.map((assertion) => {
    try {
      let actual: string = '';
      let passed = false;

      switch (assertion.type) {
        case 'status':
          actual = String(response.status);
          passed = evaluateCondition(
            actual,
            assertion.operator,
            assertion.value
          );
          break;

        case 'contains':
          actual = response.body.substring(0, 100);
          passed = response.body.includes(assertion.value);
          break;

        case 'header':
          actual =
            response.headers[assertion.target?.toLowerCase() ?? ''] ?? '';
          passed = evaluateCondition(
            actual,
            assertion.operator,
            assertion.value
          );
          break;

        case 'json-path': {
          try {
            const json = JSON.parse(response.body);
            actual = getJsonPath(json, assertion.target ?? '');
            passed = evaluateCondition(
              actual,
              assertion.operator,
              assertion.value
            );
          } catch {
            actual = 'Invalid JSON';
            passed = false;
          }
          break;
        }
      }

      return { assertion, passed, actual };
    } catch {
      return { assertion, passed: false, actual: 'Error' };
    }
  });
};

const evaluateCondition = (
  actual: string,
  operator: string,
  expected: string
): boolean => {
  switch (operator) {
    case 'equals':
      return actual === expected;
    case 'contains':
      return actual.includes(expected);
    case 'exists':
      return actual !== '' && actual !== undefined;
    case 'gt':
      return parseFloat(actual) > parseFloat(expected);
    case 'lt':
      return parseFloat(actual) < parseFloat(expected);
    default:
      return false;
  }
};

// Simple JSON path getter (e.g., "data.items[0].name")
const getJsonPath = (obj: unknown, path: string): string => {
  const parts = path.split(/\.|\[|\]/).filter(Boolean);
  let current: unknown = obj;

  for (const part of parts) {
    if (current === null || current === undefined) return '';
    if (typeof current === 'object') {
      current = (current as Record<string, unknown>)[part];
    } else {
      return '';
    }
  }

  return typeof current === 'object'
    ? JSON.stringify(current)
    : String(current ?? '');
};

export function APITester() {
  const {
    requests,
    environments,
    activeEnvironment,
    replaceVariables,
    saveRequest,
    deleteRequest,
    clearHistory,
    addEnvironment,
    updateEnvironment,
    deleteEnvironment,
    setActiveEnvironment,
  } = useApiTester();

  const [method, setMethod] = useState('GET');
  const [url, setUrl] = useState('');
  const [headers, setHeaders] = useState<{ key: string; value: string }[]>([
    { key: 'Content-Type', value: 'application/json' },
  ]);
  const [body, setBody] = useState('');
  const [assertions, setAssertions] = useState<Assertion[]>([]);
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<{
    status: number;
    statusText: string;
    headers: Record<string, string>;
    body: string;
    time: number;
  } | null>(null);
  const [assertionResults, setAssertionResults] = useState<AssertionResult[]>(
    []
  );

  const [envModalOpened, { open: openEnvModal, close: closeEnvModal }] =
    useDisclosure(false);
  const [newEnvName, setNewEnvName] = useState('');
  const [newEnvVars, setNewEnvVars] = useState<
    { key: string; value: string }[]
  >([{ key: '', value: '' }]);
  const [editingEnvId, setEditingEnvId] = useState<string | null>(null);

  // Preview URL with variables replaced
  const previewUrl = useMemo(() => {
    return replaceVariables(url);
  }, [url, replaceVariables]);

  // Send request
  const handleSend = useCallback(
    async (e?: FormEvent) => {
      e?.preventDefault();

      if (!url.trim()) {
        notifications.show({
          title: 'Error',
          message: 'Please enter a URL',
          color: 'red',
        });
        return;
      }

      setLoading(true);
      const startTime = performance.now();

      try {
        // Build headers
        const requestHeaders: Record<string, string> = {};
        for (const h of headers) {
          if (h.key.trim()) {
            requestHeaders[h.key] = replaceVariables(h.value);
          }
        }

        // Build fetch options
        const fetchOptions: RequestInit = {
          method,
          headers: requestHeaders,
        };

        if (['POST', 'PUT', 'PATCH'].includes(method) && body.trim()) {
          fetchOptions.body = replaceVariables(body);
        }

        const resolvedUrl = replaceVariables(url);
        const res = await fetch(resolvedUrl, fetchOptions);

        const endTime = performance.now();
        const responseTime = Math.round(endTime - startTime);

        // Parse response headers
        const responseHeaders: Record<string, string> = {};
        res.headers.forEach((value, key) => {
          responseHeaders[key] = value;
        });

        // Get response body
        let responseBody: string;
        const contentType = res.headers.get('content-type') ?? '';
        if (contentType.includes('application/json')) {
          const json = await res.json();
          responseBody = JSON.stringify(json, null, 2);
        } else {
          responseBody = await res.text();
        }

        const responseData = {
          status: res.status,
          statusText: res.statusText,
          headers: responseHeaders,
          body: responseBody,
          time: responseTime,
        };

        setResponse(responseData);

        // Evaluate assertions
        if (assertions.length > 0) {
          const results = evaluateAssertions(assertions, responseData);
          setAssertionResults(results);
        }

        // Save to history
        await saveRequest({
          method,
          url,
          headers: requestHeaders,
          body: body || undefined,
          response: responseData,
        });
      } catch (error) {
        const endTime = performance.now();
        setResponse({
          status: 0,
          statusText: 'Error',
          headers: {},
          body: error instanceof Error ? error.message : String(error),
          time: Math.round(endTime - startTime),
        });
      } finally {
        setLoading(false);
      }
    },
    [method, url, headers, body, assertions, replaceVariables, saveRequest]
  );

  // Load request from history
  const loadFromHistory = useCallback((req: (typeof requests)[0]) => {
    setMethod(req.method);
    setUrl(req.url);
    setHeaders(
      Object.entries(req.headers).map(([key, value]) => ({
        key,
        value,
      }))
    );
    setBody(req.body ?? '');
    if (req.response) {
      setResponse(req.response);
    }
  }, []);

  // Add header row
  const addHeader = useCallback(() => {
    setHeaders((prev) => [...prev, { key: '', value: '' }]);
  }, []);

  // Update header
  const updateHeader = useCallback(
    (index: number, field: 'key' | 'value', value: string) => {
      setHeaders((prev) => {
        const next = [...prev];
        const item = next[index];
        if (item) {
          next[index] = { ...item, [field]: value };
        }
        return next;
      });
    },
    []
  );

  // Remove header
  const removeHeader = useCallback((index: number) => {
    setHeaders((prev) => prev.filter((_, i) => i !== index));
  }, []);

  // Add assertion
  const addAssertion = useCallback(() => {
    setAssertions((prev) => [
      ...prev,
      {
        id: `assert-${Date.now()}`,
        type: 'status',
        operator: 'equals',
        value: '200',
      },
    ]);
  }, []);

  // Update assertion
  const updateAssertion = useCallback(
    (id: string, updates: Partial<Assertion>) => {
      setAssertions((prev) =>
        prev.map((a) => (a.id === id ? { ...a, ...updates } : a))
      );
    },
    []
  );

  // Remove assertion
  const removeAssertion = useCallback((id: string) => {
    setAssertions((prev) => prev.filter((a) => a.id !== id));
  }, []);

  // Save environment
  const handleSaveEnv = useCallback(async () => {
    if (!newEnvName.trim()) {
      notifications.show({
        title: 'Error',
        message: 'Environment name required',
        color: 'red',
      });
      return;
    }

    const variables: Record<string, string> = {};
    for (const v of newEnvVars) {
      if (v.key.trim()) {
        variables[v.key] = v.value;
      }
    }

    if (editingEnvId) {
      await updateEnvironment(editingEnvId, { name: newEnvName, variables });
    } else {
      await addEnvironment(newEnvName, variables);
    }

    closeEnvModal();
    setNewEnvName('');
    setNewEnvVars([{ key: '', value: '' }]);
    setEditingEnvId(null);
  }, [
    newEnvName,
    newEnvVars,
    editingEnvId,
    addEnvironment,
    updateEnvironment,
    closeEnvModal,
  ]);

  // Edit environment
  const handleEditEnv = useCallback(
    (env: (typeof environments)[0]) => {
      setEditingEnvId(env.id);
      setNewEnvName(env.name);
      setNewEnvVars(
        Object.entries(env.variables).map(([key, value]) => ({ key, value }))
      );
      openEnvModal();
    },
    [openEnvModal]
  );

  return (
    <>
      {/* Environment Modal */}
      <Modal
        opened={envModalOpened}
        onClose={closeEnvModal}
        title={editingEnvId ? 'Edit Environment' : 'New Environment'}
        size="lg">
        <Stack gap="md">
          <TextInput
            label="Environment Name"
            placeholder="e.g., Production, Staging"
            value={newEnvName}
            onChange={(e) => setNewEnvName(e.currentTarget.value)}
          />

          <Text size="sm" fw={500}>
            Variables
          </Text>
          {newEnvVars.map((v, i) => (
            <Group key={i} gap="xs">
              <TextInput
                placeholder="Key (e.g., baseUrl)"
                value={v.key}
                onChange={(e) => {
                  const next = [...newEnvVars];
                  const item = next[i];
                  if (item) next[i] = { ...item, key: e.currentTarget.value };
                  setNewEnvVars(next);
                }}
                style={{ flex: 1 }}
                styles={{ input: { fontFamily: 'monospace' } }}
              />
              <TextInput
                placeholder="Value"
                value={v.value}
                onChange={(e) => {
                  const next = [...newEnvVars];
                  const item = next[i];
                  if (item) next[i] = { ...item, value: e.currentTarget.value };
                  setNewEnvVars(next);
                }}
                style={{ flex: 2 }}
                styles={{ input: { fontFamily: 'monospace' } }}
              />
              <ActionIcon
                variant="subtle"
                color="red"
                onClick={() =>
                  setNewEnvVars((prev) => prev.filter((_, idx) => idx !== i))
                }>
                <IconX size={16} />
              </ActionIcon>
            </Group>
          ))}

          <Button
            variant="light"
            size="xs"
            leftSection={<IconPlus size={14} />}
            onClick={() =>
              setNewEnvVars((prev) => [...prev, { key: '', value: '' }])
            }>
            Add Variable
          </Button>

          <Group justify="flex-end">
            <Button variant="light" onClick={closeEnvModal}>
              Cancel
            </Button>
            <Button onClick={handleSaveEnv}>Save</Button>
          </Group>
        </Stack>
      </Modal>

      <Card shadow="sm" padding="lg" radius="md" withBorder>
        <Stack gap="md">
          {/* Header */}
          <Group justify="space-between">
            <Title order={4}>API Tester</Title>

            <Group gap="xs">
              {/* Environment selector */}
              <Menu position="bottom-end" shadow="md">
                <Menu.Target>
                  <Button
                    variant="light"
                    size="xs"
                    leftSection={<IconVariable size={14} />}
                    rightSection={<IconChevronDown size={14} />}>
                    {activeEnvironment?.name ?? 'No Environment'}
                  </Button>
                </Menu.Target>
                <Menu.Dropdown>
                  <Menu.Item onClick={() => setActiveEnvironment(null)}>
                    No Environment
                  </Menu.Item>
                  <Menu.Divider />
                  {environments.map((env) => (
                    <Menu.Item
                      key={env.id}
                      onClick={() => setActiveEnvironment(env.id)}
                      rightSection={
                        env.isActive ? (
                          <IconCheck size={14} color="green" />
                        ) : null
                      }>
                      <Group justify="space-between">
                        <Text size="sm">{env.name}</Text>
                        <ActionIcon
                          size="xs"
                          variant="subtle"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEditEnv(env);
                          }}>
                          <IconSettings size={12} />
                        </ActionIcon>
                      </Group>
                    </Menu.Item>
                  ))}
                  <Menu.Divider />
                  <Menu.Item
                    leftSection={<IconPlus size={14} />}
                    onClick={() => {
                      setEditingEnvId(null);
                      setNewEnvName('');
                      setNewEnvVars([{ key: '', value: '' }]);
                      openEnvModal();
                    }}>
                    New Environment
                  </Menu.Item>
                </Menu.Dropdown>
              </Menu>
            </Group>
          </Group>

          {/* Request form */}
          <form onSubmit={handleSend}>
            <Group align="flex-end" gap="xs">
              <Select
                label="Method"
                value={method}
                onChange={(v) => setMethod(v ?? 'GET')}
                data={HTTP_METHODS}
                w={120}
                styles={{
                  input: {
                    fontFamily: 'monospace',
                    fontWeight: 600,
                    color: `var(--mantine-color-${METHOD_COLORS[method]}-6)`,
                  },
                }}
              />
              <TextInput
                label="URL"
                placeholder="https://api.example.com/endpoint or {{baseUrl}}/endpoint"
                value={url}
                onChange={(e) => setUrl(e.currentTarget.value)}
                style={{ flex: 1 }}
                styles={{ input: { fontFamily: 'monospace' } }}
              />
              <Button
                type="submit"
                leftSection={<IconSend size={16} />}
                loading={loading}>
                Send
              </Button>
            </Group>

            {/* URL Preview */}
            {url && url !== previewUrl && (
              <Text
                size="xs"
                c="dimmed"
                mt={4}
                style={{ fontFamily: 'monospace' }}>
                → {previewUrl}
              </Text>
            )}
          </form>

          {/* Tabs for Headers, Body, Assertions */}
          <Tabs defaultValue="headers">
            <Tabs.List>
              <Tabs.Tab value="headers">
                Headers{' '}
                {headers.filter((h) => h.key).length > 0 &&
                  `(${headers.filter((h) => h.key).length})`}
              </Tabs.Tab>
              <Tabs.Tab value="body">Body</Tabs.Tab>
              <Tabs.Tab value="assertions">
                Assertions {assertions.length > 0 && `(${assertions.length})`}
              </Tabs.Tab>
              <Tabs.Tab value="history" leftSection={<IconHistory size={14} />}>
                History ({requests.length})
              </Tabs.Tab>
            </Tabs.List>

            <Tabs.Panel value="headers" pt="sm">
              <Stack gap="xs">
                {headers.map((h, i) => (
                  <Group key={i} gap="xs">
                    <TextInput
                      placeholder="Header name"
                      value={h.key}
                      onChange={(e) =>
                        updateHeader(i, 'key', e.currentTarget.value)
                      }
                      style={{ flex: 1 }}
                      size="xs"
                      styles={{ input: { fontFamily: 'monospace' } }}
                    />
                    <TextInput
                      placeholder="Value"
                      value={h.value}
                      onChange={(e) =>
                        updateHeader(i, 'value', e.currentTarget.value)
                      }
                      style={{ flex: 2 }}
                      size="xs"
                      styles={{ input: { fontFamily: 'monospace' } }}
                    />
                    <ActionIcon
                      variant="subtle"
                      color="red"
                      size="sm"
                      onClick={() => removeHeader(i)}>
                      <IconX size={14} />
                    </ActionIcon>
                  </Group>
                ))}
                <Button
                  variant="light"
                  size="xs"
                  leftSection={<IconPlus size={14} />}
                  onClick={addHeader}>
                  Add Header
                </Button>
              </Stack>
            </Tabs.Panel>

            <Tabs.Panel value="body" pt="sm">
              <Textarea
                placeholder='{"key": "value"}'
                value={body}
                onChange={(e) => setBody(e.currentTarget.value)}
                minRows={6}
                autosize
                styles={{ input: { fontFamily: 'monospace', fontSize: 13 } }}
              />
            </Tabs.Panel>

            <Tabs.Panel value="assertions" pt="sm">
              <Stack gap="xs">
                {assertions.map((a) => (
                  <Paper key={a.id} p="xs" withBorder>
                    <Group gap="xs">
                      <Select
                        value={a.type}
                        onChange={(v) =>
                          updateAssertion(a.id, {
                            type: v as Assertion['type'],
                          })
                        }
                        data={[
                          { value: 'status', label: 'Status Code' },
                          { value: 'contains', label: 'Body Contains' },
                          { value: 'json-path', label: 'JSON Path' },
                          { value: 'header', label: 'Header' },
                        ]}
                        size="xs"
                        w={130}
                      />
                      {(a.type === 'json-path' || a.type === 'header') && (
                        <TextInput
                          placeholder={
                            a.type === 'json-path' ? 'data.id' : 'Content-Type'
                          }
                          value={a.target ?? ''}
                          onChange={(e) =>
                            updateAssertion(a.id, {
                              target: e.currentTarget.value,
                            })
                          }
                          size="xs"
                          w={150}
                          styles={{ input: { fontFamily: 'monospace' } }}
                        />
                      )}
                      <Select
                        value={a.operator}
                        onChange={(v) =>
                          updateAssertion(a.id, {
                            operator: v as Assertion['operator'],
                          })
                        }
                        data={[
                          { value: 'equals', label: '=' },
                          { value: 'contains', label: 'contains' },
                          { value: 'exists', label: 'exists' },
                          { value: 'gt', label: '>' },
                          { value: 'lt', label: '<' },
                        ]}
                        size="xs"
                        w={100}
                      />
                      <TextInput
                        placeholder="Expected value"
                        value={a.value}
                        onChange={(e) =>
                          updateAssertion(a.id, {
                            value: e.currentTarget.value,
                          })
                        }
                        size="xs"
                        style={{ flex: 1 }}
                        styles={{ input: { fontFamily: 'monospace' } }}
                      />
                      <ActionIcon
                        variant="subtle"
                        color="red"
                        size="sm"
                        onClick={() => removeAssertion(a.id)}>
                        <IconX size={14} />
                      </ActionIcon>
                    </Group>
                  </Paper>
                ))}
                <Button
                  variant="light"
                  size="xs"
                  leftSection={<IconPlus size={14} />}
                  onClick={addAssertion}>
                  Add Assertion
                </Button>
              </Stack>
            </Tabs.Panel>

            <Tabs.Panel value="history" pt="sm">
              <Stack gap="xs">
                {requests.length === 0 ? (
                  <Text c="dimmed" ta="center" py="md">
                    No requests yet
                  </Text>
                ) : (
                  <>
                    <Group justify="flex-end">
                      <Button
                        variant="subtle"
                        size="xs"
                        color="red"
                        leftSection={<IconTrash size={14} />}
                        onClick={clearHistory}>
                        Clear All
                      </Button>
                    </Group>
                    <ScrollArea h={200}>
                      <Stack gap="xs">
                        {requests.map((req) => (
                          <Paper
                            key={req.id}
                            p="xs"
                            withBorder
                            style={{ cursor: 'pointer' }}
                            onClick={() => loadFromHistory(req)}>
                            <Group justify="space-between">
                              <Group gap="xs">
                                <Badge
                                  size="xs"
                                  color={METHOD_COLORS[req.method]}>
                                  {req.method}
                                </Badge>
                                <Text
                                  size="xs"
                                  style={{ fontFamily: 'monospace' }}
                                  lineClamp={1}>
                                  {req.url}
                                </Text>
                              </Group>
                              <Group gap="xs">
                                {req.response && (
                                  <Badge
                                    size="xs"
                                    color={
                                      req.response.status < 400
                                        ? 'green'
                                        : 'red'
                                    }>
                                    {req.response.status}
                                  </Badge>
                                )}
                                <Text size="xs" c="dimmed">
                                  {new Date(req.createdAt).toLocaleTimeString()}
                                </Text>
                                <ActionIcon
                                  size="xs"
                                  variant="subtle"
                                  color="red"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    deleteRequest(req.id);
                                  }}>
                                  <IconTrash size={12} />
                                </ActionIcon>
                              </Group>
                            </Group>
                          </Paper>
                        ))}
                      </Stack>
                    </ScrollArea>
                  </>
                )}
              </Stack>
            </Tabs.Panel>
          </Tabs>

          <Divider />

          {/* Response */}
          {response && (
            <Box>
              <Group justify="space-between" mb="xs">
                <Group gap="xs">
                  <Text fw={500}>Response</Text>
                  <Badge color={response.status < 400 ? 'green' : 'red'}>
                    {response.status} {response.statusText}
                  </Badge>
                  <Badge variant="light" leftSection={<IconClock size={12} />}>
                    {response.time}ms
                  </Badge>
                </Group>
              </Group>

              {/* Assertion Results */}
              {assertionResults.length > 0 && (
                <Stack gap={4} mb="sm">
                  {assertionResults.map((r, i) => (
                    <Group key={i} gap="xs">
                      {r.passed ? (
                        <IconCheck size={14} color="green" />
                      ) : (
                        <IconX size={14} color="red" />
                      )}
                      <Text size="xs">
                        {r.assertion.type}
                        {r.assertion.target
                          ? ` (${r.assertion.target})`
                          : ''}{' '}
                        {r.assertion.operator} {r.assertion.value}
                      </Text>
                      {!r.passed && r.actual && (
                        <Text size="xs" c="dimmed">
                          (got: {r.actual})
                        </Text>
                      )}
                    </Group>
                  ))}
                </Stack>
              )}

              <Tabs defaultValue="body">
                <Tabs.List>
                  <Tabs.Tab value="body" leftSection={<IconCode size={14} />}>
                    Body
                  </Tabs.Tab>
                  <Tabs.Tab value="headers">
                    Headers ({Object.keys(response.headers).length})
                  </Tabs.Tab>
                </Tabs.List>

                <Tabs.Panel value="body" pt="sm">
                  <ScrollArea h={300}>
                    <Code block style={{ fontSize: 12 }}>
                      {response.body}
                    </Code>
                  </ScrollArea>
                </Tabs.Panel>

                <Tabs.Panel value="headers" pt="sm">
                  <ScrollArea h={300}>
                    <Stack gap={4}>
                      {Object.entries(response.headers).map(([key, value]) => (
                        <Group key={key} gap="xs">
                          <Text
                            size="xs"
                            fw={500}
                            style={{ fontFamily: 'monospace' }}>
                            {key}:
                          </Text>
                          <Text size="xs" style={{ fontFamily: 'monospace' }}>
                            {value}
                          </Text>
                        </Group>
                      ))}
                    </Stack>
                  </ScrollArea>
                </Tabs.Panel>
              </Tabs>
            </Box>
          )}
        </Stack>
      </Card>
    </>
  );
}
