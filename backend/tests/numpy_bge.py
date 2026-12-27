"""Test-only stand-in for `sentence_transformers.SentenceTransformer` (BGE-base, CLS pooling, L2 normalised).

It lets the test-suite run the real saved BGE weights without installing PyTorch. It is NOT used by the service
in production (the service image installs sentence-transformers as pinned in requirements.txt).
"""
import json, os, sys, types
import numpy as np


class NumpyBGE:
    def __init__(self, path, device=None):
        from safetensors.numpy import load_file
        from tokenizers import Tokenizer
        if not os.path.isdir(path):
            raise OSError(f"not a local model folder: {path}")
        cfg = json.load(open(os.path.join(path, "config.json")))
        self.H, self.L, self.nh = cfg["hidden_size"], cfg["num_hidden_layers"], cfg["num_attention_heads"]
        self.eps = cfg.get("layer_norm_eps", 1e-12)
        self.max_len = 512
        w = load_file(os.path.join(path, "model.safetensors"))
        self.w = {k.replace("bert.", ""): v.astype(np.float32) for k, v in w.items()}
        self.tok = Tokenizer.from_file(os.path.join(path, "tokenizer.json"))
        self.tok.enable_truncation(max_length=self.max_len)
        self.tok.enable_padding()

    def _ln(self, x, g, b):
        m = x.mean(-1, keepdims=True); v = ((x - m) ** 2).mean(-1, keepdims=True)
        return (x - m) / np.sqrt(v + self.eps) * g + b

    @staticmethod
    def _gelu(x):
        from scipy.special import erf
        return 0.5 * x * (1.0 + erf(x / np.sqrt(2.0)))

    def _forward(self, ids, mask):
        w = self.w; B, T = ids.shape
        x = w["embeddings.word_embeddings.weight"][ids] + w["embeddings.position_embeddings.weight"][:T][None] + w["embeddings.token_type_embeddings.weight"][0][None, None]
        x = self._ln(x, w["embeddings.LayerNorm.weight"], w["embeddings.LayerNorm.bias"])
        neg = (1.0 - mask[:, None, None, :].astype(np.float32)) * -1e9
        dh = self.H // self.nh
        for i in range(self.L):
            p = f"encoder.layer.{i}."
            q = x @ w[p + "attention.self.query.weight"].T + w[p + "attention.self.query.bias"]
            k = x @ w[p + "attention.self.key.weight"].T + w[p + "attention.self.key.bias"]
            v = x @ w[p + "attention.self.value.weight"].T + w[p + "attention.self.value.bias"]
            sp = lambda t: t.reshape(B, T, self.nh, dh).transpose(0, 2, 1, 3)
            q, k, v = sp(q), sp(k), sp(v)
            s = q @ k.transpose(0, 1, 3, 2) / np.sqrt(dh) + neg
            s = s - s.max(-1, keepdims=True); a = np.exp(s); a /= a.sum(-1, keepdims=True)
            c = (a @ v).transpose(0, 2, 1, 3).reshape(B, T, self.H)
            o = c @ w[p + "attention.output.dense.weight"].T + w[p + "attention.output.dense.bias"]
            x = self._ln(x + o, w[p + "attention.output.LayerNorm.weight"], w[p + "attention.output.LayerNorm.bias"])
            h = self._gelu(x @ w[p + "intermediate.dense.weight"].T + w[p + "intermediate.dense.bias"])
            o = h @ w[p + "output.dense.weight"].T + w[p + "output.dense.bias"]
            x = self._ln(x + o, w[p + "output.LayerNorm.weight"], w[p + "output.LayerNorm.bias"])
        return x

    def encode(self, texts, batch_size=8, normalize_embeddings=True, show_progress_bar=False, **_):
        out = []
        for i in range(0, len(texts), batch_size):
            enc = self.tok.encode_batch(list(texts[i:i + batch_size]))
            ids = np.array([e.ids for e in enc]); mask = np.array([e.attention_mask for e in enc])
            cls = self._forward(ids, mask)[:, 0]
            if normalize_embeddings: cls = cls / np.linalg.norm(cls, axis=1, keepdims=True)
            out.append(cls)
        return np.vstack(out)


def install():
    """Register the shim as the `sentence_transformers` module."""
    m = types.ModuleType("sentence_transformers"); m.SentenceTransformer = NumpyBGE
    sys.modules["sentence_transformers"] = m
