import React from 'react';

function TaskPanel({ task }) {
  const steps = [
    { id: 1, title: '解析上传文件', status: 'completed', time: '已完成' },
    { id: 2, title: '分析数据结构', status: 'completed', time: '已完成' },
    { id: 3, title: '计算Top5产品销量', status: 'progress', time: '处理中...' },
    { id: 4, title: '计算下滑区域', status: 'pending', time: '等待中' },
    { id: 5, title: '生成可视化图表', status: 'pending', time: '等待中' },
    { id: 6, title: '输出分析报告', status: 'pending', time: '等待中' }
  ];

  const outputs = [
    { icon: '📊', name: '销售分析报告.xlsx', size: '256KB' },
    { icon: '📈', name: '销量趋势图.png', size: '128KB' }
  ];

  const getStepIcon = (status) => {
    switch (status) {
      case 'completed':
        return '✓';
      case 'progress':
        return '⟳';
      case 'error':
        return '✕';
      default:
        return '○';
    }
  };

  return (
    <div className="task-panel">
      <div className="panel-header">📋 任务进度</div>
      <div className="panel-content">
        <div className="progress-section">
          <div className="progress-header">
            <span className="progress-label">总体进度</span>
            <span className="progress-percent">65%</span>
          </div>
          <div className="progress-bar">
            <div className="progress-fill" style={{ width: '65%' }}></div>
          </div>
        </div>

        <div className="task-steps">
          {steps.map(step => (
            <div key={step.id} className="task-step">
              <div className={`step-icon ${step.status}`}>
                {getStepIcon(step.status)}
              </div>
              <div className="step-content">
                <div className="step-title">{step.title}</div>
                <div className="step-time">{step.time}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="output-section">
          <div className="output-header">📤 输出结果</div>
          {outputs.map((output, index) => (
            <div key={index} className="output-item">
              <span className="output-icon">{output.icon}</span>
              <span className="output-name">{output.name}</span>
              <span className="output-size">{output.size}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default TaskPanel;
