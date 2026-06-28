// PlagiShield AI Client-Side Application

// Global state variables
let currentUser = null;
let currentScanResult = null; // Holds the result currently displayed
let fullHistory = []; // Holds all history items

// DOM Elements
const htmlElement = document.documentElement;
const themeToggle = document.getElementById('themeToggle');
const authContainer = document.getElementById('authContainer');
const loginCard = document.getElementById('loginCard');
const registerCard = document.getElementById('registerCard');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const loginError = document.getElementById('loginError');
const registerError = document.getElementById('registerError');
const showRegisterBtn = document.getElementById('showRegisterBtn');
const showLoginBtn = document.getElementById('showLoginBtn');

const dashboardArea = document.getElementById('dashboardArea');
const userInfoHeader = document.getElementById('userInfoHeader');
const headerUserName = document.getElementById('headerUserName');
const logoutBtn = document.getElementById('logoutBtn');

const fileInput = document.getElementById('fileInput');
const dropZone = document.getElementById('dropZone');
const uploadInstructions = document.getElementById('uploadInstructions');
const textInput = document.getElementById('textInput');
const charCounter = document.getElementById('charCounter');
const scanBtn = document.getElementById('scanBtn');
const scanError = document.getElementById('scanError');
const scanLoading = document.getElementById('scanLoading');
const resultsCard = document.getElementById('resultsCard');

const resultVerdict = document.getElementById('resultVerdict');
const resultFileName = document.getElementById('resultFileName');
const gaugeProgressCircle = document.getElementById('gaugeProgressCircle');
const gaugePlagiarismText = document.getElementById('gaugePlagiarismText');
const statOriginality = document.getElementById('statOriginality');
const statPlagiarism = document.getElementById('statPlagiarism');
const resultSummary = document.getElementById('resultSummary');
const resultDetailedAnalysis = document.getElementById('resultDetailedAnalysis');
const sourcesList = document.getElementById('sourcesList');
const openReportModalBtn = document.getElementById('openReportModalBtn');

const historyListContainer = document.getElementById('historyListContainer');
const historyCountBadge = document.getElementById('historyCountBadge');
const historySearch = document.getElementById('historySearch');

// Report Modal elements
const reportModal = document.getElementById('reportModal');
const reportModalCard = document.getElementById('reportModalCard');
const closeReportModalBtn = document.getElementById('closeReportModalBtn');
const cancelPdfBtn = document.getElementById('cancelPdfBtn');
const reportConfigForm = document.getElementById('reportConfigForm');
const pdfStudentName = document.getElementById('pdfStudentName');
const pdfRollNo = document.getElementById('pdfRollNo');
const pdfReportFileName = document.getElementById('pdfReportFileName');

// File Upload tracking
let loadedFileName = 'pasted_text.txt';
let loadedFileContent = '';

// ==========================================
// 1. THEME MANAGEMENT
// ==========================================

function initTheme() {
  const savedTheme = localStorage.getItem('theme');
  if (savedTheme === 'light') {
    htmlElement.classList.remove('dark');
  } else {
    htmlElement.classList.add('dark');
  }
}

themeToggle.addEventListener('click', () => {
  if (htmlElement.classList.contains('dark')) {
    htmlElement.classList.remove('dark');
    localStorage.setItem('theme', 'light');
  } else {
    htmlElement.classList.add('dark');
    localStorage.setItem('theme', 'dark');
  }
});

// ==========================================
// 2. AUTHENTICATION FLOW
// ==========================================

// Switch Views
showRegisterBtn.addEventListener('click', () => {
  loginCard.classList.add('hidden');
  registerCard.classList.remove('hidden');
});

showLoginBtn.addEventListener('click', () => {
  registerCard.classList.add('hidden');
  loginCard.classList.remove('hidden');
});

// Check Session on startup
async function checkAuthSession() {
  try {
    const response = await fetch('/api/auth/me');
    if (response.ok) {
      const data = await response.json();
      onLoginSuccess(data.user);
    } else {
      showAuthScreen();
    }
  } catch (err) {
    console.error('Session check error:', err);
    showAuthScreen();
  }
}

// Show Authentication card
function showAuthScreen() {
  currentUser = null;
  authContainer.classList.remove('hidden');
  dashboardArea.classList.add('hidden');
  userInfoHeader.classList.add('hidden');
}

// Successful login/register
function onLoginSuccess(user) {
  currentUser = user;
  
  // Update header UI
  headerUserName.textContent = user.name;
  userInfoHeader.classList.remove('hidden');
  
  // Toggle sections
  authContainer.classList.add('hidden');
  dashboardArea.classList.remove('hidden');
  
  // Default values for PDF modal based on user
  pdfStudentName.value = user.name;
  pdfRollNo.value = '';

  // Clear errors
  loginError.classList.add('hidden');
  registerError.classList.add('hidden');
  loginForm.reset();
  registerForm.reset();

  // Load user data
  fetchHistory();
}

// Handle Login Submission
loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  loginError.classList.add('hidden');

  const email = document.getElementById('loginEmail').value;
  const password = document.getElementById('loginPassword').value;

  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });

    const data = await response.json();
    if (response.ok) {
      onLoginSuccess(data.user);
    } else {
      loginError.textContent = data.error || 'Login failed';
      loginError.classList.remove('hidden');
    }
  } catch (err) {
    loginError.textContent = 'Server connection error. Please try again.';
    loginError.classList.remove('hidden');
  }
});

// Handle Register Submission
registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  registerError.classList.add('hidden');

  const name = document.getElementById('registerName').value;
  const email = document.getElementById('registerEmail').value;
  const password = document.getElementById('registerPassword').value;

  try {
    const response = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password })
    });

    const data = await response.json();
    if (response.ok) {
      onLoginSuccess(data.user);
    } else {
      registerError.textContent = data.error || 'Registration failed';
      registerError.classList.remove('hidden');
    }
  } catch (err) {
    registerError.textContent = 'Server connection error. Please try again.';
    registerError.classList.remove('hidden');
  }
});

// Handle Logout
logoutBtn.addEventListener('click', async () => {
  try {
    const response = await fetch('/api/auth/logout', { method: 'POST' });
    if (response.ok) {
      showAuthScreen();
      // Hide results
      resultsCard.classList.add('hidden');
      textInput.value = '';
      loadedFileContent = '';
      loadedFileName = 'pasted_text.txt';
      uploadInstructions.textContent = 'Drag and drop file here, or click to browse';
      charCounter.textContent = '0 characters';
    }
  } catch (err) {
    console.error('Logout error:', err);
  }
});

// ==========================================
// 3. FILE INPUT & TEXT PROCESSING
// ==========================================

// Sync textarea length counter
textInput.addEventListener('input', () => {
  const len = textInput.value.length;
  charCounter.textContent = `${len.toLocaleString()} character${len === 1 ? '' : 's'}`;
  
  if (len > 0) {
    loadedFileContent = textInput.value;
    // Set to pasted text if user starts typing
    if (loadedFileName.endsWith('.txt') && loadedFileName !== 'pasted_text.txt') {
      // Keep it, but if empty reset it
    } else {
      loadedFileName = 'pasted_text.txt';
    }
  }
});

// File dialog upload helper
dropZone.addEventListener('click', () => fileInput.click());

fileInput.addEventListener('change', (e) => {
  const file = e.target.files[0];
  handleFile(file);
});

// Drag and drop operations
dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('border-purple-500', 'bg-purple-500/5');
});

['dragleave', 'dragend'].forEach(type => {
  dropZone.addEventListener(type, () => {
    dropZone.classList.remove('border-purple-500', 'bg-purple-500/5');
  });
});

dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('border-purple-500', 'bg-purple-500/5');
  const file = e.dataTransfer.files[0];
  handleFile(file);
});

// Initialize PDF.js worker
if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js';
}

// Extract text from PDF using PDF.js
async function extractTextFromPdf(arrayBuffer) {
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let text = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const pageText = textContent.items.map(item => item.str).join(' ');
    text += pageText + '\n';
  }
  return text;
}

// Extract text from DOCX using Mammoth.js
async function extractTextFromDocx(arrayBuffer) {
  const result = await mammoth.extractRawText({ arrayBuffer: arrayBuffer });
  return result.value;
}

// Handle loaded file
function handleFile(file) {
  if (!file) return;

  const ext = file.name.split('.').pop().toLowerCase();
  
  if (ext !== 'txt' && ext !== 'pdf' && ext !== 'docx') {
    alert('Please upload a .txt, .pdf, or .docx file.');
    return;
  }

  const reader = new FileReader();

  if (ext === 'txt') {
    reader.onload = (e) => {
      const text = e.target.result;
      loadedFileName = file.name;
      loadedFileContent = text;
      textInput.value = text;
      uploadInstructions.textContent = `Active File: ${file.name} (${(file.size / 1024).toFixed(2)} KB)`;
      charCounter.textContent = `${text.length.toLocaleString()} characters`;
    };
    reader.readAsText(file);
  } else if (ext === 'pdf') {
    reader.onload = async (e) => {
      const arrayBuffer = e.target.result;
      try {
        uploadInstructions.textContent = `Processing PDF: ${file.name}...`;
        const text = await extractTextFromPdf(arrayBuffer);
        
        if (!text.trim()) {
          throw new Error('No readable text found in PDF');
        }
        
        loadedFileName = file.name;
        loadedFileContent = text;
        textInput.value = text;
        uploadInstructions.textContent = `Active File: ${file.name} (${(file.size / 1024).toFixed(2)} KB)`;
        charCounter.textContent = `${text.length.toLocaleString()} characters`;
      } catch (err) {
        console.error('Error parsing PDF:', err);
        alert('Failed to parse PDF file. Ensure it contains selectable text.');
        uploadInstructions.textContent = 'Drag and drop file here, or click to browse';
      }
    };
    reader.readAsArrayBuffer(file);
  } else if (ext === 'docx') {
    reader.onload = async (e) => {
      const arrayBuffer = e.target.result;
      try {
        uploadInstructions.textContent = `Processing DOCX: ${file.name}...`;
        const text = await extractTextFromDocx(arrayBuffer);
        
        if (!text.trim()) {
          throw new Error('No readable text found in DOCX');
        }
        
        loadedFileName = file.name;
        loadedFileContent = text;
        textInput.value = text;
        uploadInstructions.textContent = `Active File: ${file.name} (${(file.size / 1024).toFixed(2)} KB)`;
        charCounter.textContent = `${text.length.toLocaleString()} characters`;
      } catch (err) {
        console.error('Error parsing DOCX:', err);
        alert('Failed to parse DOCX file.');
        uploadInstructions.textContent = 'Drag and drop file here, or click to browse';
      }
    };
    reader.readAsArrayBuffer(file);
  }
}

// ==========================================
// 4. SCAN RUN & RESULT DISPLAY
// ==========================================

scanBtn.addEventListener('click', async () => {
  scanError.classList.add('hidden');
  
  // Validate text length
  const content = textInput.value.trim();
  if (content.length < 20) {
    scanError.textContent = 'Please enter or upload at least 20 characters of text to inspect.';
    scanError.classList.remove('hidden');
    return;
  }

  // Load parameters
  loadedFileContent = content;

  // Toggle loaders
  resultsCard.classList.add('hidden');
  scanLoading.classList.remove('hidden');
  scanBtn.disabled = true;

  try {
    const response = await fetch('/api/plagiarism/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: loadedFileName,
        fileContent: loadedFileContent
      })
    });

    let data;
    const responseText = await response.text();
    try {
      data = JSON.parse(responseText);
    } catch (parseErr) {
      console.error('Failed to parse server response as JSON. Response text was:', responseText);
      throw new Error(`Server returned invalid response (Status: ${response.status}). Details: ${responseText.substring(0, 80)}`);
    }

    scanLoading.classList.add('hidden');
    scanBtn.disabled = false;

    if (response.ok) {
      // Result contains SQLite history item
      renderScanResult(data.result);
      fetchHistory(); // Reload history sidebar
    } else {
      scanError.textContent = data.error || 'Plagiarism scan failed';
      scanError.classList.remove('hidden');
    }
  } catch (err) {
    console.error('Plagiarism check error details:', err);
    scanLoading.classList.add('hidden');
    scanBtn.disabled = false;
    scanError.textContent = `${err.message || 'Failed to connect to server. Check server connection.'}`;
    scanError.classList.remove('hidden');
  }
});

// Render results
function renderScanResult(historyRecord) {
  currentScanResult = historyRecord;
  const analysis = historyRecord.analysis_result;

  resultFileName.innerHTML = `<i class="fa-solid fa-file-lines mr-1.5 text-purple-500"></i>${historyRecord.file_name}`;
  
  // Verdict
  resultVerdict.textContent = analysis.verdict;
  
  // Set color styling based on plagiarism score
  const score = analysis.plagiarismPercentage;
  resultVerdict.className = "font-extrabold uppercase tracking-tight ";
  if (score === 0) {
    resultVerdict.classList.add('text-emerald-500');
  } else if (score <= 25) {
    resultVerdict.classList.add('text-amber-500');
  } else if (score <= 60) {
    resultVerdict.classList.add('text-orange-500');
  } else {
    resultVerdict.classList.add('text-rose-500');
  }

  // Circular progress SVG gauge update
  // circumference is 2 * PI * r = 2 * 3.14159 * 40 = 251.2
  const circ = 251.2;
  const offset = circ - (score / 100) * circ;
  gaugeProgressCircle.style.strokeDashoffset = offset;
  gaugePlagiarismText.textContent = `${score}%`;

  // Stats boxes
  statPlagiarism.textContent = `${score}%`;
  statOriginality.textContent = `${analysis.originalityPercentage}%`;

  // Summary and details
  resultSummary.textContent = analysis.summary;
  resultDetailedAnalysis.textContent = analysis.detailedAnalysis;

  // Sources Render
  sourcesList.innerHTML = '';
  if (analysis.sources && analysis.sources.length > 0) {
    analysis.sources.forEach(src => {
      const srcEl = document.createElement('div');
      srcEl.className = "p-4 rounded-xl border border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-white/5 flex flex-col md:flex-row md:justify-between md:items-start gap-2.5 transition-all hover:bg-slate-100 dark:hover:bg-white/10";
      srcEl.innerHTML = `
        <div class="space-y-1 max-w-lg">
          <div class="flex items-center gap-2">
            <span class="font-bold text-sm text-purple-600 dark:text-purple-400">${src.sourceName}</span>
            <span class="text-xxs px-2 py-0.5 rounded-md bg-purple-500/10 text-purple-500 font-bold">Match</span>
          </div>
          <p class="text-xs italic opacity-60">"${src.matchedPhrase}"</p>
          <p class="text-xs opacity-75">${src.explanation}</p>
        </div>
        <div class="text-right">
          <span class="text-lg font-black text-rose-500">${src.matchPercentage}%</span>
          <span class="block text-xxs uppercase tracking-wider opacity-50 font-bold">Similarity</span>
        </div>
      `;
      sourcesList.appendChild(srcEl);
    });
  } else {
    sourcesList.innerHTML = `
      <div class="p-4 rounded-2xl border border-dashed border-slate-200 dark:border-white/5 text-center text-sm opacity-50">
        No matches or reference sources detected. The content is original.
      </div>
    `;
  }

  // Display results
  resultsCard.classList.remove('hidden');
  resultsCard.scrollIntoView({ behavior: 'smooth' });
}

// ==========================================
// 5. HISTORY MANAGEMENT
// ==========================================

async function fetchHistory() {
  try {
    const response = await fetch('/api/plagiarism/history');
    if (response.ok) {
      const data = await response.json();
      fullHistory = data.history;
      renderHistoryList(fullHistory);
    }
  } catch (err) {
    console.error('Fetch history error:', err);
  }
}

function renderHistoryList(items) {
  historyCountBadge.textContent = items.length;
  historyListContainer.innerHTML = '';

  if (items.length === 0) {
    historyListContainer.innerHTML = `
      <div class="text-center py-12 opacity-40 text-sm">
        <i class="fa-solid fa-box-archive text-2xl mb-2.5 block text-slate-400"></i>
        No scan logs found.
      </div>
    `;
    return;
  }

  items.forEach(record => {
    const item = document.createElement('div');
    const score = record.plagiarism_percentage;
    
    // Set matching colors
    let badgeClass = "bg-emerald-500/10 text-emerald-500";
    if (score > 0 && score <= 25) badgeClass = "bg-amber-500/10 text-amber-500";
    else if (score > 25 && score <= 60) badgeClass = "bg-orange-500/10 text-orange-500";
    else if (score > 60) badgeClass = "bg-rose-500/10 text-rose-500";

    const formattedDate = new Date(record.created_at).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    item.className = "group relative p-3 rounded-2xl border border-slate-200 dark:border-white/5 bg-slate-50/50 dark:bg-white/5 hover:bg-slate-100 dark:hover:bg-white/10 hover:border-purple-500/30 transition-all cursor-pointer flex justify-between items-center";
    item.innerHTML = `
      <div class="flex-grow min-w-0 pr-6" onclick="loadHistoryItem(${record.id})">
        <div class="font-bold text-xs truncate text-slate-800 dark:text-slate-200" title="${record.file_name}">
          ${record.file_name}
        </div>
        <div class="text-[10px] opacity-50 mt-1 flex items-center gap-1.5">
          <span>${formattedDate}</span>
          <span>•</span>
          <span class="font-semibold">${record.verdict}</span>
        </div>
      </div>
      <div class="flex items-center gap-2">
        <span class="text-xs font-black px-2 py-0.5 rounded-md ${badgeClass}">${score}%</span>
        <button onclick="event.stopPropagation(); deleteHistoryRecord(${record.id})" class="h-6 w-6 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/15 flex items-center justify-center transition-all cursor-pointer" title="Delete scan">
          <i class="fa-regular fa-trash-can text-xs"></i>
        </button>
      </div>
    `;
    historyListContainer.appendChild(item);
  });
}

// Click to load history item
window.loadHistoryItem = function(id) {
  const record = fullHistory.find(item => item.id === id);
  if (record) {
    // Populate form fields for state consistency
    loadedFileName = record.file_name;
    loadedFileContent = record.file_content;
    textInput.value = record.file_content;
    uploadInstructions.textContent = `History Log: ${record.file_name}`;
    charCounter.textContent = `${record.file_content.length.toLocaleString()} characters`;
    
    // Render result
    renderScanResult(record);
  }
};

// Click to delete log
window.deleteHistoryRecord = async function(id) {
  if (!confirm('Are you sure you want to delete this scan from history?')) return;

  try {
    const response = await fetch(`/api/plagiarism/history/${id}`, {
      method: 'DELETE'
    });

    if (response.ok) {
      // If we are currently showing this result, hide it
      if (currentScanResult && currentScanResult.id === id) {
        resultsCard.classList.add('hidden');
        currentScanResult = null;
      }
      fetchHistory();
    } else {
      alert('Failed to delete history record.');
    }
  } catch (err) {
    console.error('Delete error:', err);
  }
};

// Filter history
historySearch.addEventListener('input', () => {
  const query = historySearch.value.toLowerCase().trim();
  const filtered = fullHistory.filter(item => 
    item.file_name.toLowerCase().includes(query) || 
    item.verdict.toLowerCase().includes(query)
  );
  renderHistoryList(filtered);
});

// ==========================================
// 6. PDF REPORT GENERATION & MODAL
// ==========================================

// Open report Configuration Prompt Modal
openReportModalBtn.addEventListener('click', () => {
  if (!currentScanResult) return;
  
  // Set default file name
  const cleanName = currentScanResult.file_name.replace(/\.[^/.]+$/, "");
  pdfReportFileName.value = `Plagiarism_Report_${cleanName}.pdf`;

  // Show Modal
  reportModal.classList.remove('hidden');
  // Transition scale and opacity
  setTimeout(() => {
    reportModalCard.classList.remove('scale-95', 'opacity-0');
    reportModalCard.classList.add('scale-100', 'opacity-100');
  }, 10);
});

// Close Modal
function closeConfigModal() {
  reportModalCard.classList.remove('scale-100', 'opacity-100');
  reportModalCard.classList.add('scale-95', 'opacity-0');
  setTimeout(() => {
    reportModal.classList.add('hidden');
  }, 200);
}

closeReportModalBtn.addEventListener('click', closeConfigModal);
cancelPdfBtn.addEventListener('click', closeConfigModal);

// Submit report Configuration PDF Modal Form
reportConfigForm.addEventListener('submit', (e) => {
  e.preventDefault();
  
  const studentName = pdfStudentName.value.trim();
  const rollNo = pdfRollNo.value.trim();
  let filename = pdfReportFileName.value.trim();
  
  if (!filename.endsWith('.pdf')) {
    filename += '.pdf';
  }

  generatePdfReport(studentName, rollNo, filename);
  closeConfigModal();
});

// Real client-side A4 PDF Report Generation using jsPDF & AutoTable
function generatePdfReport(studentName, rollNo, filename) {
  if (!currentScanResult) return;

  const analysis = currentScanResult.analysis_result;
  const scanDate = new Date(currentScanResult.created_at).toLocaleString();
  
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  // Theme colors
  const primaryColor = [124, 58, 237];  // #7c3aed (Violet)
  const secondaryColor = [236, 72, 153]; // #ec4899 (Pink)
  const darkTextColor = [30, 41, 59];    // #1e293b (Slate-800)
  const lightTextColor = [100, 116, 139]; // #64748b (Slate-500)
  const borderLight = [226, 232, 240];    // #e2e8f0

  // 1. Top Gradient Banner (Header Accent)
  doc.setFillColor(124, 58, 237); // Primary
  doc.rect(15, 15, 180, 5, 'F');

  // 2. Title Block
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  doc.text('PLAGIARISM CHECKER REPORT', 15, 30);
  
  doc.setFontSize(10);
  doc.setFont('Helvetica', 'normal');
  doc.setTextColor(lightTextColor[0], lightTextColor[1], lightTextColor[2]);
  doc.text('ACADEMIC INTEGRITY & ORIGINALITY ANALYSIS', 15, 35);

  // Line separator
  doc.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
  doc.setLineWidth(0.5);
  doc.line(15, 39, 195, 39);

  // 3. Metadata block (Student details & Scan details side-by-side in styled boxes)
  // Left Box: Student metadata
  doc.setFillColor(248, 250, 252);
  doc.rect(15, 44, 88, 36, 'F');
  doc.rect(15, 44, 88, 36, 'S');

  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  doc.text('STUDENT INFORMATION', 20, 50);

  doc.setFont('Helvetica', 'bold');
  doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
  doc.text('Name:', 20, 58);
  doc.text('Roll No:', 20, 65);
  doc.text('Verified By:', 20, 72);

  doc.setFont('Helvetica', 'normal');
  doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
  doc.text(studentName, 35, 58);
  doc.text(rollNo, 37, 65);
  doc.text('PlagiShield AI Engine', 43, 72);

  // Right Box: Scan metadata
  doc.setFillColor(248, 250, 252);
  doc.rect(107, 44, 88, 36, 'F');
  doc.rect(107, 44, 88, 36, 'S');

  doc.setFont('Helvetica', 'bold');
  doc.setTextColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
  doc.text('DOCUMENT SCAN PARAMETERS', 112, 50);

  doc.setFont('Helvetica', 'bold');
  doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
  doc.text('File Name:', 112, 58);
  doc.text('Scan Date:', 112, 65);
  doc.text('Source Model:', 112, 72);

  doc.setFont('Helvetica', 'normal');
  // Truncate file name if too long
  let displayFileName = currentScanResult.file_name;
  if (displayFileName.length > 25) displayFileName = displayFileName.substring(0, 22) + '...';
  
  doc.text(displayFileName, 133, 58);
  // Truncate/format scanDate
  const shortDate = scanDate.substring(0, 20);
  doc.text(shortDate, 133, 65);
  doc.text('Gemini 2.5 Flash', 139, 72);

  // 4. Score Block (Highlight percentage stats)
  const plagScore = analysis.plagiarismPercentage;
  const origScore = analysis.originalityPercentage;
  
  // Set colors according to verdict
  let scoreColor = [220, 38, 38]; // High - Rose
  if (plagScore === 0) scoreColor = [16, 185, 129]; // Clean - Emerald
  else if (plagScore <= 25) scoreColor = [217, 119, 6]; // Low - Amber
  else if (plagScore <= 60) scoreColor = [234, 88, 12]; // Moderate - Orange

  // Background box for stats
  doc.setFillColor(248, 250, 252);
  doc.rect(15, 86, 180, 22, 'F');
  doc.rect(15, 86, 180, 22, 'S');

  // Draw a visual color bar divider inside the box
  doc.setFillColor(scoreColor[0], scoreColor[1], scoreColor[2]);
  doc.rect(15, 86, 4, 22, 'F');

  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
  doc.text(`VERDICT:`, 25, 99);
  
  doc.setFontSize(13);
  doc.setTextColor(scoreColor[0], scoreColor[1], scoreColor[2]);
  doc.text(`${analysis.verdict} (${plagScore}% Plagiarism)`, 47, 99);

  // Originality Score
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(lightTextColor[0], lightTextColor[1], lightTextColor[2]);
  doc.text('ORIGINALITY', 150, 93);
  doc.setFontSize(16);
  doc.setTextColor(16, 185, 129); // Emerald
  doc.text(`${origScore}%`, 150, 101);

  // Plagiarism Score
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(lightTextColor[0], lightTextColor[1], lightTextColor[2]);
  doc.text('PLAGIARISM', 172, 93);
  doc.setFontSize(16);
  doc.setTextColor(scoreColor[0], scoreColor[1], scoreColor[2]);
  doc.text(`${plagScore}%`, 172, 101);

  // 5. Executive Summary
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  doc.text('AI EXECUTIVE SUMMARY', 15, 117);

  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
  
  // Split long summary to fit width
  const summaryLines = doc.splitTextToSize(analysis.summary, 180);
  doc.text(summaryLines, 15, 122);

  let currentY = 122 + (summaryLines.length * 4.5) + 5;

  // 6. Detailed Analysis narrative
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
  doc.text('DETAILED INVESTIGATION NARRATIVE', 15, currentY);

  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
  
  const narrativeLines = doc.splitTextToSize(analysis.detailedAnalysis, 180);
  doc.text(narrativeLines, 15, currentY + 5);

  currentY = currentY + 5 + (narrativeLines.length * 4.5) + 7;

  // 7. Matched Reference Sources Table (using AutoTable)
  if (analysis.sources && analysis.sources.length > 0) {
    // If table falls off page, autoTable handles pagination beautifully
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
    doc.text('DETECTED MATCH REFERENCE SOURCES', 15, currentY);

    const tableHeaders = [['Source Name', 'Similarity %', 'Matched Phrase / Clause', 'Explanation']];
    const tableBody = analysis.sources.map(src => [
      src.sourceName,
      `${src.matchPercentage}%`,
      `"${src.matchedPhrase}"`,
      src.explanation
    ]);

    doc.autoTable({
      head: tableHeaders,
      body: tableBody,
      startY: currentY + 4,
      margin: { left: 15, right: 15 },
      theme: 'striped',
      headStyles: { 
        fillColor: [124, 58, 237], // Primary violet
        textColor: [255, 255, 255],
        fontSize: 9,
        fontStyle: 'bold'
      },
      columnStyles: {
        0: { cellWidth: 45 },
        1: { cellWidth: 20, fontStyle: 'bold', textColor: [220, 38, 38] },
        2: { cellWidth: 55, fontStyle: 'italic' },
        3: { cellWidth: 60 }
      },
      styles: {
        fontSize: 8.5,
        cellPadding: 3
      },
      didDrawPage: function (data) {
        // Add footer on every table page
        drawFooter(doc, data.pageNumber);
      }
    });
  } else {
    // If clean scan, print a notice
    doc.setFillColor(240, 253, 250); // Emerald 50
    doc.rect(15, currentY, 180, 15, 'F');
    doc.setDrawColor(16, 185, 129); // Emerald 500
    doc.rect(15, currentY, 180, 15, 'S');

    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(16, 185, 129);
    doc.text('ORIGINAL CONTENT ASSURED', 22, currentY + 6);
    doc.setFont('Helvetica', 'normal');
    doc.setTextColor(darkTextColor[0], darkTextColor[1], darkTextColor[2]);
    doc.setFontSize(9);
    doc.text('The plagiarism scan found no similarities with indexed materials. The text matches original standards.', 22, currentY + 10);
    
    // Draw footer on first page
    drawFooter(doc, 1);
  }

  // Helper to draw academic footer on A4 pages
  function drawFooter(pdfDoc, pageNumber) {
    const pageHeight = 297;
    
    // Thin divider line
    pdfDoc.setDrawColor(borderLight[0], borderLight[1], borderLight[2]);
    pdfDoc.setLineWidth(0.4);
    pdfDoc.line(15, pageHeight - 20, 195, pageHeight - 20);

    // Footer Text
    pdfDoc.setFont('Helvetica', 'normal');
    pdfDoc.setFontSize(8);
    pdfDoc.setTextColor(lightTextColor[0], lightTextColor[1], lightTextColor[2]);
    
    pdfDoc.text('Report generated by PlagiShield AI Checker', 15, pageHeight - 14);
    pdfDoc.text('Developed by Mrunal Kadu | Departmebnt of Computer Engineering | VIT, Pune', 15, pageHeight - 9);
    
    // Page count on right
    pdfDoc.text(`Page ${pageNumber}`, 185, pageHeight - 14);
  }

  // Save the PDF and trigger download
  doc.save(filename);
}

// Initialize application on page load
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  checkAuthSession();
});
