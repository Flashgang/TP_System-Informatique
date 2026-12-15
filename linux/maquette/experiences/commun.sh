#!/bin/bash
# Fonctions communes aux expériences (à sourcer)
# Temps CPU consommé par un processus, en ticks (1 tick = 10 ms ici, CLK_TCK = 100)
ticks() { awk '{print $14 + $15}' /proc/$1/stat; }

# mesurer DUREE PID... : affiche la part de CPU (en % d'un cœur) de chaque PID sur DUREE secondes
mesurer() {
  local duree=$1; shift
  local pids=("$@") avant=() p i
  for p in "${pids[@]}"; do avant+=("$(ticks $p)"); done
  sleep "$duree"
  for i in "${!pids[@]}"; do
    echo "${pids[$i]} $(( $(ticks ${pids[$i]}) - ${avant[$i]} ))"
  done | awk -v d="$duree" -v hz="$(getconf CLK_TCK)" '{printf "%s %.1f\n", $1, 100 * $2 / hz / d}'
}

# Arrête proprement tous les processus de test
nettoyer() { pkill -f "charge -n" 2>/dev/null; pkill stress-ng 2>/dev/null; sleep 0.5; }
