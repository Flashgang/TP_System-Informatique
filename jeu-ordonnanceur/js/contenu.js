/*
 * contenu.js — Contenu pédagogique du mode révision :
 *   NIVEAUX : la campagne (scénario + règles + ce qu'il faut retenir)
 *   FICHES  : les fiches de cours
 *   RANGS   : les titres débloqués avec l'XP
 */
(function (racine) {
  'use strict';

  const NIVEAUX = [
    {
      id: 'fcfs-1', titre: 'Premier arrivé, premier servi', chapitre: 'FCFS',
      config: { algo: 'FCFS' },
      texte: 'P1 0 1 4\nP2 1 1 3\nP3 2 1 2\nP4 3 1 2\n',
      regle: 'Quand le CPU se libère, on prend le processus en <b>tête de la file</b> des prêts — celui qui attend depuis le plus longtemps.',
      piege: 'FCFS ne regarde ni la durée ni la priorité. Un long processus devant tout le monde ralentit tout le monde : c\'est l\'effet convoi.',
    },
    {
      id: 'fcfs-es', titre: 'FCFS avec entrées/sorties', chapitre: 'FCFS',
      config: { algo: 'FCFS' },
      texte: 'P1 0 2 4 3 2\nP2 1 1 2 2 2 2 1\nP3 2 3 6\nP4 4 2 1 4 3\nP5 6 4 3 1 1\n',
      regle: 'Un processus qui part en E/S libère le CPU. Quand son E/S se termine, il revient <b>en queue de file</b>, comme un nouvel arrivant.',
      piege: 'Au même instant, l\'ordre d\'entrée dans la file est : retours d\'E/S, puis nouveaux arrivants.',
    },
    {
      id: 'sjf-np', titre: 'Le plus court d\'abord', chapitre: 'SJF',
      config: { algo: 'SJF', preemption: false },
      texte: 'P1 0 3 6\nP2 1 1 8\nP3 2 4 3\nP4 3 2 2\nP5 4 2 5\n',
      regle: 'Quand le CPU se libère, on élit le processus dont la <b>rafale CPU est la plus courte</b>. Sans préemption, celui qui tourne va jusqu\'au bout de sa rafale.',
      piege: 'SJF minimise le temps d\'attente moyen… mais suppose qu\'on connaît la durée des rafales à l\'avance.',
    },
    {
      id: 'srtf', titre: 'SRTF : on peut interrompre', chapitre: 'SJF',
      config: { algo: 'SJF', preemption: true },
      texte: 'P1 0 3 8\nP2 1 1 4\nP3 2 4 9\nP4 3 2 5\n',
      regle: 'SJF préemptif = SRTF. À chaque arrivée, on compare le <b>temps restant</b> du processus en cours à la rafale du nouveau : si le nouveau est <b>strictement</b> plus court, il prend le CPU.',
      piege: 'On compare au temps RESTANT du processus en cours, pas à sa durée totale. À égalité, on ne préempte pas.',
    },
    {
      id: 'srtf-es', titre: 'SRTF avec E/S', chapitre: 'SJF',
      config: { algo: 'SJF', preemption: true },
      texte: 'P1 0 2 5 2 3\nP2 1 1 2 3 1\nP3 2 3 7\nP4 5 2 1 1 2\n',
      regle: 'Un retour d\'E/S compte comme une arrivée : on compare sa nouvelle rafale CPU au temps restant du processus élu.',
      piege: 'C\'est la rafale CPU EN COURS qui compte, pas la somme de toutes les rafales du processus.',
    },
    {
      id: 'prio-np', titre: 'Priorités', chapitre: 'Priorités',
      config: { algo: 'PRIO', preemption: false },
      texte: 'P1 0 3 5\nP2 1 1 3\nP3 2 4 2\nP4 3 2 4\nP5 4 1 2\n',
      regle: 'On élit le processus de <b>meilleure priorité</b> : ici, plus le nombre est <b>petit</b>, plus il est prioritaire.',
      piege: 'Vérifie toujours la convention de l\'énoncé : dans certains sujets, c\'est le plus grand nombre qui est prioritaire.',
    },
    {
      id: 'prio-p', titre: 'Priorités préemptives', chapitre: 'Priorités',
      config: { algo: 'PRIO', preemption: true },
      texte: 'P1 0 3 5\nP2 1 1 3\nP3 2 4 2\nP4 3 2 4\nP5 4 1 2\n',
      regle: 'Même scénario, mais avec préemption : un arrivant <b>strictement plus prioritaire</b> chasse immédiatement le processus en cours.',
      piege: 'Le processus préempté retourne en queue de file avec ce qui lui reste à faire.',
    },
    {
      id: 'rr-2', titre: 'Le tourniquet', chapitre: 'Round Robin',
      config: { algo: 'RR', quantum: 2 },
      texte: 'P1 0 1 10\nP2 0 1 4\nP3 1 1 7\nP4 2 1 2\nP5 3 1 6\n',
      regle: 'Chacun son tour pendant au plus <b>q = 2</b> tics. Quantum épuisé → le processus repasse <b>en queue</b> et on prend la tête de file.',
      piege: 'Au même instant, les nouveaux arrivants entrent dans la file AVANT le processus dont le quantum vient d\'expirer.',
    },
    {
      id: 'rr-es', titre: 'Tourniquet et E/S', chapitre: 'Round Robin',
      config: { algo: 'RR', quantum: 3 },
      texte: 'P1 0 2 4 3 2\nP2 1 1 2 2 2 2 1\nP3 2 3 6\nP4 4 2 1 4 3\nP5 6 4 3 1 1\n',
      regle: 'Quantum q = 3. Un processus qui part en E/S avant la fin de son quantum libère le CPU tout de suite.',
      piege: 'Quand il revient d\'E/S, il repart avec un quantum tout neuf.',
    },
    {
      id: 'rr-cs', titre: 'Le prix d\'un changement de contexte', chapitre: 'Round Robin',
      config: { algo: 'RR', quantum: 2, coutCommutation: 1 },
      texte: 'P1 0 1 5\nP2 1 1 3\nP3 2 1 4\n',
      regle: 'Chaque changement de processus coûte <b>1 tic</b> où le CPU ne fait rien d\'utile. Regarde le Gantt : les hachures noires, c\'est du temps perdu.',
      piege: 'Plus le quantum est petit, plus il y a de commutations, donc plus de temps perdu. Va voir l\'onglet « Étude du quantum ».',
    },
    {
      id: 'famine', titre: 'La famine', chapitre: 'Priorités',
      config: { algo: 'PRIO', preemption: true },
      texte: 'PBas 1 5 3\nP1 0 1 3\nP2 3 1 3\nP3 6 1 3\nP4 9 1 3\nP5 12 1 3\nP6 15 1 3\nP7 18 1 3\nP8 21 1 3\n',
      regle: 'Priorités statiques avec préemption. Observe bien ce qui arrive à <b>PBas</b> (priorité 5)…',
      piege: 'Famine : un processus peu prioritaire peut attendre indéfiniment si des processus plus prioritaires arrivent sans cesse.',
    },
    {
      id: 'pdyn', titre: 'Le vieillissement sauve PBas', chapitre: 'Priorités',
      config: { algo: 'PDYN', preemption: true, vieillissement: 3 },
      texte: 'PBas 1 5 3\nP1 0 1 3\nP2 3 1 3\nP3 6 1 3\nP4 9 1 3\nP5 12 1 3\nP6 15 1 3\nP7 18 1 3\nP8 21 1 3\n',
      regle: 'Même scénario, mais un processus qui attend gagne <b>1 niveau de priorité tous les 3 tics</b> (la carte affiche « prio 5 → 3 »).',
      piege: 'Le vieillissement (aging) est LA solution classique contre la famine. Quand le processus obtient le CPU, il retrouve sa priorité de base.',
    },
    {
      id: 'boss', titre: 'Boss final', chapitre: 'Boss',
      config: { algo: 'SJF', preemption: true, coutCommutation: 1 },
      texte: 'P1 0 3 6 2 2\nP2 1 1 3 1 2\nP3 2 2 1 3 4\nP4 4 4 5\nP5 6 1 2 2 1\nP6 7 2 3\n',
      regle: 'SRTF + E/S + changement de contexte à 1 tic. Tout ce que tu as appris, en même temps.',
      piege: 'Pendant un changement de contexte, personne ne calcule : les décisions attendent la fin de la commutation.',
    },
  ];

  /* Schéma : diagramme d'états d'un processus, avec un jeton qui parcourt le cycle */
  const SCHEMA_ETATS = `
  <svg class="schema" viewBox="0 0 670 240" role="img" aria-label="Diagramme des états d'un processus">
    <defs>
      <marker id="fleche" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#6b6b72"/></marker>
      <pattern id="hachures" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#e1ddd4"/><rect width="3" height="6" fill="#b7b1a4"/></pattern>
    </defs>
    <g fill="none" stroke="#6b6b72" stroke-width="2" marker-end="url(#fleche)">
      <path d="M125,70 L183,70"/>
      <path d="M280,48 C310,4 360,4 390,48"/>
      <path d="M390,92 C360,136 310,136 280,92"/>
      <path d="M440,92 L372,176"/>
      <path d="M298,176 L232,94"/>
      <path d="M485,70 L543,70"/>
    </g>
    <g class="sc-etiq">
      <text x="154" y="60">admis</text>
      <text x="335" y="14">élu par l'ordonnanceur</text>
      <text x="335" y="143">préemption / quantum</text>
      <text x="418" y="164" text-anchor="start">demande d'E/S</text>
      <text x="252" y="164" text-anchor="end">fin de l'E/S</text>
      <text x="514" y="60">fin</text>
    </g>
    <g class="sc-noeuds">
      <rect x="15" y="48" width="110" height="44" rx="10" fill="#fff" stroke="#c9c4b8" stroke-width="2"/>
      <rect x="185" y="48" width="110" height="44" rx="10" fill="#fbe9ec" stroke="#d1495b" stroke-width="2" stroke-dasharray="5 3"/>
      <rect x="375" y="48" width="110" height="44" rx="10" fill="#d1495b"/>
      <rect x="545" y="48" width="110" height="44" rx="10" fill="#fff" stroke="#c9c4b8" stroke-width="2"/>
      <rect x="280" y="178" width="110" height="44" rx="10" fill="url(#hachures)" stroke="#8f887a" stroke-width="2"/>
      <text x="70" y="75">Nouveau</text>
      <text x="240" y="75">Prêt</text>
      <text x="430" y="75" fill="#fff">Élu</text>
      <text x="600" y="75">Terminé</text>
      <text x="335" y="205">Bloqué</text>
    </g>
    <circle r="8" fill="#2e86ab" stroke="#fff" stroke-width="2.5">
      <animateMotion dur="11s" repeatCount="indefinite"
        path="M70,70 L240,70 L335,26 L430,70 L335,200 L240,70 L335,26 L430,70 L335,114 L240,70 L335,26 L430,70 L600,70"/>
    </circle>
  </svg>
  <p class="aide">Le jeton bleu suit la vie d'un processus : il est admis, élu, part en E/S, revient, se fait préempter, est réélu puis se termine. Dans le jeu, « Prêt » = la file, « Élu » = le CPU, « Bloqué » = la zone E/S.</p>`;

  /* Schéma : comment lire rotation, attente et réponse sur un Gantt */
  const x = t => 40 + 38 * t;
  const SCHEMA_INDICATEURS = `
  <svg class="schema" viewBox="0 0 580 175" role="img" aria-label="Lecture des indicateurs sur un diagramme de Gantt">
    <defs><pattern id="hachures2" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#e1ddd4"/><rect width="3" height="6" fill="#b7b1a4"/></pattern></defs>
    ${Array.from({ length: 14 }, (_, t) => `<line x1="${x(t)}" x2="${x(t)}" y1="52" y2="92" stroke="#ece9e2"/><text class="sc-axe" x="${x(t)}" y="106">${t}</text>`).join('')}
    <rect x="${x(2)}" y="60" width="${38 * 2}" height="24" rx="3" fill="#fbe9ec" stroke="#d1495b" stroke-dasharray="4 3"/>
    <rect x="${x(4)}" y="56" width="${38 * 3}" height="32" rx="4" fill="#d1495b"/><text x="${x(5.5)}" y="77" fill="#fff" class="sc-gras">CPU 3</text>
    <rect x="${x(7)}" y="62" width="${38 * 2}" height="20" rx="3" fill="url(#hachures2)"/><text x="${x(8)}" y="76" class="sc-petit">E/S 2</text>
    <rect x="${x(9)}" y="60" width="38" height="24" rx="3" fill="#fbe9ec" stroke="#d1495b" stroke-dasharray="4 3"/>
    <rect x="${x(10)}" y="56" width="${38 * 2}" height="32" rx="4" fill="#d1495b"/><text x="${x(11)}" y="77" fill="#fff" class="sc-gras">CPU 2</text>
    <path d="M${x(2)},50 L${x(2)},94" stroke="#1c1d21" stroke-width="2"/><text x="${x(2)}" y="46" class="sc-petit">arrivée</text>
    <path d="M${x(12)},50 L${x(12)},94" stroke="#1c1d21" stroke-width="2" stroke-dasharray="3 2"/><text x="${x(12)}" y="46" class="sc-petit">fin</text>
    <g stroke="#2e86ab" stroke-width="2" fill="none"><path d="M${x(2)},22 L${x(2)},30 L${x(4)},30 L${x(4)},22"/></g>
    <text x="${x(3)}" y="17" class="sc-bleu">réponse = 4 − 2 = 2</text>
    <g stroke="#3b9a5b" stroke-width="2" fill="none"><path d="M${x(2)},118 L${x(2)},126 L${x(12)},126 L${x(12)},118"/></g>
    <text x="${x(7)}" y="142" class="sc-vert">rotation = fin − arrivée = 12 − 2 = 10</text>
    <text x="${x(7)}" y="164" class="sc-rouge">attente = temps en « prêt » (pointillés) = 2 + 1 = 3 = 10 − 5 (CPU) − 2 (E/S)</text>
  </svg>`;

  const FICHES = [
    {
      titre: 'Les états d\'un processus', icone: '⇄',
      corps: `<p><b>Prêt</b> : il attend le CPU dans la file. <b>Élu</b> : il s'exécute. <b>Bloqué</b> : il attend une E/S.</p>${SCHEMA_ETATS}`,
    },
    {
      titre: 'Les indicateurs', icone: 'Σ',
      corps: `<p><b>Rotation</b> (séjour) = fin − arrivée · <b>Attente</b> = temps passé dans la file des prêts = rotation − CPU − E/S · <b>Réponse</b> = 1<sup>er</sup> accès au CPU − arrivée</p>
        ${SCHEMA_INDICATEURS}
        <p><b>Utilisation CPU</b> = temps utile / durée totale · <b>Débit</b> = nb de processus / durée totale</p>`,
    },
    {
      titre: 'FCFS', icone: '①',
      corps: `<p><b>Critère</b> : ordre d'arrivée dans la file. <b>Non préemptif.</b></p>
        <p>✓ Simple, équitable, pas de famine.<br>✗ Effet convoi : les courts attendent derrière les longs. Mauvais temps d'attente moyen.</p>`,
      exemple: { texte: 'P1 0 3 8\nP2 1 1 4\nP3 2 4 9\nP4 3 2 5', variantes: [{ nom: 'FCFS', config: { algo: 'FCFS' } }] },
    },
    {
      titre: 'SJF / SRTF', icone: '⏱',
      corps: `<p><b>Critère</b> : rafale CPU la plus courte. SJF = non préemptif, <b>SRTF</b> = préemptif (temps restant).</p>
        <p>✓ Optimal pour le temps d'attente moyen.<br>✗ Il faut connaître (ou estimer) la durée des rafales. Famine possible des longs processus.</p>`,
      exemple: { texte: 'P1 0 3 8\nP2 1 1 4\nP3 2 4 9\nP4 3 2 5', variantes: [
        { nom: 'SJF non préemptif', config: { algo: 'SJF', preemption: false } },
        { nom: 'SRTF (préemptif)', config: { algo: 'SJF', preemption: true } },
      ] },
    },
    {
      titre: 'Priorités', icone: '★',
      corps: `<p><b>Critère</b> : la meilleure priorité (ici : petit nombre = prioritaire). Préemptif ou non.</p>
        <p>✓ Permet de favoriser les tâches importantes.<br>✗ <b>Famine</b> des processus peu prioritaires → solution : le <b>vieillissement</b> (la priorité s'améliore avec l'attente).</p>`,
      exemple: { texte: 'P1 0 3 5\nP2 1 1 3\nP3 2 4 2\nP4 3 2 4\nP5 4 1 2', prio: true, variantes: [
        { nom: 'Priorités non préemptif', config: { algo: 'PRIO', preemption: false } },
        { nom: 'Priorités préemptif', config: { algo: 'PRIO', preemption: true } },
      ] },
    },
    {
      titre: 'Round Robin', icone: '↻',
      corps: `<p><b>Critère</b> : tête de file, pendant au plus un <b>quantum</b>, puis retour en queue. Préemptif par nature.</p>
        <p>✓ Bon temps de réponse, pas de famine, adapté au temps partagé.<br>✗ Quantum trop petit → trop de commutations ; trop grand → on retombe sur FCFS.</p>`,
      exemple: { texte: 'P1 0 3 8\nP2 1 1 4\nP3 2 4 9\nP4 3 2 5', variantes: [
        { nom: 'Round Robin q = 2', config: { algo: 'RR', quantum: 2 } },
        { nom: 'Round Robin q = 5', config: { algo: 'RR', quantum: 5 } },
      ] },
    },
  ];

  /* QCM de cours : la 1re réponse est la bonne (l'ordre est mélangé à l'affichage) */
  const QCM = [
    { q: 'Quel algorithme souffre de l\'« effet convoi » ?', r: ['FCFS', 'SJF', 'Round Robin', 'SRTF'],
      e: 'En FCFS, un long processus arrivé en premier fait attendre tous les courts derrière lui.' },
    { q: 'Quel algorithme minimise le temps d\'attente moyen, si l\'on connaît la durée des rafales ?', r: ['SJF / SRTF', 'FCFS', 'Round Robin', 'Priorités statiques'],
      e: 'Faire passer les plus courts d\'abord minimise l\'attente moyenne : c\'est le résultat d\'optimalité de SJF.' },
    { q: 'SRTF, c\'est…', r: ['la version préemptive de SJF', 'la version non préemptive de SJF', 'un Round Robin à quantum variable', 'un algorithme à priorités dynamiques'],
      e: 'Shortest Remaining Time First : à chaque arrivée, on compare au temps RESTANT du processus en cours.' },
    { q: 'En Round Robin, avec un quantum plus grand que toutes les rafales, on obtient…', r: ['FCFS', 'SJF', 'SRTF', 'Priorités'],
      e: 'Personne n\'est jamais interrompu par le quantum : chacun passe dans l\'ordre de la file, comme en FCFS.' },
    { q: 'En Round Robin, un quantum très petit entraîne surtout…', r: ['beaucoup de changements de contexte', 'de la famine', 'l\'effet convoi', 'un meilleur débit'],
      e: 'Chaque fin de quantum provoque une commutation : avec un coût de changement de contexte, le CPU perd beaucoup de temps.' },
    { q: 'Qu\'est-ce que la famine ?', r: ['un processus prêt qui n\'obtient jamais le CPU', 'le CPU qui reste inactif', 'un processus bloqué indéfiniment en E/S', 'une file des prêts vide'],
      e: 'Le processus est prêt, mais d\'autres passent toujours devant lui (priorités, rafales courtes…).' },
    { q: 'Quelle technique évite la famine dans un ordonnancement à priorités ?', r: ['le vieillissement (aging)', 'la préemption', 'un quantum plus petit', 'départager les égalités en FCFS'],
      e: 'Le vieillissement améliore la priorité d\'un processus à mesure qu\'il attend : il finit forcément par passer.' },
    { q: 'Le temps de rotation (séjour) d\'un processus vaut…', r: ['fin − arrivée', 'fin − premier accès au CPU', 'attente + E/S', 'premier accès au CPU − arrivée'],
      e: 'Rotation = tout le temps passé dans le système, de l\'arrivée à la fin.' },
    { q: 'Le temps de réponse d\'un processus vaut…', r: ['premier accès au CPU − arrivée', 'fin − arrivée', 'temps passé dans la file des prêts', 'durée CPU totale'],
      e: 'C\'est le délai avant la toute première exécution : important pour les programmes interactifs.' },
    { q: 'Le temps d\'attente d\'un processus vaut…', r: ['rotation − temps CPU − temps d\'E/S', 'rotation − temps CPU', 'fin − arrivée', 'premier accès au CPU − arrivée'],
      e: 'L\'attente, c\'est le temps passé dans la file des prêts : ni en calcul, ni en E/S.' },
    { q: 'Un processus élu qui demande une E/S passe dans l\'état…', r: ['Bloqué', 'Prêt', 'Terminé', 'Nouveau'],
      e: 'Élu → Bloqué : il libère le CPU pendant son E/S.' },
    { q: 'Quand son E/S se termine, un processus passe…', r: ['de Bloqué à Prêt', 'de Bloqué à Élu', 'de Prêt à Élu', 'de Élu à Terminé'],
      e: 'Il retourne dans la file des prêts : c\'est l\'ordonnanceur qui décidera quand il sera élu.' },
    { q: 'Lequel de ces algorithmes ne peut PAS provoquer de famine ?', r: ['Round Robin', 'SJF', 'SRTF', 'Priorités statiques'],
      e: 'En Round Robin, chacun passe à son tour : l\'attente est bornée.' },
    { q: 'La préemption, c\'est…', r: ['retirer le CPU à un processus avant la fin de sa rafale', 'attendre la fin d\'une E/S', 'élire le processus le plus court', 'changer la priorité d\'un processus'],
      e: 'L\'ordonnanceur interrompt le processus élu (arrivée d\'un meilleur, fin de quantum) et le remet dans la file.' },
    { q: 'FCFS est-il préemptif ?', r: ['Non, jamais', 'Oui, à chaque arrivée', 'Oui, à la fin de chaque quantum', 'Seulement quand il y a des E/S'],
      e: 'Un processus élu en FCFS garde le CPU jusqu\'à la fin de sa rafale.' },
    { q: 'Pendant un changement de contexte…', r: ['le CPU ne fait aucun travail utile', 'le processus continue de calculer', 'les E/S sont suspendues', 'la file des prêts est vidée'],
      e: 'On sauvegarde et restaure les registres : c\'est du temps perdu, d\'où l\'intérêt de ne pas commuter trop souvent.' },
    { q: 'En Round Robin, un processus dont le quantum expire…', r: ['retourne en queue de la file des prêts', 'retourne en tête de la file', 'passe dans l\'état Bloqué', 'est terminé'],
      e: 'Il repasse derrière tous ceux qui attendent : c\'est le principe du tourniquet.' },
    { q: 'Quel algorithme donne le meilleur temps de réponse aux programmes interactifs ?', r: ['Round Robin', 'FCFS', 'SJF non préemptif', 'Priorités non préemptif'],
      e: 'Avec un quantum raisonnable, chacun obtient vite le CPU, même brièvement.' },
    { q: 'Quel est le principal défaut de SJF en pratique ?', r: ['il faut connaître la durée des rafales à l\'avance', 'il ne gère pas les E/S', 'il fait trop de changements de contexte', 'il est trop lent à calculer'],
      e: 'En vrai, on ne connaît pas la durée de la prochaine rafale : on doit l\'estimer (moyenne exponentielle).' },
    { q: 'L\'utilisation du CPU vaut…', r: ['temps de calcul utile / durée totale', 'nombre de processus / durée totale', 'attente moyenne / rotation moyenne', 'durée totale / nombre de processus'],
      e: 'C\'est la part du temps où le CPU fait vraiment travailler un processus.' },
    { q: 'Le débit (throughput) vaut…', r: ['nombre de processus terminés / durée totale', 'temps de calcul utile / durée totale', 'durée totale / nombre de processus', 'nombre de changements de contexte / durée'],
      e: 'Combien de processus le système termine par unité de temps.' },
    { q: 'En SRTF, P1 a encore 5 tics à faire et P2 arrive avec une rafale de 5. Que se passe-t-il ?', r: ['P1 garde le CPU', 'P2 prend le CPU', 'ils alternent à chaque tic', 'le plus prioritaire des deux passe'],
      e: 'On ne préempte que si le nouveau est STRICTEMENT plus court. À égalité, le processus en cours continue.' },
    { q: 'En priorités préemptives (petit nombre = prioritaire), P1 (prio 3) tourne et P2 (prio 1) arrive. Que se passe-t-il ?', r: ['P2 prend le CPU, P1 retourne dans la file', 'P1 termine sa rafale puis P2 passe', 'P2 attend la fin du quantum', 'P1 passe en état Bloqué'],
      e: 'P2 est strictement plus prioritaire : il préempte P1, qui retourne dans la file des prêts.' },
    { q: 'Sous Linux, la commande nice sert à…', r: ['changer la priorité d\'un processus', 'arrêter un processus', 'mettre un processus en pause', 'lister les processus'],
      e: 'nice / renice modifient la « gentillesse » d\'un processus : plus elle est élevée, moins il est prioritaire.' },
  ];

  /* Questions tirées du support de cours I3-RIOC (Systèmes informatiques).
   * ch = chapitre, pour pouvoir filtrer le QCM. */
  const QCM_COURS = [
    // Matériel
    { ch: 'Matériel', q: 'Le Northbridge (pont nord) gère les communications entre…', r: ['les composants rapides : CPU, RAM, cartes PCI Express', 'les périphériques lents : USB, SATA', 'le BIOS et les cartes PCI/ISA', 'le clavier, la souris et l\'écran'],
      e: 'Le pont sud gère les composants lents. Depuis 2011, le northbridge est souvent intégré directement dans le CPU.' },
    { ch: 'Matériel', q: 'Le Southbridge (pont sud) gère…', r: ['les composants lents : ports USB, SATA, BIOS, cartes PCI', 'les échanges entre le CPU et la RAM', 'le cache L3', 'la carte graphique PCI Express'],
      e: 'Les composants rapides (CPU, RAM, PCI Express) passent par le pont nord.' },
    { ch: 'Matériel', q: 'Dans un CPU multicœur, quel cache est partagé entre tous les cœurs ?', r: ['le cache L3', 'le cache L1', 'le cache L2', 'le cache L1 Instruction'],
      e: 'L1 et L2 sont dédiés à chaque cœur (L1 est découpé en L1 Instruction et L1 Data). L3 est partagé.' },
    { ch: 'Matériel', q: 'La mémoire vive (RAM) est…', r: ['volatile : elle perd son contenu sans alimentation', 'non volatile', 'en lecture seule', 'à accès uniquement séquentiel'],
      e: 'RAM = Random Access Memory : accès non séquentiel, et mémoire volatile.' },
    { ch: 'Matériel', q: 'Une mémoire morte (ROM)…', r: ['est non volatile, mais pas forcément non réinscriptible', 'est volatile', 'ne peut jamais être réécrite', 'est plus rapide que le cache L1'],
      e: 'EPROM, EEPROM et mémoire Flash sont des ROM… réinscriptibles. Le BIOS est stocké en ROM.' },
    { ch: 'Matériel', q: 'Par rapport à un CPU, un GPU a…', r: ['beaucoup de cœurs peu puissants, pour du calcul massivement parallèle', 'peu de cœurs très puissants', 'une fréquence beaucoup plus élevée', 'plus de mémoire par tâche'],
      e: 'Le CPU : peu de cœurs performants, tâches lourdes et complexes. Le GPU : énormément de cœurs, traitement vidéo, peu de mémoire par tâche.' },
    { ch: 'Matériel', q: 'Quel classement va de la mémoire la plus rapide à la plus lente ?', r: ['cache L1 → RAM → SSD → disque dur', 'RAM → cache L1 → disque dur → SSD', 'SSD → RAM → cache L1 → disque dur', 'cache L1 → SSD → RAM → disque dur'],
      e: 'Ordres de grandeur du cours : L1 ≈ 1000 Gbps, DDR ≈ 4,8 Gbps, SSD ≈ 2,5 Gbps, HDD ≈ 300 Mbps.' },
    // Système
    { ch: 'Système', q: 'Selon le cours, un système d\'exploitation sert à…', r: ['gérer les ressources et fournir à l\'utilisateur une « machine idéale »', 'compiler les programmes', 'remplacer le BIOS', 'uniquement afficher l\'interface graphique'],
      e: 'L\'OS gère les ressources physiques et logicielles, et cache la complexité du matériel (shell, interface graphique, système de fichiers…).' },
    { ch: 'Système', q: 'Quel type de système donne à chaque utilisateur une tranche de temps (time slice) pour garder un bon temps de réponse ?', r: ['interactif (temps partagé)', 'batch (traitement par lots)', 'temps réel', 'distribué'],
      e: 'Le temps partagé (années 1970-1980) : un utilisateur = un terminal, et l\'OS découpe le temps CPU.' },
    { ch: 'Système', q: 'Pourquoi la multiprogrammation (1965-1975) améliore-t-elle l\'utilisation du CPU ?', r: ['le CPU passe à un autre programme quand celui en cours attend une E/S', 'on ajoute des processeurs', 'les E/S deviennent plus rapides que le CPU', 'les programmes sont exécutés par lots'],
      e: 'Les E/S sont bien plus lentes que le CPU : plutôt que d\'attendre, on garde plusieurs programmes en mémoire et on change de programme.' },
    { ch: 'Système', q: 'Le principal défaut du traitement par lots (batch) était…', r: ['la perte d\'interaction avec l\'utilisateur', 'trop de changements de contexte', 'la famine des processus', 'la consommation de mémoire'],
      e: 'Les programmes sur cartes perforées passaient les uns après les autres : aucune interaction, et un programme bloqué bloquait tout.' },
    { ch: 'Système', q: 'Lors d\'une interruption, que fait le système juste après l\'avoir détectée ?', r: ['il sauvegarde en partie le contexte', 'il reprend le programme interrompu', 'il traite l\'interruption', 'il identifie la source de l\'interruption'],
      e: 'Ordre du cours : détection, sauvegarde partielle du contexte, identification de la source, traitement, reprise du programme.' },
    // Processus
    { ch: 'Processus', q: 'Quelle est la différence entre un processus et un thread ?', r: ['les threads d\'un même processus partagent sa mémoire et ses fichiers', 'chaque thread a sa propre mémoire', 'le processus est l\'unité « légère » de l\'ordonnancement', 'un processus n\'a jamais plus d\'un thread'],
      e: 'Le processus est l\'unité « lourde » (il possède ses ressources), le thread l\'unité « légère ».' },
    { ch: 'Processus', q: 'Que possède chaque thread en propre ?', r: ['sa pile (stack) et une copie des registres', 'ses fichiers ouverts', 'son espace mémoire', 'ses sockets'],
      e: 'Tout le reste (mémoire, fichiers, sockets) est partagé avec les autres threads du processus.' },
    { ch: 'Processus', q: 'Dans le cours, un processus « activable » est…', r: ['prêt : il attend d\'être élu par l\'ordonnanceur', 'en cours d\'exécution', 'bloqué en attente d\'une ressource', 'terminé mais encore référencé'],
      e: 'Actif = en exécution, Activable = prêt (dans la file), Bloqué = en attente d\'une ressource (ex. une E/S).' },
    { ch: 'Processus', q: 'Un processus bloqué dont la ressource devient disponible…', r: ['devient d\'abord activable, jamais directement actif', 'devient directement actif', 'est terminé', 'reste bloqué jusqu\'à la fin du quantum'],
      e: '« Un processus bloqué devient obligatoirement activable avant d\'être activé » : c\'est l\'ordonnanceur qui l\'élira.' },
    { ch: 'Processus', q: 'Un processus actif peut devenir activable…', r: ['si l\'OS lui retire le processeur pour le donner à un autre', 's\'il demande une E/S', 's\'il se termine', 'jamais'],
      e: 'C\'est la préemption. S\'il demande une E/S, il devient bloqué.' },
    { ch: 'Processus', q: 'Lors d\'un changement de contexte, l\'état du processus qui perd le CPU est…', r: ['sauvegardé dans son PCB', 'effacé', 'envoyé dans le swap', 'copié dans le cache L3'],
      e: 'PCB = Process Control Block : registres, état… On recharge ensuite le PCB du processus élu.' },
    { ch: 'Processus', q: 'Un processus « zombie » sous Linux est…', r: ['terminé mais encore référencé dans le système', 'bloqué en E/S', 'suspendu par un signal', 'en attente du CPU'],
      e: 'Il a fini son exécution, mais son père n\'a pas encore récupéré son code de retour.' },
    { ch: 'Processus', q: 'Sous Linux, le PID 1 est réservé à…', r: ['init, le premier processus, père de tous les autres', 'le noyau', 'le shell de l\'utilisateur', 'le dernier processus créé'],
      e: 'Chaque processus est lancé par un père ; en remontant, on arrive toujours à init.' },
    { ch: 'Processus', q: 'Quand le compteur de PID atteint sa limite (32768 par défaut)…', r: ['il reprend à 2', 'il reprend à 0', 'plus aucun processus ne peut être créé', 'le système redémarre'],
      e: 'Un nouveau processus prend le prochain numéro libre ; à la limite, on repart de 2 (1 est réservé à init).' },
    { ch: 'Processus', q: 'Par défaut, l\'ID d\'un groupe de processus sous Linux est…', r: ['le PID du leader du groupe', 'le PID de init', 'l\'UID de l\'utilisateur', 'toujours 0'],
      e: 'Un processus qui crée un groupe en devient le leader et lui donne son ID ; les enfants héritent du groupe du père.' },
    // Ordonnancement (cours)
    { ch: 'Ordonnancement', q: 'Le rôle du dispatcher est…', r: ['de maintenir les files de processus et de choisir lequel est actif sur un processeur', 'de gérer les fichiers', 'de traiter les erreurs d\'E/S', 'd\'allouer la mémoire'],
      e: 'Si le processus actif est le meilleur, il continue ; sinon on le remet dans la file avec son contexte et on restaure celui du meilleur.' },
    { ch: 'Ordonnancement', q: 'Dans un système coopératif, le processus actif garde le CPU…', r: ['jusqu\'à ce qu\'il se bloque, se termine ou rende la main', 'jusqu\'à l\'arrivée d\'un processus plus prioritaire', 'pendant un seul tic', 'jusqu\'à ce que l\'OS le force à partir'],
      e: 'C\'est l\'inverse d\'un système préemptif, où l\'OS peut retirer le CPU (fin de tranche, arrivée d\'un plus prioritaire).' },
    { ch: 'Ordonnancement', q: 'Avec les files rétroactives (multi-niveaux), après chaque tranche de temps un processus…', r: ['passe dans la file suivante', 'remonte dans la première file', 'reste dans la même file', 'est terminé'],
      e: 'Les nouveaux arrivent dans la première file ; plus un processus consomme de tranches, plus il descend.' },
    { ch: 'Ordonnancement', q: 'Avec les files rétroactives, le dispatcher choisit…', r: ['le premier processus de la première file non vide', 'le processus le plus court', 'le dernier arrivé', 'un processus au hasard'],
      e: 'Les processus courts (ou nouveaux) restent dans les premières files et passent donc en priorité.' },
    { ch: 'Ordonnancement', q: 'En Round Robin, selon le cours, un nouveau processus est ajouté…', r: ['en fin de liste', 'en début de liste', 'au milieu de la liste', 'selon sa priorité'],
      e: 'La liste est circulaire : chacun est servi aussi souvent que les autres.' },
    { ch: 'Ordonnancement', q: 'Stratégie « priorité aux E/S » : un processus qui fait des E/S…', r: ['voit sa priorité augmenter, puis redescendre ensuite', 'voit sa priorité baisser', 'est ignoré par l\'ordonnanceur', 'est préempté immédiatement'],
      e: 'Autres stratégies du cours : priorité aux tâches courtes, et priorité qui augmente avec l\'attente dans la file.' },
    // Linux
    { ch: 'Linux', q: 'La classe d\'ordonnancement par défaut sous Linux est…', r: ['Other (priorité et tranche de temps dynamiques)', 'FIFO', 'Round-robin', 'Batch'],
      e: 'Les processus « other » ne passent que s\'il n\'y a aucun processus FIFO ou Round-robin activable.' },
    { ch: 'Linux', q: 'Quel est le danger de la classe FIFO sous Linux ?', r: ['pas de tranche de temps : attention aux boucles infinies', 'la famine est impossible', 'elle fait trop de commutations', 'elle ignore les priorités'],
      e: 'Le premier de la file la plus prioritaire tourne jusqu\'à ce qu\'il s\'arrête (E/S ou fin) : une boucle infinie monopolise le CPU.' },
    { ch: 'Linux', q: 'Pour utiliser les classes FIFO ou Round-robin sous Linux, il faut…', r: ['des droits spécifiques (root, ou autorisé par root)', 'un processeur multicœur', 'recompiler le noyau', 'rien de particulier'],
      e: 'Ce sont des classes « temps réel » : un utilisateur normal ne doit pas pouvoir bloquer la machine.' },
    { ch: 'Linux', q: 'Dans la classe « Other », que devient la priorité d\'un processus qui a été suspendu ?', r: ['elle augmente', 'elle diminue', 'elle ne change pas', 'elle devient maximale'],
      e: 'Priorité dynamique : elle augmente après une suspension et diminue chaque fois qu\'il redevient prêt.' },
    { ch: 'Linux', q: 'Les versions LTS d\'Ubuntu sont supportées…', r: ['5 ans', '9 mois', '2 ans', '10 ans'],
      e: 'Les versions non LTS ne sont supportées que 9 mois.' },
    { ch: 'Linux', q: 'Le numéro de version Ubuntu 22.04 signifie…', r: ['année 2022, mois d\'avril', 'version 22, correctif 4', '22e version, 4e compilation', 'noyau Linux 22.04'],
      e: 'Numérotation ANNEE.MOIS : les sorties ont lieu en avril et en octobre.' },
    { ch: 'Linux', q: 'Quelles partitions sont nécessaires pour installer Linux ?', r: ['la racine (/) et le swap', '/home et /boot', '/var et /home', 'seulement /boot'],
      e: '/home, /var, /boot… sont optionnelles.' },
    { ch: 'Linux', q: 'Pour installer une distribution GNU/Linux sur un PC UEFI, le « secure boot »…', r: ['doit le plus souvent être désactivé', 'doit être activé', 'n\'existe que sur les BIOS', 'remplace le partitionnement'],
      e: 'Le secure boot vérifie la signature de l\'OS ; il faut généralement le désactiver pendant l\'installation.' },
    { ch: 'Linux', q: 'Quelles sont les trois distributions Linux « mères » ?', r: ['Slackware, Red Hat, Debian', 'Ubuntu, Fedora, Mint', 'Debian, Ubuntu, Arch', 'Red Hat, CentOS, Fedora'],
      e: 'Ubuntu et Mint dérivent de Debian ; Fedora et CentOS de Red Hat.' },
    // Entrées / sorties
    { ch: 'E/S', q: 'Quelle est la différence entre un périphérique « bloc » et un périphérique « caractère » ?', r: ['bloc : données par blocs adressables, donc accès aléatoire', 'caractère : accès aléatoire aux données', 'bloc : données envoyées octet par octet', 'aucune, ce sont deux noms pour la même chose'],
      e: 'Un périphérique caractère envoie ou reçoit octet par octet, en accès séquentiel.' },
    { ch: 'E/S', q: 'Le DMA (Direct Memory Access) permet…', r: ['d\'échanger des données entre la mémoire et un module d\'E/S sans utiliser le processeur', 'd\'accélérer le cache L1', 'de gérer les interruptions logicielles', 'de partager la RAM entre processus'],
      e: 'Le processeur est libéré pendant le transfert.' },
    { ch: 'E/S', q: 'En E/S programmée, le processus qui a lancé l\'opération…', r: ['attend activement (busy wait) qu\'elle se termine', 'est mis à l\'état bloqué', 'continue sans attendre', 'est terminé'],
      e: 'Avec une E/S par interruption bloquante, au contraire, l\'OS met le processus à l\'état bloqué et ordonnance un autre processus.' },
    { ch: 'E/S', q: 'Avec le polling…', r: ['c\'est le programme qui interroge régulièrement le périphérique', 'c\'est le périphérique qui prévient le processeur', 'c\'est le DMA qui fait le transfert', 'le noyau est désactivé'],
      e: 'Avec les interruptions, c\'est l\'inverse : le périphérique prévient quand il est prêt.' },
    { ch: 'E/S', q: 'Lors d\'une E/S bloquante pilotée par interruption, l\'OS…', r: ['met le processus à l\'état bloqué et ordonnance un autre processus', 'laisse le processus attendre activement', 'laisse le processus continuer son calcul', 'arrête le processeur'],
      e: 'C\'est exactement la zone « Bloqués » du jeu : le CPU est rendu à un autre processus pendant l\'E/S.' },
  ];
  QCM.forEach(item => { item.ch = item.ch || 'Ordonnancement'; });
  QCM.push(...QCM_COURS);

  const RANGS = [
    { xp: 0, nom: 'Stagiaire du noyau' },
    { xp: 150, nom: 'Gardien de la file' },
    { xp: 400, nom: 'Ordonnanceur junior' },
    { xp: 800, nom: 'Dompteur de quantum' },
    { xp: 1400, nom: 'Ordonnanceur confirmé' },
    { xp: 2200, nom: 'Maître du CPU' },
  ];

  racine.Contenu = { NIVEAUX, FICHES, RANGS, QCM };
  if (typeof module !== 'undefined' && module.exports) module.exports = racine.Contenu;
})(this);
