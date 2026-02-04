import React, { useState, useEffect } from 'react';

const API_BASE = (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ? 'http://localhost:5000/api'
  : `${window.location.protocol}//${window.location.hostname}:5000/api`;

function TaskSteps({ taskId }) {
  const [steps, setSteps] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchSteps = async () => {
    if (!taskId) {
      setLoading(false);
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/tasks/${taskId}/steps`);
      const data = await res.json();
      if (data.success) {
        setSteps(data.steps);
      }
    } catch (error) {
      console.error('获取步骤失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSteps();
  }, [taskId]);

  const getStatusIcon = (status) => {
    switch (status) {
      case 'completed':
        return '✅';
      case 'in_progress':
        return '🔄';
      case 'pending':
        return '⏳';
      case 'error':
        return '❌';
      default:
        return '⏳';
    }
  };

  const getStatusText = (status) => {
    switch (status) {
      case 'completed':
        return '已完成';
      case 'in_progress':
        return '进行中';
      case 'pending':
        return '等待中';
      case 'error':
        return '出错';
      default:
        return '未知';
    }
  };

  const progress = steps.length > 0
    ? Math.round((steps.filter(s => s.status === 'completed').length / steps.length) * 100)
    : 0;

  if (loading) {
    return (
      <div className="task-steps loading">
        <div className="steps-loading">加载中...</div>
      </div>
    );
  }

  if (steps.length === 0) {
    return null;
  }

  return (
    <div className="task-steps">
      {/* 进度条 */}
      <div className="steps-header">
        <div className="steps-title">📋 任务进度</div>
        <div className="steps-progress-text">{progress}%</div>
      </div>
      <div className="progress-bar">
        <div className="progress-fill" style={{ width: `${progress}%` }}></div>
      </div>

      {/* 步骤列表 */}
      <div className="steps-list">
        {steps.map((step) => (
          <div key={step._id} className={`step-item ${step.status}`}>
            <div className="step-icon">{getStatusIcon(step.status)}</div>
            <div className="step-content">
              <div className="step-title">{step.order}. {step.title}</div>
              <div className="step-status">{getStatusText(step.status)}</div>
              {step.result && (
                <div className="step-result">{step.result}</div>
              )}
            </div>
          </div>
        ))}
      </div>

      <style>{`
        .task-steps {
          padding: 16px;
          background: var(--bg-card);
          border-radius: 12px;
          margin-bottom: 16px;
        }
        .steps-loading {
          text-align: center;
          color: var(--text-muted);
          padding: 20px;
        }
        .steps-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 12px;
        }
        .steps-title {
          font-size: 14px;
          font-weight: 600;
          color: var(--text-primary);
        }
        .steps-progress-text {
          font-size: 14px;
          color: var(--primary);
          font-weight: 600;
        }
        .progress-bar {
          height: 6px;
          background: var(--bg-hover);
          border-radius: 3px;
          overflow: hidden;
          margin-bottom: 16px;
        }
        .progress-fill {
          height: 100%;
          background: linear-gradient(90deg, var(--primary), #818cf8);
          border-radius: 3px;
          transition: width 0.3s ease;
        }
        .steps-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .step-item {
          display: flex;
          gap: 12px;
          padding: 12px;
          background: var(--bg-hover);
          border-radius: 8px;
          border-left: 3px solid transparent;
          transition: all 0.2s;
        }
        .step-item.completed {
          border-left-color: #22c55e;
          background: rgba(34, 197, 94, 0.05);
        }
        .step-item.in_progress {
          border-left-color: var(--primary);
          background: rgba(99, 102, 241, 0.05);
        }
        .step-item.pending {
          border-left-color: #fbbf24;
          opacity: 0.7;
        }
        .step-item.error {
          border-left-color: #ef4444;
          background: rgba(239, 68, 68, 0.05);
        }
        .step-icon {
          font-size: 16px;
          flex-shrink: 0;
          margin-top: 2px;
        }
        .step-content {
          flex: 1;
          min-width: 0;
        }
        .step-title {
          font-size: 13px;
          color: var(--text-primary);
          line-height: 1.4;
        }
        .step-status {
          font-size: 11px;
          color: var(--text-muted);
          margin-top: 4px;
        }
        .step-result {
          font-size: 12px;
          color: var(--text-secondary);
          margin-top: 8px;
          padding: 8px;
          background: var(--bg-card);
          border-radius: 6px;
          white-space: pre-wrap;
        }
      `}</style>
    </div>
  );
}

export default TaskSteps;
