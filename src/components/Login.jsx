import React, { useState, useEffect, useRef } from 'react';

// 粒子效果组件
function Particles() {
  const canvasRef = useRef(null);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let particles = [];
    
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    
    window.addEventListener('resize', resize);
    resize();
    
    // 创建粒子
    for (let i = 0; i < 50; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        size: Math.random() * 3 + 1,
        speedX: (Math.random() - 0.5) * 0.5,
        speedY: (Math.random() - 0.5) * 0.5,
        opacity: Math.random() * 0.5 + 0.2
      });
    }
    
    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      particles.forEach(p => {
        p.x += p.speedX;
        p.y += p.speedY;
        
        if (p.x < 0 || p.x > canvas.width) p.speedX *= -1;
        if (p.y < 0 || p.y > canvas.height) p.speedY *= -1;
        
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(100, 150, 255, ${p.opacity})`;
        ctx.fill();
      });
      
      requestAnimationFrame(animate);
    };
    
    animate();
    
    return () => window.removeEventListener('resize', resize);
  }, []);
  
  return <canvas ref={canvasRef} className="particles-canvas" />;
}

// 渐变光球组件
function GradientOrbs() {
  return (
    <>
      <div className="orb orb-1" />
      <div className="orb orb-2" />
      <div className="orb orb-3" />
    </>
  );
}

function Login({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState(null);
  const [isRegister, setIsRegister] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    
    try {
      const API_BASE = 'https://crawdxiaowu.com/api';
      const endpoint = isRegister ? '/auth/register' : '/auth/login';
      
      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      
      const data = await res.json();
      
      if (data.success) {
        if (isRegister) {
          // 注册成功后自动登录
          setError('');
          setIsRegister(false);
          // 尝试登录
          const loginRes = await fetch(`${API_BASE}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
          });
          const loginData = await loginRes.json();
          if (loginData.success) {
            localStorage.setItem('authToken', loginData.token);
            localStorage.setItem('username', username);
            onLogin(username, loginData.user.isAdmin);
          } else {
            setError(loginData.error || '注册成功但登录失败');
          }
        } else {
          // 保存 token
          localStorage.setItem('authToken', data.token);
          localStorage.setItem('username', username);
          onLogin(username, data.user.isAdmin);
        }
      } else {
        setError(data.error || data.message || (isRegister ? '注册失败' : '登录失败'));
      }
    } catch (err) {
      setError('连接失败，请检查后端服务');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <Particles />
      <GradientOrbs />
      
      <div className="login-card">
        {/* Logo区域 */}
        <div className="login-header">
          <div className="logo-container">
            <div className="logo-ring"></div>
            <div className="logo-inner">🤖</div>
          </div>
          <h1>clawd小吴工作台</h1>
          <p>AI 智能助手</p>
        </div>
        
        <form onSubmit={handleSubmit} className="login-form">
          <div className={`input-group ${focused === 'username' ? 'focused' : ''}`}>
            <span className="input-icon">👤</span>
            <input
              type="text"
              placeholder="用户名"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onFocus={() => setFocused('username')}
              onBlur={() => setFocused(null)}
              required
            />
          </div>
          
          <div className={`input-group ${focused === 'password' ? 'focused' : ''}`}>
            <span className="input-icon">🔒</span>
            <input
              type="password"
              placeholder="密码"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onFocus={() => setFocused('password')}
              onBlur={() => setFocused(null)}
              required
            />
          </div>
          
          {error && <div className="error-message">{error}</div>}
          
          <button type="submit" className="login-btn" disabled={loading}>
            {loading ? (isRegister ? '注册中...' : '登录中...') : (isRegister ? '注 册' : '登 录')}
          </button>
        </form>
        
        <div className="login-toggle">
          <button 
            type="button" 
            className="toggle-btn"
            onClick={() => {
              setIsRegister(!isRegister);
              setError('');
            }}
          >
            {isRegister ? '已有账号？立即登录' : '没有账号？立即注册'}
          </button>
        </div>
        
        <div className="login-footer">
          <p>🔒 登录后即可使用 AI 助手</p>
        </div>
      </div>
      
      <style>{`
        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
        }
        
        .login-container {
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(135deg, #0f0c29 0%, #1a1a2e 50%, #16213e 100%);
          position: relative;
          overflow: hidden;
        }
        
        .particles-canvas {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          z-index: 1;
        }
        
        .orb {
          position: absolute;
          border-radius: 50%;
          filter: blur(80px);
          z-index: 1;
          animation: pulse 4s ease-in-out infinite;
        }
        
        .orb-1 {
          width: 400px;
          height: 400px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          top: -200px;
          left: -100px;
          opacity: 0.4;
        }
        
        .orb-2 {
          width: 300px;
          height: 300px;
          background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
          bottom: -150px;
          right: -50px;
          opacity: 0.3;
          animation-delay: 1s;
        }
        
        .orb-3 {
          width: 200px;
          height: 200px;
          background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          opacity: 0.2;
          animation-delay: 2s;
        }
        
        @keyframes pulse {
          0%, 100% { transform: scale(1); opacity: 0.3; }
          50% { transform: scale(1.1); opacity: 0.5; }
        }
        
        .login-card {
          position: relative;
          z-index: 10;
          background: rgba(255, 255, 255, 0.08);
          backdrop-filter: blur(20px);
          border-radius: 24px;
          padding: 48px 40px;
          width: 100%;
          max-width: 420px;
          border: 1px solid rgba(255, 255, 255, 0.15);
          box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.5),
                      0 0 0 1px rgba(255, 255, 255, 0.1);
          animation: cardAppear 0.8s ease-out;
        }
        
        @keyframes cardAppear {
          from {
            opacity: 0;
            transform: translateY(30px) scale(0.95);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
        
        .login-header {
          text-align: center;
          margin-bottom: 36px;
        }
        
        .logo-container {
          position: relative;
          width: 80px;
          height: 80px;
          margin: 0 auto 20px;
        }
        
        .logo-ring {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          border-radius: 50%;
          border: 3px solid transparent;
          background: linear-gradient(135deg, #667eea, #764ba2, #f093fb) border-box;
          -webkit-mask: linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0);
          mask: linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0);
          -webkit-mask-composite: xor;
          mask-composite: exclude;
          animation: rotate 10s linear infinite;
        }
        
        @keyframes rotate {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        
        .logo-inner {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          font-size: 40px;
          filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.3));
        }
        
        .login-header h1 {
          font-size: 28px;
          font-weight: 700;
          color: #fff;
          margin-bottom: 8px;
          letter-spacing: -0.5px;
        }
        
        .login-header p {
          font-size: 14px;
          color: rgba(255, 255, 255, 0.6);
        }
        
        .login-form {
          display: flex;
          flex-direction: column;
          gap: 20px;
        }
        
        .input-group {
          position: relative;
          display: flex;
          align-items: center;
          background: rgba(255, 255, 255, 0.05);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 12px;
          padding: 0 16px;
          transition: all 0.3s ease;
        }
        
        .input-group.focused {
          background: rgba(255, 255, 255, 0.1);
          border-color: rgba(102, 126, 234, 0.5);
          box-shadow: 0 0 0 4px rgba(102, 126, 234, 0.1);
        }
        
        .input-icon {
          font-size: 18px;
          opacity: 0.7;
        }
        
        .input-group input {
          flex: 1;
          padding: 16px 12px;
          background: transparent;
          border: none;
          outline: none;
          font-size: 16px;
          color: #fff;
        }
        
        .input-group input::placeholder {
          color: rgba(255, 255, 255, 0.4);
        }
        
        .error-message {
          background: rgba(239, 68, 68, 0.2);
          border: 1px solid rgba(239, 68, 68, 0.3);
          color: #f87171;
          padding: 12px 16px;
          border-radius: 8px;
          font-size: 14px;
          text-align: center;
        }
        
        .login-btn {
          padding: 16px;
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          border: none;
          border-radius: 12px;
          color: #fff;
          font-size: 16px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.3s ease;
          margin-top: 8px;
        }
        
        .login-btn:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 10px 30px -10px rgba(102, 126, 234, 0.5);
        }
        
        .login-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
        
        .login-toggle {
          margin-top: 20px;
          text-align: center;
        }
        
        .toggle-btn {
          background: none;
          border: none;
          color: rgba(255, 255, 255, 0.7);
          font-size: 14px;
          cursor: pointer;
          padding: 8px 16px;
          border-radius: 8px;
          transition: all 0.3s ease;
        }
        
        .toggle-btn:hover {
          color: #fff;
          background: rgba(255, 255, 255, 0.1);
        }
        
        .login-footer {
          margin-top: 24px;
          text-align: center;
        }
        
        .login-footer p {
          font-size: 13px;
          color: rgba(255, 255, 255, 0.5);
        }
        
        @media (max-width: 480px) {
          .login-card {
            margin: 20px;
            padding: 36px 24px;
          }
          
          .login-header h1 {
            font-size: 24px;
          }
        }
      `}</style>
    </div>
  );
}

export default Login;
