/*
 * revision.js — Mode révision : campagne de niveaux (étoiles, XP, rangs),
 * fiches de cours et exercices de calcul type examen.
 *
 * La progression est enregistrée dans le navigateur (localStorage).
 * Les parties elles-mêmes sont jouées par app.js (window.App.lancerPartie).
 */
(function () {
  'use strict';

  const M = window.Moteur, S = window.Scenario, G = window.Gantt, C = window.Contenu;
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = v => Number(v).toLocaleString('fr-FR', { maximumFractionDigits: 2 });
  const hasard = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

  /* =========================================================
   * Progression
   * ========================================================= */
  const CLE = 'ordo-progression';
  const VIDE = () => ({ etoiles: {}, xp: 0, exos: { reussis: 0, total: 0, serie: 0, serieMax: 0 }, examens: { nb: 0, meilleure: null } });
  let prog = VIDE();
  try { prog = Object.assign(VIDE(), JSON.parse(localStorage.getItem(CLE) || '{}')); } catch (e) { /* stockage indisponible */ }
  const sauver = () => { try { localStorage.setItem(CLE, JSON.stringify(prog)); } catch (e) { /* rien */ } };

  function rang(xp) {
    let actuel = C.RANGS[0], suivant = null;
    for (const r of C.RANGS) { if (xp >= r.xp) actuel = r; else { suivant = r; break; } }
    return { actuel, suivant };
  }

  // Ajoute de l'XP ; renvoie le nouveau rang s'il vient d'être atteint
  function gagnerXP(n) {
    const avant = rang(prog.xp).actuel;
    prog.xp += n;
    sauver();
    const apres = rang(prog.xp).actuel;
    return apres !== avant ? apres : null;
  }

  const etoilesDe = id => prog.etoiles[id] || 0;
  const debloque = i => i === 0 || etoilesDe(C.NIVEAUX[i - 1].id) > 0;
  const dessinEtoiles = (n, total = 3) => '★'.repeat(n) + '☆'.repeat(total - n);

  /* =========================================================
   * Écran « Réviser » : profil, carte des niveaux, fiches
   * ========================================================= */
  function afficher() {
    const { actuel, suivant } = rang(prog.xp);
    const total = C.NIVEAUX.reduce((s, n) => s + etoilesDe(n.id), 0);
    const avance = suivant ? (prog.xp - actuel.xp) / (suivant.xp - actuel.xp) : 1;
    // Premier niveau pas encore parfait : c'est l'unique appel à l'action de la page
    const prochain = C.NIVEAUX.findIndex((n, i) => debloque(i) && etoilesDe(n.id) < 3);
    const cta = prochain < 0 ? ''
      : `<button class="btn btn-principal cta" id="cta-niveau">${total === 0 ? 'Commencer' : 'Continuer'} : niveau ${prochain + 1} — ${esc(C.NIVEAUX[prochain].titre)} ▸</button>`;

    $('#profil').innerHTML = `
      <div class="profil-rang">
        <div class="medaille">${C.RANGS.indexOf(actuel) + 1}</div>
        <div>
          <div class="profil-titre">${esc(actuel.nom)}</div>
          <div class="xp-barre"><i style="width:${Math.round(avance * 100)}%"></i></div>
          <div class="aide">${prog.xp} XP${suivant ? ` · prochain rang « ${esc(suivant.nom)} » à ${suivant.xp} XP` : ' · rang maximum atteint !'}</div>
        </div>
      </div>
      <div class="profil-stats">
        <div><b>${total}</b><span>/ ${C.NIVEAUX.length * 3} ★</span></div>
        <div><b>${prog.exos.reussis}</b><span>exercices réussis</span></div>
        <div><b>${prog.exos.serieMax}</b><span>meilleure série</span></div>
      </div>${cta}`;
    if (prochain >= 0) $('#cta-niveau').addEventListener('click', () => briefing(prochain));

    $('#carte-niveaux').innerHTML = C.NIVEAUX.map((n, i) => {
      const ouvert = debloque(i), e = etoilesDe(n.id);
      return `<button class="niveau ${ouvert ? '' : 'verrou'} ${e === 3 ? 'parfait' : ''}" data-i="${i}" ${ouvert ? '' : 'disabled'}>
        <span class="niveau-num">${ouvert ? i + 1 : '🔒'}</span>
        <span class="niveau-chap">${esc(n.chapitre)}</span>
        <span class="niveau-titre">${esc(n.titre)}</span>
        <span class="niveau-etoiles">${dessinEtoiles(e)}</span>
      </button>`;
    }).join('');
    $$('#carte-niveaux .niveau:not(.verrou)').forEach(b => b.addEventListener('click', () => briefing(+b.dataset.i)));

    $('#fiches').innerHTML = C.FICHES.map((f, i) => `
      <details class="fiche" data-f="${i}"><summary><span class="fiche-icone">${f.icone}</span>${esc(f.titre)}</summary>
        <div class="fiche-corps">${f.corps}${f.exemple ? '<div class="fiche-exemples"></div>' : ''}</div></details>`).join('');
    // Les mini-Gantt sont calculés à l'ouverture de la fiche (il faut connaître sa largeur)
    $$('#fiches .fiche').forEach(d => d.addEventListener('toggle', () => { if (d.open) illustrer(d, C.FICHES[+d.dataset.f]); }));

    // Le niveau proposé par le bouton est aussi mis en avant sur la carte
    if (prochain >= 0) $(`#carte-niveaux .niveau[data-i="${prochain}"]`).classList.add('suggere');
    $('#briefing').hidden = true;
  }

  // Exemple d'une fiche : le même petit scénario, simulé par le moteur avec chaque variante
  function illustrer(details, fiche) {
    if (!fiche.exemple || details.dataset.fait) return;
    details.dataset.fait = '1';
    const procs = S.parser(fiche.exemple.texte).procs;
    const zone = details.querySelector('.fiche-exemples');
    const resultats = fiche.exemple.variantes.map(v => {
      const etat = M.simuler(procs, Object.assign({}, M.CONFIG_DEFAUT, v.config));
      return { v, etat, ind: M.indicateurs(etat) };
    });
    zone.innerHTML = `<div class="ex-procs"><b>Exemple</b> · ${procs.map((p, k) => `<span><i class="pastille" style="background:${G.couleur(k)}"></i>${esc(p.nom)} arrive à ${p.arrivee}, CPU ${p.rafales[0]}${fiche.exemple.prio ? `, prio ${p.priorite}` : ''}</span>`).join('')}</div>` +
      resultats.map((r, k) => `<div class="ex-var"><div class="ex-titre">${esc(r.v.nom)}<span>attente moy. <b>${fmt(r.ind.attenteMoy)}</b> · rotation moy. <b>${fmt(r.ind.rotationMoy)}</b> · commutations <b>${r.ind.commutations}</b></span></div><div class="ex-gantt gantt-boite" data-k="${k}"></div></div>`).join('');
    resultats.forEach((r, k) => G.dessiner(zone.querySelector(`.ex-gantt[data-k="${k}"]`), r.etat, { cw: 20, compact: true }));
  }

  function briefing(i) {
    const n = C.NIVEAUX[i];
    const procs = S.parser(n.texte).procs;
    $('#briefing').hidden = false;
    $('#briefing').innerHTML = `
      <div class="brief-tete">
        <span class="brief-num">Niveau ${i + 1} · ${esc(n.chapitre)}</span>
        <h2>${esc(n.titre)}</h2>
        <div class="brief-algo">${esc(window.App.nomConfig(Object.assign({}, M.CONFIG_DEFAUT, n.config)))}</div>
      </div>
      <p class="brief-regle-grande">📘 ${n.regle}</p>
      <table class="tableau compact">
        <thead><tr><th>Processus</th><th>Arrivée</th><th>Priorité</th><th>Rafales (CPU / E/S)</th></tr></thead>
        <tbody>${procs.map((p, k) => `<tr><td><i class="pastille" style="background:${G.couleur(k)}"></i>${esc(p.nom)}</td><td>${p.arrivee}</td><td>${p.priorite}</td><td>${window.App.bandeRafales(p)}</td></tr>`).join('')}</tbody>
      </table>
      <p class="aide">★★★ sans erreur ni indice · ★★ jusqu'à 2 erreurs (ou avec indice) · ★ niveau terminé. Les erreurs annulées comptent quand même !</p>
      <div class="brief-actions">
        <button class="btn btn-discret" id="brief-fermer">Fermer</button>
        <button class="btn btn-principal" id="brief-go">C'est parti ▸</button>
      </div>`;
    $('#brief-fermer').onclick = () => { $('#briefing').hidden = true; };
    $('#brief-go').onclick = () => lancerNiveau(i);
    $('#briefing').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function lancerNiveau(i) {
    const n = C.NIVEAUX[i];
    const config = Object.assign({}, M.CONFIG_DEFAUT, n.config);
    window.App.lancerPartie(S.parser(n.texte).procs, config, { aide: true, autoTrivial: true }, Object.assign({ index: i }, n));
  }

  /* =========================================================
   * Fin de partie : étoiles + XP (appelé par app.js)
   * ========================================================= */
  function finPartie(partie, { bons }) {
    const n = partie.niveau;
    // Une partie ne rapporte de l'XP qu'une fois (même si on rejoue depuis une erreur)
    const premiere = !partie.recompense;
    partie.recompense = true;

    if (!n) {
      const xp = partie.autoFini ? 0 : bons * 5;
      const nouveauRang = premiere && xp ? gagnerXP(xp) : null;
      return xp && premiere ? `<div class="panneau gain">+${xp} XP${nouveauRang ? ` · Nouveau rang : <b>${esc(nouveauRang.nom)}</b> !` : ''}</div>` : '';
    }

    let etoiles = 0;
    if (!partie.autoFini) {
      if (partie.erreursTotales === 0) etoiles = partie.indices ? 2 : 3;
      else etoiles = partie.erreursTotales <= 2 ? 2 : 1;
    }
    const avant = etoilesDe(n.id);
    if (etoiles > avant) { prog.etoiles[n.id] = etoiles; sauver(); }
    const xp = premiere ? bons * 10 + Math.max(0, etoiles - avant) * 25 : 0;
    const nouveauRang = xp ? gagnerXP(xp) : null;
    if (etoiles === 3) confettis();

    const suivant = C.NIVEAUX[n.index + 1];
    const titre = partie.autoFini ? 'Niveau abandonné'
      : etoiles === 3 ? 'Parfait !' : etoiles === 2 ? 'Bien joué !' : 'Niveau terminé';
    return `<div class="panneau bilan-niveau">
      <div class="grosses-etoiles">${[1, 2, 3].map(k => `<span class="${k <= etoiles ? 'pleine' : ''}" style="animation-delay:${k * .18}s">★</span>`).join('')}</div>
      <div class="bilan-texte">
        <div class="brief-num">Niveau ${n.index + 1} · ${esc(n.titre)}</div>
        <h2>${titre}</h2>
        <p>${partie.erreursTotales} erreur${partie.erreursTotales > 1 ? 's' : ''} · ${partie.indices} indice${partie.indices > 1 ? 's' : ''}${xp ? ` · <b class="gain-xp">+${xp} XP</b>` : ''}${nouveauRang ? ` · 🎖 Nouveau rang : <b>${esc(nouveauRang.nom)}</b>` : ''}</p>
        <div class="a-retenir">🧠 <b>À retenir :</b> ${esc(n.piege)}</div>
        <div class="bilan-actions">
          <button class="btn btn-discret" id="niv-carte">Carte des niveaux</button>
          ${etoiles < 3 ? '<button class="btn" id="niv-retry">Retenter les 3 étoiles</button>' : ''}
          ${suivant && etoiles > 0 ? `<button class="btn btn-principal" id="niv-suivant">Niveau ${n.index + 2} : ${esc(suivant.titre)} ▸</button>` : ''}
          ${!suivant && etoiles > 0 ? '<span class="gain-xp">🏆 Campagne terminée !</span>' : ''}
        </div>
      </div>
    </div>`;
  }

  function brancherResultats(partie, rejouer) {
    const n = partie.niveau;
    if (!n) return;
    const carte = $('#niv-carte'), retry = $('#niv-retry'), suivant = $('#niv-suivant');
    if (carte) carte.onclick = () => { window.App.montrer('reviser'); afficher(); };
    if (retry) retry.onclick = rejouer;
    if (suivant) suivant.onclick = () => lancerNiveau(n.index + 1);
  }

  function confettis() {
    const couleurs = G.COULEURS;
    const boite = document.createElement('div');
    boite.className = 'confettis';
    for (let i = 0; i < 90; i++) {
      const c = document.createElement('i');
      c.style.left = Math.random() * 100 + 'vw';
      c.style.background = couleurs[i % couleurs.length];
      c.style.animationDelay = Math.random() * 0.6 + 's';
      c.style.animationDuration = 1.6 + Math.random() * 1.4 + 's';
      c.style.transform = `rotate(${Math.random() * 360}deg)`;
      boite.appendChild(c);
    }
    document.body.appendChild(boite);
    setTimeout(() => boite.remove(), 3500);
  }

  $('#btn-raz').addEventListener('click', () => {
    if (!confirm('Effacer toute ta progression (étoiles, XP, exercices) ?')) return;
    prog = VIDE();
    sauver();
    afficher();
  });

  // La progression est partagée avec entrainement.js (exercices, QCM, examen blanc)
  const Progression = { get: () => prog, sauver, gagnerXP };
  window.Revision = { afficher, finPartie, brancherResultats, Progression, confettis };

  // Le site s'ouvre sur le mode révision
  window.App.montrer('reviser');
  afficher();
})();
