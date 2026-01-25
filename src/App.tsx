import { useCallback, useEffect, useState } from 'react';

import {
  ActionIcon,
  AppShell,
  Badge,
  Burger,
  Button,
  Group,
  Image,
  Kbd,
  Modal,
  NavLink,
  Paper,
  ScrollArea,
  Stack,
  Text,
  TextInput,
  Title,
  Tooltip,
  useMantineColorScheme,
} from '@mantine/core';
import { useDisclosure, useHotkeys } from '@mantine/hooks';

import FingerprintJS from '@fingerprintjs/fingerprintjs';
import {
  IconApps,
  IconBraces,
  IconBrandYoutube,
  IconClock,
  IconCode,
  IconDeviceTv,
  IconDownload,
  IconLock,
  IconMoon,
  IconPalette,
  IconRefresh,
  IconSearch,
  IconShieldLock,
  IconSun,
  IconTools,
  IconTransform,
  IconWifi,
  IconWifiOff,
} from '@tabler/icons-react';

import { APITester } from './APITester.tsx';
import { DataTransformer } from './components/DataTransformer';
import { JSONFormatter } from './components/JSONFormatter';
import { JWTDecoder } from './components/JWTDecoder';
import { MediaBranding } from './components/MediaBranding';
import { PWAIconGenerator } from './components/PWAIconGenerator';
import { PerformanceHelpers } from './components/PerformanceHelpers';
import { SecurityHub } from './components/SecurityHub';
import { StreamPlayer } from './components/StreamPlayer';
import { YouTubePlayer } from './components/YouTubePlayer';
import { TesterToolkit } from './components/toolkit';
import { usePWA } from './hooks';
import logo from './logo.jpg';
import reactLogo from './react.svg';

type ToolId =
  | 'toolkit'
  | 'samples'
  | 'notes'
  | 'jwt'
  | 'json'
  | 'youtube'
  | 'stream'
  | 'branding'
  | 'api'
  | 'transformer'
  | 'security'
  | 'performance'
  | 'pwa-icons';

interface Tool {
  id: ToolId;
  label: string;
  icon: React.ReactNode;
  description: string;
}

const tools: Tool[] = [
  {
    id: 'toolkit',
    label: 'Tester Toolkit',
    icon: <IconTools size={20} />,
    description: 'All-in-one toolkit with storage',
  },
  {
    id: 'transformer',
    label: 'Data Transformer',
    icon: <IconTransform size={20} />,
    description: 'Convert JSON, CSV, XML, YAML',
  },
  {
    id: 'security',
    label: 'Security Hub',
    icon: <IconShieldLock size={20} />,
    description: 'Hash, Base64, Payloads',
  },
  {
    id: 'performance',
    label: 'Performance Helpers',
    icon: <IconClock size={20} />,
    description: 'Regex, Cron, Timestamp',
  },
  {
    id: 'jwt',
    label: 'JWT Decoder',
    icon: <IconLock size={20} />,
    description: 'Decode JWT tokens',
  },
  {
    id: 'json',
    label: 'JSON Formatter',
    icon: <IconBraces size={20} />,
    description: 'Format and minify JSON',
  },
  {
    id: 'youtube',
    label: 'YouTube',
    icon: <IconBrandYoutube size={20} />,
    description: 'Download YouTube videos',
  },
  {
    id: 'stream',
    label: 'Stream Player',
    icon: <IconDeviceTv size={20} />,
    description: 'Play HLS/DASH/MP4 streams',
  },
  {
    id: 'branding',
    label: 'Media Branding',
    icon: <IconPalette size={20} />,
    description: 'Add watermarks to images',
  },
  {
    id: 'api',
    label: 'API Tester',
    icon: <IconCode size={20} />,
    description: 'Test API endpoints',
  },
  {
    id: 'pwa-icons',
    label: 'PWA Icon Generator',
    icon: <IconApps size={20} />,
    description: 'Generate PWA & favicon icons',
  },
];

export function App() {
  const [userId, setUserId] = useState<number | null>(null);
  const [activeTab, setActiveTab] = useState<ToolId>('toolkit');
  const [opened, { toggle, close }] = useDisclosure();
  const [searchOpened, { open: openSearch, close: closeSearch }] =
    useDisclosure(false);
  const [searchQuery, setSearchQuery] = useState('');
  const { colorScheme, toggleColorScheme } = useMantineColorScheme();
  const { isOnline, canInstall, updateAvailable, install, reload } = usePWA();

  // Global search hotkey (Cmd/Ctrl + K)
  useHotkeys([['mod+k', () => openSearch()]]);

  useEffect(() => {
    const initializeUser = async () => {
      try {
        const fp = await FingerprintJS.load();
        const result = await fp.get();
        const fingerprint = result.visitorId;

        const response = await fetch('/api/auth/identify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fingerprint }),
        });

        const user = await response.json();
        setUserId(user.id);
      } catch {
        // Silent fail
      }
    };

    initializeUser();
  }, []);

  const handleNavClick = (id: ToolId) => {
    setActiveTab(id);
    close();
  };

  const filteredTools = tools.filter(
    (tool) =>
      tool.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tool.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSearchSelect = useCallback(
    (id: ToolId) => {
      setActiveTab(id);
      closeSearch();
      setSearchQuery('');
      close();
    },
    [closeSearch, close]
  );

  const renderContent = () => {
    switch (activeTab) {
      case 'toolkit':
        return <TesterToolkit />;
      case 'transformer':
        return <DataTransformer />;
      case 'security':
        return <SecurityHub />;
      case 'performance':
        return <PerformanceHelpers />;
      case 'jwt':
        return <JWTDecoder />;
      case 'json':
        return <JSONFormatter />;
      case 'youtube':
        return <YouTubePlayer />;
      case 'stream':
        return <StreamPlayer />;
      case 'branding':
        return <MediaBranding />;
      case 'api':
        return <APITester />;
      case 'pwa-icons':
        return <PWAIconGenerator />;
      default:
        return <TesterToolkit />;
    }
  };

  return (
    <>
      {/* Global Search Modal */}
      <Modal
        opened={searchOpened}
        onClose={closeSearch}
        title={
          <Group gap="xs">
            <IconSearch size={18} />
            <Text fw={500}>Quick Search</Text>
            <Badge size="xs" variant="light">
              <Kbd size="xs">Ctrl</Kbd> + <Kbd size="xs">K</Kbd>
            </Badge>
          </Group>
        }
        size="md"
        centered
        overlayProps={{ backgroundOpacity: 0.55, blur: 3 }}>
        <TextInput
          placeholder="Search tools..."
          leftSection={<IconSearch size={16} />}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.currentTarget.value)}
          autoFocus
          mb="md"
        />
        <Stack gap="xs">
          {filteredTools.map((tool) => (
            <Paper
              key={tool.id}
              p="sm"
              withBorder
              style={{ cursor: 'pointer' }}
              onClick={() => handleSearchSelect(tool.id)}>
              <Group>
                {tool.icon}
                <div>
                  <Text size="sm" fw={500}>
                    {tool.label}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {tool.description}
                  </Text>
                </div>
              </Group>
            </Paper>
          ))}
          {filteredTools.length === 0 && (
            <Text c="dimmed" ta="center" py="md">
              No tools found
            </Text>
          )}
        </Stack>
      </Modal>

      <AppShell
        header={{ height: 70 }}
        navbar={{
          width: 280,
          breakpoint: 'sm',
          collapsed: { mobile: !opened },
        }}
        padding="md">
        <AppShell.Header>
          <Group h="100%" px="md" justify="space-between">
            <Group>
              <Burger
                opened={opened}
                onClick={toggle}
                hiddenFrom="sm"
                size="sm"
              />
              <Group gap="sm">
                <Image src={logo} alt="Bun" h={40} w={40} />
              </Group>
              <Stack gap={0}>
                <Title order={3}>Tester Utils</Title>
                <Text size="xs" c="dimmed" visibleFrom="sm">
                  A comprehensive toolkit for testers
                </Text>
              </Stack>
            </Group>

            <Group gap="xs">
              {/* Offline indicator */}
              {!isOnline && (
                <Tooltip label="You are offline">
                  <Badge
                    color="orange"
                    variant="light"
                    leftSection={<IconWifiOff size={12} />}>
                    Offline
                  </Badge>
                </Tooltip>
              )}

              {/* Update available */}
              {updateAvailable && (
                <Tooltip label="New version available">
                  <Button
                    size="xs"
                    variant="light"
                    color="green"
                    leftSection={<IconRefresh size={14} />}
                    onClick={reload}>
                    Update
                  </Button>
                </Tooltip>
              )}

              {/* Install PWA */}
              {canInstall && (
                <Tooltip label="Install as app">
                  <ActionIcon variant="subtle" size="lg" onClick={install}>
                    <IconDownload size={20} />
                  </ActionIcon>
                </Tooltip>
              )}

              <Tooltip label="Search (Ctrl+K)">
                <ActionIcon variant="subtle" size="lg" onClick={openSearch}>
                  <IconSearch size={20} />
                </ActionIcon>
              </Tooltip>
              <Tooltip
                label={colorScheme === 'dark' ? 'Light mode' : 'Dark mode'}>
                <ActionIcon
                  variant="subtle"
                  size="lg"
                  onClick={() => toggleColorScheme()}>
                  {colorScheme === 'dark' ? (
                    <IconSun size={20} />
                  ) : (
                    <IconMoon size={20} />
                  )}
                </ActionIcon>
              </Tooltip>
            </Group>
          </Group>
        </AppShell.Header>

        <AppShell.Navbar p="md">
          <AppShell.Section grow component={ScrollArea}>
            <Text size="xs" fw={700} c="dimmed" tt="uppercase" mb="sm">
              Tools
            </Text>
            <Stack gap={4}>
              {tools.map((tool) => (
                <NavLink
                  key={tool.id}
                  label={tool.label}
                  description={tool.description}
                  leftSection={tool.icon}
                  active={activeTab === tool.id}
                  onClick={() => handleNavClick(tool.id)}
                  variant="filled"
                  style={{ borderRadius: 'var(--mantine-radius-md)' }}
                />
              ))}
            </Stack>
          </AppShell.Section>
        </AppShell.Navbar>

        <AppShell.Main>{renderContent()}</AppShell.Main>
      </AppShell>
    </>
  );
}

export default App;
