#!/usr/bin/env python3
"""
Graphiques du rapport, à partir des fichiers de ../resultats (copiés depuis la VM)
et du Gantt théorique calculé par le moteur du jeu (theorie.json).
Besoin de matplotlib : python3 -m pip install matplotlib
"""
import json, os, re
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

ICI = os.path.dirname(os.path.abspath(__file__))
RES = os.path.join(ICI, '..', 'resultats')
OUT = os.path.join(ICI, '..', 'rapport', 'captures')
os.makedirs(OUT, exist_ok=True)
plt.rcParams.update({'font.size': 10, 'font.family': 'Helvetica', 'axes.spines.top': False, 'axes.spines.right': False})
COUL = {'P1': '#d1495b', 'P2': '#2e86ab', 'P3': '#edae49', 'P4': '#3b9a5b'}
lire = lambda n: open(os.path.join(RES, n), encoding='utf-8').read()


def nice():
    t = lire('01-nice.txt')
    a = re.findall(r'^(\d+)\s+(\d+)\s+([\d.]+) %\s+([\d.]+) %', t, re.M)
    b = re.findall(r'^(\d+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+) %', t, re.M)
    fig, (g1, g2) = plt.subplots(1, 2, figsize=(10, 3.4))
    x = range(len(a))
    g1.bar([i - .2 for i in x], [float(r[2]) for r in a], .4, label='théorique (poids du noyau)', color='#c9c8c3')
    g1.bar([i + .2 for i in x], [float(r[3]) for r in a], .4, label='mesuré', color='#1f4e79')
    for i, r in enumerate(a):
        g1.text(i + .2, float(r[3]) + 1.5, r[3] + ' %', ha='center', fontsize=8.5)
    g1.set_xticks(list(x), ['nice ' + r[0] for r in a]); g1.set_ylabel('part du cœur (%)')
    g1.set_title('4 processus sur un même cœur'); g1.legend(frameon=False, fontsize=8.5)
    k = [int(r[0]) for r in b]
    g2.plot(k, [float(r[1]) for r in b], '-', color='#c9c8c3', lw=4, label='théorique : 1,25^k')
    g2.plot(k, [float(r[2]) for r in b], 'o', color='#1f4e79', label='mesuré')
    g2.set_yscale('log'); g2.set_xlabel('écart de nice k'); g2.set_ylabel('rapport des temps CPU')
    g2.set_title('nice 0 contre nice k'); g2.legend(frameon=False, fontsize=8.5)
    fig.tight_layout(); fig.savefig(os.path.join(OUT, 'g-nice.png'), dpi=160); plt.close(fig)


def segs_reels(nom):
    segs, fins = [], {}
    for l in lire(f'jeu-{nom}.txt').splitlines():
        m = l.split()
        if m and m[0] == 'SEG':
            segs.append((m[1], float(m[2]) / 100, float(m[3]) / 100))      # en tics de 100 ms
        elif m and m[0] == 'FIN':
            fins[m[1]] = (float(m[2]) / 100, float(m[3]) / 100)
    return segs, fins


def gantt():
    theo = json.load(open(os.path.join(ICI, 'theorie.json')))
    cas = [('cours-fcfs', 'FCFS → SCHED_FIFO (même priorité)'),
           ('cours-rr4', 'Round Robin q = 4 → SCHED_RR (tranche 400 ms)'),
           ('cours-prio', 'Priorités préemptif → SCHED_FIFO (priorités différentes)'),
           ('es-fcfs', 'FCFS avec E/S → SCHED_FIFO + sommeils')]
    fig, axes = plt.subplots(len(cas), 1, figsize=(10, 1.55 * len(cas) + .4))
    for ax, (nom, titre) in zip(axes, cas):
        reels, _ = segs_reels(nom)
        for s in theo[nom]['segs']:
            ax.barh(1, s[2] - s[1], left=s[1], height=.7, color=COUL[s[0]], edgecolor='white')
            ax.text((s[1] + s[2]) / 2, 1, s[0], ha='center', va='center', color='white', fontsize=8, weight='bold')
        for n, d, f in reels:
            if f - d > 0.005:
                ax.barh(0, f - d, left=d, height=.7, color=COUL[n])
        # étiquettes des segments réels assez longs
        for n, d, f in reels:
            if f - d > 0.6:
                ax.text((d + f) / 2, 0, n, ha='center', va='center', color='white', fontsize=8, weight='bold')
        ax.set_yticks([0, 1], ['Linux (mesuré)', 'jeu (théorie)'])
        ax.set_title(titre, fontsize=9.5, loc='left')
        ax.set_xlim(0, 27); ax.tick_params(axis='y', length=0)
    axes[-1].set_xlabel('temps (tics de 100 ms)')
    fig.tight_layout(); fig.savefig(os.path.join(OUT, 'g-jeu.png'), dpi=160); plt.close(fig)

    # Le même scénario avec l'ordonnanceur par défaut (EEVDF), zoom sur une seconde
    reels, _ = segs_reels('cours-other')
    fig, (g1, g2) = plt.subplots(2, 1, figsize=(10, 2.6))
    for ax, (a, b) in ((g1, (0, 27)), (g2, (5, 6))):
        for i, p in enumerate(['P1', 'P2', 'P3', 'P4']):
            for n, d, f in reels:
                if n == p:
                    ax.barh(3 - i, f - d, left=d, height=.7, color=COUL[p])
        ax.set_yticks([3, 2, 1, 0], ['P1', 'P2', 'P3', 'P4']); ax.set_xlim(a, b)
    g1.set_title('SCHED_OTHER (EEVDF) : tout le scénario', fontsize=9.5, loc='left')
    g2.set_title('zoom de t = 5 à t = 6 (100 ms) : les tranches font environ 2 à 3 ms', fontsize=9.5, loc='left')
    g2.set_xlabel('temps (tics de 100 ms)')
    fig.tight_layout(); fig.savefig(os.path.join(OUT, 'g-jeu-other.png'), dpi=160); plt.close(fig)


def latence():
    fig, ax = plt.subplots(figsize=(10, 3.4))
    for f, nom, c, st in (('repos-other', 'repos, SCHED_OTHER', '#9bb7d4', '-'),
                          ('repos-fifo', 'repos, SCHED_FIFO 90', '#1f4e79', '-'),
                          ('charge-other', 'charge, SCHED_OTHER', '#f0a39b', '-'),
                          ('charge-fifo', 'charge, SCHED_FIFO 90', '#b3261e', '-')):
        chemin = os.path.join(RES, f'cyclic-{f}.txt')
        if not os.path.exists(chemin):
            continue
        xs, ys = [], []
        for l in open(chemin):
            m = l.split()
            if len(m) >= 2 and m[0].isdigit() and int(m[1]) > 0:
                xs.append(int(m[0])); ys.append(int(m[1]))
        ax.plot(xs, ys, st, color=c, label=nom, lw=1.4)
    ax.set_yscale('log'); ax.set_xscale('symlog', linthresh=10)
    ax.set_xlabel('latence de réveil (µs)'); ax.set_ylabel('nombre de réveils')
    ax.legend(frameon=False, fontsize=8.5); ax.set_title('Histogramme des latences (cyclictest, 30 s par courbe)', fontsize=10, loc='left')
    fig.tight_layout(); fig.savefig(os.path.join(OUT, 'g-latence.png'), dpi=160); plt.close(fig)


if __name__ == '__main__':
    for f in (nice, gantt, latence):
        try:
            f(); print('ok', f.__name__)
        except Exception as e:
            print('ERREUR', f.__name__, e)
