/**
 * Shared academic article structural parser & payload builder (browser + Node ESM safe).
 * Splits uploaded/pasted English papers top-to-bottom:
 * Title -> Abstract -> Body Sections (with citation markers) -> References.
 */

const MAJOR_HEADING_RE =
  /^(?:(?:\d+(?:\.\d+)*|[IVXLCM]+)\s*[.):-]?\s+)?(abstract|keywords?|introduction|background|theoretical framework|literature review|related work|methods?|methodology|materials and methods|experimental setup|study design|results?|findings?|analysis|results and discussion|discussion|implications|limitations|conclusions?|concluding remarks|future work|summary|references|bibliography|works cited|literature cited)\s*:?$/i;

const NUMBERED_HEADING_RE =
  /^(?:\d+(?:\.\d+)*|[IVXLCM]+)\.\s+[A-Z][A-Za-z0-9\s,&:'"-]{2,72}$/;

const REFERENCES_HEADING_RE =
  /^(?:(?:\d+(?:\.\d+)*|[IVXLCM]+)\s*[.):-]?\s+)?(references|bibliography|works cited|literature cited)\s*:?$/i;

const ABSTRACT_START_RE = /^abstract\s*[:.—-]?\s*(.*)$/i;

export function normalizeArticleText(rawText = '') {
  const normalized = String(rawText || '')
    .replace(/\u00a0/g, ' ')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    // Rejoin hyphenated word breaks created by PDF line wraps
    .replace(/([A-Za-z]{2,})-\n([a-z]{2,})/g, '$1$2');

  const cleanedLines = normalized
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    // Drop standalone page number lines common in exported PDFs
    .filter((line) => !/^(?:page\s*)?\d{1,3}$/i.test(line));

  return cleanedLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function splitParagraphs(text = '') {
  return String(text || '')
    .split(/\n{2,}/)
    .map((p) => p.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

function splitReferenceEntries(refBlockText = '') {
  const raw = String(refBlockText || '').trim();
  if (!raw) return [];

  // Check if bracketed numbered citations exist: [1] ..., [2] ...
  if (/\[\d+\]\s+/.test(raw)) {
    const joined = raw.replace(/\n+/g, ' ');
    const parts = joined.split(/(?=\[\d+\]\s+)/).map((s) => s.trim()).filter(Boolean);
    if (parts.length > 0) return parts;
  }

  // Check if numbered citations start lines: 1. Author...
  const lines = raw.split('\n').map((l) => l.trim()).filter(Boolean);
  const numberedLineCount = lines.filter((l) => /^\d+[.)]\s+[A-Z]/.test(l)).length;
  if (numberedLineCount >= 2) {
    const entries = [];
    for (const line of lines) {
      if (/^\d+[.)]\s+[A-Z]/.test(line)) {
        entries.push(line);
      } else if (entries.length > 0) {
        entries[entries.length - 1] = `${entries[entries.length - 1]} ${line}`.trim();
      }
    }
    return entries;
  }

  // Blank-line separated or APA author-year entries starting on new lines
  const paragraphs = raw.split(/\n{2,}/).map((p) => p.replace(/\n+/g, ' ').trim()).filter(Boolean);
  if (paragraphs.length >= 2) return paragraphs;

  // Single-newline APA references fallback: line begins with "Surname, ..."
  const apaEntries = [];
  for (const line of lines) {
    if (/^[A-Z][A-Za-z'’-]+,\s+[A-Z]/.test(line)) {
      apaEntries.push(line);
    } else if (apaEntries.length > 0) {
      apaEntries[apaEntries.length - 1] = `${apaEntries[apaEntries.length - 1]} ${line}`.trim();
    } else {
      apaEntries.push(line);
    }
  }
  return apaEntries.filter((e) => e.length >= 12);
}

export function inferSectionRole(heading = '') {
  const h = String(heading || '').toLowerCase();
  if (/abstract|summary/.test(h)) return 'Abstract';
  if (/intro|background/.test(h)) return 'Pendahuluan';
  if (/literature|related|framework/.test(h)) return 'Tinjauan Pustaka';
  if (/method|design|material|setup/.test(h)) return 'Metode';
  if (/result|finding|analysis/.test(h)) return 'Hasil / Temuan';
  if (/discussion|implication|limitation/.test(h)) return 'Diskusi';
  if (/conclusion|future/.test(h)) return 'Kesimpulan';
  if (/refer|biblio|works cited/.test(h)) return 'Daftar Pustaka';
  return 'Bagian Isi';
}

function extractFirstSentence(text = '') {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const match = clean.match(/^(.{25,240}?[.!?])(?:\s+[A-Z0-9(\[]|$)/);
  if (match) return match[1].trim();
  return clean.length > 210 ? `${clean.slice(0, 207).trim()}...` : clean;
}

export function extractCitationMarkers(text = '') {
  const seen = new Set();
  const markers = [];
  const source = String(text || '');

  // Author-year parenthetical e.g. (Smith, 2020), (Roediger & Karpicke, 2006; Lee et al., 2021)
  const parenRe =
    /\(([A-Z][A-Za-z'’.-]+(?:\s+(?:&|and)\s+[A-Z][A-Za-z'’.-]+|\s+et al\.)?,\s*(?:19|20)\d{2}[a-z]?(?:;\s*[A-Z][^)]*(?:19|20)\d{2}[a-z]?)*)\)/g;
  let m;
  while ((m = parenRe.exec(source)) !== null) {
    const marker = m[0].trim();
    const key = marker.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      markers.push(marker);
    }
  }

  // Narrative author-year e.g. Roediger and Karpicke (2006)
  const narrativeRe =
    /\b([A-Z][A-Za-z'’-]+(?:\s+(?:&|and)\s+[A-Z][A-Za-z'’-]+|\s+et al\.)?)\s*\(((?:19|20)\d{2}[a-z]?)\)/g;
  while ((m = narrativeRe.exec(source)) !== null) {
    const marker = `${m[1]} (${m[2]})`;
    const key = marker.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      markers.push(marker);
    }
  }

  // Bracketed numeric e.g. [1], [2, 3], [1-3]
  const bracketRe = /\[(\d+(?:\s*[-–,]\s*\d+)*)\]/g;
  while ((m = bracketRe.exec(source)) !== null) {
    const nums = m[1]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const part of nums) {
      if (/^\d+$/.test(part)) {
        const tag = `[${part}]`;
        if (!seen.has(tag)) {
          seen.add(tag);
          markers.push(tag);
        }
      } else {
        const fullTag = m[0];
        if (!seen.has(fullTag)) {
          seen.add(fullTag);
          markers.push(fullTag);
        }
      }
    }
  }

  return markers;
}

function matchMarkerToReference(marker, references = []) {
  if (!marker || !Array.isArray(references) || references.length === 0) return -1;

  // Bracketed number e.g. [2]
  const numMatch = marker.match(/^\[(\d+)\]$/);
  if (numMatch) {
    const num = Number(numMatch[1]);
    const exactIdx = references.findIndex(
      (ref) => ref.raw.startsWith(`[${num}]`) || ref.raw.startsWith(`${num}. `)
    );
    if (exactIdx !== -1) return exactIdx;
    if (num >= 1 && num <= references.length) return num - 1;
  }

  // Author + year match e.g. (Smith, 2021) or Chen et al. (2020)
  const yearMatch = marker.match(/(19|20)\d{2}[a-z]?/);
  const authorMatch = marker.match(/[A-Z][A-Za-z'’-]{2,}/);
  if (yearMatch && authorMatch) {
    const year = yearMatch[0];
    const surname = authorMatch[0].toLowerCase();
    const idx = references.findIndex((ref) => {
      const low = ref.raw.toLowerCase();
      return low.includes(surname) && low.includes(year);
    });
    if (idx !== -1) return idx;
  }
  return -1;
}

function buildReferenceObjects(entries = []) {
  return entries.map((raw, idx) => {
    const numPrefix = raw.match(/^\[(\d+)\]|^(\d+)[.)]/);
    const citationTag = numPrefix ? `[${numPrefix[1] || numPrefix[2]}]` : `[Ref ${idx + 1}]`;
    const yearMatch = raw.match(/\b((?:19|20)\d{2}[a-z]?)\b/);
    const authorSnippet = raw.replace(/^\[\d+\]\s*|^\d+[.)]\s*/, '').split(/\((?:19|20)\d{2}|\./)[0]?.trim() || '';
    const shortAuthor = authorSnippet.split(',')[0]?.trim();
    const authorsYear =
      shortAuthor && yearMatch
        ? `${shortAuthor} (${yearMatch[1]})`
        : yearMatch
        ? `${citationTag} (${yearMatch[1]})`
        : citationTag;

    return {
      index: idx,
      citationTag,
      authorsYear,
      raw,
      usedInSectionIds: [],
      usedInHeadings: [],
    };
  });
}

function isLikelyHeadingLine(line, prevBlank = true) {
  if (!line || line.length > 90) return false;
  if (/[.!?]$/.test(line) && !/^\d+\.\s+[A-Z]/.test(line)) return false;
  if (MAJOR_HEADING_RE.test(line)) return true;
  if (NUMBERED_HEADING_RE.test(line)) return true;
  if (
    prevBlank &&
    line.length >= 4 &&
    line.length <= 55 &&
    /^[A-Z][A-Z\s:&-]{3,}$/.test(line) &&
    !/^(DOI|HTTP|URL|ISSN|ISBN)\b/.test(line)
  ) {
    return true;
  }
  return false;
}

export function parseAcademicStructure(rawText = '', customTitle = '') {
  const cleanText = normalizeArticleText(rawText);
  if (!cleanText) {
    return {
      title: customTitle || 'Artikel Tanpa Judul',
      abstract: '',
      sections: [],
      references: [],
      wordCount: 0,
      readingMinutes: 1,
      citationStyle: 'none',
      cleanText: '',
    };
  }

  const lines = cleanText.split('\n');

  // 1. Locate References section from the bottom up
  let refHeadingLineIdx = -1;
  for (let i = lines.length - 1; i >= 1; i--) {
    if (REFERENCES_HEADING_RE.test(lines[i])) {
      refHeadingLineIdx = i;
      break;
    }
  }

  const bodyLines = refHeadingLineIdx !== -1 ? lines.slice(0, refHeadingLineIdx) : [...lines];
  const refRawText =
    refHeadingLineIdx !== -1 ? lines.slice(refHeadingLineIdx + 1).join('\n').trim() : '';
  const references = buildReferenceObjects(splitReferenceEntries(refRawText));

  // 2. Detect Title & top metadata
  let startIdx = 0;
  let detectedTitle = String(customTitle || '').trim();

  for (let i = 0; i < Math.min(bodyLines.length, 6); i++) {
    const candidate = bodyLines[i];
    if (!candidate) continue;
    if (/^(keywords?|doi:|http|https:|published|received|volume|vol\.|pp\.)/i.test(candidate)) {
      startIdx = i + 1;
      continue;
    }
    if (ABSTRACT_START_RE.test(candidate) || isLikelyHeadingLine(candidate, true)) {
      break;
    }
    if (!detectedTitle && candidate.length <= 180) {
      detectedTitle = candidate;
      startIdx = i + 1;
      break;
    }
    break;
  }

  if (!detectedTitle) {
    const firstNonEmpty = bodyLines.find((l) => l.length > 0) || 'Artikel Akademik';
    detectedTitle = firstNonEmpty.length > 90 ? `${firstNonEmpty.slice(0, 87)}...` : firstNonEmpty;
  }

  // Skip short author/affiliation metadata lines right under title until Abstract or first heading
  let scanIdx = startIdx;
  while (
    scanIdx < bodyLines.length &&
    scanIdx < startIdx + 4 &&
    !ABSTRACT_START_RE.test(bodyLines[scanIdx]) &&
    !isLikelyHeadingLine(bodyLines[scanIdx], true) &&
    bodyLines[scanIdx].length < 95 &&
    (/^(?:by\s+|author|university|department|keywords?:|doi:|correspondence|.*@)/i.test(bodyLines[scanIdx]) ||
      bodyLines[scanIdx] === '')
  ) {
    scanIdx++;
  }

  // 3. Extract Abstract if present
  let abstractText = '';
  let sectionStartIdx = scanIdx;

  if (sectionStartIdx < bodyLines.length && ABSTRACT_START_RE.test(bodyLines[sectionStartIdx])) {
    const firstAbsMatch = bodyLines[sectionStartIdx].match(ABSTRACT_START_RE);
    const absLines = [];
    if (firstAbsMatch?.[1]?.trim()) {
      absLines.push(firstAbsMatch[1].trim());
    }
    let j = sectionStartIdx + 1;
    while (j < bodyLines.length) {
      const line = bodyLines[j];
      const prevBlank = j === 0 || bodyLines[j - 1] === '';
      if (/^keywords?\s*[:.—-]/i.test(line)) {
        j++;
        continue;
      }
      if (line && isLikelyHeadingLine(line, prevBlank)) {
        break;
      }
      if (line === '' && absLines.length > 0 && j + 1 < bodyLines.length && isLikelyHeadingLine(bodyLines[j + 1], true)) {
        j++;
        break;
      }
      absLines.push(line);
      j++;
    }
    abstractText = splitParagraphs(absLines.join('\n')).join('\n\n');
    sectionStartIdx = j;
  }

  // 4. Split remaining body into sequential sections from top to bottom
  const rawSections = [];
  let currentHeading = 'Pendahuluan / Isi Utama';
  let currentBuffer = [];

  for (let i = sectionStartIdx; i < bodyLines.length; i++) {
    const line = bodyLines[i];
    const prevBlank = i === sectionStartIdx || bodyLines[i - 1] === '';
    if (/^keywords?\s*[:.—-]/i.test(line)) continue;

    if (line && isLikelyHeadingLine(line, prevBlank)) {
      const contentText = currentBuffer.join('\n').trim();
      if (contentText) {
        rawSections.push({ heading: currentHeading, text: contentText });
      }
      currentHeading = line.replace(/:$/, '').trim();
      currentBuffer = [];
    } else {
      currentBuffer.push(line);
    }
  }

  const tailText = currentBuffer.join('\n').trim();
  if (tailText) {
    rawSections.push({ heading: currentHeading, text: tailText });
  }

  // If user pasted an essay without explicit section headings, split cleanly every 2 paragraphs
  let finalRawSections = rawSections;
  if (rawSections.length === 1) {
    const paras = splitParagraphs(rawSections[0].text);
    if (paras.length >= 4) {
      finalRawSections = [];
      for (let i = 0; i < paras.length; i += 2) {
        const chunkParas = paras.slice(i, i + 2);
        const partNo = Math.floor(i / 2) + 1;
        const isLast = i + 2 >= paras.length;
        finalRawSections.push({
          heading:
            partNo === 1
              ? 'Bagian 1 — Pembukaan'
              : isLast
              ? `Bagian ${partNo} — Penutup`
              : `Bagian ${partNo} — Pembahasan`,
          text: chunkParas.join('\n\n'),
        });
      }
    }
  }

  // 5. Enrich sections & link citations back to References
  let hasNumberedCitation = false;
  let hasAuthorYearCitation = false;

  const sections = finalRawSections.map((sec, idx) => {
    const id = `sec_${idx + 1}`;
    const paragraphs = splitParagraphs(sec.text);
    const fullSecText = paragraphs.join('\n\n');
    const markers = extractCitationMarkers(fullSecText);

    const citationLinks = markers.map((marker) => {
      if (/^\[\d+/.test(marker)) hasNumberedCitation = true;
      else hasAuthorYearCitation = true;
      const targetRefIndex = matchMarkerToReference(marker, references);
      if (targetRefIndex !== -1 && references[targetRefIndex]) {
        const refObj = references[targetRefIndex];
        if (!refObj.usedInSectionIds.includes(id)) {
          refObj.usedInSectionIds.push(id);
          refObj.usedInHeadings.push(sec.heading);
        }
      }
      return {
        marker,
        targetRefIndex,
      };
    });

    return {
      id,
      order: idx + 1,
      heading: sec.heading,
      roleHint: inferSectionRole(sec.heading),
      text: fullSecText,
      paragraphs,
      firstSentence: extractFirstSentence(paragraphs[0] || fullSecText),
      citationLinks,
    };
  });

  const wordCount = cleanText.split(/\s+/).filter(Boolean).length;
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 180));
  const citationStyle =
    hasNumberedCitation && hasAuthorYearCitation
      ? 'mixed'
      : hasNumberedCitation
      ? 'numbered'
      : hasAuthorYearCitation
      ? 'author_year'
      : 'none';

  return {
    title: detectedTitle,
    abstract: abstractText,
    sections,
    references,
    wordCount,
    readingMinutes,
    citationStyle,
    cleanText,
  };
}

export function buildCompactArticlePayload(parsed, maxChars = 15500) {
  const full = String(parsed?.cleanText || '');
  if (full.length <= maxChars) {
    return {
      compactText: full,
      wasTrimmed: false,
      originalChars: full.length,
      sentChars: full.length,
    };
  }

  const parts = [];
  parts.push(`TITLE: ${parsed.title}`);
  if (parsed.abstract) {
    parts.push(`ABSTRACT:\n${parsed.abstract.slice(0, 2200)}`);
  }

  const sections = Array.isArray(parsed.sections) ? parsed.sections : [];
  const refBudget = parsed.references?.length > 0 ? 2800 : 0;
  const headerLen = parts.join('\n\n').length;
  const availableBody = Math.max(3000, maxChars - headerLen - refBudget - 200);
  const perSectionCap = Math.max(700, Math.floor(availableBody / Math.max(1, sections.length)));

  for (const sec of sections) {
    const trimmedBody =
      sec.text.length > perSectionCap
        ? `${sec.text.slice(0, perSectionCap - 40).trim()} ... [excerpt]`
        : sec.text;
    parts.push(`[${sec.heading}]\n${trimmedBody}`);
  }

  if (parsed.references?.length > 0) {
    const refsJoined = parsed.references.map((r) => r.raw).join('\n').slice(0, refBudget);
    parts.push(`REFERENCES:\n${refsJoined}`);
  }

  const compactText = parts.join('\n\n').slice(0, maxChars);
  return {
    compactText,
    wasTrimmed: true,
    originalChars: full.length,
    sentChars: compactText.length,
  };
}

function pickLocalVocabFromText(text = '') {
  const stopSet = new Set([
    'about', 'above', 'after', 'again', 'although', 'among', 'because', 'before',
    'between', 'could', 'during', 'every', 'first', 'found', 'further', 'however',
    'often', 'other', 'results', 'several', 'should', 'since', 'study', 'these',
    'their', 'there', 'those', 'through', 'under', 'using', 'where', 'which', 'while',
    'within', 'without', 'would', 'article', 'paper', 'section', 'research',
  ]);
  const words = String(text || '').match(/\b[a-z]{7,16}\b/gi) || [];
  const unique = [];
  const seen = new Set();
  for (const w of words) {
    const low = w.toLowerCase();
    if (!stopSet.has(low) && !seen.has(low)) {
      seen.add(low);
      unique.push(low);
      if (unique.length >= 4) break;
    }
  }
  return unique.map((word) => ({
    word,
    meaningId: 'Klik kata untuk arti kamus cepat',
  }));
}

export function buildLocalFallbackAnalysis(parsed, wasTrimmed = false) {
  const sections = (parsed.sections || []).map((sec) => {
    const extraBullets = (sec.paragraphs || [])
      .slice(1, 3)
      .map((p) => extractFirstSentence(p))
      .filter(Boolean);

    return {
      id: sec.id,
      order: sec.order,
      heading: sec.heading,
      roleLabel: sec.roleHint,
      mainIdeaId:
        sec.firstSentence
          ? `Fokus bagian "${sec.heading}" diawali gagasan: "${sec.firstSentence}"`
          : `Bagian ${sec.heading} membahas lanjutan argumen artikel.`,
      mainIdeaEn: sec.firstSentence || sec.heading,
      supportingDetails:
        extraBullets.length > 0
          ? extraBullets
          : ['Baca paragraf di bagian ini untuk detail bukti dan penjelasan penulis.'],
      citationsUsed: (sec.citationLinks || []).map((c) => {
        const refItem = c.targetRefIndex >= 0 ? parsed.references?.[c.targetRefIndex] : null;
        return {
          marker: c.marker,
          targetRefIndex: c.targetRefIndex,
          role: refItem
            ? `Merujuk ke ${refItem.authorsYear} di daftar pustaka.`
            : 'Sitasi pendukung argumen di bagian ini.',
        };
      }),
      keyVocab: pickLocalVocabFromText(sec.text),
      text: sec.text,
      paragraphs: sec.paragraphs,
    };
  });

  const firstAbstractSentence = parsed.abstract
    ? extractFirstSentence(parsed.abstract)
    : sections[0]?.mainIdeaEn || '';

  return {
    sourceMode: 'local_fallback',
    wasTrimmed,
    title: parsed.title,
    wordCount: parsed.wordCount,
    readingMinutes: parsed.readingMinutes,
    citationStyle: parsed.citationStyle,
    overview: {
      topicBadge: 'Naskah Akademik',
      whatIsItAbout: parsed.abstract
        ? `Naskah "${parsed.title}" memiliki ${sections.length} bagian utama dan ${parsed.references?.length || 0} referensi. Inti pembukaan Abstract: "${firstAbstractSentence}".`
        : `Naskah "${parsed.title}" terdiri dari ${sections.length} bagian utama dengan ${parsed.references?.length || 0} referensi. Klik Analisis Ulang AI jika ingin ringkasan semantik penuh.`,
      mainThesis: firstAbstractSentence || parsed.title,
    },
    abstractBreakdown: {
      hasAbstract: Boolean(parsed.abstract),
      originalAbstract: parsed.abstract || '',
      problemGap: parsed.abstract
        ? extractFirstSentence(parsed.abstract)
        : 'Artikel ini tidak memiliki blok Abstract eksplisit di bagian atas.',
      methodUsed: 'Terlihat pada bagian Pendahuluan / Metode di peta bagian bawah.',
      keyFinding:
        sections[sections.length - 1]?.mainIdeaEn ||
        'Lihat bagian Results/Conclusion untuk simpulan utama.',
    },
    sections,
    referencesAnalysis: {
      hasReferences: (parsed.references?.length || 0) > 0,
      guideNote:
        parsed.references?.length > 0
          ? `Terdeteksi ${parsed.references.length} referensi di bagian bawah artikel beserta tautan ke bagian yang mengutipnya.`
          : 'Tidak ditemukan daftar References eksplisit di bagian bawah naskah.',
      items: (parsed.references || []).map((r) => ({
        index: r.index,
        citationTag: r.citationTag,
        authorsYear: r.authorsYear,
        raw: r.raw,
        usedInSectionIds: r.usedInSectionIds,
        usedInHeadings: r.usedInHeadings,
        purposeSummary:
          r.usedInHeadings.length > 0
            ? `Dikutip pada bagian: ${r.usedInHeadings.join(', ')}.`
            : 'Tercantum di daftar pustaka bagian akhir artikel.',
      })),
    },
  };
}

export function buildLocalFallbackQuiz(parsed, analysis = null) {
  const sections = analysis?.sections || parsed?.sections || [];
  const refs = parsed?.references || [];
  const questions = [];

  if (parsed?.abstract) {
    questions.push({
      id: 'q_local_1',
      type: 'main_idea',
      typeLabel: 'Ide Utama Abstract',
      sectionRef: 'Abstract',
      passageSnippet: extractFirstSentence(parsed.abstract),
      prompt: 'Based on the Abstract at the top of the article, what is the primary focus of this paper?',
      options: [
        { key: 'A', text: extractFirstSentence(parsed.abstract) },
        { key: 'B', text: 'A historical biography unrelated to any empirical analysis.' },
        { key: 'C', text: 'Instructions for installing unrelated hardware devices.' },
        { key: 'D', text: 'Financial accounting regulations for private corporations.' },
      ],
      correctKey: 'A',
      explanation: `Kalimat pembuka Abstract menyatakan fokus utama artikel ini secara langsung: "${extractFirstSentence(parsed.abstract)}".`,
    });
  }

  for (let i = 0; i < Math.min(3, sections.length); i++) {
    const sec = sections[i];
    const lead = sec.mainIdeaEn || sec.firstSentence || sec.heading;
    const otherLead = sections[(i + 1) % Math.max(1, sections.length)]?.heading || 'Conclusion';
    questions.push({
      id: `q_local_sec_${i + 1}`,
      type: 'main_idea',
      typeLabel: 'Ide Utama Bagian',
      sectionRef: sec.heading,
      passageSnippet: lead,
      prompt: `Which statement best reflects the opening main point of the section "${sec.heading}"?`,
      options: [
        { key: 'A', text: `It focuses exclusively on ${otherLead} without introducing its own focus.` },
        { key: 'B', text: lead },
        { key: 'C', text: 'It argues that all previous academic research is completely invalid.' },
        { key: 'D', text: 'It contains only bibliography formatting rules.' },
      ],
      correctKey: 'B',
      explanation: `Di awal bagian "${sec.heading}", kalimat pembukanya menyampaikan langsung poin tersebut.`,
    });
  }

  if (refs.length > 0) {
    const firstRef = refs[0];
    const citedHeading = firstRef.usedInHeadings?.[0] || sections[0]?.heading || 'body text';
    questions.push({
      id: 'q_local_ref_1',
      type: 'reference_tracking',
      typeLabel: 'Pelacakan Referensi',
      sectionRef: citedHeading,
      passageSnippet: firstRef.raw.slice(0, 180),
      prompt: `Which reference from the bottom bibliography matches ${firstRef.citationTag} (${firstRef.authorsYear}) cited in "${citedHeading}"?`,
      options: [
        { key: 'A', text: firstRef.raw.slice(0, 140) },
        { key: 'B', text: refs[1]?.raw?.slice(0, 140) || 'An uncited external news article from 1985.' },
        { key: 'C', text: 'An anonymous personal blog post without author metadata.' },
        { key: 'D', text: 'A government tax manual omitted from the bibliography.' },
      ],
      correctKey: 'A',
      explanation: `Penanda sitasi ${firstRef.citationTag} merujuk langsung ke entri referensi #1 di daftar pustaka bagian bawah artikel.`,
    });
  }

  if (questions.length < 4) {
    questions.push({
      id: 'q_local_struct',
      type: 'detail_evidence',
      typeLabel: 'Struktur Naskah',
      sectionRef: 'Keseluruhan Artikel',
      passageSnippet: parsed?.title || '',
      prompt: `Approximately how many main body sections does "${parsed?.title || 'this article'}" organize its ideas into?`,
      options: [
        { key: 'A', text: `${sections.length} main section(s)` },
        { key: 'B', text: 'Zero readable sections' },
        { key: 'C', text: 'Only poetry stanzas' },
        { key: 'D', text: 'Over 50 unrelated chapters' },
      ],
      correctKey: 'A',
      explanation: `Peta struktur atas-ke-bawah mendeteksi ${sections.length} bagian utama pada naskah ini.`,
    });
  }

  return {
    sourceMode: 'local_fallback',
    questions,
  };
}
