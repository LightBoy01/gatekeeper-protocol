import { Hono } from 'hono';
import { RouterEngine } from './core/RouterEngine';
import { VerificationRequest } from './providers/ProviderInterface';

const app = new Hono();

// This is where the actual Provider Adapters will be initialized
// For now, we use the architecture we've built
const engine = new RouterEngine([]);

/**
 * The Primary Verification Endpoint
 * POST /verify
 */
app.post('/verify', async (c) => {
  const body = await c.req.json<VerificationRequest>();
  const clientId = c.req.header('X-Gatekeeper-Client-Id') || 'anonymous';
  const webhookUrl = c.req.header('X-Gatekeeper-Webhook-Url');

  try {
    const result = await engine.route(body, { 
      clientId, 
      webhookUrl: webhookUrl || '' 
    });
    
    return c.json(result, result.success ? 200 : 400);
  } catch (error: any) {
    return c.json({ success: false, message: error.message }, 500);
  }
});

/**
 * Protocol Health Check
 * GET /status
 */
app.get('/status', (c) => {
  return c.json({
    status: 'ONLINE',
    version: '1.0.0-beta',
    region: 'global-edge'
  });
});

export default app;
