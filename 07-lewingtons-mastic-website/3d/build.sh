#!/bin/bash
# Makes the building's shapes and light again, in 3d/out/.  ./build.sh [samples] [python that has Blender's bpy module]
# 180 samples were used for the website, about seven minutes on four processor cores. 8 are enough to see a change.
set -e
cd "$(dirname "$0")"
samples=${1:-180}; blender=${2:-python3}
python3 bake.py shapes
for light in sun sky room; do "$blender" bake.py $light "$samples" 2>&1 | grep 'baked in\|Error'; done
python3 join.py
echo "To use them:  cp out/tower.bin out/light.webp ../site/assets/3d/   Then make the still pictures again."
