const STORAGE_KEYS = {
  resume: 'triniVitae.resume',
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

const STOP_WORDS = new Set([
  'a', 'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and', 'any', 'are', 'as', 'at',
  'be', 'because', 'been', 'before', 'being', 'below', 'between', 'both', 'but', 'by', 'can', 'could',
  'did', 'do', 'does', 'doing', 'down', 'during', 'each', 'few', 'for', 'from', 'further', 'had', 'has',
  'have', 'having', 'he', 'her', 'here', 'hers', 'herself', 'him', 'himself', 'his', 'how', 'i', 'if',
  'in', 'into', 'is', 'it', 'its', 'itself', 'just', 'me', 'more', 'most', 'my', 'myself', 'no', 'nor',
  'not', 'of', 'off', 'on', 'once', 'only', 'or', 'other', 'our', 'ours', 'ourselves', 'out', 'over',
  'own', 'same', 'she', 'should', 'so', 'some', 'such', 'than', 'that', 'the', 'their', 'theirs', 'them',
  'themselves', 'then', 'there', 'these', 'they', 'this', 'those', 'through', 'to', 'too', 'under', 'until',
  'up', 'very', 'was', 'we', 'were', 'what', 'when', 'where', 'which', 'while', 'who', 'whom', 'why',
  'with', 'you', 'your', 'yours', 'yourself', 'yourselves'
]);

const COMMON_ACTION_VERBS = {
  summary: ['driven', 'motivated', 'results-focused', 'detail-oriented', 'adaptable'],
  'Work Experience': ['delivered', 'managed', 'led', 'improved', 'streamlined', 'coordinated'],
  'Project Description': ['designed', 'developed', 'launched', 'built', 'created', 'implemented'],
  Skills: ['strengthened', 'expanded', 'applied', 'leveraged', 'utilized'],
  Education: ['completed', 'earned', 'studied', 'focused', 'strengthened']
};

const defaultResume = () => ({
  fullName: '',
  professionalTitle: '',
  email: '',
  phone: '',
  location: '',
  linkedIn: '',
  portfolio: '',
  summary: '',
  education: [{ institution: '', qualification: '', field: '', startYear: '', endYear: '' }],
  experience: [{ jobTitle: '', company: '', startDate: '', endDate: '', description: '' }],
  skills: [''],
  projects: [{ name: '', description: '', technologies: '' }],
});

let currentResume = loadResume();

const navToggle = document.querySelector('.nav-toggle');
const siteNav = document.querySelector('.site-nav');
const navLinks = document.querySelectorAll('.nav-link');

function initializeNavigation() {
  if (!navToggle || !siteNav) {
    return;
  }

  navToggle.addEventListener('click', () => {
    const isOpen = siteNav.classList.toggle('is-open');
    navToggle.setAttribute('aria-expanded', String(isOpen));
  });

  navLinks.forEach((link) => {
    link.addEventListener('click', () => {
      siteNav.classList.remove('is-open');
      navToggle.setAttribute('aria-expanded', 'false');
    });
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && window.innerWidth <= 680 && siteNav.classList.contains('is-open')) {
      siteNav.classList.remove('is-open');
      navToggle.setAttribute('aria-expanded', 'false');
      navToggle.focus();
    }
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 680) {
      siteNav.classList.remove('is-open');
      navToggle.setAttribute('aria-expanded', 'false');
    }
  });
}

function loadResume() {
  const saved = localStorage.getItem(STORAGE_KEYS.resume);
  if (!saved) {
    return defaultResume();
  }

  try {
    const parsed = JSON.parse(saved);
    return { ...defaultResume(), ...parsed, education: parsed.education?.length ? parsed.education : defaultResume().education, experience: parsed.experience?.length ? parsed.experience : defaultResume().experience, skills: parsed.skills?.length ? parsed.skills : [''], projects: parsed.projects?.length ? parsed.projects : defaultResume().projects };
  } catch (error) {
    return defaultResume();
  }
}

function saveResumeData() {
  localStorage.setItem(STORAGE_KEYS.resume, JSON.stringify(currentResume));
}

function renderEducationList() {
  const list = document.getElementById('education-list');
  if (!list) {
    return;
  }

  list.innerHTML = currentResume.education
    .map((item, index) => `
      <div class="entry-card" data-array="education" data-index="${index}">
        <div class="entry-card-header">
          <span class="entry-card-title">Education ${index + 1}</span>
          <button type="button" class="remove-entry" data-array="education" data-index="${index}">Remove</button>
        </div>
        <div class="field-grid two-col">
          <label>
            <span>Institution</span>
            <input type="text" value="${escapeHtml(item.institution)}" data-array="education" data-index="${index}" data-field="institution" placeholder="Institution" />
          </label>
          <label>
            <span>Qualification</span>
            <input type="text" value="${escapeHtml(item.qualification)}" data-array="education" data-index="${index}" data-field="qualification" placeholder="BSc / Diploma" />
          </label>
          <label>
            <span>Field of study</span>
            <input type="text" value="${escapeHtml(item.field)}" data-array="education" data-index="${index}" data-field="field" placeholder="Computer Science" />
          </label>
          <label>
            <span>Start year</span>
            <input type="text" value="${escapeHtml(item.startYear)}" data-array="education" data-index="${index}" data-field="startYear" placeholder="2020" />
          </label>
          <label>
            <span>End year</span>
            <input type="text" value="${escapeHtml(item.endYear)}" data-array="education" data-index="${index}" data-field="endYear" placeholder="2024" />
          </label>
        </div>
      </div>
    `)
    .join('');
}

function renderExperienceList() {
  const list = document.getElementById('experience-list');
  if (!list) {
    return;
  }

  list.innerHTML = currentResume.experience
    .map((item, index) => `
      <div class="entry-card" data-array="experience" data-index="${index}">
        <div class="entry-card-header">
          <span class="entry-card-title">Experience ${index + 1}</span>
          <button type="button" class="remove-entry" data-array="experience" data-index="${index}">Remove</button>
        </div>
        <div class="field-grid two-col">
          <label>
            <span>Job title</span>
            <input type="text" value="${escapeHtml(item.jobTitle)}" data-array="experience" data-index="${index}" data-field="jobTitle" placeholder="Junior Data Analyst" />
          </label>
          <label>
            <span>Company</span>
            <input type="text" value="${escapeHtml(item.company)}" data-array="experience" data-index="${index}" data-field="company" placeholder="Company name" />
          </label>
          <label>
            <span>Start date</span>
            <input type="text" value="${escapeHtml(item.startDate)}" data-array="experience" data-index="${index}" data-field="startDate" placeholder="Jan 2024" />
          </label>
          <label>
            <span>End date</span>
            <input type="text" value="${escapeHtml(item.endDate)}" data-array="experience" data-index="${index}" data-field="endDate" placeholder="Current" />
          </label>
          <label class="full-width">
            <span>Description</span>
            <textarea rows="4" data-array="experience" data-index="${index}" data-field="description" placeholder="Describe responsibilities and outcomes.">${escapeHtml(item.description)}</textarea>
          </label>
        </div>
      </div>
    `)
    .join('');
}

function renderSkillsList() {
  const list = document.getElementById('skills-list');
  if (!list) {
    return;
  }

  list.innerHTML = currentResume.skills
    .map((item, index) => `
      <div class="entry-card" data-array="skills" data-index="${index}">
        <div class="entry-card-header">
          <span class="entry-card-title">Skill ${index + 1}</span>
          <button type="button" class="remove-entry" data-array="skills" data-index="${index}">Remove</button>
        </div>
        <label>
          <span>Skill</span>
          <input type="text" value="${escapeHtml(item)}" data-array="skills" data-index="${index}" data-field="skill" placeholder="Excel, communication, etc." />
        </label>
      </div>
    `)
    .join('');
}

function renderProjectsList() {
  const list = document.getElementById('projects-list');
  if (!list) {
    return;
  }

  list.innerHTML = currentResume.projects
    .map((item, index) => `
      <div class="entry-card" data-array="projects" data-index="${index}">
        <div class="entry-card-header">
          <span class="entry-card-title">Project ${index + 1}</span>
          <button type="button" class="remove-entry" data-array="projects" data-index="${index}">Remove</button>
        </div>
        <div class="field-grid two-col">
          <label>
            <span>Project name</span>
            <input type="text" value="${escapeHtml(item.name)}" data-array="projects" data-index="${index}" data-field="name" placeholder="Portfolio website" />
          </label>
          <label>
            <span>Technologies used</span>
            <input type="text" value="${escapeHtml(item.technologies)}" data-array="projects" data-index="${index}" data-field="technologies" placeholder="HTML, CSS, JavaScript" />
          </label>
          <label class="full-width">
            <span>Description</span>
            <textarea rows="4" data-array="projects" data-index="${index}" data-field="description" placeholder="Describe the project and impact.">${escapeHtml(item.description)}</textarea>
          </label>
        </div>
      </div>
    `)
    .join('');
}

function renderResumeForm() {
  const fullName = document.getElementById('full-name');
  const professionalTitle = document.getElementById('professional-title');
  const email = document.getElementById('email');
  const phone = document.getElementById('phone');
  const location = document.getElementById('location');
  const linkedin = document.getElementById('linkedin');
  const portfolio = document.getElementById('portfolio');
  const summary = document.getElementById('summary');

  if (fullName) fullName.value = currentResume.fullName;
  if (professionalTitle) professionalTitle.value = currentResume.professionalTitle;
  if (email) email.value = currentResume.email;
  if (phone) phone.value = currentResume.phone;
  if (location) location.value = currentResume.location;
  if (linkedin) linkedin.value = currentResume.linkedIn;
  if (portfolio) portfolio.value = currentResume.portfolio;
  if (summary) summary.value = currentResume.summary;

  renderEducationList();
  renderExperienceList();
  renderSkillsList();
  renderProjectsList();
}

function generateResumePreview() {
  const preview = document.getElementById('resume-preview');
  if (!preview) {
    return;
  }

  const resume = currentResume;
  const safeName = escapeHtml(resume.fullName) || 'Your Name';
  const safeTitle = escapeHtml(resume.professionalTitle) || 'Professional Title';
  const safeSummary = escapeHtml(resume.summary) || 'Add a professional summary to introduce your experience and goals.';
  const formattedContact = [resume.email, resume.phone, resume.location, resume.linkedIn, resume.portfolio]
    .filter(Boolean)
    .map((item) => escapeHtml(item))
    .join(' | ');
  const educationHtml = resume.education
    .filter((entry) => entry.institution || entry.qualification || entry.field)
    .map((entry) => `
      <div class="preview-card">
        <div class="preview-item-title"><span>${escapeHtml(entry.qualification || 'Qualification')}</span><span>${escapeHtml(entry.startYear || '')}${entry.startYear && entry.endYear ? ' - ' : ''}${escapeHtml(entry.endYear || '')}</span></div>
        <div class="preview-meta">${escapeHtml(entry.institution || 'Institution')}</div>
        <div class="preview-subtext">${escapeHtml(entry.field || 'Field of study')}</div>
      </div>
    `)
    .join('') || '<div class="preview-card"><div class="preview-subtext">Add education details to show your foundation.</div></div>';
  const experienceHtml = resume.experience
    .filter((entry) => entry.jobTitle || entry.company || entry.description)
    .map((entry) => `
      <div class="preview-card">
        <div class="preview-item-title"><span>${escapeHtml(entry.jobTitle || 'Job Title')}</span>
          <span>${escapeHtml(entry.startDate || '')}${entry.startDate && entry.endDate ? ' - ' : ''}${escapeHtml(entry.endDate || '')}</span>
        </div>
        <div class="preview-meta">${escapeHtml(entry.company || 'Company')}</div>
        <div class="preview-subtext">${escapeHtml(entry.description || 'Add key responsibilities and outcomes.')}</div>
      </div>
    `)
    .join('') || '<div class="preview-card"><div class="preview-subtext">Add work experience to show your impact.</div></div>';

  const skillsHtml = resume.skills
    .filter(Boolean)
    .map((skill) => `<span class="preview-skill-pill">${escapeHtml(skill)}</span>`)
    .join('') || '<span class="preview-subtext">Add your strongest skills.</span>';

  const projectsHtml = resume.projects
    .filter((project) => project.name || project.description || project.technologies)
    .map((project) => `
      <div class="preview-card">
        <div class="preview-item-title">
          <span>${escapeHtml(project.name || 'Project Name')}</span>
        </div>
        <div class="preview-subtext">${escapeHtml(project.technologies || 'Technologies used')}</div>
        <div class="preview-subtext">${escapeHtml(project.description || 'Add a short project description.')}</div>
      </div>
    `)
    .join('') || '<div class="preview-card"><div class="preview-subtext">Add projects to showcase your work.</div></div>';

  preview.innerHTML = `
    <div class="preview-header-main">
      <h3>${safeName}</h3>
      <div class="preview-title">${safeTitle}</div>
      <div class="preview-contact">${formattedContact || 'Add your contact details'}</div>
    </div>

    <div class="preview-section">
      <h4>Professional Summary</h4>
      <div class="preview-card">${safeSummary}</div>
    </div>

    <div class="preview-section">
      <h4>Education</h4>
      <div class="preview-education">${educationHtml}</div>
    </div>

    <div class="preview-section">
      <h4>Experience</h4>
      <div class="preview-experience">${experienceHtml}</div>
    </div>

    <div class="preview-section">
      <h4>Skills</h4>
      <div class="preview-skill-list">${skillsHtml}</div>
    </div>

    <div class="preview-section">
      <h4>Projects</h4>
      <div class="preview-projects">${projectsHtml}</div>
    </div>
  `;
}

function updateResumeField(target) {
  if (!target) {
    return;
  }

  const { group, field, array, index } = target.dataset;

  if (group === 'personal') {
    currentResume[field] = target.value;
  } else if (group === 'summary') {
    currentResume.summary = target.value;
  } else if (array && typeof index !== 'undefined') {
    const itemIndex = Number(index);
    if (array === 'skills') {
      currentResume.skills[itemIndex] = target.value;
    } else {
      currentResume[array][itemIndex][field] = target.value;
    }
  }

  saveResumeData();
  generateResumePreview();
}

function handleResumeFormInput(event) {
  const target = event.target;
  if (target.matches('input, textarea')) {
    updateResumeField(target);
  }
}

function handleResumeAddButton(event) {
  const button = event.target.closest('.add-entry');
  if (!button) {
    return;
  }

  const arrayName = button.dataset.array;
  if (!arrayName) {
    return;
  }

  if (arrayName === 'skills') {
    currentResume.skills.push('');
  } else if (arrayName === 'education') {
    currentResume.education.push({ institution: '', qualification: '', field: '', startYear: '', endYear: '' });
  } else if (arrayName === 'experience') {
    currentResume.experience.push({ jobTitle: '', company: '', startDate: '', endDate: '', description: '' });
  } else if (arrayName === 'projects') {
    currentResume.projects.push({ name: '', description: '', technologies: '' });
  }

  saveResumeData();
  renderResumeForm();
  generateResumePreview();
}

function handleResumeRemoveButton(event) {
  const button = event.target.closest('.remove-entry');
  if (!button) {
    return;
  }

  const arrayName = button.dataset.array;
  const itemIndex = Number(button.dataset.index);

  if (arrayName === 'skills') {
    currentResume.skills = currentResume.skills.filter((_, index) => index !== itemIndex);
    if (!currentResume.skills.length) {
      currentResume.skills = [''];
    }
  } else {
    currentResume[arrayName] = currentResume[arrayName].filter((_, index) => index !== itemIndex);
    if (!currentResume[arrayName].length) {
      currentResume[arrayName] = arrayName === 'education' ? [{ institution: '', qualification: '', field: '', startYear: '', endYear: '' }] : arrayName === 'experience' ? [{ jobTitle: '', company: '', startDate: '', endDate: '', description: '' }] : [{ name: '', description: '', technologies: '' }];
    }
  }

  saveResumeData();
  renderResumeForm();
  generateResumePreview();
}

function showStatus(message, type = 'success') {
  const status = document.createElement('div');
  status.className = `status-message ${type}`;
  status.textContent = message;
  const container = document.querySelector('.site-header');
  if (!container) {
    return;
  }
  container.appendChild(status);
  setTimeout(() => status.remove(), 2200);
}

function saveCurrentResume() {
  const form = document.getElementById('resume-form');
  if (form && !form.checkValidity()) {
    form.reportValidity();
    showStatus('Please correct the highlighted fields.', 'error');
    return;
  }
  saveResumeData();
  showStatus('Resume saved to your browser.', 'success');
}

function clearResumeForm() {
  if (!window.confirm('Clear this resume and remove the saved data?')) {
    return;
  }
  currentResume = defaultResume();
  localStorage.removeItem(STORAGE_KEYS.resume);
  renderResumeForm();
  generateResumePreview();
  showStatus('Form cleared.', 'success');
}

function downloadResume() {
  const resume = currentResume;
  const nameForFile = (resume.fullName || 'triniVitae-resume').toLowerCase().replace(/\s+/g, '-');
  const html = `<!DOCTYPE html>
  <html lang="en">
    <head>
      <meta charset="UTF-8" />
      <title>${escapeHtml(resume.fullName || 'Resume')}</title>
      <style>
        body { font-family: Arial, sans-serif; max-width: 900px; margin: 40px auto; color: #112033; }
        h1 { margin: 0; font-size: 30px; }
        .headline { color: #1d4ed8; font-weight: 700; margin-top: 4px; }
        .contact { color: #52657a; margin: 10px 0 20px; }
        .section { margin-top: 20px; border-top: 2px solid #dfeaf8; padding-top: 14px; }
        .section h2 { font-size: 16px; letter-spacing: .12em; text-transform: uppercase; color: #163ea8; margin: 0 0 12px; }
        .item { margin-bottom: 16px; }
        .title-row { display: flex; justify-content: space-between; gap: 12px; font-weight: 700; }
        .muted { color: #52657a; }
        .pill { display: inline-block; background: #edf4ff; border-radius: 999px; padding: 6px 10px; margin: 4px 5px 0 0; }
      </style>
    </head>
    <body>
      <h1>${escapeHtml(resume.fullName || 'Your Name')}</h1>
      <div class="headline">${escapeHtml(resume.professionalTitle || 'Professional Title')}</div>
      <div class="contact">${escapeHtml([resume.email, resume.phone, resume.location].filter(Boolean).join(' • '))} ${resume.linkedIn || resume.portfolio ? '• ' : ''}${escapeHtml([resume.linkedIn, resume.portfolio].filter(Boolean).join(' • '))}</div>

      <div class="section">
        <h2>Professional Summary</h2>
        <div>${escapeHtml(resume.summary || 'Add your summary.')}</div>
      </div>

      <div class="section">
        <h2>Education</h2>
        ${resume.education.filter((entry) => entry.institution || entry.qualification || entry.field).map((entry) => `
          <div class="item">
            <div class="title-row">
              <span>${escapeHtml(entry.qualification || 'Qualification')}</span>
              <span class="muted">${escapeHtml(entry.startYear || '')}${entry.startYear && entry.endYear ? ' - ' : ''}${escapeHtml(entry.endYear || '')}</span>
            </div>
            <div class="muted">${escapeHtml(entry.institution || 'Institution')} • ${escapeHtml(entry.field || 'Field of study')}</div>
          </div>
        `).join('') || '<div class="item">Add education details.</div>'}
      </div>

      <div class="section">
        <h2>Experience</h2>
        ${resume.experience.filter((entry) => entry.jobTitle || entry.company || entry.description).map((entry) => `
          <div class="item">
            <div class="title-row">
              <span>${escapeHtml(entry.jobTitle || 'Job Title')}</span>
              <span class="muted">${escapeHtml(entry.startDate || '')}${entry.startDate && entry.endDate ? ' - ' : ''}${escapeHtml(entry.endDate || '')}</span>
            </div>
            <div class="muted">${escapeHtml(entry.company || 'Company')}</div>
            <div>${escapeHtml(entry.description || 'Add your achievements here.')}</div>
          </div>
        `).join('') || '<div class="item">Add work experience.</div>'}
      </div>

      <div class="section">
        <h2>Skills</h2>
        ${resume.skills.filter(Boolean).map((skill) => `<span class="pill">${escapeHtml(skill)}</span>`).join('') || '<span class="muted">Add skills</span>'}
      </div>

      <div class="section">
        <h2>Projects</h2>
        ${resume.projects.filter((project) => project.name || project.description || project.technologies).map((project) => `
          <div class="item">
            <div class="title-row"><span>${escapeHtml(project.name || 'Project Name')}</span></div>
            <div class="muted">${escapeHtml(project.technologies || 'Technologies')}</div>
            <div>${escapeHtml(project.description || 'Project description')}</div>
          </div>
        `).join('') || '<div class="item">Add projects.</div>'}
      </div>
    </body>
  </html>`;

  const blob = new Blob([html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${nameForFile}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  showStatus('Resume downloaded.', 'success');
}

function analyzeCV(cvText) {
  const text = (cvText || '').trim();
  const lower = text.toLowerCase();

  if (!text) {
    return {
      score: 0,
      strengths: ['Add your CV content to begin the analysis.'],
      weaknesses: ['No CV text was provided yet.'],
      suggestions: ['Paste your CV text and review the score.'],
    };
  }

  const hasContact = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}|\+?\d[\d\s().-]{7,}\d|linkedin\.com\/in\//i.test(text);
  const hasSummary = /summary|profile|objective|about me|overview/i.test(text);
  const hasEducation = /education|degree|bachelor|master|diploma|certification|university|college/i.test(text);
  const hasExperience = /experience|employment|internship|role|worked at|junior|assistant/i.test(text);
  const hasSkills = /skills|technical skills|tools|software|programming|languages|proficient/i.test(text);
  const hasProjects = /projects|portfolio|case study|built|developed/i.test(text);
  const hasNumbers = /\d+/g.test(text);
  const tooShort = text.length < 400;
  const longParagraphs = text.split(/\n\s*\n/).some((paragraph) => paragraph.length > 300);
  const actionVerbsPresent = /(managed|led|developed|created|improved|built|delivered|collaborated|designed|organized|analysed|analyzed)/i.test(text);

  const score = calculateCVScore({
    hasContact,
    hasSummary,
    hasEducation,
    hasExperience,
    hasSkills,
    hasProjects,
    hasNumbers,
    tooShort,
    longParagraphs,
    actionVerbsPresent,
  });

  const strengths = [];
  const weaknesses = [];
  const suggestions = [];

  if (hasContact) strengths.push('Contact details are present and easy to find.');
  else weaknesses.push('Add contact information such as email, phone number and LinkedIn profile.');

  if (hasSummary) strengths.push('A professional summary or overview is included.');
  else weaknesses.push('Add a clear summary that explains your value and career goals.');

  if (hasEducation) strengths.push('Education details are included.');
  else weaknesses.push('Add your education details, especially degree or qualification.');

  if (hasExperience) strengths.push('Experience or internships are mentioned.');
  else weaknesses.push('Highlight any internships, placements or work experience.');

  if (hasSkills) strengths.push('Your skills are clearly listed.');
  else weaknesses.push('Add a dedicated skills section that matches your target roles.');

  if (hasProjects) strengths.push('Projects or portfolio work are visible.');
  else weaknesses.push('Include a few projects or portfolio examples to show practical work.');

  if (hasNumbers) strengths.push('You include measurable outcomes or achievements.');
  else suggestions.push('Add quantified results such as percentages, numbers, or project outcomes.');

  if (tooShort) weaknesses.push('The CV is quite short and may not provide enough detail for employers.');
  if (longParagraphs) weaknesses.push('Some sections may be too dense or difficult to scan.');
  if (!actionVerbsPresent) suggestions.push('Use stronger action verbs like managed, improved, designed or delivered.');

  if (!weaknesses.length) strengths.push('Your CV is well structured and fairly complete.');
  if (!suggestions.length) suggestions.push('Keep your language concise, target keywords, and refine the strongest results.');

  return {
    score,
    strengths: strengths.length ? strengths.slice(0, 5) : ['Your CV has a strong foundation.'],
    weaknesses: weaknesses.length ? weaknesses.slice(0, 5) : ['No major issues detected at this stage.'],
    suggestions: suggestions.length ? suggestions.slice(0, 5) : ['Continue to improve clarity and relevance.'],
  };
}

function calculateCVScore(checks) {
  let score = 0;
  const weights = [
    { condition: checks.hasContact, value: 15 },
    { condition: checks.hasSummary, value: 12 },
    { condition: checks.hasEducation, value: 12 },
    { condition: checks.hasExperience, value: 16 },
    { condition: checks.hasSkills, value: 12 },
    { condition: checks.hasProjects, value: 10 },
    { condition: checks.hasNumbers, value: 8 },
    { condition: !checks.tooShort, value: 10 },
    { condition: !checks.longParagraphs, value: 5 },
  ];

  weights.forEach((item) => {
    if (item.condition) {
      score += item.value;
    }
  });

  if (checks.actionVerbsPresent) {
    score += 5;
  }

  return Math.min(100, Math.max(0, Math.round(score)));
}

function tokenizeWords(text) {
  return (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word));
}

function extractKeywords(text) {
  const words = tokenizeWords(text);
  const frequency = {};

  words.forEach((word) => {
    frequency[word] = (frequency[word] || 0) + 1;
  });

  return Object.entries(frequency)
    .sort((a, b) => b[1] - a[1])
    .map(([word]) => word)
    .slice(0, 18);
}

function analyzeATS(cvText, jobDescription) {
  const cv = cvText || '';
  const job = jobDescription || '';
  const cvTextLower = cv.toLowerCase();
  const jobTextLower = job.toLowerCase();

  const sectionChecks = {
    contact: /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}|\+?\d[\d\s().-]{7,}\d|linkedin\.com\/in\//i.test(cv),
    summary: /summary|profile|objective|about me|overview/i.test(cv),
    education: /education|degree|bachelor|master|diploma|certification|university|college/i.test(cv),
    experience: /experience|employment|internship|role|worked at|project|responsibilities/i.test(cv),
    skills: /skills|technical skills|tools|software|programming|languages|proficient|proficiency/i.test(cv),
    formatting: !/\*\*\*|~{3,}|#{3,}|\|\|\|/i.test(cv) && (cv.split(/\n\s*\n/).length > 2 || cv.length > 100),
  };

  const sectionCompleteness = Math.round(
    (Object.values(sectionChecks).filter(Boolean).length / Object.keys(sectionChecks).length) * 100
  );

  const jobKeywords = Array.from(new Set(extractKeywords(job).slice(0, 16)));
  const cvKeywords = Array.from(new Set(extractKeywords(cv)));
  const keywordMatches = jobKeywords.filter((keyword) => cvKeywords.includes(keyword));
  const keywordMatch = jobKeywords.length ? Math.round((keywordMatches.length / jobKeywords.length) * 100) : 0;

  const skillsOverlap = Array.from(new Set([
    ...cvKeywords,
    ...jobKeywords,
  ])).filter((word) => cvKeywords.includes(word) && jobKeywords.includes(word));
  const skillsMatch = jobKeywords.length ? Math.min(100, Math.round((skillsOverlap.length / Math.max(jobKeywords.length, 1)) * 100)) : 0;

  const formattingReadiness = (() => {
    const symbolDensity = (cv.match(/[!@#$%^&*_=+|<>]/g) || []).length;
    const longParagraphs = cv.split(/\n\s*\n/).some((para) => para.length > 260);
    const score = 100 - Math.min(40, symbolDensity * 3) - (longParagraphs ? 15 : 0);
    return Math.max(0, Math.min(100, Math.round(score)));
  })();

  const aggregateScore = Math.round(
    (sectionCompleteness * 0.35) +
    (keywordMatch * 0.3) +
    (formattingReadiness * 0.2) +
    (skillsMatch * 0.15)
  );

  const recommendations = [];
  if (!sectionChecks.contact) recommendations.push('Add clear contact information so recruiters can reach you easily.');
  if (!sectionChecks.summary) recommendations.push('Include a concise professional summary near the top of the CV.');
  if (!sectionChecks.education) recommendations.push('Add your education details and degree or qualification.');
  if (!sectionChecks.experience) recommendations.push('Expand work history or internships to provide more evidence of skills.');
  if (!sectionChecks.skills) recommendations.push('Add a dedicated skills section aligned to the role.');
  if (keywordMatch < 70) recommendations.push('Add more relevant keywords from the job description to improve ATS alignment.');
  if (formattingReadiness < 70) recommendations.push('Reduce excessive formatting, symbols, or dense blocks of text for easier scanning.');
  if (!recommendations.length) recommendations.push('Your CV is already strong and well-aligned for ATS screening.');

  return {
    atsScore: aggregateScore,
    keywordMatch,
    sectionCompleteness,
    formattingReadiness,
    skillsMatch,
    recommendations: recommendations.slice(0, 5),
  };
}

function improveSection(sectionName, originalText) {
  const text = (originalText || '').trim();
  if (!text) {
    return {
      original: '',
      improved: 'Add section text to generate a stronger version.',
      why: ['Paste text from the section you want to improve.'],
    };
  }

  const words = tokenizeWords(text);
  const strongVerb = COMMON_ACTION_VERBS[sectionName]?.[0] || 'delivered';
  const topic = words.slice(0, 5).join(' ');
  const numbers = text.match(/\d+/g) || ['results'];
  const improved = buildImprovedText(sectionName, text, words, strongVerb, topic, numbers);

  const why = [
    'Stronger action verbs replace vague phrases and improve clarity.',
    'The rewrite focuses on outcomes and measurable impact.',
    'The wording is sharper, more concise, and easier for recruiters to scan.',
  ];

  return {
    original: text,
    improved,
    why,
  };
}

function buildImprovedText(sectionName, text, words, strongVerb, topic, numbers) {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  const visibleKeywords = words.slice(0, 6).join(', ');
  const metric = numbers.length ? `with ${numbers.slice(0, 2).join(' and ')} measurable outcomes` : 'in a fast-paced environment';

  switch (sectionName) {
    case 'Professional Summary':
      return `Motivated and adaptable graduate with experience in ${visibleKeywords || 'communication, teamwork and problem-solving'}. ${strongVerb.charAt(0).toUpperCase() + strongVerb.slice(1)} strong analytical and interpersonal skills while contributing to ${metric}. Seeking an opportunity to apply knowledge, learn quickly, and support a team with measurable impact.`;
    case 'Work Experience':
      return `${strongVerb.charAt(0).toUpperCase() + strongVerb.slice(1)} a range of responsibilities in ${topic || 'customer-facing and project-based work'}, supporting team goals and improving day-to-day operations. Contributed to ${metric} by balancing priorities, solving problems, and maintaining strong communication throughout the work process.`;
    case 'Project Description':
      return `Developed and delivered a ${visibleKeywords || 'user-focused project'} that addressed a real need and supported strong outcomes. ${strongVerb.charAt(0).toUpperCase() + strongVerb.slice(1)} the planning, implementation, and testing process to create a practical solution with clear business value.`;
    case 'Skills':
      return `Core skills: ${visibleKeywords || 'communication, research, teamwork, analysis'}; strong ability to learn quickly, solve problems, and collaborate with diverse stakeholders while delivering quality results.`;
    case 'Education':
      return `Completed ${cleaned.length > 30 ? cleaned.slice(0, 90) : cleaned} with a focus on practical learning, analytical thinking, and professional development. Built a solid academic foundation while developing relevant communication, research, and technical skills.`;
    default:
      return `Delivered meaningful contributions in ${visibleKeywords || 'relevant areas'} by combining initiative, teamwork, and measurable results. Focused on solving problems, improving processes, and supporting strong performance in a professional setting.`;
  }
}

function tailorCV(currentCvText, jobDescription) {
  const cvText = currentCvText || '';
  const jobText = jobDescription || '';
  const cvWords = new Set(tokenizeWords(cvText));
  const jobWords = tokenizeWords(jobText);
  const jobKeywordSet = Array.from(new Set(jobWords.filter((word) => word.length > 3)));
  const matchingSkills = jobKeywordSet.filter((word) => cvWords.has(word));
  const missingKeywords = jobKeywordSet.filter((word) => !cvWords.has(word)).slice(0, 8);
  const recommendedSkills = Array.from(new Set([...matchingSkills, ...jobKeywordSet.slice(0, 6)]));
  const score = jobKeywordSet.length ? Math.min(100, Math.round((matchingSkills.length / jobKeywordSet.length) * 100)) : 0;

  const sectionsToImprove = [];
  if (!/summary|profile|objective|overview/i.test(cvText)) sectionsToImprove.push('Professional Summary');
  if (!/education|degree|diploma|bachelor|master|certificate/i.test(cvText)) sectionsToImprove.push('Education');
  if (!/experience|internship|employment|role|project/i.test(cvText)) sectionsToImprove.push('Work Experience');
  if (missingKeywords.length > 0) sectionsToImprove.push('Skills and keywords');

  const suggestedChanges = [];
  if (missingKeywords.length) {
    suggestedChanges.push(`Add keywords such as ${missingKeywords.slice(0, 4).join(', ')} to better match the role.`);
  }
  if (!/skills/i.test(cvText)) {
    suggestedChanges.push('Create a dedicated skills section with tools, platforms and strengths relevant to the role.');
  }
  if (!/achievement|result|outcome|improved|increased|reduced|created|built/i.test(cvText)) {
    suggestedChanges.push('Use more action-based phrases that show measurable outcomes and impact.');
  }
  if (!suggestedChanges.length) {
    suggestedChanges.push('Your CV already aligns well with the role. Keep refining clarity and evidence of impact.');
  }

  return {
    matchScore: score,
    matchingSkills: matchingSkills.length ? matchingSkills.slice(0, 8) : ['No clear keyword overlap detected yet.'],
    missingKeywords: missingKeywords.length ? missingKeywords.slice(0, 8) : ['No obvious missing keywords.'],
    recommendedSkills: recommendedSkills.length ? recommendedSkills.slice(0, 8) : ['Consider adding keywords from the role description.'],
    sectionsToImprove: sectionsToImprove.length ? sectionsToImprove.slice(0, 5) : ['Your CV appears well balanced.'],
    suggestedChanges: suggestedChanges.slice(0, 4),
  };
}

function setResultList(elementId, items) {
  const container = document.getElementById(elementId);
  if (!container) {
    return;
  }
  container.replaceChildren(...items.map((item) => {
    const listItem = document.createElement('li');
    listItem.textContent = item;
    return listItem;
  }));
}

function setResultParagraph(elementId, text) {
  const container = document.getElementById(elementId);
  if (!container) {
    return;
  }
  container.textContent = text;
  container.classList.toggle('empty', !text);
}

function renderAnalysisContent(result) {
  const score = document.getElementById('cv-score');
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

function createFallbackAnalysis(cvText) {
  const result = analyzeCV(cvText);
  return {
    score: result.score,
    assessment: 'This is a basic local checklist, not an AI assessment.',
    experienceClarity: 'The local checklist cannot assess how clearly your experience and qualifications are communicated.',
    strengths: result.strengths,
    missingSections: result.weaknesses,
    skillsIdentified: ['Skill extraction is available when AI analysis succeeds.'],
    improvementAreas: result.weaknesses,
    recommendations: result.suggestions,
    languageSuggestions: result.suggestions,
  };
}

function setAnalysisStatus(message, state = 'info') {
  const status = document.getElementById('analysis-status');
  if (!status) {
    return;
  }
  status.textContent = message;
  status.dataset.state = state;
}

function isValidAnalysisResponse(analysis) {
  const isText = (value) => typeof value === 'string' && value.trim().length > 0;
  const isTextList = (value) => Array.isArray(value)
    && value.length <= 10
    && value.every(isText);

  return Boolean(
    analysis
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

async function renderAnalysisResults(event) {
  event.preventDefault();
  const cvInput = document.getElementById('cv-analysis-input');
  const consent = document.getElementById('cv-analysis-consent');
  const button = document.getElementById('analyze-cv-button');
  const results = document.getElementById('cv-analysis-results');
  const cvText = cvInput ? cvInput.value.trim() : '';

  if (button.disabled) {
    return;
  }
  if (!cvText) {
    setAnalysisStatus('Paste your CV text before requesting an analysis.', 'error');
    cvInput?.focus();
    return;
  }
  if (cvText.length > 20000) {
    setAnalysisStatus('CV text must be 20,000 characters or fewer.', 'error');
    cvInput?.focus();
    return;
  }
  if (!consent?.checked) {
    renderAnalysisContent(createFallbackAnalysis(cvText));
    setAnalysisStatus('Consent not provided. Showing the local checklist; your CV was not sent to Google.', 'info');
    return;
  }

  button.disabled = true;
  if (results) results.setAttribute('aria-busy', 'true');
  setAnalysisStatus('Analyzing your CV. Please wait...', 'loading');

  try {
    const response = await fetch('/api/cv-analysis', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cvText, consent: true }),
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
    renderAnalysisContent(createFallbackAnalysis(cvText));
    const reason = error instanceof TypeError
      ? 'The AI service could not be reached.'
      : error.message;
    setAnalysisStatus(`${reason} Showing the local checklist instead.`, 'error');
  } finally {
    button.disabled = false;
    if (results) results.setAttribute('aria-busy', 'false');
  }
}

function renderATSResults() {
  const cvInput = document.getElementById('ats-cv-input');
  const jobInput = document.getElementById('ats-job-input');
  const result = analyzeATS(cvInput ? cvInput.value : '', jobInput ? jobInput.value : '');

  const score = document.getElementById('ats-score');
  if (score) score.textContent = result.atsScore;
  const keywordMatch = document.getElementById('keyword-match');
  if (keywordMatch) keywordMatch.textContent = `${result.keywordMatch}%`;
  const sectionCompleteness = document.getElementById('section-completeness');
  if (sectionCompleteness) sectionCompleteness.textContent = `${result.sectionCompleteness}%`;
  const formattingReadiness = document.getElementById('formatting-readiness');
  if (formattingReadiness) formattingReadiness.textContent = `${result.formattingReadiness}%`;
  const skillsMatch = document.getElementById('skills-match');
  if (skillsMatch) skillsMatch.textContent = `${result.skillsMatch}%`;
  setResultList('ats-recommendations', result.recommendations);
}

function renderImproveResults() {
  const section = document.getElementById('improve-section-select');
  const originalInput = document.getElementById('improve-input');
  if (!section || !originalInput) {
    return;
  }

  const result = improveSection(section.value, originalInput.value);
  setResultParagraph('improve-original', result.original || 'Your original text will appear here.');
  setResultParagraph('improve-result', result.improved || 'Your improved text will appear here.');
  setResultList('improve-why', result.why);
}

function renderTailorResults() {
  const cvInput = document.getElementById('tailor-cv-input');
  const jobInput = document.getElementById('tailor-job-input');
  const result = tailorCV(cvInput ? cvInput.value : '', jobInput ? jobInput.value : '');

  const matchScore = document.getElementById('match-score');
  if (matchScore) matchScore.textContent = result.matchScore;
  setResultList('matching-skills', result.matchingSkills);
  setResultList('missing-keywords', result.missingKeywords);
  setResultList('recommended-keywords', result.recommendedSkills);
  setResultList('sections-to-improve', result.sectionsToImprove);
  setResultList('suggested-changes', result.suggestedChanges);
}

function attachActions() {
  document.getElementById('resume-form')?.addEventListener('input', handleResumeFormInput);
  document.getElementById('resume-form')?.addEventListener('click', (event) => {
    handleResumeAddButton(event);
    handleResumeRemoveButton(event);
  });

  document.getElementById('clear-form')?.addEventListener('click', clearResumeForm);
  document.getElementById('save-resume')?.addEventListener('click', saveCurrentResume);
  document.getElementById('download-resume')?.addEventListener('click', downloadResume);

  document.getElementById('cv-analysis-form')?.addEventListener('submit', renderAnalysisResults);
  document.getElementById('ats-analyze-button')?.addEventListener('click', renderATSResults);
  document.getElementById('improve-button')?.addEventListener('click', renderImproveResults);
  document.getElementById('tailor-button')?.addEventListener('click', renderTailorResults);

  document.querySelectorAll('[data-clear]').forEach((button) => {
    button.addEventListener('click', () => {
      const targetIds = button.dataset.clear.split(',');
      targetIds.forEach((id) => {
        const field = document.getElementById(id.trim());
        if (field) {
          field.value = '';
        }
      });
    });
  });
}

function initializeApp() {
  initializeNavigation();
  renderResumeForm();
  generateResumePreview();
  attachActions();
  if (document.getElementById('ats-cv-input')) renderATSResults();
  if (document.getElementById('improve-input')) renderImproveResults();
  if (document.getElementById('tailor-cv-input')) renderTailorResults();
}

initializeApp();

