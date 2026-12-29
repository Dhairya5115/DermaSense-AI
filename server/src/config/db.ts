import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from './env.js';

let srvDnsChecked = false;

/**
 * Some Windows/VPN networks hand Node's bundled c-ares resolver a local DNS stub
 * (e.g. 127.0.0.1) that refuses SRV queries, causing `querySrv ECONNREFUSED` for
 * mongodb+srv:// URIs even though the OS resolver works. If the default resolver
 * cannot read the SRV record, retry this process with public resolvers instead.
 */
async function ensureSrvDns(): Promise<void> {
  if (srvDnsChecked) return;
  srvDnsChecked = true;

  const match = /^mongodb\+srv:\/\/[^@]*@([^/?,]+)/i.exec(env.MONGO_URI);
  if (!match) return;

  const host = match[1];
  try {
    await dns.promises.resolveSrv(`_mongodb._tcp.${host}`);
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code ?? 'DNS error';
    console.warn(`⚠️  SRV lookup for ${host} failed (${code}); retrying with DNS 8.8.8.8 / 1.1.1.1`);
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }
}

export async function connectDB(): Promise<void> {
  mongoose.set('strictQuery', true);
  await ensureSrvDns();
  await mongoose.connect(env.MONGO_URI, { serverSelectionTimeoutMS: 8000 });
  console.log(`🗄️  MongoDB connected (${mongoose.connection.name})`);
}
