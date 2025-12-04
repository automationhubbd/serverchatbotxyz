export interface SessionConfig {
  sessionName: string;
  secretKey: string;
  webhookUrl?: string;
}

export interface WppSession {
  session: string;
  status: string; // 'CONNECTED' | 'QRCODE' | 'STARTING' | 'CLOSED' | 'DISCONNECTED' | 'UNKNOWN';
  lastUpdate?: Date;
}

export interface GenerateTokenResponse {
  session: string;
  token: string;
  status: string;
  response?: {
    token: string;
    session: string;
  };
}

export interface StatusResponse {
  status: string;
  session: string;
  response?: any;
}

export interface SendMessagePayload {
  phone: string;
  message: string;
  isGroup?: boolean;
}

export interface SendImagePayload {
  phone: string;
  path: string; // URL or Base64
  caption?: string;
  isGroup?: boolean;
}

export interface SendVoicePayload {
  phone: string;
  url: string; // URL of the audio file (mp3/ogg)
  isGroup?: boolean;
}

export interface SendFilePayload {
  phone: string;
  path: string; // URL
  filename: string;
  caption?: string;
  isGroup?: boolean;
}

export interface ForwardMessagePayload {
  phone: string;
  messageId: string;
  isGroup?: boolean;
}

export interface SendSeenPayload {
  phone: string;
}

export interface ServerConfig {
  url: string;
  secretKey: string;
}

export interface StartSessionConfig {
  webhook?: string;
  waitQrCode?: boolean;
  events?: string[];
  downloadMedia?: boolean;
  autoDownload?: boolean;
}

export interface ChatMessage {
  id: string;
  body: string;
  type: string;
  t: number; // timestamp
  from: string;
  to: string;
  isGroupMsg: boolean;
  fromMe: boolean;
  caption?: string;
}