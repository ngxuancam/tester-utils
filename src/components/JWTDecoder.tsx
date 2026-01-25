import { useState } from 'react';

import {
  Alert,
  Button,
  Card,
  Code,
  Paper,
  Stack,
  Tabs,
  Textarea,
  Title,
} from '@mantine/core';

import { IconAlertCircle, IconLock } from '@tabler/icons-react';

interface DecodedJWT {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
}

// Decode base64url to string
const base64UrlDecode = (str: string): string => {
  // Replace base64url characters with base64 characters
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');

  // Add padding if needed
  const padding = base64.length % 4;
  if (padding) {
    base64 += '='.repeat(4 - padding);
  }

  return atob(base64);
};

// Decode JWT token locally
const decodeJWT = (token: string): DecodedJWT => {
  const parts = token.trim().split('.');

  if (parts.length !== 3) {
    throw new Error(
      'Invalid JWT format. Token must have 3 parts separated by dots.'
    );
  }

  try {
    const [headerPart, payloadPart] = parts;
    if (!headerPart || !payloadPart) {
      throw new Error('Invalid JWT structure');
    }
    const header = JSON.parse(base64UrlDecode(headerPart));
    const payload = JSON.parse(base64UrlDecode(payloadPart));

    return { header, payload };
  } catch {
    throw new Error('Failed to decode JWT. Invalid base64 or JSON format.');
  }
};

// Format timestamp to readable date
const formatTimestamp = (timestamp: number): string => {
  const date = new Date(timestamp * 1000);
  return date.toLocaleString();
};

// Check if token is expired
const isExpired = (payload: Record<string, unknown>): boolean => {
  if (typeof payload.exp === 'number') {
    return Date.now() > payload.exp * 1000;
  }
  return false;
};

export const JWTDecoder = () => {
  const [token, setToken] = useState('');
  const [decoded, setDecoded] = useState<DecodedJWT | null>(null);
  const [error, setError] = useState<string | null>(null);

  const decodeToken = () => {
    setError(null);
    setDecoded(null);

    if (!token.trim()) {
      setError('Please enter a JWT token');
      return;
    }

    try {
      const result = decodeJWT(token);
      setDecoded(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const renderPayloadWithDates = (payload: Record<string, unknown>) => {
    const enhanced = { ...payload };

    // Add human-readable dates for common timestamp fields
    const timestampFields = ['exp', 'iat', 'nbf', 'auth_time'];
    timestampFields.forEach((field) => {
      if (typeof enhanced[field] === 'number') {
        (enhanced as Record<string, unknown>)[`${field}_readable`] =
          formatTimestamp(enhanced[field] as number);
      }
    });

    return enhanced;
  };

  const expired = decoded ? isExpired(decoded.payload) : false;

  return (
    <Card shadow="sm" padding="lg" radius="md" withBorder>
      <Title order={4} mb="md">
        JWT Decoder
      </Title>

      <Stack>
        <Textarea
          label="Paste JWT Token"
          placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
          value={token}
          onChange={(e) => setToken(e.target.value)}
          minRows={4}
          autosize
        />

        <Button
          leftSection={<IconLock size={16} />}
          onClick={decodeToken}
          disabled={!token}>
          Decode Token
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

        {decoded && (
          <>
            {expired && (
              <Alert
                icon={<IconAlertCircle size={16} />}
                title="Token Expired"
                color="orange">
                This token has expired on{' '}
                {formatTimestamp(decoded.payload.exp as number)}
              </Alert>
            )}

            <Tabs defaultValue="payload">
              <Tabs.List>
                <Tabs.Tab value="payload">Payload</Tabs.Tab>
                <Tabs.Tab value="header">Header</Tabs.Tab>
              </Tabs.List>

              <Tabs.Panel value="payload" pt="sm">
                <Paper p="md" withBorder>
                  <Code block style={{ whiteSpace: 'pre-wrap' }}>
                    {JSON.stringify(
                      renderPayloadWithDates(decoded.payload),
                      null,
                      2
                    )}
                  </Code>
                </Paper>
              </Tabs.Panel>

              <Tabs.Panel value="header" pt="sm">
                <Paper p="md" withBorder>
                  <Code block style={{ whiteSpace: 'pre-wrap' }}>
                    {JSON.stringify(decoded.header, null, 2)}
                  </Code>
                </Paper>
              </Tabs.Panel>
            </Tabs>
          </>
        )}
      </Stack>
    </Card>
  );
};
