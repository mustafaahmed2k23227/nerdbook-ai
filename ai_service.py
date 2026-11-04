import os
from openai import AsyncOpenAI
from dotenv import load_dotenv

load_dotenv()

client = AsyncOpenAI(
    api_key=os.getenv("GROQ_API_KEY"),
    base_url="https://api.groq.com/openai/v1",
)

MODEL_NAME = "openai/gpt-oss-120b"


async def generate_summary(text: str) -> str:
    """
    Summarize extracted PDF text using Groq GPT OSS 120B.
    Truncate aggressively because free tier has 8K tokens/minute.
    """
    truncated = text[:12000]  # ~3K tokens, leaves room for response

    prompt = f"""You are a study assistant. Summarize the following study material
in clear, simple language suitable for a university student.

Focus on:
- The main topic and purpose
- Key concepts and definitions
- Important facts or formulas


Keep the summary under 250 words. Use bullet points for key concepts.

Study material:
{truncated}
"""

    response = await client.chat.completions.create(
        model=MODEL_NAME,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.3,
    )
    return response.choices[0].message.content

async def generate_explanation(text: str, language: str) -> str:
    """
    Explain PDF content in English or Urdu.
    language: 'en' or 'ur'
    """
    truncated = text[:10000]  # smaller than summary to stay under free-tier limits

    if language == "ur":
        prompt = f"""آپ ایک مطالعاتی معاون ہیں۔ درج ذیل مواد کو آسان اردو میں سمجھائیں۔

اہم نکات:
- موضوع کیا ہے
- کلیدی تصورات کی وضاحت
- آسان مثالوں کے ساتھ
- مارک ڈاؤن ٹیبلز (جیسے |---|) کا استعمال نہ کریں۔
- بولڈ ٹیکسٹ کے لیے ستارے (*) استعمال نہ کریں۔
- صرف صاف پیراگراف اور سادہ بلٹ پوائنٹس استعمال کریں۔
وضاحت 300 الفاظ سے کم رکھیں۔

مطالعاتی مواد:
{truncated}
"""
    else:
        prompt = f"""You are a study assistant. Explain the following study material
in simple English for a university student.

Focus on:
- What the topic is about
- Clear explanation of key concepts
- Simple examples where helpful
- Do NOT use markdown tables (like |---|---|).
- Do NOT use asterisks (*) for bold text.
- Use only clear paragraphs and simple bullet points.

Keep the explanation under 300 words.

Study material:
{truncated}
"""

    response = await client.chat.completions.create(
        model=MODEL_NAME,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.3,
    )
    return response.choices[0].message.content


async def generate_chat_response(context: str, question: str) -> str:
    """
    Answer a question based strictly on the provided context.
    """
    prompt = f"""You are a helpful study assistant. Answer the user's question using ONLY the provided context from their study material.

If the answer is not contained in the context, say exactly: "I cannot find the answer in the provided document."

Context:
{context}

Question:
{question}
"""

    response = await client.chat.completions.create(
        model=MODEL_NAME,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.1, # Low temperature for factual answers
    )
    return response.choices[0].message.content



import json

async def generate_quiz(text: str, num_questions: int, difficulty: str) -> list[dict]:
    """
    Generate MCQs from the text. Returns a parsed JSON list.
    """
    truncated = text[:10000]

    prompt = f"""You are an expert examiner. Based on the study material below, generate exactly {num_questions} multiple-choice questions.

Difficulty: {difficulty}
Return ONLY a valid JSON array. Do not include markdown formatting like ```json or any other text.

The JSON must follow this exact structure:
[
  {{
    "question": "The question text?",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correct_option_index": 0,
    "topic": "A short 2-3 word topic name"
  }}
]

Study material:
{truncated}
"""

    response = await client.chat.completions.create(
        model=MODEL_NAME,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.3,
        response_format={"type": "json_object"}, # Forces Groq to output valid JSON
    )
    
    content = response.choices[0].message.content
    
    # Parse the JSON
    data = json.loads(content)
    if isinstance(data, dict):
        for val in data.values():
            if isinstance(val, list):
                data = val
                break
                
    # SAFETY CHECK: Ensure it's a list of dictionaries
    if not isinstance(data, list) or not all(isinstance(q, dict) for q in data):
        print(f"AI returned invalid format: {data}")
        return [] # Return empty list so the endpoint throws a clean error

    return data


async def generate_study_plan(weak_topics: list[str], hours_per_day: int, deadline: str, today: str) -> list[dict]:
    """
    Generate a day-by-day study schedule using AI.
    """
    topics_str = ", ".join(weak_topics)

    prompt = f"""You are an academic study planner.
The student needs to study the following weak topics before their deadline: {topics_str}.
They have {hours_per_day} hours available to study per day.
Today's date is {today}. The deadline is {deadline}.

Create a day-by-day study schedule that distributes the topics across the days, leading up to the deadline. 
Do not schedule more than the available hours per day.

Return ONLY a valid JSON array of objects. Do not include markdown formatting or extra text.
Format exactly like this:
[
  {{
    "date": "YYYY-MM-DD",
    "topics_to_study": ["Topic 1", "Topic 2"],
    "hours_allocated": 2,
    "advice": "A short tip on how to study these topics effectively."
  }}
]
"""

    response = await client.chat.completions.create(
        model=MODEL_NAME,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.3,
        # We force Groq to output a JSON object to prevent markdown blockquotes
        response_format={"type": "json_object"},
    )

    content = response.choices[0].message.content
    
    try:
        data = json.loads(content)
        
        # Scenario 1: It returned a raw list (perfect!)
        if isinstance(data, list):
            return data
            
        # Scenario 2: It returned a dictionary (e.g., {"schedule": [...]})
        if isinstance(data, dict):
            for key, val in data.items():
                if isinstance(val, list):
                    return val
                    
    except json.JSONDecodeError:
        print(f"Failed to decode JSON from AI: {content}")
        
    # Scenario 3: It failed entirely
    print(f"AI returned unexpected format: {content}")
    return []