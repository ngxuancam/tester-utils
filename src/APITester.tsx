import { type FormEvent, useRef } from 'react';

import {
  Button,
  Card,
  Group,
  Select,
  Stack,
  TextInput,
  Textarea,
  Title,
} from '@mantine/core';

import { IconSend } from '@tabler/icons-react';

export function APITester() {
  const responseInputRef = useRef<HTMLTextAreaElement>(null);

  const testEndpoint = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    try {
      const form = e.currentTarget;
      const formData = new FormData(form);
      const endpoint = formData.get('endpoint') as string;
      const url = new URL(endpoint, location.href);
      const method = formData.get('method') as string;
      const res = await fetch(url, { method });

      const data = await res.json();
      if (responseInputRef.current) {
        responseInputRef.current.value = JSON.stringify(data, null, 2);
      }
    } catch (error) {
      if (responseInputRef.current) {
        responseInputRef.current.value = String(error);
      }
    }
  };

  return (
    <Card shadow="sm" padding="lg" radius="md" withBorder>
      <Title order={4} mb="md">
        API Tester
      </Title>

      <Stack>
        <form onSubmit={testEndpoint}>
          <Group align="flex-end" gap="xs">
            <Select
              name="method"
              label="Method"
              defaultValue="GET"
              data={['GET', 'POST', 'PUT', 'DELETE', 'PATCH']}
              w={100}
              styles={{ input: { fontFamily: 'monospace', fontWeight: 600 } }}
            />
            <TextInput
              name="endpoint"
              label="Endpoint"
              defaultValue="/api/hello"
              placeholder="/api/hello"
              style={{ flex: 1 }}
              styles={{ input: { fontFamily: 'monospace' } }}
            />
            <Button type="submit" leftSection={<IconSend size={16} />}>
              Send
            </Button>
          </Group>
        </form>

        <Textarea
          ref={responseInputRef}
          label="Response"
          placeholder="Response will appear here..."
          readOnly
          minRows={8}
          autosize
          styles={{ input: { fontFamily: 'monospace', fontSize: 13 } }}
        />
      </Stack>
    </Card>
  );
}
