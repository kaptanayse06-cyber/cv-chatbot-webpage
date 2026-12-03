const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const CV_PATH = path.join(__dirname, 'data', 'cv.json');
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';

/**
 * Load key-value pairs from local .env files if not already present in process.env.
 * Supports both KEY=VALUE and KEY : VALUE formats (such as .env/APIKEYS.txt).
 */
function loadLocalEnv() {
  const candidates = [
    path.join(__dirname, '.env', 'APIKEYS.txt'),
    path.join(__dirname, '.env'),
  ];

  for (const filePath of candidates) {
    try {
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        continue;
      }
      const raw = fs.readFileSync(filePath, 'utf8');
      for (const line of raw.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;

        const match = trimmed.match(/^([A-Z0-9_]+)\s*[:=]\s*(.+)$/i);
        if (!match) continue;

        const key = match[1].trim();
        const val = match[2].trim().replace(/^["']|["']$/g, '');
        if (!process.env[key]) {
          process.env[key] = val;
        }
      }
    } catch {
      // Ignore unreadable env files; production relies on platform env vars.
    }
  }
}

loadLocalEnv();

function getGeminiApiKey() {
  return process.env.GOOGLE_STUDIO_API || process.env.GEMINI_API_KEY || '';
}

function readCvData() {
  const raw = fs.readFileSync(CV_PATH, 'utf8');
  return JSON.parse(raw);
}

function buildSystemInstruction(cv) {
  const name = cv?.basics?.name || 'the candidate';
  return [
    `You are the personal CV Assistant on ${name}'s portfolio website.`,
    `Your job is to help visitors, recruiters, and hiring managers learn about ${name} based strictly on the CV data below.`,
    `Guidelines:`,
    `- Be concise, clear, accurate, and professional.`,
    `- Only state facts, dates, technologies, metrics, and contact details present in the CV JSON.`,
    `- If asked something not covered in the CV, say politely that it is not listed on the CV and offer the candidate's contact email if available.`,
    `- Use short paragraphs or bullet points when listing skills, projects, or experience.`,
    ``,
    `CV DATA (JSON):`,
    JSON.stringify(cv, null, 2),
  ].join('\n');
}

app.use(express.json({ limit: '64kb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    geminiConfigured: Boolean(getGeminiApiKey()),
  });
});

app.get('/api/cv', (_req, res) => {
  try {
    const cv = readCvData();
    res.json(cv);
  } catch (err) {
    console.error('Failed to read CV data:', err.message);
    res.status(500).json({ error: 'Unable to load CV data.' });
  }
});

app.post('/api/chat', async (req, res) => {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return res.status(500).json({
      error: 'Gemini API key is not configured on the server.',
    });
  }

  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!message) {
    return res.status(400).json({ error: 'Message cannot be empty.' });
  }
  if (message.length > 1000) {
    return res.status(400).json({ error: 'Message is too long (max 1000 characters).' });
  }

  const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
  const safeHistory = rawHistory
    .slice(-10)
    .filter(
      (turn) =>
        turn &&
        (turn.role === 'user' || turn.role === 'model') &&
        typeof turn.text === 'string' &&
        turn.text.trim().length > 0
    )
    .map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text.slice(0, 1500) }],
    }));

  let cv;
  try {
    cv = readCvData();
  } catch (err) {
    console.error('Failed to read CV data:', err.message);
    return res.status(500).json({ error: 'Unable to load CV context.' });
  }

  const contents = [
    ...safeHistory,
    { role: 'user', parts: [{ text: message }] },
  ];

  const payload = {
    system_instruction: {
      parts: [{ text: buildSystemInstruction(cv) }],
    },
    contents,
    generationConfig: {
      temperature: 0.4,
      maxOutputTokens: 600,
    },
  };

  const modelsToTry = [
    GEMINI_MODEL,
    'gemini-3.5-flash-lite',
    'gemini-3-flash-preview',
    'gemini-3.8-flash',
  ];
  const uniqueModels = [...new Set(modelsToTry)];

  try {
    let lastError = null;
    for (const model of uniqueModels) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        const reply =
          data?.candidates?.[0]?.content?.parts
            ?.map((p) => p.text || '')
            .join('')
            .trim() || '';

        if (!reply) {
          return res.status(502).json({
            error: 'The assistant returned an empty response. Please try rephrasing.',
          });
        }
        return res.json({ reply, model });
      }

      lastError = data?.error?.message || `HTTP ${response.status}`;
      // Retry fallback if model is unavailable/not found or temporarily overloaded
      if (response.status !== 404 && response.status !== 503) {
        break;
      }
    }

    console.error('Gemini API error:', lastError);
    return res.status(502).json({
      error: 'Could not get a response from the AI service right now.',
    });
  } catch (err) {
    console.error('Chat request failed:', err.message);
    return res.status(500).json({
      error: 'Server error while contacting the AI service.',
    });
  }
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`CV webpage & chatbot server running at http://localhost:${PORT}`);
});
