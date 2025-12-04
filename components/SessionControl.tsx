import React, { useEffect, useState } from 'react';
import { WppService } from '../services/wppService';
import { RefreshCw, Power, Image as ImageIcon, Trash2, Smartphone, AlertTriangle, QrCode, LogOut, ArrowLeft } from 'lucide-react';

interface Props {
  sessionConfig: { sessionName: string; secretKey: string; token: string };
  onClose: () => void;
}

export const SessionControl: React.FC<Props> = ({ sessionConfig, onClose }) => {
  const [status, setStatus] = useState<string>('UNKNOWN');
  const [rawStatus, setRawStatus] = useState<string>('');
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);

  const addLog = (msg: string) => setLogs(prev => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev]);

  const checkStatus = async () => {
    const res = await WppService.checkStatus(sessionConfig.sessionName, sessionConfig.token);
    
    setRawStatus(res.status || 'No Response');
    
    // Normalize status
    const normalizedStatus = (res.status || 'DISCONNECTED').toLowerCase();
    
    if (normalizedStatus !== status) {
        addLog(`Status changed: ${res.status}`);
    }
    
    setStatus(normalizedStatus);
    
    if (res.status === 'UNAUTHORIZED') {
        addLog('Error: Authentication failed. Token may be invalid.');
    }
    
    if (['qrcode', 'notlogged', 'unpaired'].includes(normalizedStatus)) {
        if (!qrCode) {
            fetchQr();
        }
    } else if (['connected', 'inchat', 'islogged', 'success'].includes(normalizedStatus)) {
        setQrCode(null);
    }
  };

  const fetchQr = async () => {
    addLog('Fetching QR Code...');
    const blobUrl = await WppService.getQrCode(sessionConfig.sessionName, sessionConfig.token);
    if (blobUrl) {
        setQrCode(blobUrl);
        addLog('QR Code received.');
    } else {
        addLog('QR Code not ready yet. Retrying...');
    }
  };

  const handleStart = async () => {
    setIsLoading(true);
    addLog('Sending Start Session command...');
    try {
      await WppService.startSession(sessionConfig.sessionName, sessionConfig.token);
      addLog('Start command sent.');
      setTimeout(checkStatus, 2000);
      setTimeout(fetchQr, 4000);
    } catch (error: any) {
      addLog(`Error starting: ${error.message}`);
    }
    setIsLoading(false);
  };

  const handleStop = async () => {
    if(!window.confirm("Close browser instance?")) return;
    setIsLoading(true);
    addLog('Closing session...');
    try {
      await WppService.closeSession(sessionConfig.sessionName, sessionConfig.token);
      addLog('Session closed.');
      setStatus('closed');
      setQrCode(null);
    } catch (error: any) {
      addLog(`Error closing: ${error.message}`);
    }
    setIsLoading(false);
  };

  const handleLogout = async () => {
    if(!window.confirm("Log out from WhatsApp? You will need to scan QR again.")) return;
    setIsLoading(true);
    addLog('Logging out...');
    try {
      await WppService.logoutSession(sessionConfig.sessionName, sessionConfig.token);
      addLog('Logged out successfully.');
      setStatus('notlogged');
    } catch (error: any) {
      addLog(`Error logging out: ${error.message}`);
    }
    setIsLoading(false);
  }

  // Polling for status
  useEffect(() => {
    addLog(`Session ${sessionConfig.sessionName} initialized.`);
    checkStatus();
    const interval = setInterval(checkStatus, 5000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionConfig.sessionName]);

  const isConnected = ['inchat', 'islogged', 'success', 'connected'].includes(status);
  const isQrScan = ['qrcode', 'notlogged', 'unpaired'].includes(status);

  return (
    <div className="bg-slate-800 rounded-2xl border border-slate-700 shadow-xl p-6 mb-6">
      <div className="flex justify-between items-start mb-6">
        <div className="flex items-center">
            <button onClick={onClose} className="mr-4 p-2 hover:bg-slate-700 rounded-lg text-slate-400 transition-colors">
                <ArrowLeft size={20} />
            </button>
            <div>
                <h2 className="text-xl font-bold text-slate-100">{sessionConfig.sessionName}</h2>
                <div className="flex items-center mt-1 space-x-2">
                    <span className="text-sm text-slate-500">Raw Status:</span>
                    <code className="text-xs bg-slate-900 px-2 py-0.5 rounded text-emerald-400 font-mono border border-slate-700">{rawStatus}</code>
                </div>
            </div>
        </div>
        <div className="flex items-center gap-2">
            <span className={`px-3 py-1 rounded-full text-xs font-bold border ${
                isConnected
                ? 'bg-emerald-900/30 text-emerald-400 border-emerald-800'
                : isQrScan
                ? 'bg-amber-900/30 text-amber-400 border-amber-800'
                : 'bg-slate-700 text-slate-400 border-slate-600'
            }`}>
                {status.toUpperCase()}
            </span>
            <button 
                onClick={() => { addLog('Manual Status Check'); checkStatus(); }} 
                className="p-2 text-slate-400 hover:text-emerald-500 transition-colors"
                title="Force Refresh Status"
            >
                <RefreshCw size={18} />
            </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Left Column: Controls & QR */}
        <div className="space-y-6">
            <div className="flex gap-2">
                <button 
                    onClick={handleStart}
                    disabled={isLoading || isConnected}
                    className="flex-1 flex items-center justify-center px-3 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-700 disabled:text-slate-500 disabled:cursor-not-allowed text-white rounded-lg transition-all text-sm font-medium shadow-lg shadow-emerald-900/20"
                >
                    <Power size={16} className="mr-2" />
                    Start
                </button>
                <button 
                    onClick={handleLogout}
                    disabled={isLoading || !isConnected}
                    className="flex-1 flex items-center justify-center px-3 py-2 bg-slate-800 border border-amber-900/50 text-amber-500 hover:bg-amber-900/10 disabled:bg-slate-800 disabled:text-slate-600 disabled:border-slate-700 rounded-lg transition-all text-sm font-medium"
                >
                    <LogOut size={16} className="mr-2" />
                    Logout
                </button>
                <button 
                    onClick={handleStop}
                    disabled={isLoading}
                    className="flex-1 flex items-center justify-center px-3 py-2 bg-slate-800 border border-red-900/50 text-red-500 hover:bg-red-900/10 disabled:bg-slate-800 disabled:text-slate-600 disabled:border-slate-700 rounded-lg transition-all text-sm font-medium"
                >
                    <Trash2 size={16} className="mr-2" />
                    Close
                </button>
            </div>

            {/* QR Area */}
            <div className="border-2 border-dashed border-slate-700 rounded-xl p-4 flex flex-col items-center justify-center min-h-[300px] bg-slate-900 relative">
                
                {status === 'unauthorized' && (
                    <div className="absolute inset-0 bg-slate-900/95 z-10 flex flex-col items-center justify-center text-center p-4">
                        <AlertTriangle className="text-red-500 w-10 h-10 mb-2" />
                        <p className="font-bold text-slate-200">Authorization Failed</p>
                        <p className="text-sm text-slate-500">Token invalid. Please regenerate.</p>
                    </div>
                )}
                
                {qrCode ? (
                    <div className="text-center relative bg-white p-4 rounded-lg">
                        <img src={qrCode} alt="QR Code" className="w-56 h-56 object-contain mx-auto" />
                        <p className="text-sm text-gray-800 mt-2 font-medium animate-pulse">Scan with WhatsApp</p>
                        <button 
                            onClick={fetchQr}
                            className="absolute top-2 right-2 p-2 bg-white rounded-full shadow hover:bg-emerald-50 text-emerald-600"
                            title="Refresh QR"
                        >
                            <RefreshCw size={14} />
                        </button>
                    </div>
                ) : isConnected ? (
                    <div className="text-center text-emerald-500">
                        <Smartphone size={64} className="mx-auto mb-4 opacity-50" />
                        <p className="font-medium text-lg">Connected</p>
                        <p className="text-sm opacity-75">Session Active</p>
                    </div>
                ) : (
                    <div className="text-center text-slate-600">
                        <ImageIcon size={48} className="mx-auto mb-2 opacity-30" />
                        <p>Waiting for QR Code...</p>
                        <p className="text-xs mt-2 text-slate-600 max-w-xs">
                           Click "Start". If status is "QRCODE" but no image appears, click Refresh below.
                        </p>
                        <button 
                            onClick={fetchQr} 
                            className="mt-4 flex items-center px-4 py-2 bg-slate-800 border border-slate-700 shadow-sm hover:bg-slate-700 text-slate-300 rounded-lg text-sm transition-colors"
                        >
                            <QrCode size={16} className="mr-2" />
                            Manual QR Refresh
                        </button>
                    </div>
                )}
            </div>
        </div>

        {/* Right Column: Logs */}
        <div className="bg-slate-950 rounded-xl p-4 text-xs font-mono text-emerald-500/80 overflow-hidden flex flex-col h-[400px] border border-slate-800">
            <div className="pb-2 border-b border-slate-800 text-slate-500 font-bold mb-2 flex justify-between">
                <span>SYSTEM LOGS</span>
                <span className="text-[10px] bg-slate-900 px-2 py-0.5 rounded text-emerald-500">LIVE</span>
            </div>
            <div className="flex-1 overflow-y-auto space-y-1 scrollbar-hide">
                {logs.length === 0 && <span className="text-slate-700 italic">No logs yet...</span>}
                {logs.map((log, idx) => (
                    <div key={idx} className="break-all border-b border-slate-900 pb-1">{log}</div>
                ))}
            </div>
        </div>
      </div>
    </div>
  );
};