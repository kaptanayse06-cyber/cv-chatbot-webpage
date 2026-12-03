(() => {
  const THEME_KEY = 'cv-theme';
  let cvData = null;
  let chatHistory = [];
  let isSending = false;

  const $ = (id) => document.getElementById(id);

  // Theme handling
  function initTheme() {
    const saved = localStorage.getItem(THEME_KEY);
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const theme = saved || (prefersDark ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', theme);

    $('theme-toggle').addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      const next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem(THEME_KEY, next);
    });
  }

  // Helpers to build DOM safely without innerHTML XSS risks
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function renderCv(cv) {
    cvData = cv;
    const basics = cv.basics || {};
    if (basics.name) {
      document.title = `${basics.name} — CV & AI Assistant`;
      $('nav-brand').textContent = basics.name;
      $('cv-name').textContent = basics.name;
    }
    $('cv-title').textContent = basics.title || '';
    $('cv-tagline').textContent = basics.tagline || '';
    $('cv-summary').textContent = basics.summary || '';

    // Contact strip
    const contactEl = $('cv-contact');
    contactEl.replaceChildren();
    if (basics.studentNumber) {
      contactEl.appendChild(el('span', 'contact-item', `Student No: ${basics.studentNumber}`));
    }
    if (basics.location) {
      contactEl.appendChild(el('span', 'contact-item', basics.location));
    }
    if (basics.email) {
      const link = el('a', 'contact-item', basics.email);
      link.href = `mailto:${basics.email}`;
      contactEl.appendChild(link);
    }
    if (basics.phone) {
      contactEl.appendChild(el('span', 'contact-item', basics.phone));
    }
    if (basics.website) {
      const link = el('a', 'contact-item', basics.website.replace(/^https?:\/\//, ''));
      link.href = basics.website;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      contactEl.appendChild(link);
    }
    for (const item of basics.links || []) {
      const link = el('a', 'contact-item', item.label);
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      contactEl.appendChild(link);
    }

    // Experience
    const expEl = $('cv-experience');
    expEl.replaceChildren();
    for (const exp of cv.experience || []) {
      const entry = el('article', 'entry');
      const header = el('div', 'entry-header');
      header.appendChild(el('h3', 'entry-title', exp.role));
      header.appendChild(el('span', 'entry-period', exp.period));
      entry.appendChild(header);

      const orgText = exp.location ? `${exp.company} · ${exp.location}` : exp.company;
      entry.appendChild(el('p', 'entry-org', orgText));

      if (Array.isArray(exp.highlights) && exp.highlights.length > 0) {
        const ul = el('ul', 'entry-list');
        for (const bullet of exp.highlights) {
          ul.appendChild(el('li', '', bullet));
        }
        entry.appendChild(ul);
      }
      expEl.appendChild(entry);
    }

    // Projects
    const projEl = $('cv-projects');
    projEl.replaceChildren();
    for (const proj of cv.projects || []) {
      const card = el('article', 'project-card');
      const topWrap = el('div');

      const header = el('div', 'project-top');
      header.appendChild(el('h3', '', proj.name));
      if (proj.period) header.appendChild(el('span', 'entry-period', proj.period));
      topWrap.appendChild(header);

      if (proj.description) {
        topWrap.appendChild(el('p', 'project-desc', proj.description));
      }
      card.appendChild(topWrap);

      const bottomWrap = el('div');
      if (Array.isArray(proj.tech) && proj.tech.length > 0) {
        const tags = el('div', 'tags');
        for (const t of proj.tech) {
          tags.appendChild(el('span', 'tag', t));
        }
        bottomWrap.appendChild(tags);
      }
      if (proj.link) {
        const link = el('a', '', 'View Project ->');
        link.href = proj.link;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.style.display = 'inline-block';
        link.style.marginTop = '10px';
        link.style.fontSize = '0.85rem';
        link.style.fontWeight = '600';
        bottomWrap.appendChild(link);
      }
      card.appendChild(bottomWrap);
      projEl.appendChild(card);
    }

    // Education
    const eduEl = $('cv-education');
    eduEl.replaceChildren();
    for (const edu of cv.education || []) {
      const entry = el('article', 'entry');
      const header = el('div', 'entry-header');
      header.appendChild(el('h3', 'entry-title', edu.degree));
      header.appendChild(el('span', 'entry-period', edu.period));
      entry.appendChild(header);

      const orgText = edu.gpa ? `${edu.institution} · GPA: ${edu.gpa}` : edu.institution;
      entry.appendChild(el('p', 'entry-org', orgText));

      if (Array.isArray(edu.details) && edu.details.length > 0) {
        const ul = el('ul', 'entry-list');
        for (const d of edu.details) {
          ul.appendChild(el('li', '', d));
        }
        entry.appendChild(ul);
      }
      eduEl.appendChild(entry);
    }

    // Skills
    const skillsEl = $('cv-skills');
    skillsEl.replaceChildren();
    const skillMap = cv.skills || {};
    for (const [groupName, items] of Object.entries(skillMap)) {
      const group = el('div', 'skill-group');
      group.appendChild(el('h3', '', groupName));
      const tags = el('div', 'tags');
      for (const skill of items || []) {
        tags.appendChild(el('span', 'tag', skill));
      }
      group.appendChild(tags);
      skillsEl.appendChild(group);
    }

    // Languages
    const langEl = $('cv-languages');
    langEl.replaceChildren();
    for (const lang of cv.languages || []) {
      langEl.appendChild(el('li', '', `${lang.name} — ${lang.level}`));
    }

    // Certifications
    const certEl = $('cv-certifications');
    certEl.replaceChildren();
    for (const cert of cv.certifications || []) {
      certEl.appendChild(el('li', '', cert));
    }

    // Chatbot config
    const botCfg = cv.chatbot || {};
    if (botCfg.assistantName) {
      $('chat-assistant-name').textContent = botCfg.assistantName;
    }
    resetChatMessages();
  }

  function appendMessage(type, text) {
    const container = $('chat-messages');
    const bubble = el('div', `msg ${type}`, text);
    container.appendChild(bubble);
    container.scrollTop = container.scrollHeight;
    return bubble;
  }

  function renderSuggestions() {
    const wrap = $('chat-suggestions');
    wrap.replaceChildren();
    const questions = cvData?.chatbot?.suggestedQuestions || [];
    for (const q of questions) {
      const btn = el('button', 'suggestion-chip', q);
      btn.type = 'button';
      btn.addEventListener('click', () => sendMessage(q));
      wrap.appendChild(btn);
    }
  }

  function resetChatMessages() {
    chatHistory = [];
    $('chat-messages').replaceChildren();
    const welcome =
      cvData?.chatbot?.welcomeMessage ||
      "Hi! Ask me anything about this candidate's background, skills, or projects.";
    appendMessage('bot', welcome);
    renderSuggestions();
  }

  function setChatOpen(open) {
    const win = $('chat-window');
    const fab = $('chat-fab');
    win.classList.toggle('hidden', !open);
    fab.setAttribute('aria-expanded', String(open));
    if (open) {
      $('chat-input').focus();
    }
  }

  async function sendMessage(rawText) {
    const text = rawText.trim();
    if (!text || isSending) return;

    isSending = true;
    $('chat-send').disabled = true;
    $('chat-input').value = '';
    $('chat-suggestions').replaceChildren();

    appendMessage('user', text);
    const thinkingBubble = appendMessage('bot', 'Thinking...');

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: chatHistory,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        thinkingBubble.className = 'msg error';
        thinkingBubble.textContent = data.error || 'Unable to reach the assistant.';
        return;
      }

      thinkingBubble.textContent = data.reply;
      chatHistory.push({ role: 'user', text });
      chatHistory.push({ role: 'model', text: data.reply });
    } catch {
      thinkingBubble.className = 'msg error';
      thinkingBubble.textContent = 'Network error. Please check if the server is running.';
    } finally {
      isSending = false;
      $('chat-send').disabled = false;
      $('chat-messages').scrollTop = $('chat-messages').scrollHeight;
      $('chat-input').focus();
    }
  }

  function initEvents() {
    $('print-btn').addEventListener('click', () => window.print());
    $('chat-fab').addEventListener('click', () => {
      const isHidden = $('chat-window').classList.contains('hidden');
      setChatOpen(isHidden);
    });
    $('open-chat-cta').addEventListener('click', () => setChatOpen(true));
    $('chat-close').addEventListener('click', () => setChatOpen(false));
    $('chat-clear').addEventListener('click', resetChatMessages);

    $('chat-form').addEventListener('submit', (e) => {
      e.preventDefault();
      sendMessage($('chat-input').value);
    });
  }

  async function loadCv() {
    try {
      const res = await fetch('/api/cv');
      if (!res.ok) throw new Error('Failed to fetch CV');
      const data = await res.json();
      renderCv(data);
    } catch {
      $('cv-name').textContent = 'Unable to load CV';
      $('cv-summary').textContent = 'Please verify that data/cv.json and the server are running.';
    }
  }

  initTheme();
  initEvents();
  loadCv();
})();
