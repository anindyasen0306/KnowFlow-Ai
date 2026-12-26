from app.retrieval import chunks, fuse, tokens


def test_chunks():
    assert list(chunks("a b c d e", 3, 1)) == ["a b c", "c d e"]


def test_fusion():
    assert fuse([1, 2], [2, 3])[0] == 2


def test_tokens():
    assert tokens("Hello, WORLD!") == ["hello", "world"]


def test_metrics():
    from benchmark import scores

    assert scores([1, 2], {2}, 2) == [0.5, 1, 1, 0.5]
    assert scores([3, 4], {2}, 2) == [0, 0, 0, 0]
