import { useState } from 'react';

import {
  Alert,
  Button,
  Card,
  Group,
  Paper,
  Stack,
  Text,
  Title,
} from '@mantine/core';

import Editor from '@monaco-editor/react';
import { IconAlertCircle, IconBraces, IconMinimize } from '@tabler/icons-react';

export const JSONFormatter = () => {
  const [input, setInput] = useState('');
  const [formatted, setFormatted] = useState('');
  const [error, setError] = useState<string | null>(null);

  const formatJSON = () => {
    setError(null);
    try {
      const parsed = JSON.parse(input);
      const result = JSON.stringify(parsed, null, 2);
      setFormatted(result);
    } catch (err) {
      setError('Invalid JSON: ' + String(err));
    }
  };

  const minifyJSON = () => {
    setError(null);
    try {
      const parsed = JSON.parse(input);
      const result = JSON.stringify(parsed);
      setFormatted(result);
    } catch (err) {
      setError('Invalid JSON: ' + String(err));
    }
  };

  return (
    <Card shadow="sm" padding="lg" radius="md" withBorder>
      <Title order={4} mb="md">
        JSON Formatter
      </Title>

      <Stack>
        <Text size="sm" fw={500}>
          Input JSON:
        </Text>
        <Paper
          withBorder
          style={{
            overflow: 'hidden',
            borderRadius: 'var(--mantine-radius-md)',
          }}>
          <Editor
            height="200px"
            defaultLanguage="json"
            value={input}
            onChange={(value) => setInput(value || '')}
            theme="vs-dark"
            options={{
              minimap: { enabled: false },
              scrollBeyondLastLine: false,
              fontSize: 13,
            }}
          />
        </Paper>

        <Group>
          <Button
            leftSection={<IconBraces size={16} />}
            onClick={formatJSON}
            disabled={!input}>
            Format (Pretty)
          </Button>
          <Button
            leftSection={<IconMinimize size={16} />}
            onClick={minifyJSON}
            disabled={!input}
            variant="light">
            Minify
          </Button>
        </Group>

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

        {formatted && (
          <Paper withBorder>
            <Text size="sm" fw={500} p="sm" pb={0}>
              Result:
            </Text>
            <Editor
              height="300px"
              defaultLanguage="json"
              value={formatted}
              theme="vs-dark"
              options={{
                readOnly: true,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                fontSize: 13,
              }}
            />
          </Paper>
        )}
      </Stack>
    </Card>
  );
};
