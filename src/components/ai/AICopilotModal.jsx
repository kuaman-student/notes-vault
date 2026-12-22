import React, { useState, useMemo } from 'react';
import { useNotes } from '../../context/NotesContext';
import { SmartQuizEngine } from '../../services/smartQuizEngine';
import { Bot, Sparkles, Copy, Check, X, FileQuestion, Lightbulb, Zap, Eye, EyeOff } from 'lucide-react';

export default function AICopilotModal({ isOpen, onClose }) {
  const { activeNote } = useNotes();
  const [activeTab, setActiveTab] = useState('summary'); // 'summary', 'interview', 'eli5', 'cheatsheet'
  const [copied, setCopied] = useState(false);
  const [revealedAnswers, setRevealedAnswers] = useState({});

  const analysis = useMemo(() => {
    if (!activeNote || !activeNote.content) return null;
    const content = activeNote.content;
    const withoutCode = content.replace(/```[\s\S]*?```/g, '\n');

    const headings = withoutCode
      .split('\n')
      .filter((l) => /^#{2,3}\s+/.test(l.trim()))
      .map((l) => l.trim().replace(/^#+\s+/, '').replace(/[*_`]/g, ''));

    // Extract code languages
    const codeLanguages = [];
    const codeRegex = /```([a-zA-Z0-9_+-]*)/g;
    let codeMatch;
    let codeIdx = 0;
    while ((codeMatch = codeRegex.exec(content)) !== null) {
      if (codeIdx % 2 === 0 && codeMatch[1]) {
        codeLanguages.push(codeMatch[1].toUpperCase());
      }
      codeIdx++;
    }
    const uniqueLanguages = [...new Set(codeLanguages)];
    const hasMath = /\$[^$]+\$/.test(content);
    const wordCount = content.trim().split(/\s+/).filter(Boolean).length;

    // 1. High-signal Takeaways (Definitions -> Callouts -> Key bullets)
    const defs = SmartQuizEngine.extractDefinitionQuestions(content, activeNote);
    const callouts = SmartQuizEngine.extractCalloutQuestions(content, activeNote);
    const bullets = SmartQuizEngine.extractSectionBullets(content, activeNote);

    const summaryPoints = [];
    defs.slice(0, 3).forEach((d) => summaryPoints.push(`${d.term}: ${d.definition}`));
    callouts.slice(0, 2).forEach((c) => summaryPoints.push(`Key Tip: ${c.answer}`));
    if (summaryPoints.length < 3) {
      bullets.slice(0, 5 - summaryPoints.length).forEach((b) => summaryPoints.push(b.answer));
    }
    if (summaryPoints.length === 0) {
      const sentences = withoutCode
        .replace(/[#*`_>$-]/g, '')
        .split(/(?<=[.?!])\s+/)
        .filter((s) => s.length > 20 && s.length < 180)
        .slice(0, 3);
      summaryPoints.push(...(sentences.length > 0 ? sentences : [`Covers core fundamentals of ${activeNote.title}.`]));
    }

    // 2. Real Interview Q&As (Explicit Q&As + Table insights + Definitions + Headings)
    const explicitQAs = SmartQuizEngine.extractExplicitQA(content, activeNote);
    const tableQs = SmartQuizEngine.extractTableQuestions(content, activeNote);
    const interviewQuestions = [];

    explicitQAs.slice(0, 4).forEach((qa) => {
      interviewQuestions.push({
        q: qa.question,
        answer: qa.fullAnswer || qa.answer,
        hint: `Direct check from ${activeNote.title}`
      });
    });

    tableQs.slice(0, 3).forEach((tq) => {
      interviewQuestions.push({
        q: tq.question,
        answer: tq.answer,
        hint: tq.explanation
      });
    });

    defs.slice(0, 3).forEach((d) => {
      interviewQuestions.push({
        q: `Explain "${d.term}" and its significance in ${d.topic || activeNote.title}.`,
        answer: d.definition,
        hint: `Mention how it relates to ${d.topic || activeNote.title}.`
      });
    });

    if (interviewQuestions.length === 0) {
      headings.slice(0, 4).forEach((h) => {
        interviewQuestions.push({
          q: `Explain "${h}" in the context of ${activeNote.title}.`,
          answer: `Review the "${h}" section above for architecture details and trade-offs.`,
          hint: 'Walk through the problem it solves, inputs/outputs, and edge cases.'
        });
      });
    }

    if (interviewQuestions.length === 0) {
      interviewQuestions.push({
        q: `What core problem does ${activeNote.title} solve?`,
        answer: summaryPoints[0],
        hint: 'Start with a high-level summary before diving into examples.'
      });
    }

    // 3. Topic-Aware Intuitive Conceptual Breakdown
    const keyTerms = defs.map((d) => d.term).slice(0, 6);
    const pillarsList = headings.slice(0, 4);
    const eli5 = {
      overview: `Think of "${activeNote.title}" in two layers: the core building blocks (${
        keyTerms.length > 0 ? keyTerms.slice(0, 3).join(', ') : pillarsList.slice(0, 3).join(', ') || 'its foundational rules'
      }) and how they fit together step by step${
        pillarsList.length > 0 ? ` across ${pillarsList.join(' → ')}` : ''
      }.`,
      keyInsight: summaryPoints[0] || `Master the fundamental definitions first before memorizing edge cases.`,
      keyTerms
    };

    // 4. Cheat Sheet Telemetry
    const cheatSheet = [
      { label: 'Folder / Branch', val: activeNote.category || 'General' },
      { label: 'Content Size', val: `${wordCount} words (${activeNote.readTime || '5m read'})` },
      { label: 'Key Topics Covered', val: pillarsList.join(', ') || 'Single Topic Deep Dive' },
      { label: 'Code Languages', val: uniqueLanguages.length > 0 ? uniqueLanguages.join(', ') : 'Conceptual / Text' },
      { label: 'Math / LaTeX Formulas', val: hasMath ? 'Detected (KaTeX Rendered)' : 'None' },
      { label: 'Extracted Key Terms', val: keyTerms.length > 0 ? keyTerms.join(', ') : `${headings.length} headings` }
    ];

    return { summaryPoints, interviewQuestions, eli5, cheatSheet };
  }, [activeNote]);

  if (!isOpen || !activeNote) return null;

  const handleCopyText = () => {
    if (!analysis) return;
    const mdText = `# ${activeNote.title} — Study Cheat Sheet\n\n## Key Takeaways\n${analysis.summaryPoints
      .map((p) => `- ${p}`)
      .join('\n')}\n\n## Practice Questions\n${analysis.interviewQuestions
      .map((q, i) => `**Q${i + 1}:** ${q.q}\n**A:** ${q.answer}`)
      .join('\n\n')}\n`;
    navigator.clipboard.writeText(mdText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xl animate-fade-in">
      <div className="relative w-full max-w-2xl bg-slate-900 border border-teal-500/40 rounded-3xl shadow-2xl p-4 sm:p-8 flex flex-col max-h-[90vh] neon-glow-teal">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 sm:pb-4 border-b border-slate-800">
          <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-500 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-teal-500/30 shrink-0">
              <Bot className="w-5 h-5 animate-bounce" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center space-x-2">
                <h3 className="font-mono font-bold text-white text-sm sm:text-base truncate">
                  Smart Note Copilot
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30 hidden xs:inline">
                  Topic Analyzer
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-400 truncate max-w-[200px] sm:max-w-md">
                Analyzing: {activeNote.title}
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

        {/* Mode Tabs */}
        <div className="grid grid-cols-4 gap-1 sm:gap-1.5 my-3 sm:my-4 p-1 rounded-2xl bg-slate-950/80 border border-slate-800 text-[11px] sm:text-xs font-semibold text-center">
          <button
            onClick={() => setActiveTab('summary')}
            className={`py-2 px-1 rounded-xl transition flex items-center justify-center space-x-1 ${
              activeTab === 'summary' ? 'bg-teal-500 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Summary</span>
          </button>

          <button
            onClick={() => setActiveTab('interview')}
            className={`py-2 px-1 rounded-xl transition flex items-center justify-center space-x-1 ${
              activeTab === 'interview' ? 'bg-teal-500 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            <FileQuestion className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Q&A Prep</span>
          </button>

          <button
            onClick={() => setActiveTab('eli5')}
            className={`py-2 px-1 rounded-xl transition flex items-center justify-center space-x-1 ${
              activeTab === 'eli5' ? 'bg-teal-500 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Lightbulb className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Intuition</span>
          </button>

          <button
            onClick={() => setActiveTab('cheatsheet')}
            className={`py-2 px-1 rounded-xl transition flex items-center justify-center space-x-1 ${
              activeTab === 'cheatsheet' ? 'bg-teal-500 text-white shadow-sm' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Zap className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Telemetry</span>
          </button>
        </div>

        {/* Dynamic Content Output */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 rounded-2xl bg-slate-950/50 border border-slate-800 text-xs sm:text-sm leading-relaxed text-slate-200 space-y-3">
          {activeTab === 'summary' && (
            <div className="space-y-3">
              <h4 className="font-mono text-teal-400 font-bold text-xs uppercase tracking-wider">
                ⚡ Extracted High-Yield Takeaways:
              </h4>
              <ul className="space-y-2">
                {analysis?.summaryPoints.map((pt, i) => (
                  <li key={i} className="flex items-start space-x-2.5 p-2.5 rounded-xl bg-slate-900/70 border border-slate-800/80">
                    <span className="w-5 h-5 rounded-full bg-teal-500/20 text-teal-400 font-bold flex items-center justify-center shrink-0 mt-0.5 text-[11px]">
                      {i + 1}
                    </span>
                    <span className="text-slate-200 text-xs sm:text-sm">{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {activeTab === 'interview' && (
            <div className="space-y-3">
              <h4 className="font-mono text-indigo-400 font-bold text-xs uppercase tracking-wider">
                🎯 Interactive Recall & Interview Questions:
              </h4>
              <div className="space-y-2.5">
                {analysis?.interviewQuestions.map((item, idx) => {
                  const isShown = !!revealedAnswers[idx];
                  return (
                    <div key={idx} className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                      <p className="font-semibold text-white text-xs sm:text-sm">Q{idx + 1}: {item.q}</p>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] text-teal-400/80">💡 {item.hint}</span>
                        <button
                          onClick={() => setRevealedAnswers((p) => ({ ...p, [idx]: !isShown }))}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-teal-300 text-[11px] font-mono flex items-center space-x-1 shrink-0"
                        >
                          {isShown ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                          <span>{isShown ? 'Hide' : 'Answer'}</span>
                        </button>
                      </div>
                      {isShown && (
                        <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-xs animate-fade-in">
                          {item.answer}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'eli5' && (
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                <h4 className="font-mono text-amber-400 font-bold text-xs uppercase tracking-wider flex items-center space-x-1.5">
                  <Lightbulb className="w-4 h-4" />
                  <span>Mental Model & Core Intuition</span>
                </h4>
                <p className="text-slate-200 text-xs sm:text-sm leading-relaxed">
                  {analysis?.eli5.overview}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-teal-500/10 border border-teal-500/25 space-y-1">
                <span className="text-[10px] font-mono font-bold uppercase text-teal-400">Most Essential Point</span>
                <p className="text-xs text-slate-200 leading-relaxed">{analysis?.eli5.keyInsight}</p>
              </div>

              {analysis?.eli5.keyTerms.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {analysis.eli5.keyTerms.map((term, i) => (
                    <span key={i} className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-teal-300 font-mono text-[11px]">
                      {term}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'cheatsheet' && (
            <div className="space-y-2">
              <h4 className="font-mono text-emerald-400 font-bold text-xs uppercase tracking-wider">
                📋 Note Telemetry & Quick Reference:
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {analysis?.cheatSheet.map((item, i) => (
                  <div key={i} className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                    <span className="text-slate-400 text-[10px] block">{item.label}</span>
                    <span className="font-semibold text-white text-xs">{item.val}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 sm:pt-4 border-t border-slate-800 flex items-center justify-between gap-2">
          <button
            onClick={handleCopyText}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied Markdown!' : 'Copy Cheat Sheet'}</span>
          </button>

          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-teal-500 hover:bg-teal-600 text-white font-semibold text-xs shadow-md shadow-teal-500/20 transition"
          >
            Close Copilot
          </button>
        </div>
      </div>
    </div>
  );
}
