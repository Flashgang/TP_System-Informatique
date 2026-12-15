/*
 * app.js — Interface graphique : écrans, partie du joueur, résultats,
 * mode « Devine l'algorithme » et étude du quantum.
 *
 * Toute la logique d'ordonnancement est dans moteur.js : ici on se contente
 * d'appeler le moteur et d'afficher son état.
 */
(function () {
  'use strict';

  const M = window.Moteur, S = window.Scenario, G = window.Gantt, Gr = window.Graphique;
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = v => (v === null || v === undefined || Number.isNaN(v)) ? '—'
    : Number(v).toLocaleString('fr-FR', { maximumFractionDigits: 2 });
  const pct = v => fmt(v * 100) + ' %';
  const entier = (el, min, max) => Math.min(max, Math.max(min, parseInt(el.value, 10) || min));

  // Variantes utilisées pour les comparaisons et le mode « Devine »
  const VARIANTES = [
    { algo: 'FCFS', preemption: false, nom: 'FCFS' },
    { algo: 'SJF', preemption: false, nom: 'SJF (non préemptif)' },
    { algo: 'SJF', preemption: true, nom: 'SRTF (SJF préemptif)' },
    { algo: 'PRIO', preemption: false, nom: 'Priorités (non préemptif)' },
    { algo: 'PRIO', preemption: true, nom: 'Priorités (préemptif)' },
    { algo: 'PDYN', preemption: true, nom: 'Priorités dynamiques (préemptif)' },
    { algo: 'RR', preemption: false, nom: 'Round Robin' },
  ];

  function nomConfig(c) {
    const a = M.ALGOS[c.algo];
    let n = a.nom;
    if (c.algo === 'SJF') n = c.preemption ? 'SRTF (SJF préemptif)' : 'SJF non préemptif';
    else if (c.algo === 'RR') n += ` (q = ${c.quantum})`;
    else if (c.algo === 'FCFS') n += '';
    else n += c.preemption ? ' préemptif' : ' non préemptif';
    if (c.algo === 'PDYN') n += ` (vieillissement ${c.vieillissement})`;
    if (c.coutCommutation) n += ` · commutation ${c.coutCommutation}`;
    return n;
  }

  /* =========================================================
   * Navigation
   * ========================================================= */
  function montrer(ecran) {
    $$('.ecran').forEach(e => { e.hidden = e.id !== 'ecran-' + ecran; });
    // l'écran de jeu et les résultats « appartiennent » à l'onglet qui a lancé la partie
    const onglet = ['jeu', 'resultats'].includes(ecran) ? ongletDeLaPartie() : ecran;
    $$('.onglet').forEach(b => b.classList.toggle('actif', b.dataset.ecran === onglet));
    window.scrollTo(0, 0);
  }
  const ongletDeLaPartie = () => (partie && partie.niveau ? 'reviser' : 'config');

  $$('.onglet').forEach(b => b.addEventListener('click', () => {
    const e = b.dataset.ecran;
    if (partie && !partie.etat.termine && e === ongletDeLaPartie()) { montrer('jeu'); rendreJeu(); return; } // reprendre la partie
    montrer(e);
    if (e === 'devine' && !devine.courant) nouvelleDevinette();
    if (e === 'quantum') calculerQuantum();
    if (e === 'reviser') window.Revision.afficher();
    if (e === 'exercices') window.Entrainement.ouvrir();
  }));

  /* =========================================================
   * Écran de configuration
   * ========================================================= */
  const zoneTexte = $('#scenario-texte');

  $('#algos').innerHTML = Object.entries(M.ALGOS).map(([cle, a], i) => `
    <label class="algo">
      <input type="radio" name="algo" value="${cle}" ${i === 0 ? 'checked' : ''}>
      <span><b>${a.nom}</b><small>${a.long}</small></span>
    </label>`).join('');

  $('#preset').innerHTML = '<option value="">— choisir —</option>' +
    S.PRESETS.map((p, i) => `<option value="${i}">${esc(p.nom)}</option>`).join('');

  function lireConfig() {
    return {
      algo: $('input[name=algo]:checked').value,
      preemption: $('#opt-preemption').checked,
      quantum: entier($('#opt-quantum'), 1, 20),
      vieillissement: entier($('#opt-vieillissement'), 1, 20),
      coutCommutation: entier($('#opt-commutation'), 0, 5),
    };
  }

  function majReglages() {
    const algo = $('input[name=algo]:checked').value;
    const pre = M.ALGOS[algo].preemptif;
    $('#opt-preemption').disabled = !pre;
    $('#note-preemption').textContent = algo === 'FCFS' ? '— sans objet : FCFS ne préempte jamais'
      : algo === 'RR' ? '— le Round Robin préempte déjà à la fin de chaque quantum' : '';
    $('#bloc-quantum').hidden = algo !== 'RR';
    $('#bloc-vieillissement').hidden = algo !== 'PDYN';
  }
  $('#algos').addEventListener('change', majReglages);

  // idx = rafale en cours (-1 : aucune, pour un simple aperçu)
  function bandeRafales(p, idx = -1, reste = null) {
    return `<span class="rafales">${p.rafales.map((r, i) => {
      const type = i % 2 ? 'r-es' : 'r-cpu';
      let etat = i < idx ? 'fait' : i === idx ? 'courant' : '';
      const fait = i === idx && reste !== null ? (r - reste) / r : 0;
      return `<span class="r ${type} ${etat}" style="--n:${r};--fait:${fait}" title="${i % 2 ? 'E/S' : 'CPU'} ${r}">${r}</span>`;
    }).join('')}</span>`;
  }

  function majScenario() {
    const r = S.parser(zoneTexte.value);
    $('#scenario-erreurs').innerHTML = r.erreurs.map(e => `<div>⚠ ${esc(e)}</div>`).join('');
    $('#scenario-apercu').innerHTML = r.procs.length ? `
      <table class="tableau">
        <thead><tr><th>Processus</th><th>Arrivée</th><th>Priorité</th><th>Rafales <span class="aide">CPU / <i class="r-es-l">E/S</i></span></th><th>CPU total</th></tr></thead>
        <tbody>${r.procs.map((p, i) => `<tr>
          <td><i class="pastille" style="background:${G.couleur(i)}"></i>${esc(p.nom)}</td>
          <td>${p.arrivee}</td><td>${p.priorite}</td><td>${bandeRafales(p)}</td>
          <td>${p.rafales.filter((_, k) => k % 2 === 0).reduce((a, b) => a + b, 0)}</td></tr>`).join('')}
        </tbody></table>` : '';
    try { localStorage.setItem('ordo-scenario', zoneTexte.value); } catch (e) { /* stockage indisponible */ }
    return r;
  }
  zoneTexte.addEventListener('input', majScenario);

  $('#btn-alea').addEventListener('click', () => {
    let graine = parseInt($('#alea-graine').value, 10);
    if (!Number.isInteger(graine)) graine = Math.floor(Math.random() * 100000);
    const n = entier($('#alea-n'), 2, 12);
    zoneTexte.value = `# Partie aléatoire — graine ${graine}\n` +
      S.serialiser(S.aleatoire(n, graine, $('#alea-es').checked)).split('\n').slice(1).join('\n');
    $('#alea-graine').value = '';
    $('#alea-graine').placeholder = `auto (dernière : ${graine})`;
    majScenario();
  });

  // Validation des champs numériques : une valeur vide, décimale ou hors bornes est ramenée
  // dans [min, max] et un message l'explique. Écoute en capture : passe avant les autres écouteurs.
  document.addEventListener('change', e => {
    const el = e.target;
    if (!(el instanceof HTMLInputElement) || el.type !== 'number') return;
    if (el.value.trim() === '' && el.dataset.optionnel !== undefined) return; // ex. graine vide = auto
    const min = Number(el.min), max = Number(el.max), v = Number(el.value);
    if (Number.isInteger(v) && v >= min && v <= max && el.value.trim() !== '') return;
    const corrige = Math.min(max, Math.max(min, Number.isFinite(v) && el.value.trim() !== '' ? Math.round(v) : min));
    el.value = corrige;
    signalerChamp(el, `Nombre entier entre ${min} et ${max} : valeur ramenée à ${corrige}.`);
  }, true);

  function signalerChamp(el, texte) {
    const lab = el.closest('label') || el;
    lab.querySelector('.champ-msg')?.remove();
    const m = document.createElement('span');
    m.className = 'champ-msg';
    m.setAttribute('role', 'status');
    m.textContent = texte;
    lab.append(m);
    el.setAttribute('aria-invalid', 'true');
    setTimeout(() => { m.remove(); el.removeAttribute('aria-invalid'); }, 4000);
  }

  const TAILLE_MAX_FICHIER = 100 * 1024; // un scénario fait quelques centaines d'octets
  $('#fichier').addEventListener('change', e => {
    const f = e.target.files[0];
    if (!f) return;
    const refus = !/\.(txt|json|csv)$/i.test(f.name) ? `« ${f.name} » n'est pas un fichier .txt, .json ou .csv.`
      : f.size > TAILLE_MAX_FICHIER ? `« ${f.name} » est trop gros (${Math.round(f.size / 1024)} Ko, 100 Ko maximum).`
      : f.size === 0 ? `« ${f.name} » est vide.` : '';
    if (refus) {
      $('#scenario-erreurs').innerHTML = `<div role="alert">⚠ ${esc(refus)}</div>`;
      e.target.value = '';
      return;
    }
    const lecteur = new FileReader();
    lecteur.onload = () => { zoneTexte.value = lecteur.result; majScenario(); };
    lecteur.readAsText(f);
    e.target.value = '';
  });

  $('#preset').addEventListener('change', e => {
    if (e.target.value === '') return;
    zoneTexte.value = S.PRESETS[+e.target.value].texte;
    majScenario();
    e.target.value = '';
  });

  $('#btn-export').addEventListener('click', () => {
    const r = S.parser(zoneTexte.value);
    if (r.erreurs.length) return;
    const blob = new Blob([S.serialiser(r.procs)], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'scenario.txt';
    a.click();
    URL.revokeObjectURL(a.href);
  });

  $('#btn-lancer').addEventListener('click', () => {
    const r = majScenario();
    if (r.erreurs.length) { $('#scenario-erreurs').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    lancerPartie(r.procs, lireConfig(), { aide: $('#opt-aide').checked, autoTrivial: $('#opt-auto').checked });
  });

  /* =========================================================
   * Partie du joueur
   * ========================================================= */
  let partie = null;
  /* partie = {
   *   scenario, config, options,
   *   etat       : état du moteur (le joueur joue dessus),
   *   decision   : décision en attente (ou null),
   *   historique : [{ etat (copie AVANT le choix), decision, choix, ok, attendus, explication }],
   *   retour     : dernier message affiché,
   *   niveau     : niveau de la campagne de révision (ou null en partie libre),
   *   serie      : bons choix d'affilée (combo),
   *   erreursTotales : erreurs commises, même annulées ensuite (pour les étoiles),
   *   indices    : nombre d'indices demandés,
   * } */

  function lancerPartie(scenario, config, options, niveau = null) {
    partie = {
      scenario, config, options, niveau,
      etat: M.creerEtat(scenario, config),
      decision: null, historique: [], retour: null, autoFini: false,
      serie: 0, erreursTotales: 0, indices: 0, indiceAffiche: null,
    };
    montrer('jeu');
    derouler();
  }

  // Fait tourner le moteur d'un coup jusqu'à la prochaine décision du joueur
  function avancer() {
    const e = partie.etat;
    while (!e.termine) {
      const d = M.debutTic(e);
      if (d) {
        if (partie.options.autoTrivial && d.candidats.length === 1) {
          M.appliquerChoix(e, d, d.candidats[0]);
          M.finTic(e);
          continue;
        }
        partie.decision = d;
        return;
      }
      M.finTic(e);
    }
    partie.decision = null;
  }

  /* ---------- Déroulement animé : le temps avance tic par tic ---------- */
  const VITESSES = { lente: 480, normale: 240, rapide: 100, aucune: 0 };
  let vitesse = 'normale';
  try { vitesse = localStorage.getItem('ordo-vitesse') || 'normale'; } catch (e) { /* rien */ }
  const sansAnimation = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const delai = () => (sansAnimation() ? 0 : VITESSES[vitesse] ?? 240);
  let jetonAnim = 0; // change à chaque nouveau déroulement : annule l'ancien

  function derouler() {
    const jeton = ++jetonAnim;
    partie.decision = null;
    if (!delai()) { avancer(); finDeroulement(); return; }
    partie.anime = true;
    rendreJeu();
    const e = partie.etat;
    const pas = () => {
      if (jeton !== jetonAnim || !partie) return; // annulé (annuler, quitter, passer…)
      if (!e.termine) {
        const d = M.debutTic(e);
        const attendJoueur = d && !(partie.options.autoTrivial && d.candidats.length === 1);
        if (!attendJoueur) {
          if (d) M.appliquerChoix(e, d, d.candidats[0]);
          M.finTic(e);
          rendreJeu();
          setTimeout(pas, delai());
          return;
        }
        partie.decision = d;
      }
      finDeroulement();
    };
    setTimeout(pas, delai());
  }

  function finDeroulement() {
    partie.anime = false;
    rendreJeu();
    if (!partie.etat.termine) return;
    const p = partie;
    if (!delai()) afficherResultats();
    else setTimeout(() => { if (partie === p && !$('#ecran-jeu').hidden) afficherResultats(); }, 700);
  }

  function stopperAnimation() { jetonAnim++; if (partie) partie.anime = false; }

  function choisir(id) {
    const e = partie.etat, d = partie.decision;
    if (!d || !d.candidats.includes(id)) return;
    const attendus = M.acceptables(e, d);
    const entree = {
      etat: structuredClone(e), decision: d, choix: id,
      ok: attendus.includes(id), attendus, explication: M.explication(e, d),
    };
    partie.historique.push(entree);
    partie.retour = entree;
    partie.indiceAffiche = null;
    if (entree.ok) partie.serie++;
    else { partie.serie = 0; partie.erreursTotales++; }
    M.appliquerChoix(e, d, id);
    derouler(); // on voit le processus monter sur le CPU, puis le temps avancer
  }

  // Revient juste avant la décision n° k (elle et les suivantes sont effacées)
  function revenirA(k) {
    stopperAnimation();
    const h = partie.historique[k];
    partie.etat = structuredClone(h.etat);
    partie.historique = partie.historique.slice(0, k);
    partie.decision = M.decisionCourante(partie.etat);
    partie.retour = null;
    partie.indiceAffiche = null;
    partie.serie = 0;
    partie.autoFini = false;
    montrer('jeu');
    rendreJeu();
  }

  const nb = () => partie.historique.filter(h => !h.ok).length;

  // Indice : rappelle le critère et donne sa valeur pour chaque candidat
  function texteIndice(d) {
    const e = partie.etat, algo = e.config.algo, nom = id => e.procs[id].nom;
    if (algo === 'FCFS') return d.type === 'preemption'
      ? 'FCFS ne préempte jamais.' : 'FCFS : seul compte l\'ordre de la file. La tête est à gauche.';
    if (algo === 'RR') return 'Round Robin : on prend la tête de file (à gauche). Le processus dont le quantum expire est passé en queue.';
    const sjf = algo === 'SJF';
    const vals = d.candidats.map(id => `${nom(id)} = ${sjf ? e.procs[id].reste : M.prioEffective(e, e.procs[id])}`).join(' · ');
    const critere = sjf ? 'Compare la rafale CPU restante (le plus petit gagne)' : 'Compare les priorités (petit nombre = prioritaire)';
    const pre = d.type === 'preemption' ? ' On ne préempte que si c\'est STRICTEMENT meilleur.' : ' En cas d\'égalité, la tête de file passe.';
    return `${critere} : ${vals}.${pre}`;
  }

  function texteConsigne(d) {
    const e = partie.etat, nom = id => `<b>${esc(e.procs[id].nom)}</b>`;
    if (d.type === 'libre') return 'Le CPU est libre. <strong>Quel processus élire ?</strong>';
    if (d.type === 'quantum') return `${nom(d.sortant)} a épuisé son quantum (q = ${e.config.quantum}) et repasse en queue de file. <strong>Quel processus élire ?</strong>`;
    const qui = d.nouveaux.length
      ? `${d.nouveaux.map(nom).join(', ')} ${d.nouveaux.length > 1 ? 'viennent' : 'vient'} d'entrer dans la file.`
      : 'Des priorités ont évolué (vieillissement).';
    return `${qui} <strong>Garder ${nom(d.courant)} sur le CPU, ou le préempter ?</strong>`;
  }

  function carte(p, opts = {}) {
    const e = partie.etat;
    let prio = p.prio;
    if (e.config.algo === 'PDYN') {
      const eff = M.prioEffective(e, p);
      if (eff !== p.prio) prio = `${p.prio} → <b>${eff}</b>`;
    }
    const detail = opts.detail || '';
    const balise = opts.cliquable ? 'button' : 'div';
    // data-pid : permet de suivre le jeton d'une zone à l'autre pour l'animer
    return `<${balise} class="carte ${opts.cliquable ? 'cliquable' : ''} ${opts.classe || ''}" style="--c:${G.couleur(p.id)};--t:${G.texte(p.id)}" data-pid="${p.id}" ${opts.cliquable ? `data-id="${p.id}"` : ''}>
      ${opts.touche !== undefined ? `<kbd class="touche">${opts.touche}</kbd>` : ''}
      <div class="carte-tete"><span class="carte-nom">${esc(p.nom)}</span><span class="carte-prio" title="Priorité (petit = prioritaire)">prio ${prio}</span></div>
      ${detail ? `<div class="carte-detail">${detail}</div>` : ''}
      ${opts.progres !== undefined ? `<div class="progres"><i style="width:${Math.round(opts.progres * 100)}%"></i></div>` : ''}
      ${opts.pips || ''}
      ${bandeRafales(p, p.idx, p.reste)}
      ${opts.etiquette ? `<div class="carte-etiquette">${opts.etiquette}</div>` : ''}
    </${balise}>`;
  }

  // Positions des jetons avant le rendu (technique FLIP : First, Last, Invert, Play)
  function positionsJetons() {
    const pos = new Map();
    $$('#ecran-jeu .plateau [data-pid]').forEach(el => pos.set(el.dataset.pid, el.getBoundingClientRect()));
    return pos;
  }

  function animerJetons(avant) {
    if (sansAnimation() || !delai()) return;
    const duree = Math.max(220, Math.min(520, delai() * 1.4));
    $$('#ecran-jeu .plateau [data-pid]').forEach(el => {
      const r0 = avant.get(el.dataset.pid);
      if (!r0) { el.animate([{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, transform: 'none' }], { duration: duree, easing: 'ease-out' }); return; }
      const r1 = el.getBoundingClientRect();
      const dx = r0.left - r1.left, dy = r0.top - r1.top;
      if (Math.abs(dx) + Math.abs(dy) > 1) {
        el.animate([{ transform: `translate(${dx}px, ${dy}px)`, zIndex: 5 }, { transform: 'none', zIndex: 5 }],
          { duration: duree, easing: 'cubic-bezier(.2,.8,.2,1)' });
      }
    });
  }

  function rendreJeu() {
    const e = partie.etat, d = partie.decision, c = partie.config;
    const peutChoisir = id => d && d.candidats.includes(id);
    const avant = positionsJetons();

    const hudT = $('#hud-t');
    if (hudT.textContent !== String(e.t)) {
      hudT.textContent = e.t;
      if (delai()) hudT.animate([{ transform: 'translateY(-6px)', opacity: .3 }, { transform: 'none', opacity: 1 }], { duration: 200 });
    }
    $('#btn-passer').hidden = !partie.anime;
    $('#opt-vitesse').value = vitesse;
    $('#ecran-jeu').classList.toggle('en-attente', !!d);
    $('#hud-algo').innerHTML = `<b>${esc(nomConfig(c))}</b>`;
    $('#hud-dec').textContent = partie.historique.length;
    $('#hud-err').textContent = nb();
    $('#hud-err-bloc').hidden = !partie.options.aide;
    $('#btn-annuler').disabled = !partie.historique.length;
    $('#btn-indice').disabled = !d;

    // Combo (seulement si les choix sont corrigés tout de suite, sinon ça révélerait les erreurs)
    const combo = $('#hud-serie');
    combo.hidden = !partie.options.aide || partie.serie < 2;
    combo.innerHTML = `🔥 Série <b>×${partie.serie}</b>`;
    combo.classList.remove('pulse'); void combo.offsetWidth; combo.classList.add('pulse');

    // Rappel du niveau en cours (mode révision)
    const n = partie.niveau;
    $('#brief').hidden = !n;
    if (n) $('#brief').innerHTML = `<span class="brief-num">Niveau ${n.index + 1}</span><b>${esc(n.titre)}</b><span class="brief-regle">${n.regle}</span>`;

    $('#consigne').innerHTML = d ? `<span class="consigne-t">t = ${d.t}</span> ${texteConsigne(d)}` : '';
    $('#indice').innerHTML = partie.indiceAffiche ? `<div class="msg indice">💡 ${esc(partie.indiceAffiche)}</div>` : '';

    // Retour sur le dernier choix
    const r = partie.retour;
    if (!r) $('#retour').innerHTML = '';
    else if (!partie.options.aide) {
      $('#retour').innerHTML = `<div class="msg neutre">Choix enregistré : ${esc(e.procs[r.choix].nom)} à t = ${r.decision.t}.</div>`;
    } else if (r.ok) {
      $('#retour').innerHTML = `<div class="msg ok">✓ Bon choix à t = ${r.decision.t}. ${esc(r.explication)}</div>`;
    } else {
      $('#retour').innerHTML = `<div class="msg ko">✗ Erreur à t = ${r.decision.t} : tu as choisi ${esc(e.procs[r.choix].nom)}. ${esc(r.explication)}
        <button class="btn btn-petit" id="btn-corriger">↶ Annuler ce choix</button></div>`;
      $('#btn-corriger').onclick = () => revenirA(partie.historique.length - 1);
    }

    // À venir
    const avenir = e.procs.filter(p => p.etat === 'futur').sort((a, b) => a.arrivee - b.arrivee);
    $('#z-avenir .contenu').innerHTML = avenir.map(p => carte(p, { detail: `arrive à t = ${p.arrivee}`, classe: 'mini' })).join('') || '<p class="vide">—</p>';

    // File des prêts
    $('#z-file .contenu').innerHTML = e.file.map((id, i) => {
      const p = e.procs[id];
      return carte(p, {
        cliquable: peutChoisir(id), touche: peutChoisir(id) && i < 9 ? i + 1 : undefined,
        detail: `CPU restant <b>${p.reste}</b> · attente ${p.attente}`,
        classe: d && d.nouveaux.includes(id) ? 'nouveau' : '',
      });
    }).join('') || '<p class="vide">File vide</p>';

    // CPU : dessiné comme une puce, qui s'allume à la couleur du processus élu
    const puce = (contenu, cls, couleur = '#5b5e68') =>
      `<div class="puce ${cls}" style="--c:${couleur}"><span class="puce-pins g"></span><span class="puce-pins d"></span><div class="puce-coeur">${contenu}</div><div class="puce-nom">CPU</div></div>`;
    let cpu;
    if (e.commutation) {
      const p = e.procs[e.commutation.cible];
      cpu = puce(`<div class="cpu-commut"><span class="engrenage">⚙</span>Changement de contexte → <b>${esc(p.nom)}</b><br><span class="aide">encore ${e.commutation.reste} tic(s)</span></div>`, 'commut');
    } else if (e.cpu !== null) {
      const p = e.procs[e.cpu];
      const rafale = p.rafales[p.idx];
      const pips = c.algo === 'RR'
        ? `<div class="pips" title="Quantum utilisé">${Array.from({ length: c.quantum }, (_, k) => `<i class="${k < e.quantumUtilise ? 'plein' : ''}"></i>`).join('')}<span>quantum</span></div>` : '';
      cpu = puce(carte(p, {
        cliquable: peutChoisir(p.id), touche: peutChoisir(p.id) ? 0 : undefined,
        detail: `reste <b>${p.reste}</b> / ${rafale}`, classe: 'sur-cpu',
        progres: (rafale - p.reste) / rafale, pips,
        etiquette: peutChoisir(p.id) ? 'Garder sur le CPU' : '',
      }), 'actif', G.couleur(p.id));
    } else cpu = puce(`<div class="cpu-vide">${d ? 'libre — à toi de choisir' : 'au repos'}</div>`, d ? 'attend' : 'repos');
    $('#z-cpu .contenu').innerHTML = cpu;

    // E/S
    const es = e.procs.filter(p => p.etat === 'es' || p.etat === 'retour');
    $('#z-es .contenu').innerHTML = es.map(p => {
      const total = p.rafales[p.idx];
      return carte(p, { detail: `E/S, reste <b>${p.reste}</b>`, classe: 'mini en-es', progres: p.etat === 'retour' ? 1 : (total - p.reste) / total });
    }).join('') || '<p class="vide">—</p>';

    // Terminés
    const finis = e.procs.filter(p => p.etat === 'fini');
    $('#z-fini .contenu').innerHTML = finis.map(p => `<div class="fini" data-pid="${p.id}" style="--c:${G.couleur(p.id)}">✓ ${esc(p.nom)} <span>t = ${p.fin}</span></div>`).join('') || '<p class="vide">—</p>';
    animerJetons(avant);

    $$('#ecran-jeu .carte.cliquable').forEach(b => b.addEventListener('click', () => choisir(+b.dataset.id)));

    const erreurs = partie.options.aide ? partie.historique.filter(h => !h.ok).map(h => h.decision.t) : [];
    G.dessiner($('#gantt-live'), e, { longueur: e.t + 1, curseur: e.t, erreurs, cw: 26 });
    const boite = $('#gantt-live');
    boite.scrollLeft = boite.scrollWidth;
  }

  document.addEventListener('keydown', ev => {
    if ($('#ecran-jeu').hidden || !partie || ev.target.matches('input, textarea, select')) return;
    const e = partie.etat, d = partie.decision;
    if (ev.key === 'u' || ev.key === 'U' || (ev.key === 'z' && (ev.metaKey || ev.ctrlKey))) {
      if (partie.historique.length) revenirA(partie.historique.length - 1);
      ev.preventDefault();
      return;
    }
    if (!d) return;
    if (ev.key === '0' && d.type === 'preemption') choisir(d.courant);
    else if (/^[1-9]$/.test(ev.key)) {
      const id = e.file[+ev.key - 1];
      if (id !== undefined) choisir(id);
    }
  });

  $('#btn-annuler').addEventListener('click', () => { if (partie.historique.length) revenirA(partie.historique.length - 1); });
  $('#btn-passer').addEventListener('click', () => { stopperAnimation(); avancer(); finDeroulement(); });
  $('#opt-vitesse').addEventListener('change', ev => {
    vitesse = ev.target.value;
    try { localStorage.setItem('ordo-vitesse', vitesse); } catch (e) { /* rien */ }
  });
  $('#btn-recommencer').addEventListener('click', () => lancerPartie(partie.scenario, partie.config, partie.options, partie.niveau));
  $('#btn-quitter').addEventListener('click', quitter);
  $('#btn-indice').addEventListener('click', () => {
    if (!partie.decision) return;
    partie.indiceAffiche = texteIndice(partie.decision);
    partie.indices++;
    rendreJeu();
  });

  function quitter() {
    stopperAnimation();
    const versRevision = partie && partie.niveau;
    partie = null;
    montrer(versRevision ? 'reviser' : 'config');
    if (versRevision) window.Revision.afficher();
  }
  $('#btn-auto').addEventListener('click', () => {
    stopperAnimation();
    M.terminerAuto(partie.etat);
    partie.decision = null;
    partie.autoFini = true;
    afficherResultats();
  });

  /* =========================================================
   * Résultats
   * ========================================================= */
  function tableIndicateurs(ij, ir) {
    const lignes = [
      ['Temps de rotation moyen', 'rotationMoy', 'bas', fmt],
      ['Temps d\'attente moyen', 'attenteMoy', 'bas', fmt],
      ['Temps de réponse moyen', 'reponseMoy', 'bas', fmt],
      ['Attente maximale (famine ?)', 'attenteMax', 'bas', fmt],
      ['Durée totale', 'duree', 'bas', fmt],
      ['Utilisation du CPU', 'utilisation', 'haut', pct],
      ['Débit (processus / tic)', 'debit', 'haut', v => fmt(Math.round(v * 1000) / 1000)],
      ['Changements de contexte', 'commutations', 'bas', fmt],
      ['Temps perdu en commutation', 'ticsCommutation', 'bas', fmt],
      ['Préemptions', 'preemptions', null, fmt],
    ];
    return `<table class="tableau">
      <thead><tr><th>Indicateur</th><th>Toi</th><th>Référence</th></tr></thead>
      <tbody>${lignes.map(([nom, k, sens, f]) => {
        const a = ij[k], b = ir[k];
        const mieux = sens && a !== b ? ((sens === 'bas') === (a < b) ? 'mieux' : 'moins') : '';
        return `<tr><td>${nom}</td><td class="${mieux}">${f(a)}</td><td>${f(b)}</td></tr>`;
      }).join('')}</tbody></table>
      <p class="aide">Rotation = fin − arrivée · Attente = temps dans la file des prêts · Réponse = 1er accès au CPU − arrivée.</p>`;
  }

  function afficherResultats() {
    const e = partie.etat;
    const ref = M.simuler(partie.scenario, partie.config);
    const ij = M.indicateurs(e), ir = M.indicateurs(ref);
    const total = partie.historique.length, erreurs = partie.historique.map((h, k) => ({ h, k })).filter(x => !x.h.ok);
    const bons = total - erreurs.length;
    const parfait = !erreurs.length && !partie.autoFini;

    montrer('resultats');
    $('#res-score').innerHTML = `
      <div class="score-gros ${erreurs.length ? '' : 'ok'}">${bons}<span>/ ${total}</span></div>
      <div>
        <h2>${partie.autoFini ? 'Partie terminée automatiquement' : parfait ? 'Sans faute : tu ordonnances comme ' + esc(M.ALGOS[partie.config.algo].nom) + ' !' : `${erreurs.length} erreur${erreurs.length > 1 ? 's' : ''}`}</h2>
        <p>${esc(nomConfig(partie.config))} — ${partie.scenario.length} processus.
        ${erreurs.length ? 'Tu peux reprendre la partie à partir de n\'importe quelle erreur ci-dessous.' : ''}</p>
      </div>`;

    // Mode révision : étoiles, XP, ce qu'il faut retenir
    $('#res-niveau').innerHTML = window.Revision.finPartie(partie, { bons, total });
    window.Revision.brancherResultats(partie, () => lancerPartie(partie.scenario, partie.config, partie.options, partie.niveau));

    const n = Math.max(e.trace.length, ref.trace.length);
    const cw = G.largeurCase($('#res-gantt-joueur'), n);
    G.dessiner($('#res-gantt-joueur'), e, { longueur: n, cw, erreurs: erreurs.map(x => x.h.decision.t), compact: true });
    G.dessiner($('#res-gantt-ref'), ref, { longueur: n, cw });

    $('#res-indicateurs').innerHTML = tableIndicateurs(ij, ir);

    $('#res-erreurs').innerHTML = erreurs.length ? `<ol class="liste-erreurs">${erreurs.map(({ h, k }) => `
      <li><div><b>t = ${h.decision.t}</b> — tu as élu <b>${esc(e.procs[h.choix].nom)}</b>, il fallait
        <b>${h.attendus.map(id => esc(e.procs[id].nom)).join(' ou ')}</b>.<br><span class="aide">${esc(h.explication)}</span></div>
        <button class="btn btn-petit" data-k="${k}">Rejouer d'ici</button></li>`).join('')}</ol>`
      : `<p>${partie.autoFini ? 'Aucune erreur avant la fin automatique.' : 'Aucune erreur. 🎉'}</p>`;
    $$('#res-erreurs [data-k]').forEach(b => b.addEventListener('click', () => revenirA(+b.dataset.k)));

    $('#res-procs').innerHTML = `<table class="tableau">
      <thead><tr><th>Processus</th><th>Arrivée</th><th>CPU</th><th>Fin<br><small>toi / réf.</small></th><th>Rotation<br><small>toi / réf.</small></th><th>Attente<br><small>toi / réf.</small></th><th>Réponse<br><small>toi / réf.</small></th></tr></thead>
      <tbody>${ij.procs.map((p, i) => {
        const r = ir.procs[i];
        const cel = k => `<td class="${p[k] < r[k] ? 'mieux' : p[k] > r[k] ? 'moins' : ''}">${fmt(p[k])} / ${fmt(r[k])}</td>`;
        return `<tr><td><i class="pastille" style="background:${G.couleur(i)}"></i>${esc(p.nom)}</td><td>${p.arrivee}</td><td>${p.cpu}</td>${cel('fin')}${cel('rotation')}${cel('attente')}${cel('reponse')}</tr>`;
      }).join('')}</tbody></table>`;

    $('#res-comparaison').innerHTML = tableComparaison(partie.scenario, partie.config);
  }

  function tableComparaison(scenario, config) {
    const res = VARIANTES.map(v => {
      const c = Object.assign({}, config, { algo: v.algo, preemption: v.preemption });
      return { v, c, i: M.indicateurs(M.simuler(scenario, c)) };
    });
    const cols = [
      ['Rotation moy.', 'rotationMoy', 'min'], ['Attente moy.', 'attenteMoy', 'min'],
      ['Réponse moy.', 'reponseMoy', 'min'], ['Attente max', 'attenteMax', 'min'],
      ['Commutations', 'commutations', 'min'], ['Utilisation CPU', 'utilisation', 'max'],
    ];
    const meilleurs = cols.map(([, k, s]) => (s === 'min' ? Math.min : Math.max)(...res.map(r => r.i[k])));
    const courant = c => c.algo === config.algo && (c.preemption === config.preemption || !M.ALGOS[c.algo].preemptif);
    return `<table class="tableau">
      <thead><tr><th>Algorithme</th>${cols.map(c => `<th>${c[0]}</th>`).join('')}</tr></thead>
      <tbody>${res.map(r => `<tr class="${courant(r.c) ? 'ligne-courante' : ''}"><td>${esc(nomConfig(r.c))}</td>${cols.map(([, k], j) =>
        `<td class="${r.i[k] === meilleurs[j] ? 'meilleur' : ''}">${k === 'utilisation' ? pct(r.i[k]) : fmt(r.i[k])}</td>`).join('')}</tr>`).join('')}
      </tbody></table>`;
  }

  $('#btn-rejouer').addEventListener('click', () => lancerPartie(partie.scenario, partie.config, partie.options, partie.niveau));
  $('#btn-nouvelle').addEventListener('click', quitter);

  /* =========================================================
   * Mode « Devine l'algorithme »
   * ========================================================= */
  const DEVINE = [
    { algo: 'FCFS', preemption: false, nom: 'FCFS' },
    { algo: 'SJF', preemption: false, nom: 'SJF non préemptif' },
    { algo: 'SJF', preemption: true, nom: 'SRTF (SJF préemptif)' },
    { algo: 'PRIO', preemption: false, nom: 'Priorités non préemptif' },
    { algo: 'PRIO', preemption: true, nom: 'Priorités préemptif' },
    { algo: 'RR', preemption: false, quantum: 2, nom: 'Round Robin q = 2' },
    { algo: 'RR', preemption: false, quantum: 4, nom: 'Round Robin q = 4' },
  ];
  const devine = { score: 0, total: 0, courant: null };

  function nouvelleDevinette() {
    let choix = null;
    for (let essai = 0; essai < 200 && !choix; essai++) {
      const sc = S.aleatoire(4 + Math.floor(Math.random() * 2), Math.floor(Math.random() * 1e6), Math.random() < 0.5);
      const etats = DEVINE.map(v => M.simuler(sc, { algo: v.algo, preemption: v.preemption, quantum: v.quantum || 2 }));
      const sig = etats.map(M.signatureCPU);
      const i = Math.floor(Math.random() * DEVINE.length);
      if (sig.filter(s => s === sig[i]).length === 1) choix = { sc, etat: etats[i], i };
    }
    devine.courant = choix;
    $('#dev-procs').innerHTML = `<table class="tableau compact">
      <thead><tr><th>Processus</th><th>Arrivée</th><th>Priorité</th><th>Rafales (CPU / E/S)</th></tr></thead>
      <tbody>${choix.sc.map((p, i) => `<tr><td><i class="pastille" style="background:${G.couleur(i)}"></i>${esc(p.nom)}</td><td>${p.arrivee}</td><td>${p.priorite}</td><td>${bandeRafales(p)}</td></tr>`).join('')}</tbody></table>`;
    G.dessiner($('#dev-gantt'), choix.etat, {});
    $('#dev-choix').innerHTML = DEVINE.map((v, i) => `<button class="btn" data-i="${i}">${esc(v.nom)}</button>`).join('');
    $$('#dev-choix button').forEach(b => b.addEventListener('click', () => repondre(+b.dataset.i)));
    $('#dev-retour').innerHTML = '';
    $('#dev-suivant').hidden = true;
  }

  function repondre(i) {
    const c = devine.courant;
    if (c.repondu) return;
    c.repondu = true;
    devine.total++;
    if (i === c.i) devine.score++;
    $('#dev-score').textContent = `${devine.score} / ${devine.total}`;
    $$('#dev-choix button').forEach(b => {
      const k = +b.dataset.i;
      b.disabled = true;
      b.classList.toggle('bonne', k === c.i);
      b.classList.toggle('mauvaise', k === i && i !== c.i);
    });
    $('#dev-retour').innerHTML = i === c.i
      ? `<div class="msg ok">✓ Bravo, c'était bien ${esc(DEVINE[c.i].nom)}.</div>`
      : `<div class="msg ko">✗ C'était ${esc(DEVINE[c.i].nom)}.</div>`;
    $('#dev-suivant').hidden = false;
  }
  $('#dev-suivant').addEventListener('click', nouvelleDevinette);

  /* =========================================================
   * Étude du quantum (Round Robin + coût de commutation)
   * ========================================================= */
  function calculerQuantum() {
    const r = S.parser(zoneTexte.value);
    if (r.erreurs.length) {
      $('#q-conclusion').innerHTML = '<div class="msg ko">Le scénario de l\'onglet « Partie libre » contient des erreurs.</div>';
      return;
    }
    const cout = entier($('#q-cout'), 0, 5), qmax = entier($('#q-max'), 2, 30);
    const qs = Array.from({ length: qmax }, (_, i) => i + 1);
    const res = qs.map(q => {
      const etat = M.simuler(r.procs, { algo: 'RR', quantum: q, coutCommutation: cout });
      return { q, i: M.indicateurs(etat), sig: M.signatureCPU(etat) };
    });
    const fcfsEtat = M.simuler(r.procs, { algo: 'FCFS', coutCommutation: cout });
    const fcfs = M.indicateurs(fcfsEtat);

    Gr.courbes($('#q-graph-temps'), {
      xs: qs, xLabel: q => 'q=' + q, format: v => fmt(Math.round(v * 10) / 10),
      series: [
        { nom: 'Rotation moyenne', valeurs: res.map(x => x.i.rotationMoy), couleur: '#2e86ab' },
        { nom: 'Attente moyenne', valeurs: res.map(x => x.i.attenteMoy), couleur: '#d1495b' },
        { nom: 'Réponse moyenne', valeurs: res.map(x => x.i.reponseMoy), couleur: '#3b9a5b' },
        { nom: 'Rotation FCFS', valeurs: qs.map(() => fcfs.rotationMoy), couleur: '#888', pointille: true },
      ],
    });
    Gr.courbes($('#q-graph-cout'), {
      xs: qs, xLabel: q => 'q=' + q, format: v => Math.round(v) + ' %',
      series: [
        { nom: '% du temps perdu en commutation', valeurs: res.map(x => 100 * x.i.ticsCommutation / x.i.duree), couleur: '#7a5ea8' },
        { nom: '% CPU utile', valeurs: res.map(x => 100 * x.i.utilisation), couleur: '#edae49' },
      ],
    });

    const meilleur = k => res.reduce((a, b) => (b.i[k] < a.i[k] ? b : a));
    const commeFCFS = res.find(x => x.sig === M.signatureCPU(fcfsEtat));
    $('#q-conclusion').innerHTML = `<ul>
      <li>Meilleur temps de rotation moyen : <b>q = ${meilleur('rotationMoy').q}</b> (${fmt(meilleur('rotationMoy').i.rotationMoy)}) ; meilleur temps de réponse : <b>q = ${meilleur('reponseMoy').q}</b>.</li>
      <li>Petit quantum → bonne réactivité mais beaucoup de commutations${cout ? ` (q = 1 : ${res[0].i.commutations} commutations, ${pct(res[0].i.ticsCommutation / res[0].i.duree)} du temps perdu)` : ''}.</li>
      <li>${commeFCFS ? `À partir de <b>q = ${commeFCFS.q}</b>, le Round Robin se comporte exactement comme FCFS (le quantum dépasse les rafales).` : 'Grand quantum → le Round Robin tend vers FCFS.'}</li>
    </ul>`;

    $('#q-table').innerHTML = `<table class="tableau compact">
      <thead><tr><th>Quantum</th><th>Rotation moy.</th><th>Attente moy.</th><th>Réponse moy.</th><th>Commutations</th><th>Tics perdus</th><th>Durée totale</th></tr></thead>
      <tbody>${res.map(x => `<tr><td>q = ${x.q}</td><td>${fmt(x.i.rotationMoy)}</td><td>${fmt(x.i.attenteMoy)}</td><td>${fmt(x.i.reponseMoy)}</td><td>${x.i.commutations}</td><td>${x.i.ticsCommutation}</td><td>${x.i.duree}</td></tr>`).join('')}
      <tr class="ligne-courante"><td>FCFS</td><td>${fmt(fcfs.rotationMoy)}</td><td>${fmt(fcfs.attenteMoy)}</td><td>${fmt(fcfs.reponseMoy)}</td><td>${fcfs.commutations}</td><td>${fcfs.ticsCommutation}</td><td>${fcfs.duree}</td></tr>
      </tbody></table>`;
  }
  $('#q-calculer').addEventListener('click', calculerQuantum);
  $('#q-cout').addEventListener('change', calculerQuantum);
  $('#q-max').addEventListener('change', calculerQuantum);

  /* =========================================================
   * Démarrage
   * ========================================================= */
  let sauve = null;
  try { sauve = localStorage.getItem('ordo-scenario'); } catch (e) { /* rien */ }
  zoneTexte.value = sauve && sauve.trim() ? sauve : S.PRESETS[1].texte;
  majScenario();
  majReglages();

  // Ce que le mode révision (revision.js) a besoin d'utiliser
  window.App = { lancerPartie, montrer, bandeRafales, nomConfig };
})();
