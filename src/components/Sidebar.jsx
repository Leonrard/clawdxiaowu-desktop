import React from 'react';

function Sidebar({ tasks, currentTask, onSelectTask, onNewTask }) {
  const inProgressTasks = tasks.filter(t => t.group === 'in_progress');
  const todayTasks = tasks.filter(t => t.group === 'today');
  const historyTasks = tasks.filter(t => t.group === 'history');

  // 获取文件管理器 URL
  const fileManagerUrl = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'http://localhost:3000/'
    : `http://${window.location.hostname}:3000/`;

  const TaskGroup = ({ title, taskList }) => (
    <div className="task-group">
      <div className="task-group-title">{title}</div>
      {taskList.map(task => (
        <div 
          key={task.id || task._id} 
          className={`task-item ${currentTask?.id === task.id ? 'active' : ''}`}
          onClick={() => onSelectTask(task)}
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
  );

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="logo">
          <div className="logo-icon">🤖</div>
          <span>AI Agent</span>
        </div>
        <button className="new-task-btn" onClick={onNewTask}>
          <span>➕</span>
          <span>新建任务</span>
        </button>
      </div>
      
      <div className="task-list">
        <TaskGroup title="进行中" taskList={inProgressTasks} />
        <TaskGroup title="今日完成" taskList={todayTasks} />
        <TaskGroup title="历史记录" taskList={historyTasks} />
      </div>
      
      <div style={{ padding: '12px', borderTop: '1px solid var(--border)' }}>
        <a 
          href={fileManagerUrl} 
          target="_blank" 
          rel="noopener noreferrer"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '12px',
            background: 'var(--bg-hover)',
            borderRadius: '8px',
            color: 'var(--text-primary)',
            textDecoration: 'none',
            fontSize: '14px'
          }}
        >
          <span>📁</span>
          <span>文件管理器</span>
        </a>
      </div>
    </aside>
  );
}

export default Sidebar;
