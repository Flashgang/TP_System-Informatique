/*
 * gantt.js — Dessin du diagramme de Gantt à partir de la trace du moteur.
 *
 * etat.trace contient une ligne par tic : { cpu, etats[] }.
 * On regroupe les tics consécutifs identiques en « segments » puis on les
 * place en position absolue : gauche = début × largeur d'un tic.
 */
(function (racine) {
  'use strict';

  // Couleurs des processus. Quatre sont un peu assombries pour que le texte blanc
  // reste lisible (contraste ≥ 4,5:1) ; sur les quatre teintes claires, le texte est sombre.
  const COULEURS = ['#c94657', '#2b7d9f', '#edae49', '#3b9a5b', '#7a5ea8', '#e07a3f',
                    '#1b998b', '#b64e91', '#5474ab', '#8c6a43', '#4d7c0f', '#b23a48'];
  const CLAIRES = new Set(['#edae49', '#3b9a5b', '#e07a3f', '#1b998b']);
  const couleur = id => COULEURS[id % COULEURS.length];
  // Couleur du texte posé sur la couleur d'un processus
  const texte = id => CLAIRES.has(couleur(id)) ? '#1c1d21' : '#fff';

  const LIBELLES = { elu: 'élu (sur le CPU)', pret: 'prêt (attend dans la file)', es: 'en E/S', commut: 'changement de contexte' };

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function segments(valeurs) {
    const s = [];
    valeurs.forEach((v, t) => {
      const der = s[s.length - 1];
      if (der && der.v === v) der.fin = t + 1;
      else s.push({ debut: t, fin: t + 1, v });
    });
    return s;
  }

  function largeurCase(conteneur, n) {
    const dispo = (conteneur.clientWidth || 800) - 80;
    return Math.max(12, Math.min(34, Math.floor(dispo / Math.max(n, 1))));
  }

  /* opts : { longueur, cw, curseur, erreurs: [t...], compact } */
  function dessiner(conteneur, etat, opts = {}) {
    const trace = etat.trace;
    const n = Math.max(trace.length, opts.longueur || 0, 1);
    const cw = opts.cw || largeurCase(conteneur, n);
    const W = n * cw;
    const barre = (debut, fin, cls, style, texte, titre) =>
      `<div class="g-barre ${cls}" style="left:${debut * cw}px;width:${(fin - debut) * cw}px;${style}" title="${esc(titre)}">${(fin - debut) * cw >= 22 ? esc(texte) : ''}</div>`;

    // Ligne CPU
    let cpu = '';
    for (const s of segments(trace.map(l => l.cpu))) {
      if (s.v === null) continue;
      if (s.v === 'CS') cpu += barre(s.debut, s.fin, 'g-cs', '', '', `Changement de contexte, t=${s.debut} → ${s.fin}`);
      else {
        const p = etat.procs[s.v];
        cpu += barre(s.debut, s.fin, 'g-elu', `--c:${couleur(p.id)};--t:${texte(p.id)}`, p.nom, `${p.nom} sur le CPU, t=${s.debut} → ${s.fin}`);
      }
    }

    // Une ligne par processus
    const lignes = etat.procs.map(p => {
      let h = '';
      for (const s of segments(trace.map(l => l.etats[p.id]))) {
        if (!LIBELLES[s.v]) continue;
        h += barre(s.debut, s.fin, 'g-' + s.v, `--c:${couleur(p.id)};--t:${texte(p.id)}`, s.v === 'elu' ? p.nom : '', `${p.nom} ${LIBELLES[s.v]}, t=${s.debut} → ${s.fin}`);
      }
      if (p.arrivee < n) h += `<div class="g-arrivee" style="left:${p.arrivee * cw}px" title="Arrivée de ${esc(p.nom)} à t=${p.arrivee}"></div>`;
      if (p.fin !== null) h += `<div class="g-finp" style="left:${p.fin * cw}px" title="${esc(p.nom)} terminé à t=${p.fin}"></div>`;
      return `<div class="g-ligne"><div class="g-label"><i style="background:${couleur(p.id)}"></i>${esc(p.nom)}</div><div class="g-piste" style="width:${W}px">${h}</div></div>`;
    }).join('');

    // Axe du temps
    const pas = cw >= 22 ? 1 : cw >= 14 ? 2 : 5;
    let axe = '';
    for (let t = 0; t <= n; t += pas) axe += `<span style="left:${t * cw}px">${t}</span>`;
    for (const t of opts.erreurs || []) axe += `<b class="g-erreur" style="left:${t * cw + cw / 2}px" title="Erreur à t=${t}">▲</b>`;

    const curseur = opts.curseur !== undefined
      ? `<div class="g-curseur" style="left:${opts.curseur * cw}px"></div>` : '';

    conteneur.innerHTML = `
      <div class="gantt" style="--cw:${cw}px">
        <div class="g-corps">
          <div class="g-ligne g-ligne-cpu"><div class="g-label">CPU</div><div class="g-piste" style="width:${W}px">${cpu}</div></div>
          ${lignes}
          <div class="g-ligne g-axe"><div class="g-label">t</div><div class="g-piste" style="width:${W}px">${axe}</div></div>
          <div class="g-surcouche" style="width:${W}px">${curseur}</div>
        </div>
        ${opts.compact ? '' : `<div class="g-legende">
          <span><i class="g-barre g-elu" style="--c:#555"></i>élu</span>
          <span><i class="g-barre g-pret" style="--c:#555"></i>prêt (attente)</span>
          <span><i class="g-barre g-es"></i>E/S</span>
          <span><i class="g-barre g-cs"></i>changement de contexte</span>
          <span><i class="g-arrivee-l"></i>arrivée</span>
        </div>`}
      </div>`;
  }

  racine.Gantt = { dessiner, couleur, texte, largeurCase, COULEURS };
})(this);
