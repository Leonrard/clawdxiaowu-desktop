import React, { useState } from 'react';

const API_BASE = 'https://crawdxiaowu.com/api';

const getAuthHeaders = () => {
  const token = localStorage.getItem('authToken');
  return token ? { 'Authorization': `Bearer ${token}` } : {};
};

function MessageSearch({ onBack, onSelectMessage }) {
  const [keyword, setKeyword] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const handleSearch = async () => {
    if (!keyword.trim() || keyword.trim().length < 2) {
      alert('请输入至少2个字符');
      return;
    }

    setLoading(true);
    setSearched(true);

    try {
      const res = await fetch(
        `${API_BASE}/messages/search?keyword=${encodeURIComponent(keyword)}`,
        { headers: { ...getAuthHeaders() } }
      );
      const data = await res.json();
      
      if (data.success) {
        setResults(data.results || []);
      } else {
        setResults([]);
      }
    } catch (error) {
      console.error('搜索失败:', error);
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  const formatTime = (date) => {
    if (!date) return '';
    const d = new Date(date);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today.getTime() - 86400000);
    const msgDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    
    const timeStr = `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
    
    if (msgDate.getTime() === today.getTime()) {
      return `今天 ${timeStr}`;
    } else if (msgDate.getTime() === yesterday.getTime()) {
      return `昨天 ${timeStr}`;
    } else {
      return `${d.getMonth() + 1}月${d.getDate()}日 ${timeStr}`;
    }
  };

  const highlightKeyword = (text, kw) => {
    if (!kw || !text) return text;
    const regex = new RegExp(`(${kw})`, 'gi');
    const parts = text.split(regex);
    return parts.map((part, i) => 
      regex.test(part) ? <mark key={i} style={{ backgroundColor: '#fbbf24', padding: '0 2px' }}>{part}</mark> : part
    );
  };

  return (
    <div style={{ 
      padding: '20px', 
      maxWidth: '800px', 
      margin: '0 auto',
      height: '100%',
      overflow: 'auto'
    }}>
      {/* 搜索头部 */}
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        gap: '10px',
        marginBottom: '20px'
      }}>
        <button
          onClick={onBack}
          style={{
            padding: '8px 16px',
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border)',
            borderRadius: '8px',
            color: 'var(--text-primary)',
            cursor: 'pointer'
          }}
        >
          ← 返回
        </button>
        <h2 style={{ margin: 0, color: 'var(--text-primary)' }}>🔍 消息搜索</h2>
      </div>

      {/* 搜索输入框 */}
      <div style={{ 
        display: 'flex', 
        gap: '10px', 
        marginBottom: '20px' 
      }}>
        <input
          type="text"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="输入关键词搜索聊天记录..."
          style={{
            flex: 1,
            padding: '12px 16px',
            fontSize: '16px',
            border: '1px solid var(--border)',
            borderRadius: '8px',
            background: 'var(--bg-secondary)',
            color: 'var(--text-primary)',
            outline: 'none'
          }}
        />
        <button
          onClick={handleSearch}
          disabled={loading}
          style={{
            padding: '12px 24px',
            fontSize: '16px',
            background: 'var(--primary)',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            cursor: loading ? 'not-allowed' : 'pointer',
            opacity: loading ? 0.7 : 1
          }}
        >
          {loading ? '搜索中...' : '搜索'}
        </button>
      </div>

      {/* 搜索结果 */}
      {searched && (
        <div>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '15px' }}>
            找到 {results.length} 条相关记录
          </p>

          {results.length === 0 ? (
            <div style={{ 
              textAlign: 'center', 
              padding: '40px',
              color: 'var(--text-secondary)'
            }}>
              没有找到相关消息
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {results.map((result) => (
                <div
                  key={result._id}
                  onClick={() => onSelectMessage && onSelectMessage({
                    taskId: result.taskId,
                    messageId: result._id,
                    content: result.content,
                    keyword: keyword
                  })}
                  style={{
                    padding: '16px',
                    background: 'var(--bg-secondary)',
                    borderRadius: '12px',
                    border: '1px solid var(--border)',
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = 'var(--primary)';
                    e.currentTarget.style.transform = 'translateY(-2px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'var(--border)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                >
                  {/* 任务标题 */}
                  <div style={{ 
                    fontSize: '14px', 
                    color: 'var(--primary)',
                    marginBottom: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}>
                    <span>📋</span>
                    <span>{result.taskTitle}</span>
                    <span style={{ color: 'var(--text-secondary)', marginLeft: 'auto' }}>
                      {formatTime(result.createdAt)}
                    </span>
                  </div>
                  
                  {/* 消息内容 */}
                  <div style={{ 
                    fontSize: '15px', 
                    color: 'var(--text-primary)',
                    lineHeight: '1.6'
                  }}>
                    {result.role === 'user' ? (
                      <span style={{ fontWeight: 'bold', marginRight: '8px' }}>👤 用户:</span>
                    ) : (
                      <span style={{ fontWeight: 'bold', marginRight: '8px' }}>🤖 助手:</span>
                    )}
                    {highlightKeyword(result.snippet || result.content, keyword)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 初始提示 */}
      {!searched && (
        <div style={{ 
          textAlign: 'center', 
          padding: '60px 20px',
          color: 'var(--text-secondary)'
        }}>
          <div style={{ fontSize: '48px', marginBottom: '20px' }}>🔍</div>
          <p>输入关键词搜索历史聊天记录</p>
          <p style={{ fontSize: '14px', marginTop: '10px' }}>
            支持搜索任务标题和消息内容
          </p>
        </div>
      )}
    </div>
  );
}

export default MessageSearch;
