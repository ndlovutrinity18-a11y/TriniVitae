import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';
import path from 'node:path';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const MAX_DOCUMENT_TEXT_LENGTH = 20000;

const MIME_TYPES = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

export class DocumentProcessingError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = 'DocumentProcessingError';
    this.status = status;
  }
}

export function validateDocumentMetadata(file) {
  const extension = path.extname(file.originalname || '').toLowerCase();
  if (!Object.hasOwn(MIME_TYPES, extension)) {
    throw new DocumentProcessingError('Unsupported file type. Upload a PDF or DOCX file; legacy DOC files are not supported.');
  }
  if (file.mimetype !== MIME_TYPES[extension]) {
    throw new DocumentProcessingError('The file media type does not match its PDF or DOCX extension.');
  }
  return extension;
}

function hasExpectedSignature(extension, buffer) {
  if (extension === '.pdf') {
    return buffer.subarray(0, 1024).includes(Buffer.from('%PDF-'));
  }
  return buffer.length >= 4
    && buffer[0] === 0x50
    && buffer[1] === 0x4b
    && buffer[2] === 0x03
    && buffer[3] === 0x04;
}

function isPasswordError(error) {
  return error?.name === 'PasswordException' || /password/i.test(error?.message || '');
}

export async function extractDocumentText(file, {
  PdfParser = PDFParse,
  extractDocxText = (options) => mammoth.extractRawText(options),
} = {}) {
  const extension = validateDocumentMetadata(file);
  const buffer = file.buffer;

  if (!Buffer.isBuffer(buffer)) {
    throw new DocumentProcessingError('The uploaded file could not be read.');
  }
  if (buffer.length > MAX_UPLOAD_BYTES) {
    throw new DocumentProcessingError('Files must be 5 MB or smaller.', 413);
  }
  if (!buffer.length) {
    throw new DocumentProcessingError('The uploaded document is empty.');
  }
  if (!hasExpectedSignature(extension, buffer)) {
    throw new DocumentProcessingError('The file contents do not match its PDF or DOCX extension.');
  }

  let text;
  try {
    if (extension === '.pdf') {
      const parser = new PdfParser({ data: buffer });
      try {
        const result = await parser.getText();
        text = result.pages.map((page) => page.text).join('\n');
      } finally {
        await parser.destroy();
      }
    } else {
      text = (await extractDocxText({ buffer })).value;
    }
  } catch (error) {
    if (error instanceof DocumentProcessingError) {
      throw error;
    }
    if (extension === '.pdf' && isPasswordError(error)) {
      throw new DocumentProcessingError('This PDF is password-protected. Remove its password and try again.');
    }
    if (extension === '.pdf') {
      throw new DocumentProcessingError('The PDF is corrupted or could not be read. Try exporting it again.');
    }
    throw new DocumentProcessingError('The DOCX file is corrupted or could not be read. Try saving it again.');
  }

  if (typeof text !== 'string' || !text.trim()) {
    throw new DocumentProcessingError('No readable text was found in the document.');
  }
  if (text.length > MAX_DOCUMENT_TEXT_LENGTH) {
    throw new DocumentProcessingError(`Extracted CV text must be ${MAX_DOCUMENT_TEXT_LENGTH} characters or fewer.`, 413);
  }

  return text.trim();
}
