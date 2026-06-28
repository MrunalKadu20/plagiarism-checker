const express = require('express');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const db = require('./database');

// Configuration
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'plagishield-ai-secret-super-key-98765';

// Read Gemini API key from api-key.txt in the root directory
const apiKeyPath = path.join(__dirname, 'api-key.txt');
let GEMINI_API_KEY = '';

try {
  if (fs.existsSync(apiKeyPath)) {
    GEMINI_API_KEY = fs.readFileSync(apiKeyPath, 'utf8').trim();
    console.log('Gemini API key loaded successfully from api-key.txt');
  } else {
    console.warn('api-key.txt not found in root. Will fall back to environment variable GEMINI_API_KEY.');
    GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
  }
} catch (err) {
  console.error('Error reading api-key.txt:', err);
  GEMINI_API_KEY = process.env.GEMINI_API_KEY || '';
}

// Initialize Gemini Client if key is available
let genAI = null;
if (GEMINI_API_KEY) {
  try {
    genAI = new GoogleGenerativeAI(GEMINI_API_KEY);
    console.log('Gemini client initialized');
  } catch (err) {
    console.error('Failed to initialize Gemini client:', err);
  }
} else {
  console.error('CRITICAL: Gemini API Key is missing. Plagiarism checks will fail.');
}

const app = express();

// Middlewares
app.use(express.json({ limit: '10mb' })); // Support larger text inputs
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// Request logger middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`${req.method} ${req.originalUrl} - Status: ${res.statusCode} (${duration}ms)`);
  });
  next();
});

app.use(express.static(path.join(__dirname, 'public')));

// Authentication Middleware
function authenticateToken(req, res, next) {
  const token = req.cookies.token;
  if (!token) {
    return res.status(401).json({ error: 'Access denied. Please log in.' });
  }

  try {
    const verified = jwt.verify(token, JWT_SECRET);
    req.user = verified;
    next();
  } catch (err) {
    res.clearCookie('token');
    return res.status(401).json({ error: 'Invalid or expired token. Please log in again.' });
  }
}

// Authentication Routes

// 1. Register User
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    // Check if user already exists
    const existingUser = await db.getUserByEmail(email);
    if (existingUser) {
      return res.status(400).json({ error: 'Email is already registered.' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create user in DB
    const user = await db.createUser(name, email.toLowerCase(), hashedPassword);

    // Log the user in directly (optional but user-friendly) by creating a token
    const token = jwt.sign({ id: user.id, name: user.name, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
    
    // Set token cookie
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    return res.status(201).json({ message: 'User registered successfully', user: { id: user.id, name: user.name, email: user.email } });
  } catch (err) {
    console.error('Registration error:', err);
    return res.status(500).json({ error: 'Internal server error during registration.' });
  }
});

// 2. Login User
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    // Get user
    const user = await db.getUserByEmail(email.toLowerCase());
    if (!user) {
      return res.status(400).json({ error: 'Invalid email or password.' });
    }

    // Validate password
    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(400).json({ error: 'Invalid email or password.' });
    }

    // Create JWT
    const token = jwt.sign({ id: user.id, name: user.name, email: user.email }, JWT_SECRET, { expiresIn: '7d' });

    // Set cookie
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });

    return res.json({ message: 'Logged in successfully', user: { id: user.id, name: user.name, email: user.email } });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Internal server error during login.' });
  }
});

// 3. Logout User
app.post('/api/auth/logout', (req, res) => {
  res.clearCookie('token');
  return res.json({ message: 'Logged out successfully' });
});

// 4. Get Current User Details
app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const user = await db.getUserById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    return res.json({ user });
  } catch (err) {
    console.error('Get user details error:', err);
    return res.status(500).json({ error: 'Internal server error.' });
  }
});

// Robust JSON extractor helper
function extractJson(text) {
  try {
    return JSON.parse(text);
  } catch (e) {
    const start = text.indexOf('{');
    const end = text.lastIndexOf('}');
    if (start !== -1 && end !== -1 && end > start) {
      const jsonCandidate = text.substring(start, end + 1);
      try {
        return JSON.parse(jsonCandidate);
      } catch (innerErr) {
        const cleanStr = jsonCandidate.replace(/```json/gi, '').replace(/```/g, '').trim();
        try {
          return JSON.parse(cleanStr);
        } catch (deepErr) {
          throw new Error("Unable to parse extracted JSON structure: " + deepErr.message);
        }
      }
    }
    throw new Error("No JSON object boundaries ({}) found in text: " + e.message);
  }
}

// Plagiarism Checker Route
app.post('/api/plagiarism/check', authenticateToken, async (req, res) => {
  try {
    const { fileName, fileContent } = req.body;

    if (!fileName || !fileContent || fileContent.trim() === '') {
      return res.status(400).json({ error: 'File name and text content are required.' });
    }

    if (!genAI) {
      return res.status(503).json({ error: 'Gemini service is not configured. Please check api-key.txt.' });
    }

    // Call Gemini 2.5 Flash for plagiarism analysis
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.5-flash',
      systemInstruction: `You are a high-performance academic integrity and plagiarism checker. 
      Your task is to analyze the user's text for plagiarism. Check originality, compare it to common Web, Wikipedia, and textbook phrasing, and provide a structured plagiarism report. 
      
      You must respond strictly with a valid JSON object matching the following structure. Do not wrap the JSON in markdown formatting (like \`\`\`json ... \`\`\`), just output the raw JSON text:
      {
        "plagiarismPercentage": 25, // An integer between 0 and 100
        "originalityPercentage": 75, // An integer between 0 and 100 (must be 100 - plagiarismPercentage)
        "verdict": "Low Plagiarism", // "Clean" (0%), "Low Plagiarism" (1-25%), "Moderate Plagiarism" (26-60%), "High Plagiarism" (61-100%)
        "summary": "Detailed overall summary explaining the findings and if any source matches were found.",
        "detailedAnalysis": "Detailed walkthrough highlighting matches, similarities, style inconsistencies, or confirming original work.",
        "sources": [
          {
            "sourceName": "Wikipedia - Artificial Intelligence",
            "matchPercentage": 15,
            "matchedPhrase": "phrase or sentence matching",
            "explanation": "Why this is flagged as plagiarized."
          }
        ]
      }
      `
    });

    const prompt = `Perform a plagiarism check on the following text file named "${fileName}":\n\n${fileContent}`;

    console.log(`Analyzing file "${fileName}" with Gemini 2.5 Flash...`);
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1 // Low temperature for deterministic analysis
      }
    });

    const responseText = result.response.text();
    console.log('Gemini Analysis Response received');
    
    let analysisResult;
    try {
      analysisResult = extractJson(responseText);
    } catch (parseErr) {
      console.error('Failed to parse Gemini response. Raw response was:', responseText);
      console.error(parseErr);
      return res.status(500).json({ 
        error: 'Failed to parse plagiarism scan results from Gemini. Please try again. Technical error: ' + parseErr.message 
      });
    }

    // Ensure properties are formatted correctly
    const plagPct = Math.min(100, Math.max(0, parseInt(analysisResult.plagiarismPercentage) || 0));
    const origPct = 100 - plagPct;
    const verdict = analysisResult.verdict || (plagPct === 0 ? 'Clean' : plagPct <= 25 ? 'Low Plagiarism' : plagPct <= 60 ? 'Moderate Plagiarism' : 'High Plagiarism');
    const summary = analysisResult.summary || 'Completed plagiarism check.';
    const detailedAnalysis = analysisResult.detailedAnalysis || 'Checked text against online sources.';
    const sources = Array.isArray(analysisResult.sources) ? analysisResult.sources : [];

    const finalResult = {
      plagiarismPercentage: plagPct,
      originalityPercentage: origPct,
      verdict,
      summary,
      detailedAnalysis,
      sources
    };

    // Save to Database History
    let historyItem;
    try {
      historyItem = await db.saveHistory(
        req.user.id,
        fileName,
        fileContent,
        plagPct,
        origPct,
        verdict,
        finalResult
      );
    } catch (dbErr) {
      console.error('Database write error during plagiarism check:', dbErr);
      return res.status(500).json({ 
        error: 'Plagiarism scan was completed successfully by Gemini, but it failed to save to the database history.' 
      });
    }

    return res.status(200).json({
      message: 'Analysis completed successfully',
      result: historyItem
    });

  } catch (err) {
    console.error('Plagiarism check error:', err);
    return res.status(500).json({ error: 'Failed to run plagiarism scan. Technical reason: ' + (err.message || err) });
  }
});

// History Routes

// 1. Get History for Logged In User
app.post('/api/plagiarism/history', authenticateToken, async (req, res) => {
  // Use POST or GET, let's support GET and POST for simplicity, let's keep GET as standard
  // Wait, in my client I can just call GET /api/plagiarism/history
});

// Let's implement GET /api/plagiarism/history
app.get('/api/plagiarism/history', authenticateToken, async (req, res) => {
  try {
    const history = await db.getHistoryByUserId(req.user.id);
    return res.json({ history });
  } catch (err) {
    console.error('Get history error:', err);
    return res.status(500).json({ error: 'Failed to retrieve scan history.' });
  }
});

// 2. Delete History Item
app.delete('/api/plagiarism/history/:id', authenticateToken, async (req, res) => {
  try {
    const historyId = parseInt(req.params.id);
    if (isNaN(historyId)) {
      return res.status(400).json({ error: 'Invalid history ID.' });
    }

    const deleted = await db.deleteHistoryItem(req.user.id, historyId);
    if (!deleted) {
      return res.status(404).json({ error: 'History item not found or unauthorized.' });
    }

    return res.json({ message: 'History item deleted successfully.' });
  } catch (err) {
    console.error('Delete history error:', err);
    return res.status(500).json({ error: 'Failed to delete history item.' });
  }
});

// Fallback to SPA index.html for client side routing or single entry
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start Server
app.listen(PORT, () => {
  console.log(`PlagiShield Server listening on port ${PORT}`);
});
