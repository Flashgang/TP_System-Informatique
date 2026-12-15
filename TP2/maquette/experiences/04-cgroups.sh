#!/bin/bash
# Expérience 4 : limiter et répartir le temps CPU d'un groupe de processus (cgroups v2).
. "$(dirname "$0")/commun.sh"
CG=/sys/fs/cgroup; DUREE=${DUREE:-10}
nettoyer
sudo sh -c "echo +cpu +cpuset > $CG/cgroup.subtree_control"
creer() { sudo mkdir -p $CG/$1; }
mettre() { echo $2 | sudo tee $CG/$1/cgroup.procs >/dev/null; }   # mettre GROUPE PID
supprimer() { for g in "$@"; do [ -d $CG/$g ] && { for p in $(cat $CG/$g/cgroup.procs); do kill $p 2>/dev/null; done; sleep 0.3; sudo rmdir $CG/$g; }; done; }
trap 'nettoyer; supprimer tp-limite tp-a tp-b tp-cpuset' EXIT

echo "== A. Plafond : cpu.max = 20000 100000 (20 ms toutes les 100 ms, soit 20 % d'un cœur) =="
creer tp-limite
echo "20000 100000" | sudo tee $CG/tp-limite/cpu.max >/dev/null
charge -n limite -r 0 >/dev/null & p=$!; mettre tp-limite $p
sleep 1
echo "processus dans tp-limite : $(mesurer $DUREE $p | cut -d' ' -f2) % d'un cœur"
echo "cpu.stat :"; sed 's/^/   /' $CG/tp-limite/cpu.stat | grep -E "usage_usec|nr_periods|nr_throttled|throttled_usec"
kill $p; wait $p 2>/dev/null; supprimer tp-limite
echo

echo "== B. Répartition : le groupe A a 1 processus, le groupe B en a 3, tous sur le cœur 1 =="
creer tp-a; creer tp-b
lancer_groupes() {
  PA=(); PB=()
  taskset -c 1 charge -n a1 -r 0 >/dev/null & PA+=($!); mettre tp-a $!
  for i in 1 2 3; do taskset -c 1 charge -n b$i -r 0 >/dev/null & PB+=($!); mettre tp-b $!; done
  sleep 1
}
afficher() {   # titre
  local r=$(mesurer $DUREE ${PA[@]} ${PB[@]})
  local a=$(echo "$r" | sed -n 1p | cut -d' ' -f2)
  local b=$(echo "$r" | sed -n '2,4p' | awk '{s+=$2} END {print s}')
  printf "%-34s groupe A %5s %%   groupe B %5s %%   (chaque processus de B : %s)\n" "$1" $a $b "$(echo "$r" | sed -n '2,4p' | cut -d' ' -f2 | tr '\n' ' ')"
}
echo 100 | sudo tee $CG/tp-a/cpu.weight $CG/tp-b/cpu.weight >/dev/null
lancer_groupes; afficher "cpu.weight A=100, B=100 :"
echo 300 | sudo tee $CG/tp-a/cpu.weight >/dev/null; sleep 1; afficher "cpu.weight A=300, B=100 :"
kill ${PA[@]} ${PB[@]}; wait 2>/dev/null
echo "Pour comparer, sans groupes chacun des 4 processus aurait 25 %, donc 75 % pour B."
supprimer tp-a tp-b
echo

echo "== C. cpuset : enfermer un groupe sur un seul cœur =="
creer tp-cpuset
echo 0 | sudo tee $CG/tp-cpuset/cpuset.cpus >/dev/null
for i in 1 2; do charge -n cs$i -r 0 >/dev/null & mettre tp-cpuset $!; done
sleep 2
ps -o pid,psr,pcpu,comm -p $(cat $CG/tp-cpuset/cgroup.procs | tr '\n' ',' | sed 's/,$//')
echo "(colonne PSR = cœur utilisé : les deux processus restent sur le cœur 0 et se le partagent)"
supprimer tp-cpuset
echo

echo "== D. La même chose avec systemd : systemd-run -p CPUQuota=50% =="
sudo systemd-run --unit=tp-quota -p CPUQuota=50% /usr/local/bin/charge -n quota -r 0 >/dev/null 2>&1
sleep 1; p=$(systemctl show -p MainPID --value tp-quota)
echo "cpu.max de l'unité : $(cat $CG/system.slice/tp-quota.service/cpu.max)"
echo "processus de l'unité tp-quota : $(mesurer $DUREE $p | cut -d' ' -f2) % d'un cœur"
sudo systemctl stop tp-quota
