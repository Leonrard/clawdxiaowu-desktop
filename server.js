import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { exec, spawn } from 'child_process';
import { MongoClient, ObjectId } from 'mongodb';
import { parseDocument } from './documentParser.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 5000;

// MongoDB 连接配置
const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const DB_NAME = 'ai_agent_workspace';

let db;
let mongoClient;

// 中间件
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/downloads', express.static('/root/downloads'));

// 确保上传目录存在
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// 配置 multer 用于文件上传
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ storage });

// 连接 MongoDB
async function connectDB() {
  try {
    mongoClient = new MongoClient(MONGODB_URI);
    await mongoClient.connect();
    db = mongoClient.db(DB_NAME);
    console.log('✅ MongoDB 连接成功');
    
    // 创建索引
    await db.collection('tasks').createIndex({ createdAt: -1 });
    await db.collection('messages').createIndex({ taskId: 1, createdAt: 1 });
    
    return true;
  } catch (error) {
    console.error('❌ MongoDB 连接失败:', error.message);
    console.log('⚠️  将使用内存模式运行');
    return false;
  }
}

// 初始化默认数据
async function initDefaultData() {
  const count = await db.collection('tasks').countDocuments();
  if (count === 0) {
    const defaultTasks = [
      {
        title: '分析销售数据报表',
        status: 'progress',
        group: 'in_progress',
        createdAt: new Date(Date.now() - 10 * 60 * 1000)
      },
      {
        title: '整理下载文件夹',
        status: 'progress',
        group: 'in_progress',
        createdAt: new Date(Date.now() - 30 * 60 * 1000)
      },
      {
        title: '生成旅行攻略PDF',
        status: 'completed',
        group: 'today',
        createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000)
      },
      {
        title: '整理桌面文件',
        status: 'completed',
        group: 'today',
        createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000)
      },
      {
        title: '制作PPT演示文稿',
        status: 'completed',
        group: 'history',
        createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000)
      },
      {
        title: '调研报告生成',
        status: 'error',
        group: 'history',
        createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000)
      }
    ];
    await db.collection('tasks').insertMany(defaultTasks);
    console.log('📦 初始化数据已插入');
  }
}

// ============ API 接口 ============

// 获取任务列表
app.get('/api/tasks', async (req, res) => {
  try {
    if (!db) {
      return res.json({ success: true, tasks: [] });
    }
    const tasks = await db.collection('tasks')
      .find({})
      .sort({ createdAt: -1 })
      .toArray();
    
    // 格式化时间
    const formattedTasks = tasks.map(task => ({
      ...task,
      _id: task._id.toString(),
      time: formatTimeAgo(task.createdAt)
    }));
    
    res.json({ success: true, tasks: formattedTasks });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 创建新任务
app.post('/api/tasks', async (req, res) => {
  try {
    const { title } = req.body;
    const task = {
      title: title || '新任务',
      status: 'pending',
      group: 'in_progress',
      createdAt: new Date(),
      updatedAt: new Date()
    };
    
    if (db) {
      const result = await db.collection('tasks').insertOne(task);
      task._id = result.insertedId;
    }
    
    res.json({ success: true, task: { ...task, time: '刚刚' } });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 更新任务
app.put('/api/tasks/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    if (db) {
      await db.collection('tasks').updateOne(
        { _id: new ObjectId(id) },
        { $set: { ...updates, updatedAt: new Date() } }
      );
    }
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 删除任务
app.delete('/api/tasks/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    if (db) {
      await db.collection('tasks').deleteOne({ _id: new ObjectId(id) });
    }
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 获取任务消息
app.get('/api/tasks/:id/messages', async (req, res) => {
  try {
    const { id } = req.params;
    
    if (db) {
      const messages = await db.collection('messages')
        .find({ taskId: id })
        .sort({ createdAt: 1 })
        .toArray();
      
      const formattedMessages = messages.map(m => ({
        ...m,
        _id: m._id.toString()
      }));
      
      return res.json({ success: true, messages: formattedMessages });
    }
    
    res.json({ success: true, messages: [] });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 发送消息
app.post('/api/chat', async (req, res) => {
  try {
    const { message, taskId, files, imageUrls = [], history = [] } = req.body;
    
    // ============ 任务状态管理 ============
    // 发消息时：将任务状态设为"进行中"
    let activeTaskId = taskId;
    
    if (db && taskId) {
      // 1. 发消息时，立即将任务状态设为"进行中"
      await db.collection('tasks').updateOne(
        { _id: new ObjectId(taskId) },
        { $set: { status: 'progress', group: 'in_progress', updatedAt: new Date() } }
      );
      console.log(`📋 任务 ${taskId} → progress（发消息时）`);
    }
    // ============ 任务状态管理结束 ============
    
    // 检查是否包含图片URL（用于图像理解）- 现在由前端处理，这里只记录日志
    if (imageUrls && imageUrls.length > 0) {
      console.log(`🖼️ 检测到 ${imageUrls.length} 张图片，前端将单独调用图像识别技能`);
    }
    
    // 解析附件内容
    let attachmentContent = '';
    let parsedFiles = [];
    
    if (files && files.length > 0) {
      for (const file of files) {
        // 检查是否是已上传的文件（包含路径）
        if (file.path && fs.existsSync(file.path)) {
          try {
            const parsed = await parseDocument(file.path);
            attachmentContent += parsed.content;
            parsedFiles.push({
              name: file.name,
              type: parsed.type,
              parsed: true
            });
            console.log(`📄 已解析附件: ${file.name}`);
          } catch (parseError) {
            console.error(`解析附件失败 ${file.name}:`, parseError.message);
            parsedFiles.push({
              name: file.name,
              type: '解析失败',
              error: parseError.message
            });
          }
        }
      }
    }
    
    // 构建完整的用户消息（包含附件内容）
    const fullMessage = message + attachmentContent;
    
    // 构建历史对话上下文
    let historyContext = '';
    if (history && history.length > 0) {
      historyContext = history
        .filter(m => m.role !== 'system')
        .map(m => `${m.role === 'user' ? '用户' : '助手'}: ${m.content}`)
        .join('\n\n');
    }
    
    // 构建完整的对话上下文
    const fullContext = historyContext 
      ? `以下是之前的对话历史：\n\n${historyContext}\n\n---\n\n用户最新消息：\n${fullMessage}`
      : fullMessage;
    
    // 保存用户消息
    if (db && taskId) {
      await db.collection('messages').insertOne({
        taskId,
        role: 'user',
        content: message,
        files: parsedFiles.length > 0 ? parsedFiles : files,
        createdAt: new Date()
      });
    }
    
    // 调用 Clawdbot Agent 处理（异步）
    let response = `收到！我已经理解你的需求。`;
    try {
      // 使用固定会话 ID 复用会话（更快）
      const command = `openclaw agent --local --agent main --session-id "ai-workspace-chat" --message ${JSON.stringify(fullContext)} --json`;
      console.log('🤖 调用 Clawdbot Agent...');
      console.log('📚 历史消息数:', history.length);
      
      const result = await new Promise((resolve, reject) => {
        exec(command, {
          encoding: 'utf-8',
          timeout: 60000,
          maxBuffer: 10 * 1024 * 1024
        }, (error, stdout, stderr) => {
          if (error) {
            reject(error);
          } else {
            resolve(stdout);
          }
        });
      });
      
      // 尝试解析 JSON，处理可能的日志输出
      const jsonMatch = result.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          const aiData = JSON.parse(jsonMatch[0]);
          if (aiData && aiData.payloads && aiData.payloads.length > 0) {
            response = aiData.payloads[0].text || `收到！我已经理解你的需求。`;
          } else {
            response = result.trim();
          }
        } catch (e) {
          response = result.trim();
        }
      } else {
        response = result.trim();
      }
      
      console.log('✅ Agent 处理完成');
    } catch (aiError) {
      console.error('Clawdbot调用失败:', aiError.message);
      response = `收到！我已经理解你的需求。\n\n`;
      if (parsedFiles.length > 0) {
        response += `已解析 ${parsedFiles.length} 个附件。\n`;
      }
      response += `正在处理中，请稍候...`;
    }
    
    // 保存AI回复
    if (db && activeTaskId) {
      await db.collection('messages').insertOne({
        taskId: activeTaskId,
        role: 'assistant',
        content: response,
        createdAt: new Date()
      });
      
      // AI回复后，将任务状态设为"已完成"
      await db.collection('tasks').updateOne(
        { _id: new ObjectId(activeTaskId) },
        { $set: { status: 'completed', group: 'today', updatedAt: new Date() } }
      );
      console.log(`📋 任务 ${activeTaskId} → completed（AI回复完成）`);
    }
    
    res.json({ success: true, response, parsedFiles, activeTaskId });
  } catch (error) {
    console.error('处理消息失败:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 文件上传API
app.post('/api/upload', upload.array('files'), async (req, res) => {
  try {
    const files = req.files.map(file => ({
      filename: file.filename,
      originalname: file.originalname,
      path: file.path,
      size: file.size
    }));
    
    res.json({ success: true, files });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============ 文件管理 API ============

// 文件存储目录
const FILE_DOWNLOAD_DIR = '/root/downloads';

// 确保目录存在
if (!fs.existsSync(FILE_DOWNLOAD_DIR)) {
  fs.mkdirSync(FILE_DOWNLOAD_DIR, { recursive: true });
}

// 格式化文件大小
function formatFileSize(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

// 获取文件列表
app.get('/api/files', (req, res) => {
  try {
    if (!fs.existsSync(FILE_DOWNLOAD_DIR)) {
      return res.json({ success: true, files: [] });
    }
    
    const files = fs.readdirSync(FILE_DOWNLOAD_DIR)
      .filter(name => {
        const filePath = path.join(FILE_DOWNLOAD_DIR, name);
        return fs.statSync(filePath).isFile();
      })
      .map(name => {
        const filePath = path.join(FILE_DOWNLOAD_DIR, name);
        const stat = fs.statSync(filePath);
        return {
          name,
          size: formatFileSize(stat.size),
          time: stat.mtime.toLocaleString('zh-CN')
        };
      })
      .sort((a, b) => b.name.localeCompare(a.name)); // 按时间倒序（最新在前）
    
    res.json({ success: true, files });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 下载文件
app.get('/api/files/download/:filename', (req, res) => {
  try {
    const { filename } = req.params;
    const filePath = path.join(FILE_DOWNLOAD_DIR, filename);
    
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, error: '文件不存在' });
    }
    
    res.download(filePath, filename);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 删除文件
app.delete('/api/files/:filename', (req, res) => {
  try {
    const { filename } = req.params;
    const filePath = path.join(FILE_DOWNLOAD_DIR, filename);
    
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, error: '文件不存在' });
    }
    
    fs.unlinkSync(filePath);
    res.json({ success: true, message: '文件已删除' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 上传文件
const fileUpload = multer({ 
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, FILE_DOWNLOAD_DIR);
    },
    filename: (req, file, cb) => {
      // 保留原文件名
      cb(null, file.originalname);
    }
  })
});

app.post('/api/files/upload', fileUpload.single('file'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: '请选择文件' });
    }
    
    res.json({ 
      success: true, 
      file: {
        name: req.file.filename,
        size: formatFileSize(req.file.size),
        time: new Date().toLocaleString('zh-CN')
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============ 文件管理 API 结束 ============

// 辅助函数：格式化时间
function formatTimeAgo(date) {
  const now = new Date();
  const diff = now - new Date(date);
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes}分钟前`;
  if (hours < 24) return `${hours}小时前`;
  if (days === 1) return '昨天';
  return `${days}天前`;
}

// ============ 图像识别 API ============
app.post('/api/image-understand', async (req, res) => {
  try {
    const { url } = req.body;
    
    if (!url) {
      return res.status(400).json({ success: false, error: '请提供图片URL' });
    }
    
    console.log(`🖼️ 图像识别: ${url}`);
    
    // 调用图像识别Python脚本
    const skillInput = JSON.stringify({ url });
    
    try {
      const skillResult = await new Promise((resolve, reject) => {
        exec(
          `python3 /root/.openclaw/workspace/skills/image-understanding/main.py << 'EOF'\n${skillInput}\nEOF`,
          { encoding: 'utf-8', timeout: 90000 },
          (error, stdout, stderr) => {
            if (error) reject(error);
            else resolve(stdout);
          }
        );
      }).then(stdout => stdout.trim());
      
      const skillData = JSON.parse(skillResult);
      
      if (skillData.success) {
        res.json({ success: true, description: skillData.description });
      } else {
        res.json({ success: false, error: skillData.error || '识别失败' });
      }
    } catch (execError) {
      console.error('图像识别执行失败:', execError.message);
      res.json({ success: false, error: '识别服务暂时不可用' });
    }
    
  } catch (error) {
    console.error('图像识别失败:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});
// ============ 图像识别 API 结束 ============

// 启动服务器
async function start() {
  // 连接数据库
  await connectDB();
  
  if (db) {
    await initDefaultData();
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Server running on http://0.0.0.0:${PORT}`);
    console.log(`📁 File uploads available at http://0.0.0.0:${PORT}/uploads`);
    if (db) {
      console.log(`🗄️  MongoDB connected: ${DB_NAME}`);
    } else {
      console.log(`⚠️  MongoDB 未连接，使用内存模式`);
    }
  });
}

start();

// ============ 技能管理 API ============

// 技能存储路径
const WORKSPACE_SKILLS_DIR = '/root/.openclaw/workspace/skills';
const OPENCLAW_SKILLS_DIR = '/root/.nvm/versions/node/v22.22.0/lib/node_modules/openclaw/skills';

// 读取技能信息
function readSkillInfo(skillPath) {
  try {
    const skillMdPath = path.join(skillPath, 'SKILL.md');
    if (fs.existsSync(skillMdPath)) {
      const content = fs.readFileSync(skillMdPath, 'utf-8');
      // 解析 YAML 头部
      const yamlMatch = content.match(/^---\n([\s\S]*?)\n---/);
      if (yamlMatch) {
        const yamlContent = yamlMatch[1];
        const info = {
          name: path.basename(skillPath),
          path: skillPath,
          description: '',
          keywords: []
        };
        
        // 提取 name 和 description
        const nameMatch = yamlContent.match(/name:\s*(.+)/);
        const descMatch = yamlContent.match(/description:\s*(.+)/);
        
        if (nameMatch) info.name = nameMatch[1].trim();
        if (descMatch) info.description = descMatch[1].trim();
        
        return info;
      }
    }
    return {
      name: path.basename(skillPath),
      path: skillPath,
      description: path.basename(skillPath),
      keywords: []
    };
  } catch (error) {
    return null;
  }
}

// 获取所有技能列表
app.get('/api/skills', async (req, res) => {
  try {
    const skills = [];
    
    // 读取工作区技能
    if (fs.existsSync(WORKSPACE_SKILLS_DIR)) {
      const workspaceDirs = fs.readdirSync(WORKSPACE_SKILLS_DIR);
      for (const dir of workspaceDirs) {
        const skillPath = path.join(WORKSPACE_SKILLS_DIR, dir);
        if (fs.statSync(skillPath).isDirectory()) {
          const info = readSkillInfo(skillPath);
          if (info) {
            skills.push({
              ...info,
              source: 'workspace',
              installed: true
            });
          }
        }
      }
    }
    
    // 读取 OpenClaw 内置技能
    if (fs.existsSync(OPENCLAW_SKILLS_DIR)) {
      const openclawDirs = fs.readdirSync(OPENCLAW_SKILLS_DIR);
      for (const dir of openclawDirs) {
        const skillPath = path.join(OPENCLAW_SKILLS_DIR, dir);
        if (fs.statSync(skillPath).isDirectory()) {
          // 跳过已安装的工作区技能
          const isWorkspace = skills.some(s => s.source === 'workspace' && s.name === dir);
          if (!isWorkspace) {
            const info = readSkillInfo(skillPath);
            if (info) {
              skills.push({
                ...info,
                source: 'openclaw',
                installed: false
              });
            }
          }
        }
      }
    }
    
    res.json({ success: true, skills });
  } catch (error) {
    console.error('获取技能列表失败:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 安装技能（上传 zip 文件）
app.post('/api/skills/install', upload.single('skillFile'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: '请上传技能文件' });
    }
    
    const skillFile = req.file;
    const extname = path.extname(skillFile.originalname);
    
    if (extname !== '.zip') {
      // 删除非 zip 文件
      fs.unlinkSync(skillFile.path);
      return res.status(400).json({ success: false, error: '仅支持 zip 格式' });
    }
    
    // 解压到临时目录（异步）
    const tempDir = path.join(__dirname, 'temp_skills', Date.now().toString());
    fs.mkdirSync(tempDir, { recursive: true });
    
    // 异步解压
    await new Promise((resolve, reject) => {
      exec(
        `unzip -o "${skillFile.path}" -d "${tempDir}"`,
        (error, stdout, stderr) => {
          if (error) reject(error);
          else resolve(stdout);
        }
      );
    });
    
    // 查找解压后的技能目录
    const extractedDirs = fs.readdirSync(tempDir);
    let skillDir = null;
    let skillName = null;
    
    for (const dir of extractedDirs) {
      const dirPath = path.join(tempDir, dir);
      if (fs.statSync(dirPath).isDirectory()) {
        const skillMdPath = path.join(dirPath, 'SKILL.md');
        if (fs.existsSync(skillMdPath)) {
          skillDir = dirPath;
          skillName = dir;
          break;
        }
      }
    }
    
    if (!skillDir) {
      // 清理临时文件
      fs.rmSync(tempDir, { recursive: true, force: true });
      fs.unlinkSync(skillFile.path);
      return res.status(400).json({ success: false, error: '无效的技能包，缺少 SKILL.md' });
    }
    
    // 移动到工作区技能目录
    const targetDir = path.join(WORKSPACE_SKILLS_DIR, skillName);
    
    // 如果已存在，先删除
    if (fs.existsSync(targetDir)) {
      fs.rmSync(targetDir, { recursive: true, force: true });
    }
    
    fs.renameSync(skillDir, targetDir);
    
    // 清理临时文件
    fs.rmSync(tempDir, { recursive: true, force: true });
    fs.unlinkSync(skillFile.path);
    
    // 读取技能信息
    const skillInfo = readSkillInfo(targetDir);
    
    console.log(`✅ 技能已安装: ${skillName}`);
    
    res.json({ 
      success: true, 
      message: '技能安装成功',
      skill: {
        ...skillInfo,
        source: 'workspace',
        installed: true
      }
    });
  } catch (error) {
    console.error('安装技能失败:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 卸载技能
app.delete('/api/skills/:skillName', async (req, res) => {
  try {
    const { skillName } = req.params;
    const skillPath = path.join(WORKSPACE_SKILLS_DIR, skillName);
    
    if (!fs.existsSync(skillPath)) {
      return res.status(404).json({ success: false, error: '技能不存在' });
    }
    
    // 检查是否为内置技能
    const openclawSkillPath = path.join(OPENCLAW_SKILLS_DIR, skillName);
    if (fs.existsSync(openclawSkillPath)) {
      return res.status(403).json({ success: false, error: '无法卸载内置技能' });
    }
    
    // 删除技能目录
    fs.rmSync(skillPath, { recursive: true, force: true });
    
    console.log(`✅ 技能已卸载: ${skillName}`);
    
    res.json({ success: true, message: '技能已卸载' });
  } catch (error) {
    console.error('卸载技能失败:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============ 技能管理 API 结束 ============

