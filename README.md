# TriniVitae

TriniVitae is a responsive resume builder and CV assistant for graduates and job seekers. It includes a resume form with live preview, local browser saving, deterministic ATS/CV tools, and optional Gemini-powered CV analysis.

## Technologies

- HTML, CSS, and vanilla JavaScript
- Node.js 20 or newer and Express
- Google's official `@google/genai` JavaScript SDK
- Gemini Interactions API with structured JSON output
- Node's built-in test runner and jsdom

## Run locally

1. Install Node.js 20 or newer.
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

The browser sends consented CV text to the same-origin `POST /api/cv-analysis` endpoint. Express validates the request, passes the CV to Google's `@google/genai` SDK, requests schema-constrained JSON from the configured Gemini model, validates that response, and returns it to the page. Gemini interactions use `store: false`; TriniVitae does not persist the submitted CV on the server or log its contents.

If Gemini is unavailable, rate-limited, or returns invalid data, the page displays the existing deterministic CV checklist instead. ATS analysis, section improvement, and CV tailoring remain local heuristic tools and are not changed into AI features in this phase.

## Privacy

The CV analysis page asks for consent before sending text to Google's AI service. If consent is not given, the local checklist still works and no CV text is sent. Do not submit information you do not want processed by Google. Review Google's current [Gemini API terms and data use guidance](https://ai.google.dev/gemini-api/terms) before using the service with real personal information. The API key remains on the server in `.env`; never add it to frontend code or commit it.

## Tests

Run the automated suite without making paid Gemini requests:

```sh
npm test
```

Tests use mocked analysis responses and fictional CV text.

## Current limitations

- AI analysis requires a valid Gemini API key and an available model/API quota.
- The app accepts pasted text; it does not parse uploaded CV files.
- ATS analysis, improvement, and tailoring are deterministic heuristics.
- Resume download currently produces an HTML file, not a PDF.

This project is being developed as the FlyRank Frontend AI Engineering Internship capstone.