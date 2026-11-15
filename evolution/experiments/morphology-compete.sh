#!/bin/sh
# Competition assays over the saved evolve-*.json samples (8 seeds). Run from the project root after
# the evolve runs:  sh experiments/morphology-compete.sh
R=experiments/results/morphology
f() { echo "$R/evolve-$1-s$2.json"; }
{
for s in 1 2 3 4 5 6 7 8; do
  n=$(( s % 8 + 1 ))
  echo "knockout-morph functional $(f functional $s) knockout-morph $s"
  echo "knockout-ctrl functional $(f functional $s) knockout-ctrl $s"
  echo "null-functional functional $(f functional $s) $(f functional $n) $s"
  echo "both-vs-morphonly functional $(f functional $s) $(f morph-only $s) $s"
  echo "both-vs-ctrlonly functional $(f functional $s) $(f ctrl-only $s) $s"
  for pair in "sparse uniform" "sparse fine" "uniform fine"; do
    set -- $pair
    echo "home-$1-vs-$2 $1 $(f $1 $s) $(f $2 $s) $s"
    echo "home-$2-vs-$1 $2 $(f $2 $s) $(f $1 $s) $s"
  done
  for pair in "sparse uniform" "uniform sparse"; do
    set -- $pair
    echo "native-$1-vs-body-of-$2 $1 $(f $1 $s) chimera-body:$(f $2 $s) $s"
    echo "native-$1-vs-ctrl-of-$2 $1 $(f $1 $s) chimera-ctrl:$(f $2 $s) $s"
  done
done
} | xargs -P 10 -L 1 sh -c 'npx vite-node experiments/morphology.ts -- compete "$0" "$1" "$2" "$3" "$4" 2>&1 | tail -1'
