#!/bin/sh
# Installe la maquette du TP sur une Ubuntu (testé sur Ubuntu 26.04, noyau 7.0, 4 cœurs).
# A lancer depuis le dossier de la maquette : sudo ./installer.sh
set -e
apt-get update -qq
# stress-ng : génération de charge ; rt-tests : cyclictest (latence) ;
# sysstat : pidstat, mpstat, sar ; cockpit et node-exporter : supervision ;
# aha + tmux : captures de terminal ; gcc : compilation du processus de test
DEBIAN_FRONTEND=noninteractive apt-get install -y stress-ng rt-tests sysstat cockpit \
    prometheus-node-exporter aha tmux gcc make python3-matplotlib linux-tools-$(uname -r)

# Processus de test
gcc -O2 -Wall -o charge charge.c
install -m 755 charge /usr/local/bin/charge

# Collecte sysstat toutes les 10 minutes (historique consultable avec sar)
sed -i 's/^ENABLED=.*/ENABLED="true"/' /etc/default/sysstat
systemctl enable --now sysstat

# Service ordo-observ (page web sur le port 8080)
install -d /opt/ordo-observ
install -m 755 ordo-observ.py /opt/ordo-observ/ordo-observ.py
install -m 644 ordo-observ.service /etc/systemd/system/ordo-observ.service
systemctl daemon-reload
systemctl enable --now ordo-observ cockpit.socket prometheus-node-exporter
echo "Supervision : http://$(hostname -I | cut -d' ' -f1):8080 (ordo-observ), :9090 (Cockpit), :9100/metrics (node-exporter)"
