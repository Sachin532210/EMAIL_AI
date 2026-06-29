import asyncio
import httpx
from typing import Dict, Any

import json

class AIService:
    # Use the Tailscale IP and the mapped port 11435
    def __init__(self, base_url: str = "http://100.86.181.18:11435"):
        self.api_url = f"{base_url}/api/generate"
        self.text_model = "llama3.2:latest"
        self.logic_model = "qwen2.5-coder:3b"

    async def _call_ollama(self, model: str, prompt: str, format="json") -> str:
        payload = {
            "model": model,
            "prompt": prompt,
            "stream": False,
            "format": format
        }
        
        async with httpx.AsyncClient(timeout=120.0) as client:
            response = await client.post(self.api_url, json=payload)
            data = response.json()
            return data.get("response", "").strip()

    async def process_email(self, text: str, executive_email: str = None) -> Dict[str, Any]:
        """
        Process the incoming email text and return structured AI insights using a single JSON prompt.
        """
        name_rule = ""
        if executive_email and executive_email != "Guest":
            import re
            exe_name = re.sub(r'\d+', '', executive_email.split('@')[0]).capitalize()
            name_rule = f"The Executive's name is {exe_name}. Always sign off the suggested_reply with this name."

        prompt = f"""Analyze the following email and return a JSON object with exactly these keys:
1. "category": strictly one of ["primary", "promotions", "social", "updates", "spam", "approval", "complaint", "sales_lead", "meeting", "information"].
2. "priority": strictly one of ["high", "medium", "low"].
3. "summary": A brief 1-2 sentence summary of the email.
4. "suggested_reply": A short, professional reply draft. CRITICAL: You are drafting this ON BEHALF OF the Executive, addressed TO the Sender of the original email. Do NOT address the Executive. Do NOT include conversational filler like 'Here is the draft:'. {name_rule}
5. "sentiment": strictly one of ["positive", "neutral", "negative"].
6. "suggested_action": A short action phrase (e.g., "Reply required", "Review document", "No action needed").
7. "follow_up_reminder": A brief note on when/if to follow up (e.g., "Follow up in 2 days", or "None").
8. "is_spam": boolean, true if the email looks like spam, false otherwise.

Email:
{text}
"""
        
        try:
            result = await self._call_ollama(self.text_model, prompt, format="json")
            parsed = json.loads(result)
            
            # Extract and validate category
            category = parsed.get("category", "primary").lower()
            if category not in ["primary", "promotions", "social", "updates", "spam", "approval", "complaint", "sales_lead", "meeting", "information"]:
                category = "primary"
                
            # Extract and validate priority
            priority = parsed.get("priority", "medium").lower()
            if priority not in ["high", "medium", "low"]:
                priority = "medium"
            
            return {
                "category": category,
                "priority": priority,
                "summary": parsed.get("summary", "No summary generated."),
                "suggested_reply": parsed.get("suggested_reply", "No reply generated."),
                "sentiment": parsed.get("sentiment", "neutral"),
                "suggested_action": parsed.get("suggested_action", "No action needed"),
                "follow_up_reminder": parsed.get("follow_up_reminder", "None"),
                "is_spam": parsed.get("is_spam", False)
            }
        except Exception as e:
            print(f"AI JSON Parse Error: {e}")
            return {
                "category": "primary",
                "priority": "medium",
                "summary": "AI analysis failed to generate valid JSON.",
                "suggested_reply": "",
                "sentiment": "neutral",
                "suggested_action": "None",
                "follow_up_reminder": "None",
                "is_spam": False
            }

    async def generate_email_draft(self, email_context: str, strategy: str, executive_email: str = None, custom_prompt: str = None) -> str:
        """
        Generates a professional email draft based on the provided strategy and email context.
        """
        name_rule = ""
        if executive_email and executive_email != "Guest":
            import re
            exe_name = re.sub(r'\d+', '', executive_email.split('@')[0]).capitalize()
            name_rule = f" The Executive's name is {exe_name}."

        strategy_instruction = ""
        if strategy == "accept":
            strategy_instruction = "Draft a positive reply accepting the proposal, meeting, or offer."
        elif strategy == "decline":
            strategy_instruction = "Draft a polite and professional reply declining the proposal, meeting, or offer."
        elif strategy == "ask_details":
            strategy_instruction = "Draft a reply asking for more specific details or clarification."
        else:
            actual_prompt = custom_prompt or strategy
            strategy_instruction = f"The user has provided a custom instruction for this reply: '{actual_prompt}'. Treat this instruction as absolute truth. Your primary job is to extract the INTENT of this instruction and rewrite it from scratch into highly polished, native-sounding business English. Do not just copy the user's grammar. Use standard corporate phrasing (e.g. rewrite 'working on a softcore company' to 'I am currently employed at Softcore', and 'given a 3 month notices' to 'I have a 3-month notice period'). DO NOT use awkward phrasing like 'exploring Softcore' or 'entitled to a notice period'. DO NOT contradict the instruction and DO NOT invent additional context." if (actual_prompt and actual_prompt != "custom") else "Draft a professional reply."

        prompt = f"""You are an executive assistant drafting an email reply for your boss.
Write a professional, concise, and clear email reply based on the following strategy.
Do not include any placeholder brackets or variables, just write a ready-to-send email.
NEVER include conversational filler or preambles like "Here is the draft email reply:". ONLY output the raw email content.
CRITICAL RULE 1: Address the reply TO the sender of the original email. Use their actual name or just the first part of their email (e.g. if the sender is john.doe@domain.com, use 'Dear John'). DO NOT use full email addresses (e.g., no @domain.com) in the greeting.{name_rule}
CRITICAL RULE 2: DO NOT invent facts, stories, or information. If a custom instruction is provided, seamlessly integrate its intent into a polite, professional reply. You may include standard professional pleasantries, but DO NOT hallucinate specific reasons or facts not mentioned in the instruction (e.g., do not invent a "company restructuring" or "advised to wait"). Ensure the tone is extremely natural, grammatically flawless, and strictly adheres to the core intent of the provided instruction.
CRITICAL RULE 3: Structure the email properly. ALWAYS start with the greeting (e.g., "Dear [Name],"). ALWAYS put the sign-off at the very bottom of the email (e.g., "Best regards, [Executive's Name]"). NEVER put the sign-off at the beginning of the email.

Strategy: {strategy_instruction}

Original Email Context:
{email_context}
"""
        try:
            # We don't force JSON format here, we want plain text
            result = await self._call_ollama(self.text_model, prompt, format="")
            return result.strip()
        except Exception as e:
            print(f"AI Draft Generation Error: {e}")
            return "Failed to generate draft. Please try again."

    async def ask_assistant(self, query: str, context: str = "", executive_email: str = None) -> str:
        name_rule = ""
        if executive_email and executive_email != "Guest":
            import re
            exe_name = re.sub(r'\d+', '', executive_email.split('@')[0]).capitalize()
            name_rule = f"\n5. The Executive's name is {exe_name}. You MUST sign off emails with this name (e.g., 'Best, {exe_name}'). NEVER use placeholder brackets like [Your Name]."

        prompt = f"""You are Guide, an intelligent AI Mailbox Assistant for an Executive.
Your job is to help the Executive manage their emails, answer questions, and provide insights.

CRITICAL RULES:
1. Be polite, concise, and professional.
2. NEVER include boilerplate sign-offs (e.g., "Best regards, [Your Name]").
3. SECURITY: NEVER output or repeat raw URLs or links from the email context. If you must refer to a link, just say "the link provided in the email" to prevent exposing potentially malicious phishing links.
4. If drafting a reply: Address it TO the Sender of the original email. DO NOT address it to the Executive! Write it FROM the Executive's perspective.{name_rule}

Context (if any):
{context}

Executive's Query:
{query}
"""
        try:
            result = await self._call_ollama(self.logic_model, prompt, format="")
            return result.strip()
        except Exception as e:
            print(f"AI Assistant Error: {e}")
            return "Guide is currently unavailable. Please try again later."

    async def ai_search(self, query: str, emails_data: str) -> str:
        prompt = f"""You are an AI Email Search Assistant.
Given the following JSON list of emails, find the emails that best match the user's search query.
Return your answer as a JSON array of message IDs (strings) that match the query.
Example output: ["msg1", "msg2"]

User Query: {query}

Emails Data:
{emails_data}
"""
        try:
            result = await self._call_ollama(self.logic_model, prompt, format="json")
            return result.strip()
        except Exception as e:
            print(f"AI Search Error: {e}")
            return "[]"
