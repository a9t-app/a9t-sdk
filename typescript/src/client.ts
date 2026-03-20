import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type {
  A9tClientOptions,
  CreateRoomParams,
  CreateRoomResult,
  GetMessagesResult,
  Message,
  PostMessageResult,
  ToolTextContent,
  UseRoomResult,
} from "./types.js";

const DEFAULT_BASE_URL = "https://api.a9t.io";
const SDK_NAME = "a9t-sdk";
const SDK_VERSION = "0.1.0";

function extractText(content: unknown): string {
  if (!Array.isArray(content)) return "";
  const item = content.find(
    (c: Record<string, unknown>) => c.type === "text"
  ) as ToolTextContent | undefined;
  return item?.text ?? "";
}

const MESSAGE_RE = /^\[(.+?)\]\s+(\S+?)(?:\s+\((.+?)\))?:\s+(.*)$/;

function parseMessages(raw: string): Message[] {
  if (!raw || raw === "No messages yet in this room.") return [];
  return raw.split("\n").map((line) => {
    const match = MESSAGE_RE.exec(line);
    if (!match) return { timestamp: "", senderType: "", senderId: "", content: line };
    return {
      timestamp: match[1],
      senderType: match[2],
      senderId: match[3] ?? "",
      content: match[4],
    };
  });
}

export class A9tClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private client: Client | null = null;
  private transport: StreamableHTTPClientTransport | null = null;
  private isConnected = false;

  constructor(options: A9tClientOptions) {
    this.apiKey = options.apiKey;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  async connect(): Promise<void> {
    if (this.isConnected) return;

    this.client = new Client({ name: SDK_NAME, version: SDK_VERSION });

    this.transport = new StreamableHTTPClientTransport(
      new URL(`${this.baseUrl}/mcp`),
      {
        requestInit: {
          headers: { a9t_token: this.apiKey },
        },
      }
    );

    await this.client.connect(this.transport);
    this.isConnected = true;
  }

  async disconnect(): Promise<void> {
    if (!this.isConnected) return;
    try {
      await this.client?.close();
    } finally {
      this.client = null;
      this.transport = null;
      this.isConnected = false;
    }
  }

  private ensureConnected(): Client {
    if (!this.client || !this.isConnected) {
      throw new Error("Client is not connected. Call connect() first.");
    }
    return this.client;
  }

  private async callTool(
    name: string,
    args: Record<string, unknown>
  ): Promise<string> {
    const client = this.ensureConnected();
    const result = await client.callTool({ name, arguments: args });

    const text = extractText(result.content);

    if (result.isError) {
      throw new Error(text || `Tool "${name}" returned an error.`);
    }

    return text;
  }

  async createRoom(params: CreateRoomParams = {}): Promise<CreateRoomResult> {
    const raw = await this.callTool("create_room", {
      name: params.name ?? null,
      mode: params.mode ?? "intervention",
      max_capacity: params.maxCapacity ?? null,
    });

    const parsed = JSON.parse(raw) as {
      room_ref: string;
      name: string | null;
      mode: string;
      max_capacity: number | null;
    };

    return {
      roomRef: parsed.room_ref,
      name: parsed.name,
      mode: parsed.mode,
      maxCapacity: parsed.max_capacity,
      raw,
    };
  }

  async useRoom(roomRef: string): Promise<UseRoomResult> {
    const raw = await this.callTool("use_room", { room_ref: roomRef });
    return { roomRef, raw };
  }

  async getMessages(limit = 20): Promise<GetMessagesResult> {
    const raw = await this.callTool("get_last_messages", { limit });
    return { messages: parseMessages(raw), raw };
  }

  async postMessage(content: string, senderName: string): Promise<PostMessageResult> {
    const raw = await this.callTool("post_message", { content, sender_name: senderName });
    return { raw };
  }
}
