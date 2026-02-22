# 技能管理

## API接口

### GET /api/skills
获取所有已安装的技能列表

### POST /api/skills/install
安装新技能
- 请求体：formData 包含 skillFile（zip文件）

### DELETE /api/skills/:skillName
卸载技能

## 技能存储位置
- OpenClaw内置技能：`/root/.nvm/versions/node/v22.22.0/lib/node_modules/openclaw/skills/`
- 工作区技能：`/root/.openclaw/workspace/skills/`
