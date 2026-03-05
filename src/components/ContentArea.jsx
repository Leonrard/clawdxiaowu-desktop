import React, { useState, useRef, useEffect } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { showDesktopNotification } from '../utils/desktopNotify';

// 使用当前域名，自动适应开发/生产环境
const API_BASE = 'https://crawdxiaowu.com/api';

// 获取认证头
const getAuthHeaders = () => {
  const token = localStorage.getItem('authToken');
  return token ? { 'Authorization': `Bearer ${token}` } : {};
};

// 获取任务ID（兼容 id 和 _id）
const getTaskId = (task) => task?.id || task?._id;

// 格式化时间戳
const formatMessageTime = (date) => {
  if (!date) return '';
  
  const now = new Date();
  const msgTime = new Date(date);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today.getTime() - 86400000);
  
  const year = msgTime.getFullYear();
  const month = msgTime.getMonth() + 1;
  const day = msgTime.getDate();
  const hours = msgTime.getHours();
  const minutes = msgTime.getMinutes();
  const timeStr = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
  
  // 日期格式：今天/昨天/XX年XX月XX日（去年及更早显示年份）
  const currentYear = now.getFullYear();
  let dateStr;
  const msgDate = new Date(year, month - 1, day);
  
  if (msgDate.getTime() === today.getTime()) {
    dateStr = '今天';
  } else if (msgDate.getTime() === yesterday.getTime()) {
    dateStr = '昨天';
  } else if (year === currentYear) {
    dateStr = `${month}月${day}日`;
  } else {
    dateStr = `${year}年${month}月${day}日`;
  }
  
  return `${dateStr} ${timeStr}`;
};

// 下载图片函数
const downloadImage = (url, filename) => {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename || 'image.png';
  link.target = '_blank';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

// 渲染消息内容（包含图片下载功能）
const renderMessageContent = (content) => {
  // 检测是否包含图片URL
  const imageRegex = /(https?:\/\/[^"\s]+\.(?:png|jpg|jpeg|gif|webp))/gi;
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((match = imageRegex.exec(content)) !== null) {
    // 添加匹配之前的文本
    if (match.index > lastIndex) {
      parts.push({
        type: 'text',
        content: content.slice(lastIndex, match.index)
      });
    }
    // 添加图片
    parts.push({
      type: 'image',
      url: match[0],
      alt: 'Generated Image'
    });
    lastIndex = imageRegex.lastIndex;
  }

  // 添加剩余文本
  if (lastIndex < content.length) {
    parts.push({
      type: 'text',
      content: content.slice(lastIndex)
    });
  }

  return (
    <div>
      {parts.map((part, index) => {
        if (part.type === 'text') {
          return <Markdown remarkPlugins={[remarkGfm]} key={index}>{part.content}</Markdown>;
        } else {
          const filename = part.url.split('/').pop();
          const isDownloadable = part.url.includes('/downloads/') || part.url.includes('/uploads/');
          
          return (
            <div key={index} className="message-image" style={{ position: 'relative', display: 'inline-block', margin: '8px 0' }}>
              <img 
                src={part.url} 
                alt={part.alt} 
                style={{ maxWidth: '300px', width: '100%', height: 'auto', borderRadius: '8px' }} 
              />
              {isDownloadable && (
                <button
                  className="image-download-btn"
                  onClick={() => downloadImage(part.url, filename)}
                  title="下载图片"
                  style={{
                    position: 'absolute',
                    bottom: '8px',
                    right: '8px',
                    width: '32px',
                    height: '32px',
                    borderRadius: '6px',
                    background: 'rgba(0, 0, 0, 0.6)',
                    color: 'white',
                    border: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '14px',
                    opacity: 0,
                    transition: 'opacity 0.2s',
                    zIndex: 10
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.opacity = '1'}
                  onMouseLeave={(e) => e.currentTarget.style.opacity = '0'}
                >
                  ⬇️
                </button>
              )}
            </div>
          );
        }
      })}
    </div>
  );
};

// 命令列表
const COMMANDS = [
  { command: '/stop', description: '停止当前正在执行的任务', example: '/stop' },
  { command: '/status', description: '查看当前系统状态和会话信息', example: '/status' },
  { command: '/clear', description: '清空当前对话历史', example: '/clear' },
  { command: '/help', description: '显示所有可用命令和帮助信息', example: '/help' },
  { command: '/new', description: '创建新任务对话', example: '/new' },
  { command: '/reasoning', description: '开启/关闭思考过程显示', example: '/reasoning' },
  { command: '/files', description: '打开文件管理器', example: '/files' },
  { command: '/skills', description: '打开技能管理面板', example: '/skills' },
  { command: '/reminders', description: '打开定时任务页面', example: '/reminders' },
  { command: '/knowledge', description: '打开知识库管理', example: '/knowledge' },
];

function ContentArea({ task, scrollToMessage, onScrollToMessageClear, onTaskStatusChange, onTaskCreated }) {
  // 初始状态根据是否有任务来决定
  const initialMessages = task ? [] : [{
    id: 1,
    role: 'assistant',
    content: '你好！我是你的AI助手。我可以帮你完成各种任务，比如：\n\n📁 整理文件\n📊 分析数据\n📝 创作内容\n📄 处理文档\n\n请上传文件或直接告诉我你需要什么帮助！'
  }];
  
  const [messages, setMessages] = useState(initialMessages);
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState([]);
  const [isTyping, setIsTyping] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [mediaRecorder, setMediaRecorder] = useState(null);
  const messagesEndRef = useRef(null);
  
  // 命令自动补全状态
  const [showCommands, setShowCommands] = useState(false);
  const [filteredCommands, setFilteredCommands] = useState([]);
  const [selectedCommandIndex, setSelectedCommandIndex] = useState(0);
  const inputRef = useRef(null);
  
  // 保存当前消息发送时的任务ID，用于过滤不属于当前任务的响应
  const sentTaskIdRef = useRef(null);
  
  // 检测是否支持语音录制 - 始终显示按钮，由点击处理实际权限
  const isVoiceSupported = true;

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // 滚动到搜索结果并高亮
  useEffect(() => {
    if (scrollToMessage && messages.length > 0) {
      // 找到对应的消息
      const targetMsg = messages.find(m => m._id === scrollToMessage.messageId || m.id === scrollToMessage.messageId);
      
      if (targetMsg) {
        // 滚动到该消息
        const msgElement = document.getElementById(`message-${targetMsg._id || targetMsg.id}`);
        if (msgElement) {
          msgElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
          // 添加高亮效果
          msgElement.classList.add('highlighted-message');
          setTimeout(() => {
            msgElement.classList.remove('highlighted-message');
          }, 3000);
        }
      }
      
      // 清除滚动标记
      onScrollToMessageClear?.();
    }
  }, [scrollToMessage, messages.length]);

  // 获取任务消息
  const taskFetchedRef = useRef(null);
  useEffect(() => {
    const taskId = getTaskId(task);
    if (!taskId) return;
    
    // 如果 task 变化了，重置 ref 并重新获取
    if (taskFetchedRef.current === taskId) return;
    taskFetchedRef.current = taskId;
    
    // 清空当前消息，显示加载状态
    setMessages([]);
    setIsTyping(true);
    
    fetch(`${API_BASE}/tasks/${taskId}/messages`, { headers: { ...getAuthHeaders() } })
      .then(res => res.json())
      .then(data => {
        if (data.success && data.messages.length > 0) {
          setMessages(data.messages);
        } else {
          // 没有历史消息，显示空状态提示
          setMessages([{
            id: 1,
            role: 'assistant',
            content: `任务："${task.title}"\n\n暂无历史消息，开始新的对话吧！`
          }]);
        }
      })
      .catch(error => {
        console.error('获取消息失败:', error);
        setMessages([{
          id: 1,
          role: 'assistant',
          content: `任务："${task.title}"\n\n消息加载失败，请重试。`
        }]);
      })
      .finally(() => {
        setIsTyping(false);
      });

  }, [task?.id, task?._id, task?.title]);

  // 获取消息的函数（发送消息后调用）
  const fetchMessages = async () => {
    const taskId = getTaskId(task);
    if (!taskId) return;
    
    try {
      const res = await fetch(`${API_BASE}/tasks/${taskId}/messages`, { headers: { ...getAuthHeaders() } });

      const data = await res.json();
      if (data.success && data.messages.length > 0) {
        setMessages(data.messages);
      } else if (data.success) {
        // 没有历史消息，显示空状态提示
        setMessages([{
          id: 1,
          role: 'assistant',
          content: `任务："${task?.title}"\n\n暂无历史消息，开始新的对话吧！`
        }]);
      }
    } catch (error) {
      console.error('获取消息失败:', error);
    }
  };

  const quickActions = [
    { icon: '📁', label: '文件整理', action: '请帮我整理桌面文件，按照类型分类归档' },
    { icon: '✍️', label: '内容创作', action: '请帮我创作一篇关于AI技术发展的文章' },
    { icon: '📄', label: '文档处理', action: '请帮我处理这份PDF文档，提取关键信息' },
    { icon: '🔍', label: '全球调研', action: '请帮我调研全球十大AI公司的发展前景' },
    { icon: '📊', label: '生成PPT', action: '请帮我制作一个关于技术趋势的PPT演示文稿' }
  ];

  const handleQuickAction = (action) => {
    setInput(action);
    document.querySelector('.message-input')?.focus();
  };

  // 附件上传状态
  const [isUploading, setIsUploading] = useState(false);

  const handleFileSelect = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    // 检查文件大小 (100MB = 100 * 1024 * 1024)
    const MAX_SIZE = 100 * 1024 * 1024;
    for (const file of files) {
      if (file.size > MAX_SIZE) {
        alert(`文件 "${file.name}" 大小为 ${(file.size / 1024 / 1024).toFixed(1)}MB，超过100MB限制，请选择更小的文件`);
        e.target.value = ''; // 清空input
        return;
      }
    }

    setIsUploading(true);
    let uploadedAttachments = [];

    for (const file of files) {
      try {
        const formData = new FormData();
        formData.append('files', file);

        const uploadRes = await fetch(`${API_BASE}/upload`, {
          method: 'POST',
          headers: { ...getAuthHeaders() },
          body: formData
        });


        const uploadData = await uploadRes.json();
        if (uploadData.success) {
          const fileUrl = `${API_BASE.replace('/api', '')}/uploads/${uploadData.files[0].filename}`;
          uploadedAttachments.push({
            name: file.name,
            url: fileUrl,
            isImage: /\.(png|jpg|jpeg|gif|webp)$/i.test(file.name)
          });

        }
      } catch (uploadError) {
        console.error('上传失败:', uploadError);
      }
    }

    if (uploadedAttachments.length > 0) {
      setAttachments(prev => [...prev, ...uploadedAttachments]);
    }
    setIsUploading(false);
  };

  const removeFile = (fileName) => {
    setAttachments(prev => prev.filter(f => f.name !== fileName));
  };

  // 语音输入处理函数
  const handleVoiceInput = () => {
    console.log('Voice input clicked, navigator.mediaDevices:', navigator.mediaDevices);
    
    // 检查媒体设备支持
    if (!navigator.mediaDevices) {
      alert('语音功能需要在安全环境下使用 (HTTPS 或 localhost)');
      return;
    }
    
    if (isRecording) {
      // 停止录音
      mediaRecorder?.stop();
      setIsRecording(false);
    } else {
      // 开始录音 - 不做预检查，直接尝试，让浏览器返回具体错误
      navigator.mediaDevices.getUserMedia({ audio: true })
        .then(stream => {
          const chunks = [];
          const mediaRecorder = new MediaRecorder(stream);
          
          mediaRecorder.ondataavailable = (e) => {
            if (e.data.size > 0) {
              chunks.push(e.data);
            }
          };
          
          mediaRecorder.onstop = async () => {
            // 停止所有音轨
            stream.getTracks().forEach(track => track.stop());
            
            // 将录音转换为音频文件
            const blob = new Blob(chunks, { type: 'audio/webm' });

            
            // 发送到后端进行语音识别
            await processVoiceInput(blob);
          };
          
          mediaRecorder.start();
          setMediaRecorder(mediaRecorder);
          setIsRecording(true);
        })
        .catch(err => {
          console.error('获取麦克风失败:', err);
          alert('无法访问麦克风，请检查权限设置');
        });

    }
  };

  // 处理语音输入
  const processVoiceInput = async (audioBlob) => {
    try {
      // 显示识别中状态
      setInput('🔄 语音识别中...');

      const formData = new FormData();
      formData.append('audio', audioBlob, 'voice.webm');

      // 调用后端语音识别API (腾讯)
      const response = await fetch(`${API_BASE}/transcribe`, {
        method: 'POST',
        headers: { ...getAuthHeaders() },
        body: formData
      });


      const data = await response.json();

      if (data.success && data.taskId) {
        // 腾讯API需要轮询获取结果
        let resultText = '';
        let maxAttempts = 20;
        
        for (let i = 0; i < maxAttempts; i++) {
          await new Promise(r => setTimeout(r, 2000)); // 等待2秒
          
          const statusRes = await fetch(`${API_BASE}/transcribe/${data.taskId}`, {
            headers: { ...getAuthHeaders() }
          });

          const statusData = await statusRes.json();
          
          if (statusData.status === 2) {
            resultText = statusData.text;
            break;
          } else if (statusData.status === 3) {
            throw new Error('语音识别失败');
          }
        }
        
        setInput(resultText || '语音识别超时，请重试');
      } else {
        alert('语音识别失败: ' + (data.error || '未知错误'));
        setInput('');
      }
    } catch (error) {
      console.error('语音识别错误:', error);
      alert('语音识别失败，请重试');
      setInput('');
    }
  };

  // 添加处理过程状态
  const [processSteps, setProcessSteps] = useState([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingComplete, setProcessingComplete] = useState(false);

  const handleSend = async () => {
    if (!input.trim() && attachments.length === 0) return;

    // 🔒 安全过滤：敏感关键词检测
    const sensitiveKeywords = [
      'apikey', 'api key', 'api_key', 'api-key',
      'token', 'Token', 'TOKEN',
      'password', 'Password', '密码',
      'secret', 'Secret', '密钥',
      'private key', '私钥',
      'bearer', 'Bearer',
      'authorization', 'Authorization',
      'access_token', 'access-token',
      'refresh_token', 'refresh-token'
    ];
    
    const inputLower = input.toLowerCase();
    const hasSensitiveKeyword = sensitiveKeywords.some(keyword => 
      inputLower.includes(keyword.toLowerCase())
    );
    
    if (hasSensitiveKeyword) {
      const rejectMessage = {
        id: Date.now(),
        role: 'assistant',
        content: '🔒 **安全提示**：检测到敏感关键词（API Key、Token、密码等），我无法处理此类请求。\n\n如需帮助，请换一种方式提问。'
      };
      setMessages(prev => [...prev, rejectMessage]);
      setInput('');
      return;
    }

    // 处理本地命令（/clear 本地执行，其他发送到后端）
    const command = input.trim();
    if (command.startsWith('/')) {
      const cmd = COMMANDS.find(c => c.command === command.split(' ')[0]);
      
      // /clear 本地执行，不发往 AI
      if (cmd && cmd.command === '/clear') {
        setMessages([]);
        setInput('');
        return;
      }
      
      // 其他命令发送到后端处理
    }

    // 如果没有任务，自动创建新任务
    let currentTaskId = getTaskId(task);
    if (!currentTaskId) {
      try {
        const createRes = await fetch(`${API_BASE}/tasks`, {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            ...getAuthHeaders()
          },
          body: JSON.stringify({ title: input.slice(0, 30) + (input.length > 30 ? '...' : '') || '新对话' })
        });

        const createData = await createRes.json();
        if (createData.success) {
          currentTaskId = createData.task.id || createData.task._id;
          const newTask = {
            ...createData.task,
            id: currentTaskId,
            group: 'in_progress',
            status: 'pending'
          };
          // 通知父组件新任务已创建
          if (onTaskCreated) {
            onTaskCreated(newTask);
          }
        }
      } catch (error) {
        console.error('创建任务失败:', error);
      }
    }

    // 构建消息内容（包含附件链接）
    let userText = input;
    
    // 添加图片链接
    const imageAttachments = attachments.filter(a => a.isImage);
    if (imageAttachments.length > 0) {
      const imageLinks = imageAttachments.map(a => `![${a.name}](${a.url})`).join('\n');
      userText = userText ? `${userText}\n\n${imageLinks}` : imageLinks;
    }
    
    // 添加非图片文件链接
    const otherAttachments = attachments.filter(a => !a.isImage);
    if (otherAttachments.length > 0) {
      const fileLinks = otherAttachments.map(a => `[${a.name}](${a.url})`).join('\n');
      userText = userText ? `${userText}\n\n${fileLinks}` : fileLinks;
    }

    const userMessage = {
      id: Date.now(),
      role: 'user',
      content: userText
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setAttachments([]);
    setIsProcessing(true);
    setProcessSteps([]);
    setProcessingComplete(false);
    
    // 保存发送时的任务ID，用于过滤响应
    sentTaskIdRef.current = currentTaskId;

    // 添加用户消息到列表
    const userMsgId = Date.now();
    
    try {
      const imageUrls = imageAttachments.map(a => a.url);
      
      // 使用 SSE 流式接口
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1800000); // 30分钟超时
      const response = await fetch(`${API_BASE}/chat/stream`, {
        signal: controller.signal,
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...getAuthHeaders()
        },
        body: JSON.stringify({
          message: userText,
          taskId: currentTaskId,
          files: otherAttachments.map(a => ({ name: a.name, path: a.url })),
          imageUrls: imageUrls,
          history: messages
        })
      });


      if (!response.ok) {
        if (response.status === 401) {
          // Token 过期，清除本地存储并提示重新登录
          localStorage.removeItem('authToken');
          localStorage.removeItem('username');
          alert('登录已过期，请重新登录');
          window.location.reload();
          return;
        }
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let aiResponse = '';

      // 读取 SSE 流
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          
          const chunk = decoder.decode(value);
          const lines = chunk.split('\n');
          
          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const event = JSON.parse(line.slice(6));
                
                if (event.type === 'error') {
                  // 处理后端返回的错误
                  console.error('后端错误:', event.error);
                  setMessages(prev => [...prev, {
                    id: Date.now() + 1,
                    role: 'assistant',
                    content: '处理请求时出错：' + event.error
                  }]);
                  continue;
                }
                
                if (event.type === 'process') {
                // 检查是否还是当前任务
                const currentTaskId = getTaskId(task);
                if (currentTaskId !== event.taskId && event.taskId) {
                  // 不是当前任务，不显示处理步骤
                  return;
                }
                
                // 更新处理步骤
                setProcessSteps(prev => {
                  const existing = prev.findIndex(s => s.step === event.step);
                  if (existing >= 0) {
                    const updated = [...prev];
                    updated[existing] = event;
                    return updated;
                  }
                  return [...prev, event];
                });

              } else if (event.type === 'thinking') {
                // 显示思考过程（兼容旧格式）
                setMessages(prev => [...prev, {
                  id: 'thinking-' + Date.now(),
                  role: 'assistant',
                  content: event.content,
                  isThinking: true
                }]);

              } else if (event.type === 'message') {
                // 处理 message 事件中的思考过程（OpenClaw 新格式）
                if (event.message && event.message.content && Array.isArray(event.message.content)) {
                  // 遍历 content 数组，提取 thinking 类型的内容
                  for (const block of event.message.content) {
                    if (block.type === 'thinking' && block.thinking) {
                      // 找到思考过程，添加到消息中
                      setMessages(prev => {
                        // 检查是否已有思考消息，有则更新，无则添加
                        const lastMsg = prev[prev.length - 1];
                        if (lastMsg && lastMsg.isThinking) {
                          return [...prev.slice(0, -1), {
                            ...lastMsg,
                            content: lastMsg.content + block.thinking
                          }];
                        }
                        return [...prev, {
                          id: 'thinking-' + Date.now(),
                          role: 'assistant',
                          content: block.thinking,
                          isThinking: true
                        }];
                      });
                    }
                  }
                }
                // 流式显示 AI 回复 - 检查是否与发送时的任务ID匹配
                const sentTaskId = sentTaskIdRef.current;
                if (sentTaskId && event.taskId && sentTaskId !== event.taskId) {
                  // 不是发送时的任务，不显示消息
                  return;
                }
                
                // 流式显示 AI 回复
                const tempMessage = {
                  id: 'temp-ai',
                  role: 'assistant',
                  content: event.fullContent || event.content,
                  isStreaming: true
                };
                // 更新最后一条消息或添加新消息
                setMessages(prev => {
                  const lastMsg = prev[prev.length - 1];
                  if (lastMsg && lastMsg.id === 'temp-ai') {
                    return [...prev.slice(0, -1), tempMessage];
                  }
                  return [...prev, tempMessage];
                });

              } else if (event.type === 'complete') {
                // 处理 complete 事件 - 检查是否与发送时的任务ID匹配
                const sentTaskId = sentTaskIdRef.current;
                if (sentTaskId && event.activeTaskId && sentTaskId !== event.activeTaskId) {
                  // 不是发送时的任务，不处理
                  setProcessingComplete(true);
                  return;
                }
                
                // 清除进度条（AI回复会直接显示）
                setProcessSteps([]);
                
                // 处理 complete 事件
                let aiResponse = event.response;
                
                // 如果 response 是 JSON 字符串，尝试解析并提取 text
                if (typeof aiResponse === 'string' && aiResponse.trim().startsWith('{')) {
                  try {
                    const parsed = JSON.parse(aiResponse);
                    if (parsed.payloads && parsed.payloads.length > 0) {
                      // 提取所有 payloads 中的 text
                      aiResponse = parsed.payloads.map(p => p.text).filter(t => t).join('\n\n');
                    } else if (parsed.text) {
                      aiResponse = parsed.text;
                    }
                  } catch (e) {
                    // 解析失败，使用原始字符串
                    console.warn('解析 response JSON 失败:', e.message);
                  }
                }
                
                setProcessingComplete(true);
                
                // 添加 AI 回复（替换流式消息）
                const aiMessage = {
                  id: Date.now() + 1,
                  role: 'assistant',
                  content: aiResponse || '收到！我已经理解你的需求。',
                  isStreaming: false
                };
                setMessages(prev => {
                  // 移除临时流式消息，添加正式消息
                  const filtered = prev.filter(m => m.id !== 'temp-ai');
                  return [...filtered, aiMessage];
                });

                // 桌面端通知：AI回复完成
                showDesktopNotification('AI 回复完成', '点击查看回复内容');
                
                // 刷新任务状态
                if (onTaskStatusChange) {
                  onTaskStatusChange();
                }
              }
            } catch (e) {
              // 忽略解析错误
            }
          }
        }
      }
      } catch (streamError) {
        // 处理流读取错误（连接断开、超时等）
        console.error('流读取错误:', streamError);
        if (streamError.name === 'AbortError') {
          setMessages(prev => [...prev, {
            id: Date.now() + 1,
            role: 'assistant',
            content: '请求超时，请重试或尝试发送更简单的请求。'
          }]);
        } else if (streamError.name === 'TypeError' && streamError.message.includes('fetch')) {
          setMessages(prev => [...prev, {
            id: Date.now() + 1,
            role: 'assistant',
            content: '连接已断开，请检查网络后重试。'
          }]);
        }
      }
      
    } catch (error) {
      console.error('发送失败:', error);
      const aiMessage = {
        id: Date.now() + 1,
        role: 'assistant',
        content: '抱歉，处理你的请求时出了点问题，请重试。错误信息：' + error.message
      };
      setMessages(prev => [...prev, aiMessage]);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="content-area">
      <div className="messages-container">
        {messages.map(msg => (
          <div key={msg.id} id={`message-${msg._id || msg.id}`} className={`message ${msg.role} ${msg.isThinking ? 'thinking-message' : ''}`}>
            {msg.isThinking ? (
              <>
                <div className="message-avatar">🧠</div>
                <div className="message-bubble">
                  <div className="message-header">
                    <span>💭 思考过程</span>
                  </div>
                  <div className="thinking-content">
                    {msg.content}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="message-avatar">
                  {msg.role === 'assistant' ? '🤖' : '👤'}
                </div>
                <div className="message-bubble">
                  <div className="message-content">
                    {renderMessageContent(msg.content)}
                  </div>
                  <div className="message-time">
                    {formatMessageTime(msg.createdAt || msg.timestamp)}
                  </div>
                </div>
              </>
            )}
          </div>
        ))}
        
        {/* 处理过程显示 - 带进度条 */}
        {isProcessing && processSteps.length > 0 && (
          <div className="message assistant processing-message">
            <div className="message-avatar">⚙️</div>
            <div className="message-bubble">
              <div className="message-content">
                {processSteps[processSteps.length - 1].detail}
              </div>
              {/* 进度条 */}
              <div className="progress-bar-container">
                <div 
                  className="progress-bar-fill" 
                  style={{ width: `${processSteps[processSteps.length - 1].progress || 0}%` }}
                />
              </div>
              <div className="progress-text">
                {processSteps[processSteps.length - 1].progress || 0}%
              </div>
            </div>
          </div>
        )}
        
        {/* 处理完成提示 - 已合并到进度条中，step为complete时进度为100% */}
        {processingComplete && processSteps.length === 0 && (
          <div className="message assistant">
            <div className="message-avatar">✅</div>
            <div className="message-content">
              <p style={{ color: '#10b981' }}>处理完成！</p>
            </div>
          </div>
        )}
        
        {!isProcessing && !processingComplete && isTyping && (
          <div className="message assistant">
            <div className="message-avatar">🤖</div>
            <div className="message-content">
              <p>正在思考...</p>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="input-area">
        {attachments.length > 0 && (
          <div className="attachments-preview">
            {attachments.map((file, index) => (
              <div key={index} className="attachment-item">
                <span>📎</span>
                <span>{file.name}</span>
                <button 
                  className="attachment-remove"
                  onClick={() => removeFile(file.name)}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="quick-actions">
          {quickActions.map((item, index) => (
            <button 
              key={index}
              className="quick-action-btn"
              onClick={() => handleQuickAction(item.action)}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>
        <div className="input-container">
          {/* 语音输入按钮 - 仅在安全上下文中显示 */}
          {isVoiceSupported && (
            <button
              className={`voice-input-btn ${isRecording ? 'recording' : ''}`}
              onClick={handleVoiceInput}
              title="语音输入"
            >
              {isRecording ? '🔴' : '🎤'}
            </button>
          )}
          
          <input
            type="file"
            className="file-input"
            id="fileInput"
            multiple
            onChange={handleFileSelect}
          />
          <label htmlFor="fileInput" className="file-upload-btn">
            📎
          </label>
          <div className="input-wrapper" style={{ position: 'relative' }}>
            <textarea
              ref={inputRef}
              className="message-input"
              placeholder="输入你的任务要求，或描述你需要的帮助... (输入 / 触发命令)"
              value={input}
              onChange={(e) => {
                const value = e.target.value;
                setInput(value);
                
                // 命令自动补全逻辑
                if (value.startsWith('/')) {
                  const filtered = COMMANDS.filter(cmd => 
                    cmd.command.toLowerCase().includes(value.toLowerCase()) ||
                    cmd.description.includes(value.slice(1))
                  );
                  setFilteredCommands(filtered);
                  setShowCommands(filtered.length > 0);
                  setSelectedCommandIndex(0);
                } else {
                  setShowCommands(false);
                }
              }}
              onKeyDown={(e) => {
                // 处理命令选择
                if (showCommands) {
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setSelectedCommandIndex(prev => 
                      prev < filteredCommands.length - 1 ? prev + 1 : prev
                    );
                    return;
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setSelectedCommandIndex(prev => prev > 0 ? prev - 1 : prev);
                    return;
                  } else if (e.key === 'Enter' && filteredCommands.length > 0) {
                    e.preventDefault();
                    const selected = filteredCommands[selectedCommandIndex];
                    if (selected) {
                      setInput(selected.command + ' ');
                      setShowCommands(false);
                      inputRef.current?.focus();
                    }
                    return;
                  } else if (e.key === 'Escape') {
                    setShowCommands(false);
                    return;
                  }
                }
                handleKeyDown(e);
              }}
              rows={1}
            />
            
            {/* 命令自动补全下拉菜单 */}
            {showCommands && filteredCommands.length > 0 && (
              <div className="command-dropdown">
                {filteredCommands.map((cmd, index) => (
                  <div
                    key={cmd.command}
                    className={`command-item ${index === selectedCommandIndex ? 'selected' : ''}`}
                    onClick={() => {
                      setInput(cmd.command + ' ');
                      setShowCommands(false);
                      inputRef.current?.focus();
                    }}
                    onMouseEnter={() => setSelectedCommandIndex(index)}
                  >
                    <div className="command-name">{cmd.command}</div>
                    <div className="command-desc">{cmd.description}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <button 
            className="send-btn"
            onClick={handleSend}
            disabled={isUploading || (!input.trim() && attachments.length === 0)}
          >
            ➤
          </button>
        </div>
      </div>
    </div>
  );
}

export default ContentArea;
