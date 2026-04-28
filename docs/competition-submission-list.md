# 比赛提交材料清单

## 1. 仓库链接

项目名称：MeetFlow

仓库链接：

```text
https://github.com/xwh-01/ai-meetflow.git
```

## 2. 系统功能说明

### 项目简介

MeetFlow 是一个面向课程项目、学生比赛和答辩演示的全栈 AI 会议助手 Demo。系统支持将会议文本或音频内容整理为结构化会议结果，并保存到本地数据库中，方便后续回看、编辑、导出和任务跟进。

### 核心功能

- 文本会议分析：用户可以直接粘贴会议 transcript，系统生成会议标题、摘要、关键决策和行动项。
- 音频会议转写：支持上传 `mp3`、`wav`、`m4a` 音频，调用豆包语音服务转写为会议文本。
- AI 结构化纪要生成：调用 DeepSeek API，将会议内容整理为严格结构化 JSON。
- 行动项管理：自动提取任务、负责人、截止时间，并支持状态和优先级管理。
- 会前智能复盘：在新建会议前展示历史未完成任务，提醒逾期、进行中、高优先级和信息缺失任务。
- 会议质量诊断：从纪要完整度、决策明确度、任务可执行度、责任清晰度和时间约束等维度评估会议质量。
- 可信依据与执行分析：从原始 transcript 中匹配关键决策和行动项依据，提示缺少负责人、缺少截止时间等执行风险。
- 历史会议管理：支持查看历史会议列表、打开会议详情、搜索和删除历史记录。
- 任务闭环归档：支持查看历史待办和已完成任务归档，形成会前、会后、执行跟进闭环。
- 结果复制与导出：支持一键复制会议纪要、行动项清单、负责人分工清单和单条任务跟进提醒，并支持 Markdown / JSON 导出。
- 稳定演示模式：比赛现场可跳过外部 AI 调用，直接生成完整演示数据，降低网络或接口波动风险。

### 主要页面

- `/`：首页，展示项目定位、主要入口和运行状态。
- `/new`：新建会议页，支持文本输入、音频上传、示例填充和稳定演示生成。
- `/history`：历史会议列表页，支持会议搜索和管理。
- `/meetings/[id]`：会议详情页，展示摘要、关键决策、行动项和导出入口。
- `/tasks`：历史待办工作台，支持任务筛选、状态更新、优先级管理和任务跟进提醒复制。
- `/tasks/completed`：已完成任务归档页，展示执行闭环成果。

## 3. 技术文档

### 技术栈

- Next.js 14
- React 18
- TypeScript
- Tailwind CSS
- Prisma
- SQLite
- DeepSeek API
- 豆包语音 API
- Next.js API Routes

### 系统架构说明

系统采用前后端一体化架构：

- 前端页面和交互组件位于 `src/app/` 与 `src/components/`。
- API 接口位于 `src/app/api/`，负责接收会议分析、转写、会议保存、任务更新和导出请求。
- AI 服务层位于 `src/server/ai/`，负责提示词构造、模型调用、JSON 提取、结果校验和异常恢复。
- 业务工具层位于 `src/lib/`，负责会议存储、导出、任务执行分析、会议洞察和复制文本生成。
- 数据库模型和迁移文件位于 `prisma/`，使用 Prisma 管理 SQLite 数据库。

### 数据模型

系统主要包含三个核心数据实体：

- `Meeting`：保存会议标题、原始 transcript、摘要和创建时间。
- `Decision`：保存会议中的关键决策，并关联到具体会议。
- `ActionItem`：保存行动项，包括任务内容、负责人、截止时间、规范化日期、状态、优先级和备注。

### AI 服务层设计

AI 相关逻辑被拆分为多个文件，便于维护和答辩说明：

- `src/server/ai/meeting-analysis-prompt.ts`：会议分析提示词模板。
- `src/server/ai/meeting-analysis-schema.ts`：结构化输出 schema 和结果标准化。
- `src/server/ai/json-utils.ts`：从模型输出中提取 JSON，处理代码块包裹或格式不稳定问题。
- `src/server/ai/meeting-analysis-service.ts`：DeepSeek 调用、结果解析、校验和重试。
- `src/server/ai/transcription-service.ts`：豆包语音转写服务封装。

### 运行方式

```bash
npm install
npx prisma migrate dev --name init
npm run dev
```

启动后访问：

```text
http://localhost:3000
```

### 环境变量

项目提供 `.env.example` 作为环境变量模板，主要配置项包括：

- `DATABASE_URL`：SQLite 数据库地址。
- `DEEPSEEK_API_KEY`：DeepSeek 会议分析接口密钥。
- `DEEPSEEK_BASE_URL`：DeepSeek API 地址。
- `DEEPSEEK_MODEL`：使用的 DeepSeek 模型名称。
- `DOUBAO_SPEECH_API_KEY`：豆包语音转写接口密钥。
- `DOUBAO_SPEECH_UID`：豆包语音服务用户标识。

## 4. 仓库内文档位置

- `README.md`：项目总说明、功能说明、技术栈、启动方式。
- `docs/competition-submission-list.md`：提交材料准备说明。
- `docs/competition-defense-kit.md`：答辩材料包，包含产品价值、技术价值和推荐答辩顺序。
- `docs/ai-efficiency-comparison.md`：AI 提升会议整理效率的对比说明。
- `docs/diagrams/meetflow-system-architecture.svg`：系统架构图。
- `docs/diagrams/meetflow-user-flow.svg`：用户流程图。
