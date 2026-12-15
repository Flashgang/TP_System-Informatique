#!/usr/bin/env python3
"""
Capture « terminal » : lance des commandes sur la VM par SSH et rend leur
vraie sortie en image (fenêtre de terminal), pour le rapport.

  terminal.py NOM 'commande 1' ['commande 2' ...]   -> captures/NOM.png
  terminal.py --tmux NOM 'commande' SECONDES        -> écran plein (htop...) après SECONDES

Les couleurs ANSI sont converties par `aha` sur la VM.
"""
import html, os, subprocess, sys

HOTE = 'system@192.168.64.2'
ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(ICI, '..', 'rapport', 'captures')
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
INVITE = 'system@linuxserv:~/tp-linux$'


def ssh(cmd):
    r = subprocess.run(['ssh', '-o', 'BatchMode=yes', HOTE, cmd], capture_output=True, text=True)
    return r.stdout + r.stderr


def rendre(nom, corps_html, nb_lignes, largeur=1060):
    page = f'''<!DOCTYPE html><html><head><meta charset="utf-8"><style>
body{{margin:0;background:#fff}}
.fen{{margin:10px;border-radius:9px;overflow:hidden;box-shadow:0 0 0 1px #c9c9c9}}
.barre{{background:#e9e8e6;height:26px;display:flex;align-items:center;padding:0 10px;gap:7px;font:12px -apple-system,sans-serif;color:#555}}
.barre i{{width:11px;height:11px;border-radius:50%;display:inline-block}}
.barre span{{margin-left:auto;margin-right:auto}}
pre{{margin:0;background:#1e1f24;color:#e6e6e6;font:13px/17px Menlo,ui-monospace,monospace;padding:10px 14px;white-space:pre-wrap;word-break:break-all}}
.inv{{color:#8fd18f}}.cmd{{color:#fff;font-weight:bold}}
</style></head><body><div class="fen"><div class="barre"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i><span>system@linuxserv — ssh</span></div><pre>{corps_html}</pre></div></body></html>'''
    chemin_html = os.path.join('/tmp', f'term-{nom}.html')
    with open(chemin_html, 'w') as f:
        f.write(page)
    hauteur = 20 + 26 + 20 + nb_lignes * 17 + 14
    os.makedirs(SORTIE, exist_ok=True)
    subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars',
                    f'--window-size={largeur + 20},{hauteur}', f'--screenshot={os.path.join(SORTIE, nom + ".png")}',
                    'file://' + chemin_html], capture_output=True)


def compter_lignes(texte, colonnes=124):
    return sum(max(1, -(-len(l) // colonnes)) for l in texte.split('\n'))


def main():
    args = sys.argv[1:]
    if args[0] == '--tmux':
        nom, cmd, attente = args[1], args[2], args[3]
        sortie = ssh(f"tmux kill-session -t cap 2>/dev/null; tmux new-session -d -s cap -x 150 -y 34 '{cmd}'; "
                     f"sleep {attente}; tmux capture-pane -e -p -t cap | aha --no-header; tmux kill-session -t cap")
        rendre(nom, sortie.rstrip('\n'), 34, largeur=1160)
        return
    nom, commandes = args[0], args[1:]
    morceaux, brut = [], ''
    for c in commandes:
        sortie = ssh(f'cd ~/tp-linux 2>/dev/null; ( {c} ) 2>&1 | aha --no-header')
        morceaux.append(f'<span class="inv">{INVITE}</span> <span class="cmd">{html.escape(c)}</span>\n{sortie.rstrip()}')
        brut += c + '\n' + html.unescape(sortie)
    rendre(nom, '\n'.join(morceaux), compter_lignes(brut))


if __name__ == '__main__':
    main()
