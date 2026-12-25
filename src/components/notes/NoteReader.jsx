import React, { useState, useEffect, useMemo } from 'react';
import { useNotes } from '../../context/NotesContext';
import { useSecurity } from '../../context/SecurityContext';
import { StorageService } from '../../services/storageService';
import MarkdownRenderer from './MarkdownRenderer';
import TableOfContents from './TableOfContents';
import ZenReaderModal from './ZenReaderModal';
import FlashcardsModal from './FlashcardsModal';
import DoubtSection from './DoubtSection';
import DashboardHome from '../home/DashboardHome';
import {
  Clock,
  Bookmark,
  Sparkles,
  Maximize2,
  Volume2,
  VolumeX,
  Printer,
  Download,
  Edit3,
  Trash2,
  CheckCircle,
  CheckCircle2,
  Share2,
  Calendar,
  Bot,
  ChevronRight,
  Brain,
  Home,
  AlignLeft,
  AlertCircle
} from 'lucide-react';

export default function NoteReader() {
  const {
    activeNote,
    notes,
    setSelectedNoteId,
    toggleBookmark,
    updateRevisionStatus,
    deleteNote,
    setEditingNote,
    setIsEditorOpen,
    isZenMode,
    setIsZenMode,
    isFlashcardsOpen,
    setIsFlashcardsOpen,
    setIsAICopilotOpen,
    getFolderPath,
    setSelectedFolderId,
    setSidebarViewMode,
    openQuizForNote,
    noteChecklists,
    toggleChecklistItem
  } = useNotes();

  const { isUnlocked, requireAuth } = useSecurity();

  const [speakingNoteId, setSpeakingNoteId] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isMobileOutlineOpen, setIsMobileOutlineOpen] = useState(false);

  const isSpeaking = Boolean(activeNote?.id && speakingNoteId === activeNote.id);

  // Stop speech cleanly when note changes or unmounts
  useEffect(() => {
    return () => {
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, [activeNote?.id]);

  // Track scroll position in main container for reading progress HUD
  useEffect(() => {
    const mainEl = document.querySelector('main');
    if (!mainEl) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = mainEl;
      const totalScroll = scrollHeight - clientHeight;
      if (totalScroll > 0) {
        const progress = Math.min(100, Math.max(0, (scrollTop / totalScroll) * 100));
        setScrollProgress(progress);
      } else {
        setScrollProgress(0);
      }
    };

    mainEl.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    return () => mainEl.removeEventListener('scroll', handleScroll);
  }, [activeNote?.id]);

  // Compute checklist progress for active note (matches MarkdownRenderer 1-to-1)
  const taskStats = useMemo(() => {
    if (!activeNote || !activeNote.content) return { total: 0, completed: 0, percent: 0 };
    const cleanMd = activeNote.content.replace(/```[\s\S]*?```/g, '');
    const matches = cleanMd.match(/^(?:[-*]|\d+\.)\s+\[([ xX])\]/gm) || [];
    if (matches.length === 0) return { total: 0, completed: 0, percent: 0 };

    const savedChecks = (noteChecklists && noteChecklists[activeNote.id]) || {};
    let completed = 0;
    matches.forEach((m, idx) => {
      const isSaved = savedChecks[idx];
      const isMdChecked = m.includes('[x]') || m.includes('[X]');
      if (isSaved !== undefined ? isSaved : isMdChecked) {
        completed++;
      }
    });
    return {
      total: matches.length,
      completed,
      percent: Math.round((completed / matches.length) * 100)
    };
  }, [activeNote, noteChecklists]);

  const totalReadMinutes = useMemo(() => {
    if (!activeNote || !activeNote.content) return 1;
    const words = activeNote.content.trim().split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.ceil(words / 200));
  }, [activeNote]);

  const readingTimeLeft = useMemo(() => {
    if (scrollProgress >= 95) return 'Completed! 🎉';
    const remainingMinutes = Math.max(1, Math.ceil(totalReadMinutes * (1 - scrollProgress / 100)));
    return `~${remainingMinutes}m left`;
  }, [totalReadMinutes, scrollProgress]);

  if (!activeNote) {
    return <DashboardHome />;
  }

  const toggleSpeech = () => {
    if (!('speechSynthesis' in window)) {
      alert('Speech synthesis is not supported in this browser.');
      return;
    }

    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setSpeakingNoteId(null);
    } else {
      window.speechSynthesis.cancel();
      const cleanText = activeNote.content
        .replace(/```[\s\S]*?```/g, ' Code snippet omitted. ')
        .replace(/[#*`_>$-]/g, '')
        .replace(/\[(.*?)\]\(.*?\)/g, '$1');

      const utterance = new SpeechSynthesisUtterance(cleanText);
      utterance.rate = 1.0;
      utterance.onend = () => setSpeakingNoteId(null);
      utterance.onerror = () => setSpeakingNoteId(null);
      window.speechSynthesis.speak(utterance);
      setSpeakingNoteId(activeNote.id);
    }
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleExportMarkdown = () => {
    StorageService.exportAsMarkdown(activeNote);
  };

  const statusConfig = {
    mastered: {
      label: 'Mastered',
      color: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
    },
    need_revision: {
      label: 'Need Revision',
      color: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30'
    },
    in_progress: {
      label: 'In Progress',
      color: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30'
    }
  };

  const currentStatus = statusConfig[activeNote.revisionStatus] || statusConfig.in_progress;

  const currentIndex = notes.findIndex((n) => n.id === activeNote.id);
  const prevNote = currentIndex > 0 ? notes[currentIndex - 1] : null;
  const nextNote = currentIndex >= 0 && currentIndex < notes.length - 1 ? notes[currentIndex + 1] : null;

  return (
    <div className="flex-1 flex w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 animate-fade-in relative">
      {/* Top Fixed Reading Progress HUD */}
      <div className="fixed top-16 left-0 right-0 z-30 h-1 bg-slate-800/30 pointer-events-none no-print">
        <div
          className="h-full bg-gradient-to-r from-teal-400 via-indigo-500 to-purple-500 shadow-sm shadow-teal-500/50 transition-all duration-150 ease-out"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      {/* Main Content Article */}
      <article className="flex-1 min-w-0 max-w-4xl">
        {/* Pending Submission Banner (Author Preview) */}
        {activeNote.status === 'pending_approval' && (
          <div className="mb-4 p-3 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-500 dark:text-amber-300 text-xs font-mono flex items-center space-x-2 no-print">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>
              <strong>Pending Admin Review:</strong> Only you can currently view this submitted note until it is approved by Admin.
            </span>
          </div>
        )}

        {/* Breadcrumb & Metadata Header */}
        <div className="pb-6 border-b theme-border">
          <nav className="flex items-center space-x-1.5 text-xs text-slate-400 font-mono mb-3 overflow-x-auto no-scrollbar pb-1 whitespace-nowrap no-print">
            <button
              onClick={() => setSelectedNoteId(null)}
              className="hover:text-teal-500 transition flex items-center space-x-1 shrink-0 font-semibold"
              title="Return to Dashboard Home"
            >
              <Home className="w-3.5 h-3.5 text-teal-500" />
              <span>Vault</span>
            </button>
            <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />

            {activeNote.folderId &&
              getFolderPath(activeNote.folderId).map((f) => (
                <React.Fragment key={f.id}>
                  <button
                    onClick={() => {
                      setSelectedFolderId(f.id);
                      setSidebarViewMode('tree');
                    }}
                    className="hover:text-teal-500 transition flex items-center space-x-1 shrink-0"
                  >
                    <span>{f.icon || '📁'}</span>
                    <span className="font-semibold uppercase tracking-wider text-[11px]">{f.name}</span>
                  </button>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                </React.Fragment>
              ))}
            <span className="theme-text truncate font-medium">{activeNote.title}</span>
          </nav>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            {/* Category & Status Badges */}
            <div className="flex items-center flex-wrap gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20">
                {activeNote.category}
              </span>

              <select
                value={activeNote.revisionStatus || 'need_revision'}
                onChange={(e) => updateRevisionStatus(activeNote.id, e.target.value)}
                className={`text-xs font-semibold px-2.5 py-1 rounded-full border cursor-pointer outline-none bg-transparent no-print ${currentStatus.color}`}
              >
                <option value="need_revision" className="bg-slate-900 text-slate-200">
                  ⚠️ Need Revision
                </option>
                <option value="in_progress" className="bg-slate-900 text-slate-200">
                  🔄 In Progress
                </option>
                <option value="mastered" className="bg-slate-900 text-slate-200">
                  ✅ Mastered
                </option>
              </select>

              {activeNote.difficulty && (
                <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                  {activeNote.difficulty}
                </span>
              )}
            </div>

            {/* Quick Action Buttons (Touch-scrollable horizontal rail) */}
            <div className="flex items-center space-x-1 sm:space-x-1.5 overflow-x-auto no-scrollbar max-w-full pb-1 no-print">
              <button
                onClick={() => setIsMobileOutlineOpen(true)}
                className="flex xl:hidden items-center space-x-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-teal-500/10 hover:bg-teal-500/20 text-teal-500 dark:text-teal-400 border border-teal-500/25 transition shrink-0"
                title="View Table of Contents Outline"
              >
                <AlignLeft className="w-3.5 h-3.5 text-teal-500" />
                <span>Outline</span>
              </button>

              <button
                onClick={handlePrint}
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-emerald-500/10 to-teal-500/10 hover:from-emerald-500/20 hover:to-teal-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25 transition-all shadow-sm shrink-0"
                title="Print or Save Note as PDF Cheat Sheet"
              >
                <Printer className="w-3.5 h-3.5 text-emerald-500" />
                <span className="hidden xs:inline">Cheat Sheet</span>
              </button>

              <button
                onClick={() => setIsAICopilotOpen(true)}
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-purple-500/15 to-teal-500/15 hover:from-purple-500/25 hover:to-teal-500/25 text-purple-600 dark:text-purple-300 border border-purple-500/30 transition-all shadow-sm shrink-0"
                title="Smart Note Copilot"
              >
                <Bot className="w-3.5 h-3.5 text-purple-400" />
                <span className="hidden xs:inline">AI Copilot</span>
              </button>

              <button
                onClick={() => setIsFlashcardsOpen(true)}
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-teal-500/10 to-indigo-500/10 hover:from-teal-500/20 hover:to-indigo-500/20 text-teal-600 dark:text-teal-400 border border-teal-500/20 transition-all shadow-sm shrink-0"
                title="Practice Flashcards"
              >
                <Sparkles className="w-3.5 h-3.5 text-teal-500" />
                <span className="hidden sm:inline">Flashcards</span>
              </button>

              <button
                onClick={() => openQuizForNote(activeNote.id)}
                className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-purple-500/15 to-indigo-500/15 hover:from-purple-500/25 hover:to-indigo-500/25 text-purple-600 dark:text-purple-300 border border-purple-500/30 transition-all shadow-sm shrink-0"
                title="Generate Quiz from this Note"
              >
                <Brain className="w-3.5 h-3.5 text-purple-400" />
                <span className="hidden sm:inline">Quiz</span>
              </button>

              <button
                onClick={() => setIsZenMode(true)}
                className="p-2 rounded-xl text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800 transition shrink-0"
                title="Zen Focus Mode"
              >
                <Maximize2 className="w-4 h-4" />
              </button>

              <button
                onClick={toggleSpeech}
                className={`p-2 rounded-xl transition shrink-0 ${
                  isSpeaking
                    ? 'bg-teal-500/20 text-teal-500'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800'
                }`}
                title={isSpeaking ? 'Stop Audio' : 'Listen to Note (TTS)'}
              >
                {isSpeaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>

              <button
                onClick={() => toggleBookmark(activeNote.id)}
                className={`p-2 rounded-xl transition shrink-0 ${
                  activeNote.isBookmarked
                    ? 'text-amber-500 bg-amber-500/15'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800'
                }`}
                title={activeNote.isBookmarked ? 'Remove Bookmark' : 'Bookmark Note'}
              >
                <Bookmark className="w-4 h-4" fill={activeNote.isBookmarked ? 'currentColor' : 'none'} />
              </button>

              <button
                onClick={handleExportMarkdown}
                className="p-2 rounded-xl text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800 transition shrink-0"
                title="Download as .md"
              >
                <Download className="w-4 h-4" />
              </button>

              <button
                onClick={handlePrint}
                className="p-2 rounded-xl text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800 transition shrink-0"
                title="Print or Save PDF"
              >
                <Printer className="w-4 h-4" />
              </button>

              <button
                onClick={handleShare}
                className={`p-2 rounded-xl transition shrink-0 ${
                  copiedLink
                    ? 'text-emerald-500 bg-emerald-500/15'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800'
                }`}
                title={copiedLink ? 'Link Copied!' : 'Copy Direct Note Link'}
              >
                {copiedLink ? <CheckCircle className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
              </button>

              {/* Edit & Delete Controls (Visible to all; Admin passcode requested if locked) */}
              <button
                onClick={() =>
                  requireAuth(() => {
                    setEditingNote(activeNote);
                    setIsEditorOpen(true);
                  })
                }
                className="p-2 rounded-xl text-teal-500 hover:bg-teal-500/15 transition shrink-0"
                title={isUnlocked ? 'Edit Note' : 'Edit Note (Admin Unlock Required)'}
              >
                <Edit3 className="w-4 h-4" />
              </button>

              <button
                onClick={() =>
                  requireAuth(() => {
                    if (confirm(`Are you sure you want to delete "${activeNote.title}"?`)) {
                      deleteNote(activeNote.id);
                    }
                  })
                }
                className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/15 transition shrink-0"
                title={isUnlocked ? 'Delete Note' : 'Delete Note (Admin Unlock Required)'}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Reading Time & Date Info */}
          <div className="flex items-center flex-wrap gap-3 text-xs text-slate-500 dark:text-slate-400 mt-2 font-mono">
            <span className="flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-teal-500/10 text-teal-600 dark:text-teal-400 border border-teal-500/20 font-bold">
              <Clock className="w-3.5 h-3.5" />
              <span>{readingTimeLeft}</span>
              <span className="opacity-75 font-normal">({Math.round(scrollProgress)}%)</span>
            </span>
            <span className="flex items-center space-x-1">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>Updated {activeNote.lastUpdated || 'Recently'}</span>
            </span>
            {activeNote.content && (
              <span className="text-slate-500">
                • {activeNote.content.trim().split(/\s+/).filter(Boolean).length} words
              </span>
            )}
          </div>

          {/* Tags */}
          {activeNote.tags && activeNote.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3">
              {activeNote.tags.map((tag, idx) => (
                <span
                  key={idx}
                  className="px-2 py-0.5 rounded-md text-xs font-mono bg-slate-200/70 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Interactive Checklist Progress Bar */}
        {taskStats.total > 0 && (
          <div className="my-5 p-4 rounded-2xl bg-teal-500/10 border border-teal-500/25 flex flex-col space-y-2 shadow-sm no-print">
            <div className="flex items-center justify-between text-xs font-mono text-teal-600 dark:text-teal-300">
              <span className="flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-teal-500" />
                <span className="font-bold uppercase tracking-wider">Note Checklist Progress</span>
              </span>
              <span className="font-bold">
                {taskStats.completed} / {taskStats.total} done ({taskStats.percent}%)
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800/80 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-teal-500 to-emerald-400 transition-all duration-300"
                style={{ width: `${taskStats.percent}%` }}
              />
            </div>
          </div>
        )}

        {/* Note Body (Markdown Content) */}
        <div className="py-6">
          <MarkdownRenderer
            content={activeNote.content}
            noteId={activeNote.id}
            noteChecklists={noteChecklists}
            toggleChecklistItem={toggleChecklistItem}
          />
        </div>

        {/* Real-time Interactive Doubts & Community Discussion */}
        <div className="no-print">
          <DoubtSection noteId={activeNote.id} noteTitle={activeNote.title} />
        </div>

        {/* Previous & Next Navigation */}
        <div className="mt-12 pt-6 border-t theme-border flex items-center justify-between no-print">
          {prevNote ? (
            <button
              onClick={() => setSelectedNoteId(prevNote.id)}
              className="group flex flex-col items-start p-3 rounded-xl hover:bg-slate-500/10 transition max-w-[45%]"
            >
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">← Previous</span>
              <span className="text-sm font-semibold theme-text group-hover:text-teal-500 truncate">
                {prevNote.title}
              </span>
            </button>
          ) : (
            <div />
          )}

          {nextNote ? (
            <button
              onClick={() => setSelectedNoteId(nextNote.id)}
              className="group flex flex-col items-end p-3 rounded-xl hover:bg-slate-500/10 transition max-w-[45%]"
            >
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">Next →</span>
              <span className="text-sm font-semibold theme-text group-hover:text-teal-500 truncate">
                {nextNote.title}
              </span>
            </button>
          ) : (
            <div />
          )}
        </div>
      </article>

      {/* Table of Contents Floating Right Sidebar & Mobile Drawer */}
      <TableOfContents
        content={activeNote.content}
        isMobileOpen={isMobileOutlineOpen}
        onMobileClose={() => setIsMobileOutlineOpen(false)}
      />

      {/* Zen Mode Modal */}
      <ZenReaderModal
        note={activeNote}
        isOpen={isZenMode}
        onClose={() => setIsZenMode(false)}
      />

      {/* Flashcards Modal (keyed by activeNote.id so changing notes cleanly resets card index) */}
      <FlashcardsModal
        key={activeNote.id}
        note={activeNote}
        isOpen={isFlashcardsOpen}
        onClose={() => setIsFlashcardsOpen(false)}
      />
    </div>
  );
}
