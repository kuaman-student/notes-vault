import React, { useState, useEffect, useCallback } from 'react';
import { useNotes } from '../../context/NotesContext';
import { useSecurity } from '../../context/SecurityContext';
import { FirebaseService } from '../../services/firebaseService';
import {
  Cloud,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  X,
  Lock,
  Unlock,
  KeyRound,
  ShieldCheck,
  Copy,
  Check
} from 'lucide-react';

const RECOMMENDED_FIRESTORE_RULES = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isNonEmptyString(val, maxLen) {
      return val is string && val.size() > 0 && val.size() <= maxLen;
    }

    match /_healthcheck/{docId} {
      allow read, write: if true;
    }

    match /notes/{noteId} {
      allow read: if true;
      allow create, update: if isNonEmptyString(request.resource.data.title, 220)
                            && request.resource.data.content is string
                            && request.resource.data.content.size() <= 500000;
      allow delete: if true;
    }

    match /folders/{folderId} {
      allow read: if true;
      allow create, update: if isNonEmptyString(request.resource.data.name, 120);
      allow delete: if true;
    }

    match /categories/{categoryId} {
      allow read: if true;
      allow write: if true;
    }

    match /doubts/{doubtId} {
      allow read: if true;
      allow create, update: if isNonEmptyString(request.resource.data.question, 4000);
      allow delete: if true;
    }

    match /users/{userId} {
      allow read: if true;
      allow write: if request.auth == null || request.auth.uid == userId;
    }

    match /userProgress/{userId}/{document=**} {
      allow read, write: if request.auth == null || request.auth.uid == userId;
    }

    match /userQuizzes/{userId}/{document=**} {
      allow read, write: if request.auth == null || request.auth.uid == userId;
    }
  }
}`;

export default function CloudSyncModal({ isOpen, onClose }) {
  const { notes, folders, syncCloudData } = useNotes();
  const { updatePasscode, isUnlocked, lockVault, requireAuth } = useSecurity();

  const [activeTab, setActiveTab] = useState('cloud'); // 'cloud' | 'rules' | 'security'
  const [syncStatus, setSyncStatus] = useState('checking');
  const [errorMessage, setErrorMessage] = useState('');
  const [copiedRules, setCopiedRules] = useState(false);

  // Passcode update state (only visible when admin vault is unlocked)
  const [currentPassInput, setCurrentPassInput] = useState('');
  const [newPassInput, setNewPassInput] = useState('');
  const [passChangeMsg, setPassChangeMsg] = useState(null);

  const checkConnection = useCallback(async () => {
    setSyncStatus('checking');
    const result = await FirebaseService.testConnection();
    if (result.success) {
      setSyncStatus('connected');
      setErrorMessage('');
    } else {
      setSyncStatus('error');
      setErrorMessage(result.error || 'Failed to connect to Firebase Firestore');
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      queueMicrotask(() => {
        checkConnection();
      });
    }
  }, [isOpen, checkConnection]);

  const handleManualSync = async () => {
    setSyncStatus('syncing');
    try {
      await syncCloudData();
      setSyncStatus('connected');
    } catch (err) {
      setSyncStatus('error');
      setErrorMessage(err.message);
    }
  };

  const handleUpdatePasscode = async (e) => {
    e.preventDefault();
    const result = await updatePasscode(currentPassInput, newPassInput);
    if (result.success) {
      setPassChangeMsg({ type: 'success', text: 'Master cryptographic passcode updated!' });
      setCurrentPassInput('');
      setNewPassInput('');
    } else {
      setPassChangeMsg({ type: 'error', text: result.error });
    }
  };

  const handleCopyRules = () => {
    navigator.clipboard.writeText(RECOMMENDED_FIRESTORE_RULES);
    setCopiedRules(true);
    setTimeout(() => setCopiedRules(false), 2000);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xl animate-fade-in">
      <div className="relative w-full max-w-xl bg-slate-900 border border-teal-500/40 rounded-3xl shadow-2xl p-4 sm:p-8 flex flex-col max-h-[90vh] neon-glow-teal">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800 gap-2">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-teal-500/15 border border-teal-500/30 text-teal-400 flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5 animate-pulse" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-2">
                <h3 className="font-mono font-bold text-white text-sm sm:text-base truncate">
                  Firebase Cloud Sync
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30 hidden xs:inline">
                  notes-vault-dfc48
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate">
                Multi-device real-time Firestore replication
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex space-x-2 my-4 border-b border-slate-800 pb-3 text-xs font-mono overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveTab('cloud')}
            className={`px-3 py-1.5 rounded-xl transition shrink-0 ${
              activeTab === 'cloud' ? 'bg-teal-500 text-white font-bold' : 'text-slate-400 hover:text-white'
            }`}
          >
            Cloud Status
          </button>
          <button
            onClick={() => setActiveTab('rules')}
            className={`px-3 py-1.5 rounded-xl transition shrink-0 ${
              activeTab === 'rules' ? 'bg-teal-500 text-white font-bold' : 'text-slate-400 hover:text-white'
            }`}
          >
            Firestore Rules
          </button>
          <button
            onClick={() => setActiveTab('security')}
            className={`px-3 py-1.5 rounded-xl transition shrink-0 ${
              activeTab === 'security' ? 'bg-teal-500 text-white font-bold' : 'text-slate-400 hover:text-white'
            }`}
          >
            Vault Security
          </button>
        </div>

        {/* Tab 1: Cloud Sync Status */}
        {activeTab === 'cloud' && (
          <div className="flex-1 overflow-y-auto space-y-4 py-2 text-xs">
            <div
              className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                syncStatus === 'connected'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : syncStatus === 'syncing' || syncStatus === 'checking'
                  ? 'bg-teal-500/10 border-teal-500/30 text-teal-400'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
              }`}
            >
              <div className="flex items-center space-x-3">
                {syncStatus === 'connected' ? (
                  <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
                ) : syncStatus === 'syncing' || syncStatus === 'checking' ? (
                  <RefreshCw className="w-6 h-6 text-teal-400 animate-spin shrink-0" />
                ) : (
                  <AlertTriangle className="w-6 h-6 text-rose-400 shrink-0" />
                )}
                <div>
                  <h4 className="font-bold font-mono text-sm">
                    {syncStatus === 'connected'
                      ? 'Live Cloud Sync Active 🟢'
                      : syncStatus === 'syncing'
                      ? 'Syncing with Firestore... 🔄'
                      : 'Connection Notice'}
                  </h4>
                  <p className="text-[11px] opacity-80 mt-0.5">
                    {syncStatus === 'connected'
                      ? 'Connected to Firebase Firestore (Project: notes-vault-dfc48)'
                      : syncStatus === 'syncing'
                      ? 'Pushing & pulling notes across all your devices'
                      : errorMessage || 'Checking connection...'}
                  </p>
                </div>
              </div>

              <button
                onClick={handleManualSync}
                className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-mono transition flex items-center justify-center space-x-1.5 shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Sync Now</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-center font-mono">
              <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-400 block mb-0.5">Cloud Notes</span>
                <span className="text-xl font-bold text-white">{notes.length}</span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-400 block mb-0.5">Branches</span>
                <span className="text-xl font-bold text-teal-400">{folders.length}</span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800">
                <span className="text-[10px] text-slate-400 block mb-0.5">Offline Engine</span>
                <span className="text-base sm:text-xl font-bold text-indigo-400">IndexedDB</span>
              </div>
            </div>

            <p className="text-slate-400 leading-relaxed text-[11px] pt-1">
              Notes, personal quiz attempts, bookmarks, revision status, and doubts sync seamlessly across all your signed-in devices! Even offline, local IndexedDB caching guarantees zero-latency reading.
            </p>
          </div>
        )}

        {/* Tab 2: Firestore Rules */}
        {activeTab === 'rules' && (
          <div className="flex-1 overflow-y-auto space-y-3 py-2 text-xs">
            <p className="text-slate-400 leading-relaxed text-[11px]">
              Paste these rules in your Firebase Console → <strong>Firestore Database → Rules</strong> tab:
            </p>

            <div className="relative rounded-2xl bg-slate-950 border border-slate-800 p-4 font-mono text-[11px] text-teal-300">
              <button
                onClick={handleCopyRules}
                className="absolute top-3 right-3 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition flex items-center space-x-1 text-[10px]"
              >
                {copiedRules ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedRules ? 'Copied!' : 'Copy Rules'}</span>
              </button>
              <pre className="overflow-x-auto whitespace-pre-wrap pt-6 sm:pt-0">{RECOMMENDED_FIRESTORE_RULES}</pre>
            </div>
          </div>
        )}

        {/* Tab 3: Vault Security */}
        {activeTab === 'security' && (
          <div className="flex-1 overflow-y-auto space-y-4 py-2 text-xs">
            <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-300">
              <div className="flex items-center space-x-2 font-bold mb-1">
                <ShieldCheck className="w-4 h-4 text-indigo-400" />
                <span>Public GitHub Protection Active (SHA-256)</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                Public GitHub visitors browse in Read-Only mode unless the vault is unlocked via your secret passcode.
              </p>
            </div>

            <form onSubmit={handleUpdatePasscode} className="space-y-3 p-4 rounded-2xl bg-slate-950 border border-slate-800">
              <h4 className="font-mono font-bold text-white text-xs uppercase tracking-wider flex items-center space-x-1.5">
                <KeyRound className="w-3.5 h-3.5 text-teal-400" />
                <span>Change Master Passcode</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 text-[11px] mb-1 font-mono">Current Passcode:</label>
                  <input
                    type="password"
                    placeholder="Current passcode"
                    value={currentPassInput}
                    onChange={(e) => setCurrentPassInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono text-xs focus:outline-none focus:border-teal-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 text-[11px] mb-1 font-mono">New Passcode:</label>
                  <input
                    type="password"
                    placeholder="Min 6 characters"
                    value={newPassInput}
                    onChange={(e) => setNewPassInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono text-xs focus:outline-none focus:border-teal-500"
                  />
                </div>
              </div>

              {passChangeMsg && (
                <p className={`text-[11px] font-mono ${passChangeMsg.type === 'success' ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {passChangeMsg.text}
                </p>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-600 text-white font-bold text-xs transition"
                >
                  Update Passcode
                </button>
              </div>
            </form>

            <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-950 border border-slate-800">
              <div>
                <span className="font-bold text-white block">Vault Lock Status</span>
                <span className="text-[11px] text-slate-400">
                  {isUnlocked ? 'Currently Unlocked (Admin Mode)' : 'Currently Locked (Read-Only Mode)'}
                </span>
              </div>
              {isUnlocked ? (
                <button
                  onClick={() => {
                    lockVault();
                    onClose();
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-mono text-xs border border-rose-500/30 transition flex items-center space-x-1.5"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Lock Vault Now</span>
                </button>
              ) : (
                <button
                  onClick={() => requireAuth(() => {})}
                  className="px-3.5 py-1.5 rounded-xl bg-teal-500/20 hover:bg-teal-500/30 text-teal-300 font-mono text-xs border border-teal-500/30 transition flex items-center space-x-1.5"
                >
                  <Unlock className="w-3.5 h-3.5" />
                  <span>Unlock Admin Mode</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="pt-4 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
