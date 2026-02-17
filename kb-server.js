import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { exec as execCmd } from 'child_process';
import { promisify } from 'util';

const exec = promisify(execCmd);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// File upload config
const upload = multer({ 
  dest: path.join(__dirname, 'uploads/'),
  limits: { fileSize: 50 * 1024 * 1024 } // 50MB
});

// Ensure directories exist
['uploads', 'knowledge_bases'].forEach(dir => {
  const dirPath = path.join(__dirname, dir);
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
});

// Knowledge base script
const KB_SCRIPT = path.join(__dirname, 'knowledge_base.py');

// ============ Knowledge Base APIs ============

// List all knowledge bases
app.get('/api/knowledge-bases', async (req, res) => {
  try {
    const { stdout } = await exec(
      `python3 ${KB_SCRIPT} list`,
      { encoding: 'utf-8' }
    );
    const kbs = JSON.parse(stdout);
    res.json({ success: true, data: kbs });
  } catch (error) {
    console.error('Error listing knowledge bases:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Create knowledge base
app.post('/api/knowledge-bases', async (req, res) => {
  try {
    const { kb_id, name } = req.body;
    
    if (!kb_id || !name) {
      return res.status(400).json({ success: false, error: 'kb_id and name are required' });
    }
    
    const { stdout } = await exec(
      `python3 ${KB_SCRIPT} create --kb "${kb_id}" --name "${name}"`,
      { encoding: 'utf-8' }
    );
    
    const result = JSON.parse(stdout);
    res.json(result);
  } catch (error) {
    console.error('Error creating knowledge base:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get knowledge base info
app.get('/api/knowledge-bases/:kb_id', async (req, res) => {
  try {
    const { kb_id } = req.params;
    
    const { stdout } = await exec(
      `python3 ${KB_SCRIPT} info --kb "${kb_id}"`,
      { encoding: 'utf-8' }
    );
    
    const info = JSON.parse(stdout);
    res.json({ success: true, data: info });
  } catch (error) {
    console.error('Error getting knowledge base info:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Upload file to knowledge base
app.post('/api/knowledge-bases/:kb_id/files', upload.single('file'), async (req, res) => {
  try {
    const { kb_id } = req.params;
    const { chunk_size, chunk_overlap } = req.body;
    
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No file uploaded' });
    }
    
    // 方式1：直接解析（保留原有功能）
    if (chunk_size || chunk_overlap) {
      let cmd = `python3 ${KB_SCRIPT} add --kb "${kb_id}" --file "${req.file.path}"`;
      if (chunk_size) cmd += ` --chunk-size ${chunk_size}`;
      if (chunk_overlap) cmd += ` --chunk-overlap ${chunk_overlap}`;
      
      const { stdout, stderr } = await exec(cmd, { encoding: 'utf-8', timeout: 600 });
      
      // Clean up temp file
      try { fs.unlinkSync(req.file.path); } catch(e) {}
      
      const result = JSON.parse(stdout);
      res.json(result);
    } else {
      // 方式2：仅上传文件到KB目录，返回文件信息
      const kb_dir = path.join(__dirname, 'knowledge_bases', kb_id);
      if (!fs.existsSync(kb_dir)) {
        fs.mkdirSync(kb_dir, { recursive: true });
      }
      
      const destPath = path.join(kb_dir, req.file.originalname || req.file.filename);
      fs.copyFileSync(req.file.path, destPath);
      
      // Clean up temp file
      try { fs.unlinkSync(req.file.path); } catch(e) {}
      
      res.json({ 
        success: true, 
        file: path.basename(destPath),
        status: 'pending'  // 待解析
      });
    }
  } catch (error) {
    console.error('Error adding file:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 解析文件（生成向量）
app.post('/api/knowledge-bases/:kb_id/files/:filename/parse', async (req, res) => {
  try {
    const { kb_id, filename } = req.params;
    const { chunk_size, chunk_overlap } = req.body;
    
    // 查找文件路径
    const kb_dir = path.join(__dirname, 'knowledge_bases', kb_id);
    const filePath = path.join(kb_dir, filename);
    
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, error: '文件不存在' });
    }
    
    let cmd = `python3 ${KB_SCRIPT} add --kb "${kb_id}" --file "${filePath}"`;
    if (chunk_size) cmd += ` --chunk-size ${chunk_size}`;
    if (chunk_overlap) cmd += ` --chunk-overlap ${chunk_overlap}`;
    
    const { stdout, stderr } = await exec(cmd, { encoding: 'utf-8', timeout: 600 });
    
    const result = JSON.parse(stdout);
    res.json(result);
  } catch (error) {
    console.error('Error parsing file:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Search knowledge base
app.post('/api/knowledge-bases/:kb_id/search', async (req, res) => {
  try {
    const { kb_id } = req.params;
    const { query, top_k } = req.body;
    
    if (!query) {
      return res.status(400).json({ success: false, error: 'Query is required' });
    }
    
    // Write query to temp file
    const tempFile = path.join(__dirname, `uploads/search_${Date.now()}.txt`);
    fs.writeFileSync(tempFile, query, 'utf-8');
    
    let cmd = `python3 ${KB_SCRIPT} search --kb "${kb_id}" --query-file "${tempFile}"`;
    if (top_k) cmd += ` --top-k ${top_k}`;
    
    const { stdout, stderr } = await exec(cmd, { encoding: 'utf-8', timeout: 60 });
    
    // Clean up temp file
    try { fs.unlinkSync(tempFile); } catch(e) {}
    
    const results = JSON.parse(stdout);
    res.json({ success: true, data: results });
  } catch (error) {
    console.error('Error searching:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Delete file from knowledge base
app.delete('/api/knowledge-bases/:kb_id/files/:filename', async (req, res) => {
  try {
    const { kb_id, filename } = req.params;
    
    const { stdout } = await exec(
      `python3 ${KB_SCRIPT} delete --kb "${kb_id}" --file "${filename}"`,
      { encoding: 'utf-8' }
    );
    
    const result = JSON.parse(stdout);
    res.json(result);
  } catch (error) {
    console.error('Error deleting file:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Delete knowledge base
app.delete('/api/knowledge-bases/:kb_id', async (req, res) => {
  try {
    const { kb_id } = req.params;
    
    const { stdout } = await exec(
      `python3 ${KB_SCRIPT} delete-kb --kb "${kb_id}"`,
      { encoding: 'utf-8' }
    );
    
    const result = JSON.parse(stdout);
    res.json(result);
  } catch (error) {
    console.error('Error deleting knowledge base:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============ Frontend ============

app.get('/', (req, res) => {
  res.send(`
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>知识库管理后台</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Microsoft YaHei', sans-serif;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      min-height: 100vh;
      padding: 20px;
    }
    .container {
      max-width: 1400px;
      margin: 0 auto;
      background: white;
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 20px 60px rgba(0,0,0,0.3);
    }
    .header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 24px 30px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .header h1 { font-size: 24px; }
    .header .badge {
      background: rgba(255,255,255,0.2);
      padding: 6px 14px;
      border-radius: 20px;
      font-size: 14px;
    }
    .main { display: flex; min-height: 600px; }
    .sidebar {
      width: 280px;
      background: #f8f9fa;
      border-right: 1px solid #eee;
      padding: 20px;
    }
    .sidebar h3 {
      font-size: 14px;
      color: #666;
      margin-bottom: 15px;
    }
    .kb-item {
      padding: 14px;
      margin-bottom: 10px;
      background: white;
      border: 2px solid transparent;
      border-radius: 10px;
      cursor: pointer;
      transition: all 0.2s;
    }
    .kb-item:hover { border-color: #667eea; }
    .kb-item.active {
      background: rgba(102, 126, 234, 0.1);
      border-color: #667eea;
    }
    .kb-item .name { font-weight: 600; margin-bottom: 4px; }
    .kb-item .info { font-size: 12px; color: #888; }
    .content { flex: 1; padding: 30px; }
    .btn {
      padding: 10px 20px;
      background: #667eea;
      color: white;
      border: none;
      border-radius: 8px;
      cursor: pointer;
      font-size: 14px;
      transition: background 0.2s;
    }
    .btn:hover { background: #5a6fd6; }
    .btn:disabled { background: #ccc; cursor: not-allowed; }
    .btn-danger { background: #ef4444; }
    .btn-danger:hover { background: #dc2626; }
    .btn-secondary { background: #6b7280; }
    .btn-secondary:hover { background: #4b5563; }
    .card {
      background: #f8f9fa;
      border-radius: 12px;
      padding: 20px;
      margin-bottom: 20px;
    }
    .card h4 { margin-bottom: 15px; color: #333; }
    .form-group { margin-bottom: 15px; }
    .form-group label { display: block; margin-bottom: 6px; font-size: 14px; color: #555; }
    .form-group input, .form-group select {
      width: 100%;
      padding: 10px 14px;
      border: 1px solid #ddd;
      border-radius: 8px;
      font-size: 14px;
    }
    .form-row { display: flex; gap: 15px; }
    .form-row .form-group { flex: 1; }
    .file-list { margin-top: 15px; }
    .file-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px;
      background: white;
      border-radius: 8px;
      margin-bottom: 8px;
    }
    .file-item .name { font-weight: 500; }
    .file-item .meta { font-size: 12px; color: #888; }
    .search-box {
      display: flex;
      gap: 10px;
      margin-bottom: 20px;
    }
    .search-box input {
      flex: 1;
      padding: 12px 16px;
      border: 2px solid #eee;
      border-radius: 10px;
      font-size: 15px;
    }
    .search-box input:focus { outline: none; border-color: #667eea; }
    .result-item {
      padding: 15px;
      background: white;
      border-radius: 10px;
      margin-bottom: 12px;
    }
    .result-item .score {
      font-size: 12px;
      color: #667eea;
      margin-bottom: 8px;
    }
    .result-item .content { 
      padding: 0; 
      color: #333; 
      line-height: 1.7;
    }
    .result-item .source {
      font-size: 12px;
      color: #888;
      margin-top: 10px;
    }
    .empty {
      text-align: center;
      padding: 60px;
      color: #888;
    }
    .loading {
      text-align: center;
      padding: 40px;
      color: #667eea;
    }
    .modal-overlay {
      position: fixed;
      top: 0; left: 0; right: 0; bottom: 0;
      background: rgba(0,0,0,0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
    }
    .modal {
      background: white;
      padding: 30px;
      border-radius: 16px;
      width: 450px;
    }
    .modal h3 { margin-bottom: 20px; }
    .modal .actions { display: flex; gap: 12px; justify-content: flex-end; margin-top: 20px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>📚 知识库管理后台</h1>
      <span class="badge">端口 3000</span>
    </div>
    <div class="main">
      <div class="sidebar">
        <h3>知识库列表 (<span id="kbCount">0</span>)</h3>
        <div id="kbList"></div>
        <button class="btn" style="width:100%;margin-top:10px;" onclick="showCreateModal()">+ 创建知识库</button>
      </div>
      <div class="content" id="content">
        <div class="empty">👈 点击左侧知识库查看详情</div>
      </div>
    </div>
  </div>

  <!-- Create Modal -->
  <div id="createModal" class="modal-overlay" style="display:none;">
    <div class="modal">
      <h3>创建知识库</h3>
      <div class="form-group">
        <label>知识库ID (英文)</label>
        <input type="text" id="newKbId" placeholder="my-knowledge-base">
      </div>
      <div class="form-group">
        <label>知识库名称</label>
        <input type="text" id="newKbName" placeholder="我的知识库">
      </div>
      <div class="actions">
        <button class="btn btn-secondary" onclick="hideCreateModal()">取消</button>
        <button class="btn" onclick="createKB()">创建</button>
      </div>
    </div>
  </div>

  <script>
    const API = '';
    let knowledgeBases = [];
    let selectedKB = null;

    async function loadKBs() {
      const res = await fetch('/api/knowledge-bases');
      const data = await res.json();
      knowledgeBases = data.data || [];
      renderKBList();
    }

    function renderKBList() {
      document.getElementById('kbCount').textContent = knowledgeBases.length;
      const list = document.getElementById('kbList');
      list.innerHTML = knowledgeBases.map(kb => \`
        <div class="kb-item \${selectedKB === kb.kb_id ? 'active' : ''}" onclick="selectKB('\${kb.kb_id}')">
          <div class="name">\${kb.name}</div>
          <div class="info">\${kb.files?.length || 0} 个文件 · \${kb.chunk_count || 0} 个文本块</div>
        </div>
      \`).join('');
    }

    async function selectKB(kbId) {
      selectedKB = kbId;
      renderKBList();
      renderKBDetail();
    }

    async function renderKBDetail() {
      const res = await fetch('/api/knowledge-bases/' + selectedKB);
      const data = await res.json();
      const kb = data.data;
      
      document.getElementById('content').innerHTML = \`
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <div>
              <h2 style="margin-bottom:8px;">\${kb.name}</h2>
              <div style="font-size:13px;color:#666;">
                ID: \${kb.kb_id} · 分块: \${kb.config?.chunk_size} · 重叠: \${kb.config?.chunk_overlap}
              </div>
            </div>
            <button class="btn btn-danger" onclick="deleteKB('\${kb.kb_id}')">删除知识库</button>
          </div>
        </div>

        <div class="card">
          <h4>📤 上传文件</h4>
          <div class="form-row">
            <div class="form-group">
              <label>分块大小</label>
              <input type="number" id="chunkSize" value="\${kb.config?.chunk_size || 500}">
            </div>
            <div class="form-group">
              <label>重叠字符</label>
              <input type="number" id="chunkOverlap" value="\${kb.config?.chunk_overlap || 50}">
            </div>
          </div>
          <input type="file" id="uploadFile" accept=".pdf,.docx,.doc,.txt,.md" onchange="handleUpload(event)" style="margin-top:10px;">
        </div>

        \${kb.files?.length ? \`
        <div class="card">
          <h4>📄 已上传文件</h4>
          <div class="file-list">
            \${kb.files.map(f => \`
              <div class="file-item">
                <div>
                  <div class="name">\${f.name}</div>
                  <div class="meta">\${f.chunk_count > 0 ? f.chunk_count + ' 个文本块 · ' + f.added_at?.split('T')[0] : '待解析'}</div>
                </div>
                <div>
                  <button class="btn" style="padding:4px 8px;font-size:11px;margin-right:4px;background:#6b7280;" onclick="previewFile(\\'' + kb.kb_id + '\\',\\'' + f.name + '\\')">预览</button>
                  <button class="btn" style="padding:4px 8px;font-size:11px;margin-right:4px;background:\${f.chunk_count > 0 ? '#10b981' : '#f59e0b'};" onclick="parseFile(\\'' + kb.kb_id + '\\',\\'' + f.name + '\\')">\${f.chunk_count > 0 ? '重解析' : '解析'}</button>
                  <button class="btn btn-danger" style="padding:4px 8px;font-size:11px;" onclick="deleteFile(\\'' + kb.kb_id + '\\',\\'' + f.name + '\\')">删除</button>
                </div>
              </div>
            \`).join('')}
          </div>
        </div>
        \` : ''}

        <div class="card">
          <h4>🔍 知识检索</h4>
          <div class="search-box">
            <input type="text" id="searchQuery" placeholder="输入查询内容..." onkeypress="if(event.key==='Enter')search()">
            <button class="btn" onclick="search()">搜索</button>
          </div>
          <div id="searchResults"></div>
        </div>
      \`;
    }

    function showCreateModal() {
      document.getElementById('createModal').style.display = 'flex';
    }

    function hideCreateModal() {
      document.getElementById('createModal').style.display = 'none';
    }

    async function createKB() {
      const kb_id = document.getElementById('newKbId').value.trim();
      const name = document.getElementById('newKbName').value.trim();
      
      if (!kb_id || !name) return alert('请填写完整信息');
      
      const res = await fetch('/api/knowledge-bases', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ kb_id, name })
      });
      
      const data = await res.json();
      if (data.success) {
        hideCreateModal();
        loadKBs();
        selectKB(kb_id);
      } else {
        alert('创建失败: ' + data.error);
      }
    }

    async function deleteKB(kbId) {
      if (!confirm('确定要删除这个知识库吗？')) return;
      
      const res = await fetch('/api/knowledge-bases/' + kbId, { method: 'DELETE' });
      const data = await res.json();
      
      if (data.success) {
        selectedKB = null;
        loadKBs();
        document.getElementById('content').innerHTML = '<div class="empty">👈 点击左侧知识库查看详情</div>';
      } else {
        alert('删除失败: ' + data.error);
      }
    }

    // 处理文件上传（自动解析+进度显示）
    async function uploadFile() {
      const fileInput = document.getElementById('uploadFile');
      if (!fileInput.files[0]) return;
      
      const file = fileInput.files[0];
      const formData = new FormData();
      formData.append('file', file);
      formData.append('chunk_size', document.getElementById('chunkSize')?.value || 500);
      formData.append('chunk_overlap', document.getElementById('chunkOverlap')?.value || 50);
      
      // 显示进度条
      const progressHtml = \`
        <div id="uploadProgress" style="margin-top:15px;padding:15px;background:#f0f9ff;border-radius:8px;">
          <div style="font-size:14px;margin-bottom:8px;">上传中: \${file.name}</div>
          <div style="background:#e0e0e0;border-radius:4px;height:20px;overflow:hidden;">
            <div id="progressBar" style="background:linear-gradient(90deg,#667eea,#764ba2);height:100%;width:0%;transition:width 0.3s;"></div>
          </div>
          <div id="progressText" style="font-size:12px;color:#666;margin-top:5px;">0%</div>
        </div>
      \`;
      
      // 移除旧的进度条
      const oldProgress = document.getElementById('uploadProgress');
      if (oldProgress) oldProgress.remove();
      
      // 添加进度条
      const uploadCard = document.querySelector('.card');
      uploadCard.insertAdjacentHTML('beforeend', progressHtml);
      
      // 使用XMLHttpRequest跟踪进度
      const xhr = new XMLHttpRequest();
      xhr.upload.onprogress = function(e) {
        if (e.lengthComputable) {
          const percent = Math.round((e.loaded / e.total) * 100);
          document.getElementById('progressBar').style.width = percent + '%';
          document.getElementById('progressText').textContent = percent + '%';
        }
      };
      
      xhr.onload = function() {
        fileInput.value = '';
        const progressDiv = document.getElementById('uploadProgress');
        if (progressDiv) progressDiv.remove();
        
        if (xhr.status === 200) {
          try {
            const data = JSON.parse(xhr.responseText);
            if (data.success) {
              renderKBDetail();
            } else {
              alert('上传失败: ' + data.error);
            }
          } catch(e) {
            alert('上传失败');
          }
        } else {
          alert('上传失败: ' + xhr.status);
        }
      };
      
      xhr.onerror = function() {
        const progressDiv = document.getElementById('uploadProgress');
        if (progressDiv) progressDiv.remove();
        alert('上传失败，请检查网络');
      };
      
      xhr.open('POST', '/api/knowledge-bases/' + selectedKB + '/files');
      xhr.send(formData);
    }

    // 预览文件
    async function previewFile(kbId, filename) {
      alert('预览功能开发中...');
    }

    // 解析文件（生成向量）
    async function parseFile(kbId, filename) {
      const chunkSize = document.getElementById('chunkSize')?.value || 500;
      const chunkOverlap = document.getElementById('chunkOverlap')?.value || 50;
      
      if (!confirm('确定要解析文件 "' + filename + '" 吗？')) return;
      
      try {
        const res = await fetch('/api/knowledge-bases/' + kbId + '/files/' + filename + '/parse', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({ 
            chunk_size: parseInt(chunkSize), 
            chunk_overlap: parseInt(chunkOverlap) 
          })
        });
        
        const data = await res.json();
        if (data.success) {
          alert('解析成功！生成了 ' + data.chunks + ' 个文本块');
          renderKBDetail();
        } else {
          alert('解析失败: ' + data.error);
        }
      } catch(e) {
        alert('解析失败: ' + e.message);
      }
    }

    async function deleteFile(kbId, filename) {
      if (!confirm('确定要删除文件 "' + filename + '" 吗？')) return;
      
      const res = await fetch('/api/knowledge-bases/' + kbId + '/files/' + filename, {
        method: 'DELETE'
      });
      
      const data = await res.json();
      if (data.success) {
        renderKBDetail();
      } else {
        alert('删除失败: ' + data.error);
      }
    }

    async function search() {
      const query = document.getElementById('searchQuery').value.trim();
      if (!query) return;
      
      const resultsDiv = document.getElementById('searchResults');
      resultsDiv.innerHTML = '<div class="loading">搜索中...</div>';
      
      try {
        const res = await fetch('/api/knowledge-bases/' + selectedKB + '/search', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({ query, top_k: 5 })
        });
        
        const data = await res.json();
        if (data.success && data.data.length) {
          resultsDiv.innerHTML = data.data.map(r => \`
            <div class="result-item">
              <div class="score">相似度: \${(r.score * 100).toFixed(1)}% · 来源: \${r.source}</div>
              <div class="content">\${r.content}</div>
            </div>
          \`).join('');
        } else {
          resultsDiv.innerHTML = '<div class="empty">未找到相关内容</div>';
        }
      } catch(e) {
        resultsDiv.innerHTML = '<div class="empty">搜索失败: ' + e.message + '</div>';
      }
    }

    loadKBs();
  </script>
</body>
</html>
  `);
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`
╔═══════════════════════════════════════════╗
║     📚 知识库管理后台已启动               ║
║     访问地址: http://localhost:${PORT}    ║
╚═══════════════════════════════════════════╝
  `);
});
