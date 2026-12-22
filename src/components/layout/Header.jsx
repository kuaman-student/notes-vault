import React, { useState, useRef, useEffect } from 'react';
import { useNotes } from '../../context/NotesContext';
import { useTheme } from '../../context/ThemeContext';
import { useSecurity } from '../../context/SecurityContext';
import { useAuth } from '../../context/AuthContext';
import {
  Search,
  Plus,
  Upload,
  Database,
  Menu,
  Sparkles,
  BookMarked,
  Network,
  Timer,
  Edit3,
  Cloud,
  RefreshCw,
  Brain,
  User,
  LogOut,
  Palette,
  Share2,
  LayoutGrid,
  X
} from 'lucide-react';

export default function Header({ isMobileSidebarOpen, setIsMobileSidebarOpen }) {
  const {
    setSelectedNoteId,
    setIsSearchOpen,
    setIsEditorOpen,
    setEditingNote,
    setIsUploadOpen,
    setIsDatabaseModalOpen,
    setIsGraphOpen,
    setIsPomodoroOpen,
    pomodoroTimeLeft,
    pomodoroIsRunning,
    isScratchpadOpen,
    setIsScratchpadOpen,
    cloudSyncStatus,
    setIsCloudSyncOpen,
    setIsQuizModalOpen,
    quizzes,
    setIsContributeModalOpen
  } = useNotes();

  const { isUnlocked, handleLogoTap } = useSecurity();
  const { theme, setIsThemePickerOpen } = useTheme();
  const { user, isLoggedIn, logout, openAuthModal } = useAuth();

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isMobileToolsOpen, setIsMobileToolsOpen] = useState(false);
  const toolsMenuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(e.target)) {
        setIsMobileToolsOpen(false);
      }
    };
    if (isMobileToolsOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isMobileToolsOpen]);

  const handleCreateNew = () => {
    if (!isUnlocked) return;
    setEditingNote(null);
    setIsEditorOpen(true);
    setIsMobileToolsOpen(false);
  };

  const formatTimer = (secs) => {
    const m = String(Math.floor(secs / 60)).padStart(2, '0');
    const s = String(secs % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <header className="sticky top-0 z-40 w-full shrink-0 backdrop-blur-xl theme-header border-b transition-colors shadow-sm no-print">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Mobile Menu Toggle & Brand Logo with Stealth Tap */}
        <div className="flex items-center space-x-2 sm:space-x-3 shrink-0">
          <button
            onClick={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
            className="p-2 rounded-xl lg:hidden text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800/80 transition"
            aria-label="Toggle navigation"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div
            onClick={() => {
              setSelectedNoteId(null);
              handleLogoTap();
            }}
            className="flex items-center space-x-2 cursor-pointer select-none group"
            title="Notes Vault Home"
          >
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-teal-500 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-teal-500/20 group-hover:scale-105 transition-transform shrink-0">
              <BookMarked className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-1.5">
                <span className="font-extrabold text-sm sm:text-base tracking-tight theme-text group-hover:text-teal-500 transition-colors">
                  Notes<span className="text-teal-500">Vault</span>
                </span>
                <span className="hidden xs:inline-block px-1.5 py-0.2 rounded text-[9px] sm:text-[10px] font-bold tracking-wider uppercase bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20">
                  v2.0
                </span>
              </div>
              <p className="hidden md:block text-[10px] text-slate-400 font-medium">
                Knowledge & Placement Vault
              </p>
            </div>
          </div>
        </div>

        {/* Center: Search Trigger (Responsive Command Palette) */}
        <div className="flex-1 max-w-[150px] xs:max-w-xs sm:max-w-sm mx-1 sm:mx-2">
          <button
            id="search-trigger-btn"
            onClick={() => setIsSearchOpen(true)}
            className="w-full flex items-center justify-between px-2.5 sm:px-3.5 py-2 rounded-xl theme-subcard border hover:border-teal-500/50 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition text-xs shadow-inner"
          >
            <div className="flex items-center space-x-1.5 sm:space-x-2 truncate">
              <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-teal-500 shrink-0" />
              <span className="truncate hidden xs:inline">Search notes, tags...</span>
              <span className="truncate xs:hidden">Search...</span>
            </div>
            <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono rounded bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-300 dark:border-slate-700">
              Ctrl+K
            </kbd>
          </button>
        </div>

        {/* Right Section: DESKTOP View (Screen >= lg) */}
        <div className="hidden lg:flex items-center space-x-1.5 sm:space-x-2 shrink-0">
          {/* Live Firebase Cloud Sync Pill */}
          <button
            onClick={() => setIsCloudSyncOpen(true)}
            className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-xl text-xs font-mono border transition shrink-0 ${
              cloudSyncStatus === 'synced'
                ? 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500 dark:text-emerald-400 border-emerald-500/30'
                : cloudSyncStatus === 'syncing' || cloudSyncStatus === 'connecting'
                ? 'bg-teal-500/10 hover:bg-teal-500/20 text-teal-500 dark:text-teal-400 border-teal-500/30'
                : 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 dark:text-amber-400 border-amber-500/30'
            }`}
            title={`Firebase Status: ${cloudSyncStatus.toUpperCase()} (Click for Cloud settings)`}
          >
            {cloudSyncStatus === 'synced' ? (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            ) : cloudSyncStatus === 'syncing' || cloudSyncStatus === 'connecting' ? (
              <RefreshCw className="w-3.5 h-3.5 text-teal-400 animate-spin" />
            ) : (
              <Cloud className="w-3.5 h-3.5 text-amber-400" />
            )}
            <span className="hidden xl:inline">
              {cloudSyncStatus === 'synced'
                ? 'Cloud Synced'
                : cloudSyncStatus === 'syncing'
                ? 'Syncing...'
                : 'Local / Offline'}
            </span>
          </button>

          {/* Neural Quiz Arena Button */}
          <button
            onClick={() => setIsQuizModalOpen(true)}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-mono bg-gradient-to-r from-purple-500/15 to-teal-500/15 hover:from-purple-500/25 hover:to-teal-500/25 text-purple-600 dark:text-purple-300 border border-purple-500/30 transition shrink-0 shadow-sm"
            title="Neural Quiz Arena (Generate & Take Tests)"
          >
            <Brain className="w-4 h-4 text-purple-500 dark:text-purple-400 animate-pulse" />
            <span className="font-bold">Quiz Arena</span>
            {quizzes.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-purple-500/30 text-purple-800 dark:text-purple-200 text-[10px] font-bold">
                {quizzes.length}
              </span>
            )}
          </button>

          {/* Cosmic Knowledge Graph HUD */}
          <button
            onClick={() => setIsGraphOpen(true)}
            className="flex items-center space-x-1 px-2.5 py-1.5 rounded-xl text-xs font-mono bg-teal-500/10 hover:bg-teal-500/20 text-teal-600 dark:text-teal-400 border border-teal-500/30 transition shrink-0"
            title="Cosmic Knowledge Graph"
          >
            <Network className="w-4 h-4 text-teal-500 animate-pulse" />
            <span>Graph</span>
          </button>

          {/* Neural Pomodoro Timer (with Live Active Countdown) */}
          <button
            onClick={() => setIsPomodoroOpen(true)}
            className={`flex items-center space-x-1.5 rounded-xl transition shrink-0 ${
              pomodoroIsRunning
                ? 'px-2.5 py-1.5 bg-amber-500/15 text-amber-500 border border-amber-500/30 font-mono text-xs font-bold'
                : 'p-2 text-slate-500 hover:text-teal-500 dark:text-slate-400 dark:hover:text-teal-300 hover:bg-slate-200/50 dark:hover:bg-slate-800'
            }`}
            title="Pomodoro Focus Timer"
          >
            <Timer className={`w-4 h-4 ${pomodoroIsRunning ? 'animate-pulse' : ''}`} />
            {pomodoroIsRunning && <span>{formatTimer(pomodoroTimeLeft)}</span>}
          </button>

          {/* Quick Scratchpad HUD */}
          <button
            onClick={() => setIsScratchpadOpen(!isScratchpadOpen)}
            className={`p-2 rounded-xl transition shrink-0 ${
              isScratchpadOpen
                ? 'bg-teal-500/20 text-teal-500'
                : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800'
            }`}
            title="Toggle Quick Scratchpad"
          >
            <Edit3 className="w-4 h-4" />
          </button>

          {/* Admin Only Controls (Strictly Stealth-Hidden When Locked!) */}
          {isUnlocked && (
            <>
              <button
                onClick={handleCreateNew}
                className="flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-teal-500 hover:bg-teal-600 text-white shadow-md shadow-teal-500/20 transition shrink-0"
                title="Create New Note (Admin)"
              >
                <Plus className="w-4 h-4" />
                <span>New Note</span>
              </button>

              <button
                onClick={() => setIsUploadOpen(true)}
                className="p-2 rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800 transition shrink-0"
                title="Upload Markdown or JSON (Admin)"
              >
                <Upload className="w-4 h-4 text-teal-500" />
              </button>
            </>
          )}

          {/* Contribute Note (Community Submission for Students) */}
          <button
            onClick={() => setIsContributeModalOpen(true)}
            className="flex items-center space-x-1.5 px-2.5 py-2 rounded-xl text-xs font-medium bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 border border-indigo-500/30 transition shrink-0"
            title="Contribute a Study Note (Queued for Review)"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="font-semibold">Contribute</span>
          </button>

          {/* Storage Telemetry */}
          <button
            onClick={() => setIsDatabaseModalOpen(true)}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800 transition shrink-0"
            title="Database & Storage Telemetry"
          >
            <Database className="w-4 h-4" />
          </button>

          {/* Visual Theme Studio Trigger */}
          <button
            onClick={() => setIsThemePickerOpen(true)}
            className="p-2 rounded-xl bg-slate-200/70 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 transition shrink-0"
            title={`Visual Theme Studio (Current: ${theme.toUpperCase()})`}
          >
            <Palette className="w-4 h-4 text-teal-500" />
          </button>

          {/* Student Account / Sign In Pill */}
          {isLoggedIn ? (
            <div className="relative">
              <button
                onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                className="flex items-center space-x-2 px-2.5 py-1.5 rounded-xl bg-slate-200/70 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-xs transition border border-slate-300 dark:border-slate-700 shadow-sm"
                title={`Signed in as ${user?.displayName || user?.email}`}
              >
                {user?.photoURL ? (
                  <img src={user.photoURL} alt="Avatar" className="w-5 h-5 rounded-full object-cover" />
                ) : (
                  <div className="w-5 h-5 rounded-full bg-gradient-to-tr from-teal-500 to-indigo-600 text-white flex items-center justify-center text-[10px] font-bold">
                    {(user?.displayName || user?.email || 'U')[0].toUpperCase()}
                  </div>
                )}
                <span className="font-semibold text-slate-800 dark:text-slate-200 max-w-[85px] truncate">
                  {user?.displayName || user?.email?.split('@')[0]}
                </span>
              </button>

              {isUserMenuOpen && (
                <div
                  className="absolute right-0 mt-2 w-56 p-2 rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl z-50 text-xs animate-fade-in font-mono"
                  onClick={() => setIsUserMenuOpen(false)}
                >
                  <div className="px-3 py-2 border-b border-slate-800">
                    <p className="font-bold text-white truncate">{user?.displayName || 'Student Explorer'}</p>
                    <p className="text-[10px] text-slate-400 truncate">{user?.email}</p>
                  </div>
                  <button
                    onClick={() => {
                      logout();
                      setIsUserMenuOpen(false);
                    }}
                    className="w-full mt-1.5 px-3 py-2 rounded-xl text-left text-rose-400 hover:bg-rose-500/10 flex items-center space-x-2 transition"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              onClick={() => openAuthModal('login')}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-teal-500/10 to-indigo-500/10 hover:from-teal-500/20 hover:to-indigo-500/20 text-teal-600 dark:text-teal-400 border border-teal-500/30 transition shrink-0"
              title="Sign in with Google or Username/Password"
            >
              <User className="w-3.5 h-3.5 text-teal-500" />
              <span>Sign In</span>
            </button>
          )}
        </div>

        {/* Right Section: MOBILE / TABLET View (Screen < lg) */}
        <div className="flex lg:hidden items-center space-x-1.5 shrink-0" ref={toolsMenuRef}>
          {pomodoroIsRunning && (
            <button
              onClick={() => setIsPomodoroOpen(true)}
              className="px-2 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 font-mono text-[10px] font-bold flex items-center space-x-1"
            >
              <Timer className="w-3 h-3 animate-pulse" />
              <span>{formatTimer(pomodoroTimeLeft)}</span>
            </button>
          )}

          {/* Quick Quiz Arena Mini Pill */}
          <button
            onClick={() => setIsQuizModalOpen(true)}
            className="p-2 rounded-xl bg-purple-500/15 border border-purple-500/30 text-purple-400 relative transition"
            title="Neural Quiz Arena"
          >
            <Brain className="w-4 h-4 text-purple-400" />
            {quizzes.length > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-purple-500 text-white text-[9px] font-bold flex items-center justify-center">
                {quizzes.length}
              </span>
            )}
          </button>

          {/* Visual Theme Picker */}
          <button
            onClick={() => setIsThemePickerOpen(true)}
            className="p-2 rounded-xl theme-subcard text-teal-500 border transition"
            title="Change Theme"
          >
            <Palette className="w-4 h-4" />
          </button>

          {/* User Profile or Sign In */}
          {isLoggedIn ? (
            <div className="relative">
              <button
                onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                className="w-8 h-8 rounded-xl bg-gradient-to-tr from-teal-500 to-indigo-600 text-white flex items-center justify-center text-xs font-bold border border-teal-500/30 overflow-hidden shadow-sm"
              >
                {user?.photoURL ? (
                  <img src={user.photoURL} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  (user?.displayName || user?.email || 'U')[0].toUpperCase()
                )}
              </button>
              {isUserMenuOpen && (
                <div
                  className="absolute right-0 mt-2 w-52 p-2 rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl z-50 text-xs animate-fade-in font-mono"
                  onClick={() => setIsUserMenuOpen(false)}
                >
                  <div className="px-3 py-2 border-b border-slate-800">
                    <p className="font-bold text-white truncate">{user?.displayName || 'Student'}</p>
                    <p className="text-[10px] text-slate-400 truncate">{user?.email}</p>
                  </div>
                  <button
                    onClick={() => {
                      logout();
                      setIsUserMenuOpen(false);
                    }}
                    className="w-full mt-1.5 px-3 py-2 rounded-xl text-left text-rose-400 hover:bg-rose-500/10 flex items-center space-x-2 transition"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              onClick={() => openAuthModal('login')}
              className="p-2 rounded-xl bg-teal-500/10 border border-teal-500/30 text-teal-500 transition"
              title="Sign In"
            >
              <User className="w-4 h-4" />
            </button>
          )}

          {/* Mobile All-Tools Launcher Button */}
          <div className="relative">
            <button
              onClick={() => setIsMobileToolsOpen(!isMobileToolsOpen)}
              className={`p-2 rounded-xl border transition ${
                isMobileToolsOpen
                  ? 'bg-teal-500 text-white border-teal-400 shadow-md'
                  : 'theme-subcard text-slate-400 hover:text-teal-400'
              }`}
              title="All Tools & Utilities"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>

            {isMobileToolsOpen && (
              <div className="absolute right-0 mt-2 w-72 p-3 rounded-2xl bg-slate-900/98 backdrop-blur-2xl border border-teal-500/40 shadow-2xl z-50 text-xs animate-fade-in font-mono space-y-2">
                <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                  <span className="font-bold text-white text-xs flex items-center space-x-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-teal-400" />
                    <span>Vault Tools & Apps</span>
                  </span>
                  <button
                    onClick={() => setIsMobileToolsOpen(false)}
                    className="p-1 rounded text-slate-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  {isUnlocked && (
                    <button
                      onClick={handleCreateNew}
                      className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-teal-500/50 text-left transition flex items-center space-x-2"
                    >
                      <Plus className="w-4 h-4 text-teal-400 shrink-0" />
                      <span className="text-white text-xs font-semibold truncate">New Note</span>
                    </button>
                  )}

                  <button
                    onClick={() => {
                      setIsContributeModalOpen(true);
                      setIsMobileToolsOpen(false);
                    }}
                    className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-indigo-500/50 text-left transition flex items-center space-x-2"
                  >
                    <Share2 className="w-4 h-4 text-indigo-400 shrink-0" />
                    <span className="text-white text-xs font-semibold truncate">Contribute</span>
                  </button>

                  <button
                    onClick={() => {
                      setIsPomodoroOpen(true);
                      setIsMobileToolsOpen(false);
                    }}
                    className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-500/50 text-left transition flex items-center space-x-2"
                  >
                    <Timer className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="text-white text-xs font-semibold truncate">Pomodoro</span>
                  </button>

                  <button
                    onClick={() => {
                      setIsScratchpadOpen(!isScratchpadOpen);
                      setIsMobileToolsOpen(false);
                    }}
                    className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-teal-500/50 text-left transition flex items-center space-x-2"
                  >
                    <Edit3 className="w-4 h-4 text-teal-400 shrink-0" />
                    <span className="text-white text-xs font-semibold truncate">Scratchpad</span>
                  </button>

                  <button
                    onClick={() => {
                      setIsGraphOpen(true);
                      setIsMobileToolsOpen(false);
                    }}
                    className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-teal-500/50 text-left transition flex items-center space-x-2"
                  >
                    <Network className="w-4 h-4 text-teal-400 shrink-0" />
                    <span className="text-white text-xs font-semibold truncate">Graph View</span>
                  </button>

                  <button
                    onClick={() => {
                      setIsCloudSyncOpen(true);
                      setIsMobileToolsOpen(false);
                    }}
                    className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-emerald-500/50 text-left transition flex items-center space-x-2"
                  >
                    <Cloud className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="text-white text-xs font-semibold truncate">Cloud Sync</span>
                  </button>

                  {isUnlocked && (
                    <button
                      onClick={() => {
                        setIsUploadOpen(true);
                        setIsMobileToolsOpen(false);
                      }}
                      className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-purple-500/50 text-left transition flex items-center space-x-2"
                    >
                      <Upload className="w-4 h-4 text-purple-400 shrink-0" />
                      <span className="text-white text-xs font-semibold truncate">Upload .md</span>
                    </button>
                  )}

                  <button
                    onClick={() => {
                      setIsDatabaseModalOpen(true);
                      setIsMobileToolsOpen(false);
                    }}
                    className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 hover:border-slate-700 text-left transition flex items-center space-x-2"
                  >
                    <Database className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="text-white text-xs font-semibold truncate">Storage DB</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
