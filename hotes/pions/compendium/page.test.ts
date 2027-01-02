// @vitest-environment jsdom
/** La page du Compendium jouée au clic (MyEdO/game#5004) : une fiche corrigée part au dépôt, un refus se lit et garde la
 *  saisie, et sans dépôt rien ne s'édite ; sous la composition d'un projet, son livre s'écrit (MyEdO/game#5218). */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { dossierDesProjetsLivres, lireLaComposition, listerProjetsLivres } from '../../../scripts/guards/lib/projetsLivres.mjs';
import { hash32 } from '../../../src/lib/hash';
import type { Depot } from '../../../src/hote/compendiumAuDepot';
import { poserLEcranDeJsdom } from '../ecranDeJsdom.testkit';
import { monterLeCompendium } from './page';

const FICHIER = 'doctrines.json';

/** Les projets livrés tels que le poste les sert (`GET donnees/`). */
const projetsServis = (): Depot['paquets'] => listerProjetsLivres().map((fichier) => {
  const chemin = join(dossierDesProjetsLivres(), fichier);
  return { fichier, projet: JSON.parse(readFileSync(chemin, 'utf8')) as unknown, composition: lireLaComposition(chemin) };
});

/** La page ouverte sur la doctrine « Embuscade », et les écritures que le dépôt a reçues, auxquelles il répond `refus`. */
function ouvrir(depot: boolean, refus: string | null = null, paquets: Depot['paquets'] = [], composition?: Depot['composition']) {
  const page = document.createElement('main');
  document.body.replaceChildren(page);
  const ecrits: Parameters<Depot['ecrire']>[] = [];
  const servi: Depot = { manifeste: {}, paquets, composition, chapitre: async () => null, ecrire: async (...e) => { ecrits.push(e); return refus; } };
  monterLeCompendium(page, depot ? servi : null);
  const $ = (sel: string) => page.querySelector<HTMLElement>(sel);
  const clic = (sel: string) => { expect($(sel), sel).not.toBeNull(); $(sel)!.click(); };
  clic('[data-id="effets"]');
  clic('[data-id="doctrines"]');
  clic('.gs-au-sommaire [data-id="embuscade"]');
  const corriger = async () => {
    clic('[data-id="modifier"]');
    const saisie = $('[data-id="valeur/label"] input') as HTMLInputElement;
    saisie.value = 'Guet-apens';
    saisie.dispatchEvent(new Event('change', { bubbles: true }));
    clic('[data-id="enregistrer"]');
    await new Promise((r) => setTimeout(r));
  };
  return { page, $, ecrits, corriger, clic };
}

describe('la page du Compendium jouée au clic (MyEdO/game#5004)', () => {
  poserLEcranDeJsdom();
  it('sans dépôt, une fiche se lit et ne s’édite pas', () => {
    const { page, $ } = ouvrir(false);
    expect(page.textContent).toContain('Frappe l’isolé de dos');
    expect($('[data-id="modifier"]')).toBeNull();
  }, 60_000);

  it('quitter la page se confirme tant qu’un atelier est ouvert (#2096)', () => {
    const { $ } = ouvrir(true);
    const quitter = () => { const ev = new Event('beforeunload', { cancelable: true }); dispatchEvent(ev); return ev.defaultPrevented; };
    expect(quitter()).toBe(false);
    $('[data-id="modifier"]')!.click();
    expect(quitter()).toBe(true);
  }, 60_000);

  it('la recherche suit la frappe sans quitter son champ', async () => {
    const { page, $ } = ouvrir(false);
    const champ = $('header input[type="search"]') as HTMLInputElement;
    champ.focus();
    champ.value = 'Embuscade';
    champ.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 1000));
    expect([$('.gs-au-sommaire h2')!.textContent, document.activeElement === $('header input[type="search"]')]).toEqual(['Résultats', true]);
    expect(page.querySelector('.a-l-index')).toBeNull();
  }, 60_000);

  it('un refus du dépôt se lit, l’atelier garde la saisie', async () => {
    const { page, $, ecrits, corriger } = ouvrir(true, 'le disque a changé');
    await corriger();
    expect(ecrits).toHaveLength(1);
    expect(page.textContent).toContain('le disque a changé');
    expect(($('[data-id="valeur/label"] input') as HTMLInputElement).value).toBe('Guet-apens');
  }, 60_000);

  it('une fiche corrigée part au dépôt des projets livrés avec l’empreinte du fichier lu, et la page la relit', async () => {
    const { $, ecrits, corriger } = ouvrir(true, null, projetsServis());
    await corriger();
    const lu = readFileSync(`src/data/${FICHIER}`, 'utf8');
    expect(ecrits).toEqual([[FICHIER, lu.replace('"label": "Embuscade"', '"label": "Guet-apens"'), hash32(lu)]]);
    expect($('[data-id="enregistrer"]'), 'l’atelier fermé').toBeNull();
    expect($('.gs-au-sommaire [data-id="embuscade"]')?.textContent).toContain('Guet-apens');
  }, 60_000);

  it('sous la composition d’un projet, l’entrée de son livre se corrige puis se supprime au livre, celle de la base se refuse', async () => {
    const [doctrine] = JSON.parse(readFileSync(`src/data/${FICHIER}`, 'utf8')) as { choix: object }[];
    const sienne = { ...doctrine, id: 'doctrine-du-livre', label: 'Doctrine du livre', choix: { ...doctrine.choix, priorite: 1 } };
    const { $, ecrits, clic } = ouvrir(true, null, [], { livre: { [FICHIER]: [sienne] } });
    expect($('[data-id="modifier"]')!.outerHTML).toContain('Cette entrée est de la base');
    clic('.gs-au-sommaire [data-id="doctrine-du-livre"]');
    clic('[data-id="modifier"]');
    const saisie = $('[data-id="valeur/label"] input') as HTMLInputElement;
    saisie.value = 'Relue';
    saisie.dispatchEvent(new Event('change', { bubbles: true }));
    clic('[data-id="enregistrer"]');
    await new Promise((r) => setTimeout(r));
    expect(ecrits.map(([fichier, texte]) => [fichier, JSON.parse(texte)])).toEqual([['composition.json', { livre: { [FICHIER]: [{ ...sienne, label: 'Relue' }] } }]]);
    expect($('.gs-au-sommaire [data-id="doctrine-du-livre"]')?.textContent).toContain('Relue');
    clic('[data-id="modifier"]');
    clic('[data-id="supprimer"]');
    await new Promise((r) => setTimeout(r));
    expect(JSON.parse(ecrits[1]![1])).toEqual({ livre: {} });
    expect($('.gs-au-sommaire [data-id="doctrine-du-livre"]')).toBeNull();
  }, 60_000);
});
