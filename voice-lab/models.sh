#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p output/voice-models
cd output/voice-models
fetch_files(){
  repo=$1
  shift
  for file do
    if [ ! -s "$file" ]; then
      curl -fL --retry 3 -sS "https://huggingface.co/$repo/$file" -o "$file.part"
      mv "$file.part" "$file"
    fi
  done
}
fetch_files aadel4/kid-whisper-small-myst_cslu/resolve/94b6bf0f493543cbca0a2a45c4afa1048134a447 pytorch_model.bin config.json generation_config.json preprocessor_config.json
fetch_files openai/whisper-small/resolve/main tokenizer.json tokenizer_config.json special_tokens_map.json vocab.json merges.txt normalizer.json
fetch_files csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17/resolve/2365baeacb507f821a0c8120fcee3d484dba7a07 model.int8.onnx tokens.txt
