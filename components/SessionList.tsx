import React, { useEffect, useState } from 'react';
import { Play, Square, Eye, RefreshCw, Trash2, Plus, X, CheckSquare, Square as SquareIcon, Loader2, Webhook, Settings2, Info, KeyRound } from 'lucide-react';
import { WppService } from '../services/wppService';
import { WppSession, StartSessionConfig } from '../types';

interface Props {
  secretKey: string;
  onSelectSession: (name: string) => void;
  onNewSession: () => void;
}

// Full list of events users might want
const AVAILABLE_EVENTS = [
    'onMessage',
    'onAck',
    'onPresenceChanged',
    'onGroupParticipantsChanged',
    'onNotification',
    'onPollResponse',
    'onRevoked',
    'onStatus',
    'onLabelUpdated'
];

export const SessionList: React.FC<Props> = ({ secretKey, onSelectSession, onNewSession }) => {
  const [sessions, setSessions] = useState<WppSession[]>([]);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState<string | null>(null);
  const [deleteStatus, setDeleteStatus] = useState<string>('');

  // Start Config Modal State
  const [startModalSession, setStartModalSession] = useState<string | null>(null);
  const [webhookUrl, setWebhookUrl] = useState('');
  
  // DEFAULT EVENTS: onMessage covers text, audio, image, reply. onAck covers message status (ID updates).
  // This matches the "Messenger Style" request.
  const [selectedEvents, setSelectedEvents] = useState<string[]>(['onMessage', 'onAck']);
  
  // Messenger Style Configuration
  // downloadMedia: false (sends links/metadata)
  // autoDownload: false (prevents internal download/base64 conversion)
  const [useBase64, setUseBase64] = useState(false);

  const fetchSessions = async () => {
    // Only show full loading spinner on initial load, background refresh otherwise
    if (sessions.length === 0) setLoading(true);
    
    const list = await WppService.getAllSessions(secretKey);
    const formatted: WppSession[] = list.map(item => {
        if (typeof item === 'string') return { session: item, status: 'UNKNOWN' };
        return item as WppSession;
    });
    setSessions(formatted);
    setLoading(false);
    
    formatted.forEach(s => checkSingleStatus(s.session));
  };

  const checkSingleStatus = async (sessionName: string) => {
    try {
        const res = await WppService.checkStatus(sessionName);
        if (res.status !== 'UNAUTHORIZED') {
            updateStatus(sessionName, res.status);
        } else {
            updateStatus(sessionName, 'AUTH_REQUIRED');
        }
    } catch(e) {
        // ignore
    }
  };

  const updateStatus = (name: string, status: string) => {
      setSessions(prev => prev.map(s => s.session === name ? { ...s, status } : s));
  };

  useEffect(() => {
    fetchSessions();
    const interval = setInterval(fetchSessions, 10000); 
    return () => clearInterval(interval);
  }, [secretKey]);

  // Open the Start Config Modal
  const openStartModal = (name: string) => {
      setStartModalSession(name);
      // Reset defaults when opening new modal to ensure consistency
      setWebhookUrl('');
      // Force "Messenger Style" defaults every time: Messages, Replies, Media (as URL), and Acks (ID status)
      setSelectedEvents(['onMessage', 'onAck']); 
      setUseBase64(false); // Default to Link Mode
  };

  const handleStartSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!startModalSession) return;
      
      const config: StartSessionConfig = {
          webhook: webhookUrl.trim() || undefined,
          events: selectedEvents,
          // If useBase64 is true: downloadMedia=true, autoDownload=true
          // If useBase64 is false: downloadMedia=false, autoDownload=false (Link Mode)
          downloadMedia: useBase64,
          autoDownload: useBase64,
          waitQrCode: true
      };

      setStartModalSession(null); // Close modal
      setProcessing(startModalSession);

      try {
          const t = await WppService.generateToken(startModalSession, secretKey);
          await WppService.startSession(startModalSession, t.token, config);
          updateStatus(startModalSession, 'STARTING');
      } catch (e: any) {
          alert("Failed to start: " + e.message);
      }
      setProcessing(null);
  };

  const toggleEvent = (evt: string) => {
      setSelectedEvents(prev => 
          prev.includes(evt) ? prev.filter(e => e !== evt) : [...prev, evt]
      );
  };

  const handleStop = async (name: string) => {
      if(!confirm(`Stop session ${name}?`)) return;
      setProcessing(name);
      try {
          const t = await WppService.generateToken(name, secretKey);
          await WppService.closeSession(name, t.token);
          updateStatus(name, 'CLOSED');
      } catch (e) {}
      setProcessing(null);
  };

  const handleDelete = async (name: string) => {
      const confirmMsg = `Force Delete '${name}'?\n\nThis will attempt to force-close and wipe the folder.\nProcessing may take up to 15 seconds.`;
      if(!confirm(confirmMsg)) return;
      
      setProcessing(name);
      setDeleteStatus('INIT...');
      updateStatus(name, 'DELETING...');
      
      try {
          // We try to get a token, but if it fails, we proceed anyway as deleteSession handles it
          let token = undefined;
          try {
             const t = await WppService.generateToken(name, secretKey);
             token = t.token;
          } catch(e) {}

          await WppService.deleteSession(name, secretKey, token, (status) => {
              setDeleteStatus(status);
              updateStatus(name, status);
          });
          
          // Optimistic update - remove from list immediately
          setSessions(prev => prev.filter(s => s.session !== name));
      } catch(e: any) { 
          alert("Delete failed: " + e.message + "\n\nServer file lock might still be active. Try again in 10 seconds."); 
          updateStatus(name, 'FAILED');
      }
      setProcessing(null);
      setDeleteStatus('');
  };

  const copyToClipboard = (text: string) => {
      navigator.clipboard.writeText(text);
      alert("Copied to clipboard!");
  };

  return (
    <div className="space-y-6">
        <div className="flex justify-between items-center">
            <h2 className="text-xl font-bold text-slate-100 flex items-center">
                <Settings2 className="w-6 h-6 mr-2 text-emerald-500" />
                Session Manager
            </h2>
            <div className="flex gap-2">
                <button onClick={fetchSessions} className="p-2 text-slate-400 hover:text-emerald-400 bg-slate-800 rounded-lg border border-slate-700">
                    <RefreshCw size={18} />
                </button>
                <button 
                    onClick={onNewSession}
                    className="flex items-center px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-medium shadow-lg shadow-emerald-900/20"
                >
                    <Plus size={16} className="mr-2" />
                    New Session
                </button>
            </div>
        </div>

        <div className="bg-slate-800 rounded-xl border border-slate-700 shadow-xl overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-400">
                    <thead className="bg-slate-900/50 text-slate-200 uppercase font-semibold text-xs">
                        <tr>
                            <th className="px-6 py-4">Session Name</th>
                            <th className="px-6 py-4">Status</th>
                            <th className="px-6 py-4">Server</th>
                            <th className="px-6 py-4 text-right">Controls</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700">
                        {sessions.length === 0 && !loading && (
                            <tr>
                                <td colSpan={4} className="px-6 py-12 text-center">
                                    <div className="flex flex-col items-center justify-center opacity-50">
                                        <Webhook className="w-12 h-12 mb-3 text-slate-500" />
                                        <p className="text-slate-400 font-medium">No active sessions</p>
                                        <p className="text-xs text-slate-600 mt-1">Create a new session to get started</p>
                                    </div>
                                </td>
                            </tr>
                        )}
                        {sessions.map((s) => {
                            const isWorking = processing === s.session;
                            const status = (s.status || 'unknown').toLowerCase();
                            const isConnected = ['inchat', 'islogged', 'success', 'connected'].includes(status);
                            
                            return (
                                <tr key={s.session} className="hover:bg-slate-700/30 transition-colors">
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-2">
                                            <span className="font-bold text-slate-200">{s.session}</span>
                                            <button 
                                                onClick={() => copyToClipboard(s.session)}
                                                className="text-slate-600 hover:text-emerald-400 transition-colors"
                                                title="Copy Name"
                                            >
                                                <KeyRound size={12} />
                                            </button>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold border ${
                                            isConnected ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                                            status === 'qrcode' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                                            'bg-slate-700/50 text-slate-400 border-slate-600'
                                        }`}>
                                            {isWorking ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : <div className={`w-2 h-2 rounded-full mr-2 ${isConnected ? 'bg-emerald-500' : 'bg-slate-500'}`}></div>}
                                            {isWorking ? (deleteStatus || 'PROCESSING') : status.toUpperCase()}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4 text-xs font-mono">
                                        AUTOMATION HUB BD
                                    </td>
                                    <td className="px-6 py-4 text-right">
                                        <div className="flex items-center justify-end gap-2">
                                            <button 
                                                onClick={() => onSelectSession(s.session)}
                                                className="p-2 bg-slate-700 hover:bg-emerald-600 hover:text-white rounded-lg text-emerald-500 transition-all border border-slate-600 hover:border-emerald-500"
                                                title="Open Dashboard"
                                            >
                                                <Eye size={16} />
                                            </button>
                                            
                                            <div className="w-px h-6 bg-slate-700 mx-1"></div>
                                            
                                            <button 
                                                onClick={() => openStartModal(s.session)}
                                                className="p-2 hover:bg-emerald-500/20 text-slate-400 hover:text-emerald-400 rounded-lg transition-colors"
                                                title="Start Session"
                                                disabled={!!processing}
                                            >
                                                <Play size={16} />
                                            </button>
                                            <button 
                                                onClick={() => handleStop(s.session)}
                                                className="p-2 hover:bg-amber-500/20 text-slate-400 hover:text-amber-400 rounded-lg transition-colors"
                                                title="Stop Session"
                                                disabled={!!processing}
                                            >
                                                <Square size={16} />
                                            </button>
                                            <button 
                                                onClick={() => handleDelete(s.session)}
                                                className="p-2 hover:bg-red-500/20 text-slate-400 hover:text-red-400 rounded-lg transition-colors group"
                                                title="Force Delete Session"
                                                disabled={!!processing}
                                            >
                                                <Trash2 size={16} className="group-hover:stroke-2" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>

        {/* START SESSION CONFIG MODAL */}
        {startModalSession && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-200">
                <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh]">
                    <div className="flex justify-between items-center p-6 border-b border-slate-800">
                        <div>
                            <h3 className="text-xl font-bold text-white">Start Configuration</h3>
                            <p className="text-sm text-slate-400">Configure webhook & events for <span className="text-emerald-400">{startModalSession}</span></p>
                        </div>
                        <button onClick={() => setStartModalSession(null)} className="text-slate-500 hover:text-white transition-colors">
                            <X size={24} />
                        </button>
                    </div>
                    
                    <form onSubmit={handleStartSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
                        
                        {/* Webhook URL */}
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Webhook URL</label>
                            <div className="relative">
                                <Webhook className="absolute left-3 top-3 text-slate-500 w-4 h-4" />
                                <input 
                                    type="url" 
                                    value={webhookUrl}
                                    onChange={e => setWebhookUrl(e.target.value)}
                                    placeholder="https://your-api.com/webhook-receiver"
                                    className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition-all text-sm"
                                />
                            </div>
                        </div>

                        {/* Events Selection */}
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Select Events</label>
                                <span className="text-[10px] text-emerald-500 flex items-center">
                                    <Info className="w-3 h-3 mr-1" />
                                    Default: Message + Ack covers everything
                                </span>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                {AVAILABLE_EVENTS.map(evt => {
                                    const isSelected = selectedEvents.includes(evt);
                                    return (
                                        <button
                                            key={evt}
                                            type="button"
                                            onClick={() => toggleEvent(evt)}
                                            className={`flex items-center px-3 py-2 rounded-lg border text-sm transition-all ${
                                                isSelected 
                                                ? 'bg-emerald-900/30 border-emerald-500/50 text-emerald-400' 
                                                : 'bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600'
                                            }`}
                                        >
                                            {isSelected ? <CheckSquare size={16} className="mr-2" /> : <SquareIcon size={16} className="mr-2" />}
                                            {evt}
                                        </button>
                                    )
                                })}
                            </div>
                            <p className="text-[10px] text-slate-500 italic">
                                Note: "onMessage" handles Text, Images, Audio, and Replies. "onAck" handles Message IDs (Status updates).
                            </p>
                        </div>

                        {/* Incoming Media Handling - UPDATED UI */}
                        <div className="space-y-3">
                            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">Incoming Media Handling</label>
                            <div className="grid grid-cols-2 gap-3">
                                <button
                                    type="button"
                                    onClick={() => setUseBase64(false)}
                                    className={`p-3 rounded-xl border text-left transition-all ${!useBase64 ? 'bg-emerald-900/30 border-emerald-500 ring-1 ring-emerald-500' : 'bg-slate-800 border-slate-700 hover:border-slate-600'}`}
                                >
                                    <div className="font-bold text-slate-200 text-sm mb-1 flex items-center">
                                        Messenger Compatible
                                        <span className="ml-2 text-[10px] bg-emerald-600 text-white px-1.5 rounded">Links</span>
                                    </div>
                                    <div className="text-[10px] text-slate-400 leading-relaxed">
                                        Sends media as URL/Metadata. 
                                        <br/>
                                        <span className="text-emerald-400">autoDownload: false</span>
                                    </div>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setUseBase64(true)}
                                    className={`p-3 rounded-xl border text-left transition-all ${useBase64 ? 'bg-emerald-900/30 border-emerald-500 ring-1 ring-emerald-500' : 'bg-slate-800 border-slate-700 hover:border-slate-600'}`}
                                >
                                    <div className="font-bold text-slate-200 text-sm mb-1">Embed Base64</div>
                                    <div className="text-[10px] text-slate-400 leading-relaxed">
                                        Downloads media and sends full binary.
                                        <br/>
                                        <span className="text-amber-400">autoDownload: true</span>
                                    </div>
                                </button>
                            </div>
                        </div>

                    </form>

                    <div className="p-6 border-t border-slate-800 flex gap-3 bg-slate-900/50 rounded-b-2xl">
                        <button 
                            type="button" 
                            onClick={() => setStartModalSession(null)}
                            className="flex-1 py-2.5 text-slate-400 hover:text-white font-medium transition-colors"
                        >
                            Cancel
                        </button>
                        <button 
                            onClick={handleStartSubmit}
                            className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-bold flex items-center justify-center shadow-lg shadow-emerald-900/20"
                        >
                            <Play size={18} className="mr-2 fill-current" />
                            Start Session
                        </button>
                    </div>
                </div>
            </div>
        )}
    </div>
  );
}