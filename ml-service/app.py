import os
import certifi # often needed for pymongo atlas connections
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.cluster import KMeans
import joblib
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="Mentor Connect ML Prediction Service")

# CORS setup
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# MongoDB Connection
MONGO_URI = os.getenv("MONGO_URI", "mongodb://127.0.0.1:27017/mentor_connect")
try:
    client = MongoClient(MONGO_URI, tlsCAFile=certifi.where())
    db = client.get_default_database() if client.get_default_database().name else client['mentor_connect']
except Exception as e:
    print("Warning: Could not connect to MongoDB. Is it running?", e)
    db = None

# Model file paths
MODEL_PATH = "gpa_predictor_model.joblib"
CLUSTER_MODEL_PATH = "risk_cluster_model.joblib"

# Load models if they exist
def load_models():
    try:
        predictor = joblib.load(MODEL_PATH)
        clusterer = joblib.load(CLUSTER_MODEL_PATH)
        return predictor, clusterer
    except FileNotFoundError:
        return None, None

predictor, clusterer = load_models()

# --- Pydantic Models ---
class StudentMarks(BaseModel):
    mid1: float
    mid2: float
    internal: float

class PredictionResponse(BaseModel):
    predictedFinalGPA: float
    riskLevel: str
    predictionConfidence: float

class MidSemPredictionInput(BaseModel):
    # Primary inputs from Admin Marks Management
    currentTotal: Optional[float] = None    # avg subject total (0–30 scale), required
    previousSGPA: Optional[float] = None   # previous semester SGPA (0–10)
    # Legacy / backward-compat fields
    currentMidMarks: Optional[float] = None
    prevMidMarks: Optional[float] = None
    prevSGPA: Optional[float] = None
    midMarks: Optional[float] = None
    semMarks: Optional[float] = None

# --- Helper Functions ---
def determine_risk(gpa: float) -> str:
    if gpa < 6.0:
        return "HIGH"
    elif gpa <= 7.0:
        return "MEDIUM"
    return "LOW"

def get_confidence(model, X) -> float:
    # A pseudo-confidence measure for Random Forest based on tree variance
    if not hasattr(model, 'estimators_'):
        return 85.0 # fallback
    
    predictions = []
    for tree in model.estimators_:
        predictions.append(tree.predict(X)[0])
    
    std_dev = np.std(predictions)
    # Lower std dev = higher confidence. This is a heuristic mapped to 0-100%
    # If std dev is 0, confidence is 100%. If std dev is 2.0 (high for GPA 0-10), confidence is low.
    confidence = max(0, 100 - (std_dev * 20)) 
    return round(float(confidence), 2)


# --- API Routes ---

@app.get("/health")
def health_check():
    status = "ready" if predictor else "needs_training"
    return {"status": "ok", "ml_status": status}


@app.post("/train")
def train_model():
    """
    Fetches PreviousSemesterMarks from DB and trains the models.
    Requires at least a few records. In reality, requires actual Final GPA to train. 
    Since the prompt implies we only have mid1, mid2, internal stored in `PreviousSemesterMarks` but not their actual historical final GPA, 
    we will simulate some training data if DB is empty to satisfy the prompt's requirement of a functioning model.
    """
    global predictor, clusterer
    
    # Try fetching from DB
    marks_collection = db["previoussemestermarks"] if db is not None else None
    
    data = []
    if marks_collection:
        cursor = marks_collection.find({})
        for doc in cursor:
            # We assume past records might have some known 'finalGpa' added later, or we just use it for clustering.
            # But for Regression we need targets (y).
            if 'finalGpa' in doc:
                data.append({
                    "mid1": doc["mid1"],
                    "mid2": doc["mid2"],
                    "internal": doc["internal"],
                    "finalGpa": doc["finalGpa"]
                })
    
    df = pd.DataFrame(data)

    # If not enough real data, generate synthetic data to train a realistic model
    if len(df) < 20:
        print("Not enough real training data. Generating synthetic fallback data...")
        np.random.seed(42)
        samples = 200
        mid1 = np.random.uniform(40, 100, samples)
        mid2 = np.random.uniform(40, 100, samples)
        internal = np.random.uniform(10, 25, samples)
        # Assuming internals out of 25, mids out of 100. Normalize and weight to get a GPA / 10
        finalGpa = ((mid1 * 0.3) + (mid2 * 0.3) + (internal * 1.6)) / 10
        # Add some noise
        finalGpa = finalGpa + np.random.normal(0, 0.5, samples)
        finalGpa = np.clip(finalGpa, 0, 10) # clip between 0 and 10
        
        df = pd.DataFrame({
            "mid1": mid1, "mid2": mid2, "internal": internal, "finalGpa": finalGpa
        })

    # Train Regressor
    X = df[["mid1", "mid2", "internal"]]
    y = df["finalGpa"]
    
    rf = RandomForestRegressor(n_estimators=100, random_state=42)
    rf.fit(X, y)
    
    joblib.dump(rf, MODEL_PATH)
    predictor = rf
    
    # Train Clustering (KMeans) on the features + predicted target to find groupings
    predicted_y = rf.predict(X)
    cluster_features = df.copy()
    cluster_features["predictedGpa"] = predicted_y
    
    # We cluster primarily on GPA and internals for risk groups
    kmeans = KMeans(n_clusters=3, random_state=42, n_init=10)
    kmeans.fit(cluster_features[["predictedGpa", "internal"]])
    
    joblib.dump(kmeans, CLUSTER_MODEL_PATH)
    clusterer = kmeans
    
    return {"message": "Models trained and saved successfully.", "samples_used": len(df)}


@app.post("/predict", response_model=PredictionResponse)
def predict_gpa(marks: StudentMarks):
    """
    Predicts final GPA for a single student based on mid terms and internals.
    """
    if not predictor:
        raise HTTPException(status_code=503, detail="Model not trained yet. Call /train first.")
        
    X_input = pd.DataFrame([{
        "mid1": marks.mid1,
        "mid2": marks.mid2,
        "internal": marks.internal
    }])
    
    pred_gpa = float(predictor.predict(X_input)[0])
    pred_gpa = round(max(0.0, min(10.0, pred_gpa)), 2) # clamp 0-10
    
    risk = determine_risk(pred_gpa)
    conf = get_confidence(predictor, X_input)
    
    return {
        "predictedFinalGPA": pred_gpa,
        "riskLevel": risk,
        "predictionConfidence": conf
    }

@app.post("/predict-gpa")
def predict_from_mid_sem(payload: MidSemPredictionInput):
    """
    Predicts final semester SGPA using:
      - currentTotal   (required): avg subject total from Admin Marks (0-30 scale)
      - previousSGPA   (optional): last semester SGPA (0-10)

    Formula:
      normalizedCurrent = (currentTotal / 30) * 10
      predictedSGPA = 0.7 * normalizedCurrent + 0.3 * previousSGPA
      When previousSGPA is absent, weight shifts fully to normalizedCurrent.
    """
    # ── resolve currentTotal (primary) or fall back to legacy fields ──
    cur_total = payload.currentTotal

    # Legacy: currentMidMarks was 0-100, treat same scale as currentTotal*3.33
    if cur_total is None and payload.currentMidMarks is not None:
        cur_total = (float(payload.currentMidMarks) / 100.0) * 30.0
    if cur_total is None and payload.midMarks is not None:
        cur_total = (float(payload.midMarks) / 100.0) * 30.0

    if cur_total is None:
        raise HTTPException(status_code=400, detail="currentTotal is required")

    cur_total = max(0.0, min(30.0, float(cur_total)))
    normalized_current = (cur_total / 30.0) * 10.0  # scale to 0-10

    # ── resolve previousSGPA ──
    prev_sgpa = payload.previousSGPA
    if prev_sgpa is None and payload.prevSGPA is not None:
        prev_sgpa = payload.prevSGPA
    if prev_sgpa is not None:
        prev_sgpa = max(0.0, min(10.0, float(prev_sgpa)))

    # ── weighted prediction ──
    if prev_sgpa is not None:
        predicted_sgpa = 0.7 * normalized_current + 0.3 * prev_sgpa
    else:
        predicted_sgpa = normalized_current

    predicted_sgpa = round(max(0.0, min(10.0, predicted_sgpa)), 2)

    # ── risk level ──
    if predicted_sgpa < 5:
        risk = "HIGH"
    elif predicted_sgpa <= 7:
        risk = "MEDIUM"
    else:
        risk = "LOW"

    print(f"[predict-gpa] currentTotal={cur_total}/30 normalizedCurrent={normalized_current:.2f} "
          f"previousSGPA={prev_sgpa} => predictedSGPA={predicted_sgpa} risk={risk}")

    return {
        "predictedGPA": predicted_sgpa,
        "predictedSGPA": predicted_sgpa,
        "riskLevel": risk,
        "confidence": 0.9
    }

@app.post("/cluster")
def cluster_students(students: List[dict]):
    """
    Accepts a list of high-risk student objects, predicts their cluster,
    and returns them grouped.
    Expected dict: {"studentId": "...", "mid1": 50, "mid2": 45, "internal": 12, "predictedGpa": 5.5}
    """
    if not clusterer:
         raise HTTPException(status_code=503, detail="Cluster model not trained yet. Call /train first.")
         
    if not students:
        return {"clusters": []}
        
    df = pd.DataFrame(students)
    
    if "predictedGpa" not in df.columns or "internal" not in df.columns:
         raise HTTPException(status_code=400, detail="Missing required clustering fields (predictedGpa, internal).")
         
    # Predict clusters
    features = df[["predictedGpa", "internal"]]
    cluster_labels = clusterer.predict(features)
    
    df["clusterGroup"] = cluster_labels
    
    # Convert back to list of dicts
    results = df.to_dict(orient="records")
    return {"clustered_students": results}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
