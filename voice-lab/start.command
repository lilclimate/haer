#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if [ ! -f output/voice-env/.ready ]; then
  uv venv --allow-existing --python 3.11 output/voice-env
  uv pip install --python output/voice-env/bin/python torch==2.8.0 transformers==4.55.4 sherpa-onnx==2.0.4 numpy==1.26.4
  touch output/voice-env/.ready
fi
sh voice-lab/models.sh
exec output/voice-env/bin/python -B voice-lab/server.py --open
