import React from 'react';
import { LayoutDashboard, MessageSquare, Smartphone, Activity } from 'lucide-react';

interface SidebarProps {
  currentTab: string;
  setTab: (tab: string) => void;
  serverUrl: string;
}

export const Sidebar: React.FC<SidebarProps> = ({ currentTab, setTab, serverUrl }) => {
  const menuItems = [
    { id: 'dashboard', label: 'Automation Hub', icon: LayoutDashboard },
    { id: 'tools', label: 'Tools & Debug', icon: Smartphone },
  ];
  
  // Clean URL for display
  const displayUrl = serverUrl.replace('http://', '').replace('https://', '');

  return (
    <div className="w-64 bg-slate-900 h-screen border-r border-slate-800 flex flex-col fixed left-0 top-0 z-10">
      <div className="h-16 flex items-center px-6 border-b border-slate-800 bg-slate-950/50">
        <div className="h-8 w-8 bg-emerald-600 rounded-lg flex items-center justify-center mr-3 shadow-lg shadow-emerald-500/20">
          <MessageSquare className="text-white w-5 h-5" />
        </div>
        <div className="flex flex-col">
            <span className="font-bold text-slate-100 text-base leading-none">Automation</span>
            <span className="text-xs text-emerald-500 font-bold tracking-widest">HUB BD</span>
        </div>
      </div>

      <nav className="flex-1 p-4 space-y-2 mt-2">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const active = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`w-full flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-all duration-200 group ${
                active
                  ? 'bg-gradient-to-r from-emerald-900/40 to-slate-800 text-emerald-400 border border-slate-700/50 shadow-sm'
                  : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
              }`}
            >
              <Icon className={`w-5 h-5 mr-3 transition-colors ${active ? 'text-emerald-400' : 'text-slate-500 group-hover:text-slate-300'}`} />
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800 bg-slate-950/30">
        <div className="flex items-center px-4 py-3 text-xs text-slate-400 bg-slate-900/80 rounded-lg border border-slate-800">
          <Activity className="w-4 h-4 mr-2 text-emerald-500" />
          <div className="truncate font-mono opacity-80" title={displayUrl}>{displayUrl}</div>
        </div>
      </div>
    </div>
  );
};