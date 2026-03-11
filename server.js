const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 8000;

// ===== 环境变量配置 =====
const LLM_API_URL = process.env.LLM_API_URL || 'https://api.hunyuan.cloud.tencent.com/v1';
const LLM_API_KEY = process.env.LLM_API_KEY || 'sk-xxx';
const LLM_MODEL = process.env.LLM_MODEL || 'hunyuan-vision';

// ===== 中间件配置 =====
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// ===== 文件上传配置 =====
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
        const uniqueName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${path.extname(file.originalname)}`;
        cb(null, uniqueName);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['image/jpeg', 'image/png', 'image/bmp', 'image/webp'];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('不支持的图片格式'));
        }
    }
});

// ===== 工具函数 =====

// 将图片文件转为 Base64
function imageToBase64(filePath) {
    const imageBuffer = fs.readFileSync(filePath);
    const ext = path.extname(filePath).slice(1).toLowerCase();
    const mimeMap = { jpg: 'jpeg', jpeg: 'jpeg', png: 'png', bmp: 'bmp', webp: 'webp' };
    const mimeType = mimeMap[ext] || 'jpeg';
    return {
        base64: imageBuffer.toString('base64'),
        mimeType: `image/${mimeType}`
    };
}

// 构建大模型 Prompt
function buildCorrectionPrompt(subject, grade, mode) {
    const modeInstructions = {
        standard: '请以标准模式批改，判断每道题的对错，给出评分。',
        detailed: '请以详细模式批改，不仅判断对错和评分，还要给出详细的解题过程分析、错误原因和改进建议。',
        encourage: '请以鼓励模式批改，在判断对错和评分的同时，用积极正面的语言引导学生，多给予肯定和鼓励，适合低年级学生。'
    };

    return `你是一位专业的${subject}教师，擅长批改${grade || '中小学'}学生的作业。
请仔细查看学生作业图片，完成以下任务：

1. **识别题目**：识别图片中所有的题目内容和学生的答案
2. **逐题批改**：对每道题进行批改，判断学生答案是否正确
3. **详细分析**：分析学生的解题过程，找出错误原因
4. **给出建议**：针对错题给出改进建议

${modeInstructions[mode] || modeInstructions.detailed}

请严格按照以下 JSON 格式返回结果（不要输出任何其他内容，只输出JSON）：

{
    "questions": [
        {
            "id": 1,
            "type": "题目类型（如计算题、应用题、填空题、选择题等）",
            "question": "题目内容",
            "studentAnswer": "学生的答案",
            "correctAnswer": "正确答案",
            "status": "correct 或 wrong 或 partial",
            "score": 得分数字,
            "maxScore": 满分数字,
            "analysis": "详细分析说明",
            "knowledgePoint": "相关知识点",
            "suggestion": "改进建议",
            "errorType": "错误类型（仅错题需要，如计算错误、概念混淆等）"
        }
    ],
    "summary": {
        "strengths": ["掌握较好的方面1", "掌握较好的方面2"],
        "weaknesses": ["需要加强的方面1", "需要加强的方面2"],
        "suggestions": ["改进建议1", "改进建议2", "改进建议3"],
        "encouragement": "一段鼓励性的总结评语"
    }
}`;
}

// 调用大模型 API（支持 OpenAI 兼容接口）
async function callLLM(prompt, imageDataList) {
    // 如果没有配置 API Key，使用模拟数据
    if (!LLM_API_KEY) {
        console.log('[INFO] 未配置 LLM_API_KEY，使用模拟批改结果');
        return generateFallbackResult();
    }

    try {
        // 构建消息内容（支持多图）
        const contentParts = [{ type: 'text', text: prompt }];

        for (const imgData of imageDataList) {
            contentParts.push({
                type: 'image_url',
                image_url: {
                    url: `data:${imgData.mimeType};base64,${imgData.base64}`,
                    detail: 'high'
                }
            });
        }

        const requestBody = {
            model: LLM_MODEL,
            messages: [
                {
                    role: 'system',
                    content: '你是一位专业的教师助手，擅长批改各科作业。请严格按照用户要求的JSON格式输出结果。'
                },
                {
                    role: 'user',
                    content: contentParts
                }
            ],
            max_tokens: 4096,
            temperature: 0.3
        };

        const apiEndpoint = LLM_API_URL.endsWith('/') 
            ? `${LLM_API_URL}chat/completions` 
            : `${LLM_API_URL}/chat/completions`;
        console.log(`[LLM] 正在调用大模型 API: ${apiEndpoint}`);
        console.log(`[LLM] 模型: ${LLM_MODEL}, 图片数量: ${imageDataList.length}`);

        const response = await fetch(apiEndpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${LLM_API_KEY}`
            },
            body: JSON.stringify(requestBody)
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error(`[LLM] API 请求失败: ${response.status}`, errorText);
            throw new Error(`大模型API调用失败: ${response.status}`);
        }

        const data = await response.json();
        const content = data.choices?.[0]?.message?.content;

        if (!content) {
            throw new Error('大模型返回内容为空');
        }

        console.log('[LLM] 大模型返回原始内容:', content.substring(0, 200) + '...');

        // 解析 JSON 结果
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            throw new Error('无法从大模型返回中提取JSON');
        }

        // 清理 JSON 字符串值内部的无效控制字符
        // 大模型有时会在字符串值中直接输出换行、制表等控制字符，导致 JSON.parse 失败
        let jsonStr = jsonMatch[0];
        let cleaned = '';
        let inString = false;
        let escaped = false;
        for (let i = 0; i < jsonStr.length; i++) {
            const ch = jsonStr[i];
            const code = jsonStr.charCodeAt(i);
            if (escaped) {
                cleaned += ch;
                escaped = false;
                continue;
            }
            if (ch === '\\' && inString) {
                cleaned += ch;
                escaped = true;
                continue;
            }
            if (ch === '"') {
                inString = !inString;
                cleaned += ch;
                continue;
            }
            if (inString && code < 0x20) {
                // 将控制字符替换为转义序列
                if (ch === '\n') cleaned += '\\n';
                else if (ch === '\r') cleaned += '\\r';
                else if (ch === '\t') cleaned += '\\t';
                else cleaned += ' ';
                continue;
            }
            cleaned += ch;
        }

        const result = JSON.parse(cleaned);
        result._usedLLM = true;
        console.log('[LLM] ✅ 大模型调用成功，返回真实批改结果');
        return result;

    } catch (error) {
        console.error('[LLM] ❌ 调用大模型出错:', error.message);
        // 出错时返回模拟结果
        const fallback = generateFallbackResult();
        fallback._usedLLM = false;
        console.log('[LLM] 已回退到模拟批改数据');
        return fallback;
    }
}

// 模拟批改结果（当大模型不可用时的兜底）
function generateFallbackResult() {
    return {
        questions: [
            {
                id: 1, type: '计算题', question: '计算：125 × 8 = ?',
                studentAnswer: '1000', correctAnswer: '1000', status: 'correct',
                score: 10, maxScore: 10,
                analysis: '学生运用了简便运算方法，125 × 8 = 1000，计算过程正确，答案正确。',
                knowledgePoint: '三位数乘一位数', suggestion: '继续保持，可以尝试更复杂的简便运算。'
            },
            {
                id: 2, type: '计算题', question: '计算：456 + 278 = ?',
                studentAnswer: '724', correctAnswer: '734', status: 'wrong',
                score: 0, maxScore: 10,
                analysis: '学生在十位的进位加法中出现错误。456 + 278中，个位6+8=14进1，十位5+7+1=13进1，应为3而非2，导致最终结果少了10。',
                knowledgePoint: '三位数加法进位',
                suggestion: '建议加强进位加法的练习，特别注意连续进位的情况。可以用竖式计算帮助验算。',
                errorType: '计算进位错误'
            },
            {
                id: 3, type: '应用题',
                question: '一个长方形操场，长120米，宽80米，小明沿操场跑了2圈，共跑了多少米？',
                studentAnswer: '周长 = (120+80)×2 = 400米，2圈 = 400×2 = 800米',
                correctAnswer: '(120+80)×2×2 = 800米', status: 'correct',
                score: 15, maxScore: 15,
                analysis: '学生解题步骤清晰，先求周长再乘以圈数，思路正确。周长 = (120+80)×2 = 400米，2圈共800米。',
                knowledgePoint: '长方形周长应用',
                suggestion: '解题过程非常规范，建议培养一步到位的列式能力。'
            },
            {
                id: 4, type: '填空题', question: '3.5小时 = ___小时___分钟',
                studentAnswer: '3小时50分钟', correctAnswer: '3小时30分钟', status: 'wrong',
                score: 0, maxScore: 5,
                analysis: '学生将0.5小时错误理解为50分钟，实际上0.5小时 = 30分钟（1小时=60分钟，0.5×60=30分钟）。',
                knowledgePoint: '时间单位换算',
                suggestion: '需要牢记1小时=60分钟，小数部分需要乘以60来换算。',
                errorType: '单位换算错误'
            },
            {
                id: 5, type: '选择题', question: '下列哪个是质数？A.15 B.21 C.29 D.33',
                studentAnswer: 'C', correctAnswer: 'C', status: 'correct',
                score: 5, maxScore: 5,
                analysis: '29只能被1和自身整除，是质数。A选项15=3×5，B选项21=3×7，D选项33=3×11，都不是质数。',
                knowledgePoint: '质数判断', suggestion: '掌握良好，可以进一步学习质数的判断技巧。'
            },
            {
                id: 6, type: '计算题', question: '计算：7.2 ÷ 0.9 = ?',
                studentAnswer: '8', correctAnswer: '8', status: 'correct',
                score: 10, maxScore: 10,
                analysis: '运用了小数除法的方法，将被除数和除数同时扩大10倍变为72÷9=8，计算正确。',
                knowledgePoint: '小数除法', suggestion: '方法正确，继续保持。'
            },
            {
                id: 7, type: '应用题',
                question: '商店里苹果每千克8元，买了3.5千克。付了50元，应找回多少元？',
                studentAnswer: '3.5×8=24元，50-24=26元', correctAnswer: '50-3.5×8=22元', status: 'wrong',
                score: 5, maxScore: 15,
                analysis: '学生的解题思路正确，但在计算3.5×8时出现错误。3.5×8=28元，不是24元。正确计算：50-28=22元。',
                knowledgePoint: '小数乘法应用',
                suggestion: '解题思路清晰，但需要加强小数乘法的计算准确性。',
                errorType: '计算错误'
            },
            {
                id: 8, type: '填空题',
                question: '把3/4、0.8、70%按从小到大排列：___',
                studentAnswer: '70% < 3/4 < 0.8', correctAnswer: '70% < 3/4 < 0.8', status: 'correct',
                score: 5, maxScore: 5,
                analysis: '学生能正确将分数、小数、百分数进行统一比较。70%=0.7，3/4=0.75，0.8。排列正确。',
                knowledgePoint: '分数小数百分数比较', suggestion: '对数的大小比较掌握扎实。'
            }
        ],
        summary: {
            strengths: ['基础计算能力较好', '应用题解题思路清晰', '质数概念理解正确', '分数小数百分数比较掌握扎实'],
            weaknesses: ['进位加法容易出错', '时间单位换算不熟练', '小数乘法计算准确性待提升'],
            suggestions: [
                '针对进位加法，建议每天练习5-10道竖式计算题，注意进位标记',
                '时间单位换算要牢记换算关系：1小时=60分钟，反复练习小数时间转换',
                '小数乘法计算后，养成用估算法验算的好习惯',
                '继续保持应用题的解题规范，做到先理解题意再列式计算'
            ],
            encouragement: '本次作业整体表现不错！大部分题目都掌握得很好，只需要在计算准确性上多加练习就能取得更好的成绩。加油！💪'
        }
    };
}

// ===== API 路由 =====

// 健康检查
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        llmConfigured: !!LLM_API_KEY,
        model: LLM_MODEL
    });
});

// 上传并批改作业
app.post('/api/correct', upload.array('images', 9), async (req, res) => {
    try {
        const { subject, grade, mode } = req.body;
        const files = req.files;

        if (!files || files.length === 0) {
            return res.status(400).json({ error: '请上传至少一张作业图片' });
        }

        console.log(`[API] 收到批改请求: 科目=${subject}, 年级=${grade}, 模式=${mode}, 图片数=${files.length}`);

        // 转换图片为 base64
        const imageDataList = files.map(file => imageToBase64(file.path));

        // 构建 prompt
        const prompt = buildCorrectionPrompt(subject || '数学', grade, mode || 'detailed');

        // 调用大模型
        const llmResult = await callLLM(prompt, imageDataList);

        // 计算统计数据
        const questions = llmResult.questions || [];
        const totalScore = questions.reduce((sum, q) => sum + (q.score || 0), 0);
        const maxTotalScore = questions.reduce((sum, q) => sum + (q.maxScore || 0), 0);
        const correctCount = questions.filter(q => q.status === 'correct').length;
        const wrongCount = questions.filter(q => q.status === 'wrong').length;

        const result = {
            id: Date.now(),
            subject: subject || '数学',
            grade: grade || '未选择年级',
            mode: mode || 'detailed',
            date: new Date().toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' }),
            totalScore,
            maxTotalScore,
            percentage: maxTotalScore > 0 ? Math.round((totalScore / maxTotalScore) * 100) : 0,
            correctCount,
            wrongCount,
            partialCount: questions.length - correctCount - wrongCount,
            totalQuestions: questions.length,
            questions,
            summary: llmResult.summary || {
                strengths: [],
                weaknesses: [],
                suggestions: [],
                encouragement: '继续加油！'
            },
            llmConfigured: !!LLM_API_KEY,
            usedLLM: !!llmResult._usedLLM
        };

        console.log(`[API] 批改完成: 总分${totalScore}/${maxTotalScore}, 正确${correctCount}题, 错误${wrongCount}题, 使用LLM=${result.usedLLM}`);

        // 清理上传的临时文件
        files.forEach(file => {
            try { fs.unlinkSync(file.path); } catch (e) { /* ignore */ }
        });

        res.json({ success: true, data: result });

    } catch (error) {
        console.error('[API] 批改出错:', error);
        // 清理上传的临时文件
        if (req.files) {
            req.files.forEach(file => {
                try { fs.unlinkSync(file.path); } catch (e) { /* ignore */ }
            });
        }
        res.status(500).json({ error: '批改过程中发生错误，请重试', detail: error.message });
    }
});

// 获取 LLM 配置状态
app.get('/api/config/status', (req, res) => {
    res.json({
        llmConfigured: !!LLM_API_KEY,
        model: LLM_MODEL,
        apiUrl: LLM_API_URL ? LLM_API_URL.replace(/\/[^/]*$/, '/***') : 'not set'
    });
});

// ===== 根路径重定向到静态页面 =====
app.get('/', (req, res) => {
    res.redirect('/static/index.html');
});

// ===== 静态文件服务（放在最后） =====
app.use('/static', express.static(path.join(__dirname, 'static')));

// ===== 启动服务器 =====
app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n========================================`);
    console.log(`  智批通 - AI智能作业批改平台`);
    console.log(`  服务已启动: http://0.0.0.0:${PORT}`);
    console.log(`  静态页面: http://0.0.0.0:${PORT}/static/index.html`);
    console.log(`  API接口: http://0.0.0.0:${PORT}/api/correct`);
    console.log(`  大模型配置: ${LLM_API_KEY ? '已配置 ✓' : '未配置（使用模拟数据）'}`);
    console.log(`  模型: ${LLM_MODEL}`);
    console.log(`========================================\n`);
});
