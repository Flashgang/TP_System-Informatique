#!/bin/bash
# Expérience 7 (bonus) : rejouer un scénario du « Jeu de l'ordonnanceur » avec de vrais processus.
# 1 tic du jeu = 100 ms. Tous les processus sont sur le cœur 3.
#   FCFS                 -> SCHED_FIFO, même priorité pour tous
#   Round Robin q = 4    -> SCHED_RR, tranche de 400 ms (sched_rr_timeslice_ms)
#   Priorités préemptif  -> SCHED_FIFO, priorité RT = 50 - priorité du jeu (petit = prioritaire)
#   Linux par défaut     -> SCHED_OTHER (EEVDF), pour comparer
. "$(dirname "$0")/commun.sh"
CPU=3; TIC=100; R=~/tp-linux/resultats
RR0=$(cat /proc/sys/kernel/sched_rr_timeslice_ms)
nettoyer
trap 'sudo sysctl -q kernel.sched_rt_runtime_us=950000; sudo sysctl -q kernel.sched_rr_timeslice_ms=$RR0; nettoyer' EXIT
# Sans ça, la limite RT couperait 50 ms par seconde et fausserait le Gantt
sudo sysctl -q kernel.sched_rt_runtime_us=-1

# scénario : nom arrivée priorité rafales (en tics), comme dans le jeu
SCEN_COURS="P1 0 3 8
P2 1 1 4
P3 2 4 9
P4 3 2 5"
SCEN_ES="P1 0 2 4,3,2
P2 1 1 2,2,2,2,1
P3 2 3 6
P4 4 2 1,4,3"

jouer() {   # fichier, scénario, politique ("fifo", "rr", "prio", "other")
  local sortie=$R/jeu-$1.txt; : > $sortie
  local t0=$(python3 -c "import time;print(time.clock_gettime_ns(time.CLOCK_MONOTONIC) + 300000000)")
  while read nom arr prio raf; do
    local ms=$(echo $raf | awk -F, -v t=$TIC '{for(i=1;i<=NF;i++) printf "%s%d", (i>1?",":""), $i*t}')
    case $3 in
      fifo)  pol="-f 10" ;;
      rr)    pol="-r 10" ;;
      prio)  pol="-f $((50 - prio))" ;;
      other) pol="-o 0" ;;
    esac
    sudo taskset -c $CPU chrt $pol charge -n $nom -r $ms -t $t0 -a $((arr * TIC)) > $sortie.$nom &
  done <<< "$2"
  wait
  cat $sortie.* > $sortie; rm -f $sortie.*
  echo "-- $1 ($3) :"; grep FIN $sortie | sort -k2 | awk '{printf "   %s arrivée %6.0f ms  fin %6.0f ms  CPU %5d ms  commutations forcées %s\n", $2, $3, $4, $5, $7}'
}

echo "== Scénario du cours : P1(0, 8) P2(1, 4) P3(2, 9) P4(3, 5), 1 tic = $TIC ms =="
jouer cours-fcfs "$SCEN_COURS" fifo
sudo sysctl -q kernel.sched_rr_timeslice_ms=$((4 * TIC))
jouer cours-rr4 "$SCEN_COURS" rr
sudo sysctl -q kernel.sched_rr_timeslice_ms=$RR0
jouer cours-prio "$SCEN_COURS" prio
jouer cours-other "$SCEN_COURS" other
echo
echo "== Scénario avec E/S (rafales CPU,E/S,CPU...) =="
jouer es-fcfs "$SCEN_ES" fifo
