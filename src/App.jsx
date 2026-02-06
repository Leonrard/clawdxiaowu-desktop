import React, { useState, useEffect } from 'react';
import ContentArea from './components/ContentArea';
import SkillsManager from './components/SkillsManager';
import FileManager from './components/FileManager';

// 使用当前域名，自动适应开发/生产环境
const API_BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ? 'http://localhost:5000/api'
  : `${window.location.protocol}//${window.location.hostname}:5000/api`;

function App() {
  const [currentTask, setCurrentTask] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [currentView, setCurrentView] = useState('chat');
  const [editingTask, setEditingTask] = useState(null);
  const [editTitle, setEditTitle] = useState('');

  // 获取任务ID（兼容 id 和 _id）
  const getTaskId = (task) => task?.id || task?._id;

  // 获取任务列表
  const fetchTasks = async () => {
    try {
      const res = await fetch(`${API_BASE}/tasks`);
      const data = await res.json();
      if (data.success) {
        let currentTaskId = null;
        if (currentTask) {
          currentTaskId = getTaskId(currentTask);
        }
        
        setTasks(data.tasks);
        
        if (currentTaskId) {
          const updatedTask = data.tasks.find(t => getTaskId(t) === currentTaskId);
          if (updatedTask) {
            setCurrentTask(updatedTask);
          }
        }
      }
    } catch (error) {
      console.error('获取任务失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (currentView === 'chat') {
      fetchTasks();
    }
  }, [currentView]);

  const handleSelectTask = (task) => {
    setCurrentTask(task);
    setIsMobileMenuOpen(false);
  };

  const handleNewTask = async () => {
    try {
      const res = await fetch(`${API_BASE}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
        headers: { 'Content-Type': 'application/json' },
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
        method: 'DELETE'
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

  if (loading) {
    return (
      <div className="app-container" style={{ justifyContent: 'center', alignItems: 'center' }}>
        <div style={{ color: '#94a3b8' }}>加载中...</div>
      </div>
    );
  }

  return (
    <div className="app-container">
      {/* 桌面端侧边栏 */}
      <aside className="sidebar desktop-sidebar">
        <div className="sidebar-header">
          <div className="logo">
            <div className="logo-icon">🤖</div>
            <span>AI Agent</span>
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

        {/* 技能管理入口 */}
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
      </aside>
      
      {/* 主内容区 */}
      <div className="main-content">
        {currentView === 'chat' ? (
          <ContentArea task={currentTask} onTaskStatusChange={fetchTasks} />
        ) : currentView === 'skills' ? (
          <SkillsManager />
        ) : (
          <FileManager onBack={() => setCurrentView('chat')} />
        )}
      </div>
      
      {/* 移动端菜单按钮 */}
      <button 
        className="mobile-menu-toggle"
        onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        title="菜单"
      >
        {isMobileMenuOpen ? '✕' : '☰'}
      </button>
      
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
            <span>AI Agent</span>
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
            className={`menu-action-btn ${currentView === 'skills' ? 'active' : ''}`}
            onClick={() => handleViewChange('skills')}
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
