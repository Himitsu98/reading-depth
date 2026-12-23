# Reading Depth（阅读深度）

按章节区分「精读」与「略读」：精读标题彩色、略读标题灰色弱化。替代 CSS+标签方案——编辑模式也能分色、不污染标签面板、切换是一条命令。

## 数据文件

清单保存在 vault 根目录 `reading-depth.json`（非隐藏文件，可走 Obsidian Sync）：

```json
{
  "03 领域/生命科学/生物化学/第二章 氨基酸、肽和蛋白质.md": {
    "2.1. 常见的蛋白质氨基酸": "intensive",
    "5. 氨基酸的旋光性和光谱性质": "skim"
  }
}
```

- 键：笔记相对路径 → 标题文本（不带 # 号，匹配时规范化空白）→ `intensive` / `skim`
- 同一文件内标题文本重复：第 2、3 次出现的键带 `#2`、`#3` 后缀；无重复不加
- 笔记文件改名/移动：路径键自动跟随（含文件夹重命名）
- 标题改名后条目失效：静默跳过，设置页列出失效条目供一键清理
- 外部修改该文件（如 Muse 同步写入）后自动热更新渲染；插件写入前先重读磁盘合并，不覆盖外部刚写入的划分；JSON 损坏时不崩溃、不写入、设置页报错

## 功能

| 功能 | 入口 |
| --- | --- |
| 阅读模式上色 | 自动（postprocessor） |
| 编辑模式上色 | 自动（CM6 line decoration） |
| 大纲上色 | 自动（尽力而为，DOM 结构不匹配时静默降级） |
| 切换当前标题 | 命令「切换当前标题阅读深度」：光标所在章节按 无→精读→略读→无 循环（需编辑模式） |
| 迁移标签 | 命令「迁移 #精读/#略读 标签到清单」：dry-run 报告 + 与现有清单对比 → 确认后 备份→删标签→合并 |
| 设置页 | 浅/深主题分别调精读/略读颜色；失效条目列表与一键清理 |

迁移备份落在 vault 根目录 `reading-depth-backup/<时间戳>/`，保留原路径结构。

## 开发

```bash
npm install
npm run typecheck   # tsc
npm run test        # 纯逻辑契约测试（esbuild 打包后跑 node）
npm run build       # 产物 main.js + manifest.json + styles.css 自动同步到 Vault 插件目录
npm run dev         # watch 模式
```

构建产物自动复制到 `/Users/yiming/Files/Vault/.obsidian/plugins/reading-depth/`；在 Obsidian 设置里启用插件后可用（禁用/启用一次即重载）。
