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
import index from './index.html';
import type { DownloadOptions } from './utils/youtube';
import {
  downloadYouTubeVideo,
  getYouTubeEmbedUrl,
  getYouTubeInfo,
  isYtDlpAvailable,
} from './utils/youtube';

const server = serve({
  port: parseInt(process.env.PORT || '3000', 10),
  routes: {
    // Static files for PWA
    '/sw.js': new Response(await Bun.file('public/sw.js').text(), {
      headers: { 'Content-Type': 'application/javascript' },
    }),
    '/public/manifest.json': new Response(
      await Bun.file('public/manifest.json').text(),
      {
        headers: { 'Content-Type': 'application/json' },
      }
    ),
    '/icons/*': async (req) => {
      const path = new URL(req.url).pathname;
      const file = Bun.file(`public${path}`);
      if (await file.exists()) {
        return new Response(file);
      }
      return new Response('Not found', { status: 404 });
    },

    // Serve index.html for all unmatched routes
    '/*': index,

    // Auth endpoints
    '/api/auth/identify': {
      async POST(req) {
        try {
          const { fingerprint } = await req.json();
          if (!fingerprint) {
            return Response.json(
              { error: 'Fingerprint required' },
              { status: 400 }
            );
          }
          const user = findOrCreateUser(fingerprint);
          return Response.json(user);
        } catch (error) {
          return Response.json({ error: String(error) }, { status: 500 });
        }
      },
    },

    // Workspace endpoints
    '/api/workspaces': {
      async GET(req) {
        try {
          const url = new URL(req.url);
          const userId = url.searchParams.get('userId');
          if (!userId) {
            return Response.json({ error: 'userId required' }, { status: 400 });
          }
          const workspaces = getWorkspaces(parseInt(userId));
          return Response.json(workspaces);
        } catch (error) {
          return Response.json({ error: String(error) }, { status: 500 });
        }
      },
      async POST(req) {
        try {
          const { userId, name } = await req.json();
          if (!userId || !name) {
            return Response.json(
              { error: 'userId and name required' },
              { status: 400 }
            );
          }
          const workspace = createWorkspace(userId, name);
          return Response.json(workspace);
        } catch (error) {
          return Response.json({ error: String(error) }, { status: 500 });
        }
      },
    },

    '/api/workspaces/:id': {
      async DELETE(req) {
        try {
          const id = parseInt(req.params.id);
          const { userId } = await req.json();
          if (!userId) {
            return Response.json({ error: 'userId required' }, { status: 400 });
          }
          deleteWorkspace(id, userId);
          return Response.json({ success: true });
        } catch (error) {
          return Response.json({ error: String(error) }, { status: 500 });
        }
      },
    },

    // Note groups endpoints
    '/api/note-groups': {
      async GET(req) {
        try {
          const url = new URL(req.url);
          const workspaceId = url.searchParams.get('workspaceId');
          if (!workspaceId) {
            return Response.json(
              { error: 'workspaceId required' },
              { status: 400 }
            );
          }
          const groups = getNoteGroups(parseInt(workspaceId));
          return Response.json(groups);
        } catch (error) {
          return Response.json({ error: String(error) }, { status: 500 });
        }
      },
      async POST(req) {
        try {
          const { workspaceId, name } = await req.json();
          if (!workspaceId || !name) {
            return Response.json(
              { error: 'workspaceId and name required' },
              { status: 400 }
            );
          }
          const group = createNoteGroup(workspaceId, name);
          return Response.json(group);
        } catch (error) {
          return Response.json({ error: String(error) }, { status: 500 });
        }
      },
    },

    '/api/note-groups/:id': {
      async DELETE(req) {
        try {
          const id = parseInt(req.params.id);
          deleteNoteGroup(id);
          return Response.json({ success: true });
        } catch (error) {
          return Response.json({ error: String(error) }, { status: 500 });
        }
      },
    },

    // Notes endpoints
    '/api/notes': {
      async GET(req) {
        try {
          const url = new URL(req.url);
          const groupId = url.searchParams.get('groupId');
          if (!groupId) {
            return Response.json(
              { error: 'groupId required' },
              { status: 400 }
            );
          }
          const notes = getNotes(parseInt(groupId));
          return Response.json(notes);
        } catch (error) {
          return Response.json({ error: String(error) }, { status: 500 });
        }
      },
      async POST(req) {
        try {
          const { groupId, title, content } = await req.json();
          if (!groupId || !title || content === undefined) {
            return Response.json(
              { error: 'groupId, title, and content required' },
              { status: 400 }
            );
          }
          const note = createNote(groupId, title, content);
          return Response.json(note);
        } catch (error) {
          return Response.json({ error: String(error) }, { status: 500 });
        }
      },
    },

    '/api/notes/:id': {
      async PUT(req) {
        try {
          const id = parseInt(req.params.id);
          const { title, content } = await req.json();
          if (!title || content === undefined) {
            return Response.json(
              { error: 'title and content required' },
              { status: 400 }
            );
          }
          const note = updateNote(id, title, content);
          return Response.json(note);
        } catch (error) {
          return Response.json({ error: String(error) }, { status: 500 });
        }
      },
      async DELETE(req) {
        try {
          const id = parseInt(req.params.id);
          deleteNote(id);
          return Response.json({ success: true });
        } catch (error) {
          return Response.json({ error: String(error) }, { status: 500 });
        }
      },
    },

    // YouTube endpoints
    '/api/youtube/info': {
      async POST(req) {
        try {
          const { url } = await req.json();
          if (!url) {
            return Response.json({ error: 'URL required' }, { status: 400 });
          }
          const info = await getYouTubeInfo(url);
          return Response.json(info);
        } catch (error) {
          return Response.json({ error: String(error) }, { status: 400 });
        }
      },
    },

    '/api/youtube/embed': {
      async POST(req) {
        try {
          const { url } = await req.json();
          if (!url) {
            return Response.json({ error: 'URL required' }, { status: 400 });
          }
          const embedUrl = getYouTubeEmbedUrl(url);
          return Response.json({ embedUrl });
        } catch (error) {
          return Response.json({ error: String(error) }, { status: 400 });
        }
      },
    },

    '/api/youtube/download': {
      async POST(req) {
        try {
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
        } catch (error) {
          return Response.json({ error: String(error) }, { status: 400 });
        }
      },
    },

    '/api/youtube/status': {
      async GET() {
        try {
          const ytDlpAvailable = await isYtDlpAvailable();
          return Response.json({
            ytDlpAvailable,
            cobaltApiAvailable: true, // Cobalt is always available (it's a public API)
          });
        } catch (error) {
          return Response.json({ error: String(error) }, { status: 500 });
        }
      },
    },

    // Legacy hello endpoint for backward compatibility
    '/api/hello': {
      async GET(req) {
        return Response.json({
          message: 'Hello, world!',
          method: 'GET',
        });
      },
      async PUT(req) {
        return Response.json({
          message: 'Hello, world!',
          method: 'PUT',
        });
      },
    },

    '/api/hello/:name': async (req) => {
      const name = req.params.name;
      return Response.json({
        message: `Hello, ${name}!`,
      });
    },
  },

  development: process.env.NODE_ENV !== 'production' && {
    // Enable browser hot reloading in development
    hmr: true,

    // Echo console logs from the browser to the server
    console: true,
  },
});

console.log(`🚀 Server running at ${server.url}`);
