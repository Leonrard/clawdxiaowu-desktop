import React, { useState, useEffect } from 'react';

const API_BASE = 'https://crawdxiaowu.com';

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
  const [currentPath, setCurrentPath] = useState('');
  const [isRoot, setIsRoot] = useState(true);
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  const fetchFiles = async () => {
    setLoading(true);
    try {
      const url = currentPath 
        ? `${API_BASE}/file-manager/api/files?path=${encodeURIComponent(currentPath)}`
        : `${API_BASE}/file-manager/api/files`;
      const res = await fetch(url, { headers: { ...getAuthHeaders() } });
      const data = await res.json();
      if (data.files) {
        setFiles(data.files);
        setIsRoot(data.is_root);
      }
    } catch (error) {
      console.error('获取文件列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFiles();
  }, [currentPath]);

  // 构建面包屑路径
  const buildBreadcrumbs = () => {
    if (!currentPath) return ['根目录'];
    const parts = currentPath.split('/');
    const crumbs = ['根目录'];
    let path = '';
    for (const part of parts) {
      if (part) {
        path += path ? `/${part}` : part;
        crumbs.push(part);
      }
    }
    return crumbs;
  };

  // 点击面包屑导航
  const handleBreadcrumbClick = (index) => {
    const crumbs = buildBreadcrumbs();
    if (index === 0) {
      setCurrentPath('');
    } else {
      const parts = currentPath.split('/');
      setCurrentPath(parts.slice(0, index).join('/'));
    }
  };

  // 进入文件夹
  const handleFolderClick = (folderName) => {
    setCurrentPath(prev => prev ? `${prev}/${folderName}` : folderName);
    setSelectedFiles(new Set());
  };

  // 返回上级
  const handleParentClick = () => {
    if (!currentPath) return;
    const parts = currentPath.split('/');
    parts.pop();
    setCurrentPath(parts.join('/'));
    setSelectedFiles(new Set());
  };

  // 下载文件
  const handleDownload = async (filename) => {
    try {
      const pathParam = currentPath ? `&path=${encodeURIComponent(currentPath)}` : '';
      const url = `${API_BASE}/file-manager/api/download?file=${encodeURIComponent(filename)}${pathParam}`;
      window.open(url, '_blank');
    } catch (error) {
      alert('下载失败: ' + error.message);
    }
  };

  // 删除文件/文件夹
  const handleDelete = async (name, isFolder) => {
    const itemType = isFolder ? '文件夹' : '文件';
    if (!confirm(`确定删除${itemType} "${name}"？`)) return;
    
    try {
      const res = await fetch(`${API_BASE}/file-manager/api/delete`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...getAuthHeaders() 
        },
        body: JSON.stringify({ 
          name, 
          path: currentPath,
          is_folder: isFolder
        })
      });
      const data = await res.json();
      if (data.success) {
        alert(data.message);
        fetchFiles();
      } else {
        alert('删除失败: ' + data.message);
      }
    } catch (error) {
      alert('删除失败: ' + error.message);
    }
  };

  // 上传文件
  const handleUpload = async (e) => {
    const fileList = Array.from(e.target.files);
    if (fileList.length === 0) return;

    setUploading(true);
    const formData = new FormData();
    fileList.forEach(file => formData.append('files', file));

    try {
      const pathParam = currentPath ? `?path=${encodeURIComponent(currentPath)}` : '';
      const res = await fetch(`${API_BASE}/file-manager/api/upload${pathParam}`, {
        method: 'POST',
        headers: { ...getAuthHeaders() },
        body: formData
      });
      const data = await res.json();
      if (data.success) {
        fetchFiles();
      } else {
        alert('上传失败: ' + data.message);
      }
    } catch (error) {
      alert('上传失败: ' + error.message);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  // 创建文件夹
  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) {
      alert('请输入文件夹名称');
      return;
    }
    
    try {
      const res = await fetch(`${API_BASE}/file-manager/api/folder`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...getAuthHeaders() 
        },
        body: JSON.stringify({ 
          name: newFolderName.trim(),
          path: currentPath
        })
      });
      const data = await res.json();
      if (data.success) {
        setShowNewFolder(false);
        setNewFolderName('');
        fetchFiles();
      } else {
        alert('创建失败: ' + data.message);
      }
    } catch (error) {
      alert('创建失败: ' + error.message);
    }
  };

  // 批量删除
  const handleBatchDelete = async () => {
    if (!confirm(`确定删除选中的 ${selectedFiles.size} 个文件？`)) return;
    
    try {
      const filesToDelete = Array.from(selectedFiles);
      const res = await fetch(`${API_BASE}/api/files/batch-delete`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...getAuthHeaders() 
        },
        body: JSON.stringify({ filenames: filesToDelete })
      });
      const data = await res.json();
      if (data.success) {
        setSelectedFiles(new Set());
        setShowBatchBar(false);
        fetchFiles();
      } else {
        alert('删除失败: ' + data.message);
      }
    } catch (error) {
      alert('删除失败: ' + error.message);
    }
  };

  // 选中/取消选中
  const toggleSelect = (filename) => {
    setSelectedFiles(prev => {
      const newSet = new Set(prev);
      if (newSet.has(filename)) {
        newSet.delete(filename);
      } else {
        newSet.add(filename);
      }
      return newSet;
    });
  };

  // 全选
  const handleSelectAll = () => {
    if (selectedFiles.size === files.filter(f => f.is_file).length) {
      setSelectedFiles(new Set());
    } else {
      setSelectedFiles(new Set(files.filter(f => f.is_file).map(f => f.name)));
    }
  };

  return (
    <div style={styles.container}>
      {/* 顶部栏 */}
      <div style={styles.header}>
        <button onClick={onBack} style={styles.backBtn}>← 返回</button>
        <h2 style={styles.title}>📁 文件管理器</h2>
        <button 
          onClick={() => setShowNewFolder(true)} 
          style={styles.newFolderBtn}
        >
          + 新建文件夹
        </button>
      </div>

      {/* 面包屑导航 */}
      <div style={styles.breadcrumb}>
        {buildBreadcrumbs().map((crumb, index) => (
          <span key={index}>
            {index > 0 && <span style={styles.breadcrumbSep}>/</span>}
            <span 
              style={index === buildBreadcrumbs().length - 1 ? styles.breadcrumbCurrent : styles.breadcrumbLink}
              onClick={() => handleBreadcrumbClick(index)}
            >
              {crumb}
            </span>
          </span>
        ))}
        {!isRoot && (
          <button onClick={handleParentClick} style={styles.parentBtn}>
            ↑ 返回上级
          </button>
        )}
      </div>

      {/* 文件列表 */}
      <div style={styles.fileList}>
        {loading ? (
          <div style={styles.loading}>加载中...</div>
        ) : files.length === 0 ? (
          <div style={styles.empty}>文件夹为空</div>
        ) : (
          files.map((file) => (
            <div 
              key={file.name} 
              style={{
                ...styles.fileItem,
                ...(selectedFiles.has(file.name) ? styles.fileItemSelected : {})
              }}
              onClick={() => {
                if (file.is_folder) {
                  handleFolderClick(file.name);
                }
              }}
            >
              {/* 选中框 */}
              {file.is_file && (
                <input 
                  type="checkbox" 
                  checked={selectedFiles.has(file.name)}
                  onChange={() => toggleSelect(file.name)}
                  onClick={(e) => e.stopPropagation()}
                  style={styles.checkbox}
                />
              )}
              
              {/* 图标 */}
              <span style={styles.fileIcon}>
                {file.is_parent ? '↩️' : file.is_folder ? '📁' : '📄'}
              </span>
              
              {/* 名称 */}
              <span style={styles.fileName}>{file.name}</span>
              
              {/* 大小 */}
              <span style={styles.fileSize}>{file.size}</span>
              
              {/* 时间 */}
              <span style={styles.fileTime}>{file.time}</span>
              
              {/* 操作按钮 */}
              <div style={styles.fileActions}>
                {file.is_file && (
                  <button 
                    onClick={(e) => { e.stopPropagation(); handleDownload(file.name); }}
                    style={styles.actionBtn}
                  >
                    下载
                  </button>
                )}
                <button 
                  onClick={(e) => { e.stopPropagation(); handleDelete(file.name, file.is_folder); }}
                  style={styles.deleteBtn}
                >
                  删除
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* 上传区域 */}
      <div 
        style={{
          ...styles.uploadArea,
          ...(dragOver ? styles.uploadAreaDragOver : {})
        }}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const fileInput = document.getElementById('fileUpload');
          if (fileInput) fileInput.files = e.dataTransfer.files;
          handleUpload({ target: fileInput });
        }}
      >
        <input
          id="fileUpload"
          type="file"
          multiple
          onChange={handleUpload}
          style={styles.fileInput}
        />
        <label htmlFor="fileUpload" style={styles.uploadLabel}>
          {uploading ? '上传中...' : '点击或拖拽文件到这里上传'}
        </label>
      </div>

      {/* 批量删除栏 */}
      {selectedFiles.size > 0 && (
        <div style={styles.batchBar}>
          <span>已选择 {selectedFiles.size} 个文件</span>
          <button onClick={handleBatchDelete} style={styles.batchDeleteBtn}>
            批量删除
          </button>
          <button onClick={() => setSelectedFiles(new Set())} style={styles.cancelBtn}>
            取消
          </button>
        </div>
      )}

      {/* 新建文件夹弹窗 */}
      {showNewFolder && (
        <div style={styles.modal}>
          <div style={styles.modalContent}>
            <h3>新建文件夹</h3>
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="输入文件夹名称"
              style={styles.modalInput}
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handleCreateFolder()}
            />
            <div style={styles.modalBtns}>
              <button onClick={handleCreateFolder} style={styles.modalBtnPrimary}>
                创建
              </button>
              <button onClick={() => { setShowNewFolder(false); setNewFolderName(''); }} style={styles.modalBtn}>
                取消
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  container: {
    padding: '20px',
    height: '100%',
    display: 'flex',
    flexDirection: 'column',
    background: 'var(--bg-primary)',
    overflow: 'hidden'
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '16px',
    justifyContent: 'space-between'
  },
  backBtn: {
    padding: '8px 16px',
    background: 'var(--bg-secondary)',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    color: 'var(--text-primary)',
    cursor: 'pointer'
  },
  title: {
    flex: 1,
    margin: 0,
    color: 'var(--text-primary)'
  },
  newFolderBtn: {
    padding: '8px 16px',
    background: 'var(--primary)',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer'
  },
  breadcrumb: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '12px',
    background: 'var(--bg-secondary)',
    borderRadius: '8px',
    marginBottom: '16px',
    flexWrap: 'wrap'
  },
  breadcrumbLink: {
    color: 'var(--primary)',
    cursor: 'pointer'
  },
  breadcrumbCurrent: {
    color: 'var(--text-primary)',
    fontWeight: 'bold'
  },
  breadcrumbSep: {
    color: 'var(--text-secondary)'
  },
  parentBtn: {
    marginLeft: 'auto',
    padding: '4px 12px',
    background: 'var(--bg-hover)',
    border: '1px solid var(--border)',
    borderRadius: '4px',
    cursor: 'pointer',
    color: 'var(--text-primary)'
  },
  fileList: {
    flex: 1,
    overflow: 'auto',
    background: 'var(--bg-secondary)',
    borderRadius: '8px'
  },
  loading: {
    padding: '40px',
    textAlign: 'center',
    color: 'var(--text-secondary)'
  },
  empty: {
    padding: '40px',
    textAlign: 'center',
    color: 'var(--text-secondary)'
  },
  fileItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '12px 16px',
    borderBottom: '1px solid var(--border)',
    cursor: 'pointer',
    transition: 'background 0.2s'
  },
  fileItemSelected: {
    background: 'rgba(99, 102, 241, 0.1)'
  },
  checkbox: {
    width: '18px',
    height: '18px',
    cursor: 'pointer'
  },
  fileIcon: {
    fontSize: '20px'
  },
  fileName: {
    flex: 1,
    color: 'var(--text-primary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap'
  },
  fileSize: {
    width: '80px',
    color: 'var(--text-secondary)',
    fontSize: '14px'
  },
  fileTime: {
    width: '120px',
    color: 'var(--text-secondary)',
    fontSize: '14px'
  },
  fileActions: {
    display: 'flex',
    gap: '8px'
  },
  actionBtn: {
    padding: '4px 12px',
    background: 'var(--primary)',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '12px'
  },
  deleteBtn: {
    padding: '4px 12px',
    background: '#ef4444',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '12px'
  },
  uploadArea: {
    marginTop: '16px',
    padding: '24px',
    border: '2px dashed var(--border)',
    borderRadius: '8px',
    textAlign: 'center',
    transition: 'border-color 0.2s'
  },
  uploadAreaDragOver: {
    borderColor: 'var(--primary)',
    background: 'rgba(99, 102, 241, 0.05)'
  },
  fileInput: {
    display: 'none'
  },
  uploadLabel: {
    color: 'var(--text-secondary)',
    cursor: 'pointer'
  },
  batchBar: {
    position: 'fixed',
    bottom: '20px',
    left: '50%',
    transform: 'translateX(-50%)',
    padding: '12px 24px',
    background: 'var(--primary)',
    color: 'white',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.15)'
  },
  batchDeleteBtn: {
    padding: '8px 16px',
    background: '#ef4444',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer'
  },
  cancelBtn: {
    padding: '8px 16px',
    background: 'transparent',
    color: 'white',
    border: '1px solid white',
    borderRadius: '4px',
    cursor: 'pointer'
  },
  modal: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0,0,0,0.5)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1000
  },
  modalContent: {
    background: 'var(--bg-secondary)',
    padding: '24px',
    borderRadius: '12px',
    minWidth: '300px'
  },
  modalInput: {
    width: '100%',
    padding: '12px',
    margin: '16px 0',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    background: 'var(--bg-primary)',
    color: 'var(--text-primary)',
    fontSize: '14px'
  },
  modalBtns: {
    display: 'flex',
    gap: '12px',
    justifyContent: 'flex-end'
  },
  modalBtn: {
    padding: '8px 16px',
    background: 'var(--bg-hover)',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    cursor: 'pointer',
    color: 'var(--text-primary)'
  },
  modalBtnPrimary: {
    padding: '8px 16px',
    background: 'var(--primary)',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer'
  }
};

export default FileManager;
