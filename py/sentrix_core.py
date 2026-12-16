import math, re, json
from datetime import datetime, timedelta
from collections import Counter

MEMORY_HALF_LIFE_HOURS = 24.0
RIF_CONCEPT_OVERLAP_THRESHOLD = 0.7
CATASTROPHIC_FORGETTING_THRESHOLD = 0.15

class MemoryStrengthCalculator:
    @staticmethod
    def calculate(age_hours: float, importance: float, retrievals: int, validations: int) -> float:
        base_decay = math.exp(-math.log(2.0) * max(0.0, age_hours) / MEMORY_HALF_LIFE_HOURS)
        importance_factor = 1.0 + 0.15 * importance
        retrieval_factor = 1.0 + 0.05 * min(retrievals, 20)
        validation_factor = 1.0 + 0.20 * validations
        recency_factor = 1.2 if age_hours < 24 else (1.1 if age_hours < 72 else 1.0)
        return round(min(1.0, max(0.0, base_decay * importance_factor * retrieval_factor * validation_factor * recency_factor)), 4)

class SentrixEngine:
    def __init__(self):
        self.memories = [
            {"id": "M1", "text": "User is researching self-evolving biologically inspired memory architectures for LLMs.", "tier": "long_term", "age_hours": 18.0, "importance": 5.0, "retrievals": 6, "validations": 2, "suppressed_until": 0.0, "concepts": ["bio-memory", "llm", "cognitive", "sentrix", "architecture"]},
            {"id": "M2", "text": "SENTRIX was accepted at IEEE ICAII 2026 with Ebbinghaus decay and sleep consolidation.", "tier": "long_term", "age_hours": 6.0, "importance": 5.0, "retrievals": 8, "validations": 3, "suppressed_until": 0.0, "concepts": ["sentrix", "ieee", "icaii", "ebbinghaus", "consolidation"]},
            {"id": "M3", "text": "Retrieval-Induced Forgetting suppresses competing traces when concept overlap exceeds 0.70.", "tier": "working", "age_hours": 12.0, "importance": 4.2, "retrievals": 4, "validations": 1, "suppressed_until": 0.0, "concepts": ["rif", "forgetting", "overlap", "bio-memory", "cognitive"]},
            {"id": "M4", "text": "Legacy static RAG drops 19% accuracy under conflicting multi-session user facts.", "tier": "working", "age_hours": 30.0, "importance": 3.5, "retrievals": 2, "validations": 1, "suppressed_until": 0.0, "concepts": ["rag", "forgetting", "accuracy", "llm"]},
            {"id": "M5", "text": "Temporary note: test session temperature parameter was 0.7.", "tier": "ephemeral", "age_hours": 52.0, "importance": 1.2, "retrievals": 0, "validations": 0, "suppressed_until": 0.0, "concepts": ["temperature", "session", "parameter"]},
        ]
        self.facts = [
            {"s": "SENTRIX", "p": "uses_decay", "o": "Ebbinghaus 24h Half-Life", "conf": 0.96, "conflict": False},
            {"s": "SENTRIX", "p": "published_at", "o": "IEEE ICAII 2026", "conf": 0.99, "conflict": False},
            {"s": "SENTRIX", "p": "prevents_forgetting_via", "o": "Sleep Consolidation + LoRA Meta-Opt", "conf": 0.94, "conflict": False},
            {"s": "RIF_Module", "p": "threshold", "o": "0.70 Concept Overlap", "conf": 0.92, "conflict": False},
            {"s": "User", "p": "research_focus", "o": "Autonomous Aerospace & Cognitive AI", "conf": 0.95, "conflict": False},
        ]
        self.lora_rank = 8
        self.importance_threshold = 3.0
        self.session_scores = [0.81, 0.84, 0.87]
        self.rif_events = []

    def _extract_concepts(self, text: str):
        stop = {"the","and","for","with","that","this","from","into","have","been","were","user","about","when","your"}
        toks = [w for w in re.findall(r"[a-zA-Z0-9_-]{3,}", text.lower()) if w not in stop]
        return list(dict.fromkeys(toks))[:8]

    def _strength(self, m):
        s = MemoryStrengthCalculator.calculate(m["age_hours"], m["importance"], m["retrievals"], m["validations"])
        if m["suppressed_until"] > 0:
            s = round(s * 0.55, 4)
        return s

    def ingest_memory(self, text: str, importance: float = 4.0, tier: str = "working"):
        concepts = self._extract_concepts(text)
        mid = f"M{len(self.memories) + 1}"
        mem = {"id": mid, "text": text, "tier": tier, "age_hours": 0.1, "importance": float(importance), "retrievals": 1, "validations": 1, "suppressed_until": 0.0, "concepts": concepts}
        self.memories.insert(0, mem)
        # Try simple S-P-O extraction ("X is Y" or "X uses Y")
        drift = None
        m = re.match(r"^\s*([A-Za-z0-9_ -]{2,28})\s+(is|uses|has|focuses on|prefers|runs)\s+(.{2,60})\s*$", text, re.I)
        if m:
            s, p, o = m.group(1).strip(), m.group(2).lower().strip(), m.group(3).strip().rstrip(".")
            drift = self.add_fact(s, p, o, 0.88)
        return {"memory": mem, "drift": drift}

    def add_fact(self, s: str, p: str, o: str, conf: float = 0.88):
        existing = [f for f in self.facts if f["s"].lower() == s.lower() and f["p"].lower() == p.lower()]
        conflict_action = "added"
        if existing and all(f["o"].lower() != o.lower() for f in existing):
            max_conf = max(f["conf"] for f in existing)
            conflict_action = "review" if max_conf > 0.90 else "updated"
            for f in existing:
                f["conflict"] = True
        self.facts.append({"s": s, "p": p, "o": o, "conf": conf, "conflict": conflict_action != "added"})
        return {"subject": s, "predicate": p, "object": o, "status": conflict_action}

    def query(self, q: str):
        q_concepts = set(self._extract_concepts(q))
        scored = []
        for m in self.memories:
            mc = set(m["concepts"])
            overlap = len(q_concepts & mc) / max(1, len(q_concepts | mc))
            st = self._strength(m)
            score = round(0.65 * overlap + 0.35 * st, 4)
            scored.append((score, m))
        scored.sort(key=lambda x: x[0], reverse=True)
        top = [m for sc, m in scored[:3] if sc > 0.08]
        rif_triggered = []
        if top:
            winner = top[0]
            winner["retrievals"] += 1
            winner["age_hours"] = max(0.1, winner["age_hours"] * 0.5)
            w_set = set(winner["concepts"])
            for other in self.memories:
                if other["id"] == winner["id"]:
                    continue
                o_set = set(other["concepts"])
                if not w_set or not o_set:
                    continue
                ov = len(w_set & o_set) / max(1, min(len(w_set), len(o_set)))
                if ov >= RIF_CONCEPT_OVERLAP_THRESHOLD:
                    other["suppressed_until"] = 2.0
                    rif_triggered.append({"winner": winner["id"], "suppressed": other["id"], "overlap": round(ov, 2)})
            if rif_triggered:
                self.rif_events.extend(rif_triggered)
        return {
            "query_concepts": list(q_concepts),
            "retrieved": [{**m, "strength": self._strength(m)} for m in top],
            "rif_triggered": rif_triggered,
            "response": f"Grounded across {len(top)} bio-memory trace(s): " + (" | ".join(m["text"] for m in top) if top else "No strong trace matched; stored as novel query."),
        }

    def advance_time(self, hours: float = 12.0):
        for m in self.memories:
            m["age_hours"] = round(m["age_hours"] + hours, 2)
            m["suppressed_until"] = max(0.0, m["suppressed_until"] - hours)
        return self.snapshot()

    def sleep_consolidate(self, threshold: float = 0.2):
        kept, pruned, promoted = [], [], []
        for m in self.memories:
            st = self._strength(m)
            if st < threshold:
                pruned.append(m["id"])
            else:
                if st >= 0.65 and m["tier"] != "long_term":
                    m["tier"] = "long_term"
                    promoted.append(m["id"])
                kept.append(m)
        self.memories = kept
        # Meta-learning step
        avg_s = sum(self._strength(m) for m in self.memories) / max(1, len(self.memories))
        self.session_scores.append(round(min(0.98, 0.5 + 0.5 * avg_s), 3))
        drop = self.session_scores[-2] - self.session_scores[-1] if len(self.session_scores) >= 2 else 0.0
        if drop > CATASTROPHIC_FORGETTING_THRESHOLD:
            self.lora_rank = max(4, self.lora_rank - 2)
            self.importance_threshold += 0.5
        elif self.session_scores[-1] > 0.8:
            self.lora_rank = min(16, self.lora_rank + 1)
        return {"pruned": pruned, "promoted": promoted, "lora_rank": self.lora_rank, "snapshot": self.snapshot()}

    def snapshot(self):
        conflicts = sum(1 for f in self.facts if f["conflict"])
        coherence = round(1.0 - conflicts / max(1, len(self.facts)), 3)
        decay_curve = [{"hour": h, "high_imp": MemoryStrengthCalculator.calculate(h, 5.0, 5, 2), "low_imp": MemoryStrengthCalculator.calculate(h, 1.5, 0, 0)} for h in range(0, 73, 6)]
        return {
            "memories": [{**m, "strength": self._strength(m)} for m in self.memories],
            "facts": self.facts,
            "coherence_score": coherence,
            "lora_rank": self.lora_rank,
            "importance_threshold": self.importance_threshold,
            "session_scores": self.session_scores,
            "rif_events": self.rif_events[-6:],
            "decay_curve": decay_curve,
        }

_ENGINE = SentrixEngine()
