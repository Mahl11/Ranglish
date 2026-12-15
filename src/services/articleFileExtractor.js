/**
 * Client-side file extraction for uploaded academic papers (.pdf, .txt, .md).
 * Runs in the browser so binary PDFs never consume Vercel request limits or fail payload size caps.
 */

const MAX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_PDF_PAGES = 40;

function reconstructPdfPageLines(items = []) {
  const rows = [];
  for (const item of items) {
    const str = typeof item?.str === 'string' ? item.str : '';
    if (!str.trim()) {
      if (item?.hasEOL && rows.length > 0) {
        rows[rows.length - 1].endedWithEol = true;
      }
      continue;
    }
    const x = Array.isArray(item.transform) ? Number(item.transform[4] || 0) : 0;
    const y = Array.isArray(item.transform) ? Number(item.transform[5] || 0) : 0;

    let targetRow = rows.find((r) => Math.abs(r.y - y) <= 3.5);
    if (!targetRow) {
      targetRow = { y, chunks: [], endedWithEol: Boolean(item?.hasEOL) };
      rows.push(targetRow);
    }
    targetRow.chunks.push({ x, text: str });
    if (item?.hasEOL) targetRow.endedWithEol = true;
  }

  // Top of page (higher Y) down to bottom of page (lower Y)
  rows.sort((a, b) => b.y - a.y);

  const lines = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    row.chunks.sort((a, b) => a.x - b.x);
    const lineText = row.chunks
      .map((c) => c.text)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!lineText) continue;

    if (i > 0) {
      const gap = Math.abs(rows[i - 1].y - row.y);
      if (gap > 16) {
        lines.push('');
      }
    }
    lines.push(lineText);
  }

  return lines.join('\n').trim();
}

export async function extractPdfText(file, onProgress = null) {
  if (!file) throw new Error('File PDF tidak ditemukan.');
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Ukuran file melebihi batas 25 MB. Gunakan naskah di bawah 25 MB atau tempel teksnya.');
  }

  const [pdfjsLib, workerMod] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);

  if (pdfjsLib?.GlobalWorkerOptions && workerMod?.default) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
  }

  const buffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  const totalPages = pdf.numPages || 0;
  const pagesToRead = Math.min(totalPages, MAX_PDF_PAGES);
  const pageTexts = [];

  for (let pageNo = 1; pageNo <= pagesToRead; pageNo++) {
    if (typeof onProgress === 'function') {
      onProgress({ page: pageNo, totalPages: pagesToRead });
    }
    const page = await pdf.getPage(pageNo);
    const textContent = await page.getTextContent();
    const pageText = reconstructPdfPageLines(textContent?.items || []);
    if (pageText) pageTexts.push(pageText);
  }

  const fullText = pageTexts.join('\n\n').trim();
  const alphaCount = (fullText.match(/[A-Za-z]{2,}/g) || []).length;

  if (alphaCount < 15) {
    throw new Error(
      'PDF ini tampak berupa hasil scan gambar tanpa layer teks. Silakan salin teks artikel (copy-paste) atau pilih PDF berbasis teks.'
    );
  }

  const defaultTitle = String(file.name || '')
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .trim();

  return {
    text: fullText,
    suggestedTitle: defaultTitle,
    pageCount: totalPages,
    pagesProcessed: pagesToRead,
    truncatedPages: totalPages > MAX_PDF_PAGES,
  };
}

export async function extractArticleFromFile(file, onProgress = null) {
  if (!file) throw new Error('Pilih file terlebih dahulu.');
  const name = String(file.name || '').toLowerCase();
  const type = String(file.type || '').toLowerCase();

  const isPdf = name.endsWith('.pdf') || type === 'application/pdf';
  if (isPdf) {
    return extractPdfText(file, onProgress);
  }

  const isTextLike =
    name.endsWith('.txt') ||
    name.endsWith('.md') ||
    name.endsWith('.markdown') ||
    name.endsWith('.text') ||
    type.startsWith('text/');

  if (!isTextLike) {
    throw new Error(
      'Format file belum didukung. Unggah file .pdf, .txt, atau .md (atau tempel teks artikel langsung).'
    );
  }

  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Ukuran file teks terlalu besar (maksimal 25 MB).');
  }

  const text = (await file.text()).trim();
  if (text.length < 80) {
    throw new Error('Isi file terlalu pendek. Pastikan berisi artikel Bahasa Inggris yang lengkap.');
  }

  const suggestedTitle = String(file.name || '')
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .trim();

  return {
    text,
    suggestedTitle,
    pageCount: 1,
    pagesProcessed: 1,
    truncatedPages: false,
  };
}
