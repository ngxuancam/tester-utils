# Tester Utils

[![GitHub stars](https://img.shields.io/github/stars/yourusername/tester-utils?style=social)](https://github.com/yourusername/tester-utils)

A comprehensive toolkit for QA testers and developers to generate sample media files, manage notes, decode JWTs, format JSON, stream YouTube videos, play HLS/DASH streams, and add watermarks to media.

## Features

- **Tester Toolkit**: All-in-one toolkit with file storage, folder organization, notes, and sample file generation with drag & drop support
- **Sample Generator**: Create placeholder images, audio files, and lorem ipsum text with customizable parameters
- **Notes Manager**: Organize notes in workspaces and groups with user fingerprint-based identity
- **JWT Decoder**: Decode and inspect JWT tokens
- **JSON Formatter**: Format and minify JSON with Monaco Editor
- **YouTube Player**: Stream and download YouTube videos through a proxy API
- **Stream Player**: Play HLS, DASH, and MP4 streams with quality selection and custom controls
- **Media Branding**: Add logos and watermarks to images
- **API Tester**: Test REST endpoints with different HTTP methods

## Folder Structure

```
tester-utils/
├── src/
│   ├── components/         # React components
│   │   ├── SampleGenerator.tsx
│   │   ├── NotesManager.tsx
│   │   ├── JWTDecoder.tsx
│   │   ├── JSONFormatter.tsx
│   │   ├── YouTubePlayer.tsx
│   │   ├── StreamPlayer.tsx       # HLS/DASH/MP4 player
│   │   ├── MediaBranding.tsx
│   │   └── toolkit/               # Tester Toolkit components
│   │       ├── TesterToolkit.tsx  # Main toolkit component
│   │       ├── FileStorageTree.tsx # File/folder tree with drag & drop
│   │       ├── FilePreviewCard.tsx # File preview with download
│   │       ├── GeneratorForms.tsx  # Image/audio/text generators
│   │       └── index.ts
│   ├── hooks/              # Custom React hooks
│   │   ├── useToolkit.ts   # File storage, preview, folders hooks
│   │   └── index.ts
│   ├── types/              # TypeScript types
│   │   └── toolkit.types.ts
│   ├── utils/              # Utility modules
│   │   ├── generators.ts   # Media/text generation
│   │   ├── fileSize.ts     # File size formatting utilities
│   │   └── youtube.ts      # YouTube download/streaming
│   ├── db.ts               # SQLite database setup
│   ├── index.ts            # Backend server (Bun)
│   ├── App.tsx             # Main React app
│   ├── frontend.tsx        # React entry point
│   ├── APITester.tsx       # API testing component
│   ├── index.css           # Global styles
│   └── index.html          # HTML template
├── package.json
├── tsconfig.json
├── bunfig.toml
└── README.md
```

## How to Build and Run Locally

### Prerequisites

- [Bun](https://bun.sh) v1.3.6 or later

### Installation

```bash
bun install
```

### Development

Start the development server with hot module reloading:

```bash
bun dev
```

The app will be available at `http://localhost:3000` (or on the port shown in the console if port 3000 is in use).

To run on a specific port:

```bash
PORT=8080 bun dev
```

### Production

Build and run for production:

```bash
bun start
```

### Build Static Files

To generate static HTML/JS bundles:

```bash
bun build
```

Output will be in the `dist/` directory.

## What is This Project?

Tester Utils is an all-in-one web application designed to help QA testers and developers quickly generate test data and perform common development tasks:

- **Generate sample files** (images, audio, text) with precise specifications for testing file uploads, size limits, and format handling
- **Manage testing notes** across multiple workspaces and groups with automatic user identification via browser fingerprinting
- **Decode JWT tokens** to inspect claims and debug authentication issues
- **Format/validate JSON** with a powerful Monaco editor interface
- **Stream YouTube videos** through a proxy to bypass network restrictions
- **Play HLS/DASH/MP4 streams** with adaptive bitrate support and sample streams for testing
- **Add watermarks** to images for copyright protection or branding

Built with modern technologies:
- **Bun** for fast backend runtime and bundling
- **React 19** for the frontend UI
- **Mantine 8** for UI components
- **SQLite** for lightweight local storage
- **FingerprintJS** for user identity
- **Monaco Editor** for JSON editing
- **Canvas & Sharp** for image generation/processing
- **hls.js & dash.js** for adaptive streaming

## Tester Toolkit Features

The Tester Toolkit is an all-in-one solution with:

- **File Storage**: Generate and store images, audio, and text files
- **Folder Organization**: Create nested folders with drag & drop support
- **Notes**: Add and manage notes within folders
- **Auto-save**: Automatically save generated files to storage
- **File Preview**: Preview images, audio, and text files with download support
- **Persistent Storage**: Files metadata stored in localStorage (blobs in memory)

## Stream Player Features

The Stream Player supports:

- **HLS Streams**: Play `.m3u8` streams with quality selection
- **DASH Streams**: Play `.mpd` streams with adaptive bitrate
- **MP4/Direct**: Play direct video files
- **Sample Streams**: Pre-configured test streams for quick testing
- **Custom Controls**: Play/pause, volume, fullscreen, quality selection
- **Stream History**: Remember recently played streams

---

## 🚀 Roadmap & Completed Features

### 1. Optimization & Enhancements

#### 📂 Tester Toolkit & Storage (High Priority)

| Feature | Description | Status |
|---------|-------------|--------|
| **IndexedDB Storage** | Migrate Blob storage from memory to IndexedDB (using dexie.js) for persistent large file storage (up to several GB) | ✅ Done |
| **Export/Import Workspace** | Package entire folder structure and files into a `.zip` file for sharing with colleagues | ✅ Done |

#### 🛠️ Sample Generator (Expand File Types)

| Feature | Description | Status |
|---------|-------------|--------|
| **Corrupt File Generator** | Create files with valid headers but corrupted content for testing upload/processing errors | ✅ Done |
| **Big File Creator** | Quickly generate dummy files with exact sizes (e.g., 1.99GB, 2.01GB) for upload limit testing | ✅ Done |
| **PDF Generator** | Create multi-page PDFs with custom title and content | ✅ Done |

#### 📡 API Tester → "Postman Lite"

| Feature | Description | Status |
|---------|-------------|--------|
| **Environment Variables** | Define variables like `{{baseUrl}}` for quick Dev/Staging switching | 🔲 Planned |
| **Response Assertions** | Write simple scripts to check `status === 200` or validate JSON schema | 🔲 Planned |
| **Request History** | Save last 20-50 requests to IndexedDB | 🔲 Planned |

---

### 2. New Tools (All Completed ✅)

#### 📝 Data Transformer

Convert data between formats for test case creation:

- **Format Conversion**: JSON ↔ CSV ↔ XML ↔ YAML ✅
- **SQL Insert Generator**: Paste a JSON array and generate `INSERT INTO table_name (...) VALUES (...)` statements ✅

#### 🛡️ Security & Encoder Hub

- **Hash/Checksum**: SHA-256, SHA-1, SHA-384, SHA-512 for text and file checksums ✅
- **Base64 Encoder/Decoder**: Encode/decode text and images to Base64 ✅
- **XSS/SQLi Payload Library**: Categorized payloads for XSS, SQLi, LFI, SSRF, RCE, SSTI, XXE testing ✅

#### ⏱️ Performance & Network Helpers

- **Regex Tester**: Test regular expressions with common pattern library ✅
- **Cron Job Parser**: Explain cron strings in natural language using cronstrue ✅
- **Epoch/Unix Timestamp Converter**: Convert between datetime and Unix timestamps ✅

---

### 3. Infrastructure Improvements

| Feature | Description | Status |
|---------|-------------|--------|
| **PWA Support** | Service Worker configuration for offline usage | 🔲 Planned |
| **Dark/Light Mode** | Deep Mantine Theme integration with OS preference detection | ✅ Done |
| **Global Search (Cmd+K)** | Spotlight-style quick search to jump to any tool | ✅ Done |
| **Multi-tab Editor** | Open multiple JSON files or Notes simultaneously like VS Code | 🔲 Planned |

---

### 4. What's Next

| Priority | Task | Description |
|----------|------|-------------|
| 🟡 Medium | **API Tester History** | Add request history and environment variables |
| 🟡 Medium | **PWA Support** | Enable offline usage with Service Worker |
| 🟢 Low | **Multi-tab Editor** | Support opening multiple files simultaneously |

---

## GitHub Stars

⭐ If you find this project useful, please consider starring it on [GitHub](https://github.com/yourusername/tester-utils)!

## License

MIT
