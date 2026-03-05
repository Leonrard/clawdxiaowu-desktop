// 桌面端通知工具
// 仅在 Electron 桌面端生效，Web 端保持静默

export function showDesktopNotification(title, body) {
  if (window.electronAPI && window.electronAPI.showNotification) {
    window.electronAPI.showNotification(title, body);
  }
}
