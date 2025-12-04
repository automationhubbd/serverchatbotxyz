import React, { useState, useEffect } from 'react';
import { Sidebar } from './components/Sidebar';
import { SessionControl } from './components/SessionControl';
import { SessionList } from './components/SessionList';
import { Tools } from './components/Tools';
import { WppService, setServerUrl } from './services/wppService';
import { Server, Save, Lock, LayoutGrid, Loader2, Webhook, Unlock } from 'lucide-react';

export default function App() {
  const [currentTab, setCurrentTab] = useState('dashboard');
  
  // App Config - Default Server URL Locked
  const DEFAULT_SERVER = 'http://localhost:21465';
  const [serverUrl, setServerUrlState] = useState(DEFAULT_SERVER);
  const [secretKey, setSecretKey] = useState('THISISMYSECURETOKEN');
  const [isConfigured, setIsConfigured] = useState(false);

  // Session State
  const [activeSession, setActiveSession] = useState<{name: string, token: string} | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newSessionName, setNewSessionName] = useState('');
  const [newWebhookUrl, setNewWebhookUrl] = useState('');

  // Update service URL on mount
  useEffect(() => {
    setServerUrl(DEFAULT_SERVER);
  }, []);

  const handleConfigure = (e: React.FormEvent) => {
      e.preventDefault();
      // Update global service URL when logging in
      setServerUrl(serverUrl);
      if(secretKey) setIsConfigured(true);
  };

  const handleSelectSession = async (name: string) => {
      // Trick: Auto-generate token when selecting a session to manage it
      try {
          const res = await WppService.generateToken(name, secretKey);
          setActiveSession({ name, token: res.token });
          setCurrentTab('dashboard'); // Ensure we are on dashboard tab
      } catch (e: any) {
          alert("Could not auth session: " + e.message);
      }
  };

  const handleCreateNew = async (e: React.FormEvent) => {
      e.preventDefault();
      
      // Sanitize Session Name (Spaces to hyphens, trim)
      const safeName = newSessionName.trim().replace(/\s+/g, '-');
      if(!safeName) return;

      setIsCreating(true);
      try {
          const res = await WppService.generateToken(safeName, secretKey);
          
          // Clean Webhook URL (Send undefined if empty)
          const finalWebhook = newWebhookUrl.trim() || undefined;

          // Attempt to start session
          try {
              await WppService.startSession(safeName, res.token, { 
                webhook: finalWebhook,
                events: ['onMessage', 'onAck'], // Default events
                waitQrCode: true
              });
          } catch (startError: any) {
              // If session is already running/starting, we just log it but don't stop the user from entering dashboard
              console.warn("Session created/authed, but start warning:", startError);
          }
          
          setShowCreateModal(false);
          setNewSessionName('');
          setNewWebhookUrl('');
          
          // Auto open dashboard
          setActiveSession({ name: safeName, token: res.token });
      } catch (e: any) {
          alert("Create failed: " + e.message);
      }
      setIsCreating(false);
  };

  // Login Screen
  if (!isConfigured) {
      return (
          <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
              <div className="bg-slate-900 p-8 rounded-2xl shadow-2xl border border-slate-800 w-full max-w-md">
                  <div className="text-center mb-8">
                      <div className="w-12 h-12 bg-emerald-600 rounded-xl mx-auto flex items-center justify-center mb-4 shadow-lg shadow-emerald-500/20">
                          <LayoutGrid className="text-white w-6 h-6" />
                      </div>
                      <h1 className="text-2xl font-bold text-slate-100">Automation Hub BD</h1>
                      <p className="text-slate-500 mt-2">WPPConnect Server Control Panel</p>
                  </div>
                  
                  <form onSubmit={handleConfigure} className="space-y-4">
                      <div>
                          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Server URL</label>
                          <div className="relative">
                              <Server className="absolute left-3 top-2.5 text-slate-500 w-5 h-5" />
                              <input 
                                type="text" 
                                value={serverUrl} 
                                onChange={(e) => setServerUrlState(e.target.value)}
                                className="w-full pl-10 pr-4 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition-all"
                                placeholder="http://localhost:21465"
                              />
                          </div>
                      </div>
                      <div>
                          <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Global Secret Key</label>
                          <div className="relative">
                              <Lock className="absolute left-3 top-2.5 text-slate-500 w-5 h-5" />
                              <input 
                                type="password" 
                                value={secretKey} 
                                onChange={e => setSecretKey(e.target.value)}
                                className="w-full pl-10 pr-4 py-2 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:ring-2 focus:ring-emerald-500 focus:border-transparent outline-none transition-all"
                                placeholder="Enter your server secret key"
                              />
                          </div>
                      </div>
                      <button type="submit" className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-all shadow-lg shadow-emerald-900/20 mt-4">
                          Login to Dashboard
                      </button>
                  </form>
              </div>
          </div>
      );
  }

  return (
    <div className="min-h-screen bg-slate-950 flex font-sans text-slate-200">
      <Sidebar currentTab={currentTab} setTab={setCurrentTab} serverUrl={serverUrl} />

      <main className="ml-64 flex-1 p-8">
        <header className="flex justify-between items-center mb-8">
            <div>
                <h1 className="text-2xl font-bold text-slate-100">
                    {currentTab === 'dashboard' ? 'Automation Hub BD' : 'Tools & Debug'}
                </h1>
                <p className="text-slate-500 mt-1">Manage your WhatsApp instances</p>
            </div>
            
            {activeSession && (
                <div className="bg-slate-900 px-4 py-2 rounded-lg border border-slate-800 flex items-center shadow-sm">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 mr-2 animate-pulse"></div>
                    <span className="text-sm font-medium text-slate-300">Active: <span className="text-white">{activeSession.name}</span></span>
                </div>
            )}
        </header>

        {currentTab === 'dashboard' && (
            <>
                {activeSession ? (
                    <SessionControl 
                        sessionConfig={{ 
                            sessionName: activeSession.name, 
                            secretKey: secretKey, // Pass global key
                            token: activeSession.token
                        }} 
                        onClose={() => setActiveSession(null)}
                    />
                ) : (
                    <SessionList 
                        secretKey={secretKey}
                        onSelectSession={handleSelectSession}
                        onNewSession={() => setShowCreateModal(true)}
                    />
                )}
            </>
        )}

        {currentTab === 'tools' && (
            <Tools 
                sessionName={activeSession?.name || ''} 
                token={activeSession?.token}
            />
        )}
      </main>

      {/* Create Modal */}
      {showCreateModal && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
              <div className="bg-slate-900 rounded-2xl border border-slate-800 shadow-2xl p-6 w-full max-w-sm">
                  <h3 className="text-xl font-bold text-white mb-4">Start New Session</h3>
                  <form onSubmit={handleCreateNew}>
                      <div className="mb-4">
                          <label className="block text-sm text-slate-400 mb-1">Session Name</label>
                          <input 
                             type="text" 
                             value={newSessionName}
                             onChange={e => setNewSessionName(e.target.value)}
                             placeholder="marketing-bot-1"
                             className="w-full px-4 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white focus:ring-2 focus:ring-emerald-500 outline-none"
                             autoFocus
                             required
                          />
                          <p className="text-[10px] text-slate-500 mt-1">Spaces will be replaced with hyphens</p>
                      </div>
                      
                      <div className="mb-6">
                          <label className="block text-sm text-slate-400 mb-1 flex items-center">
                              <Webhook className="w-3 h-3 mr-1" />
                              Default Webhook (Optional)
                          </label>
                          <input 
                             type="url" 
                             value={newWebhookUrl}
                             onChange={e => setNewWebhookUrl(e.target.value)}
                             placeholder="https://your-api.com/webhook"
                             className="w-full px-4 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white focus:ring-2 focus:ring-emerald-500 outline-none text-sm"
                          />
                      </div>

                      <div className="flex gap-3">
                          <button 
                            type="button" 
                            onClick={() => setShowCreateModal(false)}
                            className="flex-1 py-2 text-slate-400 hover:text-white transition-colors"
                          >
                              Cancel
                          </button>
                          <button 
                            type="submit"
                            disabled={isCreating}
                            className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-medium flex items-center justify-center shadow-lg shadow-emerald-900/20"
                          >
                              {isCreating ? <Loader2 className="animate-spin" /> : 'Create'}
                          </button>
                      </div>
                  </form>
              </div>
          </div>
      )}
    </div>
  );
}