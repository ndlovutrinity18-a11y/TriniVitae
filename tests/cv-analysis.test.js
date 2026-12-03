import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { createApp } from '../server.js';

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

test('serves existing pages through Express', async (t) => {
  const baseUrl = await startServer(t, createApp({ analyzeCV: async () => validAnalysis }));
  const response = await fetch(`${baseUrl}/analyze-cv.html`);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /cv-analysis-form/);
});

const analysisPage = await readFile(new URL('../analyze-cv.html', import.meta.url), 'utf8');
const frontendScript = await readFile(new URL('../script.js', import.meta.url), 'utf8');

function createAnalysisPage(fetchImplementation) {
  const dom = new JSDOM(analysisPage, {
    url: 'http://localhost/analyze-cv.html',
    runScripts: 'outside-only',
  });
  dom.window.fetch = fetchImplementation;
  dom.window.eval(frontendScript);
  dom.window.document.getElementById('cv-analysis-input').value = fictionalCV;
  dom.window.document.getElementById('cv-analysis-consent').checked = true;
  return dom;
}

function submitAnalysis(dom) {
  dom.window.document.getElementById('cv-analysis-form').dispatchEvent(
    new dom.window.Event('submit', { bubbles: true, cancelable: true }),
  );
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

  resolveResponse({ ok: true, json: async () => ({ analysis }) });
  await waitForAnalysis(dom);
  const recommendations = dom.window.document.getElementById('cv-recommendations');
  assert.equal(recommendations.textContent, maliciousText);
  assert.equal(recommendations.querySelector('img'), null);
  assert.equal(dom.window.pwned, undefined);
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
