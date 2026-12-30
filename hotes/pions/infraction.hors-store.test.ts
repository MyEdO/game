// @vitest-environment jsdom
/** La fenêtre d'une infraction en cartes, au kit 2D : l'acte, le dieu et le prix lus avant le clic. LDB 40 l.25-31 ; MyEdO/game#7680 */
import { expect, it } from 'vitest';
import { monterLeGabarit } from '../kit/gabarits';
import type { DessinsDeLHote } from '../kit/elements';
import { tourDeCombat } from '../kit/tour';
import { zonesDeLEcran } from '../../src/hote/ecran/ensemble';
import { fenetreDuCombat } from '../../src/hote/fenetreDeCombat';
import { fenetreADessiner } from '../../src/hote/gestes';
import { casesAtteignables, champDuClic, projeter } from '../../src/hote/projection';
import { cleDeLaCase } from '../../src/hote/figurinesEnVue';
import { zoneSousLeCurseur } from '../../src/noyau/combat/poseDuSort';
import { montrerLaZone, poserLaMain } from './mainDuJoueur';
import { t } from '../../src/i18n';
import { ouvrirLeBanc } from '../../src/noyau/banc.testkit';
import { mettreUneZoneEnPose, ouvrirUneInfraction, PRIX_DU_NAIN } from '../../src/scenes/infractionDeTest.testkit';
import { incantationEnCours } from '../../src/noyau/etapeDIncantation';

const DESSINS: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: () => '', portrait: () => '',
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};

it('chaque carte dit sous son nom ce qu’elle engage', () => {
  const banc = ouvrirLeBanc();
  ouvrirUneInfraction(banc);
  const etat = banc.getState();
  const p = projeter(etat, 0, 0, { autres: 9, offres: 99, cibles: 9, gestes: 9, entites: 9 });
  const fenetre = fenetreADessiner(etat)!;
  document.body.innerHTML = monterLeGabarit('fenetreDeCombat', { ...zonesDeLEcran(etat, p, fenetre, null, null, []), 'journal.lignes': [], ...fenetreDuCombat(etat, p, fenetre, zonesDeLEcran(etat, p, fenetre, null, null, [])) }, DESSINS);
  const cartes = [...document.querySelectorAll('[data-place="fenetre/reglages"] [data-jeu], [data-jeu*="persister"]')].map((c) => c.textContent);
  expect(cartes.some((c) => c?.includes(PRIX_DU_NAIN)), document.body.textContent ?? '').toBe(true);
  expect(document.querySelector<HTMLElement>('[data-jeu*="persister"]')?.dataset.bulle, 'le détail entier au survol').toBe(PRIX_DU_NAIN);
});

it('la zone en pose, la barre offre de renoncer au sort jeté, la fin du tour fermée (LDB 47 l.15, l.28)', () => {
  const banc = ouvrirLeBanc({ desFixes: true });
  mettreUneZoneEnPose(banc);
  const etat = banc.getState();
  const p = projeter(etat, 0, 0, { autres: 9, offres: 99, cibles: 9, gestes: 9, entites: 9 });
  document.body.innerHTML = tourDeCombat(zonesDeLEcran(etat, p, fenetreADessiner(etat), null, null, []), DESSINS);
  const renoncer = document.querySelector<HTMLElement>('#tour-outils [data-jeu*="jetAnnuler"]')!;
  expect([renoncer.outerHTML.includes('Renoncer au sort (il est perdu)'), renoncer.hasAttribute('disabled')]).toEqual([true, false]);
});

it('sur une scène à cases, chaque case où la zone se pose se clique, un combattant compris ; le clic la pose (LDB 47 l.15 ; LDB 46 l.124)', () => {
  const banc = ouvrirLeBanc({ desFixes: true });
  mettreUneZoneEnPose(banc);
  const jeu = banc.getState;
  const { w, h } = jeu().scene!.dimensions;
  expect(jeu().scene!.deplacement).not.toBe('libre');
  const cles = Array.from({ length: w * h }, (_, i) => ({ x: i % w, y: Math.floor(i / w) }));
  const [plateau, chrome, main] = [0, 1, 2].map(() => document.createElement('div'));
  const combattants = jeu().battle!.combatants;
  plateau.innerHTML = `<svg class="plateau-sol">${cles.map(({ x, y }) => `<path class="case" data-cle="${cleDeLaCase(x, y, 0)}" d="M0 0"/>`).join('')}</svg>` + combattants.map((c) => `<i class="pion camp-${c.camp === 'groupe' ? 'groupe' : 'ennemis'}" data-id="${c.id}"></i>`).join('');
  const poser = () => poserLaMain(plateau, chrome, main, { partie: { etat: jeu }, lignes: 0 } as never, null as never, null, DESSINS, null);
  const jouables = () => [...plateau.querySelectorAll<HTMLElement>('.case[data-jeu]')];
  poser();
  const valides = cles.filter((c) => zoneSousLeCurseur(jeu, c)!.valide).map((c) => cleDeLaCase(c.x, c.y, 0));
  expect(valides.length).toBeGreaterThan(0);
  expect(jouables().map((c) => c.dataset.cle)).toEqual(valides);
  for (const { id } of combattants) expect(plateau.querySelector<HTMLElement>(`.pion[data-id="${id}"]`)!.dataset.jeu, id).toContain('cliquerLaCase');
  expect(main.querySelector('.avis-de-la-scene.consigne')?.textContent, 'la carte dit ce qu’elle attend').toContain(t('consigne.poseDeLaZone'));
  const nain = plateau.querySelector<HTMLElement>(`.pion[data-id="${combattants.find((c) => c.groups?.includes('nain'))!.id}"]`)!;
  const surLeNain = zoneSousLeCurseur(jeu, JSON.parse(nain.dataset.jeu!).args[0])!;
  montrerLaZone(plateau, jeu(), nain);
  expect(plateau.querySelectorAll('.zone-visee path')).toHaveLength(surLeNain.cases.length);
  expect(jouables().find((c) => c.dataset.bulle?.includes('Nain'))?.dataset.bulle, 'qui serait touché, le lanceur compris').toMatch(/^Touche /);
  montrerLaZone(plateau, jeu(), null);
  expect(plateau.querySelector('.zone-visee')).toBeNull();
  const loin = jouables().find((c) => !zoneSousLeCurseur(jeu, JSON.parse(c.dataset.jeu!).args[0])!.cases.some((z) => combattants.some((k) => k.pos!.x === z.x && k.pos!.y === z.y)))!;
  const { type, args } = JSON.parse(loin.dataset.jeu!) as { type: 'cliquerLaCase'; args: Parameters<ReturnType<typeof jeu>['cliquerLaCase']> };
  jeu()[type](...args);
  expect([incantationEnCours(jeu()), jeu().battle!.acted]).toEqual([null, true]);
  poser();
  expect(jouables().filter((c) => valides.includes(c.dataset.cle!) && c.dataset.bulle === undefined)).toEqual([]);
});

it('la fenêtre d’infraction ouverte sur la case choisie, le champ ne se clique plus', () => {
  const banc = ouvrirLeBanc({ desFixes: true });
  mettreUneZoneEnPose(banc);
  const nain = banc.getState().battle!.combatants.find((c) => c.groups?.includes('nain'))!;
  banc.getState().cliquerLaCase({ ...nain.pos! }, nain.id);
  const etat = banc.getState();
  expect(etat.pendingCascade?.participants[etat.pendingCascade.cursor]?.kind).toBe('infraction');
  expect([champDuClic(etat, projeter(etat, 0, 0, { autres: 9, offres: 99, cibles: 9, gestes: 9, entites: 9 })), casesAtteignables(etat)]).toEqual([null, []]);
});
