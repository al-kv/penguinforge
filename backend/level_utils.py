LEVEL_MAP = {
    'junior': 'beginner',
    'middle': 'intermediate',
    'senior': 'advanced',
}

REVERSE_LEVEL_MAP = {v: k for k, v in LEVEL_MAP.items()}

def to_difficulty(level: str) -> str:
    return LEVEL_MAP.get(level, level)

def to_user_level(difficulty: str) -> str:
    return REVERSE_LEVEL_MAP.get(difficulty, difficulty)
