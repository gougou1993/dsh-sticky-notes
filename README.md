# 便签（dsh-sticky-notes）

一款运行在 DSH（DeepSeek Harness）中的轻量便签插件。左侧栏提供入口，打开后可在中央面板以彩色卡片形式记录想法，数据由宿主端统一保存，并提供 Agent Tool 与斜杠命令。

## 插件信息

- **包名**：`@oakzhong/dsh-sticky-notes`
- **版本**：`1.1.27`
- **入口**：`index.js`（包 / Host 半部）与 `client.js`（Client 半部）；界面入口为左侧栏「便签」
- **类型**：DSH Cordis bundle（`dsh.client.platform: web`、`immediately: true`）；Client 负责 UI 与交互，Host 负责数据持久化、Agent Tool 与斜杠命令

## 使用技术

| 层面 | 技术 |
|---|---|
| 插件框架 | DSH Cordis bundle（`cordis.patch.yml` 插入 Loader 行） |
| Host 半部 | ESM `apply(ctx)`：`ctx.connection.fetch` 注册 `/api/dsh-sticky-notes/*` 路由、JSON 文件存储、`ctx.tools.register` 注册 Agent Tool、`ctx.inject(['commands'])` 注册斜杠命令 |
| Client 半部 | `window.__ModuleLoader__` 注册的前端模块，React 无 JSX（`React.createElement`） |
| UI 样式 | 组件内注入 `<style>`（`data-plugin-css` 标识），使用 DSH 主题 token，自动适配明暗主题 |
| 国际化 | `ctx.locale.register / bind`，中英双语（zh / en） |
| 数据存储 | 宿主端 JSON 文件 `harness/storages/dsh-sticky-notes.json`（Client 通过 `/api` 读写；首次升级自动迁移旧 localStorage 数据）|
| 图形 | CSS 绘制卡片（便签纸折角用渐变模拟），无图片依赖 |

## 功能

### 1. 便签管理
- **新建**便签，自动生成一张带默认颜色的卡片
- **标题 + 正文**两个输入区，直接编辑，输入即自动保存
- **删除**单张便签（带确认提示）
- **6 种颜色**一键切换卡片背景（黄 / 粉 / 绿 / 蓝 / 橙 / 紫）

### 2. 浏览与展示
- 卡片固定每行 4 张（窄屏自动降为 3/2/1 列），标题 / 正文区域充足
- 卡片底部**同一行**显示「创建时间 / 更新时间」
- **搜索**：按标题或正文模糊过滤
- **缩放**：工具栏 `−` / 百分比 / `+`，范围 60%~200%，点百分比重置到 100%

### 3. 数据、主题与安全
- 所有便签由宿主端保存到 JSON 文件，刷新 / 重启不丢失；面板、Agent Tool、斜杠命令共用同一份数据
- 读取时兼容旧数据（自动补标题字段、校验颜色值、补时间戳）
- 中英双语，随 DSH 语言设置切换
- 使用宿主主题 token，文字与背景自动适配明暗主题
- 便签正文仅以 React 元素渲染，绝不作为 HTML 解析

### 数据结构

每张便签为一个对象：

```js
{
  id: string,          // 唯一标识
  heading: string,     // 标题
  text: string,        // 正文
  color: string,       // 背景色（COLORS 之一）
  createdAt: number,   // 创建时间戳
  updatedAt: number,   // 最后更新时间戳
}
```

## 目录结构

```
dsh-sticky-notes/
├── package.json        # 清单、bundle 配置、client 注入声明
├── cordis.patch.yml    # Loader 插入行
├── index.js            # Host 半部（空实现）
├── client.js           # Client 半部：UI、状态、存储、样式
├── locale/
│   ├── zh.json         # 中文显示元信息
│   └── en.json         # 英文显示元信息
├── icon.svg            # 插件图标
├── README.md           # 英文文档
└── README.zh.md        # 中文文档
```

## 安装与使用

1. 通过插件管理器安装该 bundle（`install_bundle` 指向本目录）
2. 左侧栏点击「便签」
3. 点「新建便签」开始记录，标题和正文可随时编辑，自动保存
4. 用颜色按钮区分便签，用搜索快速定位，用缩放调整卡片大小

### 置顶与导入导出
- **置顶**：点击便签右上角的图钉（📍/📌）置顶或取消；置顶便签排在最前，并带金色高亮边框。
- **导出**：工具栏「导出」下载全部便签为 JSON（`sticky-notes.json`）。
- **导入**：工具栏「导入」读取 JSON 文件，追加到现有便签；导入时重新生成 id 避免冲突，并校验颜色/时间等字段。

### 归档功能
- 便签卡片上的 📁 按钮可归档；归档后从主列表隐藏，进入「已归档」视图。
- 「已归档 (N)」按钮切换视图；归档卡片显示 ↩ 取消归档、✕ 彻底删除（不可恢复，需确认）。
- 归档状态随便签一起存到宿主端 JSON 文件，导入/导出也包含归档标记。

## 发布（GitHub Actions）
仓库带 `.github/workflows/release.yml`：推送版本 tag（如 `v1.1.27`）时自动读取 `package.json` 的版本，若 npm 上不存在该版本则发布到 npm（`npm publish --access public`）并用该 tag 创建 GitHub Release（自动生成 Release Notes，附带 `npm pack` 生成的 .tgz 离线安装包）。若该版本已发布则跳过，避免重复。需要在仓库 Secrets 配置 `NPM_TOKEN`（npm 发布令牌）；`GITHUB_TOKEN` 由 Actions 自动提供。

### 多选批量操作
- 每张便签底部工具栏（归档按钮后）有复选框；工具栏「全选 / 取消全选」可一键选中当前视图全部。
- 选中后顶部出现批量操作条：删除所选、归档所选（归档视图中为取消归档所选），均需确认。切换视图会清空选中。

### 废纸篓
- 删除便签是「移到废纸篓」（软删除），不会立刻消失。
- 工具栏 🗑 进入废纸篓视图：可全选后「放回原处」批量恢复、✕ 彻底删除，或「清空废纸篓」永久删除全部。
- 主列表 / 归档 / 废纸篓三视图切换，切换时清空多选；废纸篓按删除时间排序。


## Agent 工具与命令

便签数据存于宿主端 JSON 文件（`harness/storages/dsh-sticky-notes.json`），面板、Agent Tool、斜杠命令共用同一份数据源。

### Agent Tool（在对话中自动调用）

用自然语言表达意图即可，模型会自动调用对应工具；也可以直接点名工具。

| 工具名 | 作用 | 参数 |
| --- | --- | --- |
| `sticky_note_add` | 新增一条便签，返回新便签 id | `text`（必填，正文）、`heading`（可选，标题）、`color`（可选，如 `#ffd75e`） |
| `sticky_note_list` | 列出便签（编号、id、标题、正文摘要、更新时间） | `view`（可选：`active` 默认 / `archive` / `trash`）、`limit`（可选，默认 20，最大 100） |
| `sticky_note_archive` | 归档便签（从主列表隐藏，可恢复） | `id` 或 `query`（关键词，二选一；都有时 id 优先）|
| `sticky_note_unarchive` | 取消归档，放回主列表 | 同上 |
| `sticky_note_delete` | 移到废纸篓（软删除，可恢复；非彻底删除）| 同上 |
| `sticky_note_restore` | 从废纸篓放回原列表 | 同上 |

> 归档/删除类工具通过 `id` 精确匹配，或 `query` 关键词在标题/正文里模糊匹配；关键词命中多条时操作第一条并提示，指定 id 更准确。所有操作都可逆，不含彻底删除/清空废纸篓。

示例对话：
- `帮我记一条便签：标题"购物清单"，内容"鸡蛋、牛奶、面包"`
- `调用 sticky_note_list 列出归档里的便签`

> 提示：工具在插件激活时注册。若当前会话创建得更早、模型看不到工具，请新开一个会话再试。

### 斜杠命令（用户手动输入）

在对话框直接输入：

| 命令 | 作用 |
| --- | --- |
| `/note add 标题|内容` | 新增便签，用 `|` 分隔标题与正文（正文必填；不带 `|` 则整段作为正文、标题留空）|
| `/note list [active|archive|trash]` | 列出便签，默认 `active` |
| `/note archive <关键词|id>` | 归档便签 |
| `/note unarchive <关键词|id>` | 取消归档 |
| `/note delete <关键词|id>` | 移到废纸篓（软删除，可恢复）|
| `/note restore <关键词|id>` | 从废纸篓放回 |

> `<关键词|id>` 与 Agent Tool 的定位方式一致：可传便签 id 精确匹配，或传关键词在标题/正文里模糊匹配（命中多条取第一条并提示）。

示例：
```
/note add 购物清单|鸡蛋、牛奶、面包
/note add 明天开会带资料
/note list
/note list trash
```

### 数据迁移
首次升级到此版本时，浏览器中旧版便签（`desktop-storage.json` 的 `dsh-sticky-notes.notes.v1`）会自动合并到宿主端 JSON 文件（按 id 去重，不覆盖已有数据），之后所有读写都走宿主端。
