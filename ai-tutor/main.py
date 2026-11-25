import os
import asyncio
import logging
import re
from typing import List

from fastapi import FastAPI, HTTPException, Header, Depends
from pydantic import BaseModel
import httpx
from tenacity import (
    retry,
    stop_after_attempt,
    wait_exponential,
    retry_if_exception_type,
)
import redis.asyncio as redis

# ---------- Logging ----------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("ai-tutor")

# ---------- Internal auth ----------
INTERNAL_TOKEN = os.environ.get("INTERNAL_TOKEN", "")

# Prompt injection detection — базовая защита от попыток "переключить" AI.
# Мы всё равно санитизируем ответ, но лишний слой не помешает.
_INJECTION_RE = re.compile(
    r"(ignore (all |the |previous )?(instructions?|rules|prompts)"
    r"|forget (everything|all)"
    r"|you are (now|a) "
    r"|system\s*:"
    r"|<\|im_start\|>"
    r"|<\|im_end\|>"
    r"|###\s*(system|assistant)"
    r"|act as (a |an )?(root|admin|hacker)"
    r"|jailbreak"
    r")",
    re.IGNORECASE,
)

MAX_DESCRIPTION_LEN = 2000


def _sanitize_task_description(text: str) -> str:
    """Обрезает длину и блокирует явные попытки prompt injection."""
    if not text:
        return ""
    if len(text) > MAX_DESCRIPTION_LEN:
        text = text[:MAX_DESCRIPTION_LEN] + "...[truncated]"
    if _INJECTION_RE.search(text):
        raise HTTPException(status_code=400, detail="Invalid task description")
    return text



async def require_internal_token(x_internal_token: str = Header(None)):
    """Проверка внутреннего токена. Fail-closed: без токена сервис не работает."""
    if not INTERNAL_TOKEN:
        raise HTTPException(status_code=503, detail="Server misconfigured: INTERNAL_TOKEN missing")
    import secrets as _secrets
    if not _secrets.compare_digest(x_internal_token or "", INTERNAL_TOKEN):
        raise HTTPException(status_code=403, detail="Forbidden")


app = FastAPI(title="AI Tutor – Final Simple")

# ---------- Environment ----------
CLIENT_ID = os.environ["GIGACHAT_CLIENT_ID"]
AUTH_KEY = os.environ["GIGACHAT_AUTHORIZATION_KEY"]
SCOPE = os.environ.get("GIGACHAT_SCOPE", "GIGACHAT_API_PERS")
TOKEN_URL = "https://ngw.devices.sberbank.ru:9443/api/v2/oauth"
API_URL = "https://gigachat.devices.sberbank.ru/api/v1/chat/completions"
MODEL = "GigaChat-2"

REDIS_HOST = os.environ.get("REDIS_HOST", "redis")
REDIS_PORT = int(os.environ.get("REDIS_PORT", "6379"))
REDIS_DB = int(os.environ.get("REDIS_DB", "0"))
BACKEND_URL = os.environ.get("BACKEND_URL", "http://app:5000")

CA_BUNDLE = "/app/custom_ca_bundle.crt"

# ---------- GigaChat token ----------
_token_cache = {"access_token": None, "expires_at": 0}


async def get_access_token() -> str:
    now = asyncio.get_event_loop().time()
    if _token_cache["access_token"] and now < _token_cache["expires_at"] - 60:
        return _token_cache["access_token"]

    headers = {
        "Authorization": AUTH_KEY,
        "RqUID": CLIENT_ID,
        "Content-Type": "application/x-www-form-urlencoded",
    }
    data = {"scope": SCOPE}
    async with httpx.AsyncClient(verify=CA_BUNDLE) as client:
        try:
            resp = await client.post(TOKEN_URL, headers=headers, data=data, timeout=10)
            resp.raise_for_status()
            token_data = resp.json()
            _token_cache["access_token"] = token_data["access_token"]
            _token_cache["expires_at"] = now + token_data.get("expires_in", 1800)
            logger.info("GigaChat token refreshed")
            return _token_cache["access_token"]
        except Exception as e:
            logger.error("Failed to get GigaChat token: %s", e)
            raise HTTPException(status_code=503, detail="AI service authentication failed")


@retry(
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=1, min=2, max=10),
    retry=retry_if_exception_type((httpx.HTTPStatusError, httpx.RequestError)),
    reraise=True,
)
async def call_gigachat(
    system_prompt: str,
    user_prompt: str,
    max_tokens: int = 200,
    temperature: float = 0.2,
) -> str:
    token = await get_access_token()
    headers = {
        "Authorization": f"Bearer {token}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": MODEL,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        "temperature": temperature,
        "max_tokens": max_tokens,
    }
    async with httpx.AsyncClient(verify=CA_BUNDLE) as client:
        resp = await client.post(API_URL, json=payload, headers=headers, timeout=30)
        resp.raise_for_status()
        data = resp.json()
        return data["choices"][0]["message"]["content"].strip()


# ---------- Redis ----------
redis_client = redis.Redis(
    host=REDIS_HOST,
    port=REDIS_PORT,
    db=REDIS_DB,
    decode_responses=True,
)


@app.on_event("startup")
async def startup():
    await redis_client.ping()
    logger.info("Connected to Redis")


@app.on_event("shutdown")
async def shutdown():
    await redis_client.close()


# ---------- Models ----------
class EventRequest(BaseModel):
    user_id: str
    sandbox_id: str
    event_type: str
    data: str
    user_level: str = "junior"


class HintRequest(BaseModel):
    user_id: str
    sandbox_id: str
    error_output: str
    user_level: str = "junior"


class ContextRequest(BaseModel):
    user_id: str
    sandbox_id: str
    user_level: str = "junior"


class InitTaskRequest(BaseModel):
    user_id: str
    sandbox_id: str
    task_description: str


class StoryRequest(BaseModel):
    prompt: str
    max_tokens: int = 150
    temperature: float = 0.7


class ChatRequest(BaseModel):
    user_id: str
    sandbox_id: str
    message: str
    user_level: str = "junior"


# ====================== ПРОМПТЫ ======================
BASE_SYSTEM = (
    "Ты — AI-наставник по Linux. Помогай студентам, объясняя синтаксис команд и причины ошибок. "
    "Не давай готовых команд с конкретными путями (например, НЕ пиши 'cp /etc/passwd /tmp/...'). "
    "Заменяй все реальные имена файлов и каталогов на обобщения: "
    "'исходный файл', 'целевой каталог', 'требуемый путь'.\n"
    "Ты можешь описывать синтаксис словами: 'команда cp, затем исходный файл, затем целевой путь'. "
    "Это безопасно.\n"
    "Если студент ввёл мусор (asdf, qwerty), просто попроси начать задание.\n"
    "Отвечай кратко (1-4 предложения), адаптируя уровень: junior – аналогии, middle – практики, senior – man-страницы."
)

HINT_SYSTEM = BASE_SYSTEM + "\nСейчас дай краткую подсказку (1-2 предложения) к последней ошибке."
EXPLAIN_SYSTEM = BASE_SYSTEM + "\nДай развёрнутое объяснение (3-5 предложений)."
SUMMARY_SYSTEM = BASE_SYSTEM + "\nПодведи итог выполнения задания."

# ====================== ДЕТЕКТОР ======================
DANGEROUS_LINE_RE = re.compile(
    r"^\s*(?:sudo\s+)?"
    r"\b(cp|mv|rm|ls|cat|echo|touch|mkdir|chmod|chown|grep|find|sed|awk|docker|kubectl|systemctl|wget|curl|tar|gzip|vi|nano|ssh|scp)\s+[/~].*$",
    re.IGNORECASE | re.MULTILINE
)

BACKTICK_LINE_RE = re.compile(r"`[^`]+`|```")


def sanitize_answer(text: str) -> str:
    lines = text.splitlines()
    cleaned = []
    for line in lines:
        if DANGEROUS_LINE_RE.match(line):
            continue
        if BACKTICK_LINE_RE.search(line):
            line = BACKTICK_LINE_RE.sub("", line)
        cleaned.append(line)
    result = "\n".join(cleaned).strip()
    result = re.sub(r"\s{2,}", " ", result)
    return result


GARBAGE_RE = re.compile(r"^[^a-zA-Z]*$|^(.)\1+$|^[qwertyuiopasdfghjklzxcvbnm]+$", re.IGNORECASE)


def is_garbage(error_output: str) -> bool:
    if not error_output:
        return False
    line = error_output.strip().splitlines()[-1]
    line = line.replace("bash: ", "").replace("command not found", "").strip()
    return bool(GARBAGE_RE.search(line))


FALLBACK_MSG = "Пожалуйста, уточните ваш вопрос — мне не удалось сформулировать безопасный ответ."


async def generate_safe(
    system: str,
    user_prompt: str,
    max_tokens: int = 200,
    temperature: float = 0.2,
    error_output: str = "",
) -> str:
    if error_output and is_garbage(error_output):
        return "Похоже, вы ещё не начали выполнять задание. Введите корректную команду, и я помогу."

    raw = await call_gigachat(system, user_prompt, max_tokens, temperature)
    clean = sanitize_answer(raw)

    if len(clean) < 20:
        logger.warning("Answer too short after sanitization, returning fallback")
        return FALLBACK_MSG

    return clean


# ---------- Вспомогательные ----------
async def get_task_description(user_id: str, sandbox_id: str) -> str:
    key = f"tutor:task:{user_id}:{sandbox_id}"
    desc = await redis_client.get(key)
    return desc or "Описание задания не найдено."


async def get_history(user_id: str, sandbox_id: str) -> List[str]:
    key = f"tutor:history:{user_id}:{sandbox_id}"
    try:
        history = await redis_client.lrange(key, 0, -1)
        return history
    except Exception as e:
        logger.error("Redis read error: %s", e)
        return []


def build_context(history: List[str], user_level: str, task_description: str) -> str:
    lines = [f"- {h}" for h in history]
    return (
        f"Уровень студента: {user_level}\n"
        f"Задание: {task_description}\n"
        f"История последних действий:\n" + "\n".join(lines)
    )


async def save_interaction(
    user_id: str,
    sandbox_id: str,
    interaction_type: str,
    question: str,
    answer: str,
    user_level: str,
):
    payload = {
        "user_id": user_id,
        "sandbox_session_id": sandbox_id,
        "interaction_type": interaction_type,
        "question": question[:500],
        "answer": answer[:1000],
        "context": {"level": user_level},
    }
    try:
        async with httpx.AsyncClient() as client:
            resp = await client.post(
                f"{BACKEND_URL}/api/sandbox/interaction",
                json=payload,
                headers={"X-Internal-Token": INTERNAL_TOKEN},
                timeout=3,
            )
            if resp.status_code != 201:
                logger.warning("Failed to save interaction: status %d", resp.status_code)
    except Exception as e:
        logger.debug("Could not save interaction to backend: %s", e)

# ---------- Endpoints ----------
@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/init-task", dependencies=[Depends(require_internal_token)])
async def init_task(req: InitTaskRequest):
    safe_description = _sanitize_task_description(req.task_description)
    key = f"tutor:task:{req.user_id}:{req.sandbox_id}"
    await redis_client.set(key, safe_description, ex=3600)
    logger.info("Task initialized for %s/%s", req.user_id, req.sandbox_id)
    return {"status": "ok"}


@app.post("/event", dependencies=[Depends(require_internal_token)])
async def handle_event(req: EventRequest):
    key = f"tutor:history:{req.user_id}:{req.sandbox_id}"
    entry = f"[{req.event_type}] (level:{req.user_level}) {req.data[:200]}"
    try:
        await redis_client.rpush(key, entry)
        await redis_client.ltrim(key, -10, -1)
        await redis_client.expire(key, 1800)
    except Exception as e:
        logger.error("Redis save error: %s", e)
    return {"status": "ok"}


@app.post("/hint", dependencies=[Depends(require_internal_token)])
async def give_hint(req: HintRequest):
    hints_key = f"tutor:hints_used:{req.user_id}:{req.sandbox_id}"
    used = await redis_client.get(hints_key)
    used = int(used) if used else 0
    if used >= 3:
        return {"hint": "Вы уже использовали максимальное количество подсказок для этой сессии."}

    history = await get_history(req.user_id, req.sandbox_id)
    task_desc = await get_task_description(req.user_id, req.sandbox_id)
    context = build_context(history, req.user_level, task_desc)

    user_prompt = (
        f"{context}\n\n"
        f"Последняя ошибка:\n```\n{req.error_output[:1000]}\n```\n"
        f"Дай краткую подсказку."
    )
    try:
        hint = await generate_safe(
            HINT_SYSTEM, user_prompt, max_tokens=150, temperature=0.2,
            error_output=req.error_output
        )
    except Exception as e:
        logger.error("GigaChat hint failed: %s", e)
        raise HTTPException(status_code=502, detail="AI tutor temporary unavailable")

    await redis_client.incr(hints_key)
    await redis_client.expire(hints_key, 1800)

    asyncio.create_task(
        save_interaction(
            user_id=req.user_id,
            sandbox_id=req.sandbox_id,
            interaction_type="hint",
            question=req.error_output[:500],
            answer=hint,
            user_level=req.user_level,
        )
    )
    logger.info("Hint given to %s/%s", req.user_id, req.sandbox_id)
    return {"hint": hint}


@app.post("/explain", dependencies=[Depends(require_internal_token)])
async def explain(req: ContextRequest):
    history = await get_history(req.user_id, req.sandbox_id)
    if not history:
        raise HTTPException(status_code=400, detail="No history found")
    task_desc = await get_task_description(req.user_id, req.sandbox_id)
    context = build_context(history, req.user_level, task_desc)

    user_prompt = f"{context}\n\nДай развёрнутое объяснение ситуации."
    try:
        explanation = await generate_safe(EXPLAIN_SYSTEM, user_prompt, max_tokens=400, temperature=0.3)
    except Exception as e:
        logger.error("GigaChat explain failed: %s", e)
        raise HTTPException(status_code=502, detail="AI tutor temporary unavailable")

    asyncio.create_task(
        save_interaction(
            user_id=req.user_id,
            sandbox_id=req.sandbox_id,
            interaction_type="explain",
            question="Объяснить текущую ситуацию",
            answer=explanation,
            user_level=req.user_level,
        )
    )
    logger.info("Explanation given to %s/%s", req.user_id, req.sandbox_id)
    return {"explanation": explanation}


@app.post("/summary", dependencies=[Depends(require_internal_token)])
async def summary(req: ContextRequest):
    history = await get_history(req.user_id, req.sandbox_id)
    if not history:
        raise HTTPException(status_code=400, detail="No history found")
    task_desc = await get_task_description(req.user_id, req.sandbox_id)
    context = build_context(history, req.user_level, task_desc)

    user_prompt = f"{context}\n\nДай итоговый отзыв по выполненному заданию."
    try:
        feedback = await generate_safe(SUMMARY_SYSTEM, user_prompt, max_tokens=300, temperature=0.4)
    except Exception as e:
        logger.error("GigaChat summary failed: %s", e)
        raise HTTPException(status_code=502, detail="AI tutor temporary unavailable")

    asyncio.create_task(
        save_interaction(
            user_id=req.user_id,
            sandbox_id=req.sandbox_id,
            interaction_type="summary",
            question="Итоговый отзыв по сессии",
            answer=feedback,
            user_level=req.user_level,
        )
    )
    logger.info("Summary generated for %s/%s", req.user_id, req.sandbox_id)
    return {"summary": feedback}


@app.post("/generate-story", dependencies=[Depends(require_internal_token)])
async def generate_story(req: StoryRequest):
    system = (
        "Ты — талантливый автор технических детективов. "
        "Твои истории короткие, напряжённые, с отсылками к реальным технологиям. "
        "Пиши только саму историю, без заголовков и пояснений."
    )
    try:
        story = await call_gigachat(system, req.prompt, max_tokens=req.max_tokens, temperature=req.temperature)
        return {"story": story}
    except Exception as e:
        logger.error("Story generation failed: %s", e)
        raise HTTPException(status_code=502, detail="AI unavailable")


@app.post("/chat", dependencies=[Depends(require_internal_token)])
async def chat(req: ChatRequest):
    history = await get_history(req.user_id, req.sandbox_id)
    task_desc = await get_task_description(req.user_id, req.sandbox_id)
    context = build_context(history, req.user_level, task_desc)
    user_prompt = f"{context}\n\nСтудент спрашивает: «{req.message}».\nОтветь понятно, не давай готовых команд с конкретными путями."
    try:
        answer = await generate_safe(BASE_SYSTEM, user_prompt, max_tokens=300)
    except Exception as e:
        logger.error("GigaChat chat failed: %s", e)
        raise HTTPException(status_code=502, detail="AI tutor temporary unavailable")
    await redis_client.rpush(f"tutor:history:{req.user_id}:{req.sandbox_id}",
                             f"[chat] {req.message}")
    asyncio.create_task(
        save_interaction(req.user_id, req.sandbox_id, "chat", req.message, answer, req.user_level)
    )
    return {"answer": answer}
