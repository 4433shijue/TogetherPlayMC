# 0.17.0 验收记录

## 外观与配色

- 用浏览器实际渲染 18 款造型与 20 种表情的 360 个组合（80 像素），另检查正面、斜侧、侧面、背面共 72 个基础视角。见 [图鉴](screenshots/v017/models.png)、[表情](screenshots/v017/expressions.png)、[缩略图](screenshots/v017/all.png)、[角度](screenshots/v017/angles.png)。
- Playwright 使用隔离数据切换形态、花纹、耳朵、饰品及纯色/渐变，保存再重载，逐一核对 13 个色位。验证轮播、动态帧差异与减少动画的静止帧。见 [桌面](screenshots/v017/desktop.png)、[手机尺寸模拟](screenshots/v017/mobile.png)。
- 自动化覆盖旧角色及局部更新、角色卡、存储重开、模型边界、装配、低对比度描边、聊天触发、冷却、优先级及减少动画。控制台使用项目共享预览，不是游戏截图。

## 构建与游戏

- 1.20.1 Fabric、Forge 与 1.21.1 Fabric 在本机构建。1.21.1 NeoForge 预览版取自 [GitHub Actions](https://github.com/4433shijue/TogetherPlayMC/actions/runs/49341838482)，检查了产物摘要、版本和三份共享资源。Windows 测试和 NeoForge 构建任务均通过。
- 1.21.1 Fabric 独立练习场：真实游戏连接，测试消息触发害羞，自定义围巾和表情色在 [实机截图](screenshots/v017/fabric-1211.png) 可见。玩家前进 14.03 格后相距 2.99 格，原地转向时伙伴位置变化为 0。测试使用本地消息，无付费请求。
- 不将自动化或单次截图视为每种加载器、显卡或整合包的性能保证。没有验证在线服务、多人服务器和长期帧率。

## Forge 隔离实测

复制元素觉醒 1.4.6 的模组及配置到隔离目录，使用全新练习世界和测试角色。1.20.1 Forge 连接成功，游戏内记录显示渐变色 #F2D5AC / #D5B48D、visible=true、clear=true、距离约 3.29 格。通过游戏消息收到 shy 状态。此轮没有取得 Forge 截图，未进入个人存档，未做长时间性能测试。
