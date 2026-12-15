# TP contrôle — Systèmes informatiques (I3-RIOC)

Théo Le Bastard et Clément Duberseuil · UniLaSalle · décembre 2026 · enseignant : Alexis Poyen

Le sujet du TP (fourni par l'enseignant, non inclus dans ce dépôt) a deux parties :

| Partie | Dossier | En ligne |
|---|---|---|
| 1. Jeu de l'ordonnanceur : le joueur choisit quel processus passe sur le CPU | [`jeu-ordonnanceur/`](jeu-ordonnanceur/) | **[jeu-ordonnanceur.theolbd.fr](https://jeu-ordonnanceur.theolbd.fr)** |
| 2. Ordonnancement dans un système Linux : maquette, `nice`, politiques temps réel, cgroups, mesures | [`linux/`](linux/), rapport : [`linux/rapport/`](linux/rapport/) | non (scripts à lancer sur une VM Ubuntu) |

## Organisation

```
TP_System-Informatique/
├── README.md                  ce fichier
├── Rapport-TP-Systeme-Informatique.pdf   les deux rapports réunis (partie 1 puis partie 2)
├── jeu-ordonnanceur/          PARTIE 1 : le site (HTML/CSS/JS), seul dossier déployé sur Vercel
│   └── README.md              fonctionnement du jeu, conventions, mise en ligne, tests
├── rendu/                     PARTIE 1 : le rapport rendu (Rapport-jeu-ordonnanceur.pdf)
└── linux/                     PARTIE 2
    ├── maquette/              à copier sur la VM : installer.sh, charge.c, service ordo-observ, experiences/
    ├── resultats/             sorties des expériences, copiées depuis la VM (lues par outils/graphiques.py)
    ├── outils/                graphiques et captures du rapport (Python), Gantt théorique calculé par le moteur du jeu
    └── rapport/               PARTIE 2 : le rapport rendu (Rapport-ordonnancement-linux.pdf)
```

`linux/outils/theorie.js` réutilise le moteur du jeu (`jeu-ordonnanceur/js/moteur.js`) : ne pas renommer `jeu-ordonnanceur/`.

## Lancer

- **Partie 1** : ouvrir `jeu-ordonnanceur/index.html` dans un navigateur, ou aller sur [jeu-ordonnanceur.theolbd.fr](https://jeu-ordonnanceur.theolbd.fr). Tests : `node --test jeu-ordonnanceur/tests/*.test.mjs`.
- **Partie 2** : sur une Ubuntu, copier `linux/maquette/`, lancer `sudo ./installer.sh`, puis les scripts de `experiences/` dans l'ordre (01 à 07).
