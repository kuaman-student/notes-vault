import React from 'react';
import { useNotes } from '../../context/NotesContext';
import { useSecurity } from '../../context/SecurityContext';
import {
  FileText,
  ChevronRight,
  ChevronDown,
  Plus,
  FolderPlus,
  Trash2,
  Star
} from 'lucide-react';

function countBranchNotes(folderId, folders, notes) {
  let total = notes.filter((n) => n.folderId === folderId).length;
  folders.filter((f) => f.parentId === folderId).forEach((sub) => {
    total += countBranchNotes(sub.id, folders, notes);
  });
  return total;
}

function TreeNode({
  folder,
  folders,
  notes,
  depth = 0,
  isAdminUnlocked,
  onSelectNote,
  selectedNoteId,
  onToggleFolder,
  onCreateNoteInFolder,
  onCreateSubfolder,
  onDeleteFolder
}) {
  const childFolders = folders.filter((f) => f.parentId === folder.id);
  const folderNotes = notes.filter((n) => n.folderId === folder.id);
  const isExpanded = folder.isExpanded === true;
  const branchCount = countBranchNotes(folder.id, folders, notes);

  return (
    <div className="select-none">
      {/* Folder Header Row */}
      <div
        className={`group flex items-center justify-between py-1.5 px-2 rounded-xl cursor-pointer text-xs transition-colors ${
          isExpanded
            ? 'bg-slate-500/15 theme-text font-semibold'
            : 'theme-text-secondary hover:bg-slate-500/10'
        }`}
        style={{ paddingLeft: `${Math.max(8, depth * 14 + 8)}px` }}
        onClick={() => onToggleFolder(folder.id)}
      >
        <div className="flex items-center space-x-1.5 min-w-0">
          <span className="text-slate-400 shrink-0 p-0.5">
            {isExpanded ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5" />
            )}
          </span>

          <span className="text-sm shrink-0">{folder.icon || '📁'}</span>

          <span className="truncate tracking-tight font-medium uppercase text-[11px]">
            {folder.name}
          </span>

          {branchCount > 0 && (
            <span className="text-[9px] font-mono px-1.5 py-0.2 rounded-full bg-slate-500/15 text-slate-400 shrink-0">
              {branchCount}
            </span>
          )}
        </div>

        {/* Folder Quick Actions (Visible on mobile & desktop hover; passcode requested if locked) */}
        <div
          className="flex items-center space-x-1 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity shrink-0 ml-1"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => onCreateNoteInFolder(folder.id, folder.name)}
            className="p-1 rounded hover:bg-teal-500/20 text-slate-400 hover:text-teal-400 transition"
            title={isAdminUnlocked ? `New Note in "${folder.name}"` : `New Note in "${folder.name}" (Admin Unlock Required)`}
          >
            <Plus className="w-3 h-3" />
          </button>

          <button
            onClick={() => onCreateSubfolder(folder.id)}
            className="p-1 rounded hover:bg-teal-500/20 text-slate-400 hover:text-teal-400 transition"
            title={isAdminUnlocked ? `New Subfolder inside "${folder.name}"` : `New Subfolder inside "${folder.name}" (Admin Unlock Required)`}
          >
            <FolderPlus className="w-3 h-3" />
          </button>

          <button
            onClick={() => onDeleteFolder(folder.id, folder.name)}
            className="p-1 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-400 transition"
            title={isAdminUnlocked ? 'Delete Folder' : 'Delete Folder (Admin Unlock Required)'}
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Children: Subfolders & Notes */}
      {isExpanded && (
        <div className="relative">
          <div
            className="absolute left-0 top-0 bottom-0 border-l theme-border opacity-60"
            style={{ left: `${depth * 14 + 14}px` }}
          />

          {childFolders.map((subFolder) => (
            <TreeNode
              key={subFolder.id}
              folder={subFolder}
              folders={folders}
              notes={notes}
              depth={depth + 1}
              isAdminUnlocked={isAdminUnlocked}
              onSelectNote={onSelectNote}
              selectedNoteId={selectedNoteId}
              onToggleFolder={onToggleFolder}
              onCreateNoteInFolder={onCreateNoteInFolder}
              onCreateSubfolder={onCreateSubfolder}
              onDeleteFolder={onDeleteFolder}
            />
          ))}

          {folderNotes.map((note) => {
            const isSelected = selectedNoteId === note.id;
            return (
              <div
                key={note.id}
                onClick={() => onSelectNote(note.id)}
                className={`group flex items-center justify-between py-1.5 px-2 rounded-xl cursor-pointer text-xs transition-all ${
                  isSelected
                    ? 'theme-accent-pill font-medium shadow-sm border'
                    : 'text-slate-500 dark:text-slate-400 hover:bg-slate-500/10'
                }`}
                style={{ paddingLeft: `${(depth + 1) * 14 + 12}px` }}
              >
                <div className="flex items-center space-x-2 min-w-0">
                  <FileText
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isSelected ? 'text-teal-500' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate text-xs">{note.title}</span>
                </div>

                <div className="flex items-center space-x-1 shrink-0 ml-1">
                  {note.status === 'pending_approval' && (
                    <span className="text-[9px] px-1 rounded bg-amber-500/20 text-amber-400 font-mono">
                      Pending
                    </span>
                  )}
                  {note.isBookmarked && (
                    <Star className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />
                  )}
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      note.revisionStatus === 'mastered'
                        ? 'bg-emerald-400'
                        : note.revisionStatus === 'need_revision'
                        ? 'bg-amber-400'
                        : 'bg-sky-400'
                    }`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function SidebarTree({ onCloseMobile }) {
  const {
    folders,
    notes,
    selectedNoteId,
    setSelectedNoteId,
    toggleFolderExpansion,
    setIsEditorOpen,
    setEditingNote,
    setIsFolderModalOpen,
    setFolderModalParentId,
    deleteFolder
  } = useNotes();

  const { isUnlocked, requireAuth } = useSecurity();

  const rootFolders = folders.filter((f) => !f.parentId);
  const unassignedNotes = notes.filter((n) => !n.folderId);

  const handleSelectNote = (noteId) => {
    setSelectedNoteId(noteId);
    if (window.innerWidth < 1024 && onCloseMobile) {
      onCloseMobile();
    }
  };

  const handleCreateNoteInFolder = (folderId, folderName) => {
    requireAuth(() => {
      setEditingNote({
        folderId,
        category: folderName,
        title: '',
        content: `# New Note in ${folderName}\n\nWrite your notes here in Markdown.\n`
      });
      setIsEditorOpen(true);
    });
  };

  const handleCreateSubfolder = (parentFolderId) => {
    requireAuth(() => {
      setFolderModalParentId(parentFolderId);
      setIsFolderModalOpen(true);
    });
  };

  const handleDeleteFolder = (folderId, folderName) => {
    requireAuth(() => {
      if (confirm(`Delete folder "${folderName}" and all its subfolders? Notes will be moved to root.`)) {
        deleteFolder(folderId);
      }
    });
  };

  if (rootFolders.length === 0 && unassignedNotes.length === 0) {
    return (
      <div className="p-6 text-center text-xs text-slate-400 font-mono space-y-2">
        <FileText className="w-8 h-8 mx-auto opacity-30 text-teal-500" />
        <p>Vault is currently empty.</p>
      </div>
    );
  }

  return (
    <div className="space-y-0.5 p-1">
      {rootFolders.map((rootFolder) => (
        <TreeNode
          key={rootFolder.id}
          folder={rootFolder}
          folders={folders}
          notes={notes}
          depth={0}
          isAdminUnlocked={isUnlocked}
          onSelectNote={handleSelectNote}
          selectedNoteId={selectedNoteId}
          onToggleFolder={toggleFolderExpansion}
          onCreateNoteInFolder={handleCreateNoteInFolder}
          onCreateSubfolder={handleCreateSubfolder}
          onDeleteFolder={handleDeleteFolder}
        />
      ))}

      {unassignedNotes.length > 0 && (
        <div className="pt-2 mt-2 border-t theme-border">
          <div className="px-2 py-1 text-[10px] uppercase tracking-wider font-semibold text-slate-400">
            Root Notes ({unassignedNotes.length})
          </div>
          {unassignedNotes.map((note) => {
            const isSelected = selectedNoteId === note.id;
            return (
              <div
                key={note.id}
                onClick={() => handleSelectNote(note.id)}
                className={`flex items-center justify-between py-1.5 px-3 rounded-xl cursor-pointer text-xs transition-colors ${
                  isSelected
                    ? 'theme-accent-pill font-medium shadow-sm border'
                    : 'text-slate-500 dark:text-slate-400 hover:bg-slate-500/10'
                }`}
              >
                <div className="flex items-center space-x-2 min-w-0">
                  <FileText
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isSelected ? 'text-teal-500' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{note.title}</span>
                </div>
                <div className="flex items-center space-x-1 shrink-0 ml-1">
                  {note.status === 'pending_approval' && (
                    <span className="text-[9px] px-1 rounded bg-amber-500/20 text-amber-400 font-mono">
                      Pending
                    </span>
                  )}
                  {note.isBookmarked && (
                    <Star className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
