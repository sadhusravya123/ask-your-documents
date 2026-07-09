'use client';

import React, { useState, useEffect, useRef } from 'react';

// Custom lightweight Markdown renderer to keep dependencies small and ensure fast rendering
function MarkdownText({ text }) {
  if (!text) return null;

  // Split text by code blocks to separate code from text formatting
  const parts = text.split(/(```[\s\S]*?```)/g);

  return parts.map((part, index) => {
    // If it's a code block
    if (part.startsWith('```')) {
      const match = part.match(/```(\w*)\n([\s\S]*?)```/);
      const language = match ? match[1] : '';
      const codeContent = match ? match[2] : part.slice(3, -3);
      return (
        <pre key={index}>
          <code className={language}>{codeContent.trim()}</code>
        </pre>
      );
    }

    // Process tables, paragraphs, lists, and inline text
    const lines = part.split('\n');
    let inList = false;
    let listItems = [];
    const elements = [];

    const flushList = (key) => {
      if (listItems.length > 0) {
        elements.push(<ul key={`list-${key}`}>{listItems}</ul>);
        listItems = [];
        inList = false;
      }
    };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();

      // Table parsing
      if (line.startsWith('|') && i < lines.length - 1 && lines[i + 1].includes('|-')) {
        flushList(i);
        // Find table end
        let tableEnd = i;
        while (tableEnd < lines.length && lines[tableEnd].startsWith('|')) {
          tableEnd++;
        }
        
        const tableLines = lines.slice(i, tableEnd);
        i = tableEnd - 1; // Advance loop past the table

        const headers = tableLines[0]
          .split('|')
          .slice(1, -1)
          .map(h => h.trim());
        
        const rows = tableLines.slice(2).map(r => 
          r.split('|')
            .slice(1, -1)
            .map(c => c.trim())
        );

        elements.push(
          <table key={`table-${i}`}>
            <thead>
              <tr>
                {headers.map((h, idx) => <th key={idx}>{renderInlineMarkdown(h)}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {row.map((cell, cIdx) => <td key={cIdx}>{renderInlineMarkdown(cell)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        );
        continue;
      }

      // Unordered list
      if (line.startsWith('- ') || line.startsWith('* ')) {
        inList = true;
        listItems.push(<li key={`li-${i}`}>{renderInlineMarkdown(line.substring(2))}</li>);
        continue;
      }

      // Flush list if we encounter non-list line
      if (inList) {
        flushList(i);
      }

      // Headers
      if (line.startsWith('### ')) {
        elements.push(<h3 key={i}>{renderInlineMarkdown(line.substring(4))}</h3>);
      } else if (line.startsWith('## ')) {
        elements.push(<h2 key={i}>{renderInlineMarkdown(line.substring(3))}</h2>);
      } else if (line.startsWith('# ')) {
        elements.push(<h1 key={i}>{renderInlineMarkdown(line.substring(2))}</h1>);
      } else if (line.length > 0) {
        elements.push(<p key={i}>{renderInlineMarkdown(line)}</p>);
      }
    }

    // Flush any trailing lists
    flushList(lines.length);

    return <React.Fragment key={index}>{elements}</React.Fragment>;
  });
}

// Render bold, italics, inline code, and citation links in text
function renderInlineMarkdown(text) {
  // Replace bold **text**
  let parts = [text];
  
  // Parse inline code `code`
  parts = splitAndMap(parts, /(`[^`]+`)/g, (match, idx) => (
    <code key={`code-${idx}`}>{match.slice(1, -1)}</code>
  ));

  // Parse bold **bold**
  parts = splitAndMap(parts, /(\*\*[^*]+\*\*)/g, (match, idx) => (
    <strong key={`bold-${idx}`}>{match.slice(2, -2)}</strong>
  ));

  return parts;
}

function splitAndMap(parts, regex, mapFn) {
  const result = [];
  parts.forEach(part => {
    if (typeof part !== 'string') {
      result.push(part);
      return;
    }
    const splitParts = part.split(regex);
    splitParts.forEach((sp, idx) => {
      if (sp.match(regex)) {
        result.push(mapFn(sp, idx));
      } else if (sp.length > 0) {
        result.push(sp);
      }
    });
  });
  return result;
}

export default function Home() {
  const [documents, setDocuments] = useState([]);
  const [messages, setMessages] = useState([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [apiKey, setApiKey] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [selectedCitation, setSelectedCitation] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const chatEndRef = useRef(null);
  const fileInputRef = useRef(null);

  // Load API key from local storage on load & fetch documents
  useEffect(() => {
    const savedKey = localStorage.getItem('gemini_api_key') || '';
    setApiKey(savedKey);
    fetchDocuments();
    
    // Show settings modal if API key doesn't exist
    if (!savedKey) {
      setShowSettings(true);
    }
  }, []);

  // Scroll to bottom of chat when new messages arrive
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const fetchDocuments = async () => {
    try {
      const res = await fetch('/api/documents');
      const data = await res.json();
      if (data.documents) {
        setDocuments(data.documents);
      }
    } catch (err) {
      console.error('Error fetching documents:', err);
    }
  };

  const showNotification = (type, msg) => {
    if (type === 'error') {
      setErrorMsg(msg);
      setTimeout(() => setErrorMsg(''), 5000);
    } else {
      setSuccessMsg(msg);
      setTimeout(() => setSuccessMsg(''), 5000);
    }
  };

  const handleSaveSettings = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const key = fd.get('apiKey').trim();
    localStorage.setItem('gemini_api_key', key);
    setApiKey(key);
    setShowSettings(false);
    showNotification('success', 'API Key saved successfully!');
  };

  const handleFileUpload = async (files) => {
    if (!files || files.length === 0) return;
    
    // Check if key is set
    if (!apiKey) {
      setShowSettings(true);
      showNotification('error', 'Please configure your Gemini API key first.');
      return;
    }

    setUploading(true);
    setUploadProgress(10);
    
    const formData = new FormData();
    for (let i = 0; i < files.length; i++) {
      formData.append('files', files[i]);
    }

    // Interval to simulate upload progress
    const progressInterval = setInterval(() => {
      setUploadProgress(prev => (prev < 80 ? prev + 10 : prev));
    }, 400);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          'x-gemini-api-key': apiKey
        },
        body: formData
      });

      clearInterval(progressInterval);
      setUploadProgress(100);

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to upload files');
      }

      showNotification('success', `Successfully processed ${files.length} document(s)!`);
      fetchDocuments();
    } catch (err) {
      showNotification('error', err.message);
    } finally {
      clearInterval(progressInterval);
      setTimeout(() => {
        setUploading(false);
        setUploadProgress(0);
      }, 1000);
    }
  };

  const handleDeleteDocument = async (id, name) => {
    if (!confirm(`Are you sure you want to delete "${name}"?`)) return;

    try {
      const res = await fetch(`/api/documents?id=${id}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || 'Failed to delete');
      }

      showNotification('success', `Deleted "${name}"`);
      fetchDocuments();
      
      // Close citation drawer if deleted doc was open
      if (selectedCitation && selectedCitation.documentId === id) {
        setSelectedCitation(null);
      }
    } catch (err) {
      showNotification('error', err.message);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!query.trim() || loading) return;

    if (!apiKey) {
      setShowSettings(true);
      showNotification('error', 'Please configure your Gemini API key first.');
      return;
    }

    const userMessage = {
      id: 'msg_' + Date.now(),
      role: 'user',
      content: query
    };

    setMessages(prev => [...prev, userMessage]);
    setQuery('');
    setLoading(true);

    try {
      const res = await fetch('/api/query', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-gemini-api-key': apiKey
        },
        body: JSON.stringify({
          query: userMessage.content,
          history: messages
        })
      });

      const data = await res.json();
      
      if (!res.ok) {
        throw new Error(data.error || 'Failed to get answer');
      }

      const aiMessage = {
        id: 'msg_ai_' + Date.now(),
        role: 'model',
        content: data.answer,
        sources: data.sources || []
      };

      setMessages(prev => [...prev, aiMessage]);
    } catch (err) {
      showNotification('error', err.message);
      setMessages(prev => [
        ...prev,
        {
          id: 'msg_err_' + Date.now(),
          role: 'model',
          content: `⚠️ **Error**: ${err.message}`
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Drag and drop handlers
  const handleDragOver = (e) => {
    e.preventDefault();
    setDragging(true);
  };

  const handleDragLeave = () => {
    setDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files) {
      handleFileUpload(e.dataTransfer.files);
    }
  };

  // Utility to display bytes nicely
  const formatBytes = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  return (
    <div className="app-container">
      {/* Sidebar Section */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="sidebar-logo">📄</div>
          <span className="sidebar-title">Doc QA Workspace</span>
        </div>

        <div className="sidebar-content">
          {/* Drag & Drop Upload Zone */}
          <div 
            className={`upload-zone ${dragging ? 'dragging' : ''}`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current.click()}
          >
            <input 
              type="file" 
              ref={fileInputRef} 
              style={{ display: 'none' }} 
              multiple 
              accept=".pdf,.txt,.md"
              onChange={(e) => handleFileUpload(e.target.files)}
            />
            <div className="upload-icon">📥</div>
            <p className="upload-text">Drag & Drop files here</p>
            <p className="upload-subtext">Supports PDF, TXT, MD (Max 10MB)</p>
            
            {uploading && (
              <div className="upload-progress">
                <div 
                  className="upload-progress-bar" 
                  style={{ width: `${uploadProgress}%` }}
                ></div>
              </div>
            )}
          </div>

          {/* Document List */}
          <div className="doc-list-section">
            <div className="section-label">Uploaded Documents ({documents.length})</div>
            <div className="doc-list">
              {documents.length === 0 ? (
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textAlign: 'center', padding: '10px 0' }}>
                  No documents uploaded yet
                </div>
              ) : (
                documents.map((doc) => (
                  <div key={doc.id} className="doc-item">
                    <div className="doc-info">
                      <div className="doc-name" title={doc.name}>{doc.name}</div>
                      <div className="doc-meta">
                        <span>{formatBytes(doc.size)}</span>
                        <span>•</span>
                        <span>{doc.chunkCount} chunks</span>
                      </div>
                    </div>
                    <button 
                      className="delete-btn" 
                      onClick={() => handleDeleteDocument(doc.id, doc.name)}
                      title="Delete document"
                    >
                      🗑️
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Main Workspace Section */}
      <main className="main-workspace">
        {/* Top Header */}
        <header className="workspace-header">
          <div className="header-status">
            <span className={`status-indicator ${apiKey ? 'active' : ''}`}></span>
            <span>{apiKey ? 'Gemini API Configured' : 'API Key Required'}</span>
          </div>

          <button className="settings-btn" onClick={() => setShowSettings(true)}>
            ⚙️ Settings
          </button>
        </header>

        {/* Chat History Panel */}
        <div className="chat-window">
          {messages.length === 0 ? (
            <div className="chat-welcome">
              <h1 className="welcome-title">Ask Your Documents</h1>
              <p className="welcome-desc">
                Upload your files in the sidebar and start asking natural language questions. 
                Get answers backed by document references and interactive source citations.
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className={`message ${msg.role === 'user' ? 'user' : 'ai'}`}>
                <div className="avatar">
                  {msg.role === 'user' ? '👤' : '🤖'}
                </div>
                <div className="bubble">
                  <MarkdownText text={msg.content} />
                  
                  {/* Citations / Sources */}
                  {msg.sources && msg.sources.length > 0 && (
                    <div className="message-sources">
                      <span className="sources-label">Sources referenced:</span>
                      {msg.sources.map((src) => (
                        <button 
                          key={src.id}
                          className="citation-pill"
                          onClick={() => setSelectedCitation(src)}
                        >
                          📄 {src.documentName} (Sec {src.index + 1})
                          <span className="citation-score">{(src.similarity * 100).toFixed(0)}% match</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          {loading && (
            <div className="message ai">
              <div className="avatar">🤖</div>
              <div className="bubble" style={{ display: 'flex', alignItems: 'center' }}>
                <div className="loading-dots">
                  <div className="dot"></div>
                  <div className="dot"></div>
                  <div className="dot"></div>
                </div>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* User Input Bar */}
        <div className="input-area">
          <form onSubmit={handleSendMessage} className="input-wrapper">
            <input 
              type="text" 
              className="chat-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={documents.length === 0 ? "Upload documents to begin..." : "Ask a question about your documents..."}
              disabled={loading || documents.length === 0}
            />
            <button 
              type="submit" 
              className="send-btn" 
              disabled={!query.trim() || loading || documents.length === 0}
            >
              ➔
            </button>
          </form>
        </div>

        {/* Sliding Citation Drawer */}
        <div className={`citation-drawer ${selectedCitation ? 'open' : ''}`}>
          <div className="drawer-header">
            <h2 className="drawer-title">Source Citation Detail</h2>
            <button className="close-drawer-btn" onClick={() => setSelectedCitation(null)}>×</button>
          </div>
          {selectedCitation && (
            <div className="drawer-content">
              <div className="drawer-meta-card">
                <div className="meta-row">
                  <span className="meta-label">Document Name</span>
                  <span className="meta-val">{selectedCitation.documentName}</span>
                </div>
                <div className="meta-row">
                  <span className="meta-label">Section Number</span>
                  <span className="meta-val">Section #{selectedCitation.index + 1}</span>
                </div>
                <div className="meta-row">
                  <span className="meta-label">Similarity Score</span>
                  <span className="meta-val">{(selectedCitation.similarity * 100).toFixed(2)}% Match</span>
                </div>
              </div>
              
              <div className="drawer-text-label">Extracted Context</div>
              <div className="drawer-text-body">
                {selectedCitation.text}
              </div>
            </div>
          )}
        </div>

        {/* Settings Modal (Gemini API Key configuration) */}
        {showSettings && (
          <div className="modal-overlay">
            <form onSubmit={handleSaveSettings} className="modal-content">
              <h2 className="modal-title">Configure Gemini API Key</h2>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                Your API key is stored securely in your local browser and sent directly to Google Gemini APIs. It is never stored on a third-party server.
              </p>
              
              <div className="form-group">
                <label className="form-label" htmlFor="apiKey">Gemini API Key</label>
                <input 
                  type="password" 
                  name="apiKey" 
                  className="form-input" 
                  placeholder="AIzaSy..." 
                  defaultValue={apiKey} 
                  required
                />
              </div>

              <div className="modal-buttons">
                <button 
                  type="button" 
                  className="btn-secondary" 
                  onClick={() => setShowSettings(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        )}

          {/* Toast Notifications */}
          {errorMsg && (
            <div style={{
              position: 'fixed', bottom: '24px', right: '24px',
              background: 'var(--error)', color: '#fff',
              padding: '12px 24px', borderRadius: '8px', zIndex: 10000,
              boxShadow: 'var(--shadow-md)', fontSize: '0.85rem',
              animation: 'fadeIn 0.3s ease'
            }}>
              ⚠️ {errorMsg}
            </div>
          )}
          {successMsg && (
            <div style={{
              position: 'fixed', bottom: '24px', right: '24px',
              background: 'var(--success)', color: '#fff',
              padding: '12px 24px', borderRadius: '8px', zIndex: 10000,
              boxShadow: 'var(--shadow-md)', fontSize: '0.85rem',
              animation: 'fadeIn 0.3s ease'
            }}>
              ✅ {successMsg}
            </div>
          )}
      </main>
    </div>
  );
}
