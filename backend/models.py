"""Download the two pinned MiniLM exports when building the container."""

from pathlib import Path
from time import sleep
from urllib.request import urlopen
from shutil import copyfileobj

MODELS = {
    "search": ("sentence-transformers/all-MiniLM-L6-v2", "1110a243fdf4706b3f48f1d95db1a4f5529b4d41"),
    "rank": ("cross-encoder/ms-marco-MiniLM-L-6-v2", "233902d25c440f23af6f7d6e94d2946bac0bee0a"),
}


def download(url, path):
    for attempt in range(3):
        try:
            with urlopen(url, timeout=90) as response, path.open("wb") as output:
                copyfileobj(response, output)
            return
        except OSError:
            if attempt == 2:
                raise
            sleep(3)


if __name__ == "__main__":
    for name, (repo, revision) in MODELS.items():
        folder = Path("models") / name
        folder.mkdir(parents=True, exist_ok=True)
        for filename in ["tokenizer.json", "onnx/model_quint8_avx2.onnx"]:
            print("Fetching", name, filename, flush=True)
            download(f"https://huggingface.co/{repo}/resolve/{revision}/{filename}", folder / Path(filename).name)
