const summarizeBtn = document.getElementById('summarizeBtn');
const copyBtn = document.getElementById('copyBtn');
const statusDiv = document.getElementById('status');
const summaryDiv = document.getElementById('summary');
const typeSelect = document.getElementById('type');
const lengthSelect = document.getElementById('length');
const formatSelect = document.getElementById('format');

function showStatus(message, type) {
  statusDiv.textContent = message;
  statusDiv.className = type;
}

function showSummary(text) {
  summaryDiv.textContent = text;
  summaryDiv.classList.add('show');
  copyBtn.style.display = 'block';
}

summarizeBtn.addEventListener('click', async () => {
  try {
    summarizeBtn.disabled = true;
    summaryDiv.classList.remove('show');
    copyBtn.style.display = 'none';
    showStatus('Checking API support...', 'info');
    
    // Check if Summarizer API is available
    if (!('Summarizer' in self)) {
      showStatus('❌ Summarizer API not supported in this browser. Please use Chrome 138+', 'error');
      summarizeBtn.disabled = false;
      return;
    }
    
    // Check availability
    const availability = await self.Summarizer.availability();
    
    if (availability === 'unavailable') {
      showStatus('❌ Summarizer API is not available on this device', 'error');
      summarizeBtn.disabled = false;
      return;
    }
    
    if (availability === 'downloadable') {
      showStatus('⏳ Downloading AI model... This may take a few minutes', 'info');
    } else {
      showStatus('⏳ Creating summarizer...', 'info');
    }
    
    // Get user settings
    const options = {
      outputLanguage: 'en',
      type: typeSelect.value,
      format: formatSelect.value,
      length: lengthSelect.value,
      monitor(m) {
        m.addEventListener('downloadprogress', (e) => {
          const percent = Math.round(e.loaded * 100);
          showStatus(`📥 Downloading model: ${percent}%`, 'info');
        });
      }
    };
    
    // Create summarizer
    const summarizer = await self.Summarizer.create(options);
    
    showStatus('⏳ Extracting page content...', 'info');
    
    // Get the active tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    
    // Extract article content from the page
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: extractArticleContent
    });
    
    const articleText = results[0].result;
    
    if (!articleText || articleText.trim().length < 50) {
      showStatus('❌ No article content found on this page', 'error');
      summarizeBtn.disabled = false;
      return;
    }
    
    showStatus('⏳ Generating summary...', 'info');
    
    // Generate summary
    const summary = await summarizer.summarize(articleText, {
      context: 'This is a blog article or web content'
    });
    
    showStatus('✅ Summary generated!', 'success');
    showSummary(summary);
    
  } catch (error) {
    console.error('Error:', error);
    showStatus(`❌ Error: ${error.message}`, 'error');
  } finally {
    summarizeBtn.disabled = false;
  }
});

copyBtn.addEventListener('click', () => {
  navigator.clipboard.writeText(summaryDiv.textContent);
  const originalText = copyBtn.textContent;
  copyBtn.textContent = '✓ Copied!';
  setTimeout(() => {
    copyBtn.textContent = originalText;
  }, 2000);
});

// This function runs in the page context to extract article content
function extractArticleContent() {
  // Try to find article content using common selectors
  const selectors = [
    'article',
    '[role="article"]',
    '.article-content',
    '.post-content',
    '.entry-content',
    '.content',
    'main article',
    'main'
  ];
  
  for (const selector of selectors) {
    const element = document.querySelector(selector);
    if (element) {
      return element.innerText;
    }
  }
  
  // Fallback: get body text but exclude nav, header, footer
  const body = document.body.cloneNode(true);
  const excludeSelectors = ['nav', 'header', 'footer', 'aside', '.sidebar', '.menu'];
  excludeSelectors.forEach(sel => {
    body.querySelectorAll(sel).forEach(el => el.remove());
  });
  
  return body.innerText;
}