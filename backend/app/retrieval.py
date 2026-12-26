import re
from collections import defaultdict


def chunks(text, size=180, overlap=35):
    if not 0 <= overlap < size:
        raise ValueError("Invalid overlap")
    words = text.split()
    for start in range(0, len(words), size - overlap):
        yield " ".join(words[start : start + size])
        if start + size >= len(words):
            break


def tokens(text):
    return re.findall(r"\w+", text.lower())


def fuse(*rankings):
    scores = defaultdict(float)
    for ranking in rankings:
        for rank, key in enumerate(ranking, 1):
            scores[key] += 1 / (60 + rank)
    return sorted(scores, key=scores.get, reverse=True)
