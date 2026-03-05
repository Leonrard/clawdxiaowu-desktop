import React, { useState, useEffect, useCallback } from 'react';
import ContentArea from './components/ContentArea';
import SkillsManager from './components/SkillsManager';
import FileManager from './components/FileManager';
import RemindersPage from './components/RemindersPage';
import KnowledgeBaseManager from './components/KnowledgeBaseManager';
import AdminPanel from './components/AdminPanel';
import Login from './components/Login';
import MessageSearch from './components/MessageSearch';

// 使用当前域名，自动适应开发/生产环境
// 桌面端使用固定地址
const API_BASE = 'https://crawdxiaowu.com/api';

// 获取带认证的请求头
const getAuthHeaders = () => {
  const token = localStorage.getItem('authToken');
  return token ? { 'Authorization': `Bearer ${token}` } : {};
};

// 获取任务ID（兼容 id 和 _id）
const getTaskId = (task) => task?.id || task?._id;

function App() {
  // 所有状态必须在组件顶部定义
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [username, setUsername] = useState('');
  // 从localStorage恢复管理员状态
  const [isAdmin, setIsAdmin] = useState(() => {
    return localStorage.getItem('isAdmin') === 'true';
  });
  const [loading, setLoading] = useState(true);
  // 从localStorage恢复上次选中的任务
  const [currentTask, setCurrentTask] = useState(() => {
    const saved = localStorage.getItem('lastTaskId');
    return saved ? { id: saved } : null;
  });
  const [tasks, setTasks] = useState([]);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [currentView, setCurrentView] = useState('chat');
  const [scrollToMessage, setScrollToMessage] = useState(null);
  const [editingTask, setEditingTask] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [editingUsername, setEditingUsername] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [updateStatus, setUpdateStatus] = useState(null);
  const [currentVersion, setCurrentVersion] = useState('0.0.1');

  // 处理登录
  const handleLogin = useCallback((user, admin = false) => {
    setIsLoggedIn(true);
    setUsername(user);
    setIsAdmin(admin);
    localStorage.setItem('isAdmin', admin ? 'true' : 'false');
  }, []);

  // 处理登出
  const handleLogout = useCallback(() => {
    localStorage.removeItem('authToken');
    localStorage.removeItem('username');
    localStorage.removeItem('isAdmin');
    setIsLoggedIn(false);
    setUsername('');
    setIsAdmin(false);
  }, []);

  // 检查更新
  const checkForUpdate = async () => {
    setIsCheckingUpdate(true);
    setUpdateStatus(null);
    try {
      const res = await fetch('https://crawdxiaowu.com/api/version');
      const data = await res.json();
      if (data.success) {
        if (data.version > currentVersion) {
          setUpdateStatus({ hasUpdate: true, ...data });
          if (confirm(`发现新版本 ${data.version}！是否下载？`)) {
            window.open(data.downloadUrl, '_blank');
          }
        } else {
          setUpdateStatus({ hasUpdate: false, message: '已是最新版本' });
        }
      } else {
        setUpdateStatus({ hasUpdate: false, message: data.error || '检查失败' });
      }
    } catch (error) {
      setUpdateStatus({ hasUpdate: false, message: '网络错误' });
    }
    setIsCheckingUpdate(false);
  };

  // 检查登录状态
  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem('authToken');
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const res = await fetch(`${API_BASE}/auth/me`, {
          headers: { ...getAuthHeaders() }
        });
        const data = await res.json();
        if (data.success) {
          setIsLoggedIn(true);
          setUsername(data.user.username || localStorage.getItem('username') || '');
          // 从后端获取管理员状态并保存
          const isUserAdmin = data.user.isAdmin || data.user.role === 'admin' || false;
          setIsAdmin(isUserAdmin);
          localStorage.setItem('isAdmin', isUserAdmin ? 'true' : 'false');
        }
      } catch (err) {
        console.error('验证登录状态失败:', err);
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, []);

  // 获取未读提醒数量
  const fetchUnreadCount = async () => {
    try {
      const res = await fetch(`${API_BASE}/reminders`, {
        headers: { ...getAuthHeaders() }
      });
      const data = await res.json();
      if (data.success) {
        setUnreadCount(data.unreadCount);
      }
    } catch (error) {
      console.error('获取未读数量失败:', error);
    }
  };

  // 定期检查未读提醒（每30秒）
  useEffect(() => {
    if (isLoggedIn) {
      fetchUnreadCount();
      const interval = setInterval(fetchUnreadCount, 30000);
      return () => clearInterval(interval);
    }
  }, [isLoggedIn]);

  // 获取任务列表 - 修复无限循环问题
  const fetchTasks = useCallback(async (keepCurrentTask = true) => {
    try {
      const res = await fetch(`${API_BASE}/tasks`, {
        headers: { ...getAuthHeaders() }
      });
      const data = await res.json();
      if (data.success) {
        setTasks(data.tasks);
        
        // 如果没有当前选中的任务，尝试恢复上次选中的任务
        if (!currentTask) {
          const savedTaskId = localStorage.getItem('lastTaskId');
          if (savedTaskId) {
            const savedTask = data.tasks.find(t => getTaskId(t) === savedTaskId);
            if (savedTask) {
              setCurrentTask(savedTask);
            }
          }
        }
      }
    } catch (error) {
      console.error('获取任务失败:', error);
    } finally {
      setLoading(false);
    }
  }, [API_BASE, currentTask]);

  useEffect(() => {
    if (currentView === 'chat' && isLoggedIn) {
      fetchTasks(true);
    }
  }, [currentView, isLoggedIn]); // 移除 fetchTasks 依赖

  // 非管理员用户访问受限页面时重定向到聊天
  useEffect(() => {
    if (isLoggedIn && !isAdmin && (currentView === 'skills' || currentView === 'knowledge')) {
      setCurrentView('chat');
    }
  }, [isLoggedIn, isAdmin, currentView]);

  // 加载当前版本号
  useEffect(() => {
    fetch('/version.json')
      .then(res => res.json())
      .then(data => {
        if (data.version) setCurrentVersion(data.version);
      })
      .catch(() => {});
  }, []);

  // 自动刷新任务状态 - 每5秒刷新一次
  useEffect(() => {
    if (!isLoggedIn) return;
    
    const interval = setInterval(() => {
      fetchTasks(true);
    }, 5000);
    
    return () => clearInterval(interval);
  }, [isLoggedIn, fetchTasks]);

  const handleSelectTask = (task) => {
    setCurrentTask(task);
    // 保存选中的任务ID到localStorage
    const taskId = getTaskId(task);
    if (taskId) {
      localStorage.setItem('lastTaskId', taskId);
    }
    setIsMobileMenuOpen(false);
  };

  const handleNewTask = async () => {
    try {
      const res = await fetch(`${API_BASE}/tasks`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...getAuthHeaders()
        },
        body: JSON.stringify({ title: '新任务' })
      });
      const data = await res.json();
      if (data.success) {
        const newTask = {
          ...data.task,
          id: getTaskId(data.task),
          group: 'in_progress',
          status: 'pending'
        };
        setTasks([newTask, ...tasks]);
        setCurrentTask(newTask);
        setIsMobileMenuOpen(false);
      }
    } catch (error) {
      console.error('创建任务失败:', error);
    }
  };

  // 处理任务更新
  const handleTaskUpdate = async (task, newTitle) => {
    const taskId = getTaskId(task);
    if (!taskId || !newTitle.trim()) return;
    
    try {
      const res = await fetch(`${API_BASE}/tasks/${taskId}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          ...getAuthHeaders()
        },
        body: JSON.stringify({ title: newTitle })
      });
      const data = await res.json();
      if (data.success) {
        setTasks(tasks.map(t => getTaskId(t) === taskId ? { ...t, title: newTitle } : t));
        if (currentTask && getTaskId(currentTask) === taskId) {
          setCurrentTask({ ...currentTask, title: newTitle });
        }
      }
    } catch (error) {
      console.error('更新任务失败:', error);
    }
    setEditingTask(null);
    setEditTitle('');
  };

  // 处理任务删除
  const handleTaskDelete = async (task) => {
    const taskId = getTaskId(task);
    if (!taskId) return;
    
    if (!confirm(`确定删除任务 "${task.title}" 吗？`)) return;
    
    try {
      const res = await fetch(`${API_BASE}/tasks/${taskId}`, {
        method: 'DELETE',
        headers: { ...getAuthHeaders() }
      });
      const data = await res.json();
      if (data.success) {
        const newTasks = tasks.filter(t => getTaskId(t) !== taskId);
        setTasks(newTasks);
        if (currentTask && getTaskId(currentTask) === taskId) {
          setCurrentTask(newTasks.length > 0 ? newTasks[0] : null);
        }
      }
    } catch (error) {
      console.error('删除任务失败:', error);
    }
  };

  // 开始编辑任务名
  const startEditTask = (e, task) => {
    e.stopPropagation();
    setEditingTask(getTaskId(task));
    setEditTitle(task.title);
  };

  // 取消编辑
  const cancelEdit = () => {
    setEditingTask(null);
    setEditTitle('');
  };

  // 切换视图
  const handleViewChange = (view) => {
    setCurrentView(view);
    setIsMobileMenuOpen(false);
  };

  // 加载中
  if (loading) {
    return (
      <div className="app-container" style={{ justifyContent: 'center', alignItems: 'center' }}>
        <div style={{ color: '#94a3b8' }}>加载中...</div>
      </div>
    );
  }

  // 未登录
  if (!isLoggedIn) {
    return <Login onLogin={handleLogin} />;
  }

  // 主界面
  return (
    <div className="app-container">
      {/* 右上角用户栏 - 仅在聊天界面显示 */}
      {currentView === 'chat' && (
        <div className="fixed-top-user-bar">
          <div 
            className="top-user-trigger"
            onClick={() => setShowUserMenu(!showUserMenu)}
          >
            <div className="user-avatar-small">
              {username ? username.charAt(0).toUpperCase() : '?'}
            </div>
            <span className="top-username">{username || '未设置'}</span>
          </div>
          
          {showUserMenu && (
          <div className="top-user-dropdown">
            <div className="dropdown-header">
              <div className="user-avatar">
                {username ? username.charAt(0).toUpperCase() : '?'}
              </div>
              <div className="dropdown-user-info">
                <div className="user-name">{username || '未设置'}</div>
                <div className="user-role">{isAdmin ? '管理员' : '用户'}</div>
              </div>
            </div>
            <div className="dropdown-divider"></div>
            
            <div 
              className="dropdown-item"
              onClick={() => {
                setShowUserMenu(false);
                setCurrentView('reminders');
              }}
            >
              🔔 消息提醒
              {unreadCount > 0 && <span className="menu-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}
            </div>
            
            {isAdmin && (
              <div 
                className="dropdown-item"
                onClick={() => {
                  setShowUserMenu(false);
                  setCurrentView('admin');
                }}
              >
                👥 用户审核
              </div>
            )}
            
            <div 
              className="dropdown-item"
              onClick={() => {
                setNewUsername(username);
                setEditingUsername(true);
              }}
            >
              ✏️ 修改昵称
            </div>
            
            {/* 桌面端版本信息 */}
            {window.electronAPI && (
              <>
                <div className="dropdown-divider"></div>
                <div className="dropdown-item" style={{ opacity: 0.7, cursor: 'default' }}>
                  📌 版本 {currentVersion}
                </div>
                <div 
                  className="dropdown-item"
                  onClick={() => {
                    setShowUserMenu(false);
                    checkForUpdate();
                  }}
                >
                  {isCheckingUpdate ? '🔄 检查中...' : '🔄 检查更新'}
                </div>
              </>
            )}
            
            <div 
              className="dropdown-item danger"
              onClick={handleLogout}
            >
              🚪 退出登录
            </div>
          </div>
        )}
      </div>
      )}

      {/* 桌面端侧边栏 */}
      <aside className="sidebar desktop-sidebar">
        <div className="sidebar-header">
          <div className="logo">
            <div className="logo-icon">🤖</div>
            <span> clawd小吴</span>
          </div>
          <button 
            className="new-task-btn" 
            onClick={() => {
              if (currentView === 'skills') {
                setCurrentView('chat');
              } else {
                handleNewTask();
              }
            }}
          >
            <span>{currentView === 'skills' ? '💬' : '➕'}</span>
            <span>{currentView === 'skills' ? '返回对话' : '新建任务'}</span>
          </button>
        </div>
        
        <div className="task-list" style={{ display: currentView === 'chat' ? 'block' : 'none' }}>
          <div className="task-group">
            <div className="task-group-title">进行中</div>
            {tasks.filter(t => t.group === 'in_progress').map(task => (
              <TaskItem 
                key={task.id || task._id}
                task={task}
                isActive={currentTask && getTaskId(currentTask) === getTaskId(task)}
                onSelect={() => handleSelectTask(task)}
                editingTask={editingTask}
                editTitle={editTitle}
                onEditTitleChange={setEditTitle}
                onStartEdit={startEditTask}
                onCancelEdit={cancelEdit}
                onSaveEdit={() => handleTaskUpdate(task, editTitle)}
                onDelete={() => handleTaskDelete(task)}
              />
            ))}
          </div>
          <div className="task-group">
            <div className="task-group-title">今日完成</div>
            {tasks.filter(t => t.group === 'today').map(task => (
              <TaskItem 
                key={task.id || task._id}
                task={task}
                isActive={currentTask && getTaskId(currentTask) === getTaskId(task)}
                onSelect={() => handleSelectTask(task)}
                editingTask={editingTask}
                editTitle={editTitle}
                onEditTitleChange={setEditTitle}
                onStartEdit={startEditTask}
                onCancelEdit={cancelEdit}
                onSaveEdit={() => handleTaskUpdate(task, editTitle)}
                onDelete={() => handleTaskDelete(task)}
              />
            ))}
          </div>
        </div>

        {/* 定时任务入口 */}
        <div style={{ 
          padding: '12px', 
          borderTop: '1px solid var(--border)',
          borderBottom: '1px solid var(--border)'
        }}>
          <button
            onClick={() => handleViewChange('reminders')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              width: '100%',
              padding: '12px',
              background: currentView === 'reminders' ? 'rgba(99, 102, 241, 0.2)' : 'var(--bg-hover)',
              border: currentView === 'reminders' ? '1px solid var(--primary)' : '1px solid transparent',
              borderRadius: '8px',
              color: currentView === 'reminders' ? 'var(--primary)' : 'var(--text-primary)',
              cursor: 'pointer',
              fontSize: '14px'
            }}
          >
            <span>📅</span>
            <span>定时任务</span>
          </button>
        </div>

        {/* 消息搜索入口 */}
        <div style={{ 
          padding: '12px', 
          borderTop: '1px solid var(--border)',
          borderBottom: '1px solid var(--border)'
        }}>
          <button
            onClick={() => handleViewChange('search')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              width: '100%',
              padding: '12px',
              background: currentView === 'search' ? 'rgba(99, 102, 241, 0.2)' : 'var(--bg-hover)',
              border: currentView === 'search' ? '1px solid var(--primary)' : '1px solid transparent',
              borderRadius: '8px',
              color: currentView === 'search' ? 'var(--primary)' : 'var(--text-primary)',
              cursor: 'pointer',
              fontSize: '14px'
            }}
          >
            <span>🔍</span>
            <span>搜索消息</span>
          </button>
        </div>

        {/* 技能管理入口 */}
        {/* 技能管理入口 - 仅管理员可见 */}
        {isAdmin && (
          <div style={{ 
            padding: '12px', 
            borderTop: '1px solid var(--border)',
            display: currentView === 'chat' ? 'block' : 'none'
          }}>
            <button
              onClick={() => setCurrentView('skills')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                width: '100%',
                padding: '12px',
                background: currentView === 'skills' ? 'rgba(99, 102, 241, 0.2)' : 'var(--bg-hover)',
                border: currentView === 'skills' ? '1px solid var(--primary)' : '1px solid transparent',
                borderRadius: '8px',
                color: currentView === 'skills' ? 'var(--primary)' : 'var(--text-primary)',
                cursor: 'pointer',
                fontSize: '14px'
              }}
            >
              <span>🛠️</span>
              <span>技能管理</span>
            </button>
          </div>
        )}

        {/* 管理员入口 - 仅管理员可见 */}
        {isAdmin && (
          <div style={{ 
            padding: '12px', 
            borderTop: '1px solid var(--border)',
            display: currentView === 'chat' ? 'block' : 'none'
          }}>
            <button
              onClick={() => setCurrentView('admin')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                width: '100%',
                padding: '12px',
                background: currentView === 'admin' ? 'rgba(99, 102, 241, 0.2)' : 'var(--bg-hover)',
                border: currentView === 'admin' ? '1px solid var(--primary)' : '1px solid transparent',
                borderRadius: '8px',
                color: currentView === 'admin' ? 'var(--primary)' : 'var(--text-primary)',
                cursor: 'pointer',
                fontSize: '14px'
              }}
            >
              <span>👥</span>
              <span>用户审核</span>
            </button>
          </div>
        )}

        {/* 文件管理器入口 */}
        <div style={{ padding: '12px', borderTop: '1px solid var(--border)' }}>
          <button
            onClick={() => setCurrentView('files')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              width: '100%',
              padding: '12px',
              background: currentView === 'files' ? 'rgba(99, 102, 241, 0.2)' : 'var(--bg-hover)',
              border: currentView === 'files' ? '1px solid var(--primary)' : '1px solid transparent',
              borderRadius: '8px',
              color: currentView === 'files' ? 'var(--primary)' : 'var(--text-primary)',
              cursor: 'pointer',
              fontSize: '14px'
            }}
          >
            <span>📁</span>
            <span>文件管理器</span>
          </button>
        </div>

        {/* 知识库管理入口 - 仅管理员可见 */}
        {isAdmin && (
          <div style={{ padding: '12px', borderTop: '1px solid var(--border)' }}>
            <button
              onClick={() => setCurrentView('knowledge')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                width: '100%',
                padding: '12px',
                background: currentView === 'knowledge' ? 'rgba(99, 102, 241, 0.2)' : 'var(--bg-hover)',
                border: currentView === 'knowledge' ? '1px solid var(--primary)' : '1px solid transparent',
                borderRadius: '8px',
                color: currentView === 'knowledge' ? 'var(--primary)' : 'var(--text-primary)',
                cursor: 'pointer',
                fontSize: '14px'
              }}
            >
              <span>📚</span>
              <span>知识库</span>
            </button>
          </div>
        )}

        {/* 登出按钮 */}
        <div style={{ padding: '12px', borderTop: '1px solid var(--border)' }}>
          <button
            onClick={handleLogout}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              width: '100%',
              padding: '12px',
              background: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              borderRadius: '8px',
              color: '#f87171',
              cursor: 'pointer',
              fontSize: '14px'
            }}
          >
            <span>🚪</span>
            <span>退出登录</span>
          </button>
        </div>
      </aside>
      
      {/* 主内容区 */}
      <div className="main-content">
        {currentView === 'chat' ? (
          <ContentArea 
            task={currentTask} 
            scrollToMessage={scrollToMessage}
            onScrollToMessageClear={() => setScrollToMessage(null)}
            onTaskStatusChange={fetchTasks}
            onTaskCreated={(newTask) => {
              setTasks([newTask, ...tasks]);
              setCurrentTask(newTask);
            }}
          />
        ) : currentView === 'search' ? (
          <MessageSearch 
            onBack={() => setCurrentView('chat')} 
            onSelectMessage={({ taskId, messageId, content, keyword }) => {
              // 跳转到对应任务
              const task = tasks.find(t => (t.id || t._id) === taskId);
              if (task) {
                setCurrentTask(task);
                setScrollToMessage({ messageId, content, keyword });
                setCurrentView('chat');
              }
            }} 
          />
        ) : currentView === 'skills' && isAdmin ? (
          <SkillsManager onBack={() => setCurrentView('chat')} />
        ) : currentView === 'reminders' ? (
          <RemindersPage onBack={() => setCurrentView('chat')} onRefresh={fetchUnreadCount} />
        ) : currentView === 'knowledge' && isAdmin ? (
          <KnowledgeBaseManager onBack={() => setCurrentView('chat')} />
        ) : currentView === 'admin' ? (
          <AdminPanel onBack={() => setCurrentView('chat')} />
        ) : (
          <FileManager onBack={() => setCurrentView('chat')} />
        )}
      </div>
      
      {currentView === 'chat' && (
        <button 
          className="mobile-menu-toggle"
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          title="菜单"
        >
          {isMobileMenuOpen ? '✕' : '☰'}
        </button>
      )}
      
      {/* 移动端遮罩层 */}
      {isMobileMenuOpen && (
        <div 
          className="mobile-menu-overlay"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}
      
      {/* 移动端左侧抽屉菜单 */}
      <div className={`mobile-menu-drawer ${isMobileMenuOpen ? 'open' : ''}`}>
        <div className="mobile-menu-header">
          <div className="logo">
            <div className="logo-icon">🤖</div>
            <span> clawd小吴</span>
          </div>
          <button 
            className="new-task-btn" 
            onClick={handleNewTask}
            style={{ marginTop: 0, width: '100%' }}
          >
            <span>➕</span>
            <span>新建任务</span>
          </button>
        </div>
        
        {/* 任务列表 */}
        <div className="mobile-menu-section">
          <div className="task-group">
            <div className="task-group-title">进行中</div>
            {tasks.filter(t => t.group === 'in_progress').map(task => (
              <div 
                key={task.id || task._id} 
                className={`task-item ${currentTask?.id === task.id ? 'active' : ''}`}
                onClick={() => handleSelectTask(task)}
              >
                <div className="task-item-header">
                  <span className="task-title">{task.title}</span>
                  <span className={`task-status status-${task.status}`}>
                    {task.status === 'progress' ? '进行中' : 
                     task.status === 'completed' ? '已完成' : 
                     task.status === 'pending' ? '等待中' : '出错'}
                  </span>
                </div>
                <div className="task-time">{task.time}</div>
              </div>
            ))}
          </div>
          
          <div className="task-group">
            <div className="task-group-title">今日完成</div>
            {tasks.filter(t => t.group === 'today').map(task => (
              <div 
                key={task.id || task._id} 
                className={`task-item ${currentTask?.id === task.id ? 'active' : ''}`}
                onClick={() => handleSelectTask(task)}
              >
                <div className="task-item-header">
                  <span className="task-title">{task.title}</span>
                  <span className="task-status status-completed">已完成</span>
                </div>
                <div className="task-time">{task.time}</div>
              </div>
            ))}
          </div>
        </div>
        
        {/* 功能按钮 */}
        <div className="mobile-menu-actions">
          <button
            className={`menu-action-btn ${currentView === 'search' ? 'active' : ''}`}
            onClick={() => handleViewChange('search')}
          >
            <span>🔍</span>
            <span>搜索消息</span>
          </button>
          <button
            className={`menu-action-btn ${currentView === 'skills' ? 'active' : ''}`}
            onClick={() => handleViewChange('skills')}
            style={{ display: isAdmin ? 'flex' : 'none' }}
          >
            <span>🛠️</span>
            <span>技能管理</span>
          </button>
          <button
            className={`menu-action-btn ${currentView === 'files' ? 'active' : ''}`}
            onClick={() => handleViewChange('files')}
          >
            <span>📁</span>
            <span>文件管理器</span>
          </button>
          <button
            className={`menu-action-btn ${currentView === 'knowledge' ? 'active' : ''}`}
            onClick={() => handleViewChange('knowledge')}
            style={{ display: isAdmin ? 'flex' : 'none' }}
          >
            <span>📚</span>
            <span>知识库</span>
          </button>
          <button
            className="menu-action-btn"
            onClick={handleLogout}
            style={{ color: '#f87171' }}
          >
            <span>🚪</span>
            <span>退出登录</span>
          </button>
        </div>
      </div>
    </div>
  );
}

// 任务项组件
function TaskItem({ task, isActive, onSelect, editingTask, editTitle, onEditTitleChange, onStartEdit, onCancelEdit, onSaveEdit, onDelete }) {
  const taskId = task.id || task._id;
  const isEditing = editingTask === taskId;

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      onSaveEdit();
    } else if (e.key === 'Escape') {
      onCancelEdit();
    }
  };

  if (isEditing) {
    return (
      <div className={`task-item ${isActive ? 'active' : ''}`}>
        <div className="task-item-content">
          <input
            type="text"
            className="edit-title-input"
            value={editTitle}
            onChange={(e) => onEditTitleChange(e.target.value)}
            onKeyDown={handleKeyDown}
            autoFocus
          />
        </div>
        <div className="task-item-actions">
          <button className="task-action-btn save" onClick={onSaveEdit} title="保存">✓</button>
          <button className="task-action-btn cancel" onClick={onCancelEdit} title="取消">×</button>
        </div>
      </div>
    );
  }

  return (
    <div 
      className={`task-item ${isActive ? 'active' : ''}`}
      onClick={onSelect}
    >
      <div className="task-item-content">
        <div className="task-item-header">
          <span className="task-title">{task.title}</span>
          <span className={`task-status status-${task.status}`}>
            {task.status === 'progress' ? '进行中' : 
             task.status === 'completed' ? '已完成' : 
             task.status === 'pending' ? '等待中' : 
             task.status === 'error' ? '出错' : task.status}
          </span>
        </div>
        <div className="task-time">{task.time}</div>
      </div>
      <div className="task-item-actions">
        <button className="task-action-btn edit" onClick={(e) => onStartEdit(e, task)} title="编辑">✏️</button>
        <button className="task-action-btn delete" onClick={(e) => { e.stopPropagation(); onDelete(); }} title="删除">🗑️</button>
      </div>
    </div>
  );
}

export default App;
