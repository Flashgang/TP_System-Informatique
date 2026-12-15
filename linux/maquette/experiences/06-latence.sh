#!/bin/bash
# Expérience 6 (bonus) : latence d'ordonnancement au repos puis sous charge.
# cyclictest se réveille toutes les 1 ms et mesure le retard de chaque réveil.
. "$(dirname "$0")/commun.sh"
DUREE=${DUREE:-30}; R=~/tp-linux/resultats
nettoyer; trap nettoyer EXIT
cycl() {   # fichier, titre, options
  sudo cyclictest -m -q -t1 -a 1 -i 1000 -D $DUREE -h 3000 $3 > "$R/cyclic-$1.txt" 2>/dev/null
  awk -v n="$2" '/# Min Latencies/{mi=$NF} /# Avg Latencies/{av=$NF} /# Max Latencies/{ma=$NF}
       /^[0-9]/{h[$1]=$2; tot+=$2}
       END{c=0; for(i=0;i<3000;i++){c+=h[sprintf("%06d",i)]; if(!p99 && c>=0.99*tot) p99=i; if(!p999 && c>=0.999*tot) p999=i}
           printf "%-34s min %4d  moy %5d  99 %% %5d  99,9 %% %5d  max %6d   (µs)\n", n, mi, av, p99, p999, ma}' "$R/cyclic-$1.txt"
}
echo "== cyclictest, $DUREE s par mesure, réveil toutes les 1 ms, sur le cœur 1 =="
cycl repos-other  "repos, SCHED_OTHER"     ""
cycl repos-fifo   "repos, SCHED_FIFO 90"   "-p 90"
stress-ng --cpu 8 --io 2 --vm 2 --vm-bytes 256M --timeout $((DUREE * 2 + 10)) >/dev/null 2>&1 &
sleep 3
cycl charge-other "charge, SCHED_OTHER"    ""
cycl charge-fifo  "charge, SCHED_FIFO 90"  "-p 90"
