#!/bin/bash
# Expérience 3 : un processus temps réel qui ne rend jamais la main.
# On ne sature qu'UN cœur (le 3) : les trois autres gardent la machine utilisable.
. "$(dirname "$0")/commun.sh"
CPU=3; DUREE=${DUREE:-10}
FS=/sys/kernel/debug/sched/fair_server/cpu$CPU
restaurer() {
  sudo sysctl -q kernel.sched_rt_runtime_us=950000
  echo 50000000 | sudo tee $FS/runtime >/dev/null
  sudo pkill -f "charge -n boucle"; nettoyer
}
trap restaurer EXIT
nettoyer

echo "== Protection 1 : il faut des droits pour passer en temps réel =="
echo "\$ ulimit -r   (priorité temps réel maximale autorisée à l'utilisateur)"; ulimit -r
echo "\$ chrt -f 10 charge ...   (sans sudo)"
chrt -f 10 charge -n test -r 10 2>&1 | head -1
echo

mesure_other() {   # titre
  taskset -c $CPU charge -n other -r 0 >/dev/null & local o=$!
  sleep 1
  local r=$(mesurer $DUREE $o $(pgrep -f "^charge -n boucle"))
  echo "$1 : boucle FIFO $(echo "$r" | sed -n 2p | cut -d' ' -f2) %   |   processus normal $(echo "$r" | sed -n 1p | cut -d' ' -f2) %"
  # latence de réveil d'un processus normal sur ce cœur (300 réveils toutes les 10 ms)
  # (15 réveils ; arrêté au bout de 25 s : si le processus normal ne se réveille plus jamais, cyclictest resterait bloqué)
  local l=$(sudo timeout -s KILL 25 cyclictest -q -a $CPU -i 10000 -l 15 2>/dev/null | awk '/Max:/{for(i=1;i<=NF;i++) if($i=="Max:") print $(i+1)}')
  if [ -n "$l" ]; then echo "      latence de réveil d'un processus normal sur ce cœur : max $l µs"
  else echo "      latence de réveil d'un processus normal sur ce cœur : pas un seul réveil complet en 25 s"; fi
  # un processus affamé ne peut même pas mourir : il lui faut du CPU pour traiter le signal.
  # On rend donc sa part au fair_server avant de l'arrêter.
  echo 50000000 | sudo tee $FS/runtime >/dev/null
  kill $o; wait $o 2>/dev/null
}

echo "== Une boucle infinie SCHED_FIFO priorité 99 sur le cœur $CPU, plus un processus normal sur le même cœur =="
sudo taskset -c $CPU chrt -f 99 charge -n boucle -r 0 >/dev/null &
sleep 1
echo "Réglages : sched_rt_runtime_us=$(cat /proc/sys/kernel/sched_rt_runtime_us) / sched_rt_period_us=$(cat /proc/sys/kernel/sched_rt_period_us), fair_server cpu$CPU runtime=$(sudo cat $FS/runtime) ns / period=$(sudo cat $FS/period) ns"
mesure_other "1. Réglages par défaut                      "

sudo sysctl -q kernel.sched_rt_runtime_us=-1
mesure_other "2. Limite RT désactivée (rt_runtime = -1)   "

echo 0 | sudo tee $FS/runtime >/dev/null
mesure_other "3. Limite RT ET fair_server désactivés      "
echo
echo "Pendant tout ce temps, les cœurs 0 à 2 restent libres : la machine répond normalement."
