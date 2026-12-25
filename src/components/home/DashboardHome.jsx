import React, { useState, useMemo } from 'react';
import { useNotes } from '../../context/NotesContext';
import { useAuth } from '../../context/AuthContext';
import { getNoteTimestamp, formatNoteTimeAgo } from '../../utils/dateUtils';
import {
  Brain,
  Sparkles,
  BookMarked,
  Clock,
  CheckCircle2,
  Folder,
  Tag,
  Star,
  Zap,
  ArrowRight,
  Award,
  Search
} from 'lucide-react';

export default function DashboardHome() {
  const {
    notes,
    folders,
    quizzes,
    allTags,
    setSelectedNoteId,
    setIsSearchOpen,
    setIsQuizModalOpen,
    noteChecklists,
    lastViewedNoteId,
    setSearchQuery
  } = useNotes();

  const { user } = useAuth();

  // Captured once on mount so render functions remain 100% pure
  const [mountInfo] = useState(() => {
    const now = new Date();
    const hour = now.getHours();
    const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    const todayStr = now.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric'
    });
    return { greeting, todayStr, nowMs: now.getTime() };
  });

  const starredNotes = useMemo(() => {
    return notes.filter((n) => n.isBookmarked);
  }, [notes]);

  const recentNotes = useMemo(() => {
    return [...notes]
      .sort((a, b) => getNoteTimestamp(b) - getNoteTimestamp(a))
      .slice(0, 6);
  }, [notes]);

  const resumeNote = useMemo(() => {
    if (lastViewedNoteId) {
      const found = notes.find((n) => n.id === lastViewedNoteId);
      if (found) return found;
    }
    return recentNotes[0] || starredNotes[0] || notes[0] || null;
  }, [notes, lastViewedNoteId, recentNotes, starredNotes]);

  const totalChecklistsCompleted = useMemo(() => {
    let completed = 0;
    Object.values(noteChecklists || {}).forEach((noteList) => {
      Object.values(noteList || {}).forEach((isDone) => {
        if (isDone) completed++;
      });
    });
    return completed;
  }, [noteChecklists]);

  const quizAccuracy = useMemo(() => {
    if (!quizzes || quizzes.length === 0) return 0;
    const totalPercentage = quizzes.reduce((acc, q) => acc + (q.percentage || 0), 0);
    return Math.round(totalPercentage / quizzes.length);
  }, [quizzes]);

  const masteredNotesCount = useMemo(() => {
    return notes.filter((n) => n.revisionStatus === 'mastered').length;
  }, [notes]);

  const [warmupIndex, setWarmupIndex] = useState(0);
  const [isAnswerRevealed, setIsAnswerRevealed] = useState(false);
  const [warmupStreak, setWarmupStreak] = useState(() => {
    try {
      return parseInt(localStorage.getItem('nexus_warmup_streak') || '0', 10);
    } catch {
      return 0;
    }
  });

  const warmupChallenges = useMemo(() => {
    const list = [];

    notes.forEach((n) => {
      if (!n.content) return;
      const cleanContent = n.content.replace(/```[\s\S]*?```/g, '');
      const boldMatches = [...cleanContent.matchAll(/\*\*([^*]{3,40})\*\*:\s*([^\n.]{15,200})/g)];
      boldMatches.slice(0, 2).forEach((m) => {
        list.push({
          question: `Interview Concept: What is "${m[1].trim()}"?`,
          answer: m[2].trim(),
          sourceNoteId: n.id,
          sourceTitle: n.title,
          category: n.category
        });
      });
    });

    const defaults = [
      {
        question: 'What is the primary difference between BFS and DFS traversal in graphs?',
        answer:
          'BFS uses a Queue and visits nodes level-by-level, making it ideal for finding the shortest path in unweighted graphs. DFS uses Recursion/Stack and dives deep along each branch before backtracking.',
        category: 'DSA & Graphs',
        sourceTitle: 'Placement Essentials'
      },
      {
        question: 'What is the Bias-Variance tradeoff in Machine Learning?',
        answer:
          'High bias leads to underfitting (model is too simple to capture patterns). High variance leads to overfitting (model captures noise and training specifics). The goal is to minimize total error by balancing both.',
        category: 'AI / ML',
        sourceTitle: 'Machine Learning Core'
      },
      {
        question: 'Why is QuickSort preferred over MergeSort for arrays, and vice-versa for Linked Lists?',
        answer:
          'QuickSort has O(1) auxiliary space and excellent CPU cache locality for contiguous arrays. MergeSort does not require random access, making it optimal for sequential data structures like Linked Lists without extra memory overhead.',
        category: 'Algorithms',
        sourceTitle: 'Data Structures'
      },
      {
        question: 'Explain the ACID properties in Database Management Systems.',
        answer:
          'Atomicity (all or nothing transactions), Consistency (preserves data schema & constraints), Isolation (concurrent transactions execute without interference), Durability (committed changes persist across crashes).',
        category: 'DBMS',
        sourceTitle: 'Database Foundations'
      },
      {
        question: 'What is the key difference between Mutex and Semaphore?',
        answer:
          'A Mutex is a locking mechanism for a single thread at a time (ownership-based). A Semaphore is a signaling mechanism allowing multiple threads (up to a designated count N) to access a resource concurrently.',
        category: 'Operating Systems',
        sourceTitle: 'OS Concurrency'
      }
    ];

    return list.length > 0 ? [...list, ...defaults] : defaults;
  }, [notes]);

  const currentWarmup = useMemo(() => {
    if (warmupChallenges.length === 0) return null;
    return warmupChallenges[warmupIndex % warmupChallenges.length];
  }, [warmupChallenges, warmupIndex]);

  const handleNextWarmup = () => {
    setIsAnswerRevealed(false);
    setWarmupIndex((prev) => (prev + 1) % warmupChallenges.length);
  };

  const handleWarmupCorrect = () => {
    setWarmupStreak((prev) => {
      const next = prev + 1;
      try {
        localStorage.setItem('nexus_warmup_streak', String(next));
      } catch {}
      return next;
    });
    handleNextWarmup();
  };

  const explorerName = user?.displayName?.split(' ')[0] || 'Explorer';

  return (
    <div className="flex-1 overflow-y-auto p-3 sm:p-6 lg:p-8 space-y-4 sm:space-y-6 lg:space-y-8 max-w-6xl mx-auto animate-fade-in font-mono theme-text">
      {/* 1. Hero Greeting Banner */}
      <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-r from-slate-900 via-slate-900 to-indigo-950 border border-teal-500/30 p-4 sm:p-6 lg:p-8 shadow-2xl text-white">
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-64 h-64 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-1/3 -mb-10 w-64 h-64 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
          <div>
            <div className="flex items-center space-x-2 text-xs text-teal-400 font-bold mb-1.5 sm:mb-2">
              <span className="w-2 h-2 rounded-full bg-teal-400 animate-ping" />
              <span>{mountInfo.todayStr}</span>
              <span>•</span>
              <span className="text-slate-400 font-normal">Knowledge Vault</span>
            </div>

            <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight text-white">
              {mountInfo.greeting},{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-400 via-teal-300 to-indigo-300">
                {explorerName}
              </span>{' '}
              ✨
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl leading-relaxed">
              Your high-speed engineering documentation & placement vault. Review concepts, practice flashcards, and test recall with zero friction.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">
            <button
              onClick={() => setIsQuizModalOpen(true)}
              className="px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-400 hover:to-indigo-500 text-white font-bold text-xs shadow-lg shadow-purple-500/20 transition flex items-center space-x-1.5 sm:space-x-2"
            >
              <Brain className="w-4 h-4 text-purple-200" />
              <span>Quiz Arena</span>
            </button>

            <button
              onClick={() => setIsSearchOpen(true)}
              className="px-3.5 sm:px-4 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 font-bold text-xs border border-slate-700 transition flex items-center space-x-1.5 sm:space-x-2"
            >
              <Search className="w-4 h-4 text-teal-400" />
              <span>Search (Ctrl+K)</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Key Metrics Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-4">
        <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl theme-card border hover:border-teal-500/40 transition shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-1.5 sm:mb-2">
            <span className="text-[10px] sm:text-[11px] font-bold">TOTAL NOTES</span>
            <BookMarked className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-teal-500" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold theme-text">{notes.length}</div>
          <span className="text-[9px] sm:text-[10px] text-slate-500 truncate block">
            Across {folders.length} branches ({masteredNotesCount} mastered)
          </span>
        </div>

        <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl theme-card border hover:border-indigo-500/40 transition shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-1.5 sm:mb-2">
            <span className="text-[10px] sm:text-[11px] font-bold">BRANCHES</span>
            <Folder className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-400" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-indigo-500 dark:text-indigo-300">{folders.length}</div>
          <span className="text-[9px] sm:text-[10px] text-slate-500 truncate block">Subject-wise structure</span>
        </div>

        <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl theme-card border hover:border-emerald-500/40 transition shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-1.5 sm:mb-2">
            <span className="text-[10px] sm:text-[11px] font-bold">TASKS DONE</span>
            <CheckCircle2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-500" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-emerald-500 dark:text-emerald-300">{totalChecklistsCompleted}</div>
          <span className="text-[9px] sm:text-[10px] text-slate-500 truncate block">Checklist tasks</span>
        </div>

        <div className="p-3 sm:p-4 rounded-xl sm:rounded-2xl theme-card border hover:border-purple-500/40 transition shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-1.5 sm:mb-2">
            <span className="text-[10px] sm:text-[11px] font-bold">QUIZ ACCURACY</span>
            <Award className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-purple-400" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-purple-500 dark:text-purple-300">
            {quizzes.length > 0 ? `${quizAccuracy}%` : 'N/A'}
          </div>
          <span className="text-[9px] sm:text-[10px] text-slate-500 truncate block">{quizzes.length} tests taken</span>
        </div>
      </div>

      {/* 2.5 Placement Brain Warmup / Daily Recall Card */}
      <div className="relative overflow-hidden p-4 sm:p-6 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-indigo-950/90 via-slate-900 to-slate-950 border border-indigo-500/30 shadow-xl text-white">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center space-x-2.5">
            <span className="p-2 rounded-xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
              <Brain className="w-4 h-4" />
            </span>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="font-bold text-white text-sm sm:text-base">Placement Brain Warmup</h3>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 font-bold border border-indigo-500/30">
                  DAILY RECALL
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Sharpen conceptual recall with high-yield placement & interview concepts
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <span className="px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-800 text-[11px] text-slate-300 font-mono">
              🔥 Streak: <strong className="text-amber-400">{warmupStreak}</strong> solved
            </span>
            <button
              onClick={handleNextWarmup}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center space-x-1.5 transition"
              title="Next Question"
            >
              <Zap className="w-3.5 h-3.5 text-teal-400" />
              <span>Next</span>
            </button>
          </div>
        </div>

        {currentWarmup && (
          <div className="mt-4 p-4 rounded-2xl bg-slate-950/80 border border-slate-800/90 space-y-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-300 font-bold uppercase tracking-wider">
                {currentWarmup.category || 'Interview Concept'}
              </span>
              {currentWarmup.sourceTitle && (
                <span className="text-slate-400 truncate max-w-xs">
                  From: <strong className="text-slate-300">{currentWarmup.sourceTitle}</strong>
                </span>
              )}
            </div>

            <h4 className="text-white text-sm sm:text-base font-bold leading-snug">
              {currentWarmup.question}
            </h4>

            {isAnswerRevealed ? (
              <div className="mt-3 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-xs leading-relaxed animate-fade-in space-y-2">
                <div className="font-bold flex items-center space-x-1.5 text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Placement Concept Breakdown:</span>
                </div>
                <p className="text-slate-200 text-xs leading-relaxed">{currentWarmup.answer}</p>
                <div className="pt-1 flex items-center justify-between gap-2 flex-wrap">
                  {currentWarmup.sourceNoteId ? (
                    <button
                      onClick={() => setSelectedNoteId(currentWarmup.sourceNoteId)}
                      className="text-[11px] text-teal-400 hover:underline flex items-center space-x-1 font-semibold"
                    >
                      <span>Read Note in Depth →</span>
                    </button>
                  ) : (
                    <div />
                  )}
                  <button
                    onClick={handleWarmupCorrect}
                    className="px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-[10px] transition"
                  >
                    I Knew This! (+1 Streak)
                  </button>
                </div>
              </div>
            ) : (
              <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400 italic">
                  Think through your response before revealing the answer.
                </span>
                <button
                  onClick={() => setIsAnswerRevealed(true)}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md shadow-indigo-600/20 transition flex items-center space-x-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Reveal Answer & Placement Tip</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. Quick Resume Learning */}
      {resumeNote && (
        <div className="p-5 sm:p-6 rounded-3xl theme-card border border-teal-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xl">
          <div className="space-y-1.5 max-w-xl">
            <div className="flex items-center space-x-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-teal-500/15 text-teal-500 dark:text-teal-300 border border-teal-500/30">
                ⚡ QUICK RESUME
              </span>
              <span className="text-xs text-slate-400">{resumeNote.category}</span>
              <span className="text-slate-500">•</span>
              <span className="text-xs text-slate-500">{resumeNote.readTime || '5 min read'}</span>
            </div>
            <h3 className="text-lg sm:text-xl font-bold theme-text tracking-tight">
              {resumeNote.title}
            </h3>
            <p className="text-xs text-slate-400 line-clamp-2">
              {resumeNote.summary || resumeNote.content?.slice(0, 140).replace(/[#*`_>]/g, '')}
            </p>
          </div>

          <button
            onClick={() => setSelectedNoteId(resumeNote.id)}
            className="px-5 py-3 rounded-2xl bg-teal-500 hover:bg-teal-600 text-white font-bold text-xs transition flex items-center justify-center space-x-2 shrink-0 shadow-lg shadow-teal-500/20"
          >
            <span>Resume Reading</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 4. Starred / Bookmarked Notes Grid */}
      {starredNotes.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold theme-text uppercase tracking-wider flex items-center space-x-2">
              <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
              <span>Your Bookmarked Notes</span>
            </h3>
            <span className="text-xs text-slate-500">{starredNotes.length} pinned</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {starredNotes.map((note) => (
              <div
                key={note.id}
                onClick={() => setSelectedNoteId(note.id)}
                className="p-4 rounded-2xl theme-card border hover:border-amber-400/50 cursor-pointer transition shadow-sm group"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-500 dark:text-amber-300 border border-amber-500/20">
                    {note.category}
                  </span>
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                </div>
                <h4 className="font-bold theme-text text-sm line-clamp-1 group-hover:text-amber-400 transition">
                  {note.title}
                </h4>
                <p className="text-[11px] text-slate-400 line-clamp-2 mt-1">
                  {note.summary || note.content?.slice(0, 100).replace(/[#*`_>]/g, '')}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. Recently Added & Updated Notes */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold theme-text uppercase tracking-wider flex items-center space-x-2">
            <Clock className="w-4 h-4 text-teal-500" />
            <span>Recent Notes</span>
          </h3>
          <span className="text-xs text-slate-500">{notes.length} total in vault</span>
        </div>

        {notes.length === 0 ? (
          <div className="p-8 rounded-3xl theme-card border text-center text-slate-400">
            <BookMarked className="w-10 h-10 mx-auto mb-3 opacity-30 text-teal-500" />
            <h4 className="font-bold theme-text text-sm">Your Knowledge Vault is Ready</h4>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Click <strong>+ New Note</strong> (or press <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-teal-300">Ctrl+Shift+L</kbd>) to unlock Admin Mode, upload Markdown files, or click <strong>Contribute</strong> to submit study notes.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recentNotes.map((note) => (
              <div
                key={note.id}
                onClick={() => setSelectedNoteId(note.id)}
                className="p-4 rounded-2xl theme-card border hover:border-teal-500/50 cursor-pointer transition shadow-sm group"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-500/10 text-teal-500 dark:text-teal-300 border border-teal-500/20">
                    {note.category}
                  </span>
                  <span className="text-[10px] text-teal-500 dark:text-teal-400 font-medium font-mono" title={note.lastUpdated || 'Recent'}>
                    {formatNoteTimeAgo(note, mountInfo.nowMs)}
                  </span>
                </div>
                <h4 className="font-bold theme-text text-sm line-clamp-1 group-hover:text-teal-500 transition">
                  {note.title}
                </h4>
                <p className="text-[11px] text-slate-400 line-clamp-2 mt-1">
                  {note.summary || note.content?.slice(0, 100).replace(/[#*`_>]/g, '')}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 6. Interactive Tag Cloud */}
      {allTags.length > 0 && (
        <div className="p-5 rounded-3xl theme-card border space-y-3">
          <div className="flex items-center space-x-2 text-xs font-bold theme-text-secondary uppercase">
            <Tag className="w-3.5 h-3.5 text-teal-500" />
            <span>Tag Explorer</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {allTags.map((tag) => (
              <button
                key={tag}
                onClick={() => {
                  setSearchQuery(tag);
                  setIsSearchOpen(true);
                }}
                className="px-3 py-1 rounded-xl theme-subcard border hover:border-teal-500/50 text-xs theme-text-secondary hover:text-teal-500 transition font-mono"
              >
                #{tag}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
