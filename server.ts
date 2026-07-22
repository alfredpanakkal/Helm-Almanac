import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';

async function startServer() {
  const app = express();
  const PORT = 3000;

  // JSON parsing middleware
  app.use(express.json());

  // API to get the user email from headers
  app.get('/api/user-email', (req, res) => {
    const headers = req.headers;
    console.log('[Server] User-Email Headers inspection:', JSON.stringify(headers));

    // Common headers for authenticated user email
    const headersToCheck = [
      'x-goog-authenticated-user-email',
      'x-applet-user-email',
      'x-forwarded-user-email',
      'x-user-email',
      'x-authenticated-user',
      'x-authenticated-email',
      'x-auth-request-email',
      'x-identity-email',
      'sec-ch-ua-email'
    ];

    let foundEmail: string | null = null;

    for (const h of headersToCheck) {
      const val = headers[h];
      if (typeof val === 'string' && val.trim() !== '') {
        // Handle prefix like "accounts.google.com:yoursalfred@gmail.com"
        if (val.includes(':')) {
          const parts = val.split(':');
          const emailPart = parts[parts.length - 1];
          if (emailPart.includes('@')) {
            foundEmail = emailPart.trim();
            break;
          }
        }
        if (val.includes('@')) {
          foundEmail = val.trim();
          break;
        }
      }
    }

    // Secondary scan: check if any header value contains an email
    if (!foundEmail) {
      for (const [key, val] of Object.entries(headers)) {
        if (typeof val === 'string') {
          if (val.toLowerCase().includes('yoursalfred@gmail.com')) {
            foundEmail = 'yoursalfred@gmail.com';
            break;
          }
          if (val.includes('@') && val.includes('.')) {
            const match = val.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
            if (match) {
              foundEmail = match[0];
              break;
            }
          }
        }
      }
    }

    // Allow override via query param for development testing or local environment
    if (!foundEmail && req.query.email && typeof req.query.email === 'string') {
      foundEmail = req.query.email.trim();
    }

    res.json({ email: foundEmail || null });
  });

  // Health check endpoint
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  // Client info endpoint (IP, User Agent, Device)
  app.get('/api/client-info', (req, res) => {
    const rawIp = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || 
                  req.headers['x-real-ip'] as string || 
                  req.socket.remoteAddress || 
                  '127.0.0.1';
    
    // Clean IPv6 prefix
    const ip = rawIp.replace(/^::ffff:/, '');
    const userAgent = (req.headers['user-agent'] as string) || 'Unknown Browser';

    let deviceType = 'Desktop';
    if (/mobile/i.test(userAgent)) deviceType = 'Mobile';
    else if (/tablet|ipad/i.test(userAgent)) deviceType = 'Tablet';

    res.json({
      ip,
      userAgent,
      deviceType
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Server] Running on http://0.0.0.0:${PORT} in ${process.env.NODE_ENV || 'development'} mode`);
  });
}

startServer().catch((err) => {
  console.error('[Server] Startup failed:', err);
  process.exit(1);
});
