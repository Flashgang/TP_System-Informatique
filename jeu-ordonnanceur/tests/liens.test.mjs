// Vérifie le site avant mise en ligne : liens internes, textes alternatifs, balises meta,
// sitemap, manifest. Lancer : node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://jeu-ordonnanceur.theolbd.fr';
const pages = readdirSync(RACINE).filter(f => f.endsWith('.html'));
const lire = f => readFileSync(join(RACINE, f), 'utf8');

// Lien interne → fichier : "/" et "" → index.html ; relatif ou absolu, tout est à la racine du site
function fichierPour(lien) {
  let chemin = lien.split(/[?#]/)[0];
  if (chemin.startsWith(SITE)) chemin = chemin.slice(SITE.length);
  chemin = chemin.replace(/^\//, '');
  return join(RACINE, chemin === '' ? 'index.html' : chemin);
}

function liensInternes(texte) {
  return [...texte.matchAll(/(?:href|src)="([^"]*)"/g), ...texte.matchAll(/url\(([^)]+)\)/g)]
    .map(m => m[1].replace(/^['"]|['"]$/g, ''))
    .filter(l => !/^(https?:|mailto:|data:|#|\$\{)/.test(l) && !l.startsWith('/_vercel/'));
}

for (const page of pages) {
  test(`${page} : tous les liens internes existent`, () => {
    const casses = liensInternes(lire(page)).filter(l => !existsSync(fichierPour(l)));
    assert.deepEqual(casses, []);
  });
  test(`${page} : chaque image a un texte alternatif`, () => {
    const sansAlt = [...lire(page).matchAll(/<img\b[^>]*>/g)].map(m => m[0]).filter(img => !/\balt="/.test(img));
    assert.deepEqual(sansAlt, []);
  });
  test(`${page} : title, description, langue et viewport`, () => {
    const t = lire(page);
    assert.match(t, /<html lang="fr">/);
    assert.match(t, /<title>[^<]{10,70}<\/title>/);
    assert.match(t, /<meta name="description" content="[^"]{40,170}">/);
    assert.match(t, /<meta name="viewport"/);
  });
}

test('index.html : image de prévisualisation et favicon', () => {
  const t = lire('index.html');
  const og = t.match(/<meta property="og:image" content="([^"]+)"/);
  assert.ok(og, 'og:image manquant');
  assert.ok(existsSync(fichierPour(og[1])), og[1]);
  assert.match(t, /rel="icon"/);
});

test('CSS et manifest : tous les fichiers référencés existent', () => {
  const css = ['css/style.css', 'css/pages.css'].flatMap(f => liensInternes(lire(f)));
  const manifest = JSON.parse(lire('site.webmanifest')).icons.map(i => i.src);
  const casses = [...css, ...manifest].filter(l => !existsSync(fichierPour(l)));
  assert.deepEqual(casses, []);
});

test('sitemap et robots.txt : chaque adresse correspond à une page', () => {
  const adresses = [...lire('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  assert.ok(adresses.length >= 3);
  assert.deepEqual(adresses.filter(a => !a.startsWith(SITE) || !existsSync(fichierPour(a))), []);
  assert.match(lire('robots.txt'), new RegExp(`Sitemap: ${SITE}/sitemap.xml`));
});

test('vercel.json : HTTPS forcé (HSTS) et CSP', () => {
  const entetes = JSON.parse(lire('vercel.json')).headers[0].headers.map(h => h.key);
  for (const k of ['Strict-Transport-Security', 'Content-Security-Policy', 'X-Content-Type-Options']) assert.ok(entetes.includes(k), k);
});

test('aucune clé ou secret dans le front-end', () => {
  const fichiers = [...pages, ...readdirSync(join(RACINE, 'js')).map(f => `js/${f}`)];
  const suspects = fichiers.filter(f => /(api[_-]?key|secret|token|sk_live|pk_live|Bearer\s)/i.test(lire(f)));
  assert.deepEqual(suspects, []);
});
