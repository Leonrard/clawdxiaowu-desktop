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

// ============ 消息提醒 API ============

// 获取提醒列表
app.get('/api/reminders', async (req, res) => {
  try {
    if (!db) {
      return res.json({ success: true, reminders: [], unreadCount: 0 });
    }
    
    const reminders = await db.collection('reminders')
      .find({})
      .sort({ createdAt: -1 })
      .toArray();
    
    const unreadCount = await db.collection('reminders').countDocuments({ read: false });
    
    const formattedReminders = reminders.map(r => ({
      ...r,
      _id: r._id.toString(),
      time: formatTimeAgo(r.createdAt)
    }));
    
    res.json({ 
      success: true, 
      reminders: formattedReminders,
      unreadCount 
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 创建提醒（仅保存，不发送通知）
app.post('/api/reminders', async (req, res) => {
  try {
    const { title, content, scheduledAt, notifyViaFeishu } = req.body;
    
    const reminder = {
      title: title || '提醒',
      content: content || '',
      scheduledAt: scheduledAt ? new Date(scheduledAt) : new Date(),
      createdAt: new Date(),
      read: false,
      notified: false  // 是否已发送通知
    };
    
    if (db) {
      const result = await db.collection('reminders').insertOne(reminder);
      reminder._id = result.insertedId;
    }
    
    res.json({ 
      success: true, 
      reminder: {
        ...reminder,
        _id: reminder._id?.toString() || Date.now().toString(),
        time: '刚刚'
      },
      message: '提醒已创建，将于指定时间发送通知'
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 发送提醒通知（供定时任务调用）
app.post('/api/reminders/:id/notify', async (req, res) => {
  try {
    const { id } = req.params;
    
    let reminder;
    if (db) {
      reminder = await db.collection('reminders').findOne({ _id: new ObjectId(id) });
    }
    
    if (!reminder) {
      return res.status(404).json({ success: false, error: '提醒不存在' });
    }
    
    // 更新为已发送通知
    if (db) {
      await db.collection('reminders').updateOne(
        { _id: new ObjectId(id) },
        { $set: { notified: true, notifiedAt: new Date() } }
      );
    }
    
    res.json({ 
      success: true, 
      reminder,
      message: '提醒通知已发送'
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 批量发送到时间提醒
app.post('/api/reminders/send-due', async (req, res) => {
  try {
    const now = new Date();
    
    if (!db) {
      return res.json({ success: true, sent: [], message: '无数据库连接' });
    }
    
    // 查找已到时但未发送的提醒
    const dueReminders = await db.collection('reminders')
      .find({ 
        scheduledAt: { $lte: now },
        notified: false
      })
      .toArray();
    
    const sent = [];
    for (const reminder of dueReminders) {
      // 更新为已发送
      await db.collection('reminders').updateOne(
        { _id: reminder._id },
        { $set: { notified: true, notifiedAt: now } }
      );
      sent.push({
        id: reminder._id.toString(),
        title: reminder.title,
        content: reminder.content
      });
    }
    
    res.json({ 
      success: true, 
      sent,
      message: `已发送 ${sent.length} 个提醒`
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 获取待执行的任务并执行
app.get('/api/reminders/pending-tasks', async (req, res) => {
  try {
    if (!db) {
      return res.json({ success: true, executed: [] });
    }
    
    const now = new Date();
    
    // 查找已到时的任务
    const tasks = await db.collection('reminders')
      .find({ 
        scheduledAt: { $lte: now },
        executed: false,
        taskResult: { $exists: false }
      })
      .toArray();
    
    const executed = [];
    for (const task of tasks) {
      // 模拟任务执行（实际可调用 AI 或其他服务）
      const result = await executeReminderTask(task);
      
      // 更新任务结果
      await db.collection('reminders').updateOne(
        { _id: task._id },
        { 
          $set: { 
            executed: true, 
            executedAt: now,
            taskResult: result,
            notified: true,
            notifiedAt: now
          }
        }
      );
      
      executed.push({
        id: task._id.toString(),
        title: task.title,
        result: result
      });
    }
    
    res.json({ 
      success: true, 
      executed,
      message: `已执行 ${executed.length} 个任务`
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 执行提醒任务的辅助函数
async function executeReminderTask(task) {
  // 根据任务类型执行不同的逻辑
  const title = task.title || '';
  const content = task.content || '';
  
  // 天气查询
  if (title.includes('天气')) {
    return await getWeatherInfo();
  }
  
  // AI大事汇报
  if (title.includes('AI') || title.includes('大事') || title.includes('新闻')) {
    return await getAINews();
  }
  
  // 默认返回任务内容
  return content || '任务已完成';
}

// 获取天气信息（示例）
async function getWeatherInfo() {
  try {
    const response = await fetch('https://wttr.in/Shanghai?format=j1');
    const data = await response.json();
    const current = data.current_condition[0];
    return `🌤️ 上海天气\n\n温度：${current.temp_C}°C\n体感：${current.FeelsLikeC}°C\n天气：${current.weatherDesc[0].value}\n风力：${current.windspeedKMH}km/h\n湿度：${current.humidity}%`;
  } catch (error) {
    return '天气查询失败，请稍后重试';
  }
}

// 获取AI新闻（示例）
async function getAINews() {
  try {
    // 这里可以调用搜索引擎 API
    // 简化版返回
    return `📰 上周AI重要动态\n\n1. OpenAI 发布新模型\n2. Claude 3 系列更新\n3. Google Gemini 重大升级\n4. 中国AI政策新动向\n\n（更多详情请访问 AI 新闻网站）`;
  } catch (error) {
    return '获取AI新闻失败，请稍后重试';
  }
}

// 标记提醒已读
app.put('/api/reminders/:id/read', async (req, res) => {
  try {
    const { id } = req.params;
    
    if (db) {
      await db.collection('reminders').updateOne(
        { _id: new ObjectId(id) },
        { $set: { read: true, readAt: new Date() } }
      );
    }
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 标记所有提醒已读
app.put('/api/reminders/read-all', async (req, res) => {
  try {
    if (db) {
      await db.collection('reminders').updateMany(
        { read: false },
        { $set: { read: true, readAt: new Date() } }
      );
    }
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 删除提醒
app.delete('/api/reminders/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    if (db) {
      await db.collection('reminders').deleteOne({ _id: new ObjectId(id) });
    }
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 发送消息 - SSE 流式版本
app.post('/api/chat/stream', async (req, res) => {
  try {
    const { message, taskId, files, imageUrls = [], history = [] } = req.body;
    
    // 设置 SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no'); // 禁用 nginx 缓冲
    
    const sendEvent = (data) => {
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };
    
    const sendProcess = (step, detail, progress = null) => {
      sendEvent({
        type: 'process',
        step,
        detail,
        progress,
        timestamp: new Date().toISOString()
      });
    };
    
    // ============ 任务状态管理 ============
    let activeTaskId = taskId;
    
    if (db && taskId) {
      await db.collection('tasks').updateOne(
        { _id: new ObjectId(taskId) },
        { $set: { status: 'progress', group: 'in_progress', updatedAt: new Date() } }
      );
      console.log(`📋 任务 ${taskId} → progress`);
    }
    
    // 发送处理过程
    sendProcess('start', '开始处理你的请求...', 0);
    
    // 检查图片
    if (imageUrls && imageUrls.length > 0) {
      sendProcess('images', `检测到 ${imageUrls.length} 张图片`, 10);
    }
    
    // 解析附件
    let attachmentContent = '';
    let parsedFiles = [];
    
    if (files && files.length > 0) {
      sendProcess('parsing', '正在解析附件...', 20);
      let parsedCount = 0;
      for (const file of files) {
        if (file.path && fs.existsSync(file.path)) {
          try {
            const parsed = await parseDocument(file.path);
            attachmentContent += parsed.content;
            parsedFiles.push({ name: file.name, type: parsed.type, parsed: true });
            parsedCount++;
            sendProcess('parsing', `已解析 ${parsedCount}/${files.length} 个附件`, 20 + (parsedCount / files.length) * 20);
          } catch (parseError) {
            parsedFiles.push({ name: file.name, type: '解析失败', error: parseError.message });
          }
        }
      }
    }
    
    // 构建消息
    const fullMessage = message + attachmentContent;
    let historyContext = '';
    if (history && history.length > 0) {
      historyContext = history
        .filter(m => m.role !== 'system')
        .map(m => `${m.role === 'user' ? '用户' : '助手'}: ${m.content}`)
        .join('\n\n');
    }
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
    
    sendProcess('thinking', 'AI 正在思考...', 50);
    
    // 调用 AI
    let response = `收到！我已经理解你的需求。`;
    let toolCalls = [];
    
    try {
      const command = `openclaw agent --local --agent main --session-id "ai-workspace-chat" --message ${JSON.stringify(fullContext)} --json`;
      console.log('🤖 调用 Clawdbot Agent...');
      
      const result = await new Promise((resolve, reject) => {
        exec(command, {
          encoding: 'utf-8',
          timeout: 120000,
          maxBuffer: 20 * 1024 * 1024
        }, (error, stdout, stderr) => {
          if (error) reject(error);
          else resolve(stdout);
        });
      });
      
      try {
        // 提取 JSON（OpenClaw 输出可能被日志包围）
        let jsonText = result;
        
        // 查找 { 开头的 JSON
        const jsonStart = result.indexOf('{');
        const jsonEnd = result.lastIndexOf('}');
        
        if (jsonStart >= 0 && jsonEnd > jsonStart) {
          jsonText = result.substring(jsonStart, jsonEnd + 1);
          console.log('📦 提取 JSON 部分:', jsonText.substring(0, 200));
        }
        
        const parsedResult = JSON.parse(jsonText);
        
        // 提取 text 或 payloads
        if (parsedResult.payloads && parsedResult.payloads.length > 0) {
          response = parsedResult.payloads.map(p => p.text || '').filter(t => t).join('\n\n');
        } else if (parsedResult.text) {
          response = parsedResult.text;
        }
        
        // 检测工具调用
        if (result.includes('exec') || result.includes('python3') || result.includes('clawhub')) {
          const toolMatch = result.match(/(python3|exec|bash|clawhub)/g);
          if (toolMatch) {
            toolCalls = [...new Set(toolMatch)];
            sendProcess('tools', `检测到工具调用: ${toolCalls.join(', ')}`, 70);
          }
        }
        
        // 检测技能使用
        if (result.includes('skill') || result.includes('SKILL')) {
          const skillMatch = result.match(/skill[:\s]+([^\n,.]+)/gi);
          if (skillMatch) {
            const skills = [...new Set(skillMatch.map(s => s.replace(/skill[:\s]+/i, '').trim()))];
            sendProcess('skills', `使用技能: ${skills.join(', ')}`, 80);
          }
        }
        
        console.log('✅ AI 回复成功:', response.substring(0, 100));
      } catch (parseError) {
        console.warn('JSON 解析失败，尝试提取文本:', parseError.message);
        
        // 如果 JSON 解析失败，尝试提取工具调用信息
        const toolKeywords = ['python3', 'exec', 'bash', 'node', 'clawhub', 'generate', 'create'];
        for (const keyword of toolKeywords) {
          if (result.includes(keyword)) {
            toolCalls.push(keyword);
          }
        }
        if (toolCalls.length > 0) {
          sendProcess('tools', `执行命令: ${[...new Set(toolCalls)].join(' | ')}`, 70);
        }
        
        // 尝试从日志中提取有效内容
        const lines = result.split('\n');
        const meaningfulLines = lines.filter(l => 
          !l.startsWith('[plugins]') && 
          !l.includes('Registered') &&
          l.trim().length > 10
        );
        
        if (meaningfulLines.length > 0) {
          response = meaningfulLines.join('\n').substring(0, 500);
        } else {
          response = '处理完成';
        }
      }
    } catch (error) {
      console.error('❌ AI 调用失败:', error.message);
      response = `处理过程中遇到问题：${error.message}`;
    }
    
    sendProcess('complete', '处理完成', 100);
    
    // 保存 AI 回复
    if (db && taskId) {
      await db.collection('messages').insertOne({
        taskId,
        role: 'assistant',
        content: response,
        createdAt: new Date()
      });
      
      // 更新任务状态为已完成
      await db.collection('tasks').updateOne(
        { _id: new ObjectId(activeTaskId) },
        { $set: { status: 'completed', group: 'today', updatedAt: new Date() } }
      );
      console.log(`📋 任务 ${activeTaskId} → completed`);
    }
    
    // 发送最终结果
    sendEvent({
      type: 'complete',
      response,
      parsedFiles,
      activeTaskId
    });
    
    res.end();
  } catch (error) {
    console.error('处理消息失败:', error);
    res.write(`data: ${JSON.stringify({ type: 'error', error: error.message })}\n\n`);
    res.end();
  }
});

// 发送消息（兼容旧版本）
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
    let responseText = `收到！我已经理解你的需求。`;
    let fullResponse = null; // 保存完整响应用于调试
    
    try {
      // 使用固定会话 ID 复用会话（更快）
      const command = `openclaw agent --local --agent main --session-id "ai-workspace-chat" --message ${JSON.stringify(fullContext)} --json`;
      console.log('🤖 调用 Clawdbot Agent...');
      console.log('📚 历史消息数:', history.length);
      
      const result = await new Promise((resolve, reject) => {
        exec(command, {
          encoding: 'utf-8',
          timeout: 120000,
          maxBuffer: 20 * 1024 * 1024
        }, (error, stdout, stderr) => {
          if (error) {
            reject(error);
          } else {
            resolve(stdout);
          }
        });
      });
      
      fullResponse = result;
      console.log('📦 OpenClaw 返回原始结果:', result.substring(0, 500));
      
      // 尝试解析 JSON，提取 text 字段
      try {
        const aiData = JSON.parse(result);
        
        // 如果有 payloads，提取所有文本
        if (aiData && aiData.payloads && aiData.payloads.length > 0) {
          responseText = aiData.payloads.map(p => p.text || '').filter(t => t).join('\n\n');
        } else if (aiData && aiData.text) {
          // 直接是文本
          responseText = aiData.text;
        } else {
          responseText = result.trim();
        }
      } catch (parseError) {
        // 如果不是 JSON，尝试提取 AI 回复内容
        const textMatch = result.match(/"text":\s*"([^"]+)"/);
        if (textMatch) {
          responseText = textMatch[1].replace(/\\n/g, '\n').replace(/\\"/g, '"');
        } else {
          // 去除日志，保留最后的 JSON
          const jsonMatch = result.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            try {
              const aiData = JSON.parse(jsonMatch[0]);
              if (aiData && aiData.payloads && aiData.payloads.length > 0) {
                responseText = aiData.payloads.map(p => p.text || '').filter(t => t).join('\n\n');
              }
            } catch {
              responseText = result.trim();
            }
          } else {
            responseText = result.trim();
          }
        }
      }
      
      console.log('✅ Agent 处理完成，提取文本:', responseText.substring(0, 100));
    } catch (aiError) {
      console.error('❌ Agent 调用失败:', aiError.message);
      responseText = `收到！我已经理解你的需求。\n\n处理时遇到问题：${aiError.message}`;
    }
    
    // 保存AI回复
    if (db && activeTaskId) {
      await db.collection('messages').insertOne({
        taskId: activeTaskId,
        role: 'assistant',
        content: responseText,
        createdAt: new Date()
      });
      
      // AI回复后，将任务状态设为"已完成"
      await db.collection('tasks').updateOne(
        { _id: new ObjectId(activeTaskId) },
        { $set: { status: 'completed', group: 'today', updatedAt: new Date() } }
      );
      console.log(`📋 任务 ${activeTaskId} → completed（AI回复完成）`);
    }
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

// ============ 登录认证 API ============

// 简单密钥（生产环境应使用环境变量）
const JWT_SECRET = process.env.JWT_SECRET || 'clawd-leo-secret-key-2024';

// 用户配置（可后续扩展为从数据库读取）
const USERS = {
  'clawdleo': 'jsyc1993',
  'admin': 'admin123',
  'leo': 'leopassword'
};

// 生成简单 token
function generateToken(username) {
  const payload = { username, time: Date.now() };
  return Buffer.from(JSON.stringify(payload)).toString('base64');
}

// 验证 token
function verifyToken(token) {
  try {
    const payload = JSON.parse(Buffer.from(token, 'base64').toString());
    // Token 有效期 24 小时
    if (Date.now() - payload.time > 24 * 60 * 60 * 1000) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

// 登录中间件
function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: '未授权' });
  }
  
  const token = authHeader.substring(7);
  const payload = verifyToken(token);
  
  if (!payload) {
    return res.status(401).json({ success: false, message: '登录已过期' });
  }
  
  req.user = payload;
  next();
}

// 登录接口
app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ success: false, message: '用户名和密码不能为空' });
    }
    
    // 验证用户
    if (USERS[username] !== password) {
      // 记录登录失败
      if (db) {
        await db.collection('login_logs').insertOne({
          username,
          success: false,
          ip: req.ip,
          userAgent: req.headers['user-agent'],
          time: new Date()
        });
      }
      return res.status(401).json({ success: false, message: '用户名或密码错误' });
    }
    
    // 生成 token
    const token = generateToken(username);
    
    // 记录登录成功
    if (db) {
      await db.collection('login_logs').insertOne({
        username,
        success: true,
        ip: req.ip,
        userAgent: req.headers['user-agent'],
        time: new Date()
      });
    }
    
    console.log(`✅ 用户 ${username} 登录成功`);
    
    res.json({
      success: true,
      message: '登录成功',
      token,
      username
    });
  } catch (error) {
    console.error('登录失败:', error);
    res.status(500).json({ success: false, message: '登录失败' });
  }
});

// 验证 token 接口
app.get('/api/auth-check', authMiddleware, (req, res) => {
  res.json({
    success: true,
    username: req.user.username
  });
});

// 登出接口（前端清除 token 即可，这里只做日志）
app.post('/api/logout', authMiddleware, async (req, res) => {
  console.log(`👋 用户 ${req.user.username} 登出`);
  res.json({ success: true, message: '已登出' });
});

// ============ 登录认证 API 结束 ============

// ============ 定时任务 API ============

// 获取定时任务列表
app.get('/api/cron-tasks', async (req, res) => {
  try {
    if (!db) {
      return res.json({ success: true, tasks: [] });
    }
    
    const tasks = await db.collection('cron_tasks')
      .find({})
      .sort({ scheduledAt: 1 })
      .toArray();
    
    const formattedTasks = tasks.map(t => ({
      id: t._id.toString(),
      title: t.title,
      content: t.content,
      scheduledAt: t.scheduledAt,
      status: t.status || 'pending',
      createdAt: t.createdAt,
      executedAt: t.executedAt
    }));
    
    res.json({ success: true, tasks: formattedTasks });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 创建定时任务
app.post('/api/cron-tasks', async (req, res) => {
  try {
    const { title, content, scheduledAt } = req.body;
    
    const task = {
      title: title || '定时任务',
      content: content || '',
      scheduledAt: scheduledAt ? new Date(scheduledAt) : new Date(),
      status: 'pending',
      createdAt: new Date(),
      executedAt: null
    };
    
    let taskId = null;
    
    if (db) {
      const result = await db.collection('cron_tasks').insertOne(task);
      task._id = result.insertedId;
      taskId = result.insertedId.toString();
    }
    
    // 创建 OpenClaw cron 任务
    try {
      const { cron } = await import('./gateway.cjs');
      const scheduledMs = new Date(scheduledAt).getTime();
      const msgTaskId = taskId || Date.now().toString();
      
      if (scheduledMs > Date.now()) {
        await cron.add({
          name: title,
          schedule: { kind: 'at', atMs: scheduledMs },
          payload: { 
            kind: 'agentTurn', 
            message: `执行定时任务"${title}"，完成后调用 curl -X POST http://localhost:5000/api/cron/callback -H "Content-Type: application/json" -d '{"taskId":"${msgTaskId}","result":"${content || '任务已完成'}"}'`
          },
          sessionTarget: 'isolated'
        });
      } else {
        // 如果时间已过，直接执行
        await cron.add({
          name: title,
          schedule: { kind: 'at', atMs: Date.now() + 1000 },
          payload: { 
            kind: 'agentTurn', 
            message: `执行定时任务"${title}"，完成后调用 curl -X POST http://localhost:5000/api/cron/callback -H "Content-Type: application/json" -d '{"taskId":"${msgTaskId}","result":"${content || '任务已完成'}"}'`
          },
          sessionTarget: 'isolated'
        });
      }
    } catch (e) {
      console.log('创建 cron 任务失败（不影响本地存储）:', e.message);
    }
    
    res.json({ 
      success: true, 
      task: {
        ...task,
        id: task._id?.toString() || taskId || Date.now().toString()
      },
      message: '定时任务创建成功'
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 删除定时任务
app.delete('/api/cron-tasks/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    if (db) {
      await db.collection('cron_tasks').deleteOne({ _id: new ObjectId(id) });
    }
    
    res.json({ success: true, message: '任务已删除' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Cron 执行后的回调（在 reminders 中创建提醒）
app.post('/api/cron/callback', async (req, res) => {
  try {
    const { taskId, result } = req.body;
    
    if (!db || !taskId) {
      return res.json({ success: false, error: '缺少参数' });
    }
    
    const task = await db.collection('cron_tasks').findOne({ _id: new ObjectId(taskId) });
    if (!task) {
      return res.json({ success: false, error: '任务不存在' });
    }
    
    const now = new Date();
    
    // 在 reminders 中创建提醒
    const reminder = {
      title: task.title,
      content: task.content,
      scheduledAt: task.scheduledAt,
      createdAt: now,
      read: false,
      notified: true,
      notifiedAt: now,
      taskResult: result || task.content || '任务已执行完成',
      executed: true,
      executedAt: now
    };
    
    await db.collection('reminders').insertOne(reminder);
    
    // 更新任务状态
    await db.collection('cron_tasks').updateOne(
      { _id: task._id },
      { $set: { status: 'completed', executedAt: now, result: result } }
    );
    
    res.json({ success: true, message: '提醒已创建' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// 执行到时的定时任务（供 cron 脚本调用）
app.post('/api/cron-tasks/execute', async (req, res) => {
  try {
    if (!db) {
      return res.json({ success: true, executed: [], message: '无数据库' });
    }
    
    const now = new Date();
    
    // 查找已到时的待执行任务
    const tasks = await db.collection('cron_tasks')
      .find({ 
        scheduledAt: { $lte: now },
        status: 'pending'
      })
      .toArray();
    
    const executed = [];
    for (const task of tasks) {
      // 生成任务结果
      let result = '';
      
      // 根据任务类型生成结果
      if (task.title.includes('天气')) {
        result = await getWeatherInfo();
      } else if (task.title.includes('AI') || task.title.includes('新闻') || task.title.includes('大事')) {
        result = await getAINews();
      } else {
        result = task.content || '任务已执行完成';
      }
      
      // 在 reminders 中创建提醒消息
      const reminder = {
        title: task.title,
        content: task.content,
        scheduledAt: task.scheduledAt,
        createdAt: now,
        read: false,
        notified: true,
        notifiedAt: now,
        taskResult: result,
        executed: true,
        executedAt: now
      };
      
      await db.collection('reminders').insertOne(reminder);
      
      // 更新任务状态为已完成
      await db.collection('cron_tasks').updateOne(
        { _id: task._id },
        { 
          $set: { 
            status: 'completed', 
            executedAt: now,
            result: result
          }
        }
      );
      
      executed.push({
        id: task._id.toString(),
        title: task.title,
        result: result
      });
    }
    
    res.json({ 
      success: true, 
      executed,
      message: `已执行 ${executed.length} 个任务`
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============ 定时任务 API 结束 ============

// 启动服务器
async function startServer() {
  await connectDB();
  await initDefaultData();
  
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 服务器已启动: http://localhost:${PORT}`);
    console.log(`📝 API 文档: http://localhost:${PORT}/api`);
  });
}

startServer();

