import React, { useState, useEffect } from 'react';

const API_BASE = 'https://crawdxiaowu.com/api';

const getAuthHeaders = () => {
  const token = localStorage.getItem('authToken');
  return token ? { 'Authorization': `Bearer ${token}` } : {};
};

function AdminPanel({ onBack }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [tab, setTab] = useState('pending'); // 'pending' or 'all'

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const res = await fetch(`${API_BASE}/admin/users/all`, {
        headers: { ...getAuthHeaders() }
      });
      const data = await res.json();
      if (data.success) {
        setUsers(data.users);
      }
    } catch (e) {
      console.error('获取用户失败:', e);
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
        fetchUsers();
      } else {
        alert(data.error || '操作失败');
      }
    } catch (e) {
      alert('操作失败');
    }
  };

  const handleReject = async (userId) => {
    if (!confirm('确定要删除该用户吗？')) return;
    try {
      const res = await fetch(`${API_BASE}/admin/users/${userId}/reject`, {
        method: 'POST',
        headers: { ...getAuthHeaders() }
      });
      const data = await res.json();
      if (data.success) {
        alert('已删除');
        fetchUsers();
      } else {
        alert(data.error || '操作失败');
      }
    } catch (e) {
      alert('操作失败');
    }
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    if (!newUsername || !newPassword) {
      alert('请填写用户名和密码');
      return;
    }
    if (newPassword.length < 6) {
      alert('密码至少6位');
      return;
    }
    
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: newUsername, password: newPassword })
      });
      const data = await res.json();
      if (data.success) {
        alert('用户创建成功');
        setShowAddUser(false);
        setNewUsername('');
        setNewPassword('');
        fetchUsers();
      } else {
        alert(data.error || '创建失败');
      }
    } catch (e) {
      alert('创建失败');
    }
  };

  const pendingUsers = users.filter(u => !u.approved);
  const approvedUsers = users.filter(u => u.approved);

  return (
    <div className="admin-panel">
      <div className="admin-header">
        <h2>👥 用户管理</h2>
        <button className="back-btn" onClick={onBack}>← 返回</button>
      </div>

      {/* 标签切换 */}
      <div className="admin-tabs">
        <button 
          className={`tab-btn ${tab === 'pending' ? 'active' : ''}`}
          onClick={() => setTab('pending')}
        >
          待审核 ({pendingUsers.length})
        </button>
        <button 
          className={`tab-btn ${tab === 'all' ? 'active' : ''}`}
          onClick={() => setTab('all')}
        >
          所有用户 ({users.length})
        </button>
      </div>

      {/* 添加用户按钮 */}
      <button 
        className="add-user-btn"
        onClick={() => setShowAddUser(!showAddUser)}
      >
        ➕ 添加用户
      </button>

      {/* 添加用户表单 */}
      {showAddUser && (
        <form className="add-user-form" onSubmit={handleAddUser}>
          <input
            type="text"
            placeholder="用户名"
            value={newUsername}
            onChange={(e) => setNewUsername(e.target.value)}
          />
          <input
            type="password"
            placeholder="密码"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
          <button type="submit">创建</button>
          <button type="button" onClick={() => setShowAddUser(false)}>取消</button>
        </form>
      )}

      {loading ? (
        <p>加载中...</p>
      ) : tab === 'pending' ? (
        pendingUsers.length === 0 ? (
          <p style={{ color: '#888', textAlign: 'center', marginTop: '40px' }}>
            暂无待审核用户 ✓
          </p>
        ) : (
          <div className="users-list">
            {pendingUsers.map(user => (
              <div key={user._id} className="user-card">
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
                    ✕ 删除
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="users-list">
          {approvedUsers.map(user => (
            <div key={user._id} className="user-card">
              <div className="user-info">
                <div className="user-avatar">
                  {user.username.charAt(0).toUpperCase()}
                </div>
                <div className="user-details">
                  <div className="user-name">
                    {user.username}
                    {user.isAdmin && <span className="admin-badge">管理员</span>}
                  </div>
                  <div className="user-date">
                    注册时间: {new Date(user.createdAt).toLocaleString('zh-CN')}
                  </div>
                </div>
              </div>
              <div className="user-actions">
                {!user.isAdmin && (
                  <>
                    <button 
                      className="reject-btn"
                      onClick={() => handleReject(user._id)}
                    >
                      🗑️ 删除
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default AdminPanel;
