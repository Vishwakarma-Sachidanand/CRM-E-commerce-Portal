import { createApp } from './app.js';
import { env } from './config/env.js';

const app = createApp();

const server = app.listen(env.port, env.host, () => {
  console.log(`STech CRM API listening on http://${env.host}:${env.port} (${env.nodeEnv})`);
});

function shutdown(signal: string) {
  console.log(`\n${signal} received, closing HTTP server...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 5000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
