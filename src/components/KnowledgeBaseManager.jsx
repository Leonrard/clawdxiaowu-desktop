import { useState, useEffect } from 'react';

// 使用后端代理API（通过nginx/https）
const API_BASE = 'https://crawdxiaowu.com/api';

// 获取带认证的请求头
const getAuthHeaders = () => {
  const token = localStorage.getItem('authToken');
  return token ? { 'Authorization': `Bearer ${token}` } : {};
};

export default function KnowledgeBaseManager({ onBack }) {
  const [knowledgeBases, setKnowledgeBases] = useState([]);
  const [selectedKB, setSelectedKB] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newKBName, setNewKBName] = useState('');
  const [newKBId, setNewKBId] = useState('');
  const [uploadProgress, setUploadProgress] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(window.innerWidth < 768);

  useEffect(() => {
    fetchKnowledgeBases();
  }, []);

  const fetchKnowledgeBases = async () => {
    try {
      const res = await fetch(`${API_BASE}/knowledge-bases`, {
        headers: { ...getAuthHeaders() }
      });
      const data = await res.json();
      if (data.success) {
        setKnowledgeBases(data.data);
      }
    } catch (error) {
      console.error('Failed to fetch knowledge bases:', error);
    }
  };

  const handleCreateKB = async () => {
    if (!newKBId || !newKBName) return;
    
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/knowledge-bases`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...getAuthHeaders()
        },
        body: JSON.stringify({ kb_id: newKBId, name: newKBName })
      });
      const data = await res.json();
      if (data.success) {
        setShowCreateModal(false);
        setNewKBId('');
        setNewKBName('');
        fetchKnowledgeBases();
      } else {
        alert('创建失败: ' + data.error);
      }
    } catch (error) {
      alert('创建失败: ' + error.message);
    }
    setLoading(false);
  };

  const handleDeleteKB = async (kb_id) => {
    if (!confirm('确定要删除这个知识库吗？')) return;
    
    try {
      const res = await fetch(`${API_BASE}/knowledge-bases/${kb_id}`, { 
        method: 'DELETE',
        headers: { ...getAuthHeaders() }
      });
      const data = await res.json();
      if (data.success) {
        if (selectedKB === kb_id) setSelectedKB(null);
        fetchKnowledgeBases();
      } else {
        alert('删除失败: ' + data.error);
      }
    } catch (error) {
      alert('删除失败: ' + error.message);
    }
  };

  // 文件上传（带进度）
  const handleFileUpload = async (event) => {
    const file = event.target.files[0];
    if (!file || !selectedKB) return;
    
    const chunkSize = document.getElementById('chunkSize')?.value || 500;
    const chunkOverlap = document.getElementById('chunkOverlap')?.value || 50;
    
    const formData = new FormData();
    formData.append('file', file);
    formData.append('chunk_size', chunkSize);
    formData.append('chunk_overlap', chunkOverlap);
    
    setUploadProgress({ name: file.name, percent: 0 });
    
    const xhr = new XMLHttpRequest();
    
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        const percent = Math.round((e.loaded / e.total) * 100);
        setUploadProgress(p => p ? { ...p, percent } : null);
      }
    };
    
    xhr.onload = () => {
      setUploadProgress(null);
      event.target.value = '';
      
      if (xhr.status === 200) {
        try {
          const data = JSON.parse(xhr.responseText);
          if (data.success) {
            fetchKnowledgeBases();
          } else {
            alert('上传失败: ' + data.error);
          }
        } catch(e) {
          alert('上传失败');
        }
      } else {
        alert('上传失败');
      }
    };
    
    xhr.onerror = () => {
      setUploadProgress(null);
      event.target.value = '';
      alert('上传失败，请检查网络');
    };
    
    xhr.open('POST', `${API_BASE}/knowledge-bases/${selectedKB}/files`);
    xhr.send(formData);
  };

  const handleParseFile = async (kb_id, filename) => {
    const chunkSize = document.getElementById('chunkSize')?.value || 500;
    const chunkOverlap = document.getElementById('chunkOverlap')?.value || 50;
    
    if (!confirm(`确定要解析文件 "${filename}" 吗？`)) return;
    
    try {
      const formData = new URLSearchParams();
      formData.append('chunk_size', chunkSize);
      formData.append('chunk_overlap', chunkOverlap);
      
      const res = await fetch(`${API_BASE}/knowledge-bases/${kb_id}/files/${filename}/parse`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData
      });
      const data = await res.json();
      if (data.success) {
        alert(`解析成功！生成了 ${data.chunks} 个文本块`);
        fetchKnowledgeBases();
      } else {
        alert('解析失败: ' + data.error);
      }
    } catch (error) {
      alert('解析失败: ' + error.message);
    }
  };

  const handleSearch = async () => {
    if (!selectedKB || !searchQuery) return;
    
    setSearching(true);
    try {
      const formData = new URLSearchParams();
      formData.append('query', searchQuery);
      formData.append('top_k', '5');
      
      const res = await fetch(`${API_BASE}/knowledge-bases/${selectedKB}/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData
      });
      const data = await res.json();
      if (data.success) {
        setSearchResults(data.data);
      }
    } catch (error) {
      console.error('Search failed:', error);
    }
    setSearching(false);
  };

  const handleDeleteFile = async (kb_id, filename) => {
    if (!confirm(`确定要删除文件 "${filename}" 吗？`)) return;
    
    try {
      const res = await fetch(`${API_BASE}/knowledge-bases/${kb_id}/files/${filename}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success) {
        fetchKnowledgeBases();
      } else {
        alert('删除失败: ' + data.error);
      }
    } catch (error) {
      alert('删除失败: ' + error.message);
    }
  };

  const handlePreviewFile = async (kb_id, filename) => {
    try {
      const res = await fetch(`${API_BASE}/knowledge-bases/${kb_id}/files/${filename}/preview`);
      const data = await res.json();
      if (data.success) {
        const previewWindow = window.open('', '_blank', 'width=800,height=600');
        previewWindow.document.write(`
          <html>
          <head><title>${filename} - 预览</title>
          <style>
            body { font-family: -apple-system, 'PingFang SC', sans-serif; padding: 20px; line-height: 1.6; white-space: pre-wrap; }
          </style>
          </head>
          <body>${data.content}</body>
          </html>
        `);
      } else {
        alert('预览失败: ' + data.error);
      }
    } catch (error) {
      alert('预览失败: ' + error.message);
    }
  };

  const handleViewChunks = async (kb_id, filename) => {
    try {
      const res = await fetch(`${API_BASE}/knowledge-bases/${kb_id}/search?query=` + encodeURIComponent('查看所有分块'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
      });
      const data = await res.json();
      
      // 获取所有分块（通过搜索一个常见词来获取）
      const searchRes = await fetch(`${API_BASE}/knowledge-bases/${kb_id}/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ query: filename.split('.')[0], top_k: '100' })
      });
      const searchData = await searchRes.json();
      
      if (searchData.success && searchData.data) {
        const chunks = searchData.data.filter(r => r.source === filename);
        const chunksWindow = window.open('', '_blank', 'width=800,height=600');
        chunksWindow.document.write(`
          <html>
          <head><title>${filename} - 分块结果</title>
          <style>
            body { font-family: -apple-system, 'PingFang SC', sans-serif; padding: 20px; }
            .chunk { background: #f5f5f5; padding: 12px; margin-bottom: 12px; border-radius: 6px; }
            .chunk-num { font-weight: bold; color: #6366f1; margin-bottom: 8px; }
            .chunk-score { font-size: 12px; color: #10b981; }
          </style>
          </head>
          <body>
            <h2>📄 ${filename} - 分块结果 (${chunks.length} 块)</h2>
            ${chunks.map((c, i) => `
              <div class="chunk">
                <div class="chunk-num">块 ${i + 1}</div>
                <div class="chunk-score">相关性: ${(c.score * 100).toFixed(1)}%</div>
                <div>${c.content}</div>
              </div>
            `).join('')}
          </body>
          </html>
        `);
      } else {
        alert('获取分块失败');
      }
    } catch (error) {
      alert('获取分块失败: ' + error.message);
    }
  };

  const selectedKBInfo = knowledgeBases.find(kb => kb.kb_id === selectedKB);

  return (
    <div style={{ 
      height: '100%', 
      display: 'flex', 
      flexDirection: 'column',
      background: 'var(--bg-primary)',
      color: 'var(--text-primary)'
    }}>
      {/* Header */}
      <div style={{
        padding: '16px 20px',
        borderBottom: '1px solid var(--border)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        background: 'var(--bg-secondary)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button
            onClick={onBack}
            style={{
              padding: '8px 12px',
              background: 'var(--bg-hover)',
              border: '1px solid var(--border)',
              borderRadius: '6px',
              color: 'var(--text-primary)',
              cursor: 'pointer'
            }}
          >
            ← 返回
          </button>
          <h2 style={{ margin: 0, fontSize: '18px' }}>📚 知识库管理</h2>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          style={{
            padding: '8px 16px',
            background: 'var(--primary)',
            border: 'none',
            borderRadius: '6px',
            color: 'white',
            cursor: 'pointer',
            fontSize: '14px'
          }}
        >
          + 创建知识库
        </button>
      </div>

      {/* Content */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', position: 'relative' }}>
        
        {/* 折叠按钮 */}
        <button
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          style={{
            position: 'absolute',
            left: sidebarCollapsed ? '8px' : '268px',
            top: '8px',
            zIndex: 10,
            width: '28px',
            height: '28px',
            background: 'var(--primary)',
            border: 'none',
            borderRadius: '50%',
            color: 'white',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '14px',
            transition: 'left 0.3s'
          }}
        >
          {sidebarCollapsed ? '▶' : '◀'}
        </button>

        {/* Sidebar - KB List */}
        <div style={{
          width: sidebarCollapsed ? '0' : '260px',
          borderRight: '1px solid var(--border)',
          overflow: 'hidden',
          transition: 'width 0.3s',
          background: 'var(--bg-secondary)'
        }}>
          <div style={{ padding: '12px', paddingTop: '44px' }}>
            <h3 style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '12px' }}>
              知识库列表 ({knowledgeBases.length})
            </h3>
          
          {knowledgeBases.map(kb => (
            <div
              key={kb.kb_id}
              onClick={() => setSelectedKB(kb.kb_id)}
              style={{
                padding: '12px',
                marginBottom: '8px',
                background: selectedKB === kb.kb_id ? 'rgba(99, 102, 241, 0.2)' : 'var(--bg-hover)',
                border: selectedKB === kb.kb_id ? '1px solid var(--primary)' : '1px solid var(--border)',
                borderRadius: '8px',
                cursor: 'pointer'
              }}
            >
              <div style={{ fontWeight: 'bold', marginBottom: '4px', fontSize: '14px' }}>{kb.name}</div>
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                {kb.files?.length || 0} 文件 · {kb.chunk_count || 0} 块
              </div>
            </div>
          ))}
          
          {knowledgeBases.length === 0 && (
            <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '14px' }}>
              暂无知识库
            </div>
          )}
          </div>
        </div>

        {/* Main Area */}
        <div style={{ flex: 1, padding: '20px', overflow: 'auto' }}>
          {selectedKB ? (
            <div>
              {/* KB Info */}
              <div style={{
                padding: '16px',
                background: 'var(--bg-secondary)',
                borderRadius: '8px',
                marginBottom: '20px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <h3 style={{ margin: '0 0 8px 0' }}>{selectedKBInfo?.name}</h3>
                    <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                      分块: {selectedKBInfo?.config?.chunk_size} · 重叠: {selectedKBInfo?.config?.chunk_overlap}
                    </div>
                  </div>
                  <button
                    onClick={() => handleDeleteKB(selectedKB)}
                    style={{
                      padding: '6px 12px',
                      background: 'rgba(239, 68, 68, 0.1)',
                      border: '1px solid rgba(239, 68, 68, 0.3)',
                      borderRadius: '6px',
                      color: '#f87171',
                      cursor: 'pointer',
                      fontSize: '13px'
                    }}
                  >
                    删除
                  </button>
                </div>
              </div>

              {/* Upload */}
              <div style={{
                padding: '16px',
                background: 'var(--bg-secondary)',
                borderRadius: '8px',
                marginBottom: '20px'
              }}>
                <h4 style={{ margin: '0 0 12px 0', fontSize: '14px' }}>📤 上传文件</h4>
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '12px' }}>
                  <div style={{ flex: '1 1 100px' }}>
                    <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>分块大小</label>
                    <input
                      type="number"
                      id="chunkSize"
                      defaultValue={selectedKBInfo?.config?.chunk_size || 500}
                      style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid var(--border)', background: 'var(--bg-primary)', color: 'var(--text-primary)' }}
                    />
                  </div>
                  <div style={{ flex: '1 1 100px' }}>
                    <label style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'block', marginBottom: '4px' }}>重叠字符</label>
                    <input
                      type="number"
                      id="chunkOverlap"
                      defaultValue={selectedKBInfo?.config?.chunk_overlap || 50}
                      style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid var(--border)', background: 'var(--bg-primary)', color: 'var(--text-primary)' }}
                    />
                  </div>
                </div>
                <input
                  type="file"
                  accept=".pdf,.docx,.doc,.txt,.md"
                  onChange={handleFileUpload}
                  style={{ fontSize: '13px' }}
                />
                
                {/* Progress */}
                {uploadProgress && (
                  <div style={{ marginTop: '12px', padding: '12px', background: 'var(--bg-hover)', borderRadius: '6px' }}>
                    <div style={{ fontSize: '13px', marginBottom: '6px' }}>上传中: {uploadProgress.name}</div>
                    <div style={{ background: 'var(--border)', borderRadius: '4px', height: '16px', overflow: 'hidden' }}>
                      <div style={{ background: 'var(--primary)', height: '100%', width: uploadProgress.percent + '%', transition: 'width 0.3s' }}></div>
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>{uploadProgress.percent}%</div>
                  </div>
                )}
              </div>

              {/* File List */}
              {selectedKBInfo?.files?.length > 0 && (
                <div style={{
                  padding: '16px',
                  background: 'var(--bg-secondary)',
                  borderRadius: '8px',
                  marginBottom: '20px'
                }}>
                  <h4 style={{ margin: '0 0 12px 0', fontSize: '14px' }}>📄 已上传文件</h4>
                  {selectedKBInfo.files.map((file, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: '10px',
                        background: 'var(--bg-hover)',
                        borderRadius: '6px',
                        marginBottom: '8px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center'
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 'bold', fontSize: '13px' }}>{file.name}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                          {file.chunk_count > 0 ? `${file.chunk_count} 块 · ${file.added_at?.split('T')[0]}` : '待解析'}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <button
                          onClick={() => handlePreviewFile(selectedKB, file.name)}
                          style={{
                            padding: '4px 10px',
                            background: '#3b82f6',
                            border: 'none',
                            borderRadius: '4px',
                            color: 'white',
                            cursor: 'pointer',
                            fontSize: '12px'
                          }}
                        >
                          预览
                        </button>
                        <button
                          onClick={() => handleViewChunks(selectedKB, file.name)}
                          style={{
                            padding: '4px 10px',
                            background: '#8b5cf6',
                            border: 'none',
                            borderRadius: '4px',
                            color: 'white',
                            cursor: 'pointer',
                            fontSize: '12px'
                          }}
                        >
                          分块
                        </button>
                        <button
                          onClick={() => handleParseFile(selectedKB, file.name)}
                          style={{
                            padding: '4px 10px',
                            background: file.chunk_count > 0 ? '#10b981' : '#f59e0b',
                            border: 'none',
                            borderRadius: '4px',
                            color: 'white',
                            cursor: 'pointer',
                            fontSize: '12px'
                          }}
                        >
                          {file.chunk_count > 0 ? '重解析' : '解析'}
                        </button>
                        <button
                          onClick={() => handleDeleteFile(selectedKB, file.name)}
                          style={{
                            padding: '4px 10px',
                            background: 'rgba(239, 68, 68, 0.1)',
                            border: '1px solid rgba(239, 68, 68, 0.3)',
                            borderRadius: '4px',
                            color: '#f87171',
                            cursor: 'pointer',
                            fontSize: '12px'
                          }}
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Search */}
              <div style={{
                padding: '16px',
                background: 'var(--bg-secondary)',
                borderRadius: '8px'
              }}>
                <h4 style={{ margin: '0 0 12px 0', fontSize: '14px' }}>🔍 知识检索</h4>
                <div style={{ display: 'flex', gap: '12px' }}>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
                    placeholder="输入查询内容..."
                    style={{
                      flex: 1,
                      padding: '10px 14px',
                      borderRadius: '6px',
                      border: '1px solid var(--border)',
                      background: 'var(--bg-primary)',
                      color: 'var(--text-primary)',
                      fontSize: '14px'
                    }}
                  />
                  <button
                    onClick={handleSearch}
                    disabled={searching || !searchQuery}
                    style={{
                      padding: '10px 20px',
                      background: searchQuery && !searching ? 'var(--primary)' : 'var(--bg-hover)',
                      border: 'none',
                      borderRadius: '6px',
                      color: 'white',
                      cursor: searchQuery && !searching ? 'pointer' : 'not-allowed',
                      fontSize: '14px'
                    }}
                  >
                    {searching ? '搜索中...' : '搜索'}
                  </button>
                </div>

                {/* Results */}
                {searchResults.length > 0 && (
                  <div style={{ marginTop: '16px' }}>
                    <h5 style={{ margin: '0 0 12px 0', fontSize: '13px', color: 'var(--text-secondary)' }}>
                      结果 ({searchResults.length})
                    </h5>
                    {searchResults.map((result, idx) => (
                      <div
                        key={idx}
                        style={{
                          padding: '12px',
                          background: 'var(--bg-hover)',
                          borderRadius: '6px',
                          marginBottom: '8px'
                        }}
                      >
                        <div style={{ fontSize: '12px', color: 'var(--primary)', marginBottom: '6px' }}>
                          {(result.score * 100).toFixed(1)}% · {result.source}
                        </div>
                        <div style={{ fontSize: '14px', lineHeight: '1.6' }}>
                          {result.content}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div style={{
              height: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-secondary)'
            }}>
              点击左侧知识库查看详情
            </div>
          )}
        </div>
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div style={{
            background: 'var(--bg-secondary)',
            padding: '24px',
            borderRadius: '12px',
            width: '360px'
          }}>
            <h3 style={{ margin: '0 0 16px 0', fontSize: '16px' }}>创建知识库</h3>
            <div style={{ marginBottom: '16px' }}>
              <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px' }}>ID (英文)</label>
              <input
                type="text"
                value={newKBId}
                onChange={(e) => setNewKBId(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))}
                placeholder="my-kb"
                style={{
                  width: '100%',
                  padding: '10px',
                  borderRadius: '6px',
                  border: '1px solid var(--border)',
                  background: 'var(--bg-primary)',
                  color: 'var(--text-primary)',
                  fontSize: '14px'
                }}
              />
            </div>
            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', marginBottom: '6px', fontSize: '13px' }}>名称</label>
              <input
                type="text"
                value={newKBName}
                onChange={(e) => setNewKBName(e.target.value)}
                placeholder="我的知识库"
                style={{
                  width: '100%',
                  padding: '10px',
                  borderRadius: '6px',
                  border: '1px solid var(--border)',
                  background: 'var(--bg-primary)',
                  color: 'var(--text-primary)',
                  fontSize: '14px'
                }}
              />
            </div>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end' }}>
              <button
                onClick={() => setShowCreateModal(false)}
                style={{
                  padding: '10px 16px',
                  background: 'var(--bg-hover)',
                  border: '1px solid var(--border)',
                  borderRadius: '6px',
                  color: 'var(--text-primary)',
                  cursor: 'pointer',
                  fontSize: '14px'
                }}
              >
                取消
              </button>
              <button
                onClick={handleCreateKB}
                disabled={!newKBId || !newKBName || loading}
                style={{
                  padding: '10px 16px',
                  background: newKBId && newKBName && !loading ? 'var(--primary)' : 'var(--bg-hover)',
                  border: 'none',
                  borderRadius: '6px',
                  color: 'white',
                  cursor: newKBId && newKBName && !loading ? 'pointer' : 'not-allowed',
                  fontSize: '14px'
                }}
              >
                {loading ? '创建中...' : '创建'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
