import asyncio
from app.modules.ai_service import AIService

async def test_ollama():
    ai = AIService()
    print(f"Testing connection to Ollama at {ai.api_url}...")
    
    try:
        # Test with a simple prompt
        prompt = "Hello! Please reply with a short sentence saying you are working."
        print(f"Sending prompt to model '{ai.text_model}': {prompt}")
        
        response = await ai._call_ollama(ai.text_model, prompt)
        
        print("\n--- Response Received ---")
        print(response)
        print("-------------------------")
        print("\nSuccess! AI is working.")
        
    except Exception as e:
        print("\n--- Error Occurred ---")
        print(f"Failed to connect or get response: {e}")

if __name__ == "__main__":
    asyncio.run(test_ollama())
