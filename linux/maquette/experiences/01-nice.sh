#!/bin/bash
# Expérience 1 : influence de nice sur le temps CPU obtenu.
# Plusieurs processus de calcul sont placés sur le même cœur (taskset -c 2)
# avec des valeurs de nice différentes ; on mesure la part de CPU de chacun
# et on la compare au poids que le noyau associe à chaque nice.
. "$(dirname "$0")/commun.sh"
CPU=2; DUREE=${DUREE:-20}
nettoyer

# Poids du noyau (kernel/sched/core.c, sched_prio_to_weight) : nice 0 = 1024, chaque cran ≈ ×1,25
poids() { awk -v n=$1 'BEGIN{split("88761 71755 56483 46273 36291 29154 23254 18705 14949 11916 9548 7620 6100 4904 3906 3121 2501 1991 1586 1277 1024 820 655 526 423 335 272 215 172 137 110 87 70 56 45 36 29 23 18 15",w," "); print w[n+21]}'; }

echo "== A. Quatre processus sur le cœur $CPU : nice 0, 5, 10 et 19 (mesure sur ${DUREE} s) =="
pids=(); nices=(0 5 10 19)
for n in "${nices[@]}"; do taskset -c $CPU nice -n $n charge -n nice$n -r 0 >/dev/null & pids+=($!); done
sleep 2
res=$(mesurer $DUREE "${pids[@]}")
somme=0; for n in "${nices[@]}"; do somme=$((somme + $(poids $n))); done
printf "%-6s %-7s %-12s %-12s\n" nice poids "théorique" "mesuré"
i=0; for n in "${nices[@]}"; do
  m=$(echo "$res" | sed -n "$((i+1))p" | cut -d' ' -f2)
  printf "%-6s %-7s %-12s %-12s\n" $n $(poids $n) "$(awk -v p=$(poids $n) -v s=$somme 'BEGIN{printf "%.1f %%", 100*p/s}')" "$m %"
  i=$((i+1)); done
nettoyer

echo
echo "== B. Deux processus sur le cœur $CPU : nice 0 contre nice k (10 s par mesure) =="
printf "%-4s %-14s %-16s %-16s\n" k "rapport théo." "rapport mesuré" "part de nice k"
for k in 0 1 2 3 5 7 10 15 19; do
  taskset -c $CPU charge -n a -r 0 >/dev/null & p1=$!
  taskset -c $CPU nice -n $k charge -n b -r 0 >/dev/null & p2=$!
  sleep 1
  r=$(mesurer 10 $p1 $p2)
  a=$(echo "$r" | sed -n 1p | cut -d' ' -f2); b=$(echo "$r" | sed -n 2p | cut -d' ' -f2)
  awk -v k=$k -v a=$a -v b=$b -v w=$(poids $k) 'BEGIN{printf "%-4s %-14.2f %-16.2f %-16s\n", k, 1024/w, (b>0? a/b : 0), b" %"}'
  kill $p1 $p2; wait 2>/dev/null
done
