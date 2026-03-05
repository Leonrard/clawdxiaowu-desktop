import React, { useState, useEffect, useRef } from 'react';

const API_BASE = 'https://crawdxiaowu.com/api';

// 获取带认证的请求头
const getAuthHeaders = () => {
  const token = localStorage.getItem('authToken');
  return token ? { 'Authorization': `Bearer ${token}` } : {};
};

// 检查是否为管理员
const isAdmin = () => {
  return localStorage.getItem('username') === 'clawdleo';
};

function SkillsManager({ onBack }) {
  const [skills, setSkills] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedSkill, setSelectedSkill] = useState(null);
  const [message, setMessage] = useState(null);
  const skillsManagerRef = useRef(null);

  useEffect(() => {
    fetchSkills();
  }, []);

  const fetchSkills = async () => {
    try {
      const res = await fetch(API_BASE + "/skills");
      const data = await res.json();
      if (data.success) {
        setSkills(data.skills);
      }
    } catch (error) {
      console.error("获取技能列表失败:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.name.endsWith(".zip")) {
      setMessage({ type: "error", text: "请上传 zip 格式的技能文件" });
      return;
    }

    setUploading(true);
    setMessage(null);

    const formData = new FormData();
    formData.append("skillFile", file);

    try {
      const res = await fetch(API_BASE + "/skills/install", {
        method: "POST",
        headers: { ...getAuthHeaders() },
        body: formData
      });
      const data = await res.json();
      
      if (data.success) {
        setMessage({ type: "success", text: "技能安装成功！" });
        fetchSkills();
      } else {
        setMessage({ type: "error", text: data.error || "安装失败" });
      }
    } catch (error) {
      setMessage({ type: "error", text: "安装失败: " + error.message });
    } finally {
      setUploading(false);
    }
  };

  const handleUninstall = async (skillName) => {
    const msg = "确定要卸载 \"" + skillName + "\" 吗？";
    if (!window.confirm(msg)) {
      return;
    }

    try {
      const res = await fetch(API_BASE + "/skills/" + skillName, {
        method: "DELETE",
        headers: { ...getAuthHeaders() }
      });
      const data = await res.json();
      
      if (data.success) {
        setMessage({ type: "success", text: "技能已卸载" });
        fetchSkills();
      } else {
        setMessage({ type: "error", text: data.error || "卸载失败" });
      }
    } catch (error) {
      setMessage({ type: "error", text: "卸载失败: " + error.message });
    }
  };

  const workspaceSkills = skills.filter(s => s.source === "workspace");
  const openclawSkills = skills.filter(s => s.source === "openclaw");

  return (
    React.createElement("div", { style: { height: "100%", overflow: "hidden", display: "flex", flexDirection: "column" } },
      React.createElement("div", { 
        style: { 
          flexShrink: 0,
          padding: "20px", 
          paddingBottom: "10px",
          background: "var(--bg-dark)",
          borderBottom: "1px solid var(--border)",
          zIndex: 10
        }
      },
        React.createElement("div", { 
          style: { 
            display: "flex", 
            justifyContent: "space-between", 
            alignItems: "center",
            maxWidth: "1000px",
            margin: "0 auto",
            gap: "12px"
          }
        },
          React.createElement("div", { style: { display: "flex", alignItems: "center", gap: "12px" } },
            onBack && React.createElement("button", {
              onClick: onBack,
              style: {
                padding: "8px 12px",
                background: "var(--bg-hover)",
                border: "1px solid var(--border)",
                borderRadius: "6px",
                color: "var(--text-primary)",
                cursor: "pointer",
                fontSize: "14px"
              }
            }, "← 返回"),
            React.createElement("h2", { style: { margin: 0, fontSize: "20px" } }, "技能管理")
          ),
          React.createElement("label", {
            style: {
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "10px 20px",
              background: "var(--primary)",
              color: "white",
              borderRadius: "8px",
              cursor: "pointer",
              fontSize: "14px",
              whiteSpace: "nowrap"
            }
          },
            uploading ? "安装中..." : "+ 安装技能",
            React.createElement("input", {
              type: "file",
              accept: ".zip",
              onChange: handleUpload,
              disabled: uploading,
              style: { display: "none" }
            })
          )
        ),
        message && React.createElement("div", {
          style: {
            marginTop: "12px",
            padding: "10px 14px",
            borderRadius: "8px",
            background: message.type === "error" ? "rgba(239, 68, 68, 0.1)" : "rgba(16, 185, 129, 0.1)",
            border: message.type === "error" ? "1px solid var(--error)" : "1px solid var(--success)",
            color: message.type === "error" ? "var(--error)" : "var(--success)",
            fontSize: "13px",
            maxWidth: "1000px",
            margin: "12px auto 0"
          }
        }, message.text)
      ),

      React.createElement("div", {
        ref: skillsManagerRef,
        style: { 
          flex: 1,
          overflowY: "auto",
          padding: "20px",
          paddingTop: "10px",
          maxWidth: "1000px",
          margin: "0 auto",
          width: "100%",
          boxSizing: "border-box"
        }
      },
        React.createElement("div", { style: { marginBottom: "32px" } },
          React.createElement("h3", { 
            style: { 
              fontSize: "16px", 
              color: "var(--text-secondary)",
              marginBottom: "16px",
              paddingBottom: "8px",
              borderBottom: "1px solid var(--border)"
            }
          }, "已安装技能 (" + workspaceSkills.length + ")"),
          loading ? 
            React.createElement("div", { style: { color: "var(--text-secondary)" } }, "加载中...") :
          workspaceSkills.length === 0 ?
            React.createElement("div", { 
              style: { 
                padding: "40px", 
                textAlign: "center",
                color: "var(--text-secondary)",
                background: "var(--bg-card)",
                borderRadius: "12px"
              }
            }, "暂无已安装的技能") :
            React.createElement("div", { 
              style: { 
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
                gap: "16px"
              }
            },
              workspaceSkills.map(skill => 
                React.createElement("div", {
                  key: skill.name,
                  style: {
                    background: "var(--bg-card)",
                    borderRadius: "12px",
                    padding: "16px",
                    border: selectedSkill === skill.name ? "1px solid var(--primary)" : "1px solid var(--border)",
                    cursor: "pointer",
                    transition: "all 0.2s"
                  },
                  onClick: () => setSelectedSkill(skill.name)
                },
                  React.createElement("div", { 
                    style: { 
                      display: "flex", 
                      justifyContent: "space-between",
                      alignItems: "start",
                      marginBottom: "8px"
                    }
                  },
                    React.createElement("h4", { style: { margin: 0, fontSize: "15px" } }, skill.name),
                    React.createElement("button", {
                      onClick: (e) => { e.stopPropagation(); handleUninstall(skill.name); },
                      style: {
                        padding: "4px 8px",
                        background: "transparent",
                        border: "1px solid var(--error)",
                        color: "var(--error)",
                        borderRadius: "4px",
                        cursor: "pointer",
                        fontSize: "12px"
                      }
                    }, "卸载")
                  ),
                  React.createElement("p", { 
                    style: { 
                      margin: 0, 
                      fontSize: "13px", 
                      color: "var(--text-secondary)",
                      lineHeight: "1.5"
                    }
                  }, skill.description || "暂无描述")
                )
              )
            )
        ),

        React.createElement("div", null,
          React.createElement("h3", { 
            style: { 
              fontSize: "16px", 
              color: "var(--text-secondary)",
              marginBottom: "16px",
              paddingBottom: "8px",
              borderBottom: "1px solid var(--border)"
            }
          }, "OpenClaw 内置技能 (" + openclawSkills.length + ")"),
          loading ?
            React.createElement("div", { style: { color: "var(--text-secondary)" } }, "加载中...") :
          openclawSkills.length === 0 ?
            React.createElement("div", { 
              style: { 
                padding: "40px", 
                textAlign: "center",
                color: "var(--text-secondary)",
                background: "var(--bg-card)",
                borderRadius: "12px"
              }
            }, "暂无可用技能") :
            React.createElement("div", { 
              style: { 
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
                gap: "16px"
              }
            },
              openclawSkills.map(skill => 
                React.createElement("div", {
                  key: skill.name,
                  style: {
                    background: "var(--bg-card)",
                    borderRadius: "12px",
                    padding: "16px",
                    border: "1px solid var(--border)",
                    opacity: 0.7
                  }
                },
                  React.createElement("div", { 
                    style: { 
                      display: "flex", 
                      justifyContent: "space-between",
                      alignItems: "start",
                      marginBottom: "8px"
                    }
                  },
                    React.createElement("h4", { style: { margin: 0, fontSize: "15px" } }, skill.name),
                    React.createElement("span", {
                      style: {
                        padding: "2px 8px",
                        background: "var(--bg-hover)",
                        borderRadius: "12px",
                        fontSize: "11px",
                        color: "var(--text-secondary)"
                      }
                    }, "未安装")
                  ),
                  React.createElement("p", { 
                    style: { 
                      margin: 0, 
                      fontSize: "13px", 
                      color: "var(--text-secondary)",
                      lineHeight: "1.5"
                    }
                  }, skill.description || "暂无描述")
                )
              )
            )
        ),

        React.createElement("div", {
          style: {
            marginTop: "32px",
            padding: "20px",
            background: "var(--bg-card)",
            borderRadius: "12px",
            border: "1px solid var(--border)"
          }
        },
          React.createElement("h4", { style: { margin: "0 0 12px 0", fontSize: "14px" } }, "安装说明"),
          React.createElement("ul", { 
            style: { 
              margin: 0, 
              paddingLeft: "20px", 
              fontSize: "13px", 
              color: "var(--text-secondary)",
              lineHeight: "1.8"
            }
          },
            React.createElement("li", null, "支持上传 ", React.createElement("strong", null, "zip 格式"), "的技能包"),
            React.createElement("li", null, "技能包需要包含 ", React.createElement("code", null, "SKILL.md"), " 文件"),
            React.createElement("li", null, "安装后的技能会自动加载到 Agent 中"),
            React.createElement("li", null, "内置技能无法卸载，只能查看")
          )
        )
      )
    )
  );
}

export default SkillsManager;
