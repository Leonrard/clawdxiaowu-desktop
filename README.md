# AI Agent 工作台

基于 Clawdbot 的 AI 助手前端界面。

## 功能

- 📋 任务管理 - 创建、查看、完成任务
- 💬 智能对话 - 通过 Clawdbot Agent 处理用户请求
- 📁 文件上传 - 支持多种文档格式解析
- 📊 历史记录 - 查看过往任务和对话

## 技术栈

- 前端：React + Vite
- 后端：Node.js + Express
- 数据库：MongoDB
- AI：Clawdbot Agent (MiniMax M2.1)

## 快速开始

```bash
# 安装依赖
npm install

# 启动开发环境（前后端同时启动）
npm run dev

# 访问
# 前端：http://localhost:8080
# 后端：http://localhost:5000
```

## API 接口

- `GET /api/tasks` - 获取任务列表
- `POST /api/tasks` - 创建任务
- `PUT /api/tasks/:id` - 更新任务
- `DELETE /api/tasks/:id` - 删除任务
- `POST /api/chat` - 发送消息给 Agent
- `POST /api/upload` - 上传文件

## 目录结构

```
ai-agent-workspace/
├── src/           # 前端源码
├── server.js      # 后端服务
├── uploads/       # 上传文件目录
├── package.json
└── vite.config.js
```
