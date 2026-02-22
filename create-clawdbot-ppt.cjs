const PptxGenJS = require("pptxgenjs");
const fs = require("fs");

// 创建 PPT
const pres = new PptxGenJS();

// 设置演示文稿属性
pres.author = "Clawdbot";
pres.title = "Clawdbot 介绍";
pres.subject = "AI 助手框架";
pres.company = "Clawdbot";

// 定义颜色方案
const colors = {
  primary: "1C2833",
  secondary: "2E4053",
  accent: "6366F1",
  text: "333333",
  lightBg: "F8FAFC",
  white: "FFFFFF"
};

// 定义布局
pres.defineLayout({ name: "A4", width: 13.33, height: 7.5 });
pres.layout = "A4";

// 幻灯片 1: 封面
let slide1 = pres.addSlide();
slide1.background = { color: colors.primary };
slide1.addText("Clawdbot 介绍", {
  x: 0.5, y: 2.5, w: 12.33, h: 1.5,
  fontSize: 44,
  bold: true,
  color: colors.white,
  align: "center",
  fontFace: "Microsoft YaHei"
});
slide1.addText("开源 AI 助手框架", {
  x: 0.5, y: 4.2, w: 12.33, h: 0.6,
  fontSize: 24,
  color: "AAB7B8",
  align: "center",
  fontFace: "Microsoft YaHei"
});
slide1.addText("https://clawd.bot", {
  x: 0.5, y: 5.8, w: 12.33, h: 0.5,
  fontSize: 16,
  color: "AAB7B8",
  align: "center",
  fontFace: "Arial"
});

// 幻灯片 2: 什么是 Clawdbot
let slide2 = pres.addSlide();
slide2.background = { color: colors.white };
slide2.addText("什么是 Clawdbot？", {
  x: 0.5, y: 0.4, w: 12.33, h: 0.8,
  fontSize: 32,
  bold: true,
  color: colors.primary,
  fontFace: "Microsoft YaHei"
});
slide2.addText("🎯 个人 AI 助手框架", {
  x: 0.5, y: 1.5, w: 12.33, h: 0.6,
  fontSize: 20,
  color: colors.text,
  fontFace: "Microsoft YaHei"
});
slide2.addText("帮助用户管理消息、日程、任务的多平台 AI 助手", {
  x: 1.0, y: 2.2, w: 11.83, h: 0.5,
  fontSize: 16,
  color: colors.secondary,
  fontFace: "Microsoft YaHei"
});
slide2.addText("✨ 核心特点", {
  x: 0.5, y: 3.0, w: 12.33, h: 0.6,
  fontSize: 20,
  bold: true,
  color: colors.primary,
  fontFace: "Microsoft YaHei"
});
slide2.addText("• 🤖 开源免费 - GitHub 公开源码", {
  x: 0.7, y: 3.7, w: 12.13, h: 0.45,
  fontSize: 16,
  color: colors.text,
  fontFace: "Microsoft YaHei"
});
slide2.addText("• 📱 多平台支持 - Signal、Telegram、WhatsApp、Discord", {
  x: 0.7, y: 4.2, w: 12.13, h: 0.45,
  fontSize: 16,
  color: colors.text,
  fontFace: "Microsoft YaHei"
});
slide2.addText("• 🔒 隐私优先 - 完全自主控制数据", {
  x: 0.7, y: 4.7, w: 12.13, h: 0.45,
  fontSize: 16,
  color: colors.text,
  fontFace: "Microsoft YaHei"
});
slide2.addText("• 🔌 可扩展 - 插件式 Skills 扩展功能", {
  x: 0.7, y: 5.2, w: 12.13, h: 0.45,
  fontSize: 16,
  color: colors.text,
  fontFace: "Microsoft YaHei"
});

// 幻灯片 3: 技术架构
let slide3 = pres.addSlide();
slide3.background = { color: colors.white };
slide3.addText("🛠️ 技术架构", {
  x: 0.5, y: 0.4, w: 12.33, h: 0.8,
  fontSize: 32,
  bold: true,
  color: colors.primary,
  fontFace: "Microsoft YaHei"
});
slide3.addText("基于 Node.js 的现代化架构设计", {
  x: 0.5, y: 1.3, w: 12.33, h: 0.5,
  fontSize: 16,
  color: colors.secondary,
  fontFace: "Microsoft YaHei"
});

// 技术栈框
slide3.addShape("rect", {
  x: 0.5, y: 2.0, w: 3.8, h: 2.0,
  fill: { color: "F0F4FF" },
  align: "center"
});
slide3.addText("运行时环境\n\nNode.js v22\n高性能 JavaScript 运行时", {
  x: 0.7, y: 2.1, w: 3.4, h: 1.8,
  fontSize: 14,
  color: colors.text,
  align: "center",
  fontFace: "Microsoft YaHei"
});

slide3.addShape("rect", {
  x: 4.5, y: 2.0, w: 3.8, h: 2.0,
  fill: { color: "F0F4FF" },
  align: "center"
});
slide3.addText("插件系统\n\nSkills 扩展机制\n模块化功能设计", {
  x: 4.7, y: 2.1, w: 3.4, h: 1.8,
  fontSize: 14,
  color: colors.text,
  align: "center",
  fontFace: "Microsoft YaHei"
});

slide3.addShape("rect", {
  x: 8.5, y: 2.0, w: 3.8, h: 2.0,
  fill: { color: "F0F4FF" },
  align: "center"
});
slide3.addText("消息路由\n\n统一消息管理\n多平台无缝对接", {
  x: 8.7, y: 2.1, w: 3.4, h: 1.8,
  fontSize: 14,
  color: colors.text,
  align: "center",
  fontFace: "Microsoft YaHei"
});

slide3.addText("💡 可自托管部署，完全掌控你的数据", {
  x: 0.5, y: 4.5, w: 12.33, h: 0.6,
  fontSize: 16,
  bold: true,
  color: colors.accent,
  align: "center",
  fontFace: "Microsoft YaHei"
});

// 幻灯片 4: 主要功能
let slide4 = pres.addSlide();
slide4.background = { color: colors.white };
slide4.addText("✨ 主要功能", {
  x: 0.5, y: 0.4, w: 12.33, h: 0.8,
  fontSize: 32,
  bold: true,
  color: colors.primary,
  fontFace: "Microsoft YaHei"
});

const features = [
  { icon: "💬", title: "消息管理", desc: "跨平台消息收发与聚合" },
  { icon: "📋", title: "任务管理", desc: "提醒、待办、日程管理" },
  { icon: "📄", title: "文件处理", desc: "文档、PDF、表格分析" },
  { icon: "🌐", title: "Web 能力", desc: "搜索、爬虫、浏览器控制" },
  { icon: "🎤", title: "语音交互", desc: "TTS 语音合成与播放" }
];

features.forEach((f, i) => {
  const col = i % 3;
  const row = Math.floor(i / 3);
  const x = 0.5 + col * 4.2;
  const y = 1.5 + row * 2.5;
  
  slide4.addShape("roundRect", {
    x: x, y: y, w: 3.8, h: 2.0,
    fill: { color: i % 2 === 0 ? "F8FAFC" : "F0F4FF" },
    rectRadius: 0.1
  });
  slide4.addText(f.icon, {
    x: x + 1.5, y: y + 0.3, w: 0.8, h: 0.5,
    fontSize: 24,
    align: "center"
  });
  slide4.addText(f.title, {
    x: x + 0.3, y: y + 0.9, w: 3.2, h: 0.4,
    fontSize: 16,
    bold: true,
    color: colors.primary,
    align: "center",
    fontFace: "Microsoft YaHei"
  });
  slide4.addText(f.desc, {
    x: x + 0.3, y: y + 1.4, w: 3.2, h: 0.4,
    fontSize: 12,
    color: colors.secondary,
    align: "center",
    fontFace: "Microsoft YaHei"
  });
});

// 幻灯片 5: 集成平台
let slide5 = pres.addSlide();
slide5.background = { color: colors.white };
slide5.addText("🔌 集成平台", {
  x: 0.5, y: 0.4, w: 12.33, h: 0.8,
  fontSize: 32,
  bold: true,
  color: colors.primary,
  fontFace: "Microsoft YaHei"
});

slide5.addShape("rect", {
  x: 0.5, y: 1.4, w: 6.0, h: 2.5,
  fill: { color: "F0F4FF" },
  rectRadius: 0.1
});
slide5.addText("💬 即时通讯", {
  x: 0.7, y: 1.6, w: 5.6, h: 0.5,
  fontSize: 18,
  bold: true,
  color: colors.accent,
  fontFace: "Microsoft YaHei"
});
slide5.addText("• Signal\n• Telegram\n• WhatsApp\n• iMessage", {
  x: 0.7, y: 2.2, w: 5.6, h: 1.5,
  fontSize: 14,
  color: colors.text,
  fontFace: "Microsoft YaHei"
});

slide5.addShape("rect", {
  x: 6.8, y: 1.4, w: 6.0, h: 2.5,
  fill: { color: "F8FAFC" },
  rectRadius: 0.1
});
slide5.addText("🏢 办公协作", {
  x: 7.0, y: 1.6, w: 5.6, h: 0.5,
  fontSize: 18,
  bold: true,
  color: colors.accent,
  fontFace: "Microsoft YaHei"
});
slide5.addText("• Slack\n• Discord\n• Feishu (飞书)\n• Notion", {
  x: 7.0, y: 2.2, w: 5.6, h: 1.5,
  fontSize: 14,
  color: colors.text,
  fontFace: "Microsoft YaHei"
});

slide5.addShape("rect", {
  x: 0.5, y: 4.2, w: 6.0, h: 2.2,
  fill: { color: "F0F4FF" },
  rectRadius: 0.1
});
slide5.addText("🔧 其他集成", {
  x: 0.7, y: 4.4, w: 5.6, h: 0.5,
  fontSize: 18,
  bold: true,
  color: colors.accent,
  fontFace: "Microsoft YaHei"
});
slide5.addText("• BlueBubbles (iMessage)\n• WebDAV\n• 更多平台持续扩展中...", {
  x: 0.7, y: 5.0, w: 5.6, h: 1.2,
  fontSize: 14,
  color: colors.text,
  fontFace: "Microsoft YaHei"
});

// 幻灯片 6: Skill 生态
let slide6 = pres.addSlide();
slide6.background = { color: colors.white };
slide6.addText("📦 Skill 生态", {
  x: 0.5, y: 0.4, w: 12.33, h: 0.8,
  fontSize: 32,
  bold: true,
  color: colors.primary,
  fontFace: "Microsoft YaHei"
});

const skills = [
  { cat: "📄 文档处理", items: ["PDF", "Word", "Excel", "PPT"] },
  { cat: "🎨 创意工具", items: ["AI 绘画", "音乐生成"] },
  { cat: "⚡ 效率工具", items: ["天气", "提醒", "日历"] },
  { cat: "💻 开发者工具", items: ["GitHub", "文件管理"] }
];

skills.forEach((s, i) => {
  const col = i % 2;
  const row = Math.floor(i / 2);
  const x = 0.5 + col * 6.5;
  const y = 1.5 + row * 2.0;
  
  slide6.addShape("rect", {
    x: x, y: y, w: 6.0, h: 1.8,
    fill: { color: i % 2 === 0 ? "F0F4FF" : "F8FAFC" },
    rectRadius: 0.1
  });
  slide6.addText(s.cat, {
    x: x + 0.3, y: y + 0.3, w: 5.4, h: 0.5,
    fontSize: 16,
    bold: true,
    color: colors.primary,
    fontFace: "Microsoft YaHei"
  });
  slide6.addText(s.items.join("  •  "), {
    x: x + 0.3, y: y + 0.9, w: 5.4, h: 0.7,
    fontSize: 14,
    color: colors.text,
    fontFace: "Microsoft YaHei"
  });
});

slide6.addText("🌐 ClawdHub 技能市场 - 持续扩展中", {
  x: 0.5, y: 5.5, w: 12.33, h: 0.5,
  fontSize: 14,
  color: colors.accent,
  align: "center",
  fontFace: "Microsoft YaHei"
});

// 幻灯片 7: 使用场景
let slide7 = pres.addSlide();
slide7.background = { color: colors.white };
slide7.addText("🎯 使用场景", {
  x: 0.5, y: 0.4, w: 12.33, h: 0.8,
  fontSize: 32,
  bold: true,
  color: colors.primary,
  fontFace: "Microsoft YaHei"
});

const scenarios = [
  { icon: "👤", title: "日常助理", desc: "管理消息、设置提醒、安排日程" },
  { icon: "✍️", title: "内容创作", desc: "文案撰写、文档整理、内容润色" },
  { icon: "🔍", title: "信息获取", desc: "新闻搜索、网页内容提取、数据分析" },
  { icon: "🤖", title: "自动化", desc: "定时任务、批量处理、流程自动化" }
];

scenarios.forEach((s, i) => {
  const col = i % 2;
  const row = Math.floor(i / 2);
  const x = 0.5 + col * 6.5;
  const y = 1.5 + row * 2.2;
  
  slide7.addShape("roundRect", {
    x: x, y: y, w: 6.0, h: 2.0,
    fill: { color: "F0F4FF" },
    rectRadius: 0.15
  });
  slide7.addText(s.icon, {
    x: x + 0.3, y: y + 0.3, w: 0.8, h: 0.6,
    fontSize: 24,
    align: "center"
  });
  slide7.addText(s.title, {
    x: x + 1.2, y: y + 0.3, w: 4.6, h: 0.5,
    fontSize: 18,
    bold: true,
    color: colors.primary,
    fontFace: "Microsoft YaHei"
  });
  slide7.addText(s.desc, {
    x: x + 1.2, y: y + 0.9, w: 4.6, h: 0.8,
    fontSize: 14,
    color: colors.secondary,
    fontFace: "Microsoft YaHei"
  });
});

// 幻灯片 8: 官方资源
let slide8 = pres.addSlide();
slide8.background = { color: colors.white };
slide8.addText("📖 官方资源", {
  x: 0.5, y: 0.4, w: 12.33, h: 0.8,
  fontSize: 32,
  bold: true,
  color: colors.primary,
  fontFace: "Microsoft YaHei"
});

slide8.addShape("rect", {
  x: 1.0, y: 1.5, w: 11.33, h: 4.5,
  fill: { color: "F0F4FF" },
  rectRadius: 0.1
});

const resources = [
  { icon: "🌐", label: "官网", value: "https://clawd.bot" },
  { icon: "📚", label: "文档", value: "https://docs.clawd.bot" },
  { icon: "💻", label: "GitHub", value: "https://github.com/clawdbot/clawdbot" },
  { icon: "💬", label: "Discord 社区", value: "https://discord.com/invite/clawd" },
  { icon: "📦", label: "技能市场", value: "https://clawdhub.com" }
];

resources.forEach((r, i) => {
  slide8.addText(r.icon + "  " + r.label, {
    x: 1.3, y: 1.8 + i * 0.75, w: 2.5, h: 0.5,
    fontSize: 16,
    bold: true,
    color: colors.primary,
    fontFace: "Microsoft YaHei"
  });
  slide8.addText(r.value, {
    x: 4.0, y: 1.8 + i * 0.75, w: 7.0, h: 0.5,
    fontSize: 16,
    color: colors.accent,
    fontFace: "Arial"
  });
});

// 幻灯片 9: 立即开始
let slide9 = pres.addSlide();
slide9.background = { color: colors.primary };
slide9.addText("🚀 立即开始使用", {
  x: 0.5, y: 1.5, w: 12.33, h: 1.0,
  fontSize: 36,
  bold: true,
  color: colors.white,
  align: "center",
  fontFace: "Microsoft YaHei"
});
slide9.addText("安装命令", {
  x: 0.5, y: 2.8, w: 12.33, h: 0.5,
  fontSize: 18,
  color: "AAB7B8",
  align: "center",
  fontFace: "Microsoft YaHei"
});
slide9.addText("npm install -g clawdbot", {
  x: 2.0, y: 3.4, w: 9.33, h: 0.7,
  fontSize: 20,
  bold: true,
  color: "F1C40F",
  fontFace: "Consolas",
  align: "center",
  background: { color: "2C3E50" }
});
slide9.addText("clawdbot start", {
  x: 2.0, y: 4.2, w: 9.33, h: 0.7,
  fontSize: 20,
  bold: true,
  color: "F1C40F",
  fontFace: "Consolas",
  align: "center",
  background: { color: "2C3E50" }
});
slide9.addText("开源 · 免费 · 隐私优先 · 无限可能", {
  x: 0.5, y: 5.5, w: 12.33, h: 0.6,
  fontSize: 18,
  color: "AAB7B8",
  align: "center",
  fontFace: "Microsoft YaHei"
});

// 幻灯片 10: 结束页
let slide10 = pres.addSlide();
slide10.background = { color: colors.primary };
slide10.addText("感谢聆听", {
  x: 0.5, y: 2.8, w: 12.33, h: 1.2,
  fontSize: 48,
  bold: true,
  color: colors.white,
  align: "center",
  fontFace: "Microsoft YaHei"
});
slide10.addText("Clawdbot - 你的 AI 助手", {
  x: 0.5, y: 4.2, w: 12.33, h: 0.6,
  fontSize: 24,
  color: "AAB7B8",
  align: "center",
  fontFace: "Microsoft YaHei"
});

// 保存文件
pres.writeFile({ fileName: "/root/downloads/Clawdbot介绍.pptx" })
  .then(() => console.log("✅ PPT 创建成功！"))
  .catch(err => console.error("❌ 创建失败:", err));
