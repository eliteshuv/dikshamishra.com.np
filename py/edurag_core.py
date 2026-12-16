import math, re, json
from collections import Counter

ROLE_PERMISSIONS = {
    "public": {"public"},
    "student": {"public", "student"},
    "faculty": {"public", "student", "faculty"},
    "admin": {"public", "student", "faculty", "restricted"},
}

def classify_document_policy(source_id: str) -> str:
    s = source_id.lower()
    if any(k in s for k in ("admin", "confidential", "internal", "salary", "invoice", "audit")):
        return "restricted"
    if any(k in s for k in ("rubric", "faculty", "exam", "solution", "grading")):
        return "faculty"
    if any(k in s for k in ("lab", "l8", "l9", "assignment", "ap2211", "report", "lecture")):
        return "student"
    return "public"

CORPUS = [
    {"id": "c1", "source_id": "University_AI_Brochure.pdf", "modality": "PDF", "text": "The Advanced AI & Systems Lab offers coursework in Multimodal RAG, Federated Learning, Knowledge Graphs, and 4D Urban Air Mobility."},
    {"id": "c2", "source_id": "Campus_Architecture_Diagram.jpg", "modality": "Image (Qwen2-VL Caption)", "text": "Vision-language caption: Multi-tier LanceDB ingestion pipeline showing PDF OCR, Whisper audio transcripts, and Qwen2-VL image embeddings flowing into Parquet storage."},
    {"id": "c3", "source_id": "Lecture_09_Spark_Streaming.mp4", "modality": "Video (Whisper Transcript)", "text": "Audio transcript [04:12]: PySpark Structured Streaming monitors incoming multimodal drops and checkpoints partitioned Parquet files for low-latency LanceDB indexing."},
    {"id": "c4", "source_id": "CS402_Lab_L9_BigData_Report.pdf", "modality": "PDF", "text": "Student lab report L9: Benchmark comparing Polars vs PySpark ETL throughput on 289 multimodal chunks showed 3.4x faster single-node Parquet ingestion."},
    {"id": "c5", "source_id": "Assignment_3_RAG_Guidelines.pdf", "modality": "PDF", "text": "Student assignment rubric overview: Implement sentence-window chunking with 500-character windows and 50-character overlap to preserve cross-sentence citations."},
    {"id": "c6", "source_id": "Faculty_Exam_Grading_Rubric.pdf", "modality": "PDF", "text": "Faculty grading rubric: Award 40% for PBAC access enforcement, 30% for multimodal embedding recall, and 30% for grounded extractive synthesis without hallucination."},
    {"id": "c7", "source_id": "Faculty_Midterm_Solutions.pdf", "modality": "PDF", "text": "Midterm solution key: Cosine similarity over L2-normalized MiniLM-L6-v2 384-dim embeddings equals inner product, allowing sub-5ms ANN lookup in LanceDB."},
    {"id": "c8", "source_id": "Admin_Confidential_Grant_Budget.pdf", "modality": "PDF", "text": "Restricted internal administrative audit: Annual GPU cluster allocation and faculty grant disbursement schedule totaling $142,000 for FY2026."},
]

def _toks(t): return [w for w in re.findall(r"[a-z0-9]+", t.lower()) if len(w) > 2]

def add_custom_doc(source_id: str, text: str, modality: str = "Uploaded Text"):
    # Sentence-window TextChunker (chunk_size=500, overlap=50)
    sents = [s.strip() for s in re.split(r"(?<=[.!?])\s+", text.strip()) if s.strip()]
    chunks, buf = [], ""
    for s in sents:
        if len(buf) + len(s) > 480 and buf:
            chunks.append(buf.strip())
            buf = buf[-50:] + " " + s
        else:
            buf = (buf + " " + s).strip()
    if buf:
        chunks.append(buf.strip())
    added = []
    for idx, ch in enumerate(chunks):
        item = {"id": f"u{len(CORPUS)+1}", "source_id": source_id, "modality": modality, "text": ch}
        CORPUS.append(item)
        added.append({**item, "policy": classify_document_policy(source_id)})
    return added

def query_edurag(query: str, role: str = "student", top_k: int = 4):
    allowed = ROLE_PERMISSIONS.get(role, {"public"})
    visible, blocked = [], []
    for doc in CORPUS:
        pol = classify_document_policy(doc["source_id"])
        entry = {**doc, "policy": pol}
        if pol in allowed:
            visible.append(entry)
        else:
            blocked.append({"source_id": doc["source_id"], "policy": pol, "modality": doc["modality"]})

    # TF-IDF cosine over visible docs
    N = max(1, len(visible))
    df = Counter()
    doc_tf = []
    for d in visible:
        t = Counter(_toks(d["text"] + " " + d["source_id"]))
        doc_tf.append(t)
        for k in t: df[k] += 1

    q_tf = Counter(_toks(query))
    scored = []
    for d, tf in zip(visible, doc_tf):
        dot, nq, nd = 0.0, 0.0, 0.0
        for k, v in q_tf.items():
            idf = math.log((N + 1) / (df.get(k, 0) + 1)) + 1.0
            wq = v * idf
            nq += wq * wq
            if k in tf:
                dot += wq * (tf[k] * idf)
        for k, v in tf.items():
            idf = math.log((N + 1) / (df.get(k, 0) + 1)) + 1.0
            nd += (v * idf) ** 2
        sim = dot / (math.sqrt(nq) * math.sqrt(nd)) if nq and nd else 0.0
        scored.append({**d, "score": round(sim, 4)})
    scored.sort(key=lambda x: x["score"], reverse=True)
    hits = scored[:top_k]

    # Extractive synthesis
    if hits and hits[0]["score"] > 0:
        ans_lines = [f"- {h['text']} [{h['source_id']} | {h['modality']}]" for h in hits if h["score"] > 0]
        answer = "Grounded Extractive Synthesis (PBAC Role: " + role.upper() + "):\n" + "\n".join(ans_lines)
    else:
        answer = f"No authorized documents matched '{query}' under role '{role.upper()}'. Try elevating role or broadening keywords."
    return {"role": role, "allowed_tiers": sorted(list(allowed)), "hits": hits, "blocked_docs": blocked, "total_visible": len(visible), "answer": answer}
