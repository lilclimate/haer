"""Export the voice-lab checkpoint using the pinned sherpa-onnx v2.0.4 exporter.
Run from repo root after sh voice-lab/models.sh:
curl -fL https://raw.githubusercontent.com/k2-fsa/sherpa-onnx/v2.0.4/scripts/whisper/export-onnx.py -o output/whisper-export.py
uv pip install --python output/voice-env/bin/python onnx==1.17.0 onnxruntime==1.21.0 openai-whisper==20250625
output/voice-env/bin/python scripts/export-kid.py && node scripts/pack-kid.mjs
"""
import hashlib
import importlib.util
import os
from pathlib import Path
import sys
import torch
from whisper.model import Whisper, ModelDimensions, disable_sdpa

def kid(name):
    assert name == 'small'
    state = torch.load('../voice-models/pytorch_model.bin', map_location='cpu', weights_only=True)
    assert torch.equal(state.pop('proj_out.weight'), state['model.decoder.embed_tokens.weight'])
    # HF and OpenAI use different names for the same Whisper Small layers.
    names = {'encoder.layer_norm':'encoder.ln_post', 'decoder.layer_norm':'decoder.ln',
             'embed_positions.weight':'positional_embedding', 'embed_tokens':'token_embedding',
             'layers.':'blocks.', 'self_attn':'attn', 'encoder_attn':'cross_attn',
             'attn_layer_norm':'attn_ln', 'final_layer_norm':'mlp_ln',
             'k_proj':'key', 'v_proj':'value', 'q_proj':'query', 'out_proj':'out',
             'fc1':'mlp.0', 'fc2':'mlp.2'}
    weights = {}
    for key, value in state.items():
        key = key.removeprefix('model.')
        for src, dst in names.items():
            key = key.replace(src, dst)
        weights[key] = value
    model = Whisper(ModelDimensions(80,1500,768,12,12,51865,448,768,12,12))
    model.load_state_dict(weights, strict=True)
    return model.eval()

path = Path('output/whisper-export.py')
if hashlib.sha256(path.read_bytes()).hexdigest() != '5e0ddabfac8330ee9aecaba4c1b4286d1cd9f88df4cd30e54706b011bf976e45':
    raise ValueError('Unexpected exporter')
spec = importlib.util.spec_from_file_location('exporter',path)
exporter = importlib.util.module_from_spec(spec)
spec.loader.exec_module(exporter)
exporter.load_model = kid
Path('output/kid').mkdir(exist_ok=True)
os.chdir('output/kid')
sys.argv = [sys.argv[0], '--model', 'small']
torch.set_num_threads(2)
with disable_sdpa():
    exporter.main()
