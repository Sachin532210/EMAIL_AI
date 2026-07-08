import React, { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { 
  Search, LogOut, PenSquare, RefreshCw, Send, Sparkles, 
  Bot, Smile, Zap, Clock, X, Loader2, ThumbsUp, ThumbsDown, HelpCircle, FileText, Menu, ChevronDown, User
} from 'lucide-react';
import './index.css';

const Dashboard = () => {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const userEmail = searchParams.get('email') || 'Guest';
  
  const displayName = userEmail !== 'Guest' 
    ? userEmail.split('@')[0].replace(/[0-9]/g, '').replace(/^\w/, c => c.toUpperCase())
    : 'Guest';

  const [savedAccounts, setSavedAccounts] = useState([]);
  const [showAccountSwitcher, setShowAccountSwitcher] = useState(false);
  const accountSwitcherRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (accountSwitcherRef.current && !accountSwitcherRef.current.contains(event.target)) {
        setShowAccountSwitcher(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    if (userEmail !== 'Guest') {
      const accounts = JSON.parse(localStorage.getItem('savedAccounts') || '[]');
      if (!accounts.includes(userEmail)) {
        const newAccounts = [...accounts, userEmail];
        localStorage.setItem('savedAccounts', JSON.stringify(newAccounts));
        setSavedAccounts(newAccounts);
      } else {
        setSavedAccounts(accounts);
      }
    } else {
      setSavedAccounts(JSON.parse(localStorage.getItem('savedAccounts') || '[]'));
    }
  }, [userEmail]);

  const [metrics, setMetrics] = useState({
    primary: 0,
    promotions: 0,
    social: 0,
    updates: 0,
    spam: 0,
    high_priority: 0
  });

  const [selectedEmail, setSelectedEmail] = useState(null);
  const [aiContext, setAiContext] = useState(null);

  const [emails, setEmails] = useState([]);
  const [activeTab, setActiveTab] = useState('primary');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  // Guide Assistant State
  const [showGuide, setShowGuide] = useState(false);
  const [assistantQuery, setAssistantQuery] = useState('');
  const [assistantHistory, setAssistantHistory] = useState([]);
  const [isAssistantTyping, setIsAssistantTyping] = useState(false);
  const chatEndRef = useRef(null);

  // New state to toggle AI Summary and Smart Reply panel
  const [showAIPanel, setShowAIPanel] = useState(false);
  const [showEmailList, setShowEmailList] = useState(true);

  const [isSyncing, setIsSyncing] = useState(false);
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [isComposing, setIsComposing] = useState(false);
  const [isDrafting, setIsDrafting] = useState(false);
  const [editableReply, setEditableReply] = useState("");
  const [replyTo, setReplyTo] = useState("");
  const [replySubject, setReplySubject] = useState("");
  
  const [showCustomPrompt, setShowCustomPrompt] = useState(false);
  const [customPromptText, setCustomPromptText] = useState("");

  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [confirmActionType, setConfirmActionType] = useState(null);

  const extractEmail = (senderString) => {
    const match = senderString.match(/<(.+?)>/);
    return match ? match[1] : senderString;
  };

  useEffect(() => {
    if (aiContext) {
      setEditableReply("");
    }
  }, [aiContext]);

  useEffect(() => {
    if (chatEndRef.current) {
      chatEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [assistantHistory]);

  const fetchEmails = async () => {
    try {
      const url = userEmail !== 'Guest' 
        ? `http://localhost:8000/api/emails/?email=${encodeURIComponent(userEmail)}`
        : 'http://localhost:8000/api/emails/';
      const response = await fetch(url, {
        cache: 'no-store'
      });
      const data = await response.json();
      setEmails(data);
      
      setMetrics({
        primary: data.filter(e => e.category === 'primary').length,
        promotions: data.filter(e => e.category === 'promotions').length,
        social: data.filter(e => e.category === 'social').length,
        updates: data.filter(e => e.category === 'updates').length,
        spam: data.filter(e => e.category === 'spam').length,
        high_priority: data.filter(e => e.priority === 'high').length
      });
    } catch (error) {
      console.error("Error fetching emails:", error);
    }
  };

  useEffect(() => {
    fetchEmails();
  }, [userEmail]);

  // Automatic background sync every 60 seconds
  useEffect(() => {
    if (userEmail === 'Guest') return;
    
    const interval = setInterval(async () => {
      try {
        const response = await fetch(`http://localhost:8000/api/emails/sync?email=${encodeURIComponent(userEmail)}`, {
          method: 'POST'
        });
        if (response.status === 401) {
          clearInterval(interval);
          alert("Your session has expired. Please log in again.");
          window.location.href = '/login';
          return;
        }
        const data = await response.json();
        if (data.status === 'success' && data.synced_count > 0) {
          fetchEmails(); // Refresh the list if new emails were found
        }
      } catch (error) {
        console.error("Auto-sync error:", error);
      }
    }, 60000); // Check for new emails every 1 minute

    return () => clearInterval(interval);
  }, [userEmail]);

  const handleSync = async () => {
    if (userEmail === 'Guest') return alert("Please log in first!");
    setIsSyncing(true);
    try {
      const response = await fetch(`http://localhost:8000/api/emails/sync?email=${encodeURIComponent(userEmail)}`, {
        method: 'POST'
      });
      if (response.status === 401) {
        alert("Your session has expired. Please log in again.");
        window.location.href = '/login';
        return;
      }
      const data = await response.json();
      if (data.status === 'success') {
        alert(`Synced ${data.synced_count} new emails successfully!`);
        fetchEmails();
      } else {
        alert("Sync failed: " + data.detail);
      }
    } catch (error) {
      console.error("Sync error:", error);
      alert("Failed to sync emails.");
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      fetchEmails();
      return;
    }
    setIsSearching(true);
    try {
      const response = await fetch('http://localhost:8000/api/emails/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: searchQuery })
      });
      const data = await response.json();
      setEmails(data.results || []);
    } catch (error) {
      console.error("Search error:", error);
      alert("Failed to search emails.");
    } finally {
      setIsSearching(false);
    }
  };

  const handleAssistantSubmit = async (e) => {
    e.preventDefault();
    if (!assistantQuery.trim()) return;

    const newHistory = [...assistantHistory, { role: 'user', content: assistantQuery }];
    setAssistantHistory(newHistory);
    setAssistantQuery('');
    setIsAssistantTyping(true);

    try {
      const response = await fetch('http://localhost:8000/api/emails/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: newHistory[newHistory.length - 1].content,
          message_id: selectedEmail ? selectedEmail.message_id : null,
          email: userEmail
        })
      });
      const data = await response.json();
      setAssistantHistory([...newHistory, { role: 'assistant', content: data.reply }]);
    } catch (error) {
      console.error("Assistant error:", error);
      setAssistantHistory([...newHistory, { role: 'assistant', content: "Sorry, I'm having trouble connecting right now." }]);
    } finally {
      setIsAssistantTyping(false);
    }
  };

  const handleCompose = () => {
    setSelectedEmail(null);
    setAiContext(null);
    setIsComposing(true);
    setReplyTo("");
    setReplySubject("");
    setEditableReply("");
  };

  const handleGenerateDraft = async () => {
    if (!replySubject.trim()) {
      return alert("Please enter a Subject first so the AI knows what to write about!");
    }
    
    setIsDrafting(true);
    try {
      const response = await fetch(`http://localhost:8000/api/emails/generate_draft`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject: replySubject })
      });
      const data = await response.json();
      if (response.ok) {
        setEditableReply(data.draft);
      } else {
        alert("Failed to generate draft: " + data.detail);
      }
    } catch (error) {
      console.error("Draft generation error:", error);
      alert("Failed to connect to AI service.");
    } finally {
      setIsDrafting(false);
    }
  };

  const handleSendNewEmail = async () => {
    if (!replyTo.trim() || !replySubject.trim() || !editableReply.trim()) {
      return alert("To, Subject, and Body cannot be empty!");
    }
    setConfirmActionType('new');
    setShowConfirmModal(true);
  };

  const executeSendNewEmail = async () => {
    setShowConfirmModal(false);
    setIsSendingReply(true);
    try {
      const response = await fetch(`http://localhost:8000/api/emails/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userEmail,
          to_email: replyTo,
          subject: replySubject,
          body: editableReply
        })
      });
      const data = await response.json();
      if (response.ok && data.status === 'success') {
        alert("🚀 New email sent successfully via Gmail!");
        setIsComposing(false);
      } else {
        alert("Failed to send email: " + data.detail);
      }
    } catch (error) {
      console.error("Send error:", error);
      alert("Failed to send email.");
    } finally {
      setIsSendingReply(false);
    }
  };

  const handleSendReply = async () => {
    if (!selectedEmail) return;
    if (!editableReply.trim()) return alert("Reply cannot be empty!");
    setConfirmActionType('reply');
    setShowConfirmModal(true);
  };

  const executeSendReply = async () => {
    setShowConfirmModal(false);
    setIsSendingReply(true);
    try {
      const response = await fetch(`http://localhost:8000/api/emails/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: userEmail,
          message_id: selectedEmail.message_id,
          reply_text: editableReply,
          to_email: replyTo,
          subject: replySubject
        })
      });
      const data = await response.json();
      if (response.ok && data.status === 'success') {
        alert("🚀 Reply sent successfully via Gmail!");
      } else {
        alert("Failed to send reply: " + data.detail);
      }
    } catch (error) {
      console.error("Send error:", error);
      alert("Failed to send email.");
    } finally {
      setIsSendingReply(false);
    }
  };

  const handleGenerateQuickReply = async (strategy) => {
    if (!selectedEmail) return;
    setIsDrafting(true);
    try {
      const response = await fetch(`http://localhost:8000/api/emails/generate_draft`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message_id: selectedEmail.message_id,
          strategy: strategy,
          executive_email: userEmail
        })
      });
      const data = await response.json();
      if (response.ok && data.draft) {
        setEditableReply(data.draft);
      } else {
        alert("Failed to generate draft: " + data.detail);
      }
    } catch (error) {
      console.error("Draft generation error:", error);
      alert("Failed to connect to AI service.");
    } finally {
      setIsDrafting(false);
    }
  };

  const tabs = [
    { id: 'primary', label: 'Primary' },
    { id: 'promotions', label: 'Promotions' },
    { id: 'social', label: 'Social' },
    { id: 'updates', label: 'Updates' },
    { id: 'spam', label: 'Spam' },
  ];

  const standardTabs = ['promotions', 'social', 'updates', 'spam'];
  const displayedEmails = searchQuery.trim() ? emails : emails.filter(e => {
    if (activeTab === 'primary') {
      return !standardTabs.includes(e.category);
    }
    return e.category === activeTab;
  });

  return (
    <div className="dashboard-container" style={{ display: 'flex', flexDirection: 'column' }}>
      <header className="dashboard-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', position: 'relative' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <h1 className="dashboard-title" style={{ margin: 0 }}>
            {userEmail !== 'Guest' ? `Welcome, ${displayName}` : 'Executive AI Email Copilot'}
          </h1>
          
          {/* Account Switcher */}
          <div style={{ position: 'relative' }} ref={accountSwitcherRef}>
            <button 
              onClick={() => setShowAccountSwitcher(!showAccountSwitcher)}
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'white', border: '1px solid #cbd5e1', padding: '0.375rem 0.75rem', borderRadius: '20px', cursor: 'pointer', fontSize: '0.875rem', color: '#334155', fontWeight: 500 }}
            >
              <User size={16} />
              {userEmail !== 'Guest' ? userEmail : 'Select Account'}
              <ChevronDown size={16} style={{ color: '#94a3b8' }} />
            </button>
            
            {showAccountSwitcher && (
              <div style={{ position: 'absolute', top: '100%', left: 0, marginTop: '0.5rem', background: 'white', border: '1px solid #cbd5e1', borderRadius: '8px', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', zIndex: 100, width: '250px', overflow: 'hidden' }}>
                <div style={{ padding: '0.5rem 1rem', borderBottom: '1px solid #f1f5f9', fontSize: '0.75rem', color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>
                  Switch Account
                </div>
                {savedAccounts.length > 0 ? (
                  savedAccounts.map(account => (
                    <button 
                      key={account}
                      onClick={() => {
                        setShowAccountSwitcher(false);
                        window.location.href = `/dashboard?email=${encodeURIComponent(account)}`;
                      }}
                      style={{ display: 'block', width: '100%', textAlign: 'left', padding: '0.75rem 1rem', background: account === userEmail ? '#f8fafc' : 'white', border: 'none', borderBottom: '1px solid #f1f5f9', cursor: 'pointer', fontSize: '0.875rem', color: account === userEmail ? 'var(--primary-color)' : '#334155', fontWeight: account === userEmail ? 600 : 400 }}
                    >
                      {account}
                    </button>
                  ))
                ) : (
                  <div style={{ padding: '0.75rem 1rem', fontSize: '0.875rem', color: '#94a3b8' }}>No saved accounts.</div>
                )}
                <button 
                  onClick={() => {
                    setShowAccountSwitcher(false);
                    window.location.href = '/login';
                  }}
                  style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', width: '100%', textAlign: 'left', padding: '0.75rem 1rem', background: '#f8fafc', border: 'none', cursor: 'pointer', fontSize: '0.875rem', color: '#3b82f6', fontWeight: 500 }}
                >
                  <span style={{ fontSize: '1.1rem' }}>+</span> Add new account
                </button>
              </div>
            )}
          </div>
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', flex: 1, maxWidth: '350px', backgroundColor: '#f1f5f9', borderRadius: '9999px', padding: '0.25rem 0.5rem', border: '1px solid transparent', transition: 'border-color 0.2s', boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.05)' }} 
             onFocus={(e) => e.currentTarget.style.borderColor = 'var(--primary-color)'}
             onBlur={(e) => e.currentTarget.style.borderColor = 'transparent'}>
          <Search size={18} style={{ color: '#64748b', marginLeft: '0.75rem' }} />
          <input 
            type="text" 
            placeholder="Search emails or ask AI (e.g. 'Show me invoices from last week')" 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            autoComplete="off"
            spellCheck="false"
            style={{ flex: 1, padding: '0.6rem 0.75rem', border: 'none', backgroundColor: 'transparent', outline: 'none', fontSize: '0.95rem', color: '#1e293b' }}
          />
          {isSearching && <Loader2 className="spin-animation" size={16} style={{ color: 'var(--primary-color)', marginRight: '0.75rem' }} />}
        </div>

        <button 
          onClick={() => window.location.href = '/login'}
          className="btn-ai flex items-center justify-center" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center',  backgroundColor: 'var(--danger-color)', padding: '0.5rem 1rem', margin: 0 }}
        >
          Logout
        </button>
      </header>

      {/* Categories Tabs */}
      <div style={{ display: showEmailList ? 'flex' : 'none', gap: '0.5rem', padding: '0 2rem', marginBottom: '1rem' }}>
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => { setActiveTab(tab.id); setSearchQuery(''); fetchEmails(); }}
            style={{
              padding: '0.5rem 1.5rem',
              border: 'none',
              backgroundColor: activeTab === tab.id ? 'var(--primary-color)' : '#e5e7eb',
              color: activeTab === tab.id ? 'white' : '#374151',
              borderRadius: '20px',
              cursor: 'pointer',
              fontWeight: activeTab === tab.id ? 'bold' : 'normal',
              transition: 'all 0.2s'
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Main Content Layout */}
      <div className="layout-main" style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* Email Inbox List */}
        <div className="inbox-panel" style={{ 
          width: showEmailList ? '350px' : '64px', 
          minWidth: showEmailList ? '350px' : '64px', 
          transition: 'width 0.3s cubic-bezier(0.4, 0, 0.2, 1), min-width 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
          overflowY: 'hidden',
          overflowX: 'hidden',
          borderRight: '1px solid var(--border-color)',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: 'white',
          zIndex: 10
        }}>
          <div style={{ display: 'flex', justifyContent: showEmailList ? 'space-between' : 'center', alignItems: 'center', height: '60px', padding: showEmailList ? '0 1rem' : '0', borderBottom: '1px solid var(--border-color)' }}>
            <div style={{ display: 'flex', alignItems: 'center', opacity: showEmailList ? 1 : 0, transition: 'opacity 0.2s ease-in-out', width: showEmailList ? '100%' : '0px', overflow: 'hidden', whiteSpace: 'nowrap' }}>
              <h2 className="panel-title" style={{ margin: 0, border: 'none', padding: 0, fontSize: '1.125rem' }}>
                {searchQuery ? 'Search Results' : activeTab.charAt(0).toUpperCase() + activeTab.slice(1)}
              </h2>
            </div>
            <button 
              onClick={() => setShowEmailList(!showEmailList)} 
              title={showEmailList ? "Collapse Inbox" : "Expand Inbox"}
              className="btn-ai"
              style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#4b5563', padding: '0.5rem', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: 0 }}
            >
              <Menu size={20} />
            </button>
          </div>
          
          <div style={{ flex: 1, overflowY: 'auto', display: showEmailList ? 'block' : 'none' }}>
            <div style={{ padding: '1rem' }}>
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
              <button 
                onClick={handleCompose} 
                className="btn-ai flex items-center justify-center" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center',  margin: 0, padding: '0.25rem 0.75rem', fontSize: '0.875rem', backgroundColor: '#10b981', flex: 1 }}
              >
                <><PenSquare size={16} /> <span style={{marginLeft: '0.25rem'}}>Compose</span></>
              </button>
              <button 
                onClick={handleSync} 
                disabled={isSyncing}
                className="btn-ai flex items-center justify-center" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center',  margin: 0, padding: '0.25rem 0.75rem', fontSize: '0.875rem', flex: 1 }}
              >
                {isSyncing ? <><Loader2 className="spin-animation" size={16} /> <span style={{marginLeft: '0.25rem'}}>Syncing...</span></> : <><RefreshCw size={16} /> <span style={{marginLeft: '0.25rem'}}>Sync Gmail</span></>}
              </button>
            </div>
          
          {displayedEmails.length === 0 ? (
            <div style={{ color: '#9ca3af', textAlign: 'center', marginTop: '2rem' }}>No emails found.</div>
          ) : (
            displayedEmails.map(email => (
              <div 
                key={email.id}
                className="email-item"
                style={{ 
                  backgroundColor: email.priority === 'high' ? 'var(--danger-light)' : email.priority === 'medium' ? '#fef3c7' : '#f0fdf4',
                  borderLeftColor: email.priority === 'high' ? 'var(--danger-color)' : email.priority === 'medium' ? 'var(--warning-color)' : 'var(--success-color)'
                }}
                onClick={() => {
                  setIsComposing(false);
                  setSelectedEmail(email);
                  setReplyTo(extractEmail(email.sender));
                  setReplySubject(email.subject.toLowerCase().startsWith('re:') ? email.subject : `Re: ${email.subject}`);
                  setShowAIPanel(false); // Reset AI panel when selecting a new email
                  setShowCustomPrompt(false);
                  setCustomPromptText("");
                  setAiContext({
                    summary: email.summary,
                    suggestedReply: email.suggested_reply || "No reply generated.",
                    sentiment: email.sentiment || "Neutral",
                    suggestedAction: email.suggested_action || "None",
                    followUpReminder: email.follow_up_reminder || "None",
                    isSpam: email.is_spam
                  });
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div className="email-item-subject" style={{ fontWeight: 'bold' }}>{email.subject}</div>
                  {email.priority === 'high' && <span style={{ fontSize: '0.75rem', backgroundColor: 'var(--danger-color)', color: 'white', padding: '0.1rem 0.4rem', borderRadius: '12px' }}>High</span>}
                </div>
                <div className="email-item-sender" style={{ fontSize: '0.875rem', color: '#6b7280' }}>{email.sender}</div>
                {email.suggested_action && email.suggested_action !== 'No action needed' && (
                  <div style={{ fontSize: '0.75rem', color: 'var(--primary-color)', marginTop: '0.25rem' }}><><Zap size={14} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: '4px' }} />Action: </>{email.suggested_action}</div>
                )}
              </div>
            ))
          )}
            </div>
          </div>
        </div>

        {/* Selected Email View & AI Tooling */}
        <div className="view-container" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', padding: '1rem' }}>
          {isComposing ? (
            <div className="ai-panel" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
                <h3 className="ai-panel-title" style={{ margin: 0 }}><PenSquare size={16} style={{ display: 'inline', verticalAlign: 'text-bottom' }}/> Compose New Email</h3>
              </div>
              <div className="ai-section" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontSize: '0.875rem', fontWeight: 500, minWidth: '60px' }}>To:</span>
                  <input 
                    type="email"
                    value={replyTo}
                    onChange={(e) => setReplyTo(e.target.value)}
                    style={{ flex: 1, padding: '0.375rem', borderRadius: '4px', border: '1px solid var(--border-color)', fontSize: '0.875rem' }}
                  />
                </div>
                
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span style={{ fontSize: '0.875rem', fontWeight: 500, minWidth: '60px' }}>Subject:</span>
                  <input 
                    type="text"
                    value={replySubject}
                    onChange={(e) => setReplySubject(e.target.value)}
                    style={{ flex: 1, padding: '0.375rem', borderRadius: '4px', border: '1px solid var(--border-color)', fontSize: '0.875rem' }}
                  />
                  <button 
                    onClick={handleGenerateDraft}
                    disabled={isDrafting}
                    className="btn-ai flex items-center justify-center" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center',  margin: 0, padding: '0.375rem 0.75rem', fontSize: '0.875rem', backgroundColor: 'var(--accent-color)' }}
                  >
                    {isDrafting ? <><Loader2 className="spin-animation" size={16} /> <span style={{marginLeft: '0.25rem'}}>Drafting...</span></> : <><Sparkles size={16} /> <span style={{marginLeft: '0.25rem'}}>Draft with AI</span></>}
                  </button>
                </div>

                <textarea 
                  className="ai-textarea"
                  style={{ flex: 1, minHeight: '300px', marginTop: '0.5rem' }}
                  value={editableReply}
                  onChange={(e) => setEditableReply(e.target.value)}
                  placeholder="Type your message here..."
                />
                <button 
                  onClick={handleSendNewEmail}
                  disabled={isSendingReply}
                  className="btn-ai flex items-center justify-center" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center',  marginTop: '0.5rem', width: '100%', backgroundColor: 'var(--primary-color)' }}
                >
                  {isSendingReply ? <><Loader2 className="spin-animation" size={16} /> <span style={{marginLeft: '0.25rem'}}>Sending...</span></> : <><Send size={16} /> <span style={{marginLeft: '0.25rem'}}>Send New Email</span></>}
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Email Body */}
              <div className="email-view" style={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative', overflow: 'hidden' }}>
                {selectedEmail ? (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
                        <h2 className="email-view-subject" style={{ fontSize: '1.5rem', margin: 0 }}>{selectedEmail.subject}</h2>
                      </div>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button onClick={() => setShowAIPanel(!showAIPanel)} className="btn-ai flex items-center justify-center" title="AI Summary & Smart Reply" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: showAIPanel ? 'var(--primary-color)' : '#d1d5db', color: showAIPanel ? 'white' : '#4b5563', padding: '0.5rem 1rem', borderRadius: '20px', margin: 0, gap: '0.5rem' }}>
                          <Sparkles size={16} /> <span style={{marginLeft: '0.25rem'}}>AI</span>
                        </button>
                        <button onClick={() => setShowGuide(!showGuide)} className="btn-ai flex items-center justify-center" title="Guide Assistant" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center',  backgroundColor: 'var(--accent-color)', padding: '0.5rem', borderRadius: '50%', margin: 0 }}>
                          <Bot size={16} />
                        </button>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '1rem', color: '#4b5563', marginBottom: '1rem', fontSize: '0.9rem' }}>
                      <div className="email-view-sender">From: {selectedEmail.sender}</div>
                      <div className="email-view-receiver">To: {userEmail !== 'Guest' ? userEmail : 'Unknown'}</div>
                    </div>
                    
                    {/* AI Insights Bar */}
                    {aiContext && (
                      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1rem', padding: '0.5rem', backgroundColor: '#f3f4f6', borderRadius: '8px' }}>
                        <span style={{ fontSize: '0.75rem', padding: '0.25rem 0.5rem', backgroundColor: 'white', borderRadius: '4px', border: '1px solid #d1d5db' }}>
                          <><Smile size={14} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: '4px' }} />Sentiment: </><strong>{aiContext.sentiment}</strong>
                        </span>
                        <span style={{ fontSize: '0.75rem', padding: '0.25rem 0.5rem', backgroundColor: 'white', borderRadius: '4px', border: '1px solid #d1d5db' }}>
                          <><Zap size={14} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: '4px' }} />Action: </><strong>{aiContext.suggestedAction}</strong>
                        </span>
                        <span style={{ fontSize: '0.75rem', padding: '0.25rem 0.5rem', backgroundColor: 'white', borderRadius: '4px', border: '1px solid #d1d5db' }}>
                          <><Clock size={14} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: '4px' }} />Follow-up: </><strong>{aiContext.followUpReminder}</strong>
                        </span>
                      </div>
                    )}

                    <div className="email-view-body" style={{ whiteSpace: 'pre-wrap', flex: 1, overflowY: 'auto', backgroundColor: 'white', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border-color)' }}>
                      {selectedEmail.body}
                    </div>

                    {/* AI Context / Reply Panel */}
                    {aiContext && showAIPanel && (
                      <div className="ai-panel" style={{ 
                        position: 'absolute',
                        top: '1rem',
                        right: '1rem',
                        width: '450px',
                        backgroundColor: 'rgba(255, 255, 255, 0.95)',
                        backdropFilter: 'blur(12px)',
                        borderRadius: '16px',
                        border: '1px solid rgba(226, 232, 240, 0.8)',
                        boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.15), 0 0 15px rgba(0,0,0,0.05)',
                        zIndex: 50,
                        padding: '1.5rem',
                        animation: 'slideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1)' 
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                          <h4 style={{ margin: 0, fontSize: '1rem', color: 'var(--primary-color)' }}><><Sparkles size={16} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: '8px' }} />AI Summary</></h4>
                          <button onClick={() => setShowAIPanel(false)} style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#6b7280' }}>×</button>
                        </div>
                        <p style={{ margin: '0 0 1rem 0', fontSize: '0.875rem', color: '#4b5563' }}>{aiContext.summary}</p>
                        
                        <h4 style={{ margin: '0 0 0.5rem 0', fontSize: '1rem', color: 'var(--primary-color)' }}><><PenSquare size={16} style={{ display: 'inline', verticalAlign: 'text-bottom', marginRight: '8px' }} />Smart Reply</></h4>
                        
                        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem' }}>
                          <button onClick={() => handleGenerateQuickReply('accept')} disabled={isDrafting} style={{ flex: 1, padding: '0.375rem 0', borderRadius: '6px', border: '1px solid var(--primary-color)', backgroundColor: '#eff6ff', color: 'var(--primary-color)', cursor: 'pointer', fontSize: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.25rem', fontWeight: 500, transition: 'all 0.2s' }}>
                            <ThumbsUp size={14} /> Interested
                          </button>
                          <button onClick={() => handleGenerateQuickReply('decline')} disabled={isDrafting} style={{ flex: 1, padding: '0.375rem 0', borderRadius: '6px', border: '1px solid var(--danger-color)', backgroundColor: 'var(--danger-light)', color: 'var(--danger-color)', cursor: 'pointer', fontSize: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.25rem', fontWeight: 500, transition: 'all 0.2s' }}>
                            <ThumbsDown size={14} /> Reject
                          </button>
                          <button onClick={() => handleGenerateQuickReply('ask_details')} disabled={isDrafting} style={{ flex: 1, padding: '0.375rem 0', borderRadius: '6px', border: '1px solid var(--warning-color)', backgroundColor: '#fef3c7', color: '#d97706', cursor: 'pointer', fontSize: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.25rem', fontWeight: 500, transition: 'all 0.2s' }}>
                            <HelpCircle size={14} /> Details
                          </button>
                          <button onClick={() => {
                            setShowCustomPrompt(!showCustomPrompt);
                          }} disabled={isDrafting} style={{ flex: 1, padding: '0.375rem 0', borderRadius: '6px', border: '1px solid #6b7280', backgroundColor: showCustomPrompt ? '#e5e7eb' : '#f3f4f6', color: '#4b5563', cursor: 'pointer', fontSize: '0.8rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.25rem', fontWeight: 500, transition: 'all 0.2s' }}>
                            <FileText size={14} /> Custom
                          </button>
                        </div>
                        
                        {showCustomPrompt && (
                          <div style={{ display: 'flex', alignItems: 'center', marginBottom: '1rem', animation: 'fadeIn 0.2s ease-in-out', backgroundColor: 'white', borderRadius: '24px', border: '1px solid #cbd5e1', padding: '0.25rem 0.25rem 0.25rem 1rem', transition: 'border-color 0.2s', boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.05)' }}
                               onFocus={(e) => e.currentTarget.style.borderColor = 'var(--primary-color)'}
                               onBlur={(e) => e.currentTarget.style.borderColor = '#cbd5e1'}>
                            <input 
                              type="text" 
                              value={customPromptText} 
                              onChange={(e) => setCustomPromptText(e.target.value)} 
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' && customPromptText.trim()) {
                                  handleGenerateQuickReply(customPromptText);
                                }
                              }}
                              placeholder="Write your intent here" 
                              style={{ flex: 1, border: 'none', backgroundColor: 'transparent', outline: 'none', fontSize: '0.875rem', color: '#1e293b' }} 
                            />
                            <button 
                              onClick={() => {
                                if (customPromptText.trim()) handleGenerateQuickReply(customPromptText);
                              }}
                              disabled={isDrafting || !customPromptText.trim()}
                              style={{ margin: 0, padding: '0.5rem', borderRadius: '50%', backgroundColor: customPromptText.trim() ? 'var(--primary-color)' : '#e2e8f0', color: customPromptText.trim() ? 'white' : '#94a3b8', border: 'none', cursor: customPromptText.trim() ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' }}
                              title="Generate Draft"
                            >
                              <Send size={16} style={{ marginLeft: '1px' }} />
                            </button>
                          </div>
                        )}

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                          <span style={{ fontSize: '0.75rem', fontWeight: 500 }}>To:</span>
                          <input type="email" value={replyTo} onChange={(e) => setReplyTo(e.target.value)} style={{ flex: 1, padding: '0.25rem', borderRadius: '4px', border: '1px solid #d1d5db', fontSize: '0.75rem' }} />
                        </div>
                        {isDrafting ? (
                          <div style={{ width: '100%', minHeight: '120px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px dashed #d1d5db', borderRadius: '6px', backgroundColor: '#f9fafb', color: '#6b7280', marginTop: '0.5rem' }}>
                            <Loader2 className="spin-animation" size={20} style={{ marginRight: '0.5rem' }} /> Generating professional draft...
                          </div>
                        ) : (
                          <textarea 
                            className="ai-textarea"
                            style={{ width: '100%', minHeight: '120px', fontSize: '0.875rem', padding: '0.75rem', marginTop: '0.5rem', borderRadius: '6px', border: '1px solid #d1d5db' }}
                            value={editableReply}
                            onChange={(e) => setEditableReply(e.target.value)}
                            placeholder="Select a reply strategy above, or type your own message..."
                          />
                        )}
                        <button 
                          onClick={handleSendReply}
                          disabled={isSendingReply}
                          className="btn-ai flex items-center justify-center" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center',  marginTop: '0.5rem', width: '100%', backgroundColor: 'var(--primary-color)' }}
                        >
                          {isSendingReply ? <><Loader2 className="spin-animation" size={16} /> <span style={{marginLeft: '0.25rem'}}>Sending...</span></> : <><Send size={16} /> <span style={{marginLeft: '0.25rem'}}>Send Reply via Gmail</span></>}
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="empty-state" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9ca3af' }}>
                    Select an email to view or click Compose
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Guide Assistant Sidebar */}
        {showGuide && (
          <div style={{ width: '400px', backgroundColor: '#ffffff', border: '1px solid var(--border-color)', borderRadius: '12px', overflow: 'hidden', display: 'flex', flexDirection: 'column', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e5e7eb', backgroundColor: '#ffffff', color: '#111827', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', display: 'flex', alignItems: 'center', fontWeight: 600 }}><Bot size={18} style={{ color: 'var(--primary-color)', marginRight: '10px' }} />Guide Assistant</h3>
              <button onClick={() => setShowGuide(false)} style={{ background: 'none', border: 'none', color: '#9ca3af', cursor: 'pointer', fontSize: '1.25rem', display: 'flex', alignItems: 'center', padding: '4px', transition: 'color 0.2s' }} onMouseOver={(e)=>e.target.style.color='#4b5563'} onMouseOut={(e)=>e.target.style.color='#9ca3af'}>×</button>
            </div>
            
            <div style={{ flex: 1, padding: '1.5rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {assistantHistory.length === 0 && (
                <div style={{ textAlign: 'center', marginTop: '3rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem' }}>
                  <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
                    <Bot size={24} />
                  </div>
                  <div>
                    <h4 style={{ margin: '0 0 0.5rem 0', color: '#334155', fontSize: '1rem', fontWeight: 600 }}>How can I help?</h4>
                    <p style={{ margin: 0, color: '#94a3b8', fontSize: '0.9rem', lineHeight: '1.5' }}>Ask me to summarize this thread, draft a reply, or find context in your inbox.</p>
                  </div>
                </div>
              )}
              {assistantHistory.map((msg, idx) => (
                <div key={idx} style={{ 
                  alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start', 
                  backgroundColor: msg.role === 'user' ? 'var(--primary-color)' : 'white', 
                  color: msg.role === 'user' ? 'white' : '#1e2937', 
                  border: msg.role === 'user' ? 'none' : '1px solid #e2e8f0',
                  boxShadow: msg.role === 'user' ? '0 4px 6px -1px rgba(59,130,246,0.2)' : '0 1px 3px rgba(0,0,0,0.05)',
                  padding: '0.75rem 1rem', 
                  borderRadius: msg.role === 'user' ? '16px 16px 4px 16px' : '16px 16px 16px 4px', 
                  maxWidth: '85%', 
                  fontSize: '0.9rem',
                  lineHeight: '1.5',
                  wordBreak: 'break-word',
                  whiteSpace: 'pre-wrap'
                }}>
                  {msg.content}
                </div>
              ))}
              {isAssistantTyping && (
                <div style={{ alignSelf: 'flex-start', backgroundColor: '#f3f4f6', color: '#1f2937', padding: '0.5rem 0.75rem', borderRadius: '12px', fontSize: '0.875rem' }}>
                  <span className="typing-dot">.</span><span className="typing-dot">.</span><span className="typing-dot">.</span>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            <form onSubmit={handleAssistantSubmit} style={{ padding: '1.25rem 1.5rem', borderTop: '1px solid #e5e7eb', backgroundColor: '#ffffff', display: 'flex', gap: '0.75rem' }}>
              <input 
                type="text" 
                value={assistantQuery}
                onChange={(e) => setAssistantQuery(e.target.value)}
                placeholder="Ask Guide..." 
                style={{ flex: 1, padding: '0.75rem 1rem', borderRadius: '24px', border: '1px solid #cbd5e1', fontSize: '0.9rem', outline: 'none' }}
                onFocus={(e) => e.target.style.borderColor = 'var(--primary-color)'}
                onBlur={(e) => e.target.style.borderColor = '#cbd5e1'}
              />
              <button type="submit" disabled={isAssistantTyping || !assistantQuery.trim()} style={{ backgroundColor: assistantQuery.trim() ? 'var(--primary-color)' : '#94a3b8', color: 'white', border: 'none', borderRadius: '50%', width: '40px', height: '40px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: assistantQuery.trim() ? 'pointer' : 'default', transition: 'background-color 0.2s' }}>
                <Send size={16} style={{ marginLeft: '2px' }} />
              </button>
            </form>
          </div>
        )}

      </div>

      {/* Professional Confirmation Modal */}
      {showConfirmModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0, 0, 0, 0.4)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, animation: 'fadeIn 0.2s ease-in-out' }}>
          <div style={{ backgroundColor: 'white', borderRadius: '12px', width: '400px', padding: '2rem', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)', display: 'flex', flexDirection: 'column', gap: '1.5rem', animation: 'slideIn 0.3s cubic-bezier(0.16, 1, 0.3, 1)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: '#eff6ff', color: 'var(--primary-color)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Send size={24} style={{ marginLeft: '2px' }} />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.125rem', color: '#1e293b' }}>Confirm Send</h3>
                <p style={{ margin: 0, fontSize: '0.875rem', color: '#64748b', marginTop: '0.25rem' }}>Are you sure you want to send this email via Gmail?</p>
              </div>
            </div>
            
            <div style={{ padding: '1rem', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '0.875rem', color: '#334155' }}>
              <strong>To:</strong> {confirmActionType === 'new' ? replyTo : (selectedEmail ? extractEmail(selectedEmail.sender) : '')} <br/>
              <strong>Subject:</strong> {replySubject || (selectedEmail ? `Re: ${selectedEmail.subject}` : '')}
            </div>

            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
              <button 
                onClick={() => setShowConfirmModal(false)}
                style={{ padding: '0.625rem 1.25rem', borderRadius: '6px', border: '1px solid #cbd5e1', backgroundColor: 'white', color: '#475569', fontWeight: 500, cursor: 'pointer', transition: 'all 0.2s' }}
                onMouseOver={(e) => e.target.style.backgroundColor = '#f1f5f9'}
                onMouseOut={(e) => e.target.style.backgroundColor = 'white'}
              >
                Cancel
              </button>
              <button 
                onClick={() => confirmActionType === 'new' ? executeSendNewEmail() : executeSendReply()}
                style={{ padding: '0.625rem 1.25rem', borderRadius: '6px', border: 'none', backgroundColor: 'var(--primary-color)', color: 'white', fontWeight: 500, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem', transition: 'all 0.2s' }}
                onMouseOver={(e) => e.target.style.backgroundColor = 'var(--primary-hover)'}
                onMouseOut={(e) => e.target.style.backgroundColor = 'var(--primary-color)'}
              >
                <Send size={16} /> Send Email
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
