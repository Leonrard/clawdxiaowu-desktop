import React, { useState, useEffect } from 'react';

const API_BASE = 'https://crawdxiaowu.com/api';

const getAuthHeaders = () => {
  const token = localStorage.getItem('authToken');
  return token ? { 'Authorization': `Bearer ${token}` } : {};
};

function FileManager({ onBack }) {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState(new Set());
  const [showBatchBar, setShowBatchBar] = useState(false);

  const fetchFiles = async () => {
    try {
      const res = await fetch(`${API_BASE}/files`, { headers: { ...getAuthHeaders() } });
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

  const handleDownload = async (filename) => {
    try {
      // 使用公开下载链接，不需要认证
      const url = `${API_BASE}/public/download/${encodeURIComponent(filename)}`;
      window.open(url, '_blank');
    } catch (error) {
      alert('下载失败: ' + error.message);
    }
  };

  const handleDelete = async (filename) => {
    if (!confirm(`确定删除 ${filename}？`)) return;
    
    try {
      const res = await fetch(`${API_BASE}/files/${encodeURIComponent(filename)}`, {
        method: 'DELETE',
        headers: { ...getAuthHeaders() }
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

  // 批量删除
  const handleBatchDelete = async () => {
    const count = selectedFiles.size;
    if (!confirm(`确定删除这 ${count} 个文件吗？此操作不可恢复！`)) return;
    
    try {
      const res = await fetch(`${API_BASE}/files/batch-delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeaders() },
        body: JSON.stringify({ filenames: Array.from(selectedFiles) })
      });
      const data = await res.json();
      if (data.success) {
        setSelectedFiles(new Set());
        setShowBatchBar(false);
        fetchFiles();
        alert(`成功删除 ${count} 个文件`);
      } else {
        alert(data.message || '部分删除失败');
        fetchFiles();
      }
    } catch (error) {
      alert('删除失败: ' + error.message);
    }
  };

  // 选择/取消选择单个文件
  const toggleSelect = (filename) => {
    const newSelected = new Set(selectedFiles);
    if (newSelected.has(filename)) {
      newSelected.delete(filename);
    } else {
      newSelected.add(filename);
    }
    setSelectedFiles(newSelected);
    setShowBatchBar(newSelected.size > 0);
  };

  // 全选/取消全选
  const toggleSelectAll = () => {
    if (selectedFiles.size === files.length) {
      setSelectedFiles(new Set());
      setShowBatchBar(false);
    } else {
      setSelectedFiles(new Set(files.map(f => f.name)));
      setShowBatchBar(files.length > 0);
    }
  };

  // 上传文件（支持批量上传）
  const handleUpload = async (e) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    setUploading(true);
    
    // 构建FormData，支持多文件
    const formData = new FormData();
    for (let i = 0; i < fileList.length; i++) {
      formData.append('files', fileList[i]);
    }

    try {
      const res = await fetch(`${API_BASE}/files/upload`, {
        method: 'POST',
        headers: { ...getAuthHeaders() },
        body: formData
      });
      const data = await res.json();
      if (data.success) {
        const count = fileList.length;
        alert(count === 1 ? `上传成功: ${data.file?.name}` : `成功上传 ${data.uploaded?.length || count} 个文件`);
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

  // 拖拽上传（支持批量）
  const handleDrop = async (e) => {
    e.preventDefault();
    setDragOver(false);
    
    const fileList = e.dataTransfer.files;
    if (!fileList || fileList.length === 0) return;

    setUploading(true);
    
    const formData = new FormData();
    for (let i = 0; i < fileList.length; i++) {
      formData.append('files', fileList[i]);
    }

    try {
      const res = await fetch(`${API_BASE}/files/upload`, {
        method: 'POST',
        headers: { ...getAuthHeaders() },
        body: formData
      });
      const data = await res.json();
      if (data.success) {
        const count = fileList.length;
        alert(count === 1 ? `上传成功: ${data.file?.name}` : `成功上传 ${data.uploaded?.length || count} 个文件`);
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

      {/* 批量操作栏 */}
      {showBatchBar && (
        <div className="batch-toolbar" style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 16px',
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          borderRadius: '8px',
          marginBottom: '12px',
          color: 'white'
        }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
            <input 
              type="checkbox" 
              checked={selectedFiles.size === files.length && files.length > 0}
              onChange={toggleSelectAll}
              style={{ width: '18px', height: '18px' }}
            />
            <span>已选择 {selectedFiles.size} 个文件</span>
          </label>
          <button 
            onClick={handleBatchDelete}
            style={{
              padding: '8px 16px',
              background: '#ff4757',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '14px'
            }}
          >
            🗑️ 批量删除
          </button>
        </div>
      )}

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
            <span>正在上传...</span>
          </div>
        ) : (
          <>
            <div className="upload-icon">📤</div>
            <div className="upload-text">
              <span>拖拽文件到这里（支持多文件），或</span>
              <label className="upload-btn">
                选择文件
                <input 
                  type="file" 
                  onChange={handleUpload} 
                  accept="*"
                  multiple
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
              <div className="file-checkbox" style={{ marginRight: '12px' }}>
                <input 
                  type="checkbox" 
                  checked={selectedFiles.has(file.name)}
                  onChange={() => toggleSelect(file.name)}
                  style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                />
              </div>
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
          max-height: calc(100vh - 350px);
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
            max-height: calc(100vh - 250px);
          }
          .file-item {
            padding: 12px;
          }
          .file-name {
            max-width: 150px;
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
