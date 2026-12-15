#!/bin/bash
# Expérience 2 : les politiques d'ordonnancement de Linux.
. "$(dirname "$0")/commun.sh"
CPU=3; DUREE=${DUREE:-15}
nettoyer

echo "== Politiques disponibles (chrt -m) =="
chrt -m
echo "Tranche de temps SCHED_RR : $(cat /proc/sys/kernel/sched_rr_timeslice_ms) ms"
echo

echo "== A. SCHED_OTHER, SCHED_BATCH et SCHED_IDLE sur le même cœur (${DUREE} s) =="
taskset -c $CPU chrt -o 0 charge -n other -r 0 >/dev/null & a=$!
taskset -c $CPU chrt -b 0 charge -n batch -r 0 >/dev/null & b=$!
taskset -c $CPU chrt -i 0 charge -n idle  -r 0 >/dev/null & c=$!
sleep 1; r=$(mesurer $DUREE $a $b $c)
paste <(printf "OTHER\nBATCH\nIDLE\n") <(echo "$r" | cut -d' ' -f2) | awk '{printf "%-8s %s %%\n", $1, $2}'
nettoyer; echo

echo "== B. Un processus SCHED_FIFO (priorité 10) contre un SCHED_OTHER sur le même cœur (${DUREE} s) =="
taskset -c $CPU charge -n other -r 0 >/dev/null & a=$!
sleep 0.5
sudo taskset -c $CPU chrt -f 10 charge -n fifo -r 0 >/dev/null & sleep 0.5; b=$(pgrep -f "^charge -n fifo")
r=$(mesurer $DUREE $b $a)
paste <(printf "FIFO\nOTHER\n") <(echo "$r" | cut -d' ' -f2) | awk '{printf "%-8s %s %%\n", $1, $2}'
sudo pkill -f "charge -n fifo"; nettoyer
