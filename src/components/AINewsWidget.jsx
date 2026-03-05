// AI新闻展示组件
import React, { useState, useEffect } from 'react';
import './AINewsWidget.css';

const API_BASE = 'https://crawdxiaowu.com/api';

const getAuthHeaders = () => {
  const token = localStorage.getItem('authToken');
  return token ? { 'Authorization': `Bearer ${token}` } : {};
};

function AINewsWidget({ compact = false }) {
  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchNews();
  }, []);

  const fetchNews = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_BASE}/ai-news`, {
        headers: { ...getAuthHeaders() }
      });
      const data = await res.json();
      
      if (data.success && data.news && data.news.length > 0) {
        // 获取最新的新闻（第一条是最新日期）
        const latestDate = data.news[0];
        setNews(latestDate.news || []);
      }
    } catch (err) {
      console.error('获取AI新闻失败:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="ainews-loading">加载中...</div>;
  }

  if (error) {
    return <div className="ainews-error">加载失败: {error}</div>;
  }

  if (!news || news.length === 0) {
    return (
      <div className="ainews-widget">
        <div className="ainews-header">
          <span className="ainews-icon">🤖</span>
          <span className="ainews-title">AI 资讯</span>
        </div>
        <div className="ainews-empty">暂无新闻</div>
      </div>
    );
  }

  if (compact) {
    // 简洁模式：只显示标题列表
    return (
      <div className="ainews-widget ainws-compact">
        <div className="ainews-header">
          <span className="ainews-icon">🤖</span>
          <span className="ainews-title">AI 资讯</span>
          <span className="ainews-count">{news.length}</span>
        </div>
        <div className="ainews-list">
          {news.slice(0, 5).map((item, idx) => (
            <a 
              key={idx} 
              href={item.url} 
              target="_blank" 
              rel="noopener noreferrer"
              className="ainews-item"
            >
              <span className="ainews-item-title">{item.title}</span>
            </a>
          ))}
          {news.length > 5 && (
            <div className="ainews-more">更多 {news.length - 5} 条...</div>
          )}
        </div>
      </div>
    );
  }

  // 完整模式
  return (
    <div className="ainews-widget">
      <div className="ainews-header">
        <span className="ainews-icon">🤖</span>
        <span className="ainews-title">AI 资讯</span>
        <span className="ainews-count">{news.length} 条</span>
      </div>
      <div className="ainews-list">
        {news.map((item, idx) => (
          <a 
            key={idx} 
            href={item.url} 
            target="_blank" 
            rel="noopener noreferrer"
            className="ainews-item"
          >
            {item.image && (
              <img src={item.image} alt="" className="ainews-item-img" />
            )}
            <div className="ainews-item-content">
              <div className="ainews-item-title">{item.title}</div>
              <div className="ainews-item-desc">
                {item.content && item.content.slice(0, 100)}...
              </div>
              <div className="ainews-item-meta">
                {item.source && <span className="ainews-source">{item.source}</span>}
              </div>
            </div>
          </a>
        ))}
      </div>
    </div>
  );
}

export default AINewsWidget;
