// Calcule le Gantt théorique d'un scénario avec le moteur du « Jeu de l'ordonnanceur ».
// node theorie.js > theorie.json
const M = require('../../jeu-ordonnanceur/js/moteur.js');
const S = require('../../jeu-ordonnanceur/js/scenario.js');
const SCEN = {
  cours: 'P1 0 3 8\nP2 1 1 4\nP3 2 4 9\nP4 3 2 5',
  es: 'P1 0 2 4 3 2\nP2 1 1 2 2 2 2 1\nP3 2 3 6\nP4 4 2 1 4 3',
};
const CONFIGS = {
  'cours-fcfs': ['cours', { algo: 'FCFS' }],
  'cours-rr4': ['cours', { algo: 'RR', quantum: 4 }],
  'cours-prio': ['cours', { algo: 'PRIO', preemption: true }],
  'es-fcfs': ['es', { algo: 'FCFS' }],
};
const res = {};
for (const [nom, [sc, c]] of Object.entries(CONFIGS)) {
  const lu = S.parser(SCEN[sc]);
  const procs = lu.procs || lu.processus || lu;
  const etat = M.simuler(procs, Object.assign({}, M.CONFIG_DEFAUT, c));
  const segs = []; // [nom, début, fin] en tics
  etat.trace.forEach((l, t) => {
    if (typeof l.cpu !== 'number') return;
    const n = etat.procs[l.cpu].nom, d = segs[segs.length - 1];
    if (d && d[0] === n && d[2] === t) d[2] = t + 1; else segs.push([n, t, t + 1]);
  });
  const ind = M.indicateurs(etat);
  res[nom] = { segs, procs: ind.procs.map(p => ({ nom: p.nom, fin: p.fin, attente: p.attente, rotation: p.rotation })), attenteMoy: ind.attenteMoy };
}
console.log(JSON.stringify(res, null, 1));
