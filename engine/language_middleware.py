from typing import Optional

SUPPORTED_LANGUAGES = {
    "en": "English",
    "hi": "Hindi (write in Devanagari script)",
    "hinglish": "Hinglish (Hindi-English mix, write in Roman script)",
    "te": "Telugu (write in Telugu script)",
    "ta": "Tamil (write in Tamil script)",
    "bn": "Bengali (write in Bengali script)",
    "mr": "Marathi (write in Devanagari script)",
    "gu": "Gujarati (write in Gujarati script)",
    "kn": "Kannada (write in Kannada script)",
    "pa": "Punjabi (write in Gurmukhi script)",
    "ml": "Malayalam (write in Malayalam script)",
    "or": "Odia (write in Odia script)",
}

_LANGUAGE_BLOCK_TEMPLATE = """
MANDATORY LANGUAGE REQUIREMENT
ALL text values in your response MUST be written in: {lang_name}

This applies to:
  - Recipe names (use local language names where they exist)
  - Ingredient names (use regional names)
  - Cooking step instructions
  - Health notes, clinical warnings, tips
  - Motivation messages, notes
  - Keys in JSON response: REMAIN IN ENGLISH
  - Numbers and quantities: REMAIN AS DIGITS
"""


def inject_language(prompt: str, language_code: str = "en") -> str:
    if language_code == "en" or language_code not in SUPPORTED_LANGUAGES:
        return prompt

    lang_name = SUPPORTED_LANGUAGES[language_code]
    block = _LANGUAGE_BLOCK_TEMPLATE.format(lang_name=lang_name)
    return prompt + "\n" + block


def detect_language_from_text(text: str) -> str:
    if not text:
        return "en"

    devanagari = sum(1 for c in text if "\u0900" <= c <= "\u097F")
    telugu = sum(1 for c in text if "\u0C00" <= c <= "\u0C7F")
    tamil = sum(1 for c in text if "\u0B80" <= c <= "\u0BFF")
    bengali = sum(1 for c in text if "\u0980" <= c <= "\u09FF")
    gujarati = sum(1 for c in text if "\u0A80" <= c <= "\u0AFF")
    kannada = sum(1 for c in text if "\u0C80" <= c <= "\u0CFF")
    gurmukhi = sum(1 for c in text if "\u0A00" <= c <= "\u0A7F")
    malayalam = sum(1 for c in text if "\u0D00" <= c <= "\u0D7F")
    odia = sum(1 for c in text if "\u0B00" <= c <= "\u0B7F")

    scores = {
        "hi": devanagari,
        "te": telugu,
        "ta": tamil,
        "bn": bengali,
        "gu": gujarati,
        "kn": kannada,
        "pa": gurmukhi,
        "ml": malayalam,
        "or": odia,
    }

    max_lang = max(scores, key=scores.get)
    if scores[max_lang] > 3:
        return max_lang

    hinglish_words = ["hai", "kya", "nahi", "mein", "aur", "ka", "ki", "ke", "ko", "se", "hoon", "tha"]
    words = text.lower().split()
    hinglish_count = sum(1 for w in words if w in hinglish_words)
    if hinglish_count >= 2:
        return "hinglish"

    return "en"
