import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import axe from 'axe-core';
import { createApp, extractGeminiAnalysis, isValidAnalysis } from '../server.js';

const validAnalysis = {
  assessment: 'A clear entry-level CV with relevant project experience.',
  score: 78,
  strengths: ['Includes a relevant academic project.'],
  missingSections: ['Add a concise professional summary.'],
  skillsIdentified: ['HTML', 'CSS'],
  improvementAreas: ['Clarify the outcomes of project work.'],
  recommendations: ['Describe the contribution to each project.'],
  languageSuggestions: ['Replace vague phrases with specific actions supported by the CV.'],
  experienceClarity: 'Project responsibilities are understandable, but outcomes could be clearer.',
};

const fictionalCV = [
  'Avery Example | Graduate Web Developer',
  'Education: Bachelor of Information Technology, North Coast University, 2024.',
  'Projects: Developed a responsive portfolio with HTML and CSS for a final-year project.',
  'Skills: HTML, CSS, JavaScript, communication, and teamwork.',
  'Experience: Volunteered as a technology tutor and helped students learn web fundamentals.',
].join('\n');

test('extracts and validates JSON from the last model-output step', () => {
  const interaction = {
    steps: [
      {
        type: 'model_output',
        content: [{ type: 'text', text: '{"assessment":"Earlier output"}' }],
      },
      { type: 'thought', summary: [{ type: 'text', text: 'Preparing the final response.' }] },
      {
        type: 'model_output',
        content: [
          { type: 'text', text: JSON.stringify(validAnalysis).slice(0, 40) },
          { type: 'text', text: JSON.stringify(validAnalysis).slice(40) },
        ],
      },
    ],
  };

  const analysis = extractGeminiAnalysis(interaction);
  assert.deepEqual(analysis, validAnalysis);
  assert.equal(isValidAnalysis(analysis), true);
});

test('rejects new-schema interactions without model-output text', () => {
  assert.throws(
    () => extractGeminiAnalysis({ steps: [{ type: 'thought', summary: [] }] }),
    /no structured analysis text/,
  );
});

async function startServer(t, app) {
  const server = createServer(app);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}`;
}

async function postAnalysis(baseUrl, body) {
  return fetch(`${baseUrl}/api/cv-analysis`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

test('accepts a CV and returns validated mocked analysis', async (t) => {
  let analyzedText;
  const baseUrl = await startServer(t, createApp({
    analyzeCV: async (cvText) => {
      analyzedText = cvText;
      return validAnalysis;
    },
  }));

  const response = await postAnalysis(baseUrl, { cvText: `  ${fictionalCV}  `, consent: true });
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).analysis, validAnalysis);
  assert.equal(analyzedText, fictionalCV);
});

test('rejects empty CV text without calling the analyzer', async (t) => {
  let analyzerCalled = false;
  const baseUrl = await startServer(t, createApp({
    analyzeCV: async () => {
      analyzerCalled = true;
      return validAnalysis;
    },
  }));

  const response = await postAnalysis(baseUrl, { cvText: '  \n ', consent: true });
  assert.equal(response.status, 400);
  assert.equal(analyzerCalled, false);
  assert.match((await response.json()).error, /Paste your CV text/);
});

test('rejects requests without explicit consent', async (t) => {
  let analyzerCalled = false;
  const baseUrl = await startServer(t, createApp({
    analyzeCV: async () => {
      analyzerCalled = true;
      return validAnalysis;
    },
  }));

  const response = await postAnalysis(baseUrl, { cvText: fictionalCV, consent: false });
  assert.equal(response.status, 400);
  assert.equal(analyzerCalled, false);
  assert.match((await response.json()).error, /Consent is required/);
});

test('rejects invalid Gemini output instead of returning it to the client', async (t) => {
  const baseUrl = await startServer(t, createApp({
    analyzeCV: async () => ({ score: 140, assessment: '<script>bad</script>' }),
  }));

  const response = await postAnalysis(baseUrl, { cvText: fictionalCV, consent: true });
  assert.equal(response.status, 502);
  assert.match((await response.json()).error, /invalid analysis/);
});

test('returns a clear rate-limit response for provider throttling', async (t) => {
  const rateLimitError = new Error('provider details are not returned');
  rateLimitError.status = 429;
  const baseUrl = await startServer(t, createApp({
    analyzeCV: async () => {
      throw rateLimitError;
    },
  }));

  const response = await postAnalysis(baseUrl, { cvText: fictionalCV, consent: true });
  assert.equal(response.status, 429);
  assert.match((await response.json()).error, /rate limited/);
});

test('sanitizes unexpected Gemini API errors', async (t) => {
  const baseUrl = await startServer(t, createApp({
    analyzeCV: async () => {
      throw new Error('private provider response details');
    },
  }));
  const response = await postAnalysis(baseUrl, { cvText: fictionalCV, consent: true });
  const payload = await response.json();

  assert.equal(response.status, 502);
  assert.match(payload.error, /could not analyze this CV/);
  assert.doesNotMatch(payload.error, /private provider response details/);
});

test('logs Gemini error details without logging the CV or API key', async (t) => {
  const privateCV = 'Avery Example avery@example.com +1 555 123 4567';
  const apiKey = 'test-secret-api-key';
  const providerError = Object.assign(new Error('SDK wrapper error'), {
    status: 400,
    error: {
      code: 400,
      message: `Invalid model request for Avery Example (avery@example.com, +1 555 123 4567); ${apiKey}`,
    },
  });
  const baseUrl = await startServer(t, createApp({
    analyzeCV: async () => {
      throw providerError;
    },
  }));
  const originalConsoleError = console.error;
  const originalApiKey = process.env.GEMINI_API_KEY;
  const loggedMessages = [];
  process.env.GEMINI_API_KEY = apiKey;
  console.error = (message) => loggedMessages.push(message);

  try {
    const response = await postAnalysis(baseUrl, { cvText: privateCV, consent: true });
    assert.equal(response.status, 502);
  } finally {
    console.error = originalConsoleError;
    if (originalApiKey === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalApiKey;
    }
  }

  assert.equal(loggedMessages.length, 1);
  assert.match(loggedMessages[0], /"code":400/);
  assert.match(loggedMessages[0], /"httpStatus":400/);
  assert.match(loggedMessages[0], /Invalid model request/);
  assert.doesNotMatch(loggedMessages[0], /Avery|avery@example\.com|555 123 4567|test-secret-api-key/);
});

test('serves all existing pages through Express', async (t) => {
  const baseUrl = await startServer(t, createApp({ analyzeCV: async () => validAnalysis }));
  const pages = [
    'index.html',
    'about.html',
    'analyze-cv.html',
    'ats-analysis.html',
    'build-resume.html',
    'improve-cv.html',
    'tailor-cv.html',
  ];

  for (const page of pages) {
    const response = await fetch(`${baseUrl}/${page}`);
    assert.equal(response.status, 200, `${page} should be served`);
    if (page === 'analyze-cv.html') {
      assert.match(await response.text(), /cv-analysis-form/);
    }
  }
  const componentResponse = await fetch(`${baseUrl}/cv-analysis-component.js`);
  assert.equal(componentResponse.status, 200);
  assert.match(await componentResponse.text(), /TriniVitaeCVAnalysis/);
});

test('preserves clear controls on other existing pages', () => {
  const atsPage = '<!doctype html><html><body><textarea id="ats-cv-input">sample</textarea><button data-clear="ats-cv-input">Clear</button></body></html>';
  const dom = new JSDOM(atsPage, { url: 'http://localhost/ats-analysis.html' });
  const context = {
    document: dom.window.document,
    fetch: async () => ({ ok: true, json: async () => ({}) }),
    FormData: dom.window.FormData,
    localStorage: dom.window.localStorage,
    window: dom.window,
  };
  runInNewContext(frontendScript, context, { filename: frontendScriptPath });
  dom.window.document.querySelector('[data-clear]').click();

  assert.equal(dom.window.document.getElementById('ats-cv-input').value, '');
  dom.window.close();
});

const analysisPage = await readFile(new URL('../analyze-cv.html', import.meta.url), 'utf8');
const componentScript = await readFile(new URL('../cv-analysis-component.js', import.meta.url), 'utf8');
const frontendScript = await readFile(new URL('../script.js', import.meta.url), 'utf8');
const componentScriptPath = fileURLToPath(new URL('../cv-analysis-component.js', import.meta.url));
const frontendScriptPath = fileURLToPath(new URL('../script.js', import.meta.url));

function createAnalysisPage(fetchImplementation) {
  const dom = new JSDOM(analysisPage, {
    url: 'http://localhost/analyze-cv.html',
    runScripts: 'outside-only',
    pretendToBeVisual: true,
  });
  dom.window.fetch = fetchImplementation;
  const context = {
    document: dom.window.document,
    fetch: fetchImplementation,
    FormData: dom.window.FormData,
    localStorage: dom.window.localStorage,
    window: dom.window,
  };
  runInNewContext(componentScript, context, { filename: componentScriptPath });
  runInNewContext(frontendScript, context, { filename: frontendScriptPath });
  dom.window.document.getElementById('cv-analysis-input').value = fictionalCV;
  dom.window.document.getElementById('cv-analysis-consent').checked = true;
  return dom;
}

function submitAnalysis(dom) {
  dom.window.document.getElementById('cv-analysis-form').dispatchEvent(
    new dom.window.Event('submit', { bubbles: true, cancelable: true }),
  );
}

function selectDocument(dom, name, type, content = 'fictional test file') {
  const fileInput = dom.window.document.getElementById('cv-document-input');
  const file = new dom.window.File([content], name, { type });
  Object.defineProperty(fileInput, 'files', { configurable: true, value: [file] });
  fileInput.dispatchEvent(new dom.window.Event('change', { bubbles: true }));
  return file;
}

function clearPastedCV(dom) {
  const cvInput = dom.window.document.getElementById('cv-analysis-input');
  cvInput.value = '';
  cvInput.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
}

async function waitForAnalysis(dom) {
  const button = dom.window.document.getElementById('analyze-cv-button');
  for (let attempt = 0; attempt < 100 && button.disabled; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  assert.equal(button.disabled, false, 'analysis should finish');
}

test('renders AI text as text and prevents duplicate in-flight submissions', async () => {
  let resolveResponse;
  let requestCount = 0;
  const maliciousText = '<img src=x onerror="window.pwned=true">';
  const analysis = { ...validAnalysis, recommendations: [maliciousText] };
  const dom = createAnalysisPage(() => {
    requestCount += 1;
    return new Promise((resolve) => {
      resolveResponse = resolve;
    });
  });

  submitAnalysis(dom);
  submitAnalysis(dom);
  assert.equal(requestCount, 1);
  assert.equal(dom.window.document.getElementById('analyze-cv-button').disabled, true);
  assert.equal(dom.window.document.getElementById('cv-analysis-results').getAttribute('aria-busy'), 'true');
  assert.match(dom.window.document.getElementById('analysis-status').textContent, /Analyzing your CV/);

  resolveResponse({ ok: true, json: async () => ({ analysis }) });
  await waitForAnalysis(dom);
  const recommendations = dom.window.document.getElementById('cv-recommendations');
  assert.equal(recommendations.textContent, maliciousText);
  assert.equal(recommendations.querySelector('img'), null);
  assert.equal(dom.window.pwned, undefined);
  assert.equal(dom.window.document.getElementById('cv-analysis-results').getAttribute('aria-busy'), 'false');
  assert.equal(dom.window.document.getElementById('analyze-cv-button').disabled, false);
  dom.window.close();
});

test('validates missing and overlong CV text with an announced, focused field error', () => {
  const dom = createAnalysisPage(async () => {
    throw new Error('A request must not be sent for invalid text.');
  });
  const cvInput = dom.window.document.getElementById('cv-analysis-input');
  cvInput.value = '';
  submitAnalysis(dom);

  assert.equal(dom.window.document.activeElement, cvInput);
  assert.equal(cvInput.getAttribute('aria-invalid'), 'true');
  assert.equal(dom.window.document.getElementById('analysis-status').getAttribute('role'), 'status');
  assert.equal(dom.window.document.getElementById('analysis-status').getAttribute('aria-live'), 'polite');
  assert.match(dom.window.document.getElementById('analysis-status').textContent, /Paste your CV text/);

  cvInput.value = 'x'.repeat(20001);
  submitAnalysis(dom);
  assert.equal(cvInput.getAttribute('aria-invalid'), 'true');
  assert.match(dom.window.document.getElementById('analysis-status').textContent, /20,000 characters or fewer/);
  dom.window.close();
});

test('displays clear empty-state text for valid analyses with empty lists', async () => {
  const analysis = {
    ...validAnalysis,
    missingSections: [],
    skillsIdentified: [],
    languageSuggestions: [],
  };
  const dom = createAnalysisPage(async () => ({
    ok: true,
    json: async () => ({ analysis }),
  }));

  submitAnalysis(dom);
  await waitForAnalysis(dom);
  assert.match(dom.window.document.getElementById('cv-weaknesses').textContent, /No missing or weak sections/);
  assert.match(dom.window.document.getElementById('cv-skills').textContent, /No skills were clearly identified/);
  assert.match(dom.window.document.getElementById('cv-language-suggestions').textContent, /No professional language suggestions/);
  dom.window.close();
});

test('falls back to the existing deterministic CV checklist when the API fails', async () => {
  const dom = createAnalysisPage(async () => {
    throw new TypeError('network unavailable');
  });

  submitAnalysis(dom);
  await waitForAnalysis(dom);
  assert.equal(dom.window.document.getElementById('cv-assessment').textContent, 'This is a basic local checklist, not an AI assessment.');
  assert.match(dom.window.document.getElementById('analysis-status').textContent, /local checklist instead/);
  assert.notEqual(dom.window.document.getElementById('cv-score').textContent, '0');
  dom.window.close();
});

test('uses the local checklist without sending CV text when consent is not given', () => {
  let requestCount = 0;
  const dom = createAnalysisPage(async () => {
    requestCount += 1;
    return { ok: true, json: async () => ({ analysis: validAnalysis }) };
  });
  dom.window.document.getElementById('cv-analysis-consent').checked = false;

  submitAnalysis(dom);
  assert.equal(requestCount, 0);
  assert.match(dom.window.document.getElementById('analysis-status').textContent, /your CV was not sent to Google/);
  assert.equal(dom.window.document.getElementById('cv-assessment').textContent, 'This is a basic local checklist, not an AI assessment.');
  dom.window.close();
});

test('shows selected document name and lets keyboard users remove it', () => {
  const dom = createAnalysisPage(async () => ({ ok: true, json: async () => ({}) }));
  const fileInput = dom.window.document.getElementById('cv-document-input');
  let pickerOpened = false;
  fileInput.click = () => {
    pickerOpened = true;
  };
  dom.window.document.getElementById('choose-cv-document').click();
  assert.equal(pickerOpened, true);
  selectDocument(dom, 'avery-example.pdf', 'application/pdf');

  assert.equal(dom.window.document.getElementById('selected-document').hidden, false);
  assert.equal(dom.window.document.getElementById('selected-document-name').textContent, 'avery-example.pdf');
  dom.window.document.getElementById('remove-cv-document').click();
  assert.equal(dom.window.document.getElementById('selected-document').hidden, true);
  assert.equal(dom.window.document.activeElement.id, 'choose-cv-document');
  dom.window.close();
});

test('accepts DOCX selection and announces upload validation errors accessibly', () => {
  const dom = createAnalysisPage(async () => ({ ok: true, json: async () => ({}) }));
  const status = dom.window.document.getElementById('document-upload-status');
  selectDocument(dom, 'avery-example.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');

  assert.equal(dom.window.document.getElementById('selected-document-name').textContent, 'avery-example.docx');
  assert.equal(status.getAttribute('role'), 'status');
  assert.equal(status.getAttribute('aria-live'), 'polite');

  selectDocument(dom, 'wrong-type.pdf', 'application/msword');
  assert.equal(dom.window.document.getElementById('selected-document').hidden, true);
  assert.equal(status.dataset.state, 'error');
  assert.match(status.textContent, /media type does not match/);
  dom.window.close();
});

test('prevents submission when a file and pasted CV text are both selected', () => {
  let requestCount = 0;
  const dom = createAnalysisPage(async () => {
    requestCount += 1;
    return { ok: true, json: async () => ({ analysis: validAnalysis }) };
  });
  selectDocument(dom, 'avery-example.pdf', 'application/pdf');
  const cvInput = dom.window.document.getElementById('cv-analysis-input');
  cvInput.value = fictionalCV;
  cvInput.dispatchEvent(new dom.window.Event('input', { bubbles: true }));

  submitAnalysis(dom);
  assert.equal(requestCount, 0);
  assert.match(dom.window.document.getElementById('document-upload-status').textContent, /Choose one input method/);
  dom.window.close();
});

test('validates unsupported extensions and oversize files before upload', () => {
  let requestCount = 0;
  const dom = createAnalysisPage(async () => {
    requestCount += 1;
    return { ok: true, json: async () => ({}) };
  });

  selectDocument(dom, 'old-resume.doc', 'application/msword');
  assert.match(dom.window.document.getElementById('document-upload-status').textContent, /legacy DOC files are not supported/);

  selectDocument(dom, 'large-resume.pdf', 'application/pdf', new Uint8Array(5 * 1024 * 1024 + 1));
  assert.match(dom.window.document.getElementById('document-upload-status').textContent, /5 MB or smaller/);
  assert.equal(requestCount, 0);
  dom.window.close();
});

test('runs the local fallback on extracted text without sending it to Gemini absent consent', async () => {
  const requestUrls = [];
  const dom = createAnalysisPage(async (url) => {
    requestUrls.push(url);
    return { ok: true, json: async () => ({ cvText: fictionalCV }) };
  });
  dom.window.document.getElementById('cv-analysis-consent').checked = false;
  clearPastedCV(dom);
  selectDocument(dom, 'avery-example.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');

  submitAnalysis(dom);
  await waitForAnalysis(dom);
  assert.deepEqual(requestUrls, ['/api/cv-extract']);
  assert.equal(dom.window.document.getElementById('cv-assessment').textContent, 'This is a basic local checklist, not an AI assessment.');
  assert.match(dom.window.document.getElementById('analysis-status').textContent, /not sent to Google/);
  dom.window.close();
});

test('falls back using extracted document text when the Gemini request fails', async () => {
  const requestUrls = [];
  const dom = createAnalysisPage(async (url) => {
    requestUrls.push(url);
    if (url === '/api/cv-extract') {
      return { ok: true, json: async () => ({ cvText: fictionalCV }) };
    }
    return { ok: false, json: async () => ({ error: 'Gemini is unavailable.' }) };
  });
  clearPastedCV(dom);
  selectDocument(dom, 'avery-example.pdf', 'application/pdf');

  submitAnalysis(dom);
  await waitForAnalysis(dom);
  assert.deepEqual(requestUrls, ['/api/cv-extract', '/api/cv-analysis']);
  assert.equal(dom.window.document.getElementById('cv-assessment').textContent, 'This is a basic local checklist, not an AI assessment.');
  assert.match(dom.window.document.getElementById('analysis-status').textContent, /Gemini is unavailable.*local checklist instead/);
  dom.window.close();
});

test('reports no axe-detected WCAG 2.1 A/AA DOM violations on the CV analysis page', async () => {
  const dom = createAnalysisPage(async () => ({ ok: true, json: async () => ({ analysis: validAnalysis }) }));
  dom.window.HTMLCanvasElement.prototype.getContext = () => ({
    fillText() {},
    measureText: () => ({ width: 0 }),
  });
  dom.window.eval(axe.source);
  const results = await dom.window.axe.run(dom.window.document, {
    runOnly: {
      type: 'tag',
      values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
    },
    rules: {
      'color-contrast': { enabled: false },
    },
  });

  assert.equal(results.violations.length, 0, JSON.stringify(results.violations.map(({ id, help }) => ({ id, help }))));
  dom.window.close();
});
