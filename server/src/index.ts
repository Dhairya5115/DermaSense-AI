import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { createApp } from './app.js';

async function main() {
  await connectDB();
  const app = createApp();
  // Hosts like Render route traffic to the container over IPv4, so bind 0.0.0.0 in production.
  const host = env.NODE_ENV === 'production' ? '0.0.0.0' : undefined;
  const onListening = () => {
    const shownUrl = env.NODE_ENV === 'production' ? env.PUBLIC_SERVER_URL || '0.0.0.0' : 'localhost';
    console.log(`\n✨ DermaSense AI server running on http://${shownUrl}:${env.PORT}`);
    console.log(`   AI mode:  ${env.geminiEnabled ? `Gemini (${env.GEMINI_MODEL})` : 'heuristic fallback (set GEMINI_API_KEY to enable Gemini)'}`);
    console.log(`   Storage:  ${env.cloudinaryEnabled ? 'Cloudinary' : 'local /uploads'}`);
    console.log(`   Client:   ${env.CLIENT_URL}\n`);
  };
  const server = host ? app.listen(env.PORT, host, onListening) : app.listen(env.PORT, onListening);

  const shutdown = (signal: string) => {
    console.log(`\n${signal} received — shutting down...`);
    server.close(() => process.exit(0));
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('❌ Failed to start server:', err);
  process.exit(1);
});
