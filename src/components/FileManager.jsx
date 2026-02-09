import React, { useState, useEffect } from 'react';

const API_BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ? 'http://localhost:5000/api'
  : `${window.location.protocol}//${window.location.hostname}:5000/api`;

function FileManager({ onBack }) {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const fetchFiles = async () => {
    try {
      const res = await fetch(`${API_BASE}/files`);
      const data = await res.json();
      if (data.success) {
        setFiles(data.files);
      }
    } catch (error) {
      console.error('获取文件列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFiles();
  }, []);

  const handleDownload = (filename) => {
    const url = `${API_BASE}/files/download/${encodeURIComponent(filename)}`;
    window.open(url, '_blank');
  };

  const handleDelete = async (filename) => {
    if (!confirm(`确定删除 ${filename}？`)) return;
    
    try {
      const res = await fetch(`${API_BASE}/files/${encodeURIComponent(filename)}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success) {
        fetchFiles();
      } else {
        alert(data.error || '删除失败');
      }
    } catch (error) {
      alert('删除失败: ' + error.message);
    }
  };

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch(`${API_BASE}/files/upload`, {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.success) {
        fetchFiles();
      } else {
        alert(data.error || '上传失败');
      }
    } catch (error) {
      alert('上传失败: ' + error.message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    setDragOver(false);
    
    const file = e.dataTransfer.files[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch(`${API_BASE}/files/upload`, {
        method: 'POST',
        body: formData
      });
      const data = await res.json();
      if (data.success) {
        fetchFiles();
      } else {
        alert(data.error || '上传失败');
      }
    } catch (error) {
      alert('上传失败: ' + error.message);
    } finally {
      setUploading(false);
    }
  };

  const formatFileSize = (sizeStr) => {
    return sizeStr;
  };

  if (loading) {
    return (
      <div style={{ padding: '40px', textAlign: 'center', color: '#94a3b8' }}>
        加载中...
      </div>
    );
  }

  return (
    <div className="file-manager" style={{
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      overflow: 'hidden'
    }}>
      {/* 头部导航 */}
      <div className="file-header" style={{
        flexShrink: 0
      }}>
        <button className="back-btn" onClick={onBack}>
          ← 返回
        </button>
        <h2 className="header-title">📁 文件管理器</h2>
        <div className="header-placeholder"></div>
      </div>

      {/* 上传区域 */}
      <div 
        className={`upload-zone ${dragOver ? 'drag-over' : ''} ${uploading ? 'uploading' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
      >
        {uploading ? (
          <div className="upload-loading">
            <span className="upload-spinner"></span>
            <span>上传中...</span>
          </div>
        ) : (
          <>
            <div className="upload-icon">📤</div>
            <div className="upload-text">
              <span>拖拽文件到这里，或</span>
              <label className="upload-btn">
                选择文件
                <input 
                  type="file" 
                  onChange={handleUpload} 
                  accept="*"
                  hidden 
                />
              </label>
            </div>
          </>
        )}
      </div>

      {/* 文件列表 */}
      <div className="file-list">
        {files.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📂</div>
            <div className="empty-text">暂无文件</div>
          </div>
        ) : (
          files.map((file, index) => (
            <div key={index} className="file-item">
              <div className="file-info">
                <div className="file-icon">📄</div>
                <div className="file-details">
                  <div className="file-name" title={file.name}>{file.name}</div>
                  <div className="file-meta">{file.size} · {file.time}</div>
                </div>
              </div>
              <div className="file-actions">
                <button 
                  className="file-action-btn download"
                  onClick={() => handleDownload(file.name)}
                  title="下载"
                >
                  ⬇️
                </button>
                <button 
                  className="file-action-btn delete"
                  onClick={() => handleDelete(file.name)}
                  title="删除"
                >
                  🗑️
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <style>{`
        .file-manager {
          padding: 20px;
          max-width: 800px;
          margin: 0 auto;
        }
        .file-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 16px 20px;
          margin: -20px -20px 20px -20px;
          background: var(--bg-card);
          border-bottom: 1px solid var(--border);
        }
        .back-btn {
          padding: 8px 16px;
          background: var(--bg-hover);
          border: 1px solid var(--border);
          border-radius: 6px;
          color: var(--text-primary);
          cursor: pointer;
          font-size: 14px;
          transition: all 0.15s;
        }
        .back-btn:hover {
          background: var(--primary);
          color: white;
          border-color: var(--primary);
        }
        .header-title {
          font-size: 18px;
          font-weight: 600;
          color: var(--text-primary);
        }
        .header-placeholder {
          width: 70px;
        }
        .upload-zone {
          border: 2px dashed var(--border);
          border-radius: 12px;
          padding: 20px;
          text-align: center;
          transition: all 0.2s;
          background: var(--bg-hover);
          margin-bottom: 16px;
          flex-shrink: 0;
        }
        .upload-zone.drag-over {
          border-color: var(--primary);
          background: rgba(99, 102, 241, 0.1);
        }
        .upload-zone.uploading {
          opacity: 0.7;
          pointer-events: none;
        }
        .upload-icon {
          font-size: 48px;
          margin-bottom: 12px;
        }
        .upload-text {
          color: var(--text-secondary);
          font-size: 14px;
        }
        .upload-btn {
          color: var(--primary);
          cursor: pointer;
          text-decoration: underline;
          margin-left: 4px;
        }
        .upload-btn:hover {
          color: var(--primary-hover);
        }
        .upload-loading {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          color: var(--text-secondary);
        }
        .upload-spinner {
          width: 20px;
          height: 20px;
          border: 2px solid var(--border);
          border-top-color: var(--primary);
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        .file-list {
          background: var(--bg-card);
          border-radius: 12px;
          overflow: hidden;
          max-height: calc(100vh - 300px);
          overflow-y: auto;
          -webkit-overflow-scrolling: touch;
        }
        .empty-state {
          padding: 40px 20px;
          text-align: center;
          color: var(--text-muted);
        }

        /* 移动端适配 */
        @media (max-width: 480px) {
          .file-manager {
            padding: 12px;
          }
          .file-header {
            padding: 12px;
            margin: -12px -12px 12px -12px;
          }
          .upload-zone {
            padding: 16px;
          }
          .file-list {
            max-height: calc(100vh - 200px);
          }
          .file-item {
            padding: 12px;
          }
          .file-name {
            max-width: 180px;
          }
        }
        .empty-icon {
          font-size: 48px;
          margin-bottom: 12px;
          opacity: 0.5;
        }
        .file-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 16px 20px;
          border-bottom: 1px solid var(--border);
          transition: background 0.15s;
          flex-shrink: 0;
        }
        .file-item:last-child {
          border-bottom: none;
        }
        .file-item:hover {
          background: var(--bg-hover);
        }
        .file-info {
          display: flex;
          align-items: center;
          gap: 12px;
          flex: 1;
          min-width: 0;
        }
        .file-icon {
          font-size: 24px;
          flex-shrink: 0;
        }
        .file-details {
          min-width: 0;
        }
        .file-name {
          font-weight: 500;
          color: var(--text-primary);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .file-meta {
          font-size: 12px;
          color: var(--text-muted);
          margin-top: 2px;
        }
        .file-actions {
          display: flex;
          gap: 8px;
          flex-shrink: 0;
        }
        .file-action-btn {
          width: 32px;
          height: 32px;
          border: none;
          border-radius: 6px;
          cursor: pointer;
          font-size: 14px;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.15s;
        }
        .file-action-btn.download {
          background: var(--bg-hover);
          color: var(--text-secondary);
        }
        .file-action-btn.download:hover {
          background: var(--primary);
          color: white;
        }
        .file-action-btn.delete {
          background: var(--bg-hover);
          color: var(--text-secondary);
        }
        .file-action-btn.delete:hover {
          background: #ef4444;
          color: white;
        }
      `}</style>
    </div>
  );
}

export default FileManager;
