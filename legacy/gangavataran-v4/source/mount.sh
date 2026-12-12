#!/bin/bash
# Mount Sutradhar core runtime into a visual-only composition dir (mirrors storyboard_composer.mount_composition_runtime)
set -e
REPO=${REPO:?set REPO to a checkout of commit 60780d0}
OUT="$1"
mkdir -p "$OUT"/{fonts,lib,runtime,props,audio}
cp -r $REPO/assets/fonts/. "$OUT/fonts/"
cp $REPO/assets/js/gsap.min.js "$OUT/lib/"
cp $REPO/templates/core/{seek_runtime.js,canvas_primitives.js,character_primitives.js} "$OUT/runtime/"
cp $REPO/assets/props/*.{svg,js} "$OUT/props/"
[ -f "$OUT/styles.css" ] || cp $REPO/templates/core/styles.css "$OUT/styles.css"
