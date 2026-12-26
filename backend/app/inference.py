"""CPU inference with bounded memory for small deployments."""

from pathlib import Path

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer


class MiniLM:
    def __init__(self, name):
        folder = Path(__file__).resolve().parents[1] / "models" / name
        self.tokenizer = Tokenizer.from_file(str(folder / "tokenizer.json"))
        self.tokenizer.enable_truncation(max_length=256 if name == "search" else 512)
        self.tokenizer.enable_padding()

        options = ort.SessionOptions()
        options.intra_op_num_threads = 1
        options.inter_op_num_threads = 1
        options.enable_cpu_mem_arena = False
        self.session = ort.InferenceSession(
            str(folder / "model_quint8_avx2.onnx"),
            sess_options=options,
            providers=["CPUExecutionProvider"],
        )

    def _run(self, batch):
        tokens = self.tokenizer.encode_batch(batch)
        inputs = {
            "input_ids": np.asarray([t.ids for t in tokens], dtype=np.int64),
            "attention_mask": np.asarray([t.attention_mask for t in tokens], dtype=np.int64),
            "token_type_ids": np.asarray([t.type_ids for t in tokens], dtype=np.int64),
        }
        feed = {item.name: inputs[item.name] for item in self.session.get_inputs()}
        output = self.session.run(None, feed)[0]
        return output, inputs["attention_mask"]

    def encode(self, texts, normalize_embeddings=True):
        single = isinstance(texts, str)
        items = [texts] if single else texts
        vectors = []

        for start in range(0, len(items), 2):
            hidden, mask = self._run(items[start:start + 2])
            weights = mask.astype(np.float32)[..., None]
            pooled = (hidden * weights).sum(axis=1) / weights.sum(axis=1)
            if normalize_embeddings:
                norms = np.linalg.norm(pooled, axis=1, keepdims=True)
                pooled /= np.maximum(norms, 1e-12)
            vectors.extend(pooled.tolist())

        return vectors[0] if single else vectors

    def predict(self, pairs):
        for pair in pairs:
            logits, _ = self._run([pair])
            yield float(logits.reshape(-1)[0])
