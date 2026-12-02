// Fast High-Availability Dictionary Engine (100% Free, Zero Delay, 100k+ Real Words)
// Translates dictionary definitions and real examples into natural Bahasa Indonesia.

import { fetchLiveTranslation } from './freeTranslator.js';
import { generateSentencePhonetics } from '../utils/sentenceTranslator.js';

const POS_INDONESIAN = {
  noun: 'kata benda',
  verb: 'kata kerja',
  adjective: 'kata sifat',
  adverb: 'kata keterangan',
  preposition: 'kata depan',
  conjunction: 'kata hubung',
  pronoun: 'kata ganti',
  interjection: 'kata seru',
};

function capitalizeFirst(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function hasRawIpaSymbols(str) {
  return /[əɔɪʊɛæʌɑʃʒθðŋːˈˌ]/.test(String(str || ''));
}

function validIndoTranslation(translated, sourceEnglish) {
  const clean = typeof translated === 'string' ? translated.trim() : '';
  if (!clean) return '';
  if (clean.toLowerCase() === String(sourceEnglish || '').trim().toLowerCase()) {
    return '';
  }
  return clean;
}

export async function fetchFreeDictionaryData(word, preTranslatedArti = '') {
  if (!word) return null;
  const cleanWord = word.toLowerCase().trim();
  if (!cleanWord) return null;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);

    const res = await fetch(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(cleanWord)}`,
      { signal: controller.signal }
    );

    clearTimeout(timeoutId);

    if (!res.ok) return null;

    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) return null;

    const entry = data[0];
    const rawPhonetic = (entry.phonetic || entry.phonetics?.find((p) => p.text)?.text || '')
      .replace(/[\/\[\]]/g, '')
      .trim();
    const phonetic =
      rawPhonetic && !hasRawIpaSymbols(rawPhonetic)
        ? rawPhonetic
        : generateSentencePhonetics(cleanWord);

    const primaryPos = String(entry.meanings?.[0]?.partOfSpeech || '').toLowerCase().trim();
    const posIndo = POS_INDONESIAN[primaryPos] || '';

    const definitions = [];
    const rawExamples = [];
    const synonymSet = new Set();

    entry.meanings?.forEach((meaning) => {
      if (Array.isArray(meaning.synonyms)) {
        meaning.synonyms.forEach((s) => {
          if (s && synonymSet.size < 3) synonymSet.add(String(s).trim());
        });
      }
      meaning.definitions?.forEach((def) => {
        if (def.definition && definitions.length < 2) {
          definitions.push(String(def.definition).trim());
        }
        if (def.example && rawExamples.length < 3) {
          rawExamples.push(String(def.example).trim());
        }
        if (Array.isArray(def.synonyms)) {
          def.synonyms.forEach((s) => {
            if (s && synonymSet.size < 3) synonymSet.add(String(s).trim());
          });
        }
      });
    });

    if (definitions.length === 0) return null;

    const synonyms = Array.from(synonymSet).slice(0, 3);
    const primaryDef = definitions[0];

    const [wordIndoRaw, defIndoRaw, exampleTranslations] = await Promise.all([
      preTranslatedArti && String(preTranslatedArti).trim()
        ? Promise.resolve(String(preTranslatedArti).trim())
        : fetchLiveTranslation(cleanWord).catch(() => ''),
      fetchLiveTranslation(primaryDef).catch(() => ''),
      Promise.all(rawExamples.map((ex) => fetchLiveTranslation(ex).catch(() => ''))),
    ]);

    const wordIndo = validIndoTranslation(wordIndoRaw, cleanWord);
    const defIndo = validIndoTranslation(defIndoRaw, primaryDef);

    let arti = '';
    if (wordIndo && defIndo) {
      if (defIndo.toLowerCase() === wordIndo.toLowerCase()) {
        arti = capitalizeFirst(wordIndo);
      } else {
        arti = `${capitalizeFirst(wordIndo)} — ${defIndo}`.trim();
      }
    } else if (wordIndo) {
      arti = capitalizeFirst(wordIndo);
    } else if (defIndo) {
      arti = defIndo;
    } else {
      // Never return raw untranslated English definitions under ARTI BAHASA INDONESIA
      return null;
    }

    const mappedExamples = rawExamples
      .map((ex, idx) => {
        const idTrans = validIndoTranslation(exampleTranslations[idx], ex);
        if (!idTrans) return null;
        return {
          situasi: 'Contoh kalimat sehari-hari',
          en: ex,
          id: idTrans,
        };
      })
      .filter(Boolean);

    const penggunaan =
      mappedExamples.length > 0
        ? mappedExamples
        : [
            {
              situasi: 'Saat ngobrol santai',
              en: `I just learned how to use "${cleanWord}" naturally in a sentence.`,
              id: `Gw baru aja belajar cara pake kata "${cleanWord}" (${wordIndo || arti}) biar kedengeran natural.`,
            },
            {
              situasi: 'Di kampus / kerjaan',
              en: `Try using "${cleanWord}" when explaining your point clearly.`,
              id: `Coba selipin kata "${cleanWord}" pas lu lagi ngejelasin poin biar makin mantap.`,
            },
          ];

    const posNote = posIndo ? `Termasuk ${posIndo} (${primaryPos}). ` : '';
    const synNote = synonyms.length > 0 ? `Kata yang mirip maknanya: ${synonyms.join(', ')}. ` : '';
    const catatan = `${posNote}${synNote}Bisa lu pakai di obrolan santai maupun konteks kerja/kampus.`;

    return {
      arti,
      cara_baca: phonetic,
      penggunaan,
      catatan,
    };
  } catch {
    return null;
  }
}
