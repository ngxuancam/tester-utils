import { serve } from 'bun';

import {
  createNote,
  createNoteGroup,
  createWorkspace,
  deleteNote,
  deleteNoteGroup,
  deleteWorkspace,
  findOrCreateUser,
  getNoteGroups,
  getNotes,
  getWorkspaces,
  updateNote,
} from './db';
import type { DownloadOptions } from './utils/youtube';
import {
  downloadYouTubeVideo,
  getYouTubeEmbedUrl,
  getYouTubeInfo,
  isYtDlpAvailable,
} from './utils/youtube';

const isDev = process.env.NODE_ENV !== 'production';
const PORT = parseInt(process.env.PORT || '3000', 10);

// In development, start Vite dev server
let vite: Awaited<ReturnType<typeof import('vite').createServer>> | null = null;

if (isDev) {
  const { createServer } = await import('vite');
  vite = await createServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });
}

// API route handlers
async function handleApiRequest(req: Request, url: URL): Promise<Response> {
  const path = url.pathname;
  const method = req.method;

  try {
    // Auth endpoints
    if (path === '/api/auth/identify' && method === 'POST') {
      const { fingerprint } = await req.json();
      if (!fingerprint) {
        return Response.json(
          { error: 'Fingerprint required' },
          { status: 400 }
        );
      }
      const user = findOrCreateUser(fingerprint);
      return Response.json(user);
    }

    // Workspace endpoints
    if (path === '/api/workspaces') {
      if (method === 'GET') {
        const userId = url.searchParams.get('userId');
        if (!userId) {
          return Response.json({ error: 'userId required' }, { status: 400 });
        }
        const workspaces = getWorkspaces(parseInt(userId));
        return Response.json(workspaces);
      }
      if (method === 'POST') {
        const { userId, name } = await req.json();
        if (!userId || !name) {
          return Response.json(
            { error: 'userId and name required' },
            { status: 400 }
          );
        }
        const workspace = createWorkspace(userId, name);
        return Response.json(workspace);
      }
    }

    // Workspace by ID
    const workspaceMatch = path.match(/^\/api\/workspaces\/(\d+)$/);
    if (workspaceMatch && method === 'DELETE') {
      const id = parseInt(workspaceMatch[1] || '0');
      const { userId } = await req.json();
      if (!userId) {
        return Response.json({ error: 'userId required' }, { status: 400 });
      }
      deleteWorkspace(id, userId);
      return Response.json({ success: true });
    }

    // Note groups endpoints
    if (path === '/api/note-groups') {
      if (method === 'GET') {
        const workspaceId = url.searchParams.get('workspaceId');
        if (!workspaceId) {
          return Response.json(
            { error: 'workspaceId required' },
            { status: 400 }
          );
        }
        const groups = getNoteGroups(parseInt(workspaceId));
        return Response.json(groups);
      }
      if (method === 'POST') {
        const { workspaceId, name } = await req.json();
        if (!workspaceId || !name) {
          return Response.json(
            { error: 'workspaceId and name required' },
            { status: 400 }
          );
        }
        const group = createNoteGroup(workspaceId, name);
        return Response.json(group);
      }
    }

    // Note group by ID
    const noteGroupMatch = path.match(/^\/api\/note-groups\/(\d+)$/);
    if (noteGroupMatch && method === 'DELETE') {
      const id = parseInt(noteGroupMatch[1] || '0');
      deleteNoteGroup(id);
      return Response.json({ success: true });
    }

    // Notes endpoints
    if (path === '/api/notes') {
      if (method === 'GET') {
        const groupId = url.searchParams.get('groupId');
        if (!groupId) {
          return Response.json({ error: 'groupId required' }, { status: 400 });
        }
        const notes = getNotes(parseInt(groupId));
        return Response.json(notes);
      }
      if (method === 'POST') {
        const { groupId, title, content } = await req.json();
        if (!groupId || !title || content === undefined) {
          return Response.json(
            { error: 'groupId, title, and content required' },
            { status: 400 }
          );
        }
        const note = createNote(groupId, title, content);
        return Response.json(note);
      }
    }

    // Note by ID
    const noteMatch = path.match(/^\/api\/notes\/(\d+)$/);
    if (noteMatch) {
      const id = parseInt(noteMatch[1] ?? '0');
      if (method === 'PUT') {
        const { title, content } = await req.json();
        if (!title || content === undefined) {
          return Response.json(
            { error: 'title and content required' },
            { status: 400 }
          );
        }
        const note = updateNote(id, title, content);
        return Response.json(note);
      }
      if (method === 'DELETE') {
        deleteNote(id);
        return Response.json({ success: true });
      }
    }

    // YouTube endpoints
    if (path === '/api/youtube/info' && method === 'POST') {
      const { url: videoUrl } = await req.json();
      if (!videoUrl) {
        return Response.json({ error: 'URL required' }, { status: 400 });
      }
      const info = await getYouTubeInfo(videoUrl);
      return Response.json(info);
    }

    if (path === '/api/youtube/embed' && method === 'POST') {
      const { url: videoUrl } = await req.json();
      if (!videoUrl) {
        return Response.json({ error: 'URL required' }, { status: 400 });
      }
      const embedUrl = getYouTubeEmbedUrl(videoUrl);
      return Response.json({ embedUrl });
    }

    if (path === '/api/youtube/download' && method === 'POST') {
      const options: DownloadOptions = await req.json();
      if (!options.url) {
        return Response.json({ error: 'URL required' }, { status: 400 });
      }
      if (!options.format) {
        return Response.json(
          { error: 'Format required (mp3 or mp4)' },
          { status: 400 }
        );
      }
      const result = await downloadYouTubeVideo(options);
      return Response.json(result);
    }

    if (path === '/api/youtube/status' && method === 'GET') {
      const ytDlpAvailable = await isYtDlpAvailable();
      return Response.json({
        ytDlpAvailable,
        cobaltApiAvailable: true,
      });
    }

    // Legacy hello endpoint
    if (path === '/api/hello') {
      return Response.json({
        message: 'Hello, world!',
        method,
      });
    }

    const helloMatch = path.match(/^\/api\/hello\/(.+)$/);
    if (helloMatch) {
      const name = decodeURIComponent(helloMatch[1] ?? 'World');
      return Response.json({
        message: `Hello, ${name}!`,
      });
    }

    return Response.json({ error: 'Not found' }, { status: 404 });
  } catch (error) {
    return Response.json({ error: String(error) }, { status: 500 });
  }
}

// Serve static file with proper MIME type
async function serveStaticFile(filePath: string): Promise<Response | null> {
  const file = Bun.file(filePath);
  if (await file.exists()) {
    return new Response(file);
  }
  return null;
}

const server = serve({
  port: PORT,

  async fetch(req) {
    const url = new URL(req.url);

    // API routes
    if (url.pathname.startsWith('/api/')) {
      return handleApiRequest(req, url);
    }

    // Static files for PWA
    if (url.pathname === '/sw.js') {
      const file = isDev ? 'public/sw.js' : 'dist/sw.js';
      return new Response(await Bun.file(file).text(), {
        headers: { 'Content-Type': 'application/javascript' },
      });
    }

    if (url.pathname === '/manifest.json') {
      const file = isDev ? 'public/manifest.json' : 'dist/manifest.json';
      return new Response(await Bun.file(file).text(), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (url.pathname.startsWith('/icons/')) {
      const response = await serveStaticFile(`public${url.pathname}`);
      if (response) return response;
    }

    // Development: use Vite middleware
    if (isDev && vite) {
      return new Promise((resolve) => {
        const mockRes = {
          statusCode: 200,
          headers: new Map<string, string>(),
          body: '',
          setHeader(name: string, value: string) {
            this.headers.set(name, value);
          },
          writeHead(status: number) {
            this.statusCode = status;
          },
          write(chunk: string) {
            this.body += chunk;
          },
          end(body?: string) {
            if (body) this.body += body;
            const headers: Record<string, string> = {};
            this.headers.forEach((v, k) => {
              headers[k] = v;
            });
            resolve(
              new Response(this.body, {
                status: this.statusCode,
                headers,
              })
            );
          },
        };

        // Convert Bun Request to Node-like request
        const nodeReq = {
          url: url.pathname + url.search,
          method: req.method,
          headers: (() => {
            const headersObj: Record<string, string> = {};
            req.headers.forEach((value, key) => {
              headersObj[key] = value;
            });
            return headersObj;
          })(),
        };

        vite!.middlewares(
          nodeReq as unknown as import('http').IncomingMessage,
          mockRes as unknown as import('http').ServerResponse,
          async () => {
            // Fallback: transform and serve index.html
            try {
              const html = await Bun.file('index.html').text();
              const transformed = await vite!.transformIndexHtml(
                url.pathname,
                html
              );
              resolve(
                new Response(transformed, {
                  headers: { 'Content-Type': 'text/html' },
                })
              );
            } catch {
              resolve(new Response('Internal Server Error', { status: 500 }));
            }
          }
        );
      });
    }

    // Production: serve static files from dist/
    const filePath = url.pathname === '/' ? '/index.html' : url.pathname;
    const response = await serveStaticFile(`dist${filePath}`);
    if (response) return response;

    // SPA fallback
    return new Response(Bun.file('dist/index.html'));
  },
});

console.log(
  `🚀 Server running at ${server.url} (${isDev ? 'development' : 'production'})`
);
