import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { test } from 'node:test';
import JSZip from 'jszip';
import { createApp } from '../server.js';
import {
  DocumentProcessingError,
  MAX_UPLOAD_BYTES,
  extractDocumentText,
} from '../document-extraction.js';

const fictionalResume = 'Avery Example — fictional graduate resume. Education: Bachelor of Information Technology, 2024.';

function makePdf(text) {
  const escapedText = text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const stream = escapedText
    ? `BT /F1 14 Tf 50 750 Td (${escapedText}) Tj ET`
    : 'BT /F1 14 Tf 50 750 Td ET';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const crossReferenceOffset = Buffer.byteLength(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${crossReferenceOffset}\n%%EOF`;
  return Buffer.from(pdf, 'ascii');
}

function escapeXml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function makeDocx(text) {
  const zip = new JSZip();
  zip.file('[Content_Types].xml', [
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
    '<Default Extension="xml" ContentType="application/xml"/>',
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>',
    '</Types>',
  ].join(''));
  zip.file('_rels/.rels', [
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>',
    '</Relationships>',
  ].join(''));
  zip.file('word/document.xml', [
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>',
    `<w:p><w:r><w:t>${escapeXml(text)}</w:t></w:r></w:p>`,
    '<w:sectPr/></w:body></w:document>',
  ].join(''));
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

async function startServer(t) {
  const server = createServer(createApp({
    analyzeCV: async () => {
      throw new Error('Document extraction must not call Gemini.');
    },
  }));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}`;
}

function makeUpload({ filename, mimetype, buffer, cvText } = {}) {
  const form = new FormData();
  if (filename) form.append('cvDocument', new Blob([buffer], { type: mimetype }), filename);
  if (cvText !== undefined) form.append('cvText', cvText);
  return form;
}

async function upload(baseUrl, options) {
  return fetch(`${baseUrl}/api/cv-extract`, {
    method: 'POST',
    body: makeUpload(options),
  });
}

test('extracts text from a valid PDF in memory', async (t) => {
  const baseUrl = await startServer(t);
  const response = await upload(baseUrl, {
    filename: 'avery-example.pdf',
    mimetype: 'application/pdf',
    buffer: makePdf(fictionalResume),
  });

  assert.equal(response.status, 200);
  assert.match((await response.json()).cvText, /Avery Example/);
});

test('extracts raw text from a valid DOCX in memory', async (t) => {
  const baseUrl = await startServer(t);
  const response = await upload(baseUrl, {
    filename: 'avery-example.docx',
    mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buffer: await makeDocx(fictionalResume),
  });

  assert.equal(response.status, 200);
  assert.match((await response.json()).cvText, /Avery Example/);
});

test('rejects legacy DOC and MIME type mismatches', async (t) => {
  const baseUrl = await startServer(t);
  const legacyDoc = await upload(baseUrl, {
    filename: 'resume.doc',
    mimetype: 'application/msword',
    buffer: Buffer.from('not supported'),
  });
  assert.equal(legacyDoc.status, 400);
  assert.match((await legacyDoc.json()).error, /legacy DOC files are not supported/);

  const incorrectMime = await upload(baseUrl, {
    filename: 'resume.pdf',
    mimetype: 'application/octet-stream',
    buffer: makePdf(fictionalResume),
  });
  assert.equal(incorrectMime.status, 400);
  assert.match((await incorrectMime.json()).error, /media type does not match/);
});

test('rejects content that does not match its allowed file signature', async (t) => {
  const baseUrl = await startServer(t);
  const response = await upload(baseUrl, {
    filename: 'resume.pdf',
    mimetype: 'application/pdf',
    buffer: Buffer.from('not a PDF'),
  });

  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /contents do not match/);
});

test('rejects uploads larger than 5 MB', async (t) => {
  const baseUrl = await startServer(t);
  const response = await upload(baseUrl, {
    filename: 'large.pdf',
    mimetype: 'application/pdf',
    buffer: Buffer.alloc(MAX_UPLOAD_BYTES + 1),
  });

  assert.equal(response.status, 413);
  assert.match((await response.json()).error, /5 MB or smaller/);
});

test('rejects empty documents and DOCX files without extractable text', async (t) => {
  const baseUrl = await startServer(t);
  const emptyPdf = await upload(baseUrl, {
    filename: 'empty.pdf',
    mimetype: 'application/pdf',
    buffer: makePdf(''),
  });
  assert.equal(emptyPdf.status, 400);
  assert.match((await emptyPdf.json()).error, /No readable text/);

  const emptyDocx = await upload(baseUrl, {
    filename: 'empty.docx',
    mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buffer: await makeDocx(''),
  });
  assert.equal(emptyDocx.status, 400);
  assert.match((await emptyDocx.json()).error, /No readable text/);
});

test('returns clear errors for corrupted PDF and DOCX documents', async (t) => {
  const baseUrl = await startServer(t);
  const corruptedPdf = await upload(baseUrl, {
    filename: 'corrupted.pdf',
    mimetype: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\nthis is not a valid PDF structure'),
  });
  assert.equal(corruptedPdf.status, 400);
  assert.match((await corruptedPdf.json()).error, /PDF is corrupted/);

  const corruptedDocx = await upload(baseUrl, {
    filename: 'corrupted.docx',
    mimetype: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buffer: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00, 0x00]),
  });
  assert.equal(corruptedDocx.status, 400);
  assert.match((await corruptedDocx.json()).error, /DOCX file is corrupted/);
});

test('rejects multipart requests containing both input methods', async (t) => {
  const baseUrl = await startServer(t);
  const response = await upload(baseUrl, {
    filename: 'avery-example.pdf',
    mimetype: 'application/pdf',
    buffer: makePdf(fictionalResume),
    cvText: fictionalResume,
  });

  assert.equal(response.status, 400);
  assert.match((await response.json()).error, /upload a document or paste CV text, not both/);
});

test('reports password-protected PDFs without exposing parser errors', async () => {
  const passwordError = Object.assign(new Error('password required'), { name: 'PasswordException' });
  class LockedPdfParser {
    async getText() {
      throw passwordError;
    }

    async destroy() {}
  }

  await assert.rejects(
    extractDocumentText({
      originalname: 'locked.pdf',
      mimetype: 'application/pdf',
      buffer: makePdf(fictionalResume),
    }, { PdfParser: LockedPdfParser }),
    (error) => error instanceof DocumentProcessingError && /password-protected/.test(error.message),
  );
});
