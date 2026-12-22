import React from 'react';
import { useNotes } from '../../context/NotesContext';
import { X, Play, Pause, RotateCcw, Timer, Flame } from 'lucide-react';

const POMODORO_DURATIONS = {
  focus: 25 * 60,
  shortBreak: 5 * 60,
  longBreak: 15 * 60
};

export default function PomodoroTimerModal({ isOpen, onClose }) {
  const {
    pomodoroMode,
    pomodoroTimeLeft,
    pomodoroIsRunning,
    pomodoroSessions,
    setPomodoroTimerMode,
    togglePomodoro,
    resetPomodoro
  } = useNotes();

  if (!isOpen) return null;

  const minutes = Math.floor(pomodoroTimeLeft / 60);
  const seconds = pomodoroTimeLeft % 60;
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  const totalDuration = POMODORO_DURATIONS[pomodoroMode] || POMODORO_DURATIONS.focus;
  const progressPercent = ((totalDuration - pomodoroTimeLeft) / totalDuration) * 100;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xl animate-fade-in">
      <div className="relative w-full max-w-md bg-slate-900 border border-teal-500/40 rounded-3xl shadow-2xl p-5 sm:p-8 flex flex-col items-center neon-glow-teal">
        <div className="w-full flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center space-x-2">
            <Timer className="w-5 h-5 text-teal-400" />
            <h3 className="font-mono font-bold text-white text-sm sm:text-base uppercase tracking-wider">
              Neural Focus HUD
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Selector */}
        <div className="flex space-x-1.5 sm:space-x-2 my-4 sm:my-5 p-1 bg-slate-950 rounded-2xl border border-slate-800 text-[11px] sm:text-xs font-mono">
          <button
            onClick={() => setPomodoroTimerMode('focus')}
            className={`px-3 py-1.5 rounded-xl transition ${
              pomodoroMode === 'focus' ? 'bg-teal-500 text-white font-bold shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            25m Focus
          </button>
          <button
            onClick={() => setPomodoroTimerMode('shortBreak')}
            className={`px-3 py-1.5 rounded-xl transition ${
              pomodoroMode === 'shortBreak' ? 'bg-indigo-500 text-white font-bold shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            5m Break
          </button>
          <button
            onClick={() => setPomodoroTimerMode('longBreak')}
            className={`px-3 py-1.5 rounded-xl transition ${
              pomodoroMode === 'longBreak' ? 'bg-purple-500 text-white font-bold shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            15m Rest
          </button>
        </div>

        {/* Circular Progress Display */}
        <div className="relative w-52 h-52 sm:w-56 sm:h-56 flex items-center justify-center my-2 sm:my-3">
          <svg className="w-full h-full transform -rotate-90" viewBox="0 0 224 224">
            <circle cx="112" cy="112" r="95" stroke="#1e293b" strokeWidth="10" fill="transparent" />
            <circle
              cx="112"
              cy="112"
              r="95"
              stroke={pomodoroMode === 'focus' ? '#14b8a6' : '#6366f1'}
              strokeWidth="10"
              strokeDasharray={2 * Math.PI * 95}
              strokeDashoffset={2 * Math.PI * 95 * (1 - progressPercent / 100)}
              strokeLinecap="round"
              fill="transparent"
              className="transition-all duration-500"
            />
          </svg>

          <div className="absolute flex flex-col items-center">
            <span className="font-mono text-4xl sm:text-5xl font-black text-white tracking-tighter">
              {formattedTime}
            </span>
            <span className="text-[11px] font-mono uppercase tracking-widest text-teal-400 mt-1">
              {pomodoroIsRunning ? '● ACTIVE FLOW' : '⏸ PAUSED'}
            </span>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center space-x-4 my-3">
          <button
            onClick={resetPomodoro}
            className="p-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
            title="Reset"
          >
            <RotateCcw className="w-5 h-5" />
          </button>

          <button
            onClick={togglePomodoro}
            className={`px-7 sm:px-8 py-3.5 rounded-2xl font-mono font-bold text-sm text-white shadow-lg transition flex items-center space-x-2 ${
              pomodoroIsRunning
                ? 'bg-amber-500 hover:bg-amber-600 shadow-amber-500/25'
                : 'bg-teal-500 hover:bg-teal-600 shadow-teal-500/25'
            }`}
          >
            {pomodoroIsRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span>{pomodoroIsRunning ? 'Pause' : 'Start Focus'}</span>
          </button>
        </div>

        <div className="mt-3 flex items-center space-x-1.5 text-xs font-mono text-amber-400 bg-amber-500/10 px-3 py-1.5 rounded-xl border border-amber-500/20">
          <Flame className="w-4 h-4 fill-amber-400" />
          <span>
            Sessions Completed Today: <strong>{pomodoroSessions}</strong>
          </span>
        </div>
        <p className="text-[10px] text-slate-500 mt-2 font-mono text-center">
          Timer keeps running in the navbar even when closed!
        </p>
      </div>
    </div>
  );
}
