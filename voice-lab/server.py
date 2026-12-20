"""Loopback only. No audio files, request logging, or remote model loading."""
import json
import os
import subprocess
import time
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

os.environ["HF_HUB_OFFLINE"] = "1"
import numpy as np
import sherpa_onnx
import torch
from transformers import WhisperProcessor, WhisperForConditionalGeneration

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
MODELS = ROOT / "output/voice-models"
HOST = "127.0.0.1:8765"
bundle = subprocess.check_output([ROOT / "node_modules/.bin/esbuild", HERE / "app.js", "--bundle"])
torch.set_num_threads(4)
sense = sherpa_onnx.OfflineRecognizer.from_sense_voice(
    model=str(MODELS / "model.int8.onnx"), tokens=str(MODELS / "tokens.txt"),
    num_threads=4, language="auto", use_itn=True)
processor = WhisperProcessor.from_pretrained(MODELS, local_files_only=True)
kid = WhisperForConditionalGeneration.from_pretrained(MODELS, local_files_only=True,
                                                       weights_only=True).eval()


@torch.inference_mode()
def recognize(route, samples):
    start = time.perf_counter()
    if route == "/sense":
        stream = sense.create_stream()
        stream.accept_waveform(16000, samples)
        sense.decode_stream(stream)
        text = stream.result.text
    else:
        features = processor(samples, sampling_rate=16000, return_tensors="pt").input_features
        ids = kid.generate(features, language="en", task="transcribe", max_new_tokens=64, num_beams=1, do_sample=False)
        text = processor.batch_decode(ids, skip_special_tokens=True)[0]
    return dict(text=text.strip(), ms=round(1000 * (time.perf_counter() - start), 1))


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, data, mime, status=200):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'unsafe-inline'; frame-ancestors 'none'")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.headers.get("Host") != HOST:
            return self.send_error(403)
        if self.path == "/":
            self.reply((HERE / "index.html").read_bytes(), "text/html; charset=utf-8")
        elif self.path == "/capture.js":
            self.reply((HERE / "capture.js").read_bytes(), "text/javascript")
        elif self.path == "/app.js":
            self.reply(bundle, "text/javascript")
        else:
            self.send_error(404)

    def do_POST(self):
        if (self.headers.get("Host") != HOST or self.headers.get("Origin") != "http://" + HOST
                or self.path not in ("/sense", "/kid") or self.headers.get("Content-Type") != "application/octet-stream"):
            return self.send_error(403)
        size = self.headers.get("Content-Length", "")
        if not size.isdecimal() or not 6400 <= int(size) <= 16000 * 4 * 10 or int(size) % 4:
            return self.send_error(400)
        raw = self.rfile.read(int(size))
        audio = np.frombuffer(raw, dtype="<f4").copy()
        if len(raw) != int(size) or not np.isfinite(audio).all():
            return self.send_error(400)
        try:
            result = recognize(self.path, audio)
        except Exception as exc:
            print(type(exc).__name__, flush=True)
            return self.send_error(500)
        self.reply(json.dumps(result).encode(), "application/json")


if __name__ == "__main__":
    server = HTTPServer(("127.0.0.1", 8765), Handler)
    print("http://" + HOST, flush=True)
    import sys, webbrowser
    if "--open" in sys.argv:
        webbrowser.open("http://" + HOST)
    server.serve_forever()
