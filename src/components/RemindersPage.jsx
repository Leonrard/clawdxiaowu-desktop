import React, { useState, useEffect } from 'react';

const API_BASE = '/api';

// 获取带认证的请求头
const getAuthHeaders = () => {
  const token = localStorage.getItem('authToken');
  return token ? { 'Authorization': `Bearer ${token}` } : {};
};

function RemindersPage({ onBack, onRefresh }) {
  const [reminders, setReminders] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('reminders'); // 'reminders' 或 'tasks'
  const [selectedTask, setSelectedTask] = useState(null); // 查看详情

  useEffect(() => {
    fetchReminders();
  }, []);

  // 当切换到定时任务Tab时，自动获取并同步任务
  useEffect(() => {
    if (activeTab === 'tasks') {
      fetchTasks();
    }
  }, [activeTab]);

  // 获取并同步定时任务
  const fetchTasks = async () => {
    try {
      // 先从 OpenClaw 同步最新任务到工作台
      await fetch(`${API_BASE}/cron-tasks/sync-from-openclaw`, {
        method: 'POST',
        headers: { ...getAuthHeaders() }
      });
      
      // 再获取工作台任务列表
      const res = await fetch(`${API_BASE}/cron-tasks`, {
        headers: { ...getAuthHeaders() }
      });
      const data = await res.json();
      if (data.success) {
        setTasks(data.tasks);
      }
    } catch (error) {
      console.error('获取任务失败:', error);
    }
  };

  const fetchReminders = async () => {
    try {
      const res = await fetch(`${API_BASE}/reminders`, {
        headers: { ...getAuthHeaders() }
      });
      const data = await res.json();
      if (data.success) {
        setReminders(data.reminders);
        setUnreadCount(data.unreadCount);
        onRefresh?.();
      }
    } catch (error) {
      console.error('获取提醒失败:', error);
    } finally {
      setLoading(false);
    }
  };

  // 查询天气并更新提醒
  const queryWeather = async (id) => {
    try {
      // 调用前端天气 API
      const response = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=31.2304&longitude=121.4737&current=temperature_2m,relative_humidity_2m,weather_code&timezone=Asia%2FShanghai`);
      const data = await response.json();
      
      const temp = data.current?.temperature_2m || 'N/A';
      const humidity = data.current?.relative_humidity_2m || 'N/A';
      const weatherCode = data.current?.weather_code || 0;
      
      const weatherMap = {
        0: '晴朗', 1: ' mainly晴朗', 2: '多云', 3: '阴天',
        45: '雾', 48: '雾凇', 51: '小毛毛雨', 61: '小雨',
        71: '小雪', 80: '阵雨', 95: '雷暴'
      };
      
      const weatherDesc = weatherMap[weatherCode] || '未知';
      
      const weatherResult = `🌤️ 上海天气（实时）

**温度**: ${temp}°C
**湿度**: ${humidity}%
**天气**: ${weatherDesc}

数据来源: Open-Meteo`;
      
      // 更新提醒内容
      await fetch(`${API_BASE}/reminders/${id}/update-result`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          ...getAuthHeaders()
        },
        body: JSON.stringify({ taskResult: weatherResult })
      });
      
      // 重新获取提醒列表
      fetchReminders();
    } catch (error) {
      console.error('查询天气失败:', error);
    }
  };

  const markAsRead = async (id) => {
    try {
      await fetch(`${API_BASE}/reminders/${id}/read`, { 
        method: 'PUT',
        headers: { ...getAuthHeaders() }
      });
      setReminders(reminders.map(r => 
        r._id === id ? { ...r, read: true } : r
      ));
      setUnreadCount(Math.max(0, unreadCount - 1));
    } catch (error) {
      console.error('标记已读失败:', error);
    }
  };

  const markAllRead = async () => {
    try {
      await fetch(`${API_BASE}/reminders/read-all`, { 
        method: 'PUT',
        headers: { ...getAuthHeaders() }
      });
      setReminders(reminders.map(r => ({ ...r, read: true })));
      setUnreadCount(0);
    } catch (error) {
      console.error('标记全部已读失败:', error);
    }
  };

  const deleteReminder = async (id) => {
    try {
      await fetch(`${API_BASE}/reminders/${id}`, { 
        method: 'DELETE',
        headers: { ...getAuthHeaders() }
      });
      const wasUnread = reminders.find(r => r._id === id && !r.read);
      setReminders(reminders.filter(r => r._id !== id));
      if (wasUnread) {
        setUnreadCount(Math.max(0, unreadCount - 1));
      }
    } catch (error) {
      console.error('删除提醒失败:', error);
    }
  };

  return (
    <div className="reminders-page">
      <div className="reminders-page-header">
        <button className="back-btn" onClick={onBack}>
          ← 返回
        </button>
        <h1>📋 计划与提醒</h1>
      </div>

      <div className="tab-bar">
        <button 
          className={`tab-btn ${activeTab === 'reminders' ? 'active' : ''}`}
          onClick={() => setActiveTab('reminders')}
        >
          🔔 消息提醒
          {unreadCount > 0 && <span className="tab-badge">{unreadCount}</span>}
        </button>
        <button 
          className={`tab-btn ${activeTab === 'tasks' ? 'active' : ''}`}
          onClick={() => setActiveTab('tasks')}
        >
          📅 定时任务
        </button>
      </div>

      {activeTab === 'reminders' ? (
        <RemindersTab 
          reminders={reminders}
          loading={loading}
          unreadCount={unreadCount}
          onMarkAsRead={markAsRead}
          onMarkAllRead={markAllRead}
          onDelete={deleteReminder}
          onRefresh={fetchReminders}
          onQueryWeather={queryWeather}
        />
      ) : (
        <TasksTab 
          tasks={tasks} 
          onRefresh={fetchTasks} 
          selectedTask={selectedTask} 
          setSelectedTask={setSelectedTask} 
        />
      )}
    </div>
  );
}

// 消息提醒 Tab
function RemindersTab({ reminders, loading, unreadCount, onMarkAsRead, onMarkAllRead, onDelete, onRefresh, onQueryWeather }) {
  const [queryingIds, setQueryingIds] = useState([]);
  
  const handleQueryWeather = async (id) => {
    setQueryingIds(prev => [...prev, id]);
    await onQueryWeather(id);
    setQueryingIds(prev => prev.filter(pid => pid !== id));
  };
  
  return (
    <>
      <div className="reminders-page-header" style={{ padding: '12px 24px' }}>
        <h1 style={{ fontSize: '16px' }}>🔔 消息提醒</h1>
        {unreadCount > 0 && (
          <button className="mark-all-read-btn" onClick={onMarkAllRead}>
            全部已读
          </button>
        )}
      </div>

      <div className="reminders-page-content">
        {loading ? (
          <div className="loading">加载中...</div>
        ) : reminders.length === 0 ? (
          <div className="empty">
            <div className="empty-icon">🔔</div>
            <div className="empty-text">当前无消息提醒</div>
          </div>
        ) : (
          <div className="reminders-list">
            {reminders.map(reminder => (
              <div 
                key={reminder._id} 
                className={`reminder-item ${reminder.read ? 'read' : 'unread'}`}
              >
                <div className="reminder-content">
                  <div className="reminder-title">
                    {reminder.title}
                    {!reminder.executed && !reminder.notified && (
                      <span className="pending-badge">待执行</span>
                    )}
                    {reminder.executed && (
                      <span className="sent-badge">已完成</span>
                    )}
                    {!reminder.executed && reminder.notified && (
                      <span className="sent-badge">已发送</span>
                    )}
                    {!reminder.read && <span className="unread-badge">新</span>}
                  </div>
                  <div className="reminder-time">
                    {reminder.time}
                    {!reminder.executed && reminder.scheduledAt && (
                      <span className="schedule-time">
                        （预定：{new Date(reminder.scheduledAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}）
                      </span>
                    )}
                    {reminder.executed && reminder.executedAt && (
                      <span className="schedule-time">
                        （执行：{new Date(reminder.executedAt).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}）
                      </span>
                    )}
                  </div>
                  
                  {reminder.taskResult ? (
                    <div className="reminder-result">
                      <div className="result-label">执行结果：</div>
                      <div className="result-content">
                        {reminder.taskResult}
                        {/* 如果是天气任务且查询失败，显示"点击查询"按钮 */}
                        {(reminder.title.includes('天气') || reminder.content?.includes('天气')) && 
                         reminder.taskResult.includes('暂时不可用') && (
                          <button 
                            className="query-weather-btn"
                            onClick={() => handleQueryWeather(reminder._id)}
                            disabled={queryingIds.includes(reminder._id)}
                          >
                            {queryingIds.includes(reminder._id) ? '查询中...' : '🌤️ 点击查询天气'}
                          </button>
                        )}
                      </div>
                    </div>
                  ) : reminder.content ? (
                    <div className="reminder-message">{reminder.content}</div>
                  ) : null}
                </div>
                <div className="reminder-actions">
                  {!reminder.read && (
                    <button 
                      className="action-btn read-btn"
                      onClick={() => onMarkAsRead(reminder._id)}
                    >
                      ✓ 已读
                    </button>
                  )}
                  <button 
                    className="action-btn delete-btn"
                    onClick={() => onDelete(reminder._id)}
                  >
                    删除
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

// 定时任务 Tab
function TasksTab({ tasks, onRefresh, selectedTask, setSelectedTask }) {
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newTask, setNewTask] = useState({
    title: '',
    content: '',
    scheduledAt: '',
    recurring: 'none',  // none, hourly, daily, weekly, monthly
    recurringInterval: 5  // 分钟数（仅 hourly 有效）
  });

  useEffect(() => {
    if (onRefresh) {
      onRefresh();
    }
    setLoading(false);
  }, []);

  const createTask = async () => {
    if (!newTask.title || !newTask.scheduledAt) {
      alert('请填写任务名称和执行时间');
      return;
    }

    try {
      const res = await fetch(`${API_BASE}/cron-tasks`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...getAuthHeaders()
        },
        body: JSON.stringify(newTask)
      });
      const data = await res.json();
      if (data.success) {
        setShowCreate(false);
        setNewTask({ title: '', content: '', scheduledAt: '', recurring: 'none', recurringInterval: 5 });
        onRefresh?.();
      }
    } catch (error) {
      console.error('创建任务失败:', error);
    }
  };

  // 从 OpenClaw 同步任务到工作台
  const syncFromOpenClaw = async () => {
    if (!confirm('将从 OpenClaw 同步定时任务到工作台，是否继续？')) return;
    
    try {
      const res = await fetch(`${API_BASE}/cron-tasks/sync-from-openclaw`, {
        method: 'POST',
        headers: { ...getAuthHeaders() }
      });
      const data = await res.json();
      if (data.success) {
        alert(data.message);
        fetchTasks();
        onRefresh?.();
      } else {
        alert('同步失败: ' + data.error);
      }
    } catch (error) {
      console.error('同步失败:', error);
      alert('同步失败: ' + error.message);
    }
  };

  // 同步工作台任务到 OpenClaw
  const syncToOpenClaw = async () => {
    if (!confirm('将工作台定时任务同步到 OpenClaw，是否继续？')) return;
    
    try {
      const res = await fetch(`${API_BASE}/cron-tasks/sync-to-openclaw`, {
        method: 'POST',
        headers: { ...getAuthHeaders() }
      });
      const data = await res.json();
      if (data.success) {
        alert(data.message);
        fetchTasks();
        onRefresh?.();
      } else {
        alert('同步失败: ' + data.error);
      }
    } catch (error) {
      console.error('同步失败:', error);
      alert('同步失败: ' + error.message);
    }
  };

  const deleteTask = async (id) => {
    if (!confirm('确定删除该定时任务？')) return;
    
    try {
      await fetch(`${API_BASE}/cron-tasks/${id}`, { 
        method: 'DELETE',
        headers: { ...getAuthHeaders() }
      });
      onRefresh?.();
    } catch (error) {
      console.error('删除任务失败:', error);
    }
  };

  return (
    <>
      <div className="reminders-page-header" style={{ padding: '12px 24px' }}>
        <h1 style={{ fontSize: '16px' }}>📅 定时任务</h1>
        <button className="create-task-btn" onClick={() => setShowCreate(true)}>
          + 创建任务
        </button>
      </div>

      {/* 创建任务表单 */}
      {showCreate && (
        <div className="create-task-form">
          <div className="form-group">
            <label>任务名称</label>
            <input 
              type="text" 
              value={newTask.title}
              onChange={e => setNewTask({...newTask, title: e.target.value})}
              placeholder="如：喝水提醒"
            />
          </div>
          <div className="form-group">
            <label>提醒内容</label>
            <textarea 
              value={newTask.content}
              onChange={e => setNewTask({...newTask, content: e.target.value})}
              placeholder="如：该喝水了！"
              rows={3}
            />
          </div>
          <div className="form-group">
            <label>执行时间</label>
            <input 
              type="datetime-local" 
              value={newTask.scheduledAt}
              onChange={e => setNewTask({...newTask, scheduledAt: e.target.value})}
            />
          </div>
          
          {/* 固定频率选择 */}
          <div className="form-group">
            <label>固定频率（可选）</label>
            <select 
              value={newTask.recurring}
              onChange={e => setNewTask({...newTask, recurring: e.target.value})}
              style={{
                width: '100%',
                padding: '10px',
                border: '1px solid var(--border)',
                borderRadius: '8px',
                background: 'var(--bg-dark)',
                color: 'var(--text-primary)',
                fontSize: '14px'
              }}
            >
              <option value="none">不重复</option>
              <option value="hourly">每5分钟</option>
              <option value="hourly">每10分钟</option>
              <option value="hourly">每30分钟</option>
              <option value="hourly">每1小时</option>
              <option value="daily">每天</option>
              <option value="weekly">每周</option>
              <option value="monthly">每月</option>
            </select>
          </div>
          
          {/* 仅当选择"每5分钟"时显示间隔选择 */}
          {newTask.recurring === 'hourly' && (
            <div className="form-group">
              <label>重复间隔（分钟）</label>
              <select 
                value={newTask.recurringInterval}
                onChange={e => setNewTask({...newTask, recurringInterval: parseInt(e.target.value)})}
                style={{
                  width: '100%',
                  padding: '10px',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  background: 'var(--bg-dark)',
                  color: 'var(--text-primary)',
                  fontSize: '14px'
                }}
              >
                <option value={5}>每5分钟</option>
                <option value={10}>每10分钟</option>
                <option value={15}>每15分钟</option>
                <option value={30}>每30分钟</option>
                <option value={60}>每1小时</option>
              </select>
            </div>
          )}
          
          <div className="form-actions">
            <button className="cancel-btn" onClick={() => {
              setShowCreate(false);
              setNewTask({ title: '', content: '', scheduledAt: '', recurring: 'none', recurringInterval: 5 });
            }}>取消</button>
            <button className="submit-btn" onClick={createTask}>创建</button>
          </div>
        </div>
      )}

      <div className="reminders-page-content">
        {loading ? (
          <div className="loading">加载中...</div>
        ) : tasks.length === 0 ? (
          <div className="empty">
            <div className="empty-icon">📅</div>
            <div className="empty-text">暂无定时任务</div>
            <button className="create-first-btn" onClick={() => setShowCreate(true)}>
              创建第一个任务
            </button>
          </div>
        ) : (
          <div className="tasks-list">
            {tasks.map(task => (
              <div key={task.id} className={`task-item ${task.status}`}>
                <div className="task-info">
                  <div className="task-title">{task.title}</div>
                  <div className="task-time">
                    📅 {new Date(task.scheduledAt).toLocaleString('zh-CN')}
                    {task.recurring && task.recurring !== 'none' && (
                      <span className="recurring-badge">🔄 {getRecurringText(task.recurring)}</span>
                    )}
                  </div>
                  <div className="task-content">{task.content}</div>
                </div>
                <div className="task-actions">
                  <button 
                    className="action-btn view-btn"
                    onClick={() => setSelectedTask(task)}
                    title="查看详情"
                  >
                    📋
                  </button>
                  <button 
                    className="delete-task-btn"
                    onClick={() => deleteTask(task.id)}
                  >
                    🗑️
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 任务详情弹窗 */}
      {selectedTask && (
        <div className="modal-overlay" onClick={() => setSelectedTask(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>📋 任务详情</h3>
              <button className="close-btn" onClick={() => setSelectedTask(null)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="detail-item">
                <label>任务名称</label>
                <div>{selectedTask.title}</div>
              </div>
              <div className="detail-item">
                <label>任务内容</label>
                <div>{selectedTask.content || '-'}</div>
              </div>
              <div className="detail-item">
                <label>执行时间</label>
                <div>{new Date(selectedTask.scheduledAt).toLocaleString('zh-CN')}</div>
              </div>
              <div className="detail-item">
                <label>重复频率</label>
                <div>
                  {selectedTask.recurring && selectedTask.recurring !== 'none' 
                    ? `🔄 ${getRecurringText(selectedTask.recurring)}`
                    : '不重复'}
                </div>
              </div>
              <div className="detail-item">
                <label>当前状态</label>
                <div>
                  {selectedTask.status === 'pending' && '⏳ 待执行'}
                  {selectedTask.status === 'running' && '🔄 执行中'}
                  {selectedTask.status === 'completed' && '✅ 已完成'}
                </div>
              </div>
              {selectedTask.lastResult && (
                <div className="detail-item">
                  <label>上次执行结果</label>
                  <div className="last-result">{selectedTask.lastResult}</div>
                </div>
              )}
              {selectedTask.lastExecutedAt && (
                <div className="detail-item">
                  <label>上次执行时间</label>
                  <div>{new Date(selectedTask.lastExecutedAt).toLocaleString('zh-CN')}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// 格式化重复频率文本
function getRecurringText(recurring) {
  const map = {
    hourly: '每小时',
    daily: '每天',
    weekly: '每周',
    monthly: '每月'
  };
  return map[recurring] || recurring;
}

export default RemindersPage;
