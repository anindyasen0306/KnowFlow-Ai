"""Read-only retrieval benchmark. Only run against a dedicated test workspace."""

import json
import sys
from statistics import mean
from app.main import Question, retrieve


def scores(found, wanted, k):
    hits = [int(x in wanted) for x in found[:k]]
    return [
        sum(hits) / k,
        sum(hits) / len(wanted),
        int(any(hits)),
        next((1 / (i + 1) for i, h in enumerate(hits) if h), 0),
    ]


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Supply a dedicated test user's ID as the sole argument.")
    queries = [
        ("Where is the lab?", 1),
        ("What is the research team budget?", 2),
        ("Which day is the weekly review?", 3),
        ("What is the launch date?", 4),
    ]
    for mode, rerank in [
        ("keyword", False),
        ("vector", False),
        ("hybrid", False),
        ("hybrid", True),
    ]:
        measurements = []
        for question, page in queries:
            rows, ms = retrieve(
                Question(question=question, strategy=mode, top_k=2, rerank=rerank),
                sys.argv[1],
            )
            if not rows or any(r["name"] != "Pilot.pdf" for r in rows):
                sys.exit("Use a fresh test account containing only Pilot.pdf.")
            measurements.append(scores([r["page"] for r in rows], {page}, 2) + [ms])
        print(
            json.dumps(
                dict(
                    mode=mode,
                    rerank=rerank,
                    **dict(
                        zip(
                            ["precision@2", "recall@2", "hit@2", "MRR@2", "mean_ms"],
                            map(mean, zip(*measurements)),
                        )
                    ),
                )
            )
        )
