# Jeu de l'ordonnanceur

**▶ Jouer en ligne : [jeu-ordonnanceur.theolbd.fr](https://jeu-ordonnanceur.theolbd.fr)**

TP contrôle de Systèmes informatiques (I3-RIOC). Dans ce jeu, le joueur joue le rôle de l'ordonnanceur : à chaque décision, il choisit le processus qui passe sur le CPU. Le programme compare ensuite ses choix à ceux de l'algorithme de référence.

Le jeu sert aussi de **site de révision** : une campagne de niveaux à débloquer, des fiches de cours et des exercices de calcul type examen (voir « Mode révision »).

Réalisé par Théo Le Bastard et Clément Duberseuil.

## Lancer le jeu

- **En ligne** : [https://jeu-ordonnanceur.theolbd.fr](https://jeu-ordonnanceur.theolbd.fr)
- **En local** : ouvrir `index.html` dans un navigateur (double-clic). Il n'y a rien à installer : c'est du HTML, du CSS et du JavaScript, sans bibliothèque ni serveur.

## Ce que fait le programme (correspondance avec le sujet)

| Demandé dans le sujet | Où c'est fait |
|---|---|
| Jeu en mode graphique | Interface web (`index.html`, `js/app.js`) |
| Fichier qui décrit la partie (arrivée, durée, priorité, E/S) | Bouton « Ouvrir un fichier… » (`.txt` ou `.json`), exemples dans `exemples/` |
| Partie générée aléatoirement | « Générer une partie », avec une graine pour pouvoir rejouer la même partie |
| Au moins 3 algorithmes, avec E/S et préemption au choix | FCFS, SJF/SRTF, Priorités, Priorités dynamiques, Round Robin + case « Préemption » |
| Rejouer à partir d'une erreur | Bouton « Rejouer d'ici » sur chaque erreur, plus « Annuler » (touche U) pendant la partie |
| En fin de partie, Gantt et indicateurs pour le joueur et la référence | Écran de résultats : deux Gantt, les indicateurs, le détail par processus |
| Bonus : coût de changement de contexte et effet du quantum | Réglage « Coût d'un changement de contexte » et onglet « Étude du quantum » |
| Bonus : priorités dynamiques et famine | Algorithme « Priorités dynamiques » (vieillissement) et préréglage « Famine » |
| Bonus : mode « Devine l'algorithme » | Onglet « Devine l'algorithme » |

## Mode révision

Le site s'ouvre sur l'onglet **Réviser**.

- **Campagne** : 13 niveaux, du FCFS au boss final (SRTF avec E/S et changement de contexte). Chaque niveau commence par un briefing qui donne la règle à appliquer, puis se joue avec correction immédiate. Terminer un niveau débloque le suivant.
- **Étoiles** :
  - ★★★ sans erreur et sans indice ;
  - ★★ jusqu'à 2 erreurs, ou sans erreur mais avec un indice ;
  - ★ niveau terminé.
  Une erreur annulée compte quand même. Avec « Finir automatiquement », on ne gagne aucune étoile.
- **Bilan** : à la fin d'un niveau, un encadré « À retenir » rappelle le piège classique à l'examen.
- **Indice** (bouton 💡 pendant une partie) : rappelle le critère de l'algorithme et sa valeur pour chaque candidat.
- **Série** 🔥 : nombre de bons choix d'affilée. Elle n'apparaît qu'avec la correction immédiate, sinon elle révélerait les erreurs.
- **XP et rangs** : l'XP se gagne en campagne, en exercices et en partie libre, et fait passer de « Stagiaire du noyau » à « Maître du CPU ». Une partie rejouée depuis une erreur ne rapporte pas d'XP une deuxième fois.
- **Fiches de cours illustrées** :
  - un diagramme d'états animé (un jeton parcourt Nouveau → Prêt → Élu → Bloqué → … → Terminé) ;
  - un schéma qui montre comment lire la rotation, l'attente et la réponse sur un Gantt ;
  - pour chaque algorithme, des mini-Gantt du même exemple, calculés par le moteur avec chaque variante (SJF et SRTF, priorités non préemptives et préemptives, Round Robin q=2 et q=5), avec leurs indicateurs.
- **Exercices** (onglet dédié), 4 modes :
  - **Calculs** : un scénario tiré au hasard et une question type examen (attente, rotation, réponse ou fin d'un processus, moyennes). La correction montre le calcul détaillé et le tableau complet. Le Gantt peut être fourni, ou à construire sur papier : il est alors révélé avec la correction.
  - **Dessine le Gantt** : on remplit soi-même la ligne du CPU dans une grille (clic ou glisser sur la ligne d'un processus). La correction se fait colonne par colonne : vert = juste, rouge = faux, pointillés = ce qu'il fallait mettre. Le bon diagramme est affiché ensuite. La grille a 2 colonnes de plus que nécessaire, pour que sa longueur ne donne pas la réponse.
  - **QCM de cours** : 66 questions avec une explication à chaque réponse, tirées sans répétition, filtrables par chapitre. Ordonnancement (30) ; et, reprises du support de cours I3-RIOC : matériel (7), système (5), processus (10), Linux (9), entrées/sorties (5). Touches A à D.
  - **Examen blanc** : 5 questions à 4 points (calcul avec Gantt, dessin, calcul sans Gantt, 2 QCM), avec un chrono et sans correction pendant l'épreuve. À la fin : note sur 20 (le dessin rapporte des points au prorata des colonnes justes), mention, temps, puis correction question par question. La meilleure note est enregistrée.
  - **Pourquoi c'est juste ou faux** : en calcul, la correction reconnaît les confusions classiques. Par exemple, donner la rotation au lieu de l'attente, oublier de retirer les E/S, compter depuis t = 0, oublier de diviser une moyenne. Dans « Dessine le Gantt », elle pointe la première colonne fausse et donne la règle qui s'applique à cet instant. Dans les deux cas, un déroulé « Pourquoi ce Gantt ? » liste chaque décision (les candidats, l'élu et la raison).
  - **Remettre à zéro** (à côté du compteur) : efface les exercices réussis, la série et la meilleure note à l'examen blanc. L'XP et les étoiles sont gardées.
  - Les scénarios d'exercice ont toujours au moins 2 vrais choix d'ordonnancement et aucune égalité entre candidats, donc une seule bonne réponse possible.

La progression est enregistrée dans le navigateur (`localStorage`). Le bouton « Réinitialiser ma progression » l'efface.

## Déroulement d'une partie (partie libre)

1. **Scénario** : on génère une partie aléatoire, on ouvre un fichier ou on choisit un préréglage. Le texte reste modifiable à la main.
2. **Règles** : on choisit l'algorithme, la préemption, le quantum (pour le Round Robin), le vieillissement (pour les priorités dynamiques) et le coût d'un changement de contexte.
3. **Jeu** : le temps avance tout seul jusqu'à la prochaine décision. Le joueur clique sur un processus de la file des prêts (touches 1 à 9), ou sur celui du CPU pour le garder (touche 0).
   - « Correction immédiate » cochée : chaque choix est corrigé tout de suite.
   - Décochée : tout est révélé à la fin.
4. **Résultats** : score, Gantt du joueur (les erreurs sont marquées ▲) et Gantt de référence, indicateurs, liste des erreurs avec « Rejouer d'ici », et comparaison de tous les algorithmes sur le même scénario.

### Le plateau animé

- **Le temps défile tic par tic** entre deux décisions. Le Gantt grandit au même rythme.
- **Le réglage « Vitesse »** propose lente, normale, rapide ou instantanée. Ton choix est mémorisé.
- **Le bouton ⏩ Passer** saute directement à la prochaine décision.
- **Les jetons glissent** d'une zone à l'autre : à venir → file → CPU → E/S → terminés. C'est la technique FLIP : on mémorise la position de chaque jeton (`data-pid`) avant le rendu, puis on anime le déplacement vers sa nouvelle place.
- **Le CPU est dessiné comme une puce.**
  - Quand un processus tourne, elle s'allume à sa couleur et une barre montre l'avancement de sa rafale. En Round Robin, des pastilles montrent le quantum consommé.
  - Elle clignote en jaune quand c'est au joueur de choisir.
  - Pendant un changement de contexte, un engrenage tourne.
- **Les E/S** ont aussi une barre de progression.
- **Si le système demande de réduire les animations** (`prefers-reduced-motion`), tout s'affiche instantanément.

### Quand le joueur doit-il décider ?

- Le **CPU est libre** : le processus élu a fini sa rafale, est parti en E/S ou a épuisé son quantum.
- La **préemption est active** et la file a changé (arrivée, retour d'E/S, ou priorité qui vieillit) : le joueur garde le processus en cours ou le préempte.

L'option « Jouer automatiquement les choix évidents » saute les décisions où il n'y a qu'un seul candidat.

## Format des fichiers de scénario

### Texte (`.txt`)

Une ligne par processus. Tout ce qui suit `#` est un commentaire.

```
# nom  arrivée  priorité  rafales (CPU E/S CPU E/S ... CPU)
P1  0  2  4 3 2      # CPU 4, puis E/S 3, puis CPU 2
P2  1  1  6          # une seule rafale CPU de 6, sans E/S
```

Les rafales alternent CPU et E/S et doivent finir par une rafale CPU, donc leur nombre est impair. La durée totale d'un processus est la somme de ses rafales CPU.

### JSON

```json
[
  { "nom": "P1", "arrivee": 0, "priorite": 2, "rafales": [4, 3, 2] },
  { "nom": "P2", "arrivee": 1, "priorite": 1, "rafales": [6] }
]
```

Le bouton « Télécharger ce scénario » enregistre le scénario en cours au format texte.

## Conventions du simulateur

Elles sont importantes, car elles décident de la « bonne réponse » :

- Le temps est discret : il avance tic par tic.
- **Priorité** : plus le nombre est petit, plus le processus est prioritaire.
- **E/S** : chaque processus a son propre périphérique, donc les E/S se font en parallèle, sans file d'attente.
- **Ordre d'entrée dans la file** à un même instant : d'abord les retours d'E/S, puis les nouveaux arrivants, puis le processus dont le quantum vient d'expirer (Round Robin).
- **Égalité** entre candidats (même rafale ou même priorité) : tous les choix à égalité sont acceptés. La référence prend le premier dans la file.
- **Préemption** : seulement si le nouveau candidat est strictement meilleur. À égalité, le processus en cours garde le CPU.
- **SJF/SRTF** : on compare la rafale CPU restante en cours, pas la durée totale du processus.
- **Round Robin** : il préempte déjà à la fin du quantum, donc la case « Préemption » ne le concerne pas. Un processus seul dans le système repart pour un nouveau quantum.
- **FCFS** ne préempte jamais.
- **Priorités dynamiques** : un processus prêt gagne un niveau de priorité tous les N tics d'attente (la priorité ne descend pas sous 0). Il retrouve sa priorité de base quand il obtient le CPU.
- **Changement de contexte** : on le compte quand le CPU passe à un processus différent du dernier qui a tourné. S'il a un coût, le CPU est bloqué (hachures noires) pendant ce nombre de tics.

## Indicateurs

| Indicateur | Définition |
|---|---|
| Temps de rotation (séjour) | fin − arrivée |
| Temps d'attente | tics passés dans la file des prêts |
| Temps de réponse | premier passage sur le CPU − arrivée |
| Attente maximale | la plus longue attente d'un processus : révèle la famine |
| Utilisation du CPU | tics de calcul utile / durée totale |
| Débit | nombre de processus / durée totale |
| Changements de contexte, temps perdu, préemptions | comptés par le moteur |

## Style

Les couleurs respectent le contraste AA (au moins 4,5:1) : le texte posé sur la couleur d'un processus est blanc ou sombre selon la teinte (`Gantt.texte()` dans `js/gantt.js`). Le site s'adapte aux téléphones (onglets qui défilent, plateau sur une colonne).

Design minimaliste : en-tête clair et onglets soulignés, panneaux à bordure fine, pas de bandeau sombre ni de pointillés, libellés en casse normale. Les couleurs des processus et l'accent bleu sont conservés. Tout ce style tient dans le bloc « Passe minimaliste » à la fin de `css/style.css` : le supprimer rend l'ancien style.

## Architecture du code

```
index.html        structure des écrans (réviser, exercices, partie libre, jeu, résultats, devine, quantum)
rgpd.html         page Confidentialité (RGPD)
cgu.html          mentions légales et CGU
404.html          page d'erreur (un Gantt où le processus n'arrive jamais)
css/style.css     mise en forme
css/pages.css     mise en forme des pages Confidentialité, CGU et 404
js/consentement.js bandeau de consentement et mesure d'audience (après accord seulement)
js/moteur.js      LE CŒUR : simulation tic par tic, algorithmes, indicateurs (aucun affichage)
js/scenario.js    lecture et écriture des fichiers, génération aléatoire à graine, préréglages
js/gantt.js       dessin du diagramme de Gantt à partir de la trace du moteur
js/graphique.js   petit graphique en courbes SVG (étude du quantum)
js/app.js         interface : écrans, partie du joueur, résultats, devinette, étude du quantum
js/contenu.js     contenu pédagogique : niveaux de la campagne, fiches de cours, QCM, rangs
js/revision.js    mode révision : carte des niveaux, étoiles, XP, fiches
js/entrainement.js onglet Exercices : calculs, dessin du Gantt, QCM, examen blanc
exemples/         fichiers de scénario prêts à charger (téléchargeables depuis « Partie libre »)
images/           icônes (favicon, écran d'accueil) et image d'aperçu pour les réseaux sociaux
tests/            vérifications : liens, balises, sitemap, en-têtes, moteur (node --test tests/*.test.mjs)
vercel.json       en-têtes de sécurité (HTTPS forcé, CSP…) pour l'hébergement Vercel
robots.txt, sitemap.xml, site.webmanifest, favicon.ico
.vercelignore     ce qui n'est pas mis en ligne (tests, README)
```

### L'idée principale : un seul moteur pour le joueur et pour la référence

`moteur.js` découpe chaque tic en 4 fonctions :

1. `debutTic(etat)` fait entrer les retours d'E/S et les arrivées dans la file, puis gère la fin de quantum en Round Robin.
2. `decisionCourante(etat)` indique s'il faut choisir : CPU libre, ou préemption possible.
3. `appliquerChoix(etat, decision, id)` élit le processus choisi et remet l'ancien en queue de file s'il y a préemption.
4. `finTic(etat)` exécute le tic (CPU, E/S, attente), note la ligne du Gantt (`etat.trace`) et gère les fins de rafale.

- **Joueur** : `app.js` appelle ces fonctions et s'arrête à chaque décision pour attendre un clic.
- **Référence** : `simuler()` appelle les mêmes fonctions, mais choisit avec `choixReference()`.
- **Correction** : `acceptables()` renvoie la liste des bons choix selon l'algorithme. Le choix du joueur est correct s'il est dans cette liste. `explication()` rédige la raison.
- **Rejouer d'une erreur** : avant chaque choix, une copie complète de l'état est gardée dans l'historique (`structuredClone`). Pour revenir à une erreur, on recharge cette copie.

### Tester le moteur sans navigateur

`moteur.js` et `scenario.js` fonctionnent aussi avec Node.js :

```js
const M = require('./js/moteur.js'), S = require('./js/scenario.js');
const procs = S.parser('P1 0 3 8\nP2 1 1 4\nP3 2 4 9\nP4 3 2 5').procs;
const e = M.simuler(procs, { algo: 'SJF', preemption: true });
console.log(M.indicateurs(e).attenteMoy); // 6.5 (résultat classique de SRTF)
```

Résultats vérifiés sur l'exemple de cours ci-dessus : FCFS donne une attente moyenne de 8,75, SJF 7,75, SRTF 6,5. Le Round Robin q=4 donne l'ordre P1 P2 P3 P4 P1 P3 P4 P3.

## Mise en ligne

Le site est statique : aucune étape de build, aucune clé d'API, aucune variable d'environnement.

1. Le dépôt GitHub [Flashgang/TP_System-Informatique](https://github.com/Flashgang/TP_System-Informatique) contient les deux parties du TP (voir le [README principal](../README.md)).
2. Sur [vercel.com](https://vercel.com) : *Add New → Project*, importer le dépôt, **Root Directory : `jeu-ordonnanceur`**, *Framework Preset* : **Other**, sans commande de build ni dossier de sortie. Seul ce dossier est publié, sans `tests/` ni ce README (`.vercelignore`).
3. *Settings → Domains* : ajouter `jeu-ordonnanceur.theolbd.fr`, puis chez OVH ajouter l'enregistrement DNS demandé par Vercel (un `CNAME jeu-ordonnanceur` vers la cible indiquée).
4. *Analytics* : activer **Web Analytics** (rien n'est mesuré tant que le visiteur n'a pas accepté dans le bandeau).

Chaque `git push` sur la branche principale redéploie le site.

### Ce qui est en place

| Point | Comment |
|---|---|
| RGPD et CGU | `rgpd.html` (données stockées, droits, CNIL) et `cgu.html` (éditeur, hébergeur, conditions), liés dans le pied de page |
| Aucune clé dans le front | le site n'appelle aucune API ; un test le vérifie |
| HTTPS forcé | Vercel redirige HTTP → HTTPS ; en-tête HSTS et `upgrade-insecure-requests` dans `vercel.json` |
| Cookies | aucun cookie ; bandeau de consentement pour la mesure d'audience, choix gardé 6 mois, modifiable (« Gérer mes choix ») |
| Analytics | Vercel Web Analytics, sans cookie, chargé seulement après « Accepter » |
| Référencement | `title` et `description` sur chaque page, `canonical`, image d'aperçu Open Graph 1200×630 (`images/apercu.jpg`, 69 Ko), `sitemap.xml`, `robots.txt` |
| Favicon | `favicon.ico`, `images/icone.svg`, icônes 180/192/512 et `site.webmanifest` |
| Images | une seule image (l'aperçu, compressée en JPEG) ; les schémas sont en SVG ou en CSS. Pas de balise `<img>` sans `alt` (vérifié par test) |
| Vitesse | ~200 Ko non compressés, ~58 Ko en gzip, aucune ressource externe |
| Responsive | vérifié en 390 px de large sur chaque onglet : aucun débordement horizontal |
| Page 404 | `404.html`, aux couleurs du site |
| Liens cassés | tous les liens internes, le sitemap et le manifest sont vérifiés par test |
| Formulaires | champs numériques ramenés dans leurs bornes avec un message ; fichier refusé s'il n'est pas `.txt`/`.json`/`.csv`, vide ou > 100 Ko ; scénario vérifié ligne par ligne |
| Anti-spam | sans objet : rien n'est envoyé à un serveur (pas de formulaire de contact) |
| Appel à l'action | un seul bouton principal sur l'accueil : « Commencer / Continuer : niveau N » |

### Tests

```
node --test tests/*.test.mjs
```

21 tests : liens internes, textes alternatifs, balises meta, sitemap, en-têtes de sécurité, absence de secret, et le moteur sur l'exemple du cours (FCFS 8,75 · SJF 7,75 · SRTF 6,5).
