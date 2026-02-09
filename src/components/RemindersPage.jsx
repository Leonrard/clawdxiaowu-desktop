import React, { useState, useEffect } from 'react';

const API_BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ? 'http://localhost:5000/api'
  : `${window.location.protocol}//${window.location.hostname}:5000/api`;

function RemindersPage({ onBack, onRefresh }) {
  const [reminders, setReminders] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchReminders();
  }, []);

  const fetchReminders = async () => {
    try {
      const res = await fetch(`${API_BASE}/reminders`);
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

  const markAsRead = async (id) => {
    try {
      await fetch(`${API_BASE}/reminders/${id}/read`, { method: 'PUT' });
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
      await fetch(`${API_BASE}/reminders/read-all`, { method: 'PUT' });
      setReminders(reminders.map(r => ({ ...r, read: true })));
      setUnreadCount(0);
    } catch (error) {
      console.error('标记全部已读失败:', error);
    }
  };

  const deleteReminder = async (id) => {
    try {
      await fetch(`${API_BASE}/reminders/${id}`, { method: 'DELETE' });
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
        <h1>🔔 消息提醒</h1>
        {unreadCount > 0 && (
          <button className="mark-all-read-btn" onClick={markAllRead}>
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
                  
                  {/* 显示任务内容或执行结果 */}
                  {reminder.taskResult ? (
                    <div className="reminder-result">
                      <div className="result-label">执行结果：</div>
                      <div className="result-content">{reminder.taskResult}</div>
                    </div>
                  ) : reminder.content ? (
                    <div className="reminder-message">{reminder.content}</div>
                  ) : null}
                </div>
                <div className="reminder-actions">
                  {!reminder.read && (
                    <button 
                      className="action-btn read-btn"
                      onClick={() => markAsRead(reminder._id)}
                      title="标记已读"
                    >
                      ✓ 已读
                    </button>
                  )}
                  <button 
                    className="action-btn delete-btn"
                    onClick={() => deleteReminder(reminder._id)}
                    title="删除"
                  >
                    删除
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default RemindersPage;
