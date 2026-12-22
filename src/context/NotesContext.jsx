import React, { createContext, useContext, useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { StorageService, DEFAULT_CATEGORIES } from '../services/storageService';
import { FirebaseService } from '../services/firebaseService';
import { INITIAL_FOLDERS } from '../data/initialNotes';
import { useAuth } from './AuthContext';
import confetti from 'canvas-confetti';

const NotesContext = createContext();

const POMODORO_DURATIONS = {
  focus: 25 * 60,
  shortBreak: 5 * 60,
  longBreak: 15 * 60
};

function getQuizCacheKey(uid) {
  return uid ? `nexus_user_quizzes_${uid}` : 'nexus_guest_quizzes';
}

function getChecklistCacheKey(uid) {
  return uid ? `nexus_user_checklists_${uid}` : 'nexus_guest_checklists';
}

function readLocalJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function NotesProvider({ children }) {
  const { user } = useAuth();
  const userUid = user?.uid || null;
  const userUidRef = useRef(userUid);
  useEffect(() => {
    userUidRef.current = userUid;
  }, [userUid]);

  const [userProgress, setUserProgress] = useState(() =>
    readLocalJson(userUid ? `nexus_user_progress_${userUid}` : 'nexus_guest_progress', {})
  );
  const [isContributeModalOpen, setIsContributeModalOpen] = useState(false);
  const [rawNotes, setRawNotes] = useState([]);
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [rawFolders, setRawFolders] = useState(INITIAL_FOLDERS);
  const [expandedFolderIds, setExpandedFolderIds] = useState(() => new Set());
  const [quizzes, setQuizzes] = useState(() => readLocalJson(getQuizCacheKey(userUid), []));
  const [isLoading, setIsLoading] = useState(true);
  const [cloudSyncStatus, setCloudSyncStatus] = useState('connecting');

  // Interactive Checklist Persistence (per-user + synced to Firestore userProgress)
  const [localChecklists, setLocalChecklists] = useState(() =>
    readLocalJson(getChecklistCacheKey(userUid), {})
  );

  // Shared Pomodoro Focus Timer State
  const [pomodoroMode, setPomodoroMode] = useState('focus');
  const [pomodoroTimeLeft, setPomodoroTimeLeft] = useState(POMODORO_DURATIONS.focus);
  const [pomodoroIsRunning, setPomodoroIsRunning] = useState(false);
  const [pomodoroSessions, setPomodoroSessions] = useState(0);

  useEffect(() => {
    if (!pomodoroIsRunning) return;
    const interval = setInterval(() => {
      setPomodoroTimeLeft((prev) => {
        if (prev <= 1) {
          setPomodoroIsRunning(false);
          try {
            confetti({ particleCount: 120, spread: 80, origin: { y: 0.6 } });
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) {
              const audioCtx = new AudioCtx();
              const osc = audioCtx.createOscillator();
              osc.type = 'sine';
              osc.frequency.setValueAtTime(800, audioCtx.currentTime);
              osc.connect(audioCtx.destination);
              osc.start();
              osc.stop(audioCtx.currentTime + 0.4);
            }
          } catch {}

          setPomodoroMode((currMode) => {
            if (currMode === 'focus') {
              setPomodoroSessions((s) => s + 1);
              setPomodoroTimeLeft(POMODORO_DURATIONS.shortBreak);
              return 'shortBreak';
            }
            setPomodoroTimeLeft(POMODORO_DURATIONS.focus);
            return 'focus';
          });
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [pomodoroIsRunning]);

  const setPomodoroTimerMode = useCallback((newMode) => {
    setPomodoroMode(newMode);
    setPomodoroIsRunning(false);
    setPomodoroTimeLeft(POMODORO_DURATIONS[newMode] || POMODORO_DURATIONS.focus);
  }, []);

  const togglePomodoro = useCallback(() => {
    setPomodoroIsRunning((prev) => !prev);
  }, []);

  const resetPomodoro = useCallback(() => {
    setPomodoroIsRunning(false);
    setPomodoroTimeLeft(POMODORO_DURATIONS[pomodoroMode] || POMODORO_DURATIONS.focus);
  }, [pomodoroMode]);

  // Decoupled Folder Expansion State (default closed so only root folders show)
  const folders = useMemo(() => {
    return rawFolders.map((f) => ({
      ...f,
      isExpanded: expandedFolderIds.has(f.id)
    }));
  }, [rawFolders, expandedFolderIds]);

  const [sidebarViewMode, setSidebarViewMode] = useState('tree');

  const getNoteIdFromHash = () => {
    try {
      const hash = window.location.hash;
      const match = hash.match(/^#note=(.+)$/);
      return match ? decodeURIComponent(match[1]) : null;
    } catch {
      return null;
    }
  };

  const [selectedNoteId, setSelectedNoteIdState] = useState(() => getNoteIdFromHash());
  const [lastViewedNoteId, setLastViewedNoteId] = useState(() => {
    return localStorage.getItem('nexus_last_viewed_note_id') || null;
  });
  const [selectedFolderId, setSelectedFolderId] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedTag, setSelectedTag] = useState(null);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Merge per-user Firestore checklists with local cache
  const noteChecklists = useMemo(() => {
    const merged = { ...localChecklists };
    Object.entries(userProgress || {}).forEach(([nId, prog]) => {
      if (prog && prog.checklist && typeof prog.checklist === 'object') {
        merged[nId] = { ...(merged[nId] || {}), ...prog.checklist };
      }
    });
    return merged;
  }, [localChecklists, userProgress]);

  const toggleChecklistItem = async (noteId, itemIndex) => {
    if (!noteId) return;
    const currentNoteChecks = noteChecklists[noteId] ? { ...noteChecklists[noteId] } : {};
    const nextNoteChecks = {
      ...currentNoteChecks,
      [itemIndex]: !currentNoteChecks[itemIndex]
    };

    setLocalChecklists((prev) => {
      const updated = { ...prev, [noteId]: nextNoteChecks };
      try {
        localStorage.setItem(getChecklistCacheKey(userUid), JSON.stringify(updated));
      } catch {}
      return updated;
    });

    setUserProgress((prev) => {
      const updated = {
        ...prev,
        [noteId]: {
          ...(prev[noteId] || {}),
          checklist: nextNoteChecks,
          updatedAt: new Date().toISOString()
        }
      };
      try {
        localStorage.setItem(
          userUid ? `nexus_user_progress_${userUid}` : 'nexus_guest_progress',
          JSON.stringify(updated)
        );
      } catch {}
      return updated;
    });

    if (userUid) {
      await FirebaseService.saveUserNoteProgress(userUid, noteId, {
        checklist: nextNoteChecks
      });
    }
  };

  const setSelectedNoteId = (id) => {
    setSelectedNoteIdState(id);
    if (id) {
      try {
        window.location.hash = `note=${encodeURIComponent(id)}`;
      } catch {}
      setLastViewedNoteId(id);
      try {
        localStorage.setItem('nexus_last_viewed_note_id', id);
      } catch {}
    } else {
      try {
        if (window.location.hash) {
          history.pushState(null, '', window.location.pathname + window.location.search);
        }
      } catch {
        window.location.hash = '';
      }
    }
  };

  useEffect(() => {
    const handleHashChange = () => {
      const noteId = getNoteIdFromHash();
      setSelectedNoteIdState(noteId);
      if (noteId) {
        setLastViewedNoteId(noteId);
        try {
          localStorage.setItem('nexus_last_viewed_note_id', noteId);
        } catch {}
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Modals & Tools
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isZenMode, setIsZenMode] = useState(false);
  const [isFlashcardsOpen, setIsFlashcardsOpen] = useState(false);
  const [isDatabaseModalOpen, setIsDatabaseModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [folderModalParentId, setFolderModalParentId] = useState(null);
  const [isGraphOpen, setIsGraphOpen] = useState(false);
  const [isAICopilotOpen, setIsAICopilotOpen] = useState(false);
  const [isPomodoroOpen, setIsPomodoroOpen] = useState(false);
  const [isScratchpadOpen, setIsScratchpadOpen] = useState(false);
  const [isCloudSyncOpen, setIsCloudSyncOpen] = useState(false);
  const [isQuizModalOpen, setIsQuizModalOpen] = useState(false);
  const [quizSelectedNoteIds, setQuizSelectedNoteIds] = useState([]);
  const [scratchpadText, setScratchpadText] = useState(() => StorageService.getScratchpad());
  const [editingNote, setEditingNote] = useState(null);

  // Load notes, folders & categories on mount with Firebase Cloud sync
  useEffect(() => {
    let unsubscribeNotes = () => {};
    let unsubscribeFolders = () => {};

    async function loadData() {
      setIsLoading(true);
      try {
        if (!localStorage.getItem('nexus_empty_notes_flag_v2')) {
          await StorageService.clearAllNotesAndFolders();
          localStorage.setItem('nexus_empty_notes_flag_v2', 'true');
        }

        const [loadedCats, loadedFolders, loadedNotes, loadedQuizzes] = await Promise.all([
          StorageService.getAllCategories(),
          StorageService.getAllFolders(),
          StorageService.getAllNotes(),
          StorageService.getAllQuizzes()
        ]);

        setCategories(loadedCats.length > 0 ? loadedCats : DEFAULT_CATEGORIES);
        setRawFolders(loadedFolders || []);
        setRawNotes(loadedNotes || []);

        // Migrate any legacy guest quizzes once if guest cache is empty
        if (!userUidRef.current && loadedQuizzes && loadedQuizzes.length > 0) {
          const existingGuest = readLocalJson('nexus_guest_quizzes', []);
          if (existingGuest.length === 0) {
            try {
              localStorage.setItem('nexus_guest_quizzes', JSON.stringify(loadedQuizzes));
            } catch {}
            setQuizzes(loadedQuizzes);
          }
        }

        const hashNoteId = getNoteIdFromHash();
        if (hashNoteId && loadedNotes && loadedNotes.some((n) => n.id === hashNoteId)) {
          setSelectedNoteIdState(hashNoteId);
        }

        try {
          setCloudSyncStatus('syncing');
          const [cloudNotes, cloudFolders, cloudCategories] = await Promise.all([
            FirebaseService.fetchNotes(),
            FirebaseService.fetchFolders(),
            FirebaseService.fetchCategories()
          ]);

          if (cloudNotes && cloudNotes.length > 0) {
            setRawNotes(cloudNotes);
            await StorageService.saveAllNotes(cloudNotes);
            if (hashNoteId && cloudNotes.some((n) => n.id === hashNoteId)) {
              setSelectedNoteIdState(hashNoteId);
            }
          }
          if (cloudFolders && cloudFolders.length > 0) {
            setRawFolders(cloudFolders);
            await StorageService.saveAllFolders(cloudFolders);
          }
          if (cloudCategories && cloudCategories.length > 0) {
            setCategories(cloudCategories);
            await StorageService.saveAllCategories(cloudCategories);
          }

          setCloudSyncStatus('synced');
        } catch (cloudErr) {
          console.warn('Firebase initial cloud fetch notice:', cloudErr);
          setCloudSyncStatus('error');
        }

        unsubscribeNotes = FirebaseService.subscribeToNotes((liveNotes, meta) => {
          if (Array.isArray(liveNotes) && (!meta?.fromCache || liveNotes.length > 0)) {
            setRawNotes(liveNotes);
            StorageService.saveAllNotes(liveNotes);
          }
        });

        unsubscribeFolders = FirebaseService.subscribeToFolders((liveFolders, meta) => {
          if (Array.isArray(liveFolders) && (!meta?.fromCache || liveFolders.length > 0)) {
            setRawFolders(liveFolders);
            StorageService.saveAllFolders(liveFolders);
          }
        });
      } catch (err) {
        console.error('Failed to load data:', err);
      } finally {
        setIsLoading(false);
      }
    }

    loadData();

    return () => {
      unsubscribeNotes();
      unsubscribeFolders();
    };
  }, []);

  // Real-time synchronization of personalized user progress, checklists & scoped quizzes
  useEffect(() => {
    let unsubscribeUserProgress = () => {};
    let unsubscribeUserQuizzes = () => {};

    queueMicrotask(() => {
      if (userUid) {
        setUserProgress(readLocalJson(`nexus_user_progress_${userUid}`, {}));
        setLocalChecklists(readLocalJson(getChecklistCacheKey(userUid), {}));
        setQuizzes(readLocalJson(getQuizCacheKey(userUid), []));
      } else {
        setUserProgress(readLocalJson('nexus_guest_progress', {}));
        setLocalChecklists(readLocalJson(getChecklistCacheKey(null), {}));
        setQuizzes(readLocalJson(getQuizCacheKey(null), []));
      }
    });

    if (userUid) {
      unsubscribeUserProgress = FirebaseService.subscribeToUserProgress(userUid, (cloudProgress) => {
        if (cloudProgress) {
          setUserProgress(cloudProgress);
          try {
            localStorage.setItem(`nexus_user_progress_${userUid}`, JSON.stringify(cloudProgress));
          } catch {}
        }
      });

      unsubscribeUserQuizzes = FirebaseService.subscribeToUserQuizzes(userUid, (cloudQuizzes) => {
        if (cloudQuizzes) {
          setQuizzes(cloudQuizzes);
          try {
            localStorage.setItem(getQuizCacheKey(userUid), JSON.stringify(cloudQuizzes));
          } catch {}
        }
      });
    }

    return () => {
      unsubscribeUserProgress();
      unsubscribeUserQuizzes();
    };
  }, [userUid]);

  const updateScratchpad = (text) => {
    setScratchpadText(text);
    StorageService.saveScratchpad(text);
  };

  // Visibility filter: approved notes + current user's own pending contributions
  const publicNotes = useMemo(() => {
    return rawNotes.filter((n) => {
      if (n.status === 'pending_approval') {
        return userUid && n.authorUid === userUid;
      }
      return true;
    });
  }, [rawNotes, userUid]);

  // Personalized view of notes (strictly scoped per-user bookmarks & revisionStatus!)
  const notes = useMemo(() => {
    return publicNotes.map((note) => {
      const prog = userProgress[note.id];
      return {
        ...note,
        isBookmarked: prog?.isBookmarked !== undefined ? Boolean(prog.isBookmarked) : false,
        revisionStatus: prog?.revisionStatus || 'need_revision'
      };
    });
  }, [publicNotes, userProgress]);

  const activeNote = useMemo(() => {
    if (!notes.length || !selectedNoteId) return null;
    return notes.find((n) => n.id === selectedNoteId) || null;
  }, [notes, selectedNoteId]);

  const allTags = useMemo(() => {
    const tagSet = new Set();
    notes.forEach((n) => {
      if (Array.isArray(n.tags)) {
        n.tags.forEach((t) => tagSet.add(t));
      }
    });
    return Array.from(tagSet);
  }, [notes]);

  const filteredNotes = useMemo(() => {
    return notes.filter((note) => {
      if (selectedFolderId && note.folderId !== selectedFolderId) {
        return false;
      }
      if (selectedCategory !== 'All' && note.category !== selectedCategory) {
        return false;
      }
      if (selectedTag && (!note.tags || !note.tags.includes(selectedTag))) {
        return false;
      }
      if (statusFilter === 'bookmarked' && !note.isBookmarked) {
        return false;
      }
      if (statusFilter === 'mastered' && note.revisionStatus !== 'mastered') {
        return false;
      }
      if (statusFilter === 'need_revision' && note.revisionStatus !== 'need_revision') {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = (note.title || '').toLowerCase().includes(q);
        const matchesContent = (note.content || '').toLowerCase().includes(q);
        const matchesCategory = (note.category || '').toLowerCase().includes(q);
        const matchesTag = note.tags && note.tags.some((t) => t.toLowerCase().includes(q));
        if (!matchesTitle && !matchesContent && !matchesCategory && !matchesTag) {
          return false;
        }
      }
      return true;
    });
  }, [notes, selectedFolderId, selectedCategory, selectedTag, statusFilter, searchQuery]);

  // Manual 1-click cloud sync
  const syncCloudData = async () => {
    setCloudSyncStatus('syncing');
    try {
      const [cloudNotes, cloudFolders, cloudCategories] = await Promise.all([
        FirebaseService.fetchNotes(),
        FirebaseService.fetchFolders(),
        FirebaseService.fetchCategories()
      ]);

      if (cloudNotes.length === 0 && rawNotes.length > 0) {
        for (const n of rawNotes) {
          await FirebaseService.saveNote(n);
        }
      } else if (cloudNotes.length > 0) {
        setRawNotes(cloudNotes);
        await StorageService.saveAllNotes(cloudNotes);
      }

      if (cloudFolders.length === 0 && rawFolders.length > 0) {
        for (const f of rawFolders) {
          await FirebaseService.saveFolder(f);
        }
      } else if (cloudFolders.length > 0) {
        setRawFolders(cloudFolders);
        await StorageService.saveAllFolders(cloudFolders);
      }

      if (cloudCategories.length === 0 && categories.length > 0) {
        for (const c of categories) {
          await FirebaseService.saveCategory(c);
        }
      } else if (cloudCategories.length > 0) {
        setCategories(cloudCategories);
        await StorageService.saveAllCategories(cloudCategories);
      }

      setCloudSyncStatus('synced');
      return true;
    } catch (e) {
      setCloudSyncStatus('error');
      throw e;
    }
  };

  // --- FOLDERS HANDLERS ---
  const createFolder = async (folderData) => {
    const updated = await StorageService.createFolder(folderData);
    setRawFolders(updated);
    setIsFolderModalOpen(false);

    if (folderData.parentId) {
      setExpandedFolderIds((prev) => new Set([...prev, folderData.parentId]));
    }

    const createdFolder = updated[updated.length - 1];
    if (createdFolder) {
      FirebaseService.saveFolder(createdFolder);
    }

    return updated;
  };

  const deleteFolder = async (folderId) => {
    const {
      updatedFolders,
      updatedNotes,
      deletedFolderIds = [folderId],
      affectedNotes = []
    } = await StorageService.deleteFolder(folderId);

    setRawFolders(updatedFolders);
    setRawNotes(updatedNotes);
    if (deletedFolderIds.includes(selectedFolderId)) {
      setSelectedFolderId(null);
    }

    setExpandedFolderIds((prev) => {
      const next = new Set(prev);
      deletedFolderIds.forEach((fid) => next.delete(fid));
      return next;
    });

    // Delete folder AND all nested subfolders in Firestore + update affected notes
    await Promise.all([
      ...deletedFolderIds.map((fid) => FirebaseService.deleteFolder(fid)),
      ...affectedNotes.map((n) => FirebaseService.saveNote(n))
    ]);
  };

  const updateFolder = async (folderId, data) => {
    const updated = await StorageService.updateFolder(folderId, data);
    setRawFolders(updated);
    const target = updated.find((f) => f.id === folderId);
    if (target) {
      FirebaseService.saveFolder(target);
    }
  };

  const toggleFolderExpansion = (folderId) => {
    setExpandedFolderIds((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) {
        next.delete(folderId);
      } else {
        next.add(folderId);
      }
      return next;
    });
  };

  const expandAllFolders = () => {
    setExpandedFolderIds(new Set(rawFolders.map((f) => f.id)));
  };

  const collapseAllFolders = () => {
    setExpandedFolderIds(new Set());
  };

  const getFolderPath = (folderId) => {
    if (!folderId) return [];
    const path = [];
    let curr = folders.find((f) => f.id === folderId);
    const seen = new Set();
    while (curr && !seen.has(curr.id)) {
      seen.add(curr.id);
      path.unshift(curr);
      curr = curr.parentId ? folders.find((f) => f.id === curr.parentId) : null;
    }
    return path;
  };

  // --- CATEGORIES HANDLERS ---
  const addCategory = async (newCat) => {
    const updated = await StorageService.addCategory(newCat);
    setCategories(updated);
    const created = updated[updated.length - 1];
    if (created) {
      FirebaseService.saveCategory(created);
    }
    return updated;
  };

  const deleteCategory = async (catId) => {
    const targetCat = categories.find((c) => c.id === catId);
    if (!targetCat) return;

    const updatedCats = await StorageService.deleteCategory(catId);
    setCategories(updatedCats);

    if (selectedCategory === targetCat.name) {
      setSelectedCategory('All');
    }

    const updatedNotes = rawNotes.map((n) =>
      n.category === targetCat.name ? { ...n, category: 'General' } : n
    );
    await StorageService.saveAllNotes(updatedNotes);
    setRawNotes(updatedNotes);

    FirebaseService.deleteCategory(catId);
  };

  const updateCategory = async (catId, data) => {
    const updatedCats = await StorageService.updateCategory(catId, data);
    setCategories(updatedCats);
    const target = updatedCats.find((c) => c.id === catId);
    if (target) {
      FirebaseService.saveCategory(target);
    }
  };

  // --- NOTES HANDLERS ---
  const saveNote = async (noteData) => {
    const cleanData = {
      ...noteData,
      status: noteData.status || 'approved'
    };
    const updatedNotes = await StorageService.saveNote(cleanData);
    setRawNotes(updatedNotes);
    const savedId = cleanData.id || updatedNotes[0]?.id;
    setSelectedNoteId(savedId);
    setEditingNote(null);
    setIsEditorOpen(false);

    const savedTarget = updatedNotes.find((n) => n.id === savedId);
    if (savedTarget) {
      FirebaseService.saveNote(savedTarget);
    }
  };

  const deleteNote = async (noteId) => {
    const updatedNotes = await StorageService.deleteNote(noteId);
    setRawNotes(updatedNotes);
    if (selectedNoteId === noteId) {
      setSelectedNoteId(null);
    }
    FirebaseService.deleteNote(noteId);
  };

  const toggleBookmark = async (noteId) => {
    const currentProg = userProgress[noteId];
    const currentBookmarked = currentProg?.isBookmarked !== undefined ? Boolean(currentProg.isBookmarked) : false;
    const nextBookmarked = !currentBookmarked;

    setUserProgress((prev) => {
      const updated = {
        ...prev,
        [noteId]: {
          ...(prev[noteId] || {}),
          isBookmarked: nextBookmarked,
          updatedAt: new Date().toISOString()
        }
      };
      try {
        localStorage.setItem(
          userUid ? `nexus_user_progress_${userUid}` : 'nexus_guest_progress',
          JSON.stringify(updated)
        );
      } catch {}
      return updated;
    });

    if (userUid) {
      await FirebaseService.saveUserNoteProgress(userUid, noteId, {
        isBookmarked: nextBookmarked
      });
    }
  };

  const updateRevisionStatus = async (noteId, status) => {
    if (status === 'mastered') {
      try {
        confetti({
          particleCount: 90,
          spread: 75,
          origin: { y: 0.6 }
        });
      } catch {}
    }

    setUserProgress((prev) => {
      const updated = {
        ...prev,
        [noteId]: {
          ...(prev[noteId] || {}),
          revisionStatus: status,
          lastStudiedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      };
      try {
        localStorage.setItem(
          userUid ? `nexus_user_progress_${userUid}` : 'nexus_guest_progress',
          JSON.stringify(updated)
        );
      } catch {}
      return updated;
    });

    if (userUid) {
      await FirebaseService.saveUserNoteProgress(userUid, noteId, {
        revisionStatus: status,
        lastStudiedAt: new Date().toISOString()
      });
    }
  };

  const importMarkdownFiles = async (files, targetFolderId = null, defaultCategory = 'General') => {
    const folderObj = folders.find((f) => f.id === targetFolderId);
    const derivedCat = folderObj ? folderObj.name : defaultCategory;
    const newNotes = [];
    for (const file of files) {
      const text = await file.text();
      const parsed = StorageService.parseMarkdownFile(file.name, text, targetFolderId, derivedCat);
      parsed.status = 'approved';
      newNotes.push(parsed);
      FirebaseService.saveNote(parsed);
    }

    const combined = [...newNotes, ...rawNotes];
    await StorageService.saveAllNotes(combined);
    setRawNotes(combined);
    if (newNotes.length > 0) {
      setSelectedNoteId(newNotes[0].id);
    }
    return newNotes.length;
  };

  const importJSONBackup = async (file) => {
    const text = await file.text();
    const data = JSON.parse(text);
    if (data.notes && Array.isArray(data.notes)) {
      const preparedNotes = data.notes.map((n) => ({ ...n, status: n.status || 'approved' }));
      await StorageService.saveAllNotes(preparedNotes);
      setRawNotes(preparedNotes);

      if (data.folders && Array.isArray(data.folders)) {
        await StorageService.saveAllFolders(data.folders);
        setRawFolders(data.folders);
        for (const f of data.folders) {
          FirebaseService.saveFolder(f);
        }
      }
      if (data.categories && Array.isArray(data.categories)) {
        await StorageService.saveAllCategories(data.categories);
        setCategories(data.categories);
        for (const c of data.categories) {
          FirebaseService.saveCategory(c);
        }
      }
      if (preparedNotes.length > 0) setSelectedNoteId(preparedNotes[0].id);

      for (const n of preparedNotes) {
        FirebaseService.saveNote(n);
      }
      return preparedNotes.length;
    } else if (Array.isArray(data)) {
      const preparedNotes = data.map((n) => ({ ...n, status: n.status || 'approved' }));
      await StorageService.saveAllNotes(preparedNotes);
      setRawNotes(preparedNotes);
      if (preparedNotes.length > 0) setSelectedNoteId(preparedNotes[0].id);
      for (const n of preparedNotes) {
        FirebaseService.saveNote(n);
      }
      return preparedNotes.length;
    }
    throw new Error('Invalid JSON format');
  };

  const clearAllNotes = async () => {
    for (const n of rawNotes) {
      await FirebaseService.deleteNote(n.id);
    }
    for (const f of rawFolders) {
      await FirebaseService.deleteFolder(f.id);
    }
    await StorageService.clearAllNotesAndFolders();
    setRawNotes([]);
    setRawFolders([]);
    setExpandedFolderIds(new Set());
    setSelectedNoteId(null);
  };

  const clearLocalBrowserCache = async () => {
    await StorageService.clearAllNotesAndFolders();
    await StorageService.clearAllQuizzes();
    localStorage.removeItem('nexus_guest_quizzes');
    localStorage.removeItem('nexus_guest_progress');
    localStorage.removeItem('nexus_guest_checklists');
    await syncCloudData();
  };

  const exportAllJSON = () => {
    const approvedNotes = rawNotes.filter((n) => n.status !== 'pending_approval');
    StorageService.exportAsJSON(approvedNotes, categories, rawFolders);
  };

  // --- QUIZ & EXAM ARENA HANDLERS (STRICTLY USER-SCOPED) ---
  const saveQuizAttempt = async (quizData) => {
    const record = {
      ...quizData,
      timestamp: quizData.timestamp || Date.now()
    };
    const key = getQuizCacheKey(userUid);
    const updated = [record, ...quizzes.filter((q) => q.id !== record.id)];
    setQuizzes(updated);
    try {
      localStorage.setItem(key, JSON.stringify(updated));
    } catch {}

    if (userUid) {
      await FirebaseService.saveUserQuiz(userUid, record);
    } else {
      await StorageService.saveAllQuizzes(updated);
    }
    return updated;
  };

  const deleteQuizAttempt = async (quizId) => {
    const key = getQuizCacheKey(userUid);
    const updated = quizzes.filter((q) => q.id !== quizId);
    setQuizzes(updated);
    try {
      localStorage.setItem(key, JSON.stringify(updated));
    } catch {}

    if (userUid) {
      await FirebaseService.deleteUserQuiz(userUid, quizId);
    } else {
      await StorageService.saveAllQuizzes(updated);
    }
    return updated;
  };

  const clearAllQuizAttempts = async () => {
    const key = getQuizCacheKey(userUid);
    if (userUid) {
      for (const q of quizzes) {
        await FirebaseService.deleteUserQuiz(userUid, q.id);
      }
    } else {
      await StorageService.clearAllQuizzes();
    }
    localStorage.removeItem(key);
    setQuizzes([]);
  };

  const openQuizForNote = (noteId) => {
    setQuizSelectedNoteIds([noteId]);
    setIsQuizModalOpen(true);
  };

  return (
    <NotesContext.Provider
      value={{
        notes,
        filteredNotes,
        folders,
        categories,
        quizzes,
        isLoading,
        cloudSyncStatus,
        activeNote,
        selectedNoteId,
        setSelectedNoteId,
        selectedFolderId,
        setSelectedFolderId,
        selectedCategory,
        setSelectedCategory,
        selectedTag,
        setSelectedTag,
        statusFilter,
        setStatusFilter,
        searchQuery,
        setSearchQuery,
        allTags,
        sidebarViewMode,
        setSidebarViewMode,
        syncCloudData,
        isCloudSyncOpen,
        setIsCloudSyncOpen,
        isQuizModalOpen,
        setIsQuizModalOpen,
        quizSelectedNoteIds,
        setQuizSelectedNoteIds,
        saveQuizAttempt,
        deleteQuizAttempt,
        clearAllQuizAttempts,
        openQuizForNote,
        createFolder,
        deleteFolder,
        updateFolder,
        toggleFolderExpansion,
        expandAllFolders,
        collapseAllFolders,
        getFolderPath,
        isFolderModalOpen,
        setIsFolderModalOpen,
        folderModalParentId,
        setFolderModalParentId,
        addCategory,
        deleteCategory,
        updateCategory,
        saveNote,
        deleteNote,
        toggleBookmark,
        updateRevisionStatus,
        importMarkdownFiles,
        importJSONBackup,
        exportAllJSON,
        clearAllNotes,
        clearLocalBrowserCache,
        scratchpadText,
        updateScratchpad,
        isScratchpadOpen,
        setIsScratchpadOpen,
        isSearchOpen,
        setIsSearchOpen,
        isEditorOpen,
        setIsEditorOpen,
        isUploadOpen,
        setIsUploadOpen,
        isZenMode,
        setIsZenMode,
        isFlashcardsOpen,
        setIsFlashcardsOpen,
        isDatabaseModalOpen,
        setIsDatabaseModalOpen,
        isCategoryModalOpen,
        setIsCategoryModalOpen,
        isGraphOpen,
        setIsGraphOpen,
        isAICopilotOpen,
        setIsAICopilotOpen,
        isPomodoroOpen,
        setIsPomodoroOpen,
        pomodoroMode,
        pomodoroTimeLeft,
        pomodoroIsRunning,
        pomodoroSessions,
        setPomodoroTimerMode,
        togglePomodoro,
        resetPomodoro,
        editingNote,
        setEditingNote,
        noteChecklists,
        toggleChecklistItem,
        lastViewedNoteId,
        userProgress,
        isContributeModalOpen,
        setIsContributeModalOpen
      }}
    >
      {children}
    </NotesContext.Provider>
  );
}

export const useNotes = () => useContext(NotesContext);
