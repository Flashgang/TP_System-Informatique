# Maquette : ordonnancement dans un système Linux

Partie 2 du TP. Machine de test : Ubuntu Server 26.04, 4 cœurs, noyau 7.0.

## Installation

```sh
sudo ./installer.sh
```

Le script installe stress-ng, rt-tests, sysstat, perf, htop, Cockpit et node-exporter. Il compile `charge.c` dans `/usr/local/bin/charge` et installe le service `ordo-observ`.

## Observer

- `http://IP:8080`, ordo-observ (`ordo-observ.py`) : cœurs, changements de contexte, processus prêts, et processus avec leur politique, nice et commutations. Le JSON est sur `/donnees.json`.
- `https://IP:9090` : Cockpit.
- `http://IP:9100/metrics` : prometheus-node-exporter.

## Expériences (`experiences/`)

| Script | Sujet | Durée |
|---|---|---|
| 01-nice.sh | parts de CPU selon nice | ~2 min |
| 02-politiques.sh | OTHER / BATCH / IDLE / FIFO | ~30 s |
| 03-rt-sans-fin.sh | boucle FIFO 99, limite RT et fair_server | ~2 min |
| 04-cgroups.sh | cpu.max, cpu.weight, cpuset, systemd-run | ~1 min |
| 05-mesures.sh | vmstat, commutations, perf stat / bench / sched | ~1 min |
| 06-latence.sh | cyclictest, au repos et sous charge (bonus) | ~2 min |
| 07-scenario-jeu.sh | scénarios du jeu avec de vrais processus (bonus) | ~2 min |

Il faut sudo à partir du script 02. Chaque script remet les réglages du noyau à leur valeur de départ en fin d'exécution.

Le programme `charge -n NOM -r 400,300,200 -t T0_NS -a ARRIVEE_MS` alterne les rafales de calcul et les pauses (E/S). Il affiche ses segments sur le CPU (`SEG`) et un bilan (`FIN`).

## Autres dossiers

- `../resultats/` : les sorties obtenues sur notre VM.
- `../outils/` : `graphiques.py` (graphiques), `theorie.js` (Gantt théorique calculé avec le moteur du jeu) et `terminal.py` (captures).
- `../rapport/` : le rapport (`rapport.html` → `Rapport-ordonnancement-linux.pdf`).
