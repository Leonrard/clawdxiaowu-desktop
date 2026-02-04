import React, { useState } from 'react';

const API_BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ? 'http://localhost:5000/api'
  : `${window.location.protocol}//${window.location.hostname}:5000/api`;

function Sidebar({ tasks, currentTask, onSelectTask, onNewTask, onTaskUpdate, onTaskDelete }) {
  const [editingTask, setEditingTask] = useState(null);
  const [editTitle, setEditTitle] = useState('');

  const inProgressTasks = tasks.filter(t => t.group === 'in_progress');
  const todayTasks = tasks.filter(t => t.group === 'today');
  const historyTasks = tasks.filter(t => t.group === 'history');

  // 获取文件管理器 URL
  const fileManagerUrl = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'http://localhost:3000/'
    : `http://${window.location.hostname}:3000/`;

  // 获取任务ID（兼容 id 和 _id）
  const getTaskId = (task) => task.id || task._id;

  // 开始编辑
  const startEdit = (e, task) => {
    e.stopPropagation();
    setEditingTask(getTaskId(task));
    setEditTitle(task.title);
  };

  // 保存编辑
  const saveEdit = async () => {
    if (editTitle.trim() && editingTask) {
      try {
        const res = await fetch(`${API_BASE}/tasks/${editingTask}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: editTitle.trim() })
        });
        const data = await res.json();
        if (data.success) {
          onTaskUpdate({ ...tasks.find(t => getTaskId(t) === editingTask), title: editTitle.trim() });
        }
      } catch (error) {
        console.error('重命名失败:', error);
      }
    }
    setEditingTask(null);
    setEditTitle('');
  };

  // 取消编辑
  const cancelEdit = () => {
    setEditingTask(null);
    setEditTitle('');
  };

  // 删除任务
  const handleDelete = async (e, taskId) => {
    e.stopPropagation();
    if (window.confirm('确定要删除这个任务吗？历史消息也会被删除。')) {
      try {
        const res = await fetch(`${API_BASE}/tasks/${taskId}`, {
          method: 'DELETE'
        });
        const data = await res.json();
        if (data.success) {
          onTaskDelete(taskId);
        }
      } catch (error) {
        console.error('删除失败:', error);
      }
    }
  };

  const TaskGroup = ({ title, taskList }) => (
    <div className="task-group">
      <div className="task-group-title">{title}</div>
      {taskList.map(task => {
        const taskId = getTaskId(task);
        const isActive = currentTask && getTaskId(currentTask) === taskId;
        const isEditing = editingTask === taskId;
        
        return (
          <div 
            key={taskId} 
            className={`task-item ${isActive ? 'active' : ''}`}
            onClick={() => !isEditing && onSelectTask(task)}
          >
            {isEditing ? (
              <div className="task-edit-form" onClick={e => e.stopPropagation()}>
                <input
                  type="text"
                  className="task-edit-input"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') saveEdit();
                    if (e.key === 'Escape') cancelEdit();
                  }}
                  autoFocus
                />
                <button className="task-edit-save" onClick={saveEdit}>✓</button>
                <button className="task-edit-cancel" onClick={cancelEdit}>✕</button>
              </div>
            ) : (
              <>
                <div className="task-item-header">
                  <span className="task-title">{task.title}</span>
                  <span className={`task-status status-${task.status}`}>
                    {task.status === 'progress' ? '进行中' : 
                     task.status === 'completed' ? '已完成' : 
                     task.status === 'pending' ? '等待中' : '出错'}
                  </span>
                </div>
                <div className="task-item-footer">
                  <span className="task-time">{task.time}</span>
                  <div className="task-actions">
                    <button 
                      className="task-action-btn"
                      onClick={(e) => startEdit(e, task)}
                      title="重命名"
                    >
                      ✏️
                    </button>
                    <button 
                      className="task-action-btn task-delete-btn"
                      onClick={(e) => handleDelete(e, taskId)}
                      title="删除"
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        );
      })}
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
