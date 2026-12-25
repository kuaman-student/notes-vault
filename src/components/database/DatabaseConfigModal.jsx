import React, { useState } from 'react';
import { useNotes } from '../../context/NotesContext';
import { useSecurity } from '../../context/SecurityContext';
import { StorageService } from '../../services/storageService';
import { Database, Cloud, HardDrive, Download, RefreshCw, X, Check, ShieldCheck, AlertTriangle } from 'lucide-react';

export default function DatabaseConfigModal({ isOpen, onClose }) {
  const { notes, folders, exportAllJSON, clearAllNotes, clearLocalBrowserCache, syncCloudData } = useNotes();
  const { isUnlocked, requireAuth } = useSecurity();
  const [activeTab, setActiveTab] = useState('storage'); // 'storage' | 'cloud' | 'backup'
  const [settings, setSettings] = useState(() => StorageService.getSettings());
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  if (!isOpen) return null;

  const handleSaveSettings = () => {
    requireAuth(() => {
      StorageService.saveSettings(settings);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    });
  };

  const handleRefreshLocalCache = async () => {
    setIsRefreshing(true);
    try {
      await clearLocalBrowserCache();
      onClose();
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleWipeAllCloudAndLocal = () => {
    requireAuth(async () => {
      if (
        confirm(
          'DANGER: This will permanently delete ALL notes and folders from Firebase Cloud AND your device. Continue?'
        )
      ) {
        await clearAllNotes();
        onClose();
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-md">
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-5 sm:p-8 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center space-x-2.5">
            <Database className="w-5 h-5 text-teal-500" />
            <h3 className="font-bold text-slate-900 dark:text-white text-base sm:text-lg">
              Database & Storage Telemetry
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center space-x-2 my-4 border-b border-slate-200 dark:border-slate-800 pb-3 text-xs font-semibold overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('storage')}
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-xl transition shrink-0 ${
              activeTab === 'storage'
                ? 'bg-teal-500/15 text-teal-600 dark:text-teal-400'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <HardDrive className="w-4 h-4" />
            <span>Offline Cache (IndexedDB)</span>
          </button>

          <button
            onClick={() => setActiveTab('cloud')}
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-xl transition shrink-0 ${
              activeTab === 'cloud'
                ? 'bg-teal-500/15 text-teal-600 dark:text-teal-400'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Cloud className="w-4 h-4" />
            <span>Firebase / Cloud</span>
          </button>

          <button
            onClick={() => setActiveTab('backup')}
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-xl transition shrink-0 ${
              activeTab === 'backup'
                ? 'bg-teal-500/15 text-teal-600 dark:text-teal-400'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Download className="w-4 h-4" />
            <span>JSON Backup & Reset</span>
          </button>
        </div>

        {/* Tab 1: Storage Telemetry */}
        {activeTab === 'storage' && (
          <div className="space-y-4 py-2 overflow-y-auto">
            <div className="p-4 rounded-2xl bg-teal-500/10 border border-teal-500/20 text-xs text-teal-700 dark:text-teal-300">
              <div className="flex items-center space-x-2 font-bold mb-1">
                <ShieldCheck className="w-4 h-4 text-teal-500" />
                <span>Zero-Latency Hybrid Storage Active</span>
              </div>
              <p className="leading-relaxed">
                NotesVault combines browser <strong>IndexedDB</strong> for instant 0ms offline loads with live <strong>Firebase Firestore</strong> cloud synchronization across desktop and mobile.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                <span className="text-slate-400 block mb-1">Synced Notes</span>
                <span className="text-lg font-bold text-slate-900 dark:text-white">{notes.length}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                <span className="text-slate-400 block mb-1">Folders / Branches</span>
                <span className="text-lg font-bold text-indigo-500">{folders.length}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 col-span-2 sm:col-span-1">
                <span className="text-slate-400 block mb-1">Engine</span>
                <span className="text-base font-bold text-teal-500">IndexedDB + Cloud</span>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Firebase / Cloud Config */}
        {activeTab === 'cloud' && (
          <div className="space-y-4 py-2 text-xs overflow-y-auto">
            <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-700 dark:text-indigo-300 leading-relaxed">
              <p>
                Sync notes seamlessly across mobile and desktop using Firebase Firestore. Optional runtime overrides can be configured below (Admin unlock required to save).
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-slate-500 mb-1 font-semibold">Firebase API Key</label>
                <input
                  type="text"
                  placeholder="AIzaSy..."
                  value={settings.firebaseConfig?.apiKey || ''}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      firebaseConfig: { ...settings.firebaseConfig, apiKey: e.target.value }
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono text-xs focus:outline-none focus:border-teal-500"
                />
              </div>

              <div>
                <label className="block text-slate-500 mb-1 font-semibold">Project ID</label>
                <input
                  type="text"
                  placeholder="notes-vault-dfc48"
                  value={settings.firebaseConfig?.projectId || ''}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      firebaseConfig: { ...settings.firebaseConfig, projectId: e.target.value }
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono text-xs focus:outline-none focus:border-teal-500"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  onClick={handleSaveSettings}
                  className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-600 text-white font-medium shadow-md shadow-teal-500/20 transition"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{saveSuccess ? 'Saved!' : 'Save Config'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Export & Reset */}
        {activeTab === 'backup' && (
          <div className="space-y-4 py-2 text-xs overflow-y-auto">
            <p className="text-slate-600 dark:text-slate-400">
              Download a full portable JSON snapshot of all notes and folder trees, refresh your browser cache cleanly from Cloud, or reset the vault.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                onClick={exportAllJSON}
                className="flex items-center justify-center space-x-2 p-3 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition font-medium text-slate-800 dark:text-slate-200"
              >
                <Download className="w-4 h-4 text-teal-500" />
                <span>Export Notes to JSON</span>
              </button>

              <button
                onClick={handleRefreshLocalCache}
                disabled={isRefreshing}
                className="flex items-center justify-center space-x-2 p-3 rounded-2xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 border border-indigo-500/20 transition font-medium disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>{isRefreshing ? 'Refreshing...' : 'Refresh Local Cache from Cloud'}</span>
              </button>
            </div>

            <div className="mt-4 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 space-y-2">
              <div className="flex items-center space-x-2 text-rose-400 font-bold">
                <AlertTriangle className="w-4 h-4" />
                <span>Wipe Database (Start Fresh)</span>
              </div>
              <p className="text-[11px] text-rose-300/80">
                Permanently wipe all notes and branches from both local cache and Firebase Firestore.
              </p>
              <button
                onClick={handleWipeAllCloudAndLocal}
                className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white font-bold transition text-xs"
                title={isUnlocked ? 'Wipe Database (Start Fresh)' : 'Wipe Database (Admin Unlock Required)'}
              >
                Wipe Database (Start Fresh)
              </button>
            </div>

            <button
              onClick={() => syncCloudData()}
              className="w-full flex items-center justify-center space-x-2 p-2.5 rounded-xl bg-teal-500/10 hover:bg-teal-500/20 text-teal-500 border border-teal-500/20 font-medium transition"
            >
              <Cloud className="w-4 h-4" />
              <span>Re-sync Cloud Now</span>
            </button>
          </div>
        )}

        {/* Footer */}
        <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
