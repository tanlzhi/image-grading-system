import os
import json
import base64
import hashlib
import time
import shutil
import traceback
from pathlib import Path
from datetime import datetime

import httpx
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Request
from fastapi.staticfiles import StaticFiles
from fastapi.responses import RedirectResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from typing import Optional, List

app = FastAPI(title="智批通 - AI智能作业批改平台")

# ===== CORS 中间件 =====
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ===== 全局异常处理 =====
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    print(f"[ERROR] 全局异常: {exc}")
    traceback.print_exc()
    return JSONResponse(
        status_code=500,
        content={"detail": f"服务器内部错误: {str(exc)}"}
    )

# ===== 环境变量配置 =====
LLM_API_URL = os.environ.get("LLM_API_URL", "https://api.hunyuan.cloud.tencent.com/v1")
LLM_API_KEY = os.environ.get("LLM_API_KEY", "sk-xxx")
LLM_MODEL = os.environ.get("LLM_MODEL", "hunyuan-vision")

# ===== 上传目录 =====
UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)


def image_to_base64(file_path: str) -> dict:
    """将图片文件转为 Base64"""
    with open(file_path, "rb") as f:
        data = f.read()
    ext = Path(file_path).suffix.lower().lstrip(".")
    mime_map = {"jpg": "jpeg", "jpeg": "jpeg", "png": "png", "bmp": "bmp", "webp": "webp"}
    mime_type = f"image/{mime_map.get(ext, 'jpeg')}"
    return {"base64": base64.b64encode(data).decode("utf-8"), "mimeType": mime_type}


def build_correction_prompt(subject: str, grade: str, mode: str) -> str:
    """构建大模型 Prompt"""
    mode_instructions = {
        "standard": "请以标准模式批改，判断每道题的对错，给出评分。",
        "detailed": "请以详细模式批改，不仅判断对错和评分，还要给出详细的解题过程分析、错误原因和改进建议。",
        "encourage": "请以鼓励模式批改，在判断对错和评分的同时，用积极正面的语言引导学生，多给予肯定和鼓励，适合低年级学生。",
    }

    return f"""你是一位专业的{subject}教师，擅长批改{grade or '中小学'}学生的作业。
请仔细查看学生作业图片，完成以下任务：

1. **识别题目**：识别图片中所有的题目内容和学生的答案
2. **逐题批改**：对每道题进行批改，判断学生答案是否正确
3. **详细分析**：分析学生的解题过程，找出错误原因
4. **给出建议**：针对错题给出改进建议

{mode_instructions.get(mode, mode_instructions['detailed'])}

请严格按照以下 JSON 格式返回结果（不要输出任何其他内容，只输出JSON）：

{{
    "questions": [
        {{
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
        }}
    ],
    "summary": {{
        "strengths": ["掌握较好的方面1", "掌握较好的方面2"],
        "weaknesses": ["需要加强的方面1", "需要加强的方面2"],
        "suggestions": ["改进建议1", "改进建议2", "改进建议3"],
        "encouragement": "一段鼓励性的总结评语"
    }}
}}"""


async def call_llm(prompt: str, image_data_list: list) -> dict:
    """调用大模型 API（支持 OpenAI 兼容接口）"""
    if not LLM_API_KEY:
        print("[INFO] 未配置 LLM_API_KEY，使用模拟批改结果")
        return generate_fallback_result()

    try:
        content_parts = [{"type": "text", "text": prompt}]
        for img_data in image_data_list:
            content_parts.append({
                "type": "image_url",
                "image_url": {
                    "url": f"data:{img_data['mimeType']};base64,{img_data['base64']}",
                    "detail": "high"
                }
            })

        request_body = {
            "model": LLM_MODEL,
            "messages": [
                {
                    "role": "system",
                    "content": "你是一位专业的教师助手，擅长批改各科作业。请严格按照用户要求的JSON格式输出结果。"
                },
                {
                    "role": "user",
                    "content": content_parts
                }
            ],
            "max_tokens": 4096,
            "temperature": 0.3
        }

        api_endpoint = f"{LLM_API_URL.rstrip('/')}/chat/completions"
        print(f"[LLM] 正在调用大模型 API: {api_endpoint}")
        print(f"[LLM] 模型: {LLM_MODEL}, 图片数量: {len(image_data_list)}")

        async with httpx.AsyncClient(timeout=120.0) as client:
            response = await client.post(
                api_endpoint,
                json=request_body,
                headers={
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {LLM_API_KEY}"
                }
            )

        if response.status_code != 200:
            print(f"[LLM] API 请求失败: {response.status_code}, {response.text[:500]}")
            raise Exception(f"大模型API调用失败: {response.status_code}")

        data = response.json()
        content = data.get("choices", [{}])[0].get("message", {}).get("content", "")

        if not content:
            raise Exception("大模型返回内容为空")

        print(f"[LLM] 大模型返回内容前200字: {content[:200]}...")

        # 提取 JSON
        import re
        json_match = re.search(r'\{[\s\S]*\}', content)
        if not json_match:
            raise Exception("无法从大模型返回中提取JSON")

        json_str = json_match.group()
        # 清理 JSON 字符串值内部的无效控制字符（如真实的换行符、制表符等）
        # 这些字符在 JSON 规范中必须被转义，但大模型有时会直接输出
        def clean_json_control_chars(s):
            """清理 JSON 字符串中的无效控制字符"""
            # 替换字符串值内部的控制字符
            # \x00-\x1f 是控制字符范围，但需要保留 \n \r \t 的转义形式
            import re as _re
            def replace_control(m):
                ch = m.group(0)
                # 将控制字符替换为对应的转义序列或空格
                replacements = {
                    '\n': '\\n',
                    '\r': '\\r',
                    '\t': '\\t',
                }
                return replacements.get(ch, ' ')
            
            result_chars = []
            in_string = False
            escape = False
            for i, ch in enumerate(s):
                if escape:
                    result_chars.append(ch)
                    escape = False
                    continue
                if ch == '\\' and in_string:
                    result_chars.append(ch)
                    escape = True
                    continue
                if ch == '"' and not escape:
                    in_string = not in_string
                    result_chars.append(ch)
                    continue
                if in_string and ord(ch) < 0x20:
                    # 在字符串内部的控制字符需要转义
                    result_chars.append(replace_control(ch))
                else:
                    result_chars.append(ch)
            return ''.join(result_chars)

        json_str = clean_json_control_chars(json_str)
        result = json.loads(json_str)
        result["_usedLLM"] = True
        print("[LLM] ✅ 大模型调用成功，返回真实批改结果")
        return result

    except Exception as e:
        print(f"[LLM] ❌ 调用大模型出错: {e}")
        traceback.print_exc()
        fallback = generate_fallback_result()
        fallback["_usedLLM"] = False
        print("[LLM] 已回退到模拟批改数据")
        return fallback


def generate_fallback_result() -> dict:
    """模拟批改结果（当大模型不可用时的兜底）"""
    return {
        "questions": [
            {
                "id": 1, "type": "计算题", "question": "计算：125 × 8 = ?",
                "studentAnswer": "1000", "correctAnswer": "1000", "status": "correct",
                "score": 10, "maxScore": 10,
                "analysis": "学生运用了简便运算方法，125 × 8 = 1000，计算过程正确，答案正确。",
                "knowledgePoint": "三位数乘一位数", "suggestion": "继续保持，可以尝试更复杂的简便运算。"
            },
            {
                "id": 2, "type": "计算题", "question": "计算：456 + 278 = ?",
                "studentAnswer": "724", "correctAnswer": "734", "status": "wrong",
                "score": 0, "maxScore": 10,
                "analysis": "学生在十位的进位加法中出现错误。456 + 278中，个位6+8=14进1，十位5+7+1=13进1，应为3而非2，导致最终结果少了10。",
                "knowledgePoint": "三位数加法进位",
                "suggestion": "建议加强进位加法的练习，特别注意连续进位的情况。可以用竖式计算帮助验算。",
                "errorType": "计算进位错误"
            },
            {
                "id": 3, "type": "应用题",
                "question": "一个长方形操场，长120米，宽80米，小明沿操场跑了2圈，共跑了多少米？",
                "studentAnswer": "周长 = (120+80)×2 = 400米，2圈 = 400×2 = 800米",
                "correctAnswer": "(120+80)×2×2 = 800米", "status": "correct",
                "score": 15, "maxScore": 15,
                "analysis": "学生解题步骤清晰，先求周长再乘以圈数，思路正确。周长 = (120+80)×2 = 400米，2圈共800米。",
                "knowledgePoint": "长方形周长应用",
                "suggestion": "解题过程非常规范，建议培养一步到位的列式能力。"
            },
            {
                "id": 4, "type": "填空题", "question": "3.5小时 = ___小时___分钟",
                "studentAnswer": "3小时50分钟", "correctAnswer": "3小时30分钟", "status": "wrong",
                "score": 0, "maxScore": 5,
                "analysis": "学生将0.5小时错误理解为50分钟，实际上0.5小时 = 30分钟（1小时=60分钟，0.5×60=30分钟）。",
                "knowledgePoint": "时间单位换算",
                "suggestion": "需要牢记1小时=60分钟，小数部分需要乘以60来换算。",
                "errorType": "单位换算错误"
            },
            {
                "id": 5, "type": "选择题", "question": "下列哪个是质数？A.15 B.21 C.29 D.33",
                "studentAnswer": "C", "correctAnswer": "C", "status": "correct",
                "score": 5, "maxScore": 5,
                "analysis": "29只能被1和自身整除，是质数。A选项15=3×5，B选项21=3×7，D选项33=3×11，都不是质数。",
                "knowledgePoint": "质数判断", "suggestion": "掌握良好，可以进一步学习质数的判断技巧。"
            },
            {
                "id": 6, "type": "计算题", "question": "计算：7.2 ÷ 0.9 = ?",
                "studentAnswer": "8", "correctAnswer": "8", "status": "correct",
                "score": 10, "maxScore": 10,
                "analysis": "运用了小数除法的方法，将被除数和除数同时扩大10倍变为72÷9=8，计算正确。",
                "knowledgePoint": "小数除法", "suggestion": "方法正确，继续保持。"
            },
            {
                "id": 7, "type": "应用题",
                "question": "商店里苹果每千克8元，买了3.5千克。付了50元，应找回多少元？",
                "studentAnswer": "3.5×8=24元，50-24=26元", "correctAnswer": "50-3.5×8=22元", "status": "wrong",
                "score": 5, "maxScore": 15,
                "analysis": "学生的解题思路正确，但在计算3.5×8时出现错误。3.5×8=28元，不是24元。正确计算：50-28=22元。",
                "knowledgePoint": "小数乘法应用",
                "suggestion": "解题思路清晰，但需要加强小数乘法的计算准确性。",
                "errorType": "计算错误"
            },
            {
                "id": 8, "type": "填空题",
                "question": "把3/4、0.8、70%按从小到大排列：___",
                "studentAnswer": "70% < 3/4 < 0.8", "correctAnswer": "70% < 3/4 < 0.8", "status": "correct",
                "score": 5, "maxScore": 5,
                "analysis": "学生能正确将分数、小数、百分数进行统一比较。70%=0.7，3/4=0.75，0.8。排列正确。",
                "knowledgePoint": "分数小数百分数比较", "suggestion": "对数的大小比较掌握扎实。"
            }
        ],
        "summary": {
            "strengths": ["基础计算能力较好", "应用题解题思路清晰", "质数概念理解正确", "分数小数百分数比较掌握扎实"],
            "weaknesses": ["进位加法容易出错", "时间单位换算不熟练", "小数乘法计算准确性待提升"],
            "suggestions": [
                "针对进位加法，建议每天练习5-10道竖式计算题，注意进位标记",
                "时间单位换算要牢记换算关系：1小时=60分钟，反复练习小数时间转换",
                "小数乘法计算后，养成用估算法验算的好习惯",
                "继续保持应用题的解题规范，做到先理解题意再列式计算"
            ],
            "encouragement": "本次作业整体表现不错！大部分题目都掌握得很好，只需要在计算准确性上多加练习就能取得更好的成绩。加油！💪"
        }
    }


# ===== API 路由 =====

@app.get("/")
async def root():
    """根路径重定向到静态页面"""
    return RedirectResponse(url="/static/index.html")


@app.get("/api/health")
async def health_check():
    """健康检查"""
    return {
        "status": "ok",
        "timestamp": datetime.now().isoformat(),
        "llmConfigured": bool(LLM_API_KEY),
        "model": LLM_MODEL
    }


@app.get("/api/config/status")
async def config_status():
    """获取 LLM 配置状态"""
    return {
        "llmConfigured": bool(LLM_API_KEY),
        "model": LLM_MODEL,
        "apiUrl": LLM_API_URL.rsplit("/", 1)[0] + "/***" if LLM_API_URL else "not set"
    }


@app.post("/api/correct")
async def correct_homework(
    images: List[UploadFile] = File(...),
    subject: Optional[str] = Form(default="数学"),
    grade: Optional[str] = Form(default=""),
    mode: Optional[str] = Form(default="detailed")
):
    """上传并批改作业"""
    saved_files = []
    try:
        if not images or len(images) == 0:
            raise HTTPException(status_code=400, detail="请上传至少一张作业图片")

        if len(images) > 9:
            raise HTTPException(status_code=400, detail="最多上传9张图片")

        print(f"[API] 收到批改请求: 科目={subject}, 年级={grade}, 模式={mode}, 图片数={len(images)}")

        # 保存并转换图片
        image_data_list = []
        for img_file in images:
            # 检查文件类型
            content_type = img_file.content_type or ""
            print(f"[API] 处理文件: {img_file.filename}, 类型: {content_type}, 大小: {img_file.size}")
            
            if not content_type.startswith("image/"):
                print(f"[API] 跳过非图片文件: {img_file.filename}")
                continue

            # 保存文件
            suffix = Path(img_file.filename or "upload.jpg").suffix or ".jpg"
            unique_name = f"{int(time.time())}-{hashlib.md5(os.urandom(16)).hexdigest()[:12]}{suffix}"
            file_path = UPLOAD_DIR / unique_name
            
            content = await img_file.read()
            if not content or len(content) == 0:
                print(f"[API] 跳过空文件: {img_file.filename}")
                continue
                
            with open(file_path, "wb") as f:
                f.write(content)
            saved_files.append(str(file_path))
            print(f"[API] 文件已保存: {file_path}, 大小: {len(content)} bytes")

            # 转为 base64
            image_data_list.append(image_to_base64(str(file_path)))

        if not image_data_list:
            raise HTTPException(status_code=400, detail="没有有效的图片文件")

        # 构建 prompt 并调用大模型
        prompt = build_correction_prompt(subject or "数学", grade or "", mode or "detailed")
        llm_result = await call_llm(prompt, image_data_list)

        # 计算统计数据
        questions = llm_result.get("questions", [])
        total_score = sum(q.get("score", 0) for q in questions)
        max_total_score = sum(q.get("maxScore", 0) for q in questions)
        correct_count = sum(1 for q in questions if q.get("status") == "correct")
        wrong_count = sum(1 for q in questions if q.get("status") == "wrong")

        result = {
            "id": int(time.time() * 1000),
            "subject": subject or "数学",
            "grade": grade or "未选择年级",
            "mode": mode or "detailed",
            "date": datetime.now().strftime("%Y/%m/%d %H:%M:%S"),
            "totalScore": total_score,
            "maxTotalScore": max_total_score,
            "percentage": round((total_score / max_total_score) * 100) if max_total_score > 0 else 0,
            "correctCount": correct_count,
            "wrongCount": wrong_count,
            "partialCount": len(questions) - correct_count - wrong_count,
            "totalQuestions": len(questions),
            "questions": questions,
            "summary": llm_result.get("summary", {
                "strengths": [],
                "weaknesses": [],
                "suggestions": [],
                "encouragement": "继续加油！"
            }),
            "llmConfigured": bool(LLM_API_KEY),
            "usedLLM": llm_result.get("_usedLLM", False)
        }

        print(f"[API] 批改完成: 总分{total_score}/{max_total_score}, 正确{correct_count}题, 错误{wrong_count}题, 使用LLM={result['usedLLM']}")

        return JSONResponse(content={"success": True, "data": result})

    except HTTPException:
        raise
    except Exception as e:
        print(f"[API] 批改出错: {e}")
        traceback.print_exc()
        return JSONResponse(
            status_code=500,
            content={"success": False, "detail": f"批改过程中发生错误: {str(e)}"}
        )
    finally:
        # 清理临时文件
        for fp in saved_files:
            try:
                os.remove(fp)
            except Exception:
                pass


# ===== 静态文件服务（放在最后） =====
app.mount("/static", StaticFiles(directory="static", html=True), name="static")
