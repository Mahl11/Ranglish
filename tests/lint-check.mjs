import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = process.cwd();
const errors = [];

function walkFiles(dir, exts) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(fullPath);
    }
  }
  return results;
}

// 1. Cek sintaks Node untuk semua file backend serverless api/*.js
for (const apiFile of walkFiles(path.join(ROOT, 'api'), ['.js'])) {
  try {
    execFileSync(process.execPath, ['--check', apiFile], { stdio: 'pipe' });
  } catch (err) {
    errors.push(`Syntax error in ${path.relative(ROOT, apiFile)}: ${err.stderr?.toString() || err.message}`);
  }
}

// 2. Pastikan backend api/*.js tidak memakai ID model Gemini yang sudah deprecated/404
const apiFiles = walkFiles(path.join(ROOT, 'api'), ['.js']);
const sourceFiles = [
  ...apiFiles,
  ...walkFiles(path.join(ROOT, 'src'), ['.js', '.jsx']),
];
for (const file of apiFiles) {
  const content = fs.readFileSync(file, 'utf8');
  if (/gemini-2\.[05]-flash/i.test(content)) {
    errors.push(`Deprecated Gemini 2.x model ID detected in ${path.relative(ROOT, file)}`);
  }
}

// 3. Pastikan index.html tidak mengunci user-scalable=no (aksesibilitas zoom mobile)
const indexHtmlPath = path.join(ROOT, 'index.html');
if (fs.existsSync(indexHtmlPath)) {
  const html = fs.readFileSync(indexHtmlPath, 'utf8');
  if (/user-scalable\s*=\s*no/i.test(html)) {
    errors.push('index.html must not disable pinch-to-zoom (user-scalable=no)');
  }
}

if (errors.length > 0) {
  console.error('Lint check failed:\n- ' + errors.join('\n- '));
  process.exit(1);
}

console.log(`Lint check OK (${sourceFiles.length} source files + index.html verified).`);
