#!/bin/sh
# re-pull the gadgets that live in their own repos
r=https://raw.githubusercontent.com/cgPonkotsu
g(){ curl -fsSL "$r/$1" -o "$2" && echo "$2"; }
g minecraft-template-previewer/HEAD/schematic_previewer.html schematic/index.html
g cg-sprite-editor/HEAD/cg-sprite-editor.html sprites/index.html
g ugly-theme-generator/HEAD/ugly-theme-generator.html uglytheme/index.html
g pngShredder/HEAD/shredder.html shredder/index.html
g rename-angel/HEAD/rename_angel_village.html renameangel/index.html
for f in index.html script.js styles.css LICENSE; do g 88x31-button-maker/HEAD/$f button/$f; done
g cg-splineworld/HEAD/cg_splineworld.html splineworld/index.html
g cg-terrain-mixtape/HEAD/cg_terrain_mixtape%283%29.html mixtape/index.html
