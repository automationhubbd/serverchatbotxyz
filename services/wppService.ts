import { GenerateTokenResponse, SendMessagePayload, SendImagePayload, SendVoicePayload, SendFilePayload, ForwardMessagePayload, SendSeenPayload, StatusResponse, WppSession, StartSessionConfig, ChatMessage } from '../types';

let BASE_URL = 'http://localhost:21465/api';

export const setServerUrl = (url: string) => {
  if (!url) return;
  
  // Remove trailing slash
  let cleanUrl = url.trim().replace(/\/$/, '');
  
  // Remove /api-docs and anything after it
  if (cleanUrl.includes('/api-docs')) {
    cleanUrl = cleanUrl.split('/api-docs')[0];
  }
  
  // Remove trailing slash again after split
  cleanUrl = cleanUrl.replace(/\/$/, '');

  // If user included /api at the end, keep it, otherwise add it
  if (cleanUrl.endsWith('/api')) {
    BASE_URL = cleanUrl;
  } else {
    BASE_URL = `${cleanUrl}/api`;
  }
  console.log('WPP Service configured with URL:', BASE_URL);
};

export const getServerUrl = () => BASE_URL;

const getHeaders = (token?: string): HeadersInit => {
  const headers: Record<string, string> = { 
    'Content-Type': 'application/json' 
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

// Helper to handle response parsing safely
const handleResponse = async (response: Response) => {
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch (e) {
    if (!response.ok) {
        throw new Error(text || `Request failed with status ${response.status}`);
    }
    return {};
  }
};

const handleNetworkError = (error: any) => {
    console.error("API Call Failed:", error);
    if (error.name === 'TypeError' && (error.message === 'Failed to fetch' || error.message.includes('NetworkError'))) {
        throw new Error(`Connection Refused.\n\nTips:\n1. If using Docker/AI Agent, use the LAN IP (e.g. 192.168.x.x) instead of 'localhost'.\n2. Ensure WPPConnect Server is running.\n3. Check CORS settings.`);
    }
    throw error;
};

export const WppService = {
  /**
   * Generates a token (Initializes session configuration)
   */
  async generateToken(session: string, secretKey: string): Promise<GenerateTokenResponse> {
    const body: any = { session };
    
    try {
      const encSession = encodeURIComponent(session.trim());
      const encKey = encodeURIComponent(secretKey.trim());
      const url = `${BASE_URL}/${encSession}/${encKey}/generate-token`;
      
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      const data = await handleResponse(response);
      
      if (!response.ok) {
        throw new Error(data.message || data.status || `Server Error (${response.status})`);
      }
      
      // Normalize response
      const token = data.token || data.response?.token || data.fullToken;
      
      if (!token && !data.session) {
        throw new Error("Invalid response: No token received from server.");
      }

      return { ...data, token: token || 'NO_TOKEN_RETURNED' };
    } catch (error: any) {
      return handleNetworkError(error);
    }
  },

  /**
   * Get All Sessions
   */
  async getAllSessions(secretKey: string): Promise<string[]> {
      try {
          const encKey = encodeURIComponent(secretKey.trim());
          const url = `${BASE_URL}/${encKey}/show-all-sessions`;
          const response = await fetch(url);
          const data = await handleResponse(response);
          
          if (Array.isArray(data)) return data;
          if (Array.isArray(data.response)) return data.response;
          
          return [];
      } catch (e) {
          console.error("Failed to fetch sessions", e);
          return [];
      }
  },

  /**
   * Starts All Sessions
   */
  async startAllSessions(secretKey: string): Promise<any> {
    try {
        const encKey = encodeURIComponent(secretKey.trim());
        const url = `${BASE_URL}/${encKey}/start-all`;
        const response = await fetch(url, { method: 'POST' });
        return handleResponse(response);
    } catch (e) { return handleNetworkError(e); }
  },

  /**
   * Starts the session (Launches Browser) with Config
   */
  async startSession(session: string, token?: string, config?: StartSessionConfig): Promise<any> {
    try {
        const url = `${BASE_URL}/${encodeURIComponent(session)}/start-session`;
        console.log(`POST ${url} with config:`, config);
        
        // Sanitize Body: WPPConnect fails if we send webhook: "" (empty string)
        const body: any = {
            waitQrCode: true, // CRITICAL: Must be true for QR generation to work properly
            ...config
        };

        // Explicitly remove empty webhook strings
        if (typeof body.webhook === 'string' && body.webhook.trim() === '') {
            delete body.webhook;
        }

        const response = await fetch(url, {
            method: 'POST',
            headers: getHeaders(token),
            body: JSON.stringify(body)
        });
        
        const data = await handleResponse(response);
        if (!response.ok) throw new Error(data.message || `Failed to start session (${response.status})`);
        return data;
    } catch (e) {
        return handleNetworkError(e);
    }
  },

  /**
   * Gets the QR Code image as a blob URL
   */
  async getQrCode(session: string, token?: string): Promise<string | null> {
    try {
      const headers: any = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      // Add timestamp to prevent caching
      const ts = new Date().getTime();
      const url = `${BASE_URL}/${encodeURIComponent(session)}/qrcode-session?_t=${ts}`;

      const response = await fetch(url, {
        method: 'GET',
        headers,
        cache: 'no-store'
      });
      
      if (!response.ok) {
        return null;
      }
      
      const blob = await response.blob();
      
      // If it returns JSON (likely an error message), it's not an image
      if (blob.type.includes('json')) {
        return null;
      }
      
      return URL.createObjectURL(blob);
    } catch (e) {
      console.error("Error fetching QR", e);
      return null;
    }
  },

  /**
   * Checks session connection status
   */
  async checkStatus(session: string, token?: string): Promise<StatusResponse> {
    try {
      const headers: any = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const url = `${BASE_URL}/${encodeURIComponent(session)}/check-connection-session`;
      
      const response = await fetch(url, {
        headers,
        cache: 'no-store'
      });
      
      if (response.status === 401) {
         return { status: 'UNAUTHORIZED', session };
      }

      if (!response.ok) {
        return { status: 'DISCONNECTED', session };
      }

      const data = await response.json();
      // Normalize data
      const status = data.status || (data.response ? data.response.status : null) || 'UNKNOWN';
      return { status, session };
    } catch (e) {
      // Return a special status so UI knows it's a network error
      return { status: 'NETWORK_ERROR', session };
    }
  },

  /**
   * Takes a screenshot of the browser
   */
  async takeScreenshot(session: string, token?: string): Promise<string | null> {
    try {
      const headers: any = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const response = await fetch(`${BASE_URL}/${encodeURIComponent(session)}/take-screenshot`, {
        headers
      });
      if (!response.ok) return null;
      const blob = await response.blob();
      return URL.createObjectURL(blob);
    } catch (e) {
      return null;
    }
  },

  /**
   * Sends a text message
   */
  async sendMessage(session: string, payload: SendMessagePayload, token?: string): Promise<any> {
    try {
        const response = await fetch(`${BASE_URL}/${encodeURIComponent(session)}/send-message`, {
        method: 'POST',
        headers: getHeaders(token),
        body: JSON.stringify({
            phone: payload.phone,
            message: payload.message,
            isGroup: payload.isGroup || false
        }),
        });
        
        const data = await handleResponse(response);
        if (!response.ok) throw new Error(data.message || 'Failed to send message');
        return data;
    } catch (e) {
        return handleNetworkError(e);
    }
  },

  /**
   * Sends an image message
   */
  async sendImage(session: string, payload: SendImagePayload, token?: string): Promise<any> {
    try {
        const body = {
            phone: payload.phone,
            path: payload.path,
            caption: payload.caption || '',
            isGroup: payload.isGroup || false
        };
        const response = await fetch(`${BASE_URL}/${encodeURIComponent(session)}/send-image`, {
            method: 'POST',
            headers: getHeaders(token),
            body: JSON.stringify(body),
        });
        
        const data = await handleResponse(response);
        if (!response.ok) throw new Error(data.message || 'Failed to send image');
        return data;
    } catch (e) {
        return handleNetworkError(e);
    }
  },

  /**
   * Sends a Voice/Audio message (URL based)
   */
  async sendVoice(session: string, payload: SendVoicePayload, token?: string): Promise<any> {
    try {
        const body = {
            phone: payload.phone,
            url: payload.url, // WPPConnect expects 'url' for send-voice
            isGroup: payload.isGroup || false
        };
        const response = await fetch(`${BASE_URL}/${encodeURIComponent(session)}/send-voice`, {
            method: 'POST',
            headers: getHeaders(token),
            body: JSON.stringify(body),
        });
        
        const data = await handleResponse(response);
        if (!response.ok) throw new Error(data.message || 'Failed to send audio');
        return data;
    } catch (e) {
        return handleNetworkError(e);
    }
  },

  /**
   * Sends a File/Document message
   */
  async sendFile(session: string, payload: SendFilePayload, token?: string): Promise<any> {
    try {
        const body = {
            phone: payload.phone,
            path: payload.path, // URL to file
            filename: payload.filename || 'file',
            caption: payload.caption || '',
            isGroup: payload.isGroup || false
        };
        const response = await fetch(`${BASE_URL}/${encodeURIComponent(session)}/send-file`, {
            method: 'POST',
            headers: getHeaders(token),
            body: JSON.stringify(body),
        });
        
        const data = await handleResponse(response);
        if (!response.ok) throw new Error(data.message || 'Failed to send file');
        return data;
    } catch (e) {
        return handleNetworkError(e);
    }
  },

  /**
   * Forwards a message
   */
  async forwardMessage(session: string, payload: ForwardMessagePayload, token?: string): Promise<any> {
      try {
          const body = {
              phone: payload.phone,
              messageId: payload.messageId,
              isGroup: payload.isGroup || false
          };
          const response = await fetch(`${BASE_URL}/${encodeURIComponent(session)}/forward-messages`, {
              method: 'POST',
              headers: getHeaders(token),
              body: JSON.stringify(body),
          });
          const data = await handleResponse(response);
          if (!response.ok) throw new Error(data.message || 'Failed to forward message');
          return data;
      } catch (e) {
          return handleNetworkError(e);
      }
  },

  /**
   * Sends 'Seen' status (Mark as Read)
   */
  async sendSeen(session: string, payload: SendSeenPayload, token?: string): Promise<any> {
      try {
          const body = {
              phone: payload.phone
          };
          const response = await fetch(`${BASE_URL}/${encodeURIComponent(session)}/send-seen`, {
              method: 'POST',
              headers: getHeaders(token),
              body: JSON.stringify(body),
          });
          const data = await handleResponse(response);
          if (!response.ok) throw new Error(data.message || 'Failed to send seen status');
          return data;
      } catch (e) {
          return handleNetworkError(e);
      }
  },

  /**
   * Fetches chat history/messages
   */
  async getChatMessages(session: string, phone: string, token?: string): Promise<ChatMessage[]> {
      try {
          const url = `${BASE_URL}/${encodeURIComponent(session)}/all-messages-in-chat/${phone}`;
          const response = await fetch(url, { headers: getHeaders(token) });
          
          const data = await handleResponse(response);
          if (!response.ok) throw new Error(data.message || 'Failed to fetch messages');
          
          // API returns { status: 'success', response: [...] }
          return Array.isArray(data.response) ? data.response : [];
      } catch (e) {
          return handleNetworkError(e);
      }
  },

  /**
   * Closes the session (Browser Close)
   */
  async closeSession(session: string, token?: string): Promise<any> {
    try {
        const response = await fetch(`${BASE_URL}/${encodeURIComponent(session)}/close-session`, {
        method: 'POST',
        headers: getHeaders(token),
        });
        return handleResponse(response);
    } catch (e) { return handleNetworkError(e); }
  },

  /**
   * Logouts the session (WhatsApp Logout)
   */
  async logoutSession(session: string, token?: string): Promise<any> {
    try {
        const response = await fetch(`${BASE_URL}/${encodeURIComponent(session)}/logout-session`, {
        method: 'POST',
        headers: getHeaders(token),
        });
        return handleResponse(response);
    } catch (e) { return handleNetworkError(e); }
  },

  /**
   * Deletes session data (Robust Retry Mechanism)
   */
  async deleteSession(session: string, secretKey: string, token?: string, onStatusUpdate?: (status: string) => void): Promise<any> {
     try {
         console.log(`Starting robust deletion for ${session}...`);
         
         // 1. Try Logout/Close (Best effort)
         if (token) {
             if (onStatusUpdate) onStatusUpdate('CLOSING...');
             // Run close in parallel with a short timeout so we don't hang forever
             const closePromise = this.closeSession(session, token);
             const timeoutPromise = new Promise(r => setTimeout(r, 2000)); // Max 2s for close
             await Promise.race([closePromise, timeoutPromise]);
         }

         // 2. Retry Loop for Clear Data
         const encSession = encodeURIComponent(session.trim());
         const encKey = encodeURIComponent(secretKey.trim());
         const url = `${BASE_URL}/${encSession}/${encKey}/clear-session-data`;

         let lastError;
         
         // Retry 3 times
         for (let attempt = 1; attempt <= 3; attempt++) {
             console.log(`Clear Data Attempt ${attempt}...`);
             if (onStatusUpdate) onStatusUpdate(`CLEARING (${attempt}/3)...`);
             
             // Backoff wait: 2s, 4s, 6s
             await new Promise(resolve => setTimeout(resolve, attempt * 2000));
             
             try {
                 const response = await fetch(url, { method: 'POST' });
                 const data = await handleResponse(response);
                 
                 // If status is true or response is success
                 if (data.status === true || data.status === 'success') {
                     return data;
                 }
                 
                 // If "not found", it means it's already deleted!
                 if (data.message && (data.message.includes('not found') || data.message.includes('no session'))) {
                     return { status: true };
                 }
             } catch (e: any) {
                 lastError = e;
                 // If 404/Not Found, consider it success
                 if (e.message && (e.message.includes('404') || e.message.includes('not found'))) {
                     return { status: true };
                 }
             }
         }
         
         // One final forceful check or throw
         throw lastError || new Error("Failed to clear session data after retries");
     } catch (e) { 
         return handleNetworkError(e); 
     }
  }
};