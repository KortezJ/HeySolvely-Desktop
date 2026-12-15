import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

export const SUPPORTED_DOCUMENT_EXTENSIONS = Object.freeze([
  'txt',
  'md',
  'markdown',
  'csv',
  'json',
  'html',
  'htm',
  'xml',
  'rtf',
  'docx',
  'pdf',
]);

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
export const MAX_DOCUMENT_TEXT_CHARS = 40_000;

const SUPPORTED_EXTENSION_SET = new Set(SUPPORTED_DOCUMENT_EXTENSIONS);

function extensionFor(filePath) {
  return path.extname(filePath).slice(1).toLowerCase();
}

function decodeXmlEntities(value) {
  return String(value || '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&#(x[\da-f]+|\d+);/gi, (_match, code) => {
      const numeric = code.toLowerCase().startsWith('x')
        ? Number.parseInt(code.slice(1), 16)
        : Number.parseInt(code, 10);
      return Number.isFinite(numeric) ? String.fromCodePoint(numeric) : '';
    });
}

function cleanDocumentText(value) {
  return String(value || '')
    .replace(/\u0000/g, '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trimEnd())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function truncateDocumentText(value) {
  const cleaned = cleanDocumentText(value);
  if (cleaned.length <= MAX_DOCUMENT_TEXT_CHARS) {
    return { text: cleaned, truncated: false };
  }
  return {
    text: `${cleaned.slice(0, MAX_DOCUMENT_TEXT_CHARS)}\n[Document truncated by HeySolvely]`,
    truncated: true,
  };
}

function readZipEntry(archive, entryName) {
  const endOfCentralDirectory = 0x06054b50;
  const centralDirectoryEntry = 0x02014b50;
  const localFileEntry = 0x04034b50;
  let endOffset = -1;

  for (let offset = archive.length - 22; offset >= Math.max(0, archive.length - 65_557); offset -= 1) {
    if (archive.readUInt32LE(offset) === endOfCentralDirectory) {
      endOffset = offset;
      break;
    }
  }
  if (endOffset < 0) throw new Error('The Word document archive is invalid.');

  const entryCount = archive.readUInt16LE(endOffset + 10);
  const centralDirectoryOffset = archive.readUInt32LE(endOffset + 16);
  let offset = centralDirectoryOffset;

  for (let index = 0; index < entryCount; index += 1) {
    if (archive.readUInt32LE(offset) !== centralDirectoryEntry) break;
    const compressionMethod = archive.readUInt16LE(offset + 10);
    const compressedSize = archive.readUInt32LE(offset + 20);
    const nameLength = archive.readUInt16LE(offset + 28);
    const extraLength = archive.readUInt16LE(offset + 30);
    const commentLength = archive.readUInt16LE(offset + 32);
    const localOffset = archive.readUInt32LE(offset + 42);
    const name = archive.toString('utf8', offset + 46, offset + 46 + nameLength);
    offset += 46 + nameLength + extraLength + commentLength;

    if (name !== entryName) continue;
    if (archive.readUInt32LE(localOffset) !== localFileEntry) {
      throw new Error('The Word document entry is invalid.');
    }
    const localNameLength = archive.readUInt16LE(localOffset + 26);
    const localExtraLength = archive.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = archive.subarray(dataStart, dataStart + compressedSize);
    if (compressionMethod === 0) return compressed;
    if (compressionMethod === 8) return zlib.inflateRawSync(compressed);
    throw new Error('This Word document uses an unsupported compression method.');
  }

  throw new Error('The Word document does not contain readable text.');
}

function extractDocxText(buffer) {
  const xml = readZipEntry(buffer, 'word/document.xml').toString('utf8');
  const withParagraphBreaks = xml
    .replace(/<w:tab\b[^>]*\/?\s*>/gi, '\t')
    .replace(/<w:br\b[^>]*\/?\s*>/gi, '\n')
    .replace(/<\/w:p\s*>/gi, '\n')
    .replace(/<\/w:tr\s*>/gi, '\n');
  return decodeXmlEntities(withParagraphBreaks.replace(/<[^>]+>/g, ''));
}

function decodePdfLiteral(value) {
  return String(value || '')
    .replace(/\\([\\()nrtbf])/g, (_match, code) => ({
      n: '\n',
      r: '\r',
      t: '\t',
      b: '\b',
      f: '\f',
      '\\': '\\',
      '(': '(',
      ')': ')',
    }[code] || code))
    .replace(/\\([0-7]{1,3})/g, (_match, code) => String.fromCharCode(Number.parseInt(code, 8)))
    .replace(/\\\r?\n/g, '');
}

function extractPdfStrings(value) {
  const pieces = [];
  const literalPattern = /\(((?:\\.|[^\\()])*)\)\s*Tj/g;
  for (const match of value.matchAll(literalPattern)) pieces.push(decodePdfLiteral(match[1]));

  const arrayPattern = /\[((?:.|\n|\r)*?)\]\s*TJ/g;
  for (const match of value.matchAll(arrayPattern)) {
    const arrayText = match[1];
    for (const literal of arrayText.matchAll(/\(((?:\\.|[^\\()])*)\)/g)) {
      pieces.push(decodePdfLiteral(literal[1]));
    }
    for (const hex of arrayText.matchAll(/<([\da-f]+)>/gi)) {
      pieces.push(Buffer.from(hex[1], 'hex').toString('utf8'));
    }
  }

  for (const match of value.matchAll(/<([\da-f]+)>\s*Tj/gi)) {
    pieces.push(Buffer.from(match[1], 'hex').toString('utf8'));
  }
  return pieces.join(' ');
}

function extractPdfText(buffer) {
  const source = buffer.toString('latin1');
  const pieces = [];
  const streamPattern = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  for (const match of source.matchAll(streamPattern)) {
    let stream = Buffer.from(match[1], 'latin1');
    const header = source.slice(Math.max(0, match.index - 512), match.index);
    if (header.includes('/FlateDecode')) {
      try {
        stream = zlib.inflateSync(stream);
      } catch {
        continue;
      }
    }
    pieces.push(extractPdfStrings(stream.toString('latin1')));
  }

  // A few simple PDFs contain text without a stream wrapper. This fallback is
  // intentionally conservative; unreadable PDFs should be reported instead
  // of sending binary data to the AI service.
  if (pieces.length === 0) pieces.push(extractPdfStrings(source));
  return pieces.join('\n');
}

function extractRtfText(value) {
  return String(value || '')
    .replace(/\\par\b/g, '\n')
    .replace(/\\'[\da-f]{2}/gi, (match) => String.fromCharCode(Number.parseInt(match.slice(2), 16)))
    .replace(/\\[a-z]+-?\d* ?/gi, '')
    .replace(/[{}]/g, '');
}

export function extractDocumentText(filePath) {
  const extension = extensionFor(filePath);
  if (!SUPPORTED_EXTENSION_SET.has(extension)) {
    throw new Error(`Unsupported file type .${extension || 'unknown'}.`);
  }

  const stats = fs.statSync(filePath);
  if (!stats.isFile()) throw new Error('The selected item is not a file.');
  if (stats.size > MAX_DOCUMENT_BYTES) {
    throw new Error('Files must be 10 MB or smaller.');
  }

  const buffer = fs.readFileSync(filePath);
  let rawText;
  if (extension === 'docx') rawText = extractDocxText(buffer);
  else if (extension === 'pdf') rawText = extractPdfText(buffer);
  else {
    const decoded = buffer.toString('utf8');
    rawText = extension === 'rtf'
      ? extractRtfText(decoded)
      : ['html', 'htm', 'xml'].includes(extension)
        ? decodeXmlEntities(decoded.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, '\n'))
        : decoded;
  }

  const result = truncateDocumentText(rawText);
  if (!result.text) throw new Error('No readable text was found in that file.');
  return {
    ...result,
    extension,
    size: stats.size,
  };
}
