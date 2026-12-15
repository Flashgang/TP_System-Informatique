/*
 * graphique.js — Petit graphique en courbes (SVG), sans bibliothèque.
 * series : [{ nom, valeurs: [...], couleur, pointille }]
 */
(function (racine) {
  'use strict';

  function arrondiJoli(v) {
    if (v <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
    return 10 * p;
  }

  function courbes(conteneur, { xs, series, format = v => v, xLabel = v => v }) {
    const W = 520, H = 250, m = { g: 46, d: 14, h: 14, b: 30 };
    const toutes = series.flatMap(s => s.valeurs);
    const ymax = arrondiJoli(Math.max(...toutes) * 1.05);
    const x = i => m.g + (xs.length > 1 ? i / (xs.length - 1) : 0.5) * (W - m.g - m.d);
    const y = v => H - m.b - (v / ymax) * (H - m.h - m.b);

    let svg = '';
    for (let k = 0; k <= 4; k++) {
      const v = (ymax * k) / 4;
      svg += `<line x1="${m.g}" x2="${W - m.d}" y1="${y(v)}" y2="${y(v)}" class="gr-grille"/>`;
      svg += `<text x="${m.g - 6}" y="${y(v) + 4}" class="gr-txt" text-anchor="end">${format(v)}</text>`;
    }
    xs.forEach((xv, i) => {
      svg += `<text x="${x(i)}" y="${H - 10}" class="gr-txt" text-anchor="middle">${xLabel(xv)}</text>`;
    });
    for (const s of series) {
      const pts = s.valeurs.map((v, i) => `${x(i)},${y(v)}`).join(' ');
      svg += `<polyline points="${pts}" fill="none" stroke="${s.couleur}" stroke-width="2.2" ${s.pointille ? 'stroke-dasharray="5 4"' : ''}/>`;
      s.valeurs.forEach((v, i) => {
        svg += `<circle cx="${x(i)}" cy="${y(v)}" r="3.5" fill="${s.couleur}"><title>${s.nom} — ${xLabel(xs[i])} : ${format(v)}</title></circle>`;
      });
    }
    const legende = series.map(s =>
      `<span><i style="background:${s.couleur}${s.pointille ? ';opacity:.6' : ''}"></i>${s.nom}</span>`).join('');
    conteneur.innerHTML = `<svg viewBox="0 0 ${W} ${H}" class="graphique" role="img">${svg}</svg><div class="gr-legende">${legende}</div>`;
  }

  racine.Graphique = { courbes };
})(this);
