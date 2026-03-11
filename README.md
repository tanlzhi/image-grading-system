# 智批通 - AI智能作业批改平台

> 基于大模型视觉理解能力，自动识别作业图片中的题目与答案，智能批改并生成详细反馈报告。

## 📋 功能特色

- 📸 **拍照上传**：支持 JPG、PNG、BMP 格式，单次最多上传 9 张图片
- 🤖 **AI 智能批改**：接入腾讯混元大模型（hunyuan-vision），自动识别题目并批改
- 📊 **详细报告**：逐题分析、错因归类、知识点定位、改进建议
- 📚 **多科目支持**：数学、语文、英语、物理、化学、生物
- 🎯 **多种批改模式**：标准模式 / 详细模式 / 鼓励模式
- 💾 **历史记录**：本地保存批改记录，随时回顾

---

## 🏗️ 项目结构

```
.
├── main.py              # Python FastAPI 后端（生产部署）
├── server.js            # Node.js Express 后端（本地开发可选）
├── package.json         # Node.js 依赖管理
├── requirements.txt     # Python 依赖管理
├── Dockerfile           # Docker 部署配置
└── static/              # 前端静态文件
    ├── index.html       # 页面入口
    ├── main.js          # 前端主逻辑
    └── style.css        # 样式文件
```

---

## 🚀 快速开始

### 方式一：Python FastAPI 部署（推荐）

#### 1. 安装依赖

```bash
pip install -r requirements.txt
```

#### 2. 配置环境变量（可选）

```bash
export LLM_API_URL="https://api.hunyuan.cloud.tencent.com/v1"
export LLM_API_KEY="你的API密钥"
export LLM_MODEL="hunyuan-vision"
```

> 如果不配置环境变量，将使用代码中的默认值。

#### 3. 启动服务

```bash
uvicorn main:app --host 0.0.0.0 --port 8000
```

#### 4. 访问页面

浏览器打开：`http://localhost:8000`

---

### 方式二：Node.js Express 部署

#### 1. 安装依赖

```bash
npm install
```

#### 2. 配置环境变量（可选）

```bash
export LLM_API_URL="https://api.hunyuan.cloud.tencent.com/v1"
export LLM_API_KEY="你的API密钥"
export LLM_MODEL="hunyuan-vision"
```

#### 3. 启动服务

```bash
npm start
```

#### 4. 访问页面

浏览器打开：`http://localhost:8000`

---

### 方式三：Docker 部署

#### 1. 构建镜像

```bash
docker build -t smart-homework-corrector .
```

#### 2. 运行容器

```bash
docker run -d \
  -p 8000:8000 \
  -e LLM_API_URL="https://api.hunyuan.cloud.tencent.com/v1" \
  -e LLM_API_KEY="你的API密钥" \
  -e LLM_MODEL="hunyuan-vision" \
  --name homework-corrector \
  smart-homework-corrector
```

#### 3. 访问页面

浏览器打开：`http://localhost:8000`

---

## ⚙️ 环境变量说明

| 变量名 | 说明 | 默认值 |
|--------|------|--------|
| `LLM_API_URL` | 大模型 API 地址 | `https://api.hunyuan.cloud.tencent.com/v1` |
| `LLM_API_KEY` | 大模型 API 密钥 | 内置默认值 |
| `LLM_MODEL` | 使用的模型名称 | `hunyuan-vision` |
| `PORT` | 服务端口（仅 Node.js） | `8000` |

---

## 📡 API 接口

### 健康检查

```
GET /api/health
```

返回示例：
```json
{
  "status": "ok",
  "timestamp": "2026-03-11T16:00:00",
  "llmConfigured": true,
  "model": "hunyuan-vision"
}
```

### 上传批改

```
POST /api/correct
Content-Type: multipart/form-data
```

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `images` | File[] | ✅ | 作业图片（最多9张） |
| `subject` | string | 否 | 科目，默认"数学" |
| `grade` | string | 否 | 年级 |
| `mode` | string | 否 | 批改模式：standard / detailed / encourage |

### 配置状态

```
GET /api/config/status
```

---

## 🔧 大模型配置说明

本项目使用 **腾讯混元大模型（hunyuan-vision）** 进行图片识别和作业批改。该模型支持多模态输入（文本 + 图片）。

- 如果未配置 `LLM_API_KEY` 或大模型调用失败，系统将自动回退到 **模拟批改数据**
- 前端会通过 `usedLLM` 字段提示用户当前结果是否来自真实的 AI 批改

### 兼容其他大模型

后端采用 OpenAI 兼容接口格式，理论上支持所有兼容 OpenAI Chat Completions API 的多模态大模型，只需修改对应环境变量即可。

---

## 📝 注意事项

1. **图片大小限制**：单张图片不超过 10MB
2. **支持格式**：JPG、PNG、BMP、WebP
3. **网络要求**：需要能访问大模型 API 地址
4. **模型选择**：必须使用支持图片输入的多模态模型（如 `hunyuan-vision`），纯文本模型（如 `hunyuan-turbos-latest`）不支持图片输入
