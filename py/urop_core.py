import math, re, json
from collections import Counter

TRUST_SEEDS = {
    "faa.gov": 1.0, "nasa.gov": 1.0, "icao.int": 0.98, "easa.europa.eu": 0.96,
    "boeing.com": 0.88, "airbus.com": 0.88, "aiaa.org": 0.94, "ieee.org": 0.95,
    "arxiv.org": 0.82, "wikipedia.org": 0.72, "aviationblog.net": 0.30, "rumorforum.xyz": 0.12
}

SAMPLE_SOURCES = [
    {"id": "S1", "domain": "faa.gov", "year": 2025, "title": "FAA AC 120-42B ETOPS Operations", "text": "ETOPS 180 allows twin-engine aircraft like Boeing 787 and Airbus A350 to fly up to 180 minutes from a suitable diversion airport under approved maintenance programs."},
    {"id": "S2", "domain": "nasa.gov", "year": 2025, "title": "NASA Urban Air Mobility 4D Trajectory", "text": "Strategic 4D deconfliction maintains 0.4 km horizontal and 40 meter vertical separation minima across high-density urban vertiport corridors."},
    {"id": "S3", "domain": "icao.int", "year": 2024, "title": "ICAO Annex 6 Flight Safety Standards", "text": "Commercial flight dispatch requires verified meteorological forecasts, alternate fuel reserves, and continuous crew fatigue monitoring."},
    {"id": "S4", "domain": "ieee.org", "year": 2026, "title": "TrustRank Grounded Knowledge Graphs", "text": "Power-iteration TrustRank combines authoritative domain priors with semantic consensus edges to reduce LLM hallucination rates by 64%."},
    {"id": "S5", "domain": "airbus.com", "year": 2025, "title": "Airbus A350 ETOPS 370 Certification", "text": "The Airbus A350 achieved ETOPS 370 certification from EASA, enabling ultra-long-range polar and oceanic twin-engine routes."},
    {"id": "S6", "domain": "aviationblog.net", "year": 2021, "title": "Unverified Twin-Engine Rumors", "text": "Some commenters claim ETOPS 180 permits unlimited flight duration without any diversion airport or maintenance verification."},
    {"id": "S7", "domain": "rumorforum.xyz", "year": 2019, "title": "Random Forum Post on eVTOLs", "text": "Urban air taxis do not require separation minima because onboard radar avoids every storm automatically."},
]

def _tokens(text: str):
    return [w for w in re.findall(r"[a-z0-9]+", text.lower()) if len(w) > 2]

def _cosine(a_toks, b_toks):
    ca, cb = Counter(a_toks), Counter(b_toks)
    inter = set(ca) & set(cb)
    dot = sum(ca[k] * cb[k] for k in inter)
    na = math.sqrt(sum(v*v for v in ca.values()))
    nb = math.sqrt(sum(v*v for v in cb.values()))
    return dot / (na * nb) if na and nb else 0.0

def run_trustrank_and_audit(query: str, draft_answer: str, damping: float = 0.85):
    q_toks = _tokens(query)
    n = len(SAMPLE_SOURCES)
    doc_toks = [_tokens(s["title"] + " " + s["text"]) for s in SAMPLE_SOURCES]
    relevances = [_cosine(q_toks, dt) for dt in doc_toks]

    # Build consensus graph edges (similarity > 0.12)
    adj = [[0.0]*n for _ in range(n)]
    edges = []
    for i in range(n):
        for j in range(i+1, n):
            sim = _cosine(doc_toks[i], doc_toks[j])
            if sim > 0.10:
                adj[i][j] = sim
                adj[j][i] = sim
                edges.append({"source": SAMPLE_SOURCES[i]["id"], "target": SAMPLE_SOURCES[j]["id"], "weight": round(sim, 3)})

    # Prior seed vector
    seeds = [TRUST_SEEDS.get(s["domain"], 0.35) for s in SAMPLE_SOURCES]
    s_sum = sum(seeds) or 1.0
    p = [x / s_sum for x in seeds]
    r = list(p)
    for _ in range(40):
        new_r = [(1.0 - damping) * p[i] for i in range(n)]
        for j in range(n):
            row_sum = sum(adj[j])
            if row_sum > 0:
                for i in range(n):
                    if adj[j][i] > 0:
                        new_r[i] += damping * r[j] * (adj[j][i] / row_sum)
            else:
                for i in range(n):
                    new_r[i] += damping * r[j] * p[i]
        r = new_r

    max_tr = max(r) or 1.0
    max_rel = max(relevances) or 1.0
    ranked = []
    for i, s in enumerate(SAMPLE_SOURCES):
        tr_norm = r[i] / max_tr
        rel_norm = relevances[i] / max_rel
        freshness = max(0.4, 1.0 - max(0, 2026 - s["year"]) * 0.08)
        cred = round(0.55 * tr_norm + 0.30 * rel_norm + 0.15 * freshness, 3)
        accepted = cred >= 0.42 and TRUST_SEEDS.get(s["domain"], 0.3) >= 0.5
        ranked.append({
            **s,
            "trustrank": round(tr_norm, 3),
            "relevance": round(rel_norm, 3),
            "credibility": cred,
            "accepted": accepted,
        })
    ranked.sort(key=lambda x: x["credibility"], reverse=True)

    # UROP3 claim-level verification against accepted sources
    accepted_texts = [x["text"] for x in ranked if x["accepted"]]
    merged_tokens = set()
    for t in accepted_texts:
        merged_tokens.update(_tokens(t))

    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", draft_answer.strip()) if s.strip()]
    claims = []
    verified_cnt = 0
    for sent in sentences:
        stoks = [w for w in _tokens(sent) if w not in {"the","and","are","was","were","that","with","from","this","for"}]
        # Flag negation contradictions explicitly
        contradicts = bool(re.search(r"\b(unlimited|without any|do not require|never require|zero separation)\b", sent, re.I))
        hits = [w for w in stoks if w in merged_tokens]
        overlap = len(hits) / max(1, len(stoks))
        ok = (overlap >= 0.45) and not contradicts
        if ok:
            verified_cnt += 1
        claims.append({
            "sentence": sent,
            "verified": ok,
            "overlap": round(overlap, 2),
            "reason": "Contradicts authoritative corpus policy" if contradicts else ("Grounded in trusted sources" if ok else "Insufficient lexical/evidence support (<45%)"),
        })

    # Extract simple KG triples from accepted sources
    triples = []
    for src in ranked:
        if not src["accepted"]:
            continue
        ents = re.findall(r"(?:ETOPS\s+\d+|Boeing\s+\d+|Airbus\s+A\d+|FAA|NASA|ICAO|EASA|TrustRank|4D\s+\w+)", src["text"])
        ents = list(dict.fromkeys(ents))
        for k in range(len(ents) - 1):
            triples.append({"s": ents[k], "p": "corroborates", "o": ents[k+1], "source": src["domain"]})

    grounding_score = round(verified_cnt / max(1, len(claims)) * 100, 1)
    return {
        "ranked_sources": ranked,
        "edges": edges,
        "claims": claims,
        "grounding_score": grounding_score,
        "hallucination_rate": round(100.0 - grounding_score, 1),
        "triples": triples[:10],
    }
