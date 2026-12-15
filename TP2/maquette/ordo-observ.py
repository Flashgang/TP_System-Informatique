#!/usr/bin/env python3
"""
ordo-observ : petit service d'observation de l'ordonnanceur (TP Systèmes informatiques).

Toutes les secondes, il lit /proc et garde les 10 dernières minutes :
  - occupation de chaque cœur (/proc/stat)
  - changements de contexte par seconde (ligne ctxt de /proc/stat)
  - processus prêts (procs_running) et bloqués (procs_blocked)
  - charge moyenne (/proc/loadavg) et pression CPU (/proc/pressure/cpu)
  - les processus qui consomment le plus, avec leur politique, priorité et nice

Il sert une page web sur le port 8080 (rafraîchie toutes les 2 s) et les
données brutes en JSON sur /donnees.json. Il n'utilise que la bibliothèque standard.
"""
import json, os, threading, time
from collections import deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = 8080
HISTO = 600                       # secondes gardées
POLITIQUES = {0: 'OTHER', 1: 'FIFO', 2: 'RR', 3: 'BATCH', 5: 'IDLE', 6: 'DEADLINE', 7: 'EXT'}
TICKS = os.sysconf('SC_CLK_TCK')

histo = deque(maxlen=HISTO)
procs_courants = []
verrou = threading.Lock()


def lire_stat():
    cpus, ctxt, running, blocked = {}, 0, 0, 0
    with open('/proc/stat') as f:
        for ligne in f:
            m = ligne.split()
            if m[0].startswith('cpu') and m[0] != 'cpu':
                v = list(map(int, m[1:]))
                cpus[m[0]] = (sum(v), v[3] + v[4])         # total, inactif (idle + iowait)
            elif m[0] == 'ctxt':
                ctxt = int(m[1])
            elif m[0] == 'procs_running':
                running = int(m[1])
            elif m[0] == 'procs_blocked':
                blocked = int(m[1])
    return cpus, ctxt, running, blocked


def lire_psi():
    try:
        with open('/proc/pressure/cpu') as f:
            return float(f.readline().split()[1].split('=')[1])
    except OSError:
        return 0.0


def lire_processus():
    """Temps CPU cumulé et infos d'ordonnancement de chaque processus."""
    res = {}
    for pid in os.listdir('/proc'):
        if not pid.isdigit():
            continue
        try:
            with open(f'/proc/{pid}/stat') as f:
                s = f.read()
            nom = s[s.index('(') + 1:s.rindex(')')]
            champs = s[s.rindex(')') + 2:].split()
            # champs[0] = état (champ 3 du man proc)
            temps = int(champs[11]) + int(champs[12])          # utime + stime
            nice = int(champs[16])
            rtprio = int(champs[37])
            politique = int(champs[38])
            cpu = int(champs[36])
            vol = invol = 0
            with open(f'/proc/{pid}/status') as f:
                for l in f:
                    if l.startswith('voluntary_ctxt_switches'):
                        vol = int(l.split()[1])
                    elif l.startswith('nonvoluntary_ctxt_switches'):
                        invol = int(l.split()[1])
            res[int(pid)] = dict(nom=nom, etat=champs[0], temps=temps, nice=nice, rtprio=rtprio,
                                 politique=POLITIQUES.get(politique, str(politique)), cpu=cpu,
                                 vol=vol, invol=invol)
        except (OSError, ValueError, IndexError):
            continue
    return res


def collecter():
    global procs_courants
    avant_cpus, avant_ctxt, _, _ = lire_stat()
    avant_procs = lire_processus()
    avant_t = time.time()
    while True:
        time.sleep(1)
        cpus, ctxt, running, blocked = lire_stat()
        procs = lire_processus()
        t = time.time()
        dt = t - avant_t
        occup = {}
        for c, (tot, inact) in cpus.items():
            t0, i0 = avant_cpus.get(c, (tot, inact))
            d = tot - t0
            occup[c] = round(100 * (1 - (inact - i0) / d), 1) if d else 0.0
        with open('/proc/loadavg') as f:
            charge = float(f.read().split()[0])
        point = dict(t=round(t), cs=round((ctxt - avant_ctxt) / dt), prets=running, bloques=blocked,
                     charge=charge, psi=lire_psi(), cpus=occup)
        liste = []
        for pid, p in procs.items():
            a = avant_procs.get(pid)
            if not a:
                continue
            pct = 100 * (p['temps'] - a['temps']) / TICKS / dt
            if pct >= 0.5:
                liste.append(dict(pid=pid, pct=round(pct, 1), **{k: p[k] for k in
                              ('nom', 'etat', 'nice', 'rtprio', 'politique', 'cpu', 'vol', 'invol')}))
        liste.sort(key=lambda x: -x['pct'])
        with verrou:
            histo.append(point)
            procs_courants = liste[:15]
        avant_cpus, avant_ctxt, avant_procs, avant_t = cpus, ctxt, procs, t


def courbe(valeurs, hauteur=70, largeur=520, maxi=None, couleur='#1f4e79'):
    if not valeurs:
        return ''
    m = maxi or max(max(valeurs), 1)
    pas = largeur / max(len(valeurs) - 1, 1)
    pts = ' '.join(f'{i * pas:.1f},{hauteur - v / m * hauteur:.1f}' for i, v in enumerate(valeurs))
    return (f'<svg width="{largeur}" height="{hauteur}" class="courbe"><polyline points="{pts}" fill="none" '
            f'stroke="{couleur}" stroke-width="1.6"/></svg>')


def page():
    with verrou:
        h = list(histo)[-120:]
        procs = list(procs_courants)
    if not h:
        return '<p>Collecte en cours…</p>'
    der = h[-1]
    noms_cpus = sorted(der['cpus'])
    barres = ''.join(
        f'<div class="coeur"><span>{c}</span><div class="jauge"><i style="width:{der["cpus"][c]}%"></i></div>'
        f'<b>{der["cpus"][c]:.0f} %</b></div>' for c in noms_cpus)
    lignes = ''.join(
        f'<tr><td>{p["pid"]}</td><td>{p["nom"]}</td><td class="pol-{p["politique"]}">{p["politique"]}</td>'
        f'<td>{p["rtprio"] if p["politique"] in ("FIFO", "RR") else "-"}</td><td>{p["nice"]}</td>'
        f'<td>{p["cpu"]}</td><td>{p["etat"]}</td><td><b>{p["pct"]}</b></td><td>{p["vol"]}</td><td>{p["invol"]}</td></tr>'
        for p in procs)
    with open('/proc/sys/kernel/sched_rt_runtime_us') as f:
        rt = int(f.read())
    return f'''
<div class="grille">
  <section><h2>Occupation des cœurs</h2>{barres}</section>
  <section><h2>Système</h2>
    <p>Charge moyenne (1 min) <b>{der["charge"]}</b> · processus prêts <b>{der["prets"]}</b> · bloqués <b>{der["bloques"]}</b></p>
    <p>Pression CPU (PSI, 10 s) <b>{der["psi"]} %</b> · limite temps réel <b>{"désactivée" if rt < 0 else f"{rt/10000:.0f} %"}</b></p>
  </section>
  <section><h2>Changements de contexte par seconde <small>dernier : {der["cs"]}</small></h2>{courbe([p["cs"] for p in h])}</section>
  <section><h2>Processus prêts (file d'exécution) <small>dernier : {der["prets"]}</small></h2>{courbe([p["prets"] for p in h], couleur="#b3261e")}</section>
</div>
<section><h2>Processus les plus actifs</h2>
<table><thead><tr><th>PID</th><th>Commande</th><th>Politique</th><th>Prio RT</th><th>Nice</th><th>Cœur</th><th>État</th><th>% CPU</th><th>Commut. volontaires</th><th>Commut. forcées</th></tr></thead>
<tbody>{lignes}</tbody></table></section>'''


STYLE = '''body{font:14px/1.45 -apple-system,"Segoe UI",Roboto,Arial,sans-serif;margin:0;background:#f7f7f5;color:#1c1d21}
header{padding:14px 28px;border-bottom:1px solid #e3e2de;background:#fff;display:flex;justify-content:space-between;align-items:baseline}
header h1{margin:0;font-size:18px}header span{color:#74747b;font-size:13px}
main{padding:18px 28px;max-width:1150px}.grille{display:grid;grid-template-columns:1fr 1fr;gap:14px}
section{background:#fff;border:1px solid #e3e2de;border-radius:10px;padding:12px 16px;margin-bottom:14px}
h2{font-size:14px;margin:0 0 8px}small{color:#74747b;font-weight:normal}
.coeur{display:flex;align-items:center;gap:10px;margin:5px 0}.coeur span{width:40px;color:#74747b}
.jauge{flex:1;height:12px;background:#eeede9;border-radius:6px;overflow:hidden}.jauge i{display:block;height:100%;background:#1f4e79}
.coeur b{width:50px;text-align:right}table{width:100%;border-collapse:collapse;font-size:13px}
th{text-align:left;color:#74747b;font-weight:500;border-bottom:1px solid #1c1d21;padding:4px 6px}
td{border-bottom:1px solid #eeede9;padding:4px 6px;font-variant-numeric:tabular-nums}
.pol-FIFO,.pol-RR{color:#b3261e;font-weight:600}.pol-IDLE,.pol-BATCH{color:#2f7d4a;font-weight:600}'''


class Gestion(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path.startswith('/donnees.json'):
            with verrou:
                corps = json.dumps(dict(historique=list(histo), processus=procs_courants)).encode()
            type_ = 'application/json'
        else:
            nom = os.uname().nodename
            corps = (f'<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>ordo-observ</title>'
                     f'<meta http-equiv="refresh" content="2"><style>{STYLE}</style></head><body>'
                     f'<header><h1>ordo-observ · {nom}</h1><span>{time.strftime("%H:%M:%S")} · {os.cpu_count()} cœurs · '
                     f'noyau {os.uname().release}</span></header><main>{page()}</main></body></html>').encode()
            type_ = 'text/html; charset=utf-8'
        self.send_response(200)
        self.send_header('Content-Type', type_)
        self.send_header('Content-Length', str(len(corps)))
        self.end_headers()
        self.wfile.write(corps)

    def log_message(self, *args):
        pass


if __name__ == '__main__':
    threading.Thread(target=collecter, daemon=True).start()
    ThreadingHTTPServer(('0.0.0.0', PORT), Gestion).serve_forever()
