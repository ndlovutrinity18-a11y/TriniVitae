(function (global) {
  const MAX_CV_UPLOAD_SIZE = 5 * 1024 * 1024;
  const DOCUMENT_MIME_TYPES = {
    '.pdf': 'application/pdf',
    '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  };

  function initializeCVAnalysis({
    document: documentRef = global.document,
    fetchFunction = (...args) => global.fetch(...args),
    FormDataConstructor = global.FormData,
    createFallbackAnalysis,
  }) {
    const form = documentRef.getElementById('cv-analysis-form');
    if (!form) {
      return;
    }

    function setAnalysisStatus(message, state = 'info') {
      const status = documentRef.getElementById('analysis-status');
      if (!status) {
        return;
      }
      status.textContent = message;
      status.dataset.state = state;
    }

    function setDocumentUploadStatus(message, state = 'info', code = '') {
      const status = documentRef.getElementById('document-upload-status');
      if (!status) {
        return;
      }
      status.textContent = message;
      status.dataset.state = state;
      status.dataset.code = code;
    }

    function getSelectedDocument() {
      return documentRef.getElementById('cv-document-input')?.files?.[0] || null;
    }

    function clearSelectedDocument(
      message = 'No document selected. Choose one PDF or DOCX file (maximum 5 MB).',
      state = 'info',
    ) {
      const fileInput = documentRef.getElementById('cv-document-input');
      const selectedDocument = documentRef.getElementById('selected-document');
      const selectedName = documentRef.getElementById('selected-document-name');

      if (fileInput) fileInput.value = '';
      if (selectedName) selectedName.textContent = '';
      if (selectedDocument) selectedDocument.hidden = true;
      setDocumentUploadStatus(message, state);
    }

    function handleDocumentSelection() {
      const file = getSelectedDocument();
      if (!file) {
        clearSelectedDocument();
        return;
      }

      const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
      if (!Object.hasOwn(DOCUMENT_MIME_TYPES, extension)) {
        clearSelectedDocument('Unsupported file type. Choose a PDF or DOCX file; legacy DOC files are not supported.', 'error');
        return;
      }
      if (file.size > MAX_CV_UPLOAD_SIZE) {
        clearSelectedDocument('Files must be 5 MB or smaller.', 'error');
        return;
      }
      if (file.type !== DOCUMENT_MIME_TYPES[extension]) {
        clearSelectedDocument('The file media type does not match its PDF or DOCX extension.', 'error');
        return;
      }

      const selectedDocument = documentRef.getElementById('selected-document');
      const selectedName = documentRef.getElementById('selected-document-name');
      if (selectedName) selectedName.textContent = file.name;
      if (selectedDocument) selectedDocument.hidden = false;
      setDocumentUploadStatus(`${file.name} selected. Remove it or clear pasted text to switch input methods.`);
      updateInputMethodStatus();
    }

    function updateInputMethodStatus() {
      const file = getSelectedDocument();
      const cvInput = documentRef.getElementById('cv-analysis-input');
      const hasPastedText = Boolean(cvInput?.value.trim());
      if (file && hasPastedText) {
        setDocumentUploadStatus(
          'Both a document and pasted CV text are present. Remove the file or clear the pasted text to choose one input method.',
          'error',
          'both-inputs',
        );
        return;
      }
      if (file) {
        setDocumentUploadStatus(`${file.name} selected. Remove it or clear pasted text to switch input methods.`);
        return;
      }
      const status = documentRef.getElementById('document-upload-status');
      if (status?.dataset.code === 'both-inputs') {
        setDocumentUploadStatus('No document selected. Choose one PDF or DOCX file (maximum 5 MB).');
      }
    }

    function setCVInputInvalid(invalid) {
      const cvInput = documentRef.getElementById('cv-analysis-input');
      if (cvInput) {
        cvInput.setAttribute('aria-invalid', String(invalid));
      }
    }

    function isValidAnalysisResponse(analysis) {
      const isText = (value) => typeof value === 'string' && value.trim().length > 0;
      const isTextList = (value) => Array.isArray(value)
        && value.length <= 10
        && value.every(isText);

      return Boolean(
        analysis
        && typeof analysis === 'object'
        && !Array.isArray(analysis)
        && Number.isInteger(analysis.score)
        && analysis.score >= 0
        && analysis.score <= 100
        && isText(analysis.assessment)
        && isText(analysis.experienceClarity)
        && isTextList(analysis.strengths)
        && isTextList(analysis.missingSections)
        && isTextList(analysis.skillsIdentified)
        && isTextList(analysis.improvementAreas)
        && isTextList(analysis.recommendations)
        && isTextList(analysis.languageSuggestions)
      );
    }

    function setResultList(elementId, items) {
      const container = documentRef.getElementById(elementId);
      if (!container) {
        return;
      }
      container.replaceChildren(...items.map((item) => {
        const listItem = documentRef.createElement('li');
        listItem.textContent = item;
        return listItem;
      }));
    }

    function setResultParagraph(elementId, text) {
      const container = documentRef.getElementById(elementId);
      if (!container) {
        return;
      }
      container.textContent = text;
      container.classList.toggle('empty', !text);
    }

    function renderAnalysisContent(result) {
      const score = documentRef.getElementById('cv-score');
      if (score) score.textContent = result.score;
      setResultParagraph('cv-assessment', result.assessment);
      setResultParagraph('cv-experience-clarity', result.experienceClarity);
      setResultList('cv-strengths', result.strengths.length ? result.strengths : ['No clear strengths were identified.']);
      setResultList('cv-weaknesses', result.missingSections.length ? result.missingSections : ['No missing or weak sections were identified.']);
      setResultList('cv-skills', result.skillsIdentified.length ? result.skillsIdentified : ['No skills were clearly identified in the CV.']);
      setResultList('cv-improvements', result.improvementAreas.length ? result.improvementAreas : ['No specific improvement areas were identified.']);
      setResultList('cv-recommendations', result.recommendations.length ? result.recommendations : ['No specific recommendations are available.']);
      setResultList('cv-language-suggestions', result.languageSuggestions.length ? result.languageSuggestions : ['No professional language suggestions are available.']);
    }

    async function renderAnalysisResults(event) {
      event.preventDefault();
      const cvInput = documentRef.getElementById('cv-analysis-input');
      const documentInput = documentRef.getElementById('cv-document-input');
      const consent = documentRef.getElementById('cv-analysis-consent');
      const button = documentRef.getElementById('analyze-cv-button');
      const results = documentRef.getElementById('cv-analysis-results');
      const cvText = cvInput ? cvInput.value.trim() : '';
      const uploadedFile = documentInput?.files?.[0] || null;

      if (button.disabled) {
        return;
      }
      if (uploadedFile && cvText) {
        const message = 'Choose one input method: remove the file or clear the pasted CV text before analyzing.';
        setDocumentUploadStatus(message, 'error', 'both-inputs');
        setAnalysisStatus(message, 'error');
        return;
      }
      if (!cvText && !uploadedFile) {
        setCVInputInvalid(true);
        setAnalysisStatus('Paste your CV text before requesting an analysis.', 'error');
        cvInput?.focus();
        return;
      }
      if (cvText.length > 20000) {
        setCVInputInvalid(true);
        setAnalysisStatus('CV text must be 20,000 characters or fewer.', 'error');
        cvInput?.focus();
        return;
      }
      setCVInputInvalid(false);
      if (!uploadedFile && !consent?.checked) {
        renderAnalysisContent(createFallbackAnalysis(cvText));
        setAnalysisStatus('Consent not provided. Showing the local checklist; your CV was not sent to Google.', 'info');
        return;
      }

      button.disabled = true;
      if (results) results.setAttribute('aria-busy', 'true');
      let fallbackText = cvText;
      let requestStage = 'extraction';

      try {
        if (uploadedFile) {
          setAnalysisStatus('Uploading the document to TriniVitae for in-memory text extraction...', 'loading');
          setDocumentUploadStatus(`Extracting text from ${uploadedFile.name}...`, 'loading');
          const formData = new FormDataConstructor();
          formData.append('cvDocument', uploadedFile);
          const extractionResponse = await fetchFunction('/api/cv-extract', {
            method: 'POST',
            body: formData,
          });
          const extractionPayload = await extractionResponse.json();
          if (!extractionResponse.ok) {
            throw new Error(extractionPayload?.error || 'The uploaded document could not be extracted.');
          }
          fallbackText = extractionPayload?.cvText?.trim() || '';
          if (!fallbackText) {
            throw new Error('No readable text was found in the document.');
          }
          if (fallbackText.length > 20000) {
            throw new Error('Extracted CV text must be 20,000 characters or fewer.');
          }
          setDocumentUploadStatus(`Text extracted from ${uploadedFile.name}.`);

          if (!consent?.checked) {
            renderAnalysisContent(createFallbackAnalysis(fallbackText));
            setAnalysisStatus('Document text was extracted for local analysis. AI consent was not given, so it was not sent to Google.', 'info');
            return;
          }
        }

        requestStage = 'analysis';
        setAnalysisStatus('Analyzing your CV. Please wait...', 'loading');
        const response = await fetchFunction('/api/cv-analysis', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cvText: fallbackText, consent: true }),
        });
        const payload = await response.json();

        if (!response.ok) {
          throw new Error(payload?.error || 'The AI service could not complete the analysis.');
        }
        if (!isValidAnalysisResponse(payload.analysis)) {
          throw new Error('The AI service returned an invalid response.');
        }

        renderAnalysisContent(payload.analysis);
        setAnalysisStatus('AI analysis complete. Review suggestions carefully and verify that they reflect your actual experience.', 'success');
      } catch (error) {
        if (fallbackText) {
          renderAnalysisContent(createFallbackAnalysis(fallbackText));
        }
        const reason = error instanceof TypeError
          ? requestStage === 'extraction'
            ? 'The document extraction service could not be reached.'
            : 'The AI service could not be reached.'
          : error.message;
        setAnalysisStatus(fallbackText ? `${reason} Showing the local checklist instead.` : reason, 'error');
      } finally {
        button.disabled = false;
        if (results) results.setAttribute('aria-busy', 'false');
      }
    }

    form.addEventListener('submit', renderAnalysisResults);
    const documentInput = documentRef.getElementById('cv-document-input');
    documentRef.getElementById('choose-cv-document')?.addEventListener('click', () => documentInput?.click());
    documentInput?.addEventListener('change', handleDocumentSelection);
    documentRef.getElementById('remove-cv-document')?.addEventListener('click', () => {
      clearSelectedDocument();
      documentRef.getElementById('choose-cv-document')?.focus();
    });
    documentRef.getElementById('cv-analysis-input')?.addEventListener('input', updateInputMethodStatus);
    documentRef.querySelectorAll('#cv-analysis-form [data-clear]').forEach((button) => {
      button.addEventListener('click', () => {
        button.dataset.clear.split(',').forEach((id) => {
          const field = documentRef.getElementById(id.trim());
          if (field) {
            field.value = '';
          }
        });
        updateInputMethodStatus();
      });
    });
  }

  global.TriniVitaeCVAnalysis = { initialize: initializeCVAnalysis };
})(window);
