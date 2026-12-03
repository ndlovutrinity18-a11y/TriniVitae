# TriniVitae

TriniVitae is a responsive resume builder and CV assistant for graduates and job seekers. It includes a resume form with live preview, local browser saving, deterministic ATS/CV tools, and optional Gemini-powered CV analysis.

## Technologies

- HTML, CSS, and vanilla JavaScript
- Node.js 20.16+ within the 20.x series, or 22.3+ and Express
- Google's official `@google/genai` JavaScript SDK
- Gemini Interactions API with structured JSON output
- Multer, `pdf-parse`, and Mammoth for in-memory PDF/DOCX extraction
- Node's built-in test runner and V8 coverage report, jsdom, and axe-core

## Run locally

1. Install Node.js 20.16+ within the 20.x series, or 22.3 or newer. The PDF parser does not support Node 21 or 22.0-22.2.
2. From the project root, install dependencies:

   ```sh
   npm install
   ```

3. Create a Gemini API key in [Google AI Studio](https://aistudio.google.com/apikey).
4. Copy `.env.example` to `.env` and add your key as `GEMINI_API_KEY`. In PowerShell:

   ```powershell
   Copy-Item .env.example .env
   ```

   Edit `.env` and replace the example value. Do not commit or share this file.
5. Start the server:

   ```sh
   npm start
   ```

6. Open [http://localhost:3000](http://localhost:3000).

The application can still be browsed with no API key configured. The AI analysis then falls back to the local CV checklist.

## Gemini integration

The browser sends pasted, consented CV text to the same-origin `POST /api/cv-analysis` endpoint. For a PDF or DOCX, it first sends the document to `POST /api/cv-extract`; Multer holds the file in memory and `pdf-parse` or Mammoth extracts plain text. The browser then uses the same CV analysis endpoint as pasted text. Express validates the request, passes consented CV text to Google's `@google/genai` SDK, requests schema-constrained JSON from the configured Gemini model, extracts JSON text from the final `model_output` step in the Interactions response, validates that response, and returns it to the page. Gemini interactions use `store: false`; TriniVitae does not write uploaded documents or extracted text to disk or log their contents.

If Gemini is unavailable, rate-limited, or returns invalid data, the page displays the existing deterministic CV checklist instead. ATS analysis, section improvement, and CV tailoring remain local heuristic tools and are not changed into AI features in this phase.

When a Gemini analysis request fails, the server terminal prints a `[Gemini API]` diagnostic containing the provider error code, HTTP status, and a redacted error message. The diagnostic does not include the CV text or API key; email addresses, phone-like numbers, and terms found in the submitted CV are redacted from the message. The browser continues to show the same safe fallback message.

## Privacy

The CV analysis page explains that uploaded files are sent to the TriniVitae server for temporary in-memory extraction. It asks for consent before extracted or pasted CV text is sent to Google's AI service. Without consent, the local checklist still works and no CV content is sent to Gemini. Do not submit information you do not want processed by Google. Review Google's current [Gemini API terms and data use guidance](https://ai.google.dev/gemini-api/terms) before using the service with real personal information. The API key remains on the server in `.env`; never add it to frontend code or commit it.

## Tests

Run the automated suite without making paid Gemini requests:

```sh
npm test
```

Tests use mocked analysis responses and generated fictional PDF/DOCX documents; they do not call Gemini. Frontend interaction tests load the rendered CV analysis page in jsdom, and accessibility checks use axe-core against WCAG 2.1 A/AA rules.

Generate the per-file coverage report with:

```sh
npm run test:coverage
```

The report includes the CV analysis UI component (`cv-analysis-component.js`) and the backend modules exercised by the tests. No source-file coverage exclusions are configured; inspect the per-file uncovered lines as well as the aggregate. Static HTML and CSS are not executable JavaScript coverage inputs. The axe-core check disables its `color-contrast` rule because jsdom does not provide browser-rendered visual contrast; automated checks do not establish full WCAG compliance.

## Current limitations

- AI analysis requires a valid Gemini API key and an available model/API quota.
- Upload supports text-based PDF and DOCX files up to 5 MB; legacy DOC files are rejected.
- Scanned/image-only PDFs need OCR, which is not included.
- ATS analysis, improvement, and tailoring are deterministic heuristics.
- Resume download currently produces an HTML file, not a PDF.

This project is being developed as the FlyRank Frontend AI Engineering Internship capstone.