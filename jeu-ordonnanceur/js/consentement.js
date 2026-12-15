/*
 * consentement.js — Bandeau de consentement (RGPD).
 *
 * Le site ne dépose aucun cookie. La seule chose soumise à accord : la mesure d'audience
 * anonyme Vercel Web Analytics (sans cookie). Le choix est gardé 6 mois (recommandation
 * de la CNIL), puis redemandé. La progression du jeu, elle, est gardée sans accord :
 * elle est nécessaire au fonctionnement du jeu et ne quitte pas le navigateur (voir rgpd.html).
 */
(function () {
  'use strict';

  const CLE = 'ordo-consentement';
  const DUREE_MS = 182 * 24 * 60 * 60 * 1000; // ~6 mois

  function lireChoix() {
    try {
      const c = JSON.parse(localStorage.getItem(CLE));
      if (!c || Date.now() - c.date > DUREE_MS) return null;
      return c.valeur === 'accepte' || c.valeur === 'refuse' ? c.valeur : null;
    } catch (e) {
      return null;
    }
  }

  function enregistrer(valeur) {
    try { localStorage.setItem(CLE, JSON.stringify({ valeur, date: Date.now() })); } catch (e) { /* stockage indisponible */ }
  }

  // Vercel Web Analytics : seulement si accepté, et seulement sur le site en ligne.
  let analyticsCharge = false;
  function chargerAnalytics() {
    if (analyticsCharge || lireChoix() !== 'accepte') return;
    if (!/(^|\.)theolbd\.fr$|\.vercel\.app$/.test(location.hostname)) return;
    analyticsCharge = true;
    window.va = window.va || function () { (window.vaq = window.vaq || []).push(arguments); };
    const script = document.createElement('script');
    script.defer = true;
    script.src = '/_vercel/insights/script.js';
    document.head.append(script);
  }

  let bandeau = null;
  function afficherBandeau() {
    if (bandeau) bandeau.remove();
    bandeau = document.createElement('section');
    bandeau.className = 'consentement';
    bandeau.setAttribute('aria-label', 'Cookies et statistiques');
    // Chemin relatif si la page est ouverte en double-clic (file://), absolu sinon (page 404)
    const lien = location.protocol === 'file:' ? 'rgpd.html' : '/rgpd.html';
    bandeau.innerHTML = `
      <p>Ce site n'utilise <strong>aucun cookie</strong>. Avec ton accord, il compte les visites
        de façon anonyme (Vercel Web Analytics). <a href="${lien}">En savoir plus</a></p>
      <div class="consentement-boutons">
        <button type="button" class="btn" data-choix="refuse">Refuser</button>
        <button type="button" class="btn btn-ok" data-choix="accepte">Accepter</button>
      </div>`;
    bandeau.addEventListener('click', e => {
      const bouton = e.target.closest('[data-choix]');
      if (!bouton) return;
      enregistrer(bouton.dataset.choix);
      bandeau.remove();
      bandeau = null;
      chargerAnalytics();
    });
    document.body.append(bandeau);
  }

  chargerAnalytics();
  if (lireChoix() === null) afficherBandeau();
  document.querySelectorAll('[data-ouvrir-consentement]').forEach(b => b.addEventListener('click', afficherBandeau));
})();
