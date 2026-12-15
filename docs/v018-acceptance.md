# 0.18.0 验收记录

- 303 项 Node 测试通过，覆盖退役接口、跨存档边界、数据恢复、角色和配色等。
- Playwright 隔离环境：五个入口、二级导航、草稿切页、13 色位重载、预览动画与减少动画；整合包导入、重启匹配、安装、重复安装、归档、删除及恢复为副本。
- 界面对照：[旧版](screenshots/v018/before.png) · [新版](screenshots/v018/home.png) · [手机尺寸模拟](screenshots/v018/small.png) · [桌面配色](screenshots/v018/desktop.png) · [窄屏配色](screenshots/v018/mobile.png)。
- 1.20.1 Fabric、Forge 和 1.21.1 Fabric 本机构建。1.21.1 Fabric 隔离单人世界实测：连接、跟随、转身、测试消息触发害羞及 [F8 面板](screenshots/v018/fabric-f8.png)。未使用个人存档或在线模型。
- 1.21.1 NeoForge 使用 GitHub Actions 构建，预览定位不变。构建不代表实际游戏验收；未逐一实测所有加载器、语音设备、F8 子操作或长时性能。
- 元素觉醒 1.4.6 的 1.20.1 Forge 隔离副本：新练习世界连接成功，确认渐变小球可见，游戏正常退出。Forge 截图为世界画面，F8 截图取自 Fabric。未在个人存档运行。
