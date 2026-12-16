import math
import heapq
import numpy as np
from sklearn.ensemble import RandomForestClassifier, RandomForestRegressor

_MODELS = {}

def ensure_models():
    if _MODELS:
        return _MODELS
    rng = np.random.default_rng(42)

    # 1. Flight Hazard Classifier (12 features -> 4 classes: 0 No Hazard, 1 Turbulence, 2 Stress, 3 Critical)
    n = 900
    dur = rng.uniform(30, 480, n)
    temp = rng.uniform(-5, 48, n)
    wind = rng.uniform(0, 95, n)
    precip = rng.uniform(0, 85, n)
    age = rng.uniform(1, 28, n)
    maint = rng.uniform(1, 10, n)
    p_exp = rng.uniform(1, 35, n)
    fatigue = rng.uniform(1, 10, n)
    fuel = rng.uniform(60, 450, n)
    land = rng.uniform(-900, -100, n)
    p_rat = rng.integers(0, 3, n)
    a_rat = rng.integers(0, 3, n)
    Xh = np.column_stack([dur, temp, wind, precip, age, maint, p_exp, fatigue, fuel, land, p_rat, a_rat])
    yh = np.zeros(n, dtype=int)
    for i in range(n):
        risk = 0
        if wind[i] > 60 or precip[i] > 45: risk += 2
        if fatigue[i] > 7.5 or maint[i] < 4.0 or land[i] < -700: risk += 2
        if p_rat[i] == 0 or a_rat[i] == 0 or age[i] > 22: risk += 1
        if risk >= 4: yh[i] = 3
        elif fatigue[i] > 6.5 or maint[i] < 5.0: yh[i] = 2
        elif wind[i] > 45 or precip[i] > 25: yh[i] = 1
        else: yh[i] = 0
    clf_h = RandomForestClassifier(n_estimators=40, max_depth=8, random_state=42).fit(Xh, yh)

    # 2. Predictive Maintenance Regressor (16 features -> 0-100 rating)
    Xm = np.column_stack([
        rng.uniform(1, 30, n), rng.uniform(5000, 50000, n), rng.uniform(1000, 20000, n),
        rng.uniform(1, 300, n), rng.integers(0, 4, n), rng.integers(0, 11, n),
        rng.integers(0, 50, n), rng.uniform(500, 10000, n), rng.uniform(0.1, 1.0, n),
        rng.uniform(1, 5, n), rng.integers(0, 3, n), rng.integers(0, 3, n),
        rng.uniform(0.5, 1.0, n), rng.integers(0, 6, n), rng.uniform(1000, 3000, n),
        rng.uniform(1.2, 37.5, n)
    ])
    ym = np.clip(
        95.0 - 0.9*Xm[:,0] - 0.0004*Xm[:,1] - 0.07*Xm[:,3] - 3.2*Xm[:,5] - 24.0*Xm[:,8] + 22.0*Xm[:,12] - 2.5*Xm[:,9] + rng.normal(0, 2.5, n),
        12.0, 99.0
    )
    reg_m = RandomForestRegressor(n_estimators=40, max_depth=10, random_state=42).fit(Xm, ym)

    # 3. Pilot Performance Regressor (13 features -> 0-100 rating)
    Xp = np.column_stack([
        rng.uniform(300, 1500, n), rng.uniform(100, 800, n), rng.uniform(1, 38, n),
        rng.uniform(60, 100, n), rng.integers(0, 6, n), rng.integers(0, 3, n),
        rng.integers(1, 11, n), rng.uniform(50, 100, n), rng.uniform(200, 500, n),
        rng.uniform(1, 10, n), rng.uniform(1, 10, n), rng.uniform(50, 100, n), rng.uniform(50, 100, n)
    ])
    yp = np.clip(
        0.012*Xp[:,0] + 0.015*Xp[:,1] + 0.45*Xp[:,2] + 0.25*Xp[:,3] - 4.2*Xp[:,4] - 9.0*Xp[:,5] + 0.28*Xp[:,7]
        - 0.045*(Xp[:,8]-200) - 2.6*Xp[:,9] + 2.1*Xp[:,10] + 0.22*Xp[:,11] + 0.22*Xp[:,12] + rng.normal(0, 2.0, n),
        15.0, 99.0
    )
    reg_p = RandomForestRegressor(n_estimators=40, max_depth=10, random_state=42).fit(Xp, yp)

    _MODELS["hazard"] = clf_h
    _MODELS["maint"] = reg_m
    _MODELS["pilot"] = reg_p
    return _MODELS

HAZARD_LABELS = {0: "No Hazard", 1: "Turbulence Hazard", 2: "Stress Hazard", 3: "Critical Hazard"}

def predict_hazard(feats):
    m = ensure_models()["hazard"]
    X = np.array([feats], dtype=float)
    cls = int(m.predict(X)[0])
    probs = {HAZARD_LABELS[int(c)]: round(float(p)*100, 1) for c, p in zip(m.classes_, m.predict_proba(X)[0])}
    tips = []
    if feats[1] > 40: tips.append("High OAT (>40°C): Verify engine EGT margin & density altitude.")
    if feats[2] > 60: tips.append("Severe wind (>60 km/h): Check crosswind landing limits & windshear alerts.")
    if feats[3] > 45: tips.append("Heavy precipitation (>45 mm): Activate anti-ice & extend runway braking margin.")
    if feats[5] < 5: tips.append("Low maintenance score (<5): Dispatch MEL review mandatory.")
    if feats[7] > 7: tips.append("Elevated pilot fatigue (>7): Consider crew augmentation or dispatch delay.")
    if not tips: tips.append("All operational parameters within nominal dispatch envelopes.")
    return {"class_id": cls, "label": HAZARD_LABELS[cls], "probabilities": probs, "advisories": tips}

def predict_maintenance(feats):
    m = ensure_models()["maint"]
    score = round(float(m.predict(np.array([feats], dtype=float))[0]), 1)
    tier = "Excellent" if score >= 80 else ("Good" if score >= 60 else ("Fair — Schedule C-Check" if score >= 40 else "Poor — Ground & Inspect"))
    return {"score": score, "tier": tier}

def predict_pilot(feats):
    m = ensure_models()["pilot"]
    score = round(float(m.predict(np.array([feats], dtype=float))[0]), 1)
    tier = "Excellent" if score >= 80 else ("Very Good" if score >= 70 else ("Good" if score >= 60 else ("Average" if score >= 45 else "Needs Improvement")))
    return {"score": score, "tier": tier}

CORRIDOR_NODES = {
    "DEL": {"name": "Delhi (VIDP)", "x": 28.55, "y": 77.10},
    "BOM": {"name": "Mumbai (VABB)", "x": 19.09, "y": 72.86},
    "HYD": {"name": "Hyderabad (VOHS)", "x": 17.24, "y": 78.43},
    "VGA": {"name": "Vijayawada (VOBZ)", "x": 16.53, "y": 80.79},
    "BLR": {"name": "Bengaluru (VOBL)", "x": 13.20, "y": 77.71},
    "MAA": {"name": "Chennai (VOMM)", "x": 12.99, "y": 80.17},
    "NAG": {"name": "Nagpur Hub (VANP)", "x": 21.09, "y": 79.05},
}
CORRIDOR_EDGES = [
    ("DEL","NAG",850), ("DEL","BOM",1140), ("NAG","HYD",420), ("NAG","BOM",690),
    ("BOM","HYD",620), ("BOM","BLR",840), ("HYD","VGA",270), ("HYD","BLR",500),
    ("HYD","MAA",520), ("VGA","MAA",380), ("BLR","MAA",290), ("NAG","VGA",590),
]

def find_optimal_route(origin="DEL", dest="VGA", avoid_storm_node="NAG", headwind_factor=1.0):
    adj = {k: [] for k in CORRIDOR_NODES}
    for u, v, dist in CORRIDOR_EDGES:
        pen = 1.65 if (avoid_storm_node and (u == avoid_storm_node or v == avoid_storm_node)) else 1.0
        w = dist * pen * headwind_factor
        adj[u].append((v, w, dist))
        adj[v].append((u, w, dist))
    pq = [(0.0, 0.0, origin, [origin])]
    seen = set()
    while pq:
        cost, raw_d, u, path = heapq.heappop(pq)
        if u in seen: continue
        seen.add(u)
        if u == dest:
            return {"path": path, "distance_km": round(raw_d, 1), "effective_cost": round(cost, 1), "fuel_est_kg": round(raw_d * 2.85 * headwind_factor, 1)}
        for v, w, d in adj[u]:
            if v not in seen:
                heapq.heappush(pq, (cost + w, raw_d + d, v, path + [v]))
    return {"error": "No route found"}
