from transformers import pipeline

# Load model globally for better performance
# Using model: distilbert-base-uncased-finetuned-sst-2-english
classifier = pipeline(
    "sentiment-analysis", 
    model="distilbert-base-uncased-finetuned-sst-2-english"
)

def analyze_sentiment(text):
    """
    Analyzes the sentiment of the input text using DistilBERT.
    Returns:
        dict: {
            "text": text,
            "sentiment": label,
            "confidence": score
        }
    """
    if not text or not text.strip():
        return {
            "text": text,
            "sentiment": "NEUTRAL",
            "confidence": 0.0
        }

    # Perform analysis
    result = classifier(text)[0]
    
    return {
        "text": text,
        "sentiment": result["label"],
        "confidence": round(result["score"], 4)
    }
