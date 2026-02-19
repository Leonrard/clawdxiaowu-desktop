import React, { useState, useEffect } from 'react';

const API_BASE = '/api';

const getAuthHeaders = () => {
  const token = localStorage.getItem('authToken');
  return token ? { 'Authorization': `Bearer ${token}` } : {};
};

function AdminPanel({ onBack }) {
  const [pendingUsers, setPendingUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPendingUsers();
  }, []);

  const fetchPendingUsers = async () => {
    try {
      const res = await fetch(`${API_BASE}/admin/users/pending`, {
        headers: { ...getAuthHeaders() }
      });
      const data = await res.json();
      if (data.success) {
        setPendingUsers(data.users);
      }
    } catch (e) {
      console.error('获取待审核用户失败:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (userId) => {
    try {
      const res = await fetch(`${API_BASE}/admin/users/${userId}/approve`, {
        method: 'POST',
        headers: { ...getAuthHeaders() }
      });
      const data = await res.json();
      if (data.success) {
        alert('已通过审核');
        fetchPendingUsers();
      } else {
        alert(data.error || '操作失败');
      }
    } catch (e) {
      alert('操作失败');
    }
  };

  const handleReject = async (userId) => {
    if (!confirm('确定要拒绝并删除该用户吗？')) return;
    try {
      const res = await fetch(`${API_BASE}/admin/users/${userId}/reject`, {
        method: 'POST',
        headers: { ...getAuthHeaders() }
      });
      const data = await res.json();
      if (data.success) {
        alert('已拒绝');
        fetchPendingUsers();
      } else {
        alert(data.error || '操作失败');
      }
    } catch (e) {
      alert('操作失败');
    }
  };

  return (
    <div className="admin-panel">
      <div className="admin-header">
        <h2>👥 用户审核</h2>
        <button className="back-btn" onClick={onBack}>← 返回</button>
      </div>

      {loading ? (
        <p>加载中...</p>
      ) : pendingUsers.length === 0 ? (
        <p style={{ color: '#888', textAlign: 'center', marginTop: '40px' }}>
          暂无待审核用户 ✓
        </p>
      ) : (
        <div className="pending-users-list">
          {pendingUsers.map(user => (
            <div key={user._id} className="pending-user-card">
              <div className="user-info">
                <div className="user-avatar">
                  {user.username.charAt(0).toUpperCase()}
                </div>
                <div className="user-details">
                  <div className="user-name">{user.username}</div>
                  <div className="user-date">
                    注册时间: {new Date(user.createdAt).toLocaleString('zh-CN')}
                  </div>
                </div>
              </div>
              <div className="user-actions">
                <button 
                  className="approve-btn"
                  onClick={() => handleApprove(user._id)}
                >
                  ✓ 通过
                </button>
                <button 
                  className="reject-btn"
                  onClick={() => handleReject(user._id)}
                >
                  ✕ 拒绝
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default AdminPanel;
