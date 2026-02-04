import React, { useState, useEffect } from 'react';
import Sidebar from './components/Sidebar';
import ContentArea from './components/ContentArea';
import TaskPanel from './components/TaskPanel';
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
  const [isMobileTaskPanelOpen, setIsMobileTaskPanelOpen] = useState(false);
  const [currentView, setCurrentView] = useState('chat'); // 'chat' 或 'skills' 或 'files'

  // 获取任务列表
  const fetchTasks = async () => {
    try {
      const res = await fetch(`${API_BASE}/tasks`);
      const data = await res.json();
      if (data.success && data.tasks.length > 0) {
        setTasks(data.tasks);
        if (!currentTask) {
          setCurrentTask(data.tasks[0]);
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

  // 获取任务ID（兼容 id 和 _id）
  const getTaskId = (task) => task.id || task._id;

  const handleSelectTask = (task) => {
    setCurrentTask(task);
    setIsMobileTaskPanelOpen(false);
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
        setIsMobileTaskPanelOpen(false);
      }
    } catch (error) {
      console.error('创建任务失败:', error);
    }
  };

  // 处理任务更新
  const handleTaskUpdate = (updatedTask) => {
    setTasks(tasks.map(t => getTaskId(t) === getTaskId(updatedTask) ? { ...t, title: updatedTask.title } : t));
    if (currentTask && getTaskId(currentTask) === getTaskId(updatedTask)) {
      setCurrentTask({ ...currentTask, title: updatedTask.title });
    }
  };

  // 处理任务删除
  const handleTaskDelete = (deletedTaskId) => {
    const newTasks = tasks.filter(t => getTaskId(t) !== deletedTaskId);
    setTasks(newTasks);
    if (currentTask && getTaskId(currentTask) === deletedTaskId) {
      setCurrentTask(newTasks.length > 0 ? newTasks[0] : null);
    }
  };

  const toggleMobileTaskPanel = () => {
    setIsMobileTaskPanelOpen(!isMobileTaskPanelOpen);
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
      <aside className="sidebar">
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
                  <span className={`task-status status-${task.status}`}>
                    {task.status === 'completed' ? '已完成' : '已完成'}
                  </span>
                </div>
                <div className="task-time">{task.time}</div>
              </div>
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
      
      <div className="main-content">
        {currentView === 'chat' ? (
          <>
            <ContentArea task={currentTask} />
            <TaskPanel task={currentTask} />
          </>
        ) : currentView === 'skills' ? (
          <SkillsManager />
        ) : (
          <FileManager onBack={() => setCurrentView('chat')} />
        )}
      </div>
      
      {/* 移动端任务切换按钮 */}
      {currentView === 'chat' && (
        <button 
          className="mobile-task-toggle"
          onClick={toggleMobileTaskPanel}
          title="任务管理"
        >
          📋
        </button>
      )}
      
      {/* 移动端底部导航 */}
      {currentView !== 'chat' && (
        <button 
          className="mobile-task-toggle"
          style={{ bottom: '70px' }}
          onClick={() => setCurrentView('chat')}
          title="返回对话"
        >
          💬
        </button>
      )}
      
      {/* 移动端任务面板 */}
      {currentView === 'chat' && (
        <div className={`task-panel mobile-task-panel ${isMobileTaskPanelOpen ? 'show' : ''}`}>
          <div className="panel-header">
            📋 任务列表
          </div>
          <div className="panel-content" style={{ padding: '12px' }}>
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
                    <span className={`task-status status-${task.status}`}>
                      {task.status === 'completed' ? '已完成' : '已完成'}
                    </span>
                  </div>
                  <div className="task-time">{task.time}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
