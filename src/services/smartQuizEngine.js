// Smart Context-Aware Quiz & Flashcard Extraction Engine
// Extracts real human-authored Q&As, Markdown Tables, Callouts, Bold Definitions, & Key Takeaways
// Code blocks are ignored for text-based parsing so Python/JS/SQL comments never produce fake questions.

function stripCodeBlocks(markdown) {
  if (!markdown) return '';
  return markdown.replace(/```[\s\S]*?```/g, '\n');
}

function cleanSnippet(text) {
  return (text || '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`>#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export const SmartQuizEngine = {
  /**
   * Parse <details><summary>...</summary>...</details> and **Q:** / **A:** blocks
   */
  extractExplicitQA(content, note) {
    const questions = [];
    if (!content) return questions;

    const detailsRegex = /<details[^>]*>\s*<summary[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi;
    let match;
    while ((match = detailsRegex.exec(content)) !== null) {
      const qText = cleanSnippet(match[1].replace(/<[^>]+>/g, ''))
        .replace(/^(Q\d*[:.]\s*|Question\s*:\s*)/i, '')
        .trim();
      const rawAnswer = cleanSnippet(match[2].replace(/<[^>]+>/g, ''))
        .replace(/^(A\d*[:.]\s*|Answer\s*:\s*)/i, '')
        .trim();

      if (qText.length > 5 && rawAnswer.length > 4) {
        questions.push({
          type: 'explicit_details',
          question: qText,
          answer: rawAnswer.length > 160 ? rawAnswer.slice(0, 157).trim() + '...' : rawAnswer,
          fullAnswer: rawAnswer,
          sourceNoteTitle: note.title,
          sourceNoteId: note.id,
          difficulty: 'Medium',
          priority: 1
        });
      }
    }

    const qaRegex = /\*\*(?:Q\d*|Question)\s*[:.]?\*\*\s*([^\n]+)\n+\*\*(?:A\d*|Answer)\s*[:.]?\*\*\s*([^\n]+)/gi;
    while ((match = qaRegex.exec(content)) !== null) {
      const qText = cleanSnippet(match[1]);
      const rawAnswer = cleanSnippet(match[2]);
      if (qText.length > 5 && rawAnswer.length > 4) {
        questions.push({
          type: 'explicit_qa',
          question: qText,
          answer: rawAnswer.length > 160 ? rawAnswer.slice(0, 157).trim() + '...' : rawAnswer,
          fullAnswer: rawAnswer,
          sourceNoteTitle: note.title,
          sourceNoteId: note.id,
          difficulty: 'Medium',
          priority: 1
        });
      }
    }

    return questions;
  },

  /**
   * Parse Markdown Tables into conceptual questions with same-table distractors
   */
  extractTableQuestions(content, note) {
    const questions = [];
    if (!content) return questions;

    const cleanContent = stripCodeBlocks(content);
    const lines = cleanContent.split('\n');
    let inTable = false;
    let tableRows = [];

    const processTable = (rows) => {
      if (rows.length < 3) return;
      const headers = rows[0].split('|').map((c) => cleanSnippet(c)).filter(Boolean);
      if (headers.length < 2) return;

      const dataRows = [];
      for (let i = 2; i < rows.length; i++) {
        const cols = rows[i].split('|').map((c) => cleanSnippet(c)).filter(Boolean);
        if (cols.length >= 2 && !/^[-:]+$/.test(cols[0])) {
          dataRows.push(cols);
        }
      }

      if (dataRows.length < 2) return;

      dataRows.forEach((row, rowIdx) => {
        const col0 = row[0];
        const col1 = row[1];

        if (col0.length >= 2 && col1.length >= 4) {
          const otherCol0s = [...new Set(dataRows.filter((_, idx) => idx !== rowIdx).map((r) => r[0]))];
          const otherCol1s = [...new Set(dataRows.filter((_, idx) => idx !== rowIdx).map((r) => r[1]))];

          if (otherCol0s.length >= 2) {
            questions.push({
              type: 'table_match',
              question: `In "${note.title}", which ${headers[0] || 'item'} corresponds to: "${col1}"?`,
              answer: col0,
              distractors: otherCol0s.slice(0, 3),
              isTermAnswer: true,
              explanation: `From "${note.title}": ${col0} matches ${headers[1] || 'property'} "${col1}".`,
              sourceNoteTitle: note.title,
              sourceNoteId: note.id,
              difficulty: 'Medium',
              priority: 2
            });
          }

          if (otherCol1s.length >= 2) {
            questions.push({
              type: 'table_function',
              question: `According to "${note.title}", what is the ${headers[1] || 'role'} of "${col0}"?`,
              answer: col1,
              distractors: otherCol1s.slice(0, 3),
              explanation: `From "${note.title}": ${col0} has ${headers[1] || 'role'}: "${col1}".`,
              sourceNoteTitle: note.title,
              sourceNoteId: note.id,
              difficulty: 'Medium',
              priority: 2
            });
          }
        }
      });
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (line.startsWith('|') && line.endsWith('|')) {
        inTable = true;
        tableRows.push(line);
      } else {
        if (inTable && tableRows.length >= 3) {
          processTable(tableRows);
        }
        inTable = false;
        tableRows = [];
      }
    }
    if (inTable && tableRows.length >= 3) {
      processTable(tableRows);
    }

    return questions;
  },

  /**
   * Parse Callout Boxes (> [!WARNING], > [!TIP], > ⚠️ Gotcha:)
   */
  extractCalloutQuestions(content, note) {
    const questions = [];
    if (!content) return questions;

    const cleanContent = stripCodeBlocks(content);
    const calloutRegex = />\s*(?:\[!(?:WARNING|CAUTION|TIP|NOTE|IMPORTANT)\]|(?:⚠️\s*Gotcha|💡\s*Tip|🎯\s*Interview Tip|⚡\s*Key Insight))[:\-–]?\s*([^\n]+)/gi;
    let match;

    while ((match = calloutRegex.exec(cleanContent)) !== null) {
      const calloutText = cleanSnippet(match[1]);
      if (calloutText.length > 18 && calloutText.length < 220) {
        questions.push({
          type: 'callout_insight',
          question: `Which key insight or best practice is highlighted in "${note.title}"?`,
          answer: calloutText,
          explanation: `Highlighted insight in "${note.title}": "${calloutText}"`,
          sourceNoteTitle: note.title,
          sourceNoteId: note.id,
          difficulty: 'Hard',
          priority: 3
        });
      }
    }

    return questions;
  },

  /**
   * Parse Bold Definitions across bullets, numbered lists, or standalone lines
   */
  extractDefinitionQuestions(content, note) {
    const questions = [];
    if (!content) return questions;

    const cleanContent = stripCodeBlocks(content);
    const lines = cleanContent.split('\n');
    let currentHeading = note.title;

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;

      if (line.startsWith('#')) {
        currentHeading = cleanSnippet(line.replace(/^#+\s*/, ''));
        continue;
      }

      const boldMatch = line.match(/^(?:[-*]|\d+\.)?\s*\*\*([^*]{2,45})\*\*[:\-–—]\s*(.{12,260})/);
      if (boldMatch) {
        const term = cleanSnippet(boldMatch[1]);
        const def = cleanSnippet(boldMatch[2]);

        if (
          term.length >= 2 &&
          term.split(/\s+/).length <= 5 &&
          def.length >= 12 &&
          !/^(q\d*|question|a\d*|answer)$/i.test(term)
        ) {
          questions.push({
            type: 'bold_definition',
            term,
            definition: def,
            topic: currentHeading,
            sourceNoteTitle: note.title,
            sourceNoteId: note.id,
            difficulty: 'Easy',
            priority: 4
          });
        }
      }
    }

    return questions;
  },

  /**
   * Fallback Extractor: Substantive Section Bullets (only used if higher-priority markup is sparse)
   */
  extractSectionBullets(content, note) {
    const facts = [];
    if (!content) return facts;

    const cleanContent = stripCodeBlocks(content);
    const lines = cleanContent.split('\n');
    let currentHeading = note.title;

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line.startsWith('#')) {
        currentHeading = cleanSnippet(line.replace(/^#+\s*/, ''));
        continue;
      }
      if (/^(?:[-*]|\d+\.)\s+/.test(line) && !line.includes('[ ]') && !line.includes('[x]')) {
        const factText = cleanSnippet(line.replace(/^(?:[-*]|\d+\.)\s+/, ''));
        if (factText.length >= 25 && factText.length <= 180) {
          facts.push({
            type: 'section_fact',
            question: `In "${note.title}" (${currentHeading}), which statement is accurate?`,
            answer: factText,
            topic: currentHeading,
            explanation: `Documented under "${currentHeading}" in "${note.title}": ${factText}`,
            sourceNoteTitle: note.title,
            sourceNoteId: note.id,
            difficulty: 'Medium',
            priority: 5
          });
        }
      }
    }

    return facts;
  },

  /**
   * Generate Flashcards with Deterministic IDs (preserves Spaced Repetition progress across opens!)
   */
  generateFlashcards(note) {
    if (!note || !note.content) return [];

    const flashcards = [];

    const explicitQAs = this.extractExplicitQA(note.content, note);
    explicitQAs.forEach((item, idx) => {
      flashcards.push({
        id: `${note.id}_exp_${idx}`,
        front: item.question,
        back: item.fullAnswer || item.answer,
        badge: 'INTERVIEW Q&A',
        badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
        sourceTitle: note.title,
        noteId: note.id
      });
    });

    const tableQs = this.extractTableQuestions(note.content, note);
    tableQs.forEach((item, idx) => {
      flashcards.push({
        id: `${note.id}_tbl_${idx}`,
        front: item.question,
        back: `${item.answer}\n\n💡 ${item.explanation}`,
        badge: 'TABLE INSIGHT',
        badgeColor: 'bg-teal-500/20 text-teal-300 border-teal-500/30',
        sourceTitle: note.title,
        noteId: note.id
      });
    });

    const callouts = this.extractCalloutQuestions(note.content, note);
    callouts.forEach((item, idx) => {
      flashcards.push({
        id: `${note.id}_cal_${idx}`,
        front: item.question,
        back: `⚠️ ${item.answer}`,
        badge: 'GOTCHA / TIP',
        badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
        sourceTitle: note.title,
        noteId: note.id
      });
    });

    const definitions = this.extractDefinitionQuestions(note.content, note);
    definitions.forEach((item, idx) => {
      flashcards.push({
        id: `${note.id}_def_${idx}`,
        front: `What is "${item.term}" (${item.topic})?`,
        back: item.definition,
        badge: 'CORE CONCEPT',
        badgeColor: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
        sourceTitle: note.title,
        noteId: note.id
      });
    });

    if (flashcards.length === 0) {
      const cleanBody = stripCodeBlocks(note.content);
      const h2Sections = cleanBody.split(/\n(?=##\s+)/);
      h2Sections.forEach((sec, idx) => {
        const match = sec.match(/^##\s+(.+)\r?\n([\s\S]+)$/);
        if (match) {
          const heading = cleanSnippet(match[1]);
          const body = cleanSnippet(match[2]).slice(0, 260);
          if (heading && body.length > 20) {
            flashcards.push({
              id: `${note.id}_sec_${idx}`,
              front: `Key points of "${heading}" in "${note.title}"?`,
              back: body + (match[2].length > 260 ? '...' : ''),
              badge: 'SECTION RECAP',
              badgeColor: 'bg-sky-500/20 text-sky-300 border-sky-500/30',
              sourceTitle: note.title,
              noteId: note.id
            });
          }
        }
      });

      if (flashcards.length === 0 && note.summary) {
        flashcards.push({
          id: `${note.id}_sum_0`,
          front: `Core overview of "${note.title}"`,
          back: cleanSnippet(note.summary),
          badge: 'OVERVIEW',
          badgeColor: 'bg-teal-500/20 text-teal-300 border-teal-500/30',
          sourceTitle: note.title,
          noteId: note.id
        });
      }
    }

    return flashcards;
  },

  /**
   * Generate Smart Multi-Note Quiz MCQs with Topic-Relevant Distractors
   */
  generateSmartQuiz(notes, options = {}) {
    if (!notes || notes.length === 0) return [];

    const requestedCount = Math.max(3, Math.min(options.questionCount || 5, 50));
    const difficultyFilter = options.difficulty || 'all';

    const allCandidateQuestions = [];
    const allKnownTerms = [];
    const allKnownDescriptions = [];

    for (const note of notes) {
      const explicit = this.extractExplicitQA(note.content, note);
      explicit.forEach((item) => {
        allKnownDescriptions.push(item.answer);
        allCandidateQuestions.push({
          type: 'explicit',
          question: item.question,
          answer: item.answer,
          explanation: `Direct Q&A from "${note.title}": ${item.fullAnswer || item.answer}`,
          sourceNoteTitle: note.title,
          sourceNoteId: note.id,
          difficulty: 'Medium',
          priority: 1
        });
      });

      const tables = this.extractTableQuestions(note.content, note);
      tables.forEach((t) => {
        if (t.isTermAnswer) allKnownTerms.push(t.answer);
        else allKnownDescriptions.push(t.answer);
      });
      allCandidateQuestions.push(...tables);

      const callouts = this.extractCalloutQuestions(note.content, note);
      callouts.forEach((c) => allKnownDescriptions.push(c.answer));
      allCandidateQuestions.push(...callouts);

      const defs = this.extractDefinitionQuestions(note.content, note);
      defs.forEach((d) => {
        allKnownTerms.push(d.term);
        allKnownDescriptions.push(d.definition);

        allCandidateQuestions.push({
          type: 'definition_term',
          question: `In "${d.topic || note.title}", which concept is defined as: "${d.definition}"?`,
          answer: d.term,
          isTermAnswer: true,
          explanation: `In "${note.title}", ${d.term}: ${d.definition}`,
          sourceNoteTitle: note.title,
          sourceNoteId: note.id,
          difficulty: 'Easy',
          priority: 4
        });

        allCandidateQuestions.push({
          type: 'definition_desc',
          question: `What does "${d.term}" do / mean in "${d.topic || note.title}"?`,
          answer: d.definition,
          isTermAnswer: false,
          explanation: `According to "${note.title}", ${d.term}: ${d.definition}`,
          sourceNoteTitle: note.title,
          sourceNoteId: note.id,
          difficulty: 'Easy',
          priority: 4
        });
      });

      const bullets = this.extractSectionBullets(note.content, note);
      bullets.forEach((b) => allKnownDescriptions.push(b.answer));
      allCandidateQuestions.push(...bullets);
    }

    const uniqueTerms = [...new Set(allKnownTerms)];
    const uniqueDescriptions = [...new Set(allKnownDescriptions)];

    // Topic-neutral fallback distractors (never force OS/distributed jargon onto unrelated notes)
    const neutralDescriptionFallbacks = [
      'It is completely deprecated and bypassed during standard runtime execution.',
      'It reverses the default operation order without affecting state or output.',
      'None of the remaining characteristics listed apply to this specific topic.',
      'It only applies when zero inputs or empty structures are provided.'
    ];

    const neutralTermFallbacks = [
      'Unreferenced Placeholder',
      'Auxiliary Fallback State',
      'Deprecated Parameter',
      'No-Op Handler'
    ];

    allCandidateQuestions.sort((a, b) => (a.priority || 5) - (b.priority || 5));

    const finalQuestions = [];
    const seenQuestionTexts = new Set();

    for (const item of allCandidateQuestions) {
      if (finalQuestions.length >= requestedCount) break;

      if (
        difficultyFilter !== 'all' &&
        item.difficulty &&
        item.difficulty.toLowerCase() !== difficultyFilter.toLowerCase()
      ) {
        continue;
      }

      if (seenQuestionTexts.has(item.question)) continue;

      const distractors = [];
      if (Array.isArray(item.distractors) && item.distractors.length > 0) {
        for (const d of item.distractors) {
          if (d && d !== item.answer && !distractors.includes(d)) {
            distractors.push(d);
            if (distractors.length >= 3) break;
          }
        }
      }

      const pool = item.isTermAnswer ? uniqueTerms : uniqueDescriptions;
      const shuffledPool = [...pool]
        .filter((candidate) => candidate && candidate !== item.answer && !distractors.includes(candidate))
        .sort(() => Math.random() - 0.5);

      for (const candidate of shuffledPool) {
        distractors.push(candidate);
        if (distractors.length >= 3) break;
      }

      const fallbackList = item.isTermAnswer ? neutralTermFallbacks : neutralDescriptionFallbacks;
      let fIdx = 0;
      while (distractors.length < 3 && fIdx < fallbackList.length) {
        const fb = fallbackList[fIdx++];
        if (!distractors.includes(fb) && fb !== item.answer) {
          distractors.push(fb);
        }
      }

      if (distractors.length < 2) continue;

      seenQuestionTexts.add(item.question);
      const rawOptions = [item.answer, ...distractors.slice(0, 3)];
      const shuffledOptions = rawOptions
        .map((value) => ({ value, sort: Math.random() }))
        .sort((a, b) => a.sort - b.sort)
        .map((a) => a.value);

      finalQuestions.push({
        id: `q_${finalQuestions.length}_${Math.random().toString(36).slice(2, 7)}`,
        question: item.question,
        options: shuffledOptions,
        correctIndex: shuffledOptions.indexOf(item.answer),
        explanation: item.explanation || `Correct answer: ${item.answer}`,
        sourceNoteTitle: item.sourceNoteTitle,
        sourceNoteId: item.sourceNoteId,
        difficulty: item.difficulty || 'Medium'
      });
    }

    return finalQuestions.slice(0, requestedCount);
  }
};
