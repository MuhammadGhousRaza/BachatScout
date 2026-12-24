import os from "os";
import { connection, NextResponse } from "next/server";

export async function GET() {
  await connection();
  const interfaces = os.networkInterfaces();
  let lanIp: string | null = null;

  for (const name of Object.keys(interfaces)) {
    const nets = interfaces[name];
    if (!nets) continue;
    for (const net of nets) {
      if (net.family === "IPv4" && !net.internal) {
        if (
          net.address.startsWith("192.168.") ||
          net.address.startsWith("10.") ||
          net.address.startsWith("172.")
        ) {
          lanIp = net.address;
          break;
        }
      }
    }
    if (lanIp) break;
  }

  return NextResponse.json({ lanIp });
}
