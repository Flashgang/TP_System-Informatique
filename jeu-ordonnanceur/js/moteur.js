/*
 * moteur.js — Moteur de simulation de l'ordonnanceur (aucun affichage ici).
 *
 * Le temps est discret : on avance tic par tic. Un tic se déroule en 4 temps :
 *   1. debutTic()         : les processus qui reviennent d'E/S, puis ceux qui
 *                           arrivent, entrent dans la file des prêts. En Round
 *                           Robin, on vérifie si le quantum est épuisé.
 *   2. decisionCourante() : y a-t-il un choix à faire ? (CPU libre, ou bien
 *                           la file a changé alors que la préemption est active)
 *   3. appliquerChoix()   : on élit le processus choisi — par le JOUEUR ou par
 *                           l'ALGORITHME DE RÉFÉRENCE (même moteur pour les deux).
 *   4. finTic()           : on exécute le tic (CPU, E/S, attente) puis on gère
 *                           les fins de rafale.
 *
 * Un processus = une suite de rafales qui alternent : CPU, E/S, CPU, E/S, ..., CPU.
 * Les E/S se font en parallèle (chaque processus a son propre périphérique).
 *
 * Conventions (classiques en cours) :
 *   - à un même instant, entrent dans la file, dans cet ordre : retours d'E/S,
 *     nouveaux arrivants, puis le processus dont le quantum vient d'expirer ;
 *   - égalité entre candidats : le premier dans la file (FIFO) ;
 *   - préemption seulement si le nouveau est STRICTEMENT meilleur ;
 *   - priorité : plus le nombre est petit, plus le processus est prioritaire.
 */
(function (racine) {
  'use strict';

  const TIC_MAX = 5000; // garde-fou contre une boucle infinie

  const ALGOS = {
    FCFS: { nom: 'FCFS', long: 'Premier arrivé, premier servi', preemptif: false },
    SJF:  { nom: 'SJF / SRTF', long: 'Plus courte rafale CPU d\'abord (SRTF si préemptif)', preemptif: true },
    PRIO: { nom: 'Priorités', long: 'Priorité statique (petit nombre = prioritaire)', preemptif: true },
    PDYN: { nom: 'Priorités dynamiques', long: 'Priorité + vieillissement : gagne 1 niveau tous les N tics d\'attente', preemptif: true },
    RR:   { nom: 'Round Robin', long: 'Tourniquet : chacun son tour, pendant au plus un quantum', preemptif: false },
  };

  const CONFIG_DEFAUT = { algo: 'FCFS', preemption: false, quantum: 2, coutCommutation: 0, vieillissement: 3 };

  /* ---------- Création ---------- */

  function creerEtat(scenario, config) {
    const procs = scenario.map((p, i) => ({
      id: i,
      nom: p.nom,
      arrivee: p.arrivee,
      prio: p.priorite,
      rafales: p.rafales.slice(), // [CPU, E/S, CPU, ...]
      idx: 0,                     // rafale en cours
      reste: p.rafales[0],        // tics restants dans la rafale en cours
      etat: 'futur',              // futur | pret | elu | commut | es | retour | fini
      attente: 0,                 // tics passés dans la file des prêts
      attenteCourante: 0,         // tics d'attente depuis la dernière élection (vieillissement)
      debut: null,                // 1er tic passé sur le CPU (temps de réponse)
      fin: null,
    }));
    return {
      t: 0,
      config: Object.assign({}, CONFIG_DEFAUT, config),
      procs,
      file: [],              // ids de la file des prêts, dans l'ordre
      cpu: null,             // id du processus élu
      quantumUtilise: 0,
      commutation: null,     // { reste, cible } pendant un changement de contexte
      dernier: null,         // dernier processus passé sur le CPU
      evenement: false,      // la file a changé depuis la dernière décision
      nouveaux: [],          // ids entrés dans la file à ce tic (pour l'affichage)
      retourES: [],          // ids qui reviendront d'E/S au prochain tic
      finQuantum: null,      // id qui vient d'épuiser son quantum (Round Robin)
      ticPrepare: false,
      trace: [],             // une ligne par tic : { cpu, etats[] } -> diagramme de Gantt
      ticsOccupes: 0,
      ticsCommutation: 0,
      nbCommutations: 0,
      nbPreemptions: 0,
      termine: procs.length === 0,
    };
  }

  function preemptionActive(config) {
    return config.preemption && ALGOS[config.algo].preemptif;
  }

  /* ---------- 1. Début de tic ---------- */

  function entrerFile(etat, id) {
    etat.procs[id].etat = 'pret';
    etat.file.push(id);
    etat.nouveaux.push(id);
    etat.evenement = true;
  }

  function debutTic(etat) {
    if (etat.termine) return null;
    if (!etat.ticPrepare) {
      etat.ticPrepare = true;
      etat.nouveaux = [];
      // a) retours d'E/S (par ordre d'id)
      etat.retourES.sort((a, b) => a - b).forEach(id => entrerFile(etat, id));
      etat.retourES = [];
      // b) nouveaux arrivants
      etat.procs
        .filter(p => p.etat === 'futur' && p.arrivee <= etat.t)
        .forEach(p => entrerFile(etat, p.id));
      // c) Round Robin : quantum épuisé -> en queue de file (s'il y a quelqu'un d'autre)
      const c = etat.config;
      if (c.algo === 'RR' && etat.cpu !== null && etat.quantumUtilise >= c.quantum) {
        if (etat.file.length) {
          const id = etat.cpu;
          etat.cpu = null;
          etat.finQuantum = id;
          etat.procs[id].etat = 'pret';
          etat.file.push(id);
        } else {
          etat.quantumUtilise = 0; // seul en lice : il repart pour un quantum
        }
      }
    }
    return decisionCourante(etat);
  }

  /* ---------- 2. Faut-il décider ? ---------- */

  function decisionCourante(etat) {
    if (etat.termine || etat.commutation) return null;
    const base = { t: etat.t, nouveaux: etat.nouveaux.slice() };
    if (etat.cpu === null) {
      if (!etat.file.length) return null; // CPU inactif, personne à élire
      return Object.assign(base, {
        type: etat.finQuantum !== null ? 'quantum' : 'libre',
        candidats: etat.file.slice(),
        courant: null,
        sortant: etat.finQuantum,
      });
    }
    if (preemptionActive(etat.config) && etat.evenement && etat.file.length) {
      return Object.assign(base, { type: 'preemption', candidats: [etat.cpu, ...etat.file], courant: etat.cpu, sortant: null });
    }
    return null;
  }

  /* ---------- 3. Appliquer un choix ---------- */

  function lancer(etat, id) {
    const p = etat.procs[id];
    p.attenteCourante = 0;
    etat.quantumUtilise = 0;
    if (etat.dernier !== null && etat.dernier !== id) {
      etat.nbCommutations++;
      if (etat.config.coutCommutation > 0) {
        etat.commutation = { reste: etat.config.coutCommutation, cible: id };
        p.etat = 'commut';
        return;
      }
    }
    etat.cpu = id;
    p.etat = 'elu';
  }

  function appliquerChoix(etat, decision, id) {
    etat.evenement = false;
    if (id === etat.cpu) return; // on garde le processus en cours
    const pos = etat.file.indexOf(id);
    if (pos < 0) throw new Error('Processus ' + id + ' absent de la file des prêts');
    etat.file.splice(pos, 1);
    if (etat.cpu !== null) { // préemption : l'ancien élu retourne en queue de file
      const ancien = etat.cpu;
      etat.cpu = null;
      etat.procs[ancien].etat = 'pret';
      etat.file.push(ancien);
      etat.nbPreemptions++;
    }
    lancer(etat, id);
  }

  /* ---------- 4. Fin de tic ---------- */

  function avancerRafale(etat, p) {
    p.idx++;
    if (p.idx >= p.rafales.length) { p.etat = 'fini'; p.fin = etat.t; return; }
    p.reste = p.rafales[p.idx];
    if (p.idx % 2 === 1) p.etat = 'es';                  // rafale impaire = E/S
    else { p.etat = 'retour'; etat.retourES.push(p.id); } // rafale paire = CPU -> file au prochain tic
  }

  function finTic(etat) {
    if (etat.termine) return;
    debutTic(etat); // sans effet si le tic est déjà préparé
    const c = etat.config;
    const ligne = { cpu: null, etats: etat.procs.map(p => p.etat) };

    // CPU
    if (etat.commutation) {
      ligne.cpu = 'CS';
      etat.commutation.reste--;
      etat.ticsCommutation++;
    } else if (etat.cpu !== null) {
      const p = etat.procs[etat.cpu];
      ligne.cpu = p.id;
      if (p.debut === null) p.debut = etat.t;
      p.reste--;
      etat.quantumUtilise++;
      etat.dernier = p.id;
      etat.ticsOccupes++;
    }
    // attente dans la file (+ vieillissement)
    for (const id of etat.file) {
      const p = etat.procs[id];
      p.attente++;
      p.attenteCourante++;
      if (c.algo === 'PDYN' && p.attenteCourante % c.vieillissement === 0 && p.prio - p.attenteCourante / c.vieillissement >= 0) {
        etat.evenement = true; // une priorité a changé : nouvelle occasion de préempter
      }
    }
    // E/S
    const enES = etat.procs.filter(p => p.etat === 'es');
    enES.forEach(p => p.reste--);

    etat.trace.push(ligne);
    etat.t++;

    // fins de rafale
    enES.filter(p => p.reste === 0).forEach(p => avancerRafale(etat, p));
    if (typeof ligne.cpu === 'number') {
      const p = etat.procs[ligne.cpu];
      if (p.reste === 0) { etat.cpu = null; etat.quantumUtilise = 0; avancerRafale(etat, p); }
    }
    if (etat.commutation && etat.commutation.reste === 0) {
      const id = etat.commutation.cible;
      etat.commutation = null;
      etat.cpu = id;
      etat.procs[id].etat = 'elu';
    }

    etat.finQuantum = null;
    etat.ticPrepare = false;
    if (etat.procs.every(p => p.etat === 'fini') || etat.t >= TIC_MAX) etat.termine = true;
  }

  /* ---------- Algorithme de référence ---------- */

  function prioEffective(etat, p) {
    if (etat.config.algo !== 'PDYN') return p.prio;
    return Math.max(0, p.prio - Math.floor(p.attenteCourante / etat.config.vieillissement));
  }

  // Critère à minimiser selon l'algorithme
  function cle(etat, id) {
    const p = etat.procs[id];
    return etat.config.algo === 'SJF' ? p.reste : prioEffective(etat, p);
  }

  // Tous les choix corrects (plusieurs en cas d'égalité). Le 1er = choix canonique.
  function acceptables(etat, d) {
    const algo = etat.config.algo;
    if (algo === 'FCFS' || algo === 'RR') {
      return d.type === 'preemption' ? [d.courant] : [etat.file[0]];
    }
    const min = Math.min(...d.candidats.map(id => cle(etat, id)));
    if (d.type === 'preemption' && cle(etat, d.courant) === min) return [d.courant];
    return d.candidats.filter(id => cle(etat, id) === min);
  }

  function choixReference(etat, d) {
    return acceptables(etat, d)[0];
  }

  function explication(etat, d) {
    const ok = acceptables(etat, d);
    const nom = id => etat.procs[id].nom;
    const noms = ok.map(nom).join(' ou ');
    const algo = etat.config.algo;
    if (algo === 'FCFS') {
      return d.type === 'preemption'
        ? `FCFS ne préempte jamais : ${nom(d.courant)} garde le CPU.`
        : `FCFS : on élit la tête de la file des prêts, ${noms}.`;
    }
    if (algo === 'RR') {
      const q = d.type === 'quantum' ? `${nom(d.sortant)} a épuisé son quantum et repasse en queue ; ` : '';
      return `Round Robin : ${q}on élit la tête de la file, ${noms}.`;
    }
    const v = cle(etat, ok[0]);
    const critere = algo === 'SJF' ? `rafale CPU restante la plus courte (${v})` : `meilleure priorité (${v}, petit = prioritaire)`;
    if (d.type === 'preemption' && ok[0] === d.courant) {
      return `${nom(d.courant)} garde le CPU : personne n'a une ${critere.replace('la plus courte', 'strictement plus courte').replace('meilleure', 'strictement meilleure')}.`;
    }
    return `${noms} : ${critere}${ok.length > 1 ? ' — égalité, les deux sont acceptés' : ''}.`;
  }

  /* ---------- Simulation complète ---------- */

  function simuler(scenario, config) {
    const etat = creerEtat(scenario, config);
    while (!etat.termine) {
      const d = debutTic(etat);
      if (d) appliquerChoix(etat, d, choixReference(etat, d));
      finTic(etat);
    }
    return etat;
  }

  // Joue l'algorithme de référence à partir d'un état existant (fin automatique)
  function terminerAuto(etat) {
    while (!etat.termine) {
      const d = debutTic(etat);
      if (d) appliquerChoix(etat, d, choixReference(etat, d));
      finTic(etat);
    }
    return etat;
  }

  /* ---------- Indicateurs de performance ---------- */

  function indicateurs(etat) {
    const procs = etat.procs.map(p => ({
      nom: p.nom,
      arrivee: p.arrivee,
      fin: p.fin,
      cpu: p.rafales.filter((_, i) => i % 2 === 0).reduce((a, b) => a + b, 0),
      rotation: p.fin - p.arrivee,              // temps de séjour (turnaround)
      attente: p.attente,                        // temps passé dans la file des prêts
      reponse: p.debut === null ? null : p.debut - p.arrivee, // 1er accès au CPU
    }));
    const n = procs.length || 1;
    const moy = k => procs.reduce((s, p) => s + (p[k] || 0), 0) / n;
    const duree = etat.t;
    return {
      procs,
      rotationMoy: moy('rotation'),
      attenteMoy: moy('attente'),
      reponseMoy: moy('reponse'),
      attenteMax: Math.max(0, ...procs.map(p => p.attente)),
      duree,
      utilisation: duree ? etat.ticsOccupes / duree : 0,
      debit: duree ? procs.length / duree : 0,
      commutations: etat.nbCommutations,
      ticsCommutation: etat.ticsCommutation,
      preemptions: etat.nbPreemptions,
    };
  }

  // Signature du CPU (sert au mode « Devine l'algorithme »)
  function signatureCPU(etat) {
    return etat.trace.map(l => (l.cpu === null ? '-' : l.cpu)).join(',');
  }

  const Moteur = {
    ALGOS, CONFIG_DEFAUT,
    creerEtat, debutTic, decisionCourante, appliquerChoix, finTic,
    acceptables, choixReference, explication, prioEffective, preemptionActive,
    simuler, terminerAuto, indicateurs, signatureCPU,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Moteur;
  else racine.Moteur = Moteur;
})(this);
