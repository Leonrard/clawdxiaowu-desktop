module.exports = {
  apps: [{
    name: 'ai-frontend-dev',
    script: 'npm',
    args: 'run dev -- --port 8080 --host',
    cwd: '/root/ai-agent-platform---front-end',
    env: { NODE_ENV: 'development', PORT: 8080 }
  }]
};
