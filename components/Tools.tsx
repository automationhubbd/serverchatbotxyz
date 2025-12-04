import React, { useState } from 'react';
import { WppService } from '../services/wppService';
import { Camera, Send, RefreshCw, AlertCircle, Image as ImageIcon, MessageSquare, History, User, Mic, FileText, Forward, Eye, Copy, Check } from 'lucide-react';
import { ChatMessage } from '../types';

interface Props {
  sessionName: string;
  token?: string;
}

export const Tools: React.FC<Props> = ({ sessionName, token }) => {
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const [loadingScreen, setLoadingScreen] = useState(false);
  
  // Tabs
  const [activeTool, setActiveTool] = useState<'text' | 'image' | 'audio' | 'file' | 'history' | 'forward' | 'seen'>('text');

  // Form State
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [caption, setCaption] = useState('');
  const [filename, setFilename] = useState('document.pdf');
  const [messageId, setMessageId] = useState('');
  
  // History State
  const [historyPhone, setHistoryPhone] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  
  const [sending, setSending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const takeScreenshot = async () => {
    if (!sessionName) return;
    setLoadingScreen(true);
    const url = await WppService.takeScreenshot(sessionName, token);
    setScreenshot(url);
    setLoadingScreen(false);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionName || !phone) return;
    
    setSending(true);
    try {
      if (activeTool === 'text') {
        if (!message) throw new Error("Message is required");
        await WppService.sendMessage(sessionName, { phone, message }, token);
        alert('Text message sent!');
        setMessage('');
      } else if (activeTool === 'image') {
        if (!mediaUrl) throw new Error("Image URL is required");
        await WppService.sendImage(sessionName, { phone, path: mediaUrl, caption }, token);
        alert('Image sent!');
        setMediaUrl('');
        setCaption('');
      } else if (activeTool === 'audio') {
        if (!mediaUrl) throw new Error("Audio URL is required");
        await WppService.sendVoice(sessionName, { phone, url: mediaUrl }, token);
        alert('Audio/PTT sent!');
        setMediaUrl('');
      } else if (activeTool === 'file') {
        if (!mediaUrl) throw new Error("File URL is required");
        await WppService.sendFile(sessionName, { phone, path: mediaUrl, filename, caption }, token);
        alert('File sent!');
        setMediaUrl('');
        setFilename('document.pdf');
      } else if (activeTool === 'forward') {
        if (!messageId) throw new Error("Message ID is required");
        await WppService.forwardMessage(sessionName, { phone, messageId }, token);
        alert('Message forwarded!');
        setMessageId('');
      } else if (activeTool === 'seen') {
        await WppService.sendSeen(sessionName, { phone }, token);
        alert('Marked as seen!');
      }
    } catch (error: any) {
      alert(`Failed to send: ${error.message}`);
    }
    setSending(false);
  };

  const fetchHistory = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!historyPhone) return;
      setLoadingHistory(true);
      try {
          const msgs = await WppService.getChatMessages(sessionName, historyPhone, token);
          setMessages(msgs);
      } catch (e: any) {
          alert("Failed to fetch history: " + e.message);
      }
      setLoadingHistory(false);
  };

  const copyId = (id: string) => {
      navigator.clipboard.writeText(id);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
  };

  if (!sessionName) {
      return (
          <div className="p-8 text-center bg-slate-800 rounded-xl shadow-lg border border-slate-700">
              <AlertCircle className="w-12 h-12 text-slate-500 mx-auto mb-3" />
              <h3 className="text-lg font-medium text-slate-200">No Session Selected</h3>
              <p className="text-slate-400 mt-2">Go to Dashboard and click the "Eye" icon <br/>on a session to activate tools for it.</p>
          </div>
      )
  }

  const renderTabButton = (id: 'text' | 'image' | 'audio' | 'file' | 'history' | 'forward' | 'seen', label: string, Icon: any) => (
      <button 
          onClick={() => setActiveTool(id)}
          className={`flex items-center pb-2 px-3 text-sm font-medium transition-colors relative whitespace-nowrap ${
              activeTool === id ? 'text-emerald-400' : 'text-slate-400 hover:text-slate-200'
          }`}
      >
          <Icon className="w-4 h-4 mr-2" />
          {label}
          {activeTool === id && <div className="absolute bottom-[-9px] left-0 w-full h-0.5 bg-emerald-500"></div>}
      </button>
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      
      {/* Screenshot Tool */}
      <div className="bg-slate-800 p-6 rounded-2xl shadow-lg border border-slate-700 h-fit">
        <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold text-slate-100 flex items-center">
                <Camera className="w-5 h-5 mr-2 text-emerald-500" />
                Live Screenshot
            </h3>
            <button 
                onClick={takeScreenshot}
                disabled={loadingScreen}
                className="p-2 text-slate-400 hover:text-emerald-400 hover:bg-slate-700 rounded-lg transition-all"
            >
                <RefreshCw size={20} className={loadingScreen ? 'animate-spin' : ''} />
            </button>
        </div>
        
        <div className="aspect-video bg-slate-900 rounded-xl overflow-hidden flex items-center justify-center border border-slate-700 relative">
            {screenshot ? (
                <img src={screenshot} alt="Screenshot" className="w-full h-full object-contain" />
            ) : (
                <div className="text-slate-500 text-sm">
                    {loadingScreen ? 'Capturing...' : 'Click refresh to take screenshot'}
                </div>
            )}
            
            {loadingScreen && (
                <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center">
                    <div className="w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                </div>
            )}
        </div>
        <p className="mt-4 text-xs text-slate-500 font-mono">Session: {sessionName}</p>
      </div>

      {/* Unified Sender & History Tool */}
      <div className="bg-slate-800 p-6 rounded-2xl shadow-lg border border-slate-700 flex flex-col h-[600px]">
        
        {/* Tool Tabs */}
        <div className="flex items-center gap-1 mb-6 border-b border-slate-700 pb-2 shrink-0 overflow-x-auto scrollbar-hide">
            {renderTabButton('text', 'Text', MessageSquare)}
            {renderTabButton('image', 'Image', ImageIcon)}
            {renderTabButton('audio', 'Audio', Mic)}
            {renderTabButton('file', 'File', FileText)}
            {renderTabButton('forward', 'Forward', Forward)}
            {renderTabButton('seen', 'Seen', Eye)}
            {renderTabButton('history', 'History', History)}
        </div>

        {activeTool === 'history' ? (
            <div className="flex flex-col h-full overflow-hidden">
                <form onSubmit={fetchHistory} className="flex gap-2 mb-4 shrink-0">
                    <input 
                        type="text" 
                        placeholder="Phone (e.g. 5511999999999)"
                        value={historyPhone}
                        onChange={(e) => setHistoryPhone(e.target.value)}
                        className="flex-1 px-4 py-2 bg-slate-900 rounded-lg border border-slate-700 text-slate-100 focus:ring-2 focus:ring-emerald-500 outline-none text-sm"
                        required
                    />
                    <button 
                        type="submit"
                        disabled={loadingHistory}
                        className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium shadow-lg"
                    >
                        {loadingHistory ? <RefreshCw className="animate-spin w-4 h-4" /> : 'Fetch'}
                    </button>
                </form>
                
                <div className="flex-1 bg-slate-950 rounded-xl border border-slate-800 p-4 overflow-y-auto space-y-3 custom-scrollbar">
                    {messages.length === 0 && !loadingHistory && (
                        <div className="text-center text-slate-600 mt-10">
                            <History className="w-10 h-10 mx-auto mb-2 opacity-50" />
                            <p className="text-sm">No messages loaded</p>
                        </div>
                    )}
                    
                    {messages.map((msg) => (
                        <div key={msg.id} className={`flex ${msg.fromMe ? 'justify-end' : 'justify-start'} group relative`}>
                            <div className={`max-w-[80%] rounded-lg p-3 text-sm relative ${
                                msg.fromMe 
                                ? 'bg-emerald-700/50 text-emerald-100 rounded-tr-none' 
                                : 'bg-slate-800 text-slate-300 rounded-tl-none'
                            }`}>
                                {!msg.fromMe && <div className="text-[10px] text-slate-500 mb-1 font-bold">{msg.from || 'User'}</div>}
                                
                                {msg.type === 'chat' && <div>{msg.body}</div>}
                                {msg.type === 'image' && (
                                    <div className="space-y-1">
                                        <div className="flex items-center text-xs opacity-70 mb-1">
                                            <ImageIcon className="w-3 h-3 mr-1" /> Image
                                        </div>
                                        {msg.caption && <div>{msg.caption}</div>}
                                    </div>
                                )}
                                {msg.type === 'ptt' && <div className="italic opacity-80 flex items-center"><Mic className="w-3 h-3 mr-1"/> Audio</div>}
                                {msg.type === 'document' && <div className="italic opacity-80 flex items-center"><FileText className="w-3 h-3 mr-1"/> Document</div>}
                                
                                <div className={`text-[10px] mt-1 text-right ${msg.fromMe ? 'text-emerald-300/50' : 'text-slate-500'}`}>
                                    {new Date(msg.t * 1000).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                </div>
                            </div>
                            
                            {/* Copy ID Action */}
                            <button 
                                onClick={() => copyId(msg.id)}
                                className="absolute top-0 -right-8 p-1.5 bg-slate-700 rounded-full opacity-0 group-hover:opacity-100 transition-opacity text-slate-300 hover:text-white"
                                title="Copy Message ID"
                            >
                                {copiedId === msg.id ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                            </button>
                        </div>
                    ))}
                </div>
            </div>
        ) : (
            <form onSubmit={handleSend} className="space-y-4">
                <div>
                    <label className="block text-sm font-medium text-slate-300 mb-1">Phone Number</label>
                    <input 
                        type="text" 
                        placeholder="e.g., 5511999999999"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full px-4 py-2 bg-slate-900 rounded-lg border border-slate-700 text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all outline-none"
                        required
                    />
                    <p className="text-xs text-slate-500 mt-1">Include country code, no symbols.</p>
                </div>

                {activeTool === 'text' && (
                    <div>
                        <label className="block text-sm font-medium text-slate-300 mb-1">Message</label>
                        <textarea 
                            rows={4}
                            placeholder="Type your test message..."
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            className="w-full px-4 py-2 bg-slate-900 rounded-lg border border-slate-700 text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all outline-none resize-none"
                            required
                        ></textarea>
                    </div>
                )}

                {activeTool === 'forward' && (
                    <div>
                         <label className="block text-sm font-medium text-slate-300 mb-1">Message ID</label>
                         <input 
                            type="text" 
                            placeholder="true_551199..._ID"
                            value={messageId}
                            onChange={(e) => setMessageId(e.target.value)}
                            className="w-full px-4 py-2 bg-slate-900 rounded-lg border border-slate-700 text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all outline-none"
                            required
                        />
                         <p className="text-xs text-slate-500 mt-1">Get this ID from the History tab.</p>
                    </div>
                )}
                
                {activeTool === 'seen' && (
                     <div className="bg-slate-900/50 p-4 rounded-lg border border-slate-700 text-sm text-slate-400">
                         <p className="flex items-center"><Eye className="w-4 h-4 mr-2" /> This will mark the chat with the phone number above as <strong>Read</strong> (Blue Ticks).</p>
                     </div>
                )}

                {(activeTool === 'image' || activeTool === 'audio' || activeTool === 'file') && (
                    <div>
                        <label className="block text-sm font-medium text-slate-300 mb-1">
                            {activeTool === 'audio' ? 'Audio URL (MP3/OGG)' : activeTool === 'file' ? 'File URL' : 'Image URL / Base64'}
                        </label>
                        <input 
                            type="text" 
                            placeholder={activeTool === 'audio' ? 'https://example.com/voice.mp3' : 'https://example.com/file.pdf'}
                            value={mediaUrl}
                            onChange={(e) => setMediaUrl(e.target.value)}
                            className="w-full px-4 py-2 bg-slate-900 rounded-lg border border-slate-700 text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all outline-none"
                            required
                        />
                    </div>
                )}
                
                {activeTool === 'file' && (
                    <div>
                         <label className="block text-sm font-medium text-slate-300 mb-1">Filename</label>
                         <input 
                            type="text" 
                            placeholder="document.pdf"
                            value={filename}
                            onChange={(e) => setFilename(e.target.value)}
                            className="w-full px-4 py-2 bg-slate-900 rounded-lg border border-slate-700 text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all outline-none"
                        />
                    </div>
                )}

                {(activeTool === 'image' || activeTool === 'file') && (
                    <div>
                        <label className="block text-sm font-medium text-slate-300 mb-1">Caption (Optional)</label>
                        <input 
                            type="text" 
                            placeholder="Caption..."
                            value={caption}
                            onChange={(e) => setCaption(e.target.value)}
                            className="w-full px-4 py-2 bg-slate-900 rounded-lg border border-slate-700 text-slate-100 focus:ring-2 focus:ring-emerald-500 focus:border-transparent transition-all outline-none"
                        />
                    </div>
                )}

                <button 
                    type="submit"
                    disabled={sending}
                    className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-lg transition-colors flex items-center justify-center disabled:opacity-70 disabled:cursor-not-allowed shadow-lg shadow-emerald-900/20"
                >
                    {sending ? 'Sending...' : `Send ${activeTool.charAt(0).toUpperCase() + activeTool.slice(1)}`}
                </button>
            </form>
        )}
      </div>

    </div>
  );
};