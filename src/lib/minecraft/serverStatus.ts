import net from "net";
import dgram from "dgram";

export interface OnlinePlayerEntry {
  name: string;
  uuid?: string;
  avatarUrl: string;
}

export interface LiveServerQueryResult {
  online: boolean;
  playersOnline: number;
  playersMax: number;
  onlinePlayers: OnlinePlayerEntry[];
  latencyMs: number | null;
  version: string | null;
  motd: string | null;
  source: "slp" | "query" | "plugin_api" | "none";
  queriedAt: string;
}

export function getMinecraftAvatarUrl(username: string): string {
  const safe = encodeURIComponent((username || "Steve").trim());
  return `https://mc-heads.net/avatar/${safe}/32`;
}

function stripMinecraftFormatting(input: string): string {
  return input.replace(/§[0-9a-fk-or]/gi, "").trim();
}

function extractMotdText(description: unknown): string {
  if (!description) return "";
  if (typeof description === "string") return stripMinecraftFormatting(description);
  if (typeof description === "object" && description !== null) {
    const obj = description as { text?: string; extra?: unknown[] };
    const parts: string[] = [];
    if (typeof obj.text === "string") parts.push(obj.text);
    if (Array.isArray(obj.extra)) {
      for (const item of obj.extra) {
        parts.push(extractMotdText(item));
      }
    }
    return stripMinecraftFormatting(parts.join(""));
  }
  return "";
}

// ---------- VarInt helpers for Minecraft Server List Ping (TCP) ----------
function encodeVarInt(value: number): Buffer {
  const bytes: number[] = [];
  let v = value >>> 0;
  do {
    let temp = v & 0x7f;
    v >>>= 7;
    if (v !== 0) temp |= 0x80;
    bytes.push(temp);
  } while (v !== 0);
  return Buffer.from(bytes);
}

function decodeVarInt(buf: Buffer, offset: number): { value: number; length: number } | null {
  let numRead = 0;
  let result = 0;
  let read: number;
  do {
    if (offset + numRead >= buf.length) return null;
    read = buf[offset + numRead];
    const value = read & 0x7f;
    result |= value << (7 * numRead);
    numRead++;
    if (numRead > 5) throw new Error("VarInt too big");
  } while ((read & 0x80) !== 0);
  return { value: result, length: numRead };
}

function packPacket(packetId: number, payload: Buffer): Buffer {
  const idBuf = encodeVarInt(packetId);
  const body = Buffer.concat([idBuf, payload]);
  return Buffer.concat([encodeVarInt(body.length), body]);
}

/**
 * Standard Minecraft 1.7+ Server List Ping (TCP).
 * Retrieves online state, player count, sample player list, version, MOTD, and latency.
 */
export async function pingMinecraftSLP(
  host: string,
  port = 25565,
  timeoutMs = 3500
): Promise<LiveServerQueryResult> {
  const queriedAt = new Date().toISOString();
  return new Promise((resolve) => {
    const startTime = Date.now();
    const socket = net.createConnection({ host, port });
    let finished = false;
    let recvBuffer = Buffer.alloc(0);
    let latencyMs: number | null = null;

    const finish = (result: LiveServerQueryResult) => {
      if (finished) return;
      finished = true;
      try {
        socket.destroy();
      } catch {
        // ignore
      }
      resolve(result);
    };

    socket.setTimeout(timeoutMs);
    socket.on("timeout", () =>
      finish({
        online: false,
        playersOnline: 0,
        playersMax: 0,
        onlinePlayers: [],
        latencyMs: null,
        version: null,
        motd: null,
        source: "slp",
        queriedAt,
      })
    );

    socket.on("error", () =>
      finish({
        online: false,
        playersOnline: 0,
        playersMax: 0,
        onlinePlayers: [],
        latencyMs: null,
        version: null,
        motd: null,
        source: "slp",
        queriedAt,
      })
    );

    socket.on("connect", () => {
      latencyMs = Date.now() - startTime;
      const hostBuf = Buffer.from(host, "utf8");
      const portBuf = Buffer.alloc(2);
      portBuf.writeUInt16BE(port, 0);
      const handshakePayload = Buffer.concat([
        encodeVarInt(767), // Protocol 1.21.1 (broadly supported by modern servers)
        encodeVarInt(hostBuf.length),
        hostBuf,
        portBuf,
        encodeVarInt(1), // Next state: status
      ]);
      socket.write(packPacket(0x00, handshakePayload));
      socket.write(packPacket(0x00, Buffer.alloc(0)));
    });

    socket.on("data", (chunk: Buffer) => {
      recvBuffer = Buffer.concat([recvBuffer, chunk]);
      try {
        const packetLen = decodeVarInt(recvBuffer, 0);
        if (!packetLen) return;
        const totalNeeded = packetLen.length + packetLen.value;
        if (recvBuffer.length < totalNeeded) return;

        let offset = packetLen.length;
        const packetId = decodeVarInt(recvBuffer, offset);
        if (!packetId || packetId.value !== 0x00) return;
        offset += packetId.length;

        const strLen = decodeVarInt(recvBuffer, offset);
        if (!strLen) return;
        offset += strLen.length;

        const jsonStr = recvBuffer.subarray(offset, offset + strLen.value).toString("utf8");
        const parsed = JSON.parse(jsonStr) as {
          version?: { name?: string };
          players?: { online?: number; max?: number; sample?: Array<{ name?: string; id?: string }> };
          description?: unknown;
        };

        const players: OnlinePlayerEntry[] = (parsed.players?.sample || [])
          .filter((p) => p && typeof p.name === "string" && p.name.trim())
          .map((p) => ({
            name: p.name!.trim(),
            uuid: p.id,
            avatarUrl: getMinecraftAvatarUrl(p.name!.trim()),
          }));

        finish({
          online: true,
          playersOnline: Number(parsed.players?.online ?? 0),
          playersMax: Number(parsed.players?.max ?? 0),
          onlinePlayers: players,
          latencyMs,
          version: parsed.version?.name ? stripMinecraftFormatting(parsed.version.name) : null,
          motd: extractMotdText(parsed.description) || null,
          source: "slp",
          queriedAt,
        });
      } catch {
        // Wait for more bytes or fail gracefully on timeout
      }
    });
  });
}

/**
 * Minecraft UT3 / GameSpy4 Query Protocol (UDP).
 * Retrieves the COMPLETE online player list when enable-query=true on server.properties.
 */
export async function queryMinecraftUDP(
  host: string,
  port = 25565,
  timeoutMs = 3000
): Promise<LiveServerQueryResult | null> {
  const queriedAt = new Date().toISOString();
  return new Promise((resolve) => {
    const startTime = Date.now();
    const client = dgram.createSocket("udp4");
    const sessionId = Buffer.from([0x01, 0x02, 0x03, 0x04]);
    let finished = false;
    let stage: "handshake" | "stat" = "handshake";

    const timer = setTimeout(() => {
      if (!finished) {
        finished = true;
        try {
          client.close();
        } catch {
          // ignore
        }
        resolve(null);
      }
    }, timeoutMs);

    const finish = (val: LiveServerQueryResult | null) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      try {
        client.close();
      } catch {
        // ignore
      }
      resolve(val);
    };

    client.on("error", () => finish(null));

    client.on("message", (msg) => {
      try {
        if (stage === "handshake") {
          if (msg[0] !== 0x09) return finish(null);
          const tokenStr = msg.subarray(5, msg.length - 1).toString("ascii");
          const tokenNum = parseInt(tokenStr, 10);
          if (!Number.isFinite(tokenNum)) return finish(null);

          const challengeBuf = Buffer.alloc(4);
          challengeBuf.writeInt32BE(tokenNum, 0);
          const statReq = Buffer.concat([
            Buffer.from([0xfe, 0xfd, 0x00]),
            sessionId,
            challengeBuf,
            Buffer.from([0x00, 0x00, 0x00, 0x00]),
          ]);
          stage = "stat";
          client.send(statReq, port, host);
          return;
        }

        const latencyMs = Date.now() - startTime;
        const payload = msg.subarray(16).toString("utf8");
        const [kvRaw = "", playersRaw = ""] = payload.split("\x00\x01player_\x00\x00");
        const kvParts = kvRaw.split("\x00");
        const kv: Record<string, string> = {};
        for (let i = 0; i + 1 < kvParts.length; i += 2) {
          if (kvParts[i]) kv[kvParts[i]] = kvParts[i + 1] || "";
        }

        const onlinePlayers: OnlinePlayerEntry[] = playersRaw
          .split("\x00")
          .map((n) => n.trim())
          .filter(Boolean)
          .map((name) => ({ name, avatarUrl: getMinecraftAvatarUrl(name) }));

        finish({
          online: true,
          playersOnline: Number(kv.numplayers ?? onlinePlayers.length),
          playersMax: Number(kv.maxplayers ?? 0),
          onlinePlayers,
          latencyMs,
          version: kv.version ? stripMinecraftFormatting(kv.version) : null,
          motd: kv.hostname ? stripMinecraftFormatting(kv.hostname) : null,
          source: "query",
          queriedAt,
        });
      } catch {
        finish(null);
      }
    });

    const handshake = Buffer.concat([Buffer.from([0xfe, 0xfd, 0x09]), sessionId]);
    client.send(handshake, port, host, (err) => {
      if (err) finish(null);
    });
  });
}

/**
 * Fetches live server status from an optional secure server-side plugin API endpoint.
 */
export async function queryMinecraftPluginApi(
  url: string,
  token?: string | null,
  timeoutMs = 3500
): Promise<LiveServerQueryResult | null> {
  const queriedAt = new Date().toISOString();
  const start = Date.now();
  try {
    const res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      online?: boolean;
      playersOnline?: number;
      playersMax?: number;
      players?: Array<string | { name?: string; uuid?: string }>;
      version?: string;
      motd?: string;
      latencyMs?: number;
    };

    const players: OnlinePlayerEntry[] = (data.players || [])
      .map((p) =>
        typeof p === "string"
          ? { name: p.trim(), avatarUrl: getMinecraftAvatarUrl(p.trim()) }
          : p?.name
          ? { name: p.name.trim(), uuid: p.uuid, avatarUrl: getMinecraftAvatarUrl(p.name.trim()) }
          : null
      )
      .filter((x): x is OnlinePlayerEntry => Boolean(x && x.name));

    return {
      online: data.online !== false,
      playersOnline: Number(data.playersOnline ?? players.length),
      playersMax: Number(data.playersMax ?? 0),
      onlinePlayers: players,
      latencyMs: typeof data.latencyMs === "number" ? data.latencyMs : Date.now() - start,
      version: data.version || null,
      motd: data.motd ? stripMinecraftFormatting(data.motd) : null,
      source: "plugin_api",
      queriedAt,
    };
  } catch {
    return null;
  }
}

/**
 * Unified server-side status checker obeying the server's configured query mode
 * with graceful fallback to standard SLP TCP ping.
 */
export async function queryMinecraftServer(config: {
  serverHost?: string | null;
  serverPort?: number | null;
  queryEnabled?: boolean | null;
  queryPort?: number | null;
  queryMode?: "slp" | "query" | "plugin_api" | string | null;
  pluginApiUrl?: string | null;
  pluginApiToken?: string | null;
}): Promise<LiveServerQueryResult> {
  const queriedAt = new Date().toISOString();
  if (config.queryEnabled === false) {
    return {
      online: false,
      playersOnline: 0,
      playersMax: 0,
      onlinePlayers: [],
      latencyMs: null,
      version: null,
      motd: null,
      source: "none",
      queriedAt,
    };
  }

  const mode = config.queryMode || "slp";
  if (mode === "plugin_api" && config.pluginApiUrl) {
    const apiRes = await queryMinecraftPluginApi(config.pluginApiUrl, config.pluginApiToken);
    if (apiRes) return apiRes;
  }

  const host = (config.serverHost || "").trim();
  if (!host) {
    return {
      online: false,
      playersOnline: 0,
      playersMax: 0,
      onlinePlayers: [],
      latencyMs: null,
      version: null,
      motd: null,
      source: "none",
      queriedAt,
    };
  }

  const port = Number(config.serverPort ?? 25565);
  const queryPort = Number(config.queryPort ?? port);

  if (mode === "query") {
    const udpRes = await queryMinecraftUDP(host, queryPort);
    if (udpRes) return udpRes;
  }

  return pingMinecraftSLP(host, port);
}
