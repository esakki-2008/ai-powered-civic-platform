import re
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics.pairwise import cosine_similarity

TRAINING_DATA = {
    "Roads": ["large potholes on road", "damaged road needs repair", "broken road surface", "cracks and holes on street", "broken footpath"],
    "Water Supply": ["no water supply", "dirty drinking water", "water pipeline leaking", "low water pressure", "irregular water supply"],
    "Waste Management": ["garbage not collected", "waste overflowing from bin", "garbage dumped on street", "bad smell from waste"],
    "Streetlights": ["streetlight not working", "road dark at night", "broken street lamp", "no lights on public road"],
    "Drainage": ["drain is blocked", "sewage water overflowing", "waterlogging due to drainage", "open drainage problem"],
    "Traffic": ["heavy traffic congestion", "traffic signal not working", "vehicles blocking road", "traffic jam near junction"],
    "Other": ["public park needs maintenance", "noise problem", "damaged public property", "stray animals causing problems"],
}

texts, labels = [], []
for category, examples in TRAINING_DATA.items():
    texts.extend(examples)
    labels.extend([category] * len(examples))

VECTORIZER = TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True)
CLASSIFIER = LogisticRegression(max_iter=1000, class_weight="balanced", random_state=42)
CLASSIFIER.fit(VECTORIZER.fit_transform(texts), labels)

def classify_issue(title, description):
    # High-signal civic terms take precedence over a tiny demo-trained model.
    # This prevents obvious reports (e.g. potholes) being mislabeled as traffic.
    text = f"{title} {description}".lower()
    keyword_rules = [
        ("Water Supply", r"\\b(water supply|no water|water pressure|drinking water|water pipeline|tap water)\\b"),
        ("Waste Management", r"\\b(garbage|rubbish|waste collection|dustbin|litter|dumped waste)\\b"),
        ("Streetlights", r"\\b(street ?lights?|street lamps?|streetlight|dark road|no lights)\\b"),
        ("Drainage", r"\\b(drain(age)?|sewage|waterlogging|water logging|blocked sewer)\\b"),
        ("Roads", r"\\b(potholes?|road surface|damaged road|broken road|footpath|road cracks?)\\b"),
        ("Traffic", r"\\b(traffic jam|traffic congestion|signal not working|traffic signal|vehicles blocking)\\b"),
    ]
    for category, pattern in keyword_rules:
        if re.search(pattern, text):
            return {"category": category, "confidence": 0.85, "method": "keyword-assisted"}
    features = VECTORIZER.transform([f"{title}. {description}"])
    probabilities = CLASSIFIER.predict_proba(features)[0]
    index = probabilities.argmax()
    return {"category": CLASSIFIER.classes_[index], "confidence": round(float(probabilities[index]), 4), "method": "tfidf-logistic-regression"}

def calculate_priority(title, description):
    text = f"{title} {description}".lower()
    high = ["accident", "injury", "dangerous", "emergency", "contaminated", "sewage", "overflowing", "fire", "collapse", "electric shock"]
    medium = ["blocked", "leaking", "broken", "damaged", "overflow", "waterlogging", "dark", "traffic"]
    score = 20
    if any(word in text for word in high):
        score += 55
    if any(word in text for word in medium):
        score += 20
    if len(description.strip()) > 200:
        score += 5
    score = min(score, 100)
    level = "High" if score >= 70 else "Medium" if score >= 40 else "Low"
    return {"score": score, "level": level}

def find_duplicate(title, description, issues):
    candidates = [item for item in issues if item.title and item.description]
    if not candidates:
        return {"issue_id": None, "similarity": None}
    documents = [f"{title} {description}"] + [f"{item.title} {item.description}" for item in candidates]
    vectorizer = TfidfVectorizer(ngram_range=(1, 2), stop_words="english")
    matrix = vectorizer.fit_transform(documents)
    similarities = cosine_similarity(matrix[0:1], matrix[1:])[0]
    index = int(similarities.argmax())
    score = float(similarities[index])
    if score >= 0.65:
        return {"issue_id": candidates[index].id, "similarity": round(score, 4)}
    return {"issue_id": None, "similarity": None}

def create_summary(title, description):
    clean = re.sub(r"\s+", " ", description).strip()
    if len(clean) > 220:
        clean = clean[:217].rsplit(" ", 1)[0] + "..."
    return f"{title.strip()}: {clean}"
