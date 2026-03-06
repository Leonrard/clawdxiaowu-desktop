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
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [showMoveModal, setShowMoveModal] = useState(false);
  const [showCopyModal, setShowCopyModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);
  const [targetFolder, setTargetFolder] = useState('');
  const [showFolderList, setShowFolderList] = useState(false);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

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

  const buildBreadcrumbs = () => {
    if (!currentPath) return ['根目录'];
    const parts = currentPath.split('/');
    const crumbs = ['根目录'];
    for (const part of parts) {
      if (part) {
        crumbs.push(part);
      }
    }
    return crumbs;
  };

  const handleBreadcrumbClick = (index) => {
    if (index === 0) {
      setCurrentPath('');
    } else {
      const parts = currentPath.split('/');
      setCurrentPath(parts.slice(0, index).join('/'));
    }
  };

  const handleFolderClick = (folderName) => {
    setCurrentPath(prev => prev ? `${prev}/${folderName}` : folderName);
    setSelectedFiles(new Set());
  };

  const handleParentClick = () => {
    if (!currentPath) return;
    const parts = currentPath.split('/');
    parts.pop();
    setCurrentPath(parts.join('/'));
    setSelectedFiles(new Set());
  };

  const handleDownload = async (filename) => {
    try {
      const pathParam = currentPath ? `&path=${encodeURIComponent(currentPath)}` : '';
      const url = `${API_BASE}/file-manager/api/download?file=${encodeURIComponent(filename)}${pathParam}`;
      window.open(url, '_blank');
    } catch (error) {
      alert('下载失败: ' + error.message);
    }
  };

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

  // 移动文件/文件夹
  const handleMove = async () => {
    if (!targetFolder.trim()) {
      alert('请选择目标文件夹');
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/file-manager/api/move`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...getAuthHeaders() 
        },
        body: JSON.stringify({ 
          name: selectedItem?.name, 
          path: currentPath,
          target: targetFolder,
          is_folder: selectedItem?.is_folder
        })
      });
      const data = await res.json();
      if (data.success) {
        alert('移动成功');
        setShowMoveModal(false);
        setSelectedItem(null);
        setTargetFolder('');
        fetchFiles();
      } else {
        alert('移动失败: ' + data.message);
      }
    } catch (error) {
      alert('移动失败: ' + error.message);
    }
  };

  // 复制文件/文件夹
  const handleCopy = async () => {
    if (!targetFolder.trim()) {
      alert('请选择目标文件夹');
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/file-manager/api/copy`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...getAuthHeaders() 
        },
        body: JSON.stringify({ 
          name: selectedItem?.name, 
          path: currentPath,
          target: targetFolder,
          is_folder: selectedItem?.is_folder
        })
      });
      const data = await res.json();
      if (data.success) {
        alert('复制成功');
        setShowCopyModal(false);
        setSelectedItem(null);
        setTargetFolder('');
        fetchFiles();
      } else {
        alert('复制失败: ' + data.message);
      }
    } catch (error) {
      alert('复制失败: ' + error.message);
    }
  };

  // 打开移动弹窗
  const openMoveModal = (file) => {
    setSelectedItem(file);
    setTargetFolder(currentPath);
    setShowMoveModal(true);
  };

  // 打开复制弹窗
  const openCopyModal = (file) => {
    setSelectedItem(file);
    setTargetFolder(currentPath);
    setShowCopyModal(true);
  };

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

  const handleSelectAll = () => {
    if (selectedFiles.size === files.filter(f => f.is_file).length) {
      setSelectedFiles(new Set());
    } else {
      setSelectedFiles(new Set(files.filter(f => f.is_file).map(f => f.name)));
    }
  };

  return (
    <div style={styles.container}>
      <style>{`
        @media (max-width: 768px) {
          .file-meta { display: none !important; }
          .file-item-mobile { padding: 10px 12px !important; }
        }
      `}</style>
      
      <div style={styles.header}>
        <button onClick={onBack} style={styles.backBtn}>← 返回</button>
        <h2 style={styles.title}>📁 文件管理器</h2>
        <button 
          onClick={() => setShowNewFolder(true)} 
          style={styles.newFolderBtn}
        >
          + 新建
        </button>
      </div>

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
            ↑
          </button>
        )}
      </div>

      <div style={styles.fileList}>
        {loading ? (
          <div style={styles.loading}>加载中...</div>
        ) : files.length === 0 ? (
          <div style={styles.empty}>文件夹为空</div>
        ) : (
          files.map((file) => (
            <div 
              key={file.name} 
              className={isMobile ? 'file-item-mobile' : ''}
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
              {file.is_file && (
                <input 
                  type="checkbox" 
                  checked={selectedFiles.has(file.name)}
                  onChange={() => toggleSelect(file.name)}
                  onClick={(e) => e.stopPropagation()}
                  style={styles.checkbox}
                />
              )}
              
              <span style={styles.fileIcon}>
                {file.is_folder ? '📁' : '📄'}
              </span>
              
              <span style={styles.fileName}>{file.name}</span>
              
              <span className="file-meta" style={styles.fileSize}>{file.size}</span>
              <span className="file-meta" style={styles.fileTime}>{file.time}</span>
              
              <div style={styles.fileActions}>
                <button 
                  onClick={(e) => { e.stopPropagation(); openMoveModal(file); }}
                  style={styles.iconBtn}
                  title="移动"
                >
                  ✂️
                </button>
                <button 
                  onClick={(e) => { e.stopPropagation(); openCopyModal(file); }}
                  style={styles.iconBtn}
                  title="复制"
                >
                  📋
                </button>
                {file.is_file && (
                  <button 
                    onClick={(e) => { e.stopPropagation(); handleDownload(file.name); }}
                    style={styles.iconBtn}
                    title="下载"
                  >
                    ⬇️
                  </button>
                )}
                <button 
                  onClick={(e) => { e.stopPropagation(); handleDelete(file.name, file.is_folder); }}
                  style={{...styles.iconBtn, ...styles.deleteIconBtn}}
                  title="删除"
                >
                  🗑️
                </button>
              </div>
            </div>
          ))
        )}
      </div>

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
          {uploading ? '上传中...' : '点击或拖拽上传'}
        </label>
      </div>

      {selectedFiles.size > 0 && (
        <div style={styles.batchBar}>
          <span>已选{selectedFiles.size}</span>
          <button onClick={handleBatchDelete} style={styles.batchDeleteBtn}>
            🗑️ 删除
          </button>
          <button onClick={() => setSelectedFiles(new Set())} style={styles.cancelBtn}>
            取消
          </button>
        </div>
      )}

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

      {/* 移动弹窗 */}
      {showMoveModal && (
        <div style={styles.modal}>
          <div style={styles.modalContent}>
            <h3>移动 {selectedItem?.name}</h3>
            <input
              type="text"
              value={targetFolder}
              onChange={(e) => setTargetFolder(e.target.value)}
              placeholder="目标文件夹路径（如：mermaid_images）"
              style={styles.modalInput}
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handleMove()}
            />
            <p style={{fontSize:'12px',color:'var(--text-secondary)',marginBottom:'12px'}}>
              当前目录: {currentPath || '根目录'}
            </p>
            <div style={styles.modalBtns}>
              <button onClick={handleMove} style={styles.modalBtnPrimary}>
                移动
              </button>
              <button onClick={() => { setShowMoveModal(false); setSelectedItem(null); setTargetFolder(''); }} style={styles.modalBtn}>
                取消
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 复制弹窗 */}
      {showCopyModal && (
        <div style={styles.modal}>
          <div style={styles.modalContent}>
            <h3>复制 {selectedItem?.name}</h3>
            <input
              type="text"
              value={targetFolder}
              onChange={(e) => setTargetFolder(e.target.value)}
              placeholder="目标文件夹路径（如：mermaid_images）"
              style={styles.modalInput}
              autoFocus
              onKeyDown={(e) => e.key === 'Enter' && handleCopy()}
            />
            <p style={{fontSize:'12px',color:'var(--text-secondary)',marginBottom:'12px'}}>
              当前目录: {currentPath || '根目录'}
            </p>
            <div style={styles.modalBtns}>
              <button onClick={handleCopy} style={styles.modalBtnPrimary}>
                复制
              </button>
              <button onClick={() => { setShowCopyModal(false); setSelectedItem(null); setTargetFolder(''); }} style={styles.modalBtn}>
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
    padding: '8px 12px',
    background: 'var(--bg-secondary)',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    color: 'var(--text-primary)',
    cursor: 'pointer',
    fontSize: '14px'
  },
  title: {
    flex: 1,
    margin: 0,
    color: 'var(--text-primary)',
    fontSize: '18px'
  },
  newFolderBtn: {
    padding: '8px 12px',
    background: 'var(--primary)',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '14px'
  },
  breadcrumb: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '10px 12px',
    background: 'var(--bg-secondary)',
    borderRadius: '8px',
    marginBottom: '12px',
    flexWrap: 'wrap',
    fontSize: '14px'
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
    padding: '4px 10px',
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
    gap: '10px',
    padding: '10px 16px',
    borderBottom: '1px solid var(--border)',
    cursor: 'pointer',
    transition: 'background 0.2s'
  },
  fileItemSelected: {
    background: 'rgba(99, 102, 241, 0.1)'
  },
  checkbox: {
    width: '16px',
    height: '16px',
    cursor: 'pointer',
    flexShrink: 0
  },
  fileIcon: {
    fontSize: '18px',
    flexShrink: 0
  },
  fileName: {
    flex: 1,
    color: 'var(--text-primary)',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontSize: '14px'
  },
  fileSize: {
    width: '70px',
    color: 'var(--text-secondary)',
    fontSize: '12px',
    flexShrink: 0,
    textAlign: 'right'
  },
  fileTime: {
    width: '100px',
    color: 'var(--text-secondary)',
    fontSize: '12px',
    flexShrink: 0
  },
  fileActions: {
    display: 'flex',
    gap: '4px',
    flexShrink: 0
  },
  iconBtn: {
    padding: '4px 6px',
    background: 'var(--bg-hover)',
    border: '1px solid var(--border)',
    borderRadius: '4px',
    cursor: 'pointer',
    fontSize: '14px',
    lineHeight: 1
  },
  deleteIconBtn: {
    background: 'rgba(239, 68, 68, 0.1)',
    borderColor: 'rgba(239, 68, 68, 0.3)'
  },
  uploadArea: {
    marginTop: '12px',
    padding: '16px',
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
    cursor: 'pointer',
    fontSize: '14px'
  },
  batchBar: {
    position: 'fixed',
    bottom: '20px',
    left: '50%',
    transform: 'translateX(-50%)',
    padding: '10px 20px',
    background: 'var(--primary)',
    color: 'white',
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
    fontSize: '14px'
  },
  batchDeleteBtn: {
    padding: '6px 12px',
    background: '#ef4444',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer'
  },
  cancelBtn: {
    padding: '6px 12px',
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
    padding: '20px',
    borderRadius: '12px',
    minWidth: '280px'
  },
  modalInput: {
    width: '100%',
    padding: '10px',
    margin: '12px 0',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    background: 'var(--bg-primary)',
    color: 'var(--text-primary)',
    fontSize: '14px'
  },
  modalBtns: {
    display: 'flex',
    gap: '10px',
    justifyContent: 'flex-end'
  },
  modalBtn: {
    padding: '8px 14px',
    background: 'var(--bg-hover)',
    border: '1px solid var(--border)',
    borderRadius: '8px',
    cursor: 'pointer',
    color: 'var(--text-primary)'
  },
  modalBtnPrimary: {
    padding: '8px 14px',
    background: 'var(--primary)',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer'
  }
};

export default FileManager;
