#!/bin/bash
# Expérience 5 : quantifier l'activité de l'ordonnanceur.
. "$(dirname "$0")/commun.sh"
nettoyer
trap nettoyer EXIT

echo "== A. vmstat au repos (colonnes r = processus prêts, cs = changements de contexte par seconde) =="
vmstat 1 6 | sed -n '1,2p;4,$p'
echo
echo "== B. vmstat sous charge : stress-ng --cpu 8 (2 processus de calcul par cœur) =="
stress-ng --cpu 8 --timeout 12 >/dev/null 2>&1 &
sleep 2; vmstat 1 6 | sed -n '1,2p;4,$p'
wait
echo

echo "== C. Commutations volontaires et forcées (5 s, sur le cœur 1) =="
taskset -c 1 charge -n calcul1 -r 0 >/dev/null & c1=$!
taskset -c 1 charge -n calcul2 -r 0 >/dev/null & c2=$!
taskset -c 1 bash -c 'while :; do sleep 0.01; done' & e=$!
sleep 5
printf "%-34s %-14s %-14s\n" "processus" "volontaires" "forcées"
for p in $c1 $e; do
  n=$( [ $p = $e ] && echo "boucle sleep 10 ms (type E/S)" || echo "charge (calcul pur)")
  printf "%-34s %-14s %-14s\n" "$n" "$(awk '/^voluntary/{print $2}' /proc/$p/status)" "$(awk '/^nonvoluntary/{print $2}' /proc/$p/status)"
done
kill $c1 $c2 $e; wait 2>/dev/null
echo

echo "== D. perf stat sur toute la machine pendant 5 s, avec stress-ng --cpu 8 =="
stress-ng --cpu 8 --timeout 8 >/dev/null 2>&1 &
sleep 1
sudo perf stat -a -e context-switches,cpu-migrations,task-clock sleep 5 2>&1 | grep -E "context|migrations|task-clock|elapsed"
wait
echo

echo "== E. Coût d'un aller-retour entre deux processus (perf bench sched pipe, 200 000 échanges) =="
echo "-- les deux processus sur le même cœur :"
taskset -c 1 perf bench sched pipe -l 200000 2>&1 | grep -E "Total time|usecs/op"
echo "-- sur deux cœurs différents :"
taskset -c 1,2 perf bench sched pipe -l 200000 2>&1 | grep -E "Total time|usecs/op"
echo

echo "== F. Latence d'ordonnancement par tâche (perf sched, 5 s avec stress-ng --cpu 8) =="
stress-ng --cpu 8 --timeout 8 >/dev/null 2>&1 &
sleep 1
cd /tmp && sudo perf sched record -q -a -o /tmp/perf-sched.data sleep 5 >/dev/null 2>&1
sudo perf sched latency -i /tmp/perf-sched.data --sort max 2>/dev/null | head -14
wait
