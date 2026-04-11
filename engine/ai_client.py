import os
from google import genai
from google.genai import types

client = genai.Client(api_key=os.environ.get("GEMINI_API_KEY", ""))

MODEL_NAME = "gemini-2.5-flash"


def generate_text(prompt, max_tokens=1000, system_prompt=None, messages=None, enable_search=False):
    config = types.GenerateContentConfig(
        max_output_tokens=max_tokens,
        thinking_config=types.ThinkingConfig(thinking_budget=0),
    )
    if system_prompt:
        config.system_instruction = system_prompt
    if enable_search:
        config.tools = [types.Tool(google_search=types.GoogleSearch())]

    if messages:
        contents = []
        for msg in messages:
            role = "user" if msg["role"] == "user" else "model"
            contents.append(types.Content(role=role, parts=[types.Part.from_text(text=msg["content"])]))

        response = client.models.generate_content(
            model=MODEL_NAME,
            contents=contents,
            config=config,
        )
    else:
        response = client.models.generate_content(
            model=MODEL_NAME,
            contents=prompt,
            config=config,
        )

    return response.text.strip()


def generate_with_image(prompt, image_b64, mime_type, max_tokens=1500, system_prompt=None):
    import base64

    config = types.GenerateContentConfig(
        max_output_tokens=max_tokens,
        thinking_config=types.ThinkingConfig(thinking_budget=0),
    )
    if system_prompt:
        config.system_instruction = system_prompt

    image_bytes = base64.b64decode(image_b64)
    image_part = types.Part.from_bytes(data=image_bytes, mime_type=mime_type)
    text_part = types.Part.from_text(text=prompt)

    response = client.models.generate_content(
        model=MODEL_NAME,
        contents=[image_part, text_part],
        config=config,
    )
    return response.text.strip()
