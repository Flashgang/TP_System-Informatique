/*
 * scenario.js — Lecture / écriture / génération des scénarios (liste de processus).
 *
 * Format texte (une ligne par processus, # = commentaire) :
 *     nom  arrivée  priorité  rafales...
 *     P1   0        2         5 3 2      -> CPU 5, E/S 3, CPU 2
 * Les rafales alternent CPU / E/S et finissent par une rafale CPU (nombre impair).
 *
 * Format JSON accepté aussi :
 *     [ { "nom": "P1", "arrivee": 0, "priorite": 2, "rafales": [5, 3, 2] } ]
 */
(function (racine) {
  'use strict';

  const MAX_PROCS = 12;

  function valider(p, ou, erreurs) {
    if (!p.rafales.length) erreurs.push(`${ou} : il faut au moins une rafale CPU.`);
    else if (p.rafales.some(r => r <= 0)) erreurs.push(`${ou} : chaque rafale doit durer au moins 1 tic.`);
    else if (p.rafales.length % 2 === 0) erreurs.push(`${ou} : la dernière rafale doit être une rafale CPU (nombre impair de rafales).`);
    else return true;
    return false;
  }

  function parserJSON(texte) {
    const erreurs = [];
    let donnees;
    try { donnees = JSON.parse(texte); } catch (e) { return { procs: [], erreurs: ['JSON invalide : ' + e.message] }; }
    if (!Array.isArray(donnees)) donnees = donnees.processus || donnees.processes || [];
    const procs = [];
    donnees.forEach((o, i) => {
      const p = {
        nom: String(o.nom ?? o.name ?? `P${i + 1}`),
        arrivee: Number(o.arrivee ?? o.arrival ?? 0),
        priorite: Number(o.priorite ?? o.priority ?? 0),
        rafales: (o.rafales ?? o.bursts ?? (o.duree !== undefined ? [o.duree] : [])).map(Number),
      };
      const nombres = [p.arrivee, p.priorite, ...p.rafales];
      if (nombres.some(v => !Number.isInteger(v) || v < 0)) { erreurs.push(`Processus ${i + 1} : valeurs entières positives attendues.`); return; }
      if (valider(p, `Processus ${p.nom}`, erreurs)) procs.push(p);
    });
    return finaliser(procs, erreurs);
  }

  function parser(texte) {
    const t = (texte || '').trim();
    if (!t) return { procs: [], erreurs: ['Le scénario est vide.'] };
    if (t[0] === '[' || t[0] === '{') return parserJSON(t);

    const procs = [], erreurs = [];
    t.split(/\r?\n/).forEach((brut, i) => {
      const ligne = brut.replace(/#.*/, '').trim();
      if (!ligne) return;
      const ou = `Ligne ${i + 1}`;
      const mots = ligne.split(/[\s,;]+/);
      if (mots.length < 4) { erreurs.push(`${ou} : il faut nom, arrivée, priorité puis au moins une rafale CPU.`); return; }
      const [nom, ...reste] = mots;
      const vals = reste.map(Number);
      if (vals.some(v => !Number.isInteger(v) || v < 0)) { erreurs.push(`${ou} : les valeurs doivent être des entiers positifs.`); return; }
      const [arrivee, priorite, ...rafales] = vals;
      const p = { nom, arrivee, priorite, rafales };
      if (valider(p, ou, erreurs)) procs.push(p);
    });
    return finaliser(procs, erreurs);
  }

  function finaliser(procs, erreurs) {
    const vus = new Set();
    procs.forEach(p => { if (vus.has(p.nom)) erreurs.push(`Nom en double : ${p.nom}.`); vus.add(p.nom); });
    if (!procs.length && !erreurs.length) erreurs.push('Aucun processus trouvé.');
    if (procs.length > MAX_PROCS) erreurs.push(`Maximum ${MAX_PROCS} processus.`);
    return { procs, erreurs };
  }

  function serialiser(procs) {
    const l = Math.max(3, ...procs.map(p => p.nom.length));
    const lignes = procs.map(p =>
      `${p.nom.padEnd(l)}  ${String(p.arrivee).padStart(3)}  ${String(p.priorite).padStart(3)}    ${p.rafales.join(' ')}`);
    return [
      '# Jeu de l\'ordonnanceur — scénario',
      '# nom  arrivée  priorité  rafales (CPU E/S CPU E/S ... CPU)',
      ...lignes,
    ].join('\n') + '\n';
  }

  /* Générateur pseudo-aléatoire à graine (mulberry32) : même graine = même partie */
  function generateur(graine) {
    let a = graine >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function aleatoire(n, graine, avecES = true) {
    const r = generateur(graine);
    const ent = (a, b) => a + Math.floor(r() * (b - a + 1));
    const arrivees = [0];
    for (let i = 1; i < n; i++) arrivees.push(ent(0, 3 * n));
    arrivees.sort((a, b) => a - b);
    return arrivees.map((arrivee, i) => {
      const nbCPU = avecES ? ent(1, 3) : 1;
      const rafales = [];
      for (let k = 0; k < nbCPU; k++) {
        if (k > 0) rafales.push(ent(1, 5)); // E/S
        rafales.push(ent(1, 6));            // CPU
      }
      return { nom: `P${i + 1}`, arrivee, priorite: ent(1, 5), rafales };
    });
  }

  const PRESETS = [
    {
      nom: 'Exemple de cours (sans E/S)',
      texte: `# Exemple classique : comparer SJF et SRTF
P1  0  3  8
P2  1  1  4
P3  2  4  9
P4  3  2  5
`,
    },
    {
      nom: 'Avec entrées/sorties',
      texte: `# Processus qui alternent calcul et E/S
P1  0  2  4 3 2
P2  1  1  2 2 2 2 1
P3  2  3  6
P4  4  2  1 4 3
P5  6  4  3 1 1
`,
    },
    {
      nom: 'Famine (priorités statiques)',
      texte: `# PBas (priorité 5) est sans cesse doublé par des processus prioritaires.
# Priorités statiques + préemption : il attend jusqu'à la fin.
# Priorités dynamiques : le vieillissement finit par le faire passer.
PBas  1  5  3
P1    0  1  3
P2    3  1  3
P3    6  1  3
P4    9  1  3
P5   12  1  3
P6   15  1  3
P7   18  1  3
P8   21  1  3
`,
    },
    {
      nom: 'Round Robin (calcul pur)',
      texte: `# Processus de calcul : idéal pour étudier la taille du quantum
P1  0  1  10
P2  0  1  4
P3  1  1  7
P4  2  1  2
P5  3  1  6
`,
    },
  ];

  const Scenario = { parser, serialiser, aleatoire, generateur, PRESETS, MAX_PROCS };

  if (typeof module !== 'undefined' && module.exports) module.exports = Scenario;
  else racine.Scenario = Scenario;
})(this);
