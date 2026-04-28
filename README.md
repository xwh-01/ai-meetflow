# MeetFlow

MeetFlow 是一个面向课程项目、学生比赛和答辩演示的全栈 AI 会议助手 Demo。
它可以把会议文本或音频内容整理为结构化结果，并保存到本地数据库中，方便演示、回看和导出。

## 项目定位

- 面向比赛 Demo 的 AI 会议纪要工具
- 支持“文本输入”和“音频上传转写”两条工作流
- 输出适合展示的会议摘要、关键决策和行动项
- 在新建会议前自动复盘历史未完成任务，形成会前、会后、执行跟进的闭环
- 对 AI 输出做可信依据核验和执行风险分析，帮助用户判断结果是否需要人工确认
- 提供会议质量诊断，从纪要完整度、决策明确度、任务可执行度、责任清晰度和时间约束评估会议是否真正开出结果
- 提供稳定演示模式，比赛现场可跳过外部 AI 调用并直接生成完整可落库样例
- 首页展示运行状态，帮助确认数据库、文本分析、音频转写和稳定演示是否可用
- 支持一键复制会议纪要、行动项清单、负责人分工清单和任务跟进提醒，便于直接粘贴到群聊、飞书或文档
- 支持会议历史查看与 Markdown / JSON 导出

## 技术栈

- Next.js 14（App Router）
- TypeScript
- Tailwind CSS
- Prisma
- SQLite
- DeepSeek API（会议分析）
- 豆包语音 API（音频转写）
- Next.js API Routes

## 核心功能

- 在文本框中直接粘贴会议 transcript
- 上传 `mp3`、`wav`、`m4a` 音频并调用豆包语音进行转写
- 使用内置示例会议进行两种演示：
  - `填充文本`：把样例 transcript 填入文本框，继续走真实 AI 分析流程
  - `稳定生成`：不依赖外部 AI 服务，直接把内置结构化结果保存到数据库，适合比赛现场保底演示；生成的标题会带有 `[演示]` 标记，方便和真实会议区分
- 调用 DeepSeek 生成严格结构化 JSON：
  - `title`
  - `summary`
  - `keyDecisions`
  - `actionItems`
    - `task`
    - `owner`
    - `dueDate`
- 将会议结果写入 Prisma + SQLite
- 一键复制适合群聊和文档粘贴的会议纪要、行动项清单、负责人分工清单和单条任务跟进提醒
- 在新建会议页展示会前智能复盘，自动提示逾期、进行中、高优先级和信息缺失任务
- 在结果页和详情页展示可信与执行分析：
  - 生成会议质量评分和五个维度的诊断结果
  - 给出针对负责人、截止时间、决策和行动项的优化建议
  - 从原始 transcript 中匹配关键决策和行动项的相近依据片段
  - 统计执行准备度、依据覆盖率、缺负责人、待推进和已完成任务
  - 提示缺少负责人、缺少截止时间、决策到执行转化不足等风险
- 查看历史会议列表
- 打开会议详情页查看完整摘要、关键决策和行动项
- 导出为 Markdown 和 JSON

## 数据模型

项目使用一个尽量简洁、无 seed 依赖的 Prisma 数据结构：

- `Meeting`
  - `id`
  - `createdAt`
  - `title`
  - `transcript`
  - `summary`
- `Decision`
  - 关联到 `Meeting`
  - 用于保存关键决策
- `ActionItem`
  - 关联到 `Meeting`
  - 字段包含：
    - `id`
    - `task`
    - `owner`
    - `dueDate`
    - `dueDateNormalized`
    - `status`
    - `priority`
    - `note`

统一的数据访问代码位于 `src/lib/meeting-store.ts`，这样首页、历史页、详情页和 API 可以复用同一套查询逻辑。
其中 `dueDate` 会保留 AI 或用户输入的原始截止时间表达，`dueDateNormalized` 会尽量转换为 `YYYY-MM-DD`，用于逾期判断和任务排序。

## AI 服务层设计

为了让代码结构更清晰、也更适合比赛技术文档说明，AI 相关逻辑被拆分到了 `src/server/ai/`：

- `meeting-analysis-schema.ts`
  - 定义严格 schema
  - 负责结果标准化
  - 对模型输出做本地校验
- `meeting-analysis-prompt.ts`
  - 负责正式、稳定的提示词模板
  - 兼容中文、英文或中英混合会议 transcript
- `json-utils.ts`
  - 负责从异常模型输出中提取 JSON
  - 用于处理代码块包裹、格式不稳定等情况
- `meeting-analysis-service.ts`
  - 负责 DeepSeek 调用
  - 负责解析、校验、重试和服务层错误处理
- `transcription-service.ts`
  - 负责豆包语音转写
  - 把上传音频转换为 transcript 文本

这样的分层让 API 路由保持简洁，也更方便在答辩时说明“输入、转写或分析、校验、存储、展示”的整体流程。

## 页面说明

- `/`
  - 项目首页
  - 用于展示项目定位、核心价值和主要功能入口
  - 提供 30 秒体验路径、一键稳定生成和运行状态检查
- `/new`
  - 新建会议页
  - 展示会前智能复盘和建议跟进清单
  - 支持文本输入和音频上传
  - 支持内置样例的稳定演示生成
  - 生成后立即展示结构化结果
- `/history`
  - 历史会议列表页
  - 按时间从新到旧展示
  - 支持搜索和删除历史会议
- `/tasks`
  - 历史待办工作台
  - 支持搜索、筛选、编辑状态和优先级
- `/tasks/completed`
  - 已完成任务归档页
  - 按会议分组回看闭环成果
- `/meetings/[id]`
  - 会议详情页
  - 展示完整摘要、关键决策、行动项
  - 支持导出 Markdown / JSON

## 环境变量

复制环境变量模板：

```powershell
Copy-Item .env.example .env
```

推荐配置如下：

```env
DATABASE_URL="file:./dev.db"

DEEPSEEK_API_KEY="你的 DeepSeek Key"
DEEPSEEK_BASE_URL="https://api.deepseek.com"
DEEPSEEK_MODEL="deepseek-chat"

DOUBAO_SPEECH_API_KEY="你的豆包语音 API Key（新控制台推荐）"
DOUBAO_SPEECH_APP_KEY=""
DOUBAO_SPEECH_ACCESS_KEY=""
DOUBAO_SPEECH_UID="meetflow-demo"
```

说明：

- `DEEPSEEK_API_KEY`：用于会议分析，建议只填写 DeepSeek 控制台里 `sk-` 开头的密钥，不要把说明文字一起粘进去
- `DOUBAO_SPEECH_API_KEY`：新版豆包控制台推荐填写这个字段，音频转写会优先走 `X-Api-Key`
- `DOUBAO_SPEECH_APP_KEY`：旧版控制台使用的 App Key；如果你没有 `DOUBAO_SPEECH_API_KEY`，系统也会尝试兼容这个字段
- `DOUBAO_SPEECH_ACCESS_KEY`：旧版控制台需要时再填写；如果你使用新版控制台，可以留空
- `DATABASE_URL`：本地 SQLite 数据库地址，保持默认即可

## 启动方式

### 1. 安装依赖

```bash
npm install
```

安装完成后会自动执行：

```bash
prisma generate
```

### 2. 初始化数据库

```bash
npx prisma migrate dev --name init
```

### 3. 启动开发服务器

```bash
npm run dev
```

浏览器打开：

```text
http://localhost:3000
```

## 使用建议

- 如果你想先低成本试跑，优先测试“文本输入”流程
- 音频模式会先调用豆包转写，再调用 DeepSeek 生成结构化结果
- 比赛现场建议提前准备好 1 到 2 条会议文本样例，以及 1 个短音频样例

## 输出规则说明

- 如果 transcript 中没有明确出现负责人，则 `owner` 返回空字符串 `""`
- 如果 transcript 中没有明确出现截止时间，则 `dueDate` 返回空字符串 `""`
- 系统不会随意编造负责人或日期
- 如果模型返回了非法 JSON：
  - 先尝试本地提取和修复
  - 如果仍失败，再使用恢复提示词重试一次

## 适合比赛说明的技术亮点

- 使用 App Router 组织前后端页面与 API
- 使用 Prisma + SQLite 快速完成本地持久化
- 使用独立 AI 服务层提升可维护性
- 使用严格 JSON 结构约束模型输出
- 同时支持文本会议和音频会议工作流
- 支持结果存档与导出，便于现场演示
- 更适合中文场景，方便在国内环境下接入和演示

## 答辩材料

项目内已经补充了一套适合比赛展示的材料：

- `docs/competition-defense-kit.md`
  - 答辩材料总览
  - 包含系统架构图、用户流程图和建议讲法
- `docs/ai-efficiency-comparison.md`
  - “AI 如何提升会议整理效率”的一页对比说明
- `docs/diagrams/meetflow-system-architecture.svg`
  - 系统架构图，可直接插入 PPT
- `docs/diagrams/meetflow-user-flow.svg`
  - 用户流程图，可直接插入 PPT

## 当前说明

- 当前项目不依赖 seed 脚本
- 如果没有配置 `DATABASE_URL`，涉及数据库读取的页面在运行或构建时会报 Prisma 环境变量错误
- 如果没有配置 `DEEPSEEK_API_KEY`，会议分析接口将无法正常工作
- 如果没有配置 `DOUBAO_SPEECH_API_KEY`，也没有配置旧版的 `DOUBAO_SPEECH_APP_KEY`，音频转写接口将无法正常工作



