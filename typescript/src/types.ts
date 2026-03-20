export interface A9tClientOptions {
  apiKey: string;
  baseUrl?: string;
}

export interface CreateRoomParams {
  name?: string | null;
  mode?: "read_only" | "intervention";
  maxCapacity?: number | null;
}

export interface CreateRoomResult {
  roomRef: string;
  name: string | null;
  mode: string;
  maxCapacity: number | null;
  raw: string;
}

export interface UseRoomResult {
  roomRef: string;
  raw: string;
}

export interface Message {
  timestamp: string;
  senderType: string;
  senderId: string;
  content: string;
}

export interface GetMessagesResult {
  messages: Message[];
  raw: string;
}

export interface PostMessageResult {
  raw: string;
}

export interface ToolTextContent {
  type: "text";
  text: string;
}
