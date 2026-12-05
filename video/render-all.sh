#!/bin/sh
# Renders both versions and re-encodes them as standard H.264 yuv420p (plays everywhere).
set -e
cd "$(dirname "$0")"
R="node node_modules/@remotion/cli/remotion-cli.js"
$R render src/index.ts Walkthrough out/walkthrough.mp4 --concurrency=4
$R render src/index.ts WalkthroughCaptions out/walkthrough-captions.mp4 --concurrency=4
for n in walkthrough walkthrough-captions; do
  ffmpeg -v error -y -i out/$n.mp4 -vf "scale=in_range=full:out_range=limited,format=yuv420p" -c:v libx264 -profile:v high -level 4.1 -crf 20 -movflags +faststart -an out/$n-compat.mp4
done
