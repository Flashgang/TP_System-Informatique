/*
 * entrainement.js — Onglet « Exercices » : entraînement type examen.
 *
 * Trois types de questions, écrits comme des « composants » réutilisables :
 *   calcul(zone, options, fini) : calculer un indicateur (attente, rotation…)
 *   dessin(zone, options, fini) : dessiner soi-même le Gantt du CPU
 *   qcm(zone, options, fini)    : question de cours à choix multiple
 * Chaque composant affiche sa question dans `zone`, puis appelle
 * fini({ points (0 à 1), html (correction), etat (pour redessiner le Gantt) }).
 *
 * L'entraînement les utilise un par un ; l'examen blanc en enchaîne 5,
 * sans correction immédiate, puis donne une note sur 20.
 */
(function () {
  'use strict';

  const M = window.Moteur, S = window.Scenario, G = window.Gantt, C = window.Contenu;
  const P = window.Revision.Progression;
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = v => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: 2 });
  const hasard = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const melanger = t => { const r = t.slice(); for (let i = r.length - 1; i > 0; i--) { const j = hasard(0, i); [r[i], r[j]] = [r[j], r[i]]; } return r; };

  const EXO_ALGOS = [
    { algo: 'FCFS', preemption: false },
    { algo: 'SJF', preemption: false },
    { algo: 'SJF', preemption: true },
    { algo: 'PRIO', preemption: false },
    { algo: 'PRIO', preemption: true },
    { algo: 'RR', preemption: false, quantum: 2 },
    { algo: 'RR', preemption: false, quantum: 3 },
  ];

  /* Tire un scénario « propre » : au moins 2 vrais choix, quelqu'un qui attend,
   * et AUCUNE égalité entre candidats (sinon il y aurait plusieurs Gantt justes). */
  function tirerScenario(avecES) {
    let dernier = null;
    for (let essai = 0; essai < 300; essai++) {
      const config = Object.assign({}, M.CONFIG_DEFAUT, EXO_ALGOS[hasard(0, EXO_ALGOS.length - 1)]);
      const sc = S.aleatoire(hasard(3, 4), hasard(1, 1e6), avecES);
      const etat = M.creerEtat(sc, config);
      let choix = 0, egalite = false;
      const pas = []; // les vraies décisions, avec leur justification (pour la correction)
      while (!etat.termine) {
        const d = M.debutTic(etat);
        if (d) {
          const ok = M.acceptables(etat, d);
          if (ok.length > 1) egalite = true;
          if (d.candidats.length > 1) {
            choix++;
            pas.push({ t: d.t, elu: ok[0], candidats: d.candidats.map(id => etat.procs[id].nom), texte: M.explication(etat, d) });
          }
          M.appliquerChoix(etat, d, ok[0]);
        }
        M.finTic(etat);
      }
      dernier = { sc, config, etat, pas };
      if (!egalite && choix >= 2 && etat.procs.some(p => p.attente > 0)) return dernier;
    }
    return dernier;
  }

  function enonce(sc, config) {
    return `<div class="exo-algo">Algorithme : <b>${esc(window.App.nomConfig(config))}</b> <span class="aide">(priorité : petit nombre = prioritaire)</span></div>
      <table class="tableau compact">
        <thead><tr><th>Processus</th><th>Arrivée</th><th>Priorité</th><th>Rafales (CPU / E/S)</th></tr></thead>
        <tbody>${sc.map((p, i) => `<tr><td><i class="pastille" style="background:${G.couleur(i)}"></i>${esc(p.nom)}</td><td>${p.arrivee}</td><td>${p.priorite}</td><td>${p.rafales.map((r, j) => j % 2 ? `<span class="exo-es">E/S ${r}</span>` : `CPU ${r}`).join(' → ')}</td></tr>`).join('')}</tbody>
      </table>`;
  }

  /* Le déroulé pas à pas : à chaque vrai choix, qui pouvait passer et pourquoi
   * l'algorithme élit celui-là. `fautif` = l'instant de la décision à revoir. */
  function deroule(pas, etat, fautif = null) {
    if (!pas.length) return '';
    return `<details class="corr-pas"${fautif !== null ? ' open' : ''}><summary>Pourquoi ce Gantt ? Les décisions une par une</summary><ol>
      ${pas.map(x => `<li class="${x.t === fautif ? 'pas-fautif' : ''}"><b>t = ${x.t}</b> · candidats ${x.candidats.map(esc).join(', ')} → <b>${esc(etat.procs[x.elu].nom)}</b> sur le CPU. <span class="aide">${esc(x.texte)}</span></li>`).join('')}
    </ol></details>`;
  }

  /* =========================================================
   * Composant 1 : calcul d'un indicateur
   * ========================================================= */
  const QUESTIONS = [
    { q: p => `Quel est le <b>temps d'attente</b> de ${p} ?`, val: (i, k) => i.procs[k].attente, cle: 'attente' },
    { q: p => `Quel est le <b>temps de rotation</b> (séjour) de ${p} ?`, val: (i, k) => i.procs[k].rotation, cle: 'rotation' },
    { q: p => `Quel est le <b>temps de réponse</b> de ${p} ?`, val: (i, k) => i.procs[k].reponse, cle: 'reponse' },
    { q: p => `À quel instant ${p} se <b>termine</b>-t-il ?`, val: (i, k) => i.procs[k].fin, cle: 'fin' },
    { q: () => 'Quel est le <b>temps d\'attente moyen</b> ?', val: i => i.attenteMoy, cle: 'attenteMoy', global: true },
    { q: () => 'Quel est le <b>temps de rotation moyen</b> ?', val: i => i.rotationMoy, cle: 'rotationMoy', global: true },
  ];

  function lireNombre(txt) {
    const t = String(txt).trim().replace(',', '.');
    if (/^-?\d+(\.\d+)?\s*\/\s*\d+(\.\d+)?$/.test(t)) { const [a, b] = t.split('/').map(Number); return a / b; }
    return t === '' ? NaN : Number(t);
  }

  /* Devine l'erreur la plus probable en comparant la réponse
   * aux autres grandeurs qu'on confond souvent. */
  function diagnostic(cle, x, p, es, ind) {
    const eq = v => Math.abs(x - v) < 0.01;
    const somme = t => ind.procs.reduce((a, q) => a + q[t], 0);
    const n = ind.procs.length;
    const pistes = {
      attente: [
        [p.rotation, 'Tu as donné le temps de rotation : il faut encore retirer le temps passé sur le CPU' + (es ? ' et en E/S' : '') + '.'],
        [p.rotation - p.cpu, 'Tu as oublié de retirer le temps passé en E/S : un processus bloqué n\'attend pas le CPU, ce n\'est pas de l\'attente.'],
        [p.reponse, 'Tu as donné le temps de réponse : il ne compte que l\'attente avant le 1er passage, pas les attentes suivantes.'],
        [p.fin - p.cpu - es, 'Tu as compté depuis t = 0 : l\'attente commence à l\'arrivée du processus.'],
      ],
      rotation: [
        [p.fin, 'Tu as donné l\'instant de fin : la rotation se compte depuis l\'arrivée (fin − arrivée).'],
        [p.attente, 'Tu as donné le temps d\'attente : la rotation inclut aussi le temps de calcul et d\'E/S.'],
        [p.attente + p.cpu, 'Tu as oublié le temps passé en E/S : la rotation compte tout le séjour, de l\'arrivée à la fin.'],
      ],
      reponse: [
        [p.reponse + p.arrivee, 'Tu as donné l\'instant du 1er passage sur le CPU : il faut retirer l\'arrivée.'],
        [p.attente, 'Tu as donné l\'attente totale : la réponse s\'arrête au premier passage sur le CPU.'],
      ],
      fin: [
        [p.rotation, 'Tu as donné la rotation (fin − arrivée) : la question demande l\'instant de fin, lu sur l\'axe du temps.'],
      ],
      attenteMoy: [
        [somme('attente'), `Tu as donné la somme : il faut encore diviser par le nombre de processus (${n}).`],
        [ind.rotationMoy, 'Tu as donné la rotation moyenne, pas l\'attente moyenne.'],
        [ind.reponseMoy, 'Tu as donné le temps de réponse moyen : l\'attente compte toutes les attentes, pas seulement la première.'],
      ],
      rotationMoy: [
        [somme('rotation'), `Tu as donné la somme : il faut encore diviser par le nombre de processus (${n}).`],
        [ind.attenteMoy, 'Tu as donné l\'attente moyenne, pas la rotation moyenne.'],
        [somme('fin') / n, 'Tu as fait la moyenne des instants de fin : il faut retirer à chacun son arrivée.'],
      ],
    }[cle];
    const piste = pistes.find(([v]) => eq(v));
    return piste ? piste[1] : 'Ce n\'est pas une confusion classique entre deux formules : l\'erreur vient sûrement du Gantt. Compare-le avec celui ci-dessous en suivant les décisions une par une.';
  }

  function calcul(zone, { papier = false, avecES = false, correction = true } = {}, fini) {
    const { sc, config, etat, pas } = tirerScenario(avecES);
    const ind = M.indicateurs(etat);
    const question = QUESTIONS[hasard(0, QUESTIONS.length - 1)];
    const k = hasard(0, sc.length - 1);
    const attendu = question.val(ind, k);
    const texteQ = question.q(`<b>${esc(sc[k].nom)}</b>`);

    zone.innerHTML = `${enonce(sc, config)}
      <div class="exo-gantt gantt-boite"></div>
      <div class="exo-q"><div>${texteQ}</div>
        <div class="exo-saisie"><input type="text" class="exo-reponse" inputmode="decimal" autocomplete="off" placeholder="ta réponse" aria-label="Ta réponse"><button class="btn btn-principal exo-valider">Valider</button></div>
      </div>
      <div class="exo-correction"></div>`;
    const boiteGantt = zone.querySelector('.exo-gantt');
    if (papier) boiteGantt.innerHTML = '<div class="exo-papier">✏️ Construis le diagramme de Gantt sur une feuille, puis réponds. Il sera révélé avec la correction.</div>';
    else G.dessiner(boiteGantt, etat, {});
    const champ = zone.querySelector('.exo-reponse'), bouton = zone.querySelector('.exo-valider');
    setTimeout(() => champ.focus(), 50);

    function valider() {
      const x = lireNombre(champ.value);
      if (Number.isNaN(x)) { zone.querySelector('.exo-correction').innerHTML = '<div class="msg neutre">Entre un nombre (ex. 4, 6,5 ou 13/4).</div>'; return; }
      champ.disabled = bouton.disabled = true;
      const ok = Math.abs(x - attendu) < 0.01;
      const p = ind.procs[k];
      const es = sc[k].rafales.filter((_, j) => j % 2).reduce((a, b) => a + b, 0);
      const detail = {
        attente: `attente = rotation − CPU − E/S = ${p.rotation} − ${p.cpu} − ${es} = <b>${p.attente}</b>`,
        rotation: `rotation = fin − arrivée = ${p.fin} − ${p.arrivee} = <b>${p.rotation}</b>`,
        reponse: `réponse = 1<sup>er</sup> accès au CPU − arrivée = ${p.reponse + p.arrivee} − ${p.arrivee} = <b>${p.reponse}</b>`,
        fin: `${esc(p.nom)} termine sa dernière rafale CPU à t = <b>${p.fin}</b>`,
        attenteMoy: `attente moyenne = (${ind.procs.map(q => q.attente).join(' + ')}) / ${ind.procs.length} = <b>${fmt(ind.attenteMoy)}</b>`,
        rotationMoy: `rotation moyenne = (${ind.procs.map(q => q.rotation).join(' + ')}) / ${ind.procs.length} = <b>${fmt(ind.rotationMoy)}</b>`,
      }[question.cle];
      const pourquoi = ok ? 'Tu as appliqué la bonne formule sur le bon Gantt.' : diagnostic(question.cle, x, p, es, ind);
      const html = `
        <p class="corr-q">${texteQ} — ta réponse : <b>${esc(champ.value)}</b></p>
        <div class="msg ${ok ? 'ok' : 'ko'}">${ok ? '✓ Exact !' : `✗ La bonne réponse est ${fmt(attendu)}.`} <span class="pourquoi">${pourquoi}</span></div>
        <p class="exo-detail">${detail}</p>
        <table class="tableau compact">
          <thead><tr><th>Processus</th><th>Arrivée</th><th>Fin</th><th>Rotation</th><th>Attente</th><th>Réponse</th></tr></thead>
          <tbody>${ind.procs.map((q, i) => `<tr class="${i === k && !question.global ? 'ligne-courante' : ''}"><td>${esc(q.nom)}</td><td>${q.arrivee}</td><td>${q.fin}</td><td>${q.rotation}</td><td>${q.attente}</td><td>${q.reponse}</td></tr>`).join('')}
          <tr><td><b>Moyenne</b></td><td></td><td></td><td><b>${fmt(ind.rotationMoy)}</b></td><td><b>${fmt(ind.attenteMoy)}</b></td><td><b>${fmt(ind.reponseMoy)}</b></td></tr></tbody>
        </table>
        ${deroule(pas, etat)}`;
      if (correction) {
        zone.querySelector('.exo-correction').innerHTML = html;
        G.dessiner(boiteGantt, etat, {});
      } else zone.querySelector('.exo-correction').innerHTML = '<div class="msg neutre">Réponse enregistrée.</div>';
      fini({ points: ok ? 1 : 0, html: enonce(sc, config) + html, etat, titre: 'Calcul' });
    }
    bouton.addEventListener('click', valider);
    champ.addEventListener('keydown', e => { if (e.key === 'Enter') valider(); });
  }

  /* =========================================================
   * Composant 2 : dessine le Gantt
   * ========================================================= */
  function dessin(zone, { avecES = false, correction = true } = {}, fini) {
    const { sc, config, etat, pas } = tirerScenario(avecES);
    const ref = etat.trace.map(l => (typeof l.cpu === 'number' ? l.cpu : null)); // qui est sur le CPU à chaque tic
    const T = ref.length + 2; // 2 colonnes de plus : la longueur ne doit pas donner la réponse
    const choix = new Array(T).fill(null);
    let fige = false;

    zone.innerHTML = `${enonce(sc, config)}
      <p class="aide">Clique (ou glisse) sur la ligne d'un processus pour le mettre sur le CPU pendant ces tics. Reclique pour effacer. Une colonne vide = CPU inactif. Le ▼ marque l'arrivée.</p>
      <div class="dessin gantt-boite">
        <table class="grille">
          <thead><tr><th></th>${Array.from({ length: T }, (_, t) => `<th>${t}</th>`).join('')}</tr></thead>
          <tbody>${sc.map((p, i) => `<tr><th><i class="pastille" style="background:${G.couleur(i)}"></i>${esc(p.nom)}</th>${Array.from({ length: T }, (_, t) =>
            `<td data-p="${i}" data-t="${t}" class="${t < p.arrivee ? 'avant' : ''} ${t === p.arrivee ? 'arrivee' : ''}" style="--c:${G.couleur(i)}"></td>`).join('')}</tr>`).join('')}
          </tbody>
        </table>
      </div>
      <div class="dessin-actions"><button class="btn btn-discret dessin-effacer">Tout effacer</button><button class="btn btn-principal dessin-valider">Valider mon Gantt</button></div>
      <div class="exo-correction"></div>`;

    const cases = [...zone.querySelectorAll('.grille td')];
    const maj = () => cases.forEach(td => td.classList.toggle('plein', choix[+td.dataset.t] === +td.dataset.p));

    // Peinture au clic / glisser : on garde la ligne et l'action (poser ou effacer) du premier clic
    let peinture = null; // { p, poser }
    const appliquer = td => {
      const t = +td.dataset.t, p = +td.dataset.p;
      if (!peinture || p !== peinture.p) return;
      if (peinture.poser) choix[t] = p;
      else if (choix[t] === p) choix[t] = null;
      maj();
    };
    zone.querySelector('.grille').addEventListener('pointerdown', e => {
      const td = e.target.closest('td');
      if (!td || fige) return;
      e.preventDefault();
      if (e.target.hasPointerCapture && e.target.hasPointerCapture(e.pointerId)) e.target.releasePointerCapture(e.pointerId);
      peinture = { p: +td.dataset.p, poser: choix[+td.dataset.t] !== +td.dataset.p };
      appliquer(td);
    });
    zone.querySelector('.grille').addEventListener('pointerover', e => {
      const td = e.target.closest('td');
      if (td && peinture && !fige) appliquer(td);
    });
    const lever = () => { peinture = null; };
    document.addEventListener('pointerup', lever);

    zone.querySelector('.dessin-effacer').addEventListener('click', () => { if (!fige) { choix.fill(null); maj(); } });
    zone.querySelector('.dessin-valider').addEventListener('click', () => {
      if (fige) return;
      fige = true;
      document.removeEventListener('pointerup', lever);
      zone.querySelectorAll('.dessin-actions button').forEach(b => { b.disabled = true; });
      let bons = 0;
      for (let t = 0; t < T; t++) if (choix[t] === (t < ref.length ? ref[t] : null)) bons++;
      cases.forEach(td => {
        const t = +td.dataset.t, p = +td.dataset.p, r = t < ref.length ? ref[t] : null;
        if (choix[t] === p) td.classList.add(r === p ? 'juste' : 'faux');
        else if (r === p) td.classList.add('manquant');
      });
      const points = bons / T;
      // Première colonne fausse, et la décision qui l'explique
      const nomDe = v => (v === null || v === undefined ? 'personne (CPU inactif)' : esc(etat.procs[v].nom));
      const t0 = choix.findIndex((v, t) => v !== (t < ref.length ? ref[t] : null));
      let pourquoi = '', fautif = null;
      if (t0 >= 0) {
        const r = t0 < ref.length ? ref[t0] : null;
        const decision = pas.filter(x => x.t <= t0).pop();
        let raison;
        if (decision && decision.t === t0) raison = esc(decision.texte);
        else if (r === null) raison = t0 >= ref.length ? 'Tout est déjà terminé à cet instant.' : 'Aucun processus n\'est prêt à cet instant : le CPU reste inactif.';
        else if (decision && decision.elu === r) raison = `${nomDe(r)} a été élu à t = ${decision.t} et poursuit sa rafale : rien ne l'interrompt.`;
        else raison = `${nomDe(r)} est le seul processus prêt à cet instant.`;
        fautif = decision ? decision.t : null;
        pourquoi = `<p class="pourquoi-dessin"><b>Première erreur à t = ${t0}</b> : tu as mis ${nomDe(choix[t0])}, il fallait ${nomDe(r)}. ${raison}</p>`;
      }
      const explications = pourquoi + deroule(pas, etat, fautif);
      const html = `
        <div class="msg ${points === 1 ? 'ok' : 'ko'}">${points === 1 ? '✓ Gantt parfait !' : `${bons} colonne${bons > 1 ? 's' : ''} juste${bons > 1 ? 's' : ''} sur ${T}.`}
          <span class="aide">Vert = juste · rouge = faux · pointillés = il fallait mettre ce processus ici.</span></div>
        ${zone.querySelector('.dessin').outerHTML}
        ${explications}
        <h3 class="corr-titre">Le bon diagramme</h3><div class="corr-gantt gantt-boite"></div>`;
      if (correction) {
        zone.querySelector('.exo-correction').innerHTML = `<div class="msg ${points === 1 ? 'ok' : 'ko'}">${points === 1 ? '✓ Gantt parfait !' : `${bons} colonne${bons > 1 ? 's' : ''} juste${bons > 1 ? 's' : ''} sur ${T}.`}
          <span class="aide">Vert = juste · rouge = faux · pointillés = il fallait mettre ce processus ici.</span></div>
          ${explications}
          <h3 class="corr-titre">Le bon diagramme</h3><div class="corr-gantt gantt-boite"></div>`;
        G.dessiner(zone.querySelector('.exo-correction .corr-gantt'), etat, {});
      } else zone.querySelector('.exo-correction').innerHTML = '<div class="msg neutre">Gantt enregistré.</div>';
      fini({ points, html: enonce(sc, config) + html, etat, titre: 'Dessine le Gantt' });
    });
  }

  /* =========================================================
   * Composant 3 : QCM de cours
   * ========================================================= */
  // Une pioche par chapitre : on voit toutes les questions avant d'en revoir une.
  const pioches = {};
  const CHAPITRES = [...new Set(C.QCM.map(q => q.ch))];
  const tirerQCM = (ch = '') => {
    if (!pioches[ch] || !pioches[ch].length) pioches[ch] = melanger(C.QCM.map((q, i) => i).filter(i => !ch || C.QCM[i].ch === ch));
    return C.QCM[pioches[ch].pop()];
  };

  function qcm(zone, { correction = true, chapitre = '' } = {}, fini) {
    const item = tirerQCM(chapitre);
    const ordre = melanger([0, 1, 2, 3]); // la bonne réponse est r[0], on mélange l'affichage
    zone.innerHTML = `<div class="qcm-q">${esc(item.q)}</div>
      <div class="qcm-choix">${ordre.map((i, n) => `<button class="btn qcm-rep" data-i="${i}"><kbd>${'ABCD'[n]}</kbd>${esc(item.r[i])}</button>`).join('')}</div>
      <div class="exo-correction"></div>`;
    const boutons = [...zone.querySelectorAll('.qcm-rep')];
    const repondre = i => {
      if (boutons[0].disabled) return;
      const ok = i === 0;
      boutons.forEach(b => { b.disabled = true; });
      const html = `<p class="corr-q"><b>${esc(item.q)}</b></p>
        <div class="msg ${ok ? 'ok' : 'ko'}">${ok ? '✓' : '✗'} Ta réponse : ${esc(item.r[i])}${ok ? '' : ` — la bonne réponse : <b>${esc(item.r[0])}</b>`}</div>
        <p class="aide">${esc(item.e)}</p>`;
      if (correction) {
        boutons.forEach(b => {
          const k = +b.dataset.i;
          b.classList.toggle('bonne', k === 0);
          b.classList.toggle('mauvaise', k === i && !ok);
        });
        zone.querySelector('.exo-correction').innerHTML = `<div class="msg ${ok ? 'ok' : 'ko'}">${ok ? '✓ Exact !' : '✗ Raté.'} ${esc(item.e)}</div>`;
      } else boutons.find(b => +b.dataset.i === i).classList.add('choisie');
      fini({ points: ok ? 1 : 0, html, titre: 'QCM' });
    };
    boutons.forEach(b => b.addEventListener('click', () => repondre(+b.dataset.i)));
    zone.qcmClavier = touche => { const n = 'abcd'.indexOf(touche.toLowerCase()); if (n >= 0) repondre(ordre[n]); };
  }

  const COMPOSANTS = { calcul, dessin, qcm };

  /* =========================================================
   * Écran « Exercices » : entraînement
   * ========================================================= */
  let mode = 'calcul';
  let examen = null;

  function majScore() {
    const prog = P.get();
    if (examen) return; // le chrono occupe la place pendant l'examen
    const best = prog.examens && prog.examens.meilleure !== null && prog.examens.meilleure !== undefined
      ? ` · Meilleure note à l'examen blanc <b>${fmt(prog.examens.meilleure)}/20</b>` : '';
    $('#exo-score').innerHTML = `Réussis <b>${prog.exos.reussis} / ${prog.exos.total}</b> · Série <b>${prog.exos.serie}</b> 🔥${best}`;
  }

  function options() {
    const o = $('#exo-options');
    if (mode === 'calcul') {
      o.innerHTML = `<label>Mode <select id="exo-papier" style="width:auto"><option value="lire">Gantt fourni (je calcule)</option><option value="papier">Sans Gantt (je le construis sur papier)</option></select></label>
        <label class="case"><input type="checkbox" id="exo-es"> avec E/S</label>
        <button class="btn btn-discret" id="exo-autre">Autre exercice</button>`;
    } else if (mode === 'dessin') {
      o.innerHTML = `<label class="case"><input type="checkbox" id="exo-es"> avec E/S</label>
        <button class="btn btn-discret" id="exo-autre">Autre scénario</button>`;
    } else if (mode === 'qcm') {
      const n = ch => C.QCM.filter(q => !ch || q.ch === ch).length;
      o.innerHTML = `<label>Chapitre <select id="exo-chapitre" style="width:auto"><option value="">Tout le cours (${n('')})</option>${CHAPITRES.map(ch => `<option value="${esc(ch)}">${esc(ch)} (${n(ch)})</option>`).join('')}</select></label>
        <span class="aide">Tirées sans répétition. Touches A, B, C, D pour répondre.</span>`;
    } else o.innerHTML = '';
    const autre = $('#exo-autre');
    if (autre) autre.addEventListener('click', question);
    ['#exo-papier', '#exo-es', '#exo-chapitre'].forEach(s => { const el = $(s); if (el) el.addEventListener('change', question); });
  }

  function question() {
    $('#exo-suivant').hidden = true;
    const zone = $('#exo-zone');
    delete zone.qcmClavier; // le raccourci A/B/C/D ne vaut que pour le QCM affiché
    const o = { avecES: !!($('#exo-es') && $('#exo-es').checked), papier: !!($('#exo-papier') && $('#exo-papier').value === 'papier'), chapitre: $('#exo-chapitre') ? $('#exo-chapitre').value : '', correction: true };
    COMPOSANTS[mode](zone, o, res => {
      const prog = P.get();
      prog.exos.total++;
      let xp;
      if (res.points === 1) {
        prog.exos.reussis++;
        prog.exos.serie++;
        prog.exos.serieMax = Math.max(prog.exos.serieMax, prog.exos.serie);
      } else prog.exos.serie = 0;
      if (mode === 'qcm') xp = res.points ? 5 : 0;
      else if (mode === 'dessin') xp = Math.round(res.points * 25);
      else xp = res.points ? 15 + Math.min(prog.exos.serie - 1, 5) * 3 : 0;
      P.sauver();
      const rang = xp ? P.gagnerXP(xp) : null;
      if (xp || rang) zone.querySelector('.exo-correction').insertAdjacentHTML('beforeend',
        `<p class="gain-ligne">+${xp} XP${rang ? ` · 🎖 Nouveau rang : <b>${esc(rang.nom)}</b>` : ''}</p>`);
      $('#exo-suivant').hidden = false;
      $('#exo-suivant').focus();
      majScore();
    });
  }

  function choisirMode(m) {
    if (examen && m !== 'examen') arreterExamen();
    mode = m;
    $$('.mode-exo').forEach(b => b.classList.toggle('actif', b.dataset.mode === m));
    options();
    majScore();
    if (m === 'examen') accueilExamen();
    else question();
  }

  /* =========================================================
   * Examen blanc : 5 questions, 4 points chacune, chrono
   * ========================================================= */
  const SUJET = [
    { type: 'calcul', o: {}, nom: 'Calcul sur un Gantt fourni' },
    { type: 'dessin', o: {}, nom: 'Dessine le Gantt' },
    { type: 'calcul', o: { papier: true }, nom: 'Calcul sans Gantt' },
    { type: 'qcm', o: {}, nom: 'Question de cours' },
    { type: 'qcm', o: {}, nom: 'Question de cours' },
  ];
  const mmss = ms => { const s = Math.floor(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

  function accueilExamen() {
    $('#exo-suivant').hidden = true;
    delete $('#exo-zone').qcmClavier;
    $('#exo-zone').innerHTML = `<div class="exam-accueil">
      <h3>Examen blanc — 5 questions, noté sur 20</h3>
      <ol>${SUJET.map(q => `<li>${q.nom} <span class="aide">(4 points)</span></li>`).join('')}</ol>
      <p class="aide">Pas de correction pendant l'épreuve : tout est corrigé à la fin. Le Gantt dessiné rapporte des points au prorata des colonnes justes. Le chrono tourne, vise moins de 15 minutes.</p>
      <button class="btn btn-principal" id="exam-go">Commencer l'examen</button>
    </div>`;
    $('#exam-go').addEventListener('click', demarrerExamen);
  }

  function demarrerExamen() {
    examen = { k: 0, res: [], debut: Date.now(), chrono: null };
    examen.chrono = setInterval(majChrono, 1000);
    majChrono();
    etapeExamen();
  }

  function majChrono() {
    if (!examen) return;
    $('#exo-score').innerHTML = `Question <b>${Math.min(examen.k + 1, SUJET.length)} / ${SUJET.length}</b> · ⏱ <b>${mmss(Date.now() - examen.debut)}</b>`;
  }

  function arreterExamen() {
    if (examen) clearInterval(examen.chrono);
    examen = null;
  }

  function etapeExamen() {
    const q = SUJET[examen.k];
    majChrono();
    $('#exo-zone').innerHTML = `<div class="exam-tete"><b>Question ${examen.k + 1} / ${SUJET.length}</b> — ${q.nom}<div class="exam-avance"><i style="width:${(examen.k / SUJET.length) * 100}%"></i></div></div><div class="exam-question"></div>`;
    const ex = examen;
    COMPOSANTS[q.type]($('#exo-zone .exam-question'), Object.assign({}, q.o, { correction: false }), res => {
      if (examen !== ex) return; // examen abandonné entre-temps
      ex.res.push(Object.assign({ nom: q.nom }, res));
      ex.k++;
      setTimeout(() => { if (examen === ex) (ex.k < SUJET.length ? etapeExamen() : finExamen()); }, 650);
    });
  }

  function finExamen() {
    const ex = examen;
    const duree = Date.now() - ex.debut;
    arreterExamen();
    const points = ex.res.map(r => r.points * 4);
    const note = Math.round(points.reduce((a, b) => a + b, 0) * 2) / 2; // au demi-point
    const prog = P.get();
    prog.examens = prog.examens || { nb: 0, meilleure: null };
    const record = prog.examens.meilleure === null || note > prog.examens.meilleure;
    prog.examens.nb++;
    if (record) prog.examens.meilleure = note;
    P.sauver();
    const xp = Math.round(note * 5);
    const rang = xp ? P.gagnerXP(xp) : null;
    if (note >= 16) window.Revision.confettis();
    const mention = note >= 16 ? 'Très bien' : note >= 14 ? 'Bien' : note >= 12 ? 'Assez bien' : note >= 10 ? 'Passable' : 'À retravailler';

    $('#exo-zone').innerHTML = `
      <div class="exam-bilan">
        <div class="score-gros ${note >= 10 ? 'ok' : ''}">${fmt(note)}<span>/ 20</span></div>
        <div>
          <h3>${mention}${record && prog.examens.nb > 1 ? ' — nouveau record !' : ''}</h3>
          <p>Temps : <b>${mmss(duree)}</b> · +${xp} XP${rang ? ` · 🎖 Nouveau rang : <b>${esc(rang.nom)}</b>` : ''}</p>
        </div>
      </div>
      <h3 class="corr-titre">Correction</h3>
      ${ex.res.map((r, i) => `<details class="corr-bloc" ${r.points < 1 ? 'open' : ''}>
        <summary><span>Question ${i + 1} — ${esc(r.nom)}</span><b class="${r.points === 1 ? 'mieux' : r.points === 0 ? 'moins' : ''}">${fmt(Math.round(points[i] * 10) / 10)} / 4</b></summary>
        <div class="corr-corps">${r.html}${r.etat && !/corr-gantt/.test(r.html) ? '<div class="corr-gantt gantt-boite"></div>' : ''}</div>
      </details>`).join('')}
      <div class="actions-fin"><button class="btn btn-principal" id="exam-encore">Repasser un examen</button></div>`;
    // Les Gantt de correction sont dessinés à l'ouverture (il faut la largeur de la boîte)
    $$('#exo-zone .corr-bloc').forEach((d, i) => {
      const dessiner = () => { const b = d.querySelector('.corr-gantt'); if (b && ex.res[i].etat && !b.dataset.fait) { b.dataset.fait = '1'; G.dessiner(b, ex.res[i].etat, {}); } };
      if (d.open) dessiner();
      d.addEventListener('toggle', () => { if (d.open) dessiner(); });
    });
    $('#exam-encore').addEventListener('click', accueilExamen);
    majScore();
  }

  /* =========================================================
   * Branchements
   * ========================================================= */
  $$('.mode-exo').forEach(b => b.addEventListener('click', () => choisirMode(b.dataset.mode)));
  $('#exo-suivant').addEventListener('click', question);
  document.addEventListener('keydown', e => {
    if ($('#ecran-exercices').hidden || (e.target.matches && e.target.matches('input, textarea, select')) || e.metaKey || e.ctrlKey) return;
    const zone = examen ? $('#exo-zone .exam-question') : $('#exo-zone');
    if (zone && zone.qcmClavier && /^[abcdABCD]$/.test(e.key)) zone.qcmClavier(e.key);
  });

  let ouvert = false;
  function remettreAZero() {
    if (!confirm('Remettre à zéro le compteur d\'exercices (réussis, série, meilleure note à l\'examen blanc) ? Ton XP et tes étoiles sont gardés.')) return;
    const prog = P.get();
    prog.exos = { reussis: 0, total: 0, serie: 0, serieMax: 0 };
    prog.examens = { nb: 0, meilleure: null };
    P.sauver();
    majScore();
  }
  document.addEventListener('DOMContentLoaded', () => { const b = $('#exo-raz'); if (b) b.addEventListener('click', remettreAZero); });

  function ouvrir() {
    if (!ouvert) { ouvert = true; choisirMode('calcul'); } else majScore();
  }

  window.Entrainement = { ouvrir };
})();
