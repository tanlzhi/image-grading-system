// ===== 数据定义 =====

const FEATURES = [
    { icon: 'ri-camera-lens-line', color: 'violet', title: 'OCR智能识别', desc: '自动识别手写及印刷体文字，精准提取题目与答案内容' },
    { icon: 'ri-brain-line', color: 'indigo', title: 'AI深度分析', desc: '大模型逐题分析解题过程，判断正误并给出评分' },
    { icon: 'ri-file-text-line', color: 'cyan', title: '详细反馈', desc: '生成完整批改报告，包含错因分析、知识点关联和改进建议' },
    { icon: 'ri-bar-chart-grouped-line', color: 'emerald', title: '学情统计', desc: '多维度学习数据统计，薄弱知识点可视化追踪' }
];

const STEPS = [
    { num: '01', icon: 'ri-upload-cloud-line', title: '上传作业图片', desc: '支持拍照或从相册选择作业图片上传，支持多张批量上传' },
    { num: '02', icon: 'ri-cpu-line', title: 'AI智能分析', desc: 'AI大模型自动识别题目和答案，进行逐题深度分析与批改' },
    { num: '03', icon: 'ri-file-chart-line', title: '获取批改报告', desc: '即时生成详细批改报告，包含评分、错因分析和提升建议' }
];

const SUBJECTS = [
    { icon: '📐', name: '数学', color: 'violet' },
    { icon: '📖', name: '语文', color: 'rose' },
    { icon: '🔤', name: '英语', color: 'blue' },
    { icon: '⚡', name: '物理', color: 'amber' },
    { icon: '🧪', name: '化学', color: 'emerald' },
    { icon: '🧬', name: '生物', color: 'cyan' }
];

const MODES = [
    { id: 'standard', name: '标准批改', desc: '判断对错，给出评分', icon: 'ri-checkbox-circle-line' },
    { id: 'detailed', name: '详细批改', desc: '含详细解题过程与建议', icon: 'ri-file-list-3-line' },
    { id: 'encourage', name: '鼓励模式', desc: '正面引导，适合低年级', icon: 'ri-heart-3-line' }
];

// ===== 全局状态 =====
const state = {
    currentPage: 'home',
    uploadedFiles: [],
    selectedSubject: '数学',
    selectedMode: 'detailed',
    history: [],
    llmConfigured: false
};

// ===== 检查后端配置 =====
async function checkBackendConfig() {
    try {
        const res = await fetch('/api/config/status');
        if (res.ok) {
            const data = await res.json();
            state.llmConfigured = data.llmConfigured;
            console.log('[前端] 后端配置状态:', data);
        }
    } catch (e) {
        console.warn('[前端] 无法连接后端，将使用模拟模式');
    }
}

// ===== 页面导航 =====
function navigateTo(page) {
    state.currentPage = page;
    document.querySelectorAll('.page-section').forEach(section => {
        section.classList.add('hidden');
    });
    const target = document.getElementById(`page-${page}`);
    if (target) {
        target.classList.remove('hidden');
    }
    // 更新导航高亮
    document.querySelectorAll('.nav-link, .mobile-nav-link').forEach(link => {
        link.classList.remove('active');
        if (link.dataset.page === page) {
            link.classList.add('active');
        }
    });
    // 滚动到顶部
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ===== 首页渲染 =====
function renderHomePage() {
    // 渲染功能特色
    const featuresGrid = document.getElementById('featuresGrid');
    const colorMap = { violet: ['violet-100', 'violet-500', 'violet-50'], indigo: ['indigo-100', 'indigo-500', 'indigo-50'], cyan: ['cyan-100', 'cyan-500', 'cyan-50'], emerald: ['emerald-100', 'emerald-500', 'emerald-50'] };
    featuresGrid.innerHTML = FEATURES.map((f, i) => `
        <div class="bg-white rounded-2xl p-6 shadow-sm border border-slate-200 hover:shadow-lg hover:-translate-y-1 transition-all duration-300 fade-in-up" style="animation-delay: ${i * 0.1}s">
            <div class="w-14 h-14 bg-${colorMap[f.color][0]} rounded-2xl flex items-center justify-center mb-4">
                <i class="${f.icon} text-2xl text-${colorMap[f.color][1]}"></i>
            </div>
            <h4 class="text-lg font-bold text-slate-800 mb-2">${f.title}</h4>
            <p class="text-sm text-slate-500 leading-relaxed">${f.desc}</p>
        </div>
    `).join('');

    // 渲染使用流程
    const stepsGrid = document.getElementById('stepsGrid');
    stepsGrid.innerHTML = STEPS.map((s, i) => `
        <div class="relative text-center fade-in-up" style="animation-delay: ${i * 0.15}s">
            ${i < STEPS.length - 1 ? '<div class="hidden md:block absolute top-16 left-[60%] w-[80%] border-t-2 border-dashed border-violet-200"></div>' : ''}
            <div class="w-20 h-20 bg-gradient-to-br from-violet-500 to-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-5 shadow-lg shadow-violet-200 relative z-10">
                <i class="${s.icon} text-3xl text-white"></i>
            </div>
            <div class="text-xs font-bold text-violet-500 mb-2">STEP ${s.num}</div>
            <h4 class="text-lg font-bold text-slate-800 mb-2">${s.title}</h4>
            <p class="text-sm text-slate-500 leading-relaxed">${s.desc}</p>
        </div>
    `).join('');

    // 渲染支持科目
    const subjectsGrid = document.getElementById('subjectsGrid');
    subjectsGrid.innerHTML = SUBJECTS.map((s, i) => `
        <div class="bg-white rounded-xl p-5 shadow-sm border border-slate-200 text-center hover:shadow-md hover:-translate-y-1 transition-all duration-300 cursor-pointer fade-in-up" style="animation-delay: ${i * 0.08}s">
            <div class="text-4xl mb-3">${s.icon}</div>
            <div class="font-semibold text-slate-700">${s.name}</div>
        </div>
    `).join('');
}

// ===== 上传页面渲染 =====
function renderUploadPage() {
    // 渲染科目选择
    const subjectSelect = document.getElementById('subjectSelect');
    subjectSelect.innerHTML = SUBJECTS.map(s => `
        <div class="subject-card ${state.selectedSubject === s.name ? 'active' : ''}" data-subject="${s.name}">
            <div class="subject-icon">${s.icon}</div>
            <div class="subject-name">${s.name}</div>
        </div>
    `).join('');

    // 渲染批改模式
    const modeSelect = document.getElementById('modeSelect');
    modeSelect.innerHTML = MODES.map(m => `
        <div class="mode-option ${state.selectedMode === m.id ? 'active' : ''}" data-mode="${m.id}">
            <div class="mode-radio"></div>
            <div class="flex-1">
                <div class="font-medium text-slate-700 text-sm flex items-center gap-1">
                    <i class="${m.icon} text-violet-500"></i>${m.name}
                </div>
                <div class="text-xs text-slate-400 mt-0.5">${m.desc}</div>
            </div>
        </div>
    `).join('');
}

// ===== 文件上传处理 =====
function handleFiles(files) {
    const validTypes = ['image/jpeg', 'image/png', 'image/bmp', 'image/webp'];
    const maxSize = 10 * 1024 * 1024; // 10MB

    for (const file of files) {
        if (!validTypes.includes(file.type)) {
            showToast(`${file.name} 格式不支持`, 'error');
            continue;
        }
        if (file.size > maxSize) {
            showToast(`${file.name} 超过10MB限制`, 'error');
            continue;
        }
        if (state.uploadedFiles.length >= 9) {
            showToast('最多上传9张图片', 'error');
            break;
        }
        state.uploadedFiles.push(file);
    }
    renderPreview();
    updateStartButton();
}

function renderPreview() {
    const previewArea = document.getElementById('previewArea');
    const previewGrid = document.getElementById('previewGrid');

    if (state.uploadedFiles.length === 0) {
        previewArea.classList.add('hidden');
        return;
    }

    previewArea.classList.remove('hidden');
    previewGrid.innerHTML = state.uploadedFiles.map((file, idx) => {
        const url = URL.createObjectURL(file);
        const size = (file.size / 1024).toFixed(1) + 'KB';
        return `
            <div class="preview-card fade-in">
                <img src="${url}" alt="${file.name}">
                <div class="remove-btn" data-index="${idx}"><i class="ri-close-line"></i></div>
                <div class="file-info">${file.name} (${size})</div>
            </div>
        `;
    }).join('');
}

function updateStartButton() {
    const btn = document.getElementById('startCorrectBtn');
    btn.disabled = state.uploadedFiles.length === 0;
}

// ===== 批改过程 - 调用后端API =====
async function startCorrection() {
    const overlay = document.getElementById('loadingOverlay');
    const status = document.getElementById('loadingStatus');
    const progress = document.getElementById('loadingProgress');
    const percent = document.getElementById('loadingPercent');

    overlay.classList.remove('hidden');

    // 启动进度动画
    const progressSteps = [
        { text: '正在上传图片到服务器...', pct: 10 },
        { text: 'OCR文字识别中...', pct: 25 },
        { text: '正在提取题目信息...', pct: 40 },
        { text: 'AI大模型分析中...', pct: 55 },
        { text: '正在逐题批改...', pct: 70 },
        { text: '生成详细反馈报告...', pct: 85 }
    ];

    let stepIndex = 0;
    const progressTimer = setInterval(() => {
        if (stepIndex < progressSteps.length) {
            const step = progressSteps[stepIndex];
            status.textContent = step.text;
            progress.style.width = step.pct + '%';
            percent.textContent = step.pct + '%';
            stepIndex++;
        }
    }, 1200);

    try {
        // 构建 FormData
        const formData = new FormData();
        state.uploadedFiles.forEach(file => {
            formData.append('images', file);
        });
        formData.append('subject', state.selectedSubject);
        formData.append('grade', document.getElementById('gradeSelect').value);
        formData.append('mode', state.selectedMode);

        // 调用后端 API
        const response = await fetch('/api/correct', {
            method: 'POST',
            body: formData
        });

        clearInterval(progressTimer);

        if (!response.ok) {
            let errorMsg = `服务器错误: ${response.status}`;
            try {
                const errorData = await response.json();
                errorMsg = errorData.detail || errorData.error || errorData.message || errorMsg;
                if (typeof errorMsg === 'object') {
                    errorMsg = JSON.stringify(errorMsg);
                }
            } catch (e) {
                // 无法解析JSON，尝试读取文本
                try {
                    const errorText = await response.text();
                    if (errorText) errorMsg = errorText.substring(0, 200);
                } catch (e2) { /* ignore */ }
            }
            throw new Error(errorMsg);
        }

        const responseData = await response.json();

        if (!responseData.success) {
            throw new Error(responseData.detail || responseData.error || '批改失败');
        }

        const result = responseData.data;

        // 完成动画
        status.textContent = '批改完成！';
        progress.style.width = '100%';
        percent.textContent = '100%';

        await sleep(600);
        overlay.classList.add('hidden');

        // 显示大模型配置提示
        if (result.usedLLM) {
            showToast('AI大模型批改完成！', 'success');
        } else if (!result.llmConfigured) {
            showToast('当前使用模拟数据（未配置大模型API Key）', 'warning');
        } else {
            showToast('大模型调用失败，已回退到模拟数据', 'warning');
        }

        // 保存到历史
        state.history.unshift({
            ...result,
            thumbnail: state.uploadedFiles.length > 0 ? URL.createObjectURL(state.uploadedFiles[0]) : null
        });

        renderResult(result);
        navigateTo('result');

    } catch (error) {
        clearInterval(progressTimer);
        overlay.classList.add('hidden');
        const errMsg = error.message || error.toString() || '未知错误';
        console.error('[前端] 批改请求失败:', errMsg);
        showToast(`批改失败: ${errMsg}`, 'error');
    }
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// ===== 结果页面渲染 =====
function renderResult(result) {
    const content = document.getElementById('resultContent');
    document.getElementById('resultMeta').textContent = `${result.subject} · ${result.grade} · ${result.date}`;

    const scoreColor = result.percentage >= 80 ? 'emerald' : result.percentage >= 60 ? 'amber' : 'red';
    const strokeDasharray = `${result.percentage * 3.77} ${377 - result.percentage * 3.77}`;

    content.innerHTML = `
        <!-- 总分概览 -->
        <div class="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8 fade-in-up">
            <div class="md:col-span-1 bg-white rounded-2xl border border-slate-200 p-6 flex flex-col items-center justify-center">
                <div class="score-ring mb-3">
                    <svg width="100%" height="100%" viewBox="0 0 140 140">
                        <circle cx="70" cy="70" r="60" fill="none" stroke="#e2e8f0" stroke-width="10"/>
                        <circle cx="70" cy="70" r="60" fill="none" stroke="${scoreColor === 'emerald' ? '#10b981' : scoreColor === 'amber' ? '#f59e0b' : '#ef4444'}" stroke-width="10" stroke-dasharray="${strokeDasharray}" stroke-linecap="round" class="transition-all duration-1000"/>
                    </svg>
                    <div class="score-text">
                        <div class="text-3xl font-bold text-${scoreColor}-600">${result.totalScore}</div>
                        <div class="text-sm text-slate-400">/ ${result.maxTotalScore}</div>
                    </div>
                </div>
                <div class="text-lg font-bold text-slate-700">总分</div>
                <div class="text-sm text-${scoreColor}-500 font-medium">${result.percentage >= 80 ? '优秀' : result.percentage >= 60 ? '良好' : '需要加油'}</div>
            </div>
            <div class="md:col-span-3 grid grid-cols-2 md:grid-cols-4 gap-4">
                <div class="bg-white rounded-xl border border-slate-200 p-5 text-center">
                    <div class="text-3xl font-bold text-slate-800">${result.totalQuestions}</div>
                    <div class="text-sm text-slate-500 mt-1">总题数</div>
                </div>
                <div class="bg-white rounded-xl border border-slate-200 p-5 text-center">
                    <div class="text-3xl font-bold text-emerald-600">${result.correctCount}</div>
                    <div class="text-sm text-slate-500 mt-1">正确</div>
                </div>
                <div class="bg-white rounded-xl border border-slate-200 p-5 text-center">
                    <div class="text-3xl font-bold text-red-500">${result.wrongCount}</div>
                    <div class="text-sm text-slate-500 mt-1">错误</div>
                </div>
                <div class="bg-white rounded-xl border border-slate-200 p-5 text-center">
                    <div class="text-3xl font-bold text-violet-600">${result.percentage}%</div>
                    <div class="text-sm text-slate-500 mt-1">正确率</div>
                </div>
            </div>
        </div>

        ${result.usedLLM ? `
        <div class="bg-emerald-50 border border-emerald-200 rounded-xl p-4 mb-6 flex items-start gap-3 fade-in-up">
            <i class="ri-sparkling-2-fill text-emerald-500 text-xl flex-shrink-0 mt-0.5"></i>
            <div>
                <p class="text-sm font-medium text-emerald-700">AI真实批改结果</p>
                <p class="text-xs text-emerald-600 mt-1">以下结果由大模型对您上传的作业图片进行智能分析后生成。</p>
            </div>
        </div>` : `
        <div class="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6 flex items-start gap-3 fade-in-up">
            <i class="ri-information-line text-amber-500 text-xl flex-shrink-0 mt-0.5"></i>
            <div>
                <p class="text-sm font-medium text-amber-700">当前为模拟批改模式</p>
                <p class="text-xs text-amber-600 mt-1">${!result.llmConfigured ? '后端未配置大模型 API Key，当前展示的是模拟数据。请设置环境变量 <code class="bg-amber-100 px-1.5 py-0.5 rounded text-xs">LLM_API_KEY</code> 和 <code class="bg-amber-100 px-1.5 py-0.5 rounded text-xs">LLM_API_URL</code> 来启用真实的AI批改。' : '大模型API调用失败，已自动回退到模拟数据。请检查API Key配置或网络连接。'}</p>
            </div>
        </div>`}

        <!-- 逐题批改详情 -->
        <div class="mb-8 fade-in-up" style="animation-delay: 0.2s">
            <h3 class="text-xl font-bold text-slate-800 mb-4 flex items-center gap-2">
                <i class="ri-list-check-2 text-violet-500"></i>逐题批改详情
            </h3>
            <div class="space-y-4">
                ${result.questions.map((q, i) => renderQuestionCard(q, i)).join('')}
            </div>
        </div>

        <!-- 综合评价 -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8 fade-in-up" style="animation-delay: 0.4s">
            <div class="bg-white rounded-2xl border border-slate-200 p-6">
                <h4 class="font-bold text-slate-800 mb-4 flex items-center gap-2">
                    <i class="ri-thumb-up-line text-emerald-500"></i>掌握较好的方面
                </h4>
                <ul class="space-y-2">
                    ${result.summary.strengths.map(s => `
                        <li class="flex items-start gap-2 text-sm text-slate-600">
                            <i class="ri-checkbox-circle-fill text-emerald-500 mt-0.5 flex-shrink-0"></i>
                            <span>${s}</span>
                        </li>
                    `).join('')}
                </ul>
            </div>
            <div class="bg-white rounded-2xl border border-slate-200 p-6">
                <h4 class="font-bold text-slate-800 mb-4 flex items-center gap-2">
                    <i class="ri-error-warning-line text-amber-500"></i>需要加强的方面
                </h4>
                <ul class="space-y-2">
                    ${result.summary.weaknesses.map(w => `
                        <li class="flex items-start gap-2 text-sm text-slate-600">
                            <i class="ri-alert-fill text-amber-500 mt-0.5 flex-shrink-0"></i>
                            <span>${w}</span>
                        </li>
                    `).join('')}
                </ul>
            </div>
        </div>

        <!-- 改进建议 -->
        <div class="bg-white rounded-2xl border border-slate-200 p-6 mb-8 fade-in-up" style="animation-delay: 0.5s">
            <h4 class="font-bold text-slate-800 mb-4 flex items-center gap-2">
                <i class="ri-lightbulb-line text-violet-500"></i>改进建议
            </h4>
            <div class="space-y-3">
                ${result.summary.suggestions.map((s, i) => `
                    <div class="flex items-start gap-3 p-3 bg-violet-50/50 rounded-xl">
                        <div class="w-6 h-6 bg-violet-500 text-white rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0">${i + 1}</div>
                        <p class="text-sm text-slate-600 leading-relaxed">${s}</p>
                    </div>
                `).join('')}
            </div>
        </div>

        <!-- 鼓励语 -->
        <div class="bg-gradient-to-r from-violet-500 to-indigo-600 rounded-2xl p-6 text-white text-center fade-in-up" style="animation-delay: 0.6s">
            <i class="ri-sparkling-2-fill text-3xl text-yellow-300 mb-3"></i>
            <p class="text-lg leading-relaxed font-medium">${result.summary.encouragement}</p>
        </div>
    `;
}

function renderQuestionCard(q, index) {
    const statusMap = {
        correct: { tag: '正确', tagClass: 'tag-correct', cardClass: 'correct', icon: 'ri-checkbox-circle-fill text-emerald-500' },
        wrong: { tag: '错误', tagClass: 'tag-wrong', cardClass: 'wrong', icon: 'ri-close-circle-fill text-red-500' },
        partial: { tag: '部分正确', tagClass: 'tag-partial', cardClass: 'partial', icon: 'ri-indeterminate-circle-fill text-amber-500' }
    };
    const s = statusMap[q.status] || statusMap.wrong;

    return `
        <div class="question-card ${s.cardClass}">
            <div class="flex items-center justify-between mb-3">
                <div class="flex items-center gap-3">
                    <span class="text-sm font-bold text-slate-400">第${index + 1}题</span>
                    <span class="tag ${s.tagClass}"><i class="${s.icon} text-xs"></i>${s.tag}</span>
                    <span class="text-xs bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">${q.type}</span>
                </div>
                <div class="text-sm font-bold ${q.status === 'correct' ? 'text-emerald-600' : q.status === 'wrong' ? 'text-red-500' : 'text-amber-500'}">
                    ${q.score} / ${q.maxScore} 分
                </div>
            </div>
            <div class="bg-slate-50 rounded-lg p-3 mb-3">
                <p class="text-sm text-slate-700 font-medium">${q.question}</p>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
                <div class="flex items-start gap-2">
                    <span class="text-xs text-slate-400 whitespace-nowrap mt-0.5">学生答案：</span>
                    <span class="text-sm ${q.status === 'correct' ? 'text-emerald-600' : 'text-red-500'} font-medium">${q.studentAnswer}</span>
                </div>
                ${q.status !== 'correct' ? `
                <div class="flex items-start gap-2">
                    <span class="text-xs text-slate-400 whitespace-nowrap mt-0.5">正确答案：</span>
                    <span class="text-sm text-emerald-600 font-medium">${q.correctAnswer}</span>
                </div>` : ''}
            </div>
            <div class="border-t border-slate-100 pt-3">
                <div class="flex items-start gap-2 mb-2">
                    <i class="ri-chat-3-line text-violet-500 mt-0.5 flex-shrink-0"></i>
                    <p class="text-sm text-slate-600 leading-relaxed">${q.analysis}</p>
                </div>
                ${q.errorType ? `
                <div class="flex items-center gap-2 mb-2">
                    <i class="ri-error-warning-line text-amber-500 flex-shrink-0"></i>
                    <span class="text-sm text-amber-600 font-medium">错误类型：${q.errorType}</span>
                </div>` : ''}
                <div class="flex items-center gap-2 mb-2">
                    <i class="ri-bookmark-line text-indigo-500 flex-shrink-0"></i>
                    <span class="text-sm text-indigo-600">知识点：${q.knowledgePoint}</span>
                </div>
                <div class="flex items-start gap-2">
                    <i class="ri-lightbulb-line text-emerald-500 mt-0.5 flex-shrink-0"></i>
                    <p class="text-sm text-slate-500 leading-relaxed">${q.suggestion}</p>
                </div>
            </div>
        </div>
    `;
}

// ===== 历史记录渲染 =====
function renderHistory() {
    const list = document.getElementById('historyList');

    if (state.history.length === 0) {
        list.innerHTML = `
            <div class="text-center py-20">
                <div class="w-24 h-24 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-6">
                    <i class="ri-file-list-3-line text-4xl text-slate-400"></i>
                </div>
                <h3 class="text-lg font-semibold text-slate-600 mb-2">暂无批改记录</h3>
                <p class="text-sm text-slate-400 mb-6">上传作业图片开始你的第一次智能批改</p>
                <button class="go-upload-btn bg-violet-500 text-white px-6 py-2.5 rounded-lg hover:bg-violet-600 transition-colors font-medium">
                    <i class="ri-upload-cloud-line mr-1"></i>去上传作业
                </button>
            </div>
        `;
        return;
    }

    list.innerHTML = `<div class="space-y-4">${state.history.map(record => {
        const scoreColor = record.percentage >= 80 ? 'emerald' : record.percentage >= 60 ? 'amber' : 'red';
        return `
            <div class="history-card" data-record-id="${record.id}">
                ${record.thumbnail ? `<img src="${record.thumbnail}" class="w-20 h-20 rounded-lg object-cover flex-shrink-0">` : `<div class="w-20 h-20 bg-slate-100 rounded-lg flex items-center justify-center flex-shrink-0"><i class="ri-image-line text-2xl text-slate-400"></i></div>`}
                <div class="flex-1 min-w-0">
                    <div class="flex items-center gap-2 mb-1">
                        <span class="font-semibold text-slate-800">${record.subject}</span>
                        <span class="text-xs bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">${record.grade || '未选择年级'}</span>
                        ${record.llmConfigured ? '<span class="text-xs bg-emerald-100 text-emerald-600 px-2 py-0.5 rounded-full">AI批改</span>' : '<span class="text-xs bg-amber-100 text-amber-600 px-2 py-0.5 rounded-full">模拟数据</span>'}
                    </div>
                    <p class="text-sm text-slate-500 mb-2">${record.date}</p>
                    <div class="flex items-center gap-4 text-sm">
                        <span class="text-slate-500">${record.totalQuestions}题</span>
                        <span class="text-emerald-600">✓ ${record.correctCount}题</span>
                        <span class="text-red-500">✗ ${record.wrongCount}题</span>
                    </div>
                </div>
                <div class="text-center flex-shrink-0">
                    <div class="text-2xl font-bold text-${scoreColor}-600">${record.percentage}%</div>
                    <div class="text-xs text-slate-400">${record.totalScore}/${record.maxTotalScore}分</div>
                </div>
                <i class="ri-arrow-right-s-line text-xl text-slate-400 flex-shrink-0"></i>
            </div>
        `;
    }).join('')}</div>`;
}

// ===== Toast提示 =====
function showToast(message, type = 'info') {
    const colors = {
        info: 'bg-blue-500',
        success: 'bg-emerald-500',
        error: 'bg-red-500',
        warning: 'bg-amber-500'
    };
    const icons = {
        info: 'ri-information-line',
        success: 'ri-checkbox-circle-line',
        error: 'ri-error-warning-line',
        warning: 'ri-alert-line'
    };

    const toast = document.createElement('div');
    toast.className = `fixed top-20 left-1/2 -translate-x-1/2 ${colors[type]} text-white px-5 py-3 rounded-xl shadow-lg z-[60] flex items-center gap-2 text-sm font-medium fade-in`;
    toast.innerHTML = `<i class="${icons[type]}"></i>${message}`;
    document.body.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.3s';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// ===== 导出报告 =====
function exportReport() {
    showToast('报告导出功能开发中，敬请期待', 'info');
}

// ===== 事件绑定 =====
function bindEvents() {
    // 导航事件
    document.addEventListener('click', (e) => {
        const navLink = e.target.closest('[data-page]');
        if (navLink) {
            e.preventDefault();
            const page = navLink.dataset.page;
            navigateTo(page);
            if (page === 'upload') renderUploadPage();
            if (page === 'history') renderHistory();
            // 关闭移动端菜单
            document.getElementById('mobileMenu').classList.add('hidden');
        }

        // 跳转到上传页
        if (e.target.closest('.go-upload-btn')) {
            navigateTo('upload');
            renderUploadPage();
        }

        // 科目选择
        const subjectCard = e.target.closest('.subject-card');
        if (subjectCard) {
            state.selectedSubject = subjectCard.dataset.subject;
            renderUploadPage();
        }

        // 模式选择
        const modeOption = e.target.closest('.mode-option');
        if (modeOption) {
            state.selectedMode = modeOption.dataset.mode;
            renderUploadPage();
        }

        // 删除预览图片
        const removeBtn = e.target.closest('.remove-btn');
        if (removeBtn) {
            const idx = parseInt(removeBtn.dataset.index);
            state.uploadedFiles.splice(idx, 1);
            renderPreview();
            updateStartButton();
        }

        // 清空全部
        if (e.target.closest('#clearAllBtn')) {
            state.uploadedFiles = [];
            renderPreview();
            updateStartButton();
        }

        // 历史记录点击
        const historyCard = e.target.closest('.history-card');
        if (historyCard) {
            const id = parseInt(historyCard.dataset.recordId);
            const record = state.history.find(r => r.id === id);
            if (record) {
                renderResult(record);
                navigateTo('result');
            }
        }
    });

    // 移动端菜单
    document.getElementById('mobileMenuBtn').addEventListener('click', () => {
        document.getElementById('mobileMenu').classList.toggle('hidden');
    });

    // 上传区域
    const uploadZone = document.getElementById('uploadZone');
    const fileInput = document.getElementById('fileInput');

    uploadZone.addEventListener('click', () => fileInput.click());

    uploadZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadZone.classList.add('drag-over');
    });
    uploadZone.addEventListener('dragleave', () => {
        uploadZone.classList.remove('drag-over');
    });
    uploadZone.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadZone.classList.remove('drag-over');
        handleFiles(e.dataTransfer.files);
    });

    fileInput.addEventListener('change', (e) => {
        handleFiles(e.target.files);
        e.target.value = '';
    });

    // 开始批改
    document.getElementById('startCorrectBtn').addEventListener('click', startCorrection);

    // 返回上传
    document.getElementById('backToUploadBtn').addEventListener('click', () => {
        navigateTo('upload');
        renderUploadPage();
    });

    // 导出报告
    document.getElementById('exportBtn').addEventListener('click', exportReport);
}

// ===== 初始化 =====
async function init() {
    await checkBackendConfig();
    renderHomePage();
    bindEvents();
}

document.addEventListener('DOMContentLoaded', init);
