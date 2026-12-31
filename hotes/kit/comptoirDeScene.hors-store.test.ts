// @vitest-environment jsdom
/** Le comptoir d'une échoppe, joué au clic : son rayon, à qui va la chose choisie, le geste de sa page. MyEdO/game#7875 ; LDB 59 l.54 */
import { expect, it } from 'vitest';
import { withBourseMoney } from '../../src/engine/bourse';
import { combattantDeTest } from '../../src/engine/combattantDeTest.testkit';
import { idsDeTest } from '../../src/engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../../src/engine/items/gabarit';
import { fromBrass } from '../../src/engine/money';
import { mountProfileForCreature } from '../../src/engine/mountTravel';
import { comptoirEnScene, REGARD_NEUF, type RegardAuComptoir } from '../../src/hote/comptoirEnScene';
import type { Appel } from '../../src/hote/elements';
import { garanti } from '../../src/lib/garanti';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc } from '../../src/noyau/banc.testkit';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from '../../src/noyau/compagnies';
import { comptoirDeScene } from './comptoirDeScene';
import type { DessinsDeLHote } from './elements';
import { emptyScene } from '../../src/noyau/monde/sceneNeuve';

const DESSINS = { icone: () => ({ trace: '' }), portrait: (id: string) => `<i>${id}</i>`, figurine: () => '' } as unknown as DessinsDeLHote;
const objet = (id: string, reste = {}) => ({ ...garanti(itemFromTrappingById(id, idsDeTest), id, 'objet de test'), ...reste });

/** Anna, `sous` sous de cuivre et de quoi vendre ; Bern, qui a l'œil et le bras d'un archer. Le marchand ne prend que ce que `cherche` son métier, s'il est dit. */
function auComptoir(sous = 24000, jeu = catalogueDuBanc, cherche?: 'forgeron') {
  const banc = ouvrirLeBanc({ catalogue: jeu({ 'commande-au-comptoir': true }) });
  const membre = (id: string, over = {}) => combattantDeTest({ id, label: id, camp: 'groupe', loadouts: [{ id: 'mains' }], items: [], ...over });
  const scene = emptyScene('comptoir', 4, 4);
  scene.entities.push({
    id: 'forgeron', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 },
    merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville', ...(cherche ? { acheteur: { metiers: [cherche], exclusif: true } } : {}) },
  });
  banc.setState({
    scene,
    party: [
      withBourseMoney(membre('Anna', { items: [objet('dague'), objet('epee', { uid: 'usee', damageTaken: 1 }), ...(cherche ? [objet('obsinite-bloc')] : [])] }), fromBrass(sous), idsDeTest),
      membre('Bern', { skills: [{ id: 'projectiles', spec: 'arc', advances: 20, characteristic: 'capacite-de-tir' }] }),
    ],
    merchant: {
      entityId: 'forgeron', compagnie: ID_DE_LA_COMPAGNIE_DU_GROUPE, archetype: 'armurier', settlement: 'ville', stock: [{ id: 'arc', qty: 1 }, { id: 'dague', qty: 2 }, { id: 'boussole', qty: 1 }, { id: 'calotte-de-cuir', qty: 1 }],
      buyMarkup: 1, resaleRate: 0.5, cart: [], bargainBuy: null, bargainSell: null, bargainLocked: false, pendingDistribution: null,
    },
  });
  let regard: RegardAuComptoir = REGARD_NEUF;
  const page = document.createElement('main');
  const montrer = () => { page.innerHTML = comptoirDeScene({ comptoir: comptoirEnScene(banc.getState() as never, regard)!, sortie: 'Sortir', refus: null }, DESSINS); };
  const cliquer = (el: HTMLElement | null | undefined) => {
    const { regard: vu, jeu } = garanti(el ?? undefined, 'bouton', 'à l’écran').dataset;
    if (vu) regard = { ...regard, ...(JSON.parse(vu) as Partial<RegardAuComptoir>) };
    const joues = jeu ? (JSON.parse(jeu) as Appel | { suite: Appel[] }) : { suite: [] };
    const etat = banc.getState() as unknown as Record<string, (...args: unknown[]) => void>;
    for (const { type, args } of 'suite' in joues ? joues.suite : [joues]) etat[type](...args);
    montrer();
  };
  montrer();
  const tous = (sel: string) => [...page.querySelectorAll<HTMLElement>(sel)];
  const par = (sel: string, texte: string) => tous(sel).find((b) => b.textContent!.includes(texte));
  const suite = () => page.querySelector<HTMLElement>('[data-touche="Entrée"]')!;
  return { banc, page, montrer, tous, par, cliquer, suite, lui: (id: string) => banc.getState().party.find((h) => h.id === id)! };
}

it('l’étal montre d’abord ce que la bande manie, puis tout ce qu’il a', () => {
  const p = auComptoir();
  const armes = () => p.tous('.gs-rayons [data-id]').map((x) => x.dataset.id);
  expect(armes()).toContain('chose/arc');
  expect(armes()).not.toContain('chose/arbalete');
  p.cliquer(p.page.querySelector<HTMLElement>('[data-touche="F"]'));
  expect(armes()).toContain('chose/arbalete');
});

it('la chose choisie va à qui se presse, puis se paie : il l’a en main', () => {
  const p = auComptoir();
  p.cliquer(p.page.querySelector<HTMLElement>('[data-id="chose/arc"]'));
  const bern = p.page.querySelector<HTMLElement>('[data-id="essai/Bern"]')!;
  expect(bern.getAttribute('aria-pressed'), 'à qui sait s’en servir').toBe('true');
  p.cliquer(bern);
  expect(p.page.querySelector('.gs-panier')!.textContent).toMatch(/Arc.*Bern/);
  p.cliquer(p.suite());
  const arc = p.lui('Bern').items!.find((i) => i.trappingId === 'arc')!;
  expect(p.lui('Bern').loadouts!.some((l) => l.main === arc.uid)).toBe(true);
  expect(p.page.querySelector('.gs-panier')).toBeNull();
});

it('le geste principal achète aussitôt la chose choisie, et dit ce qui manque quand la bourse est vide', () => {
  const riche = auComptoir();
  riche.cliquer(riche.page.querySelector<HTMLElement>('[data-id="chose/arc"]'));
  riche.cliquer(riche.suite());
  expect(riche.lui('Bern').items!.map((i) => i.trappingId)).toContain('arc');
  const pauvre = auComptoir(0);
  pauvre.cliquer(pauvre.page.querySelector<HTMLElement>('[data-id="chose/arc"]'));
  expect([pauvre.suite().getAttribute('aria-disabled'), pauvre.suite().dataset.jeu, !!pauvre.suite().querySelector('small')?.textContent]).toEqual(['true', undefined, true]);
});

it('ce qui n’est pas en rayon se commande, et la commande passée reste en vue', () => {
  const p = auComptoir();
  p.cliquer(p.page.querySelector<HTMLElement>('[data-touche="F"]'));
  p.cliquer(p.page.querySelector<HTMLElement>('[data-id="chose/arbalete"]'));
  expect(p.suite().textContent).toContain('Commander');
  p.cliquer(p.suite());
  expect(p.banc.getState().pendingOrders).toMatchObject([{ genre: 'commande', articleId: 'arbalete', aSolder: 1 }]);
  expect(p.par('.gs-panier', 'Arbalète')?.textContent).toContain('En commande');
});

it('un outil dit, une fois choisi, ce qu’il donne à qui l’a sur lui (MyEdO/game#5215)', () => {
  const p = auComptoir();
  p.cliquer(p.par('[data-regard]', 'Divers'));
  p.cliquer(p.page.querySelector<HTMLElement>('[data-id="chose/boussole"]'));
  expect(p.page.textContent).toMatch(/Orientation/);
});

it('une bête à vendre dit son Mouvement et ce qu’elle porte', () => {
  const p = auComptoir(), CHEVAL = 'cheval-de-trait';
  const { m, encPortee } = garanti(mountProfileForCreature(CHEVAL, p.banc.getState().catalogue), CHEVAL, 'monture de test');
  p.banc.setState((s) => ({ merchant: { ...s.merchant!, stock: [{ id: CHEVAL, qty: 1 }] } }));
  p.montrer();
  p.cliquer(p.par('[data-regard]', 'Montures'));
  expect(p.page.textContent).toMatch(new RegExp(`${m}\\s*Mouvement|Mouvement\\s*${m}`));
  expect(p.page.textContent).toMatch(new RegExp(`Enc de charge\\s*${encPortee}|${encPortee}\\s*Enc de charge`));
});

it('les armures se rangent par partie du corps, chacune à sa colonne', () => {
  const p = auComptoir();
  p.cliquer(p.par('[data-regard]', 'Armures'));
  expect(p.tous('.gs-rayons.cote section h3').map((h) => h.textContent)).toEqual(['Tête', 'Corps', 'Bras et jambes']);
  expect(p.page.querySelector('.gs-rayons section')!.querySelector('[data-id="chose/calotte-de-cuir"]')).not.toBeNull();
});

it('ce que la bande porte se vend à l’échoppe', () => {
  const p = auComptoir();
  const sous = () => p.lui('Anna').items!.find((i) => i.trappingId === 'bourse')!.money!;
  const avant = sous();
  p.cliquer(p.par('[data-regard]', 'Vendre'));
  p.cliquer(p.par('.gs-rayons button', 'Dague'));
  p.cliquer(p.suite());
  expect(p.lui('Anna').items!.map((i) => i.trappingId)).not.toContain('dague');
  expect(sous()).not.toEqual(avant);
});

it('une arme abîmée se répare', () => {
  const p = auComptoir();
  p.cliquer(p.par('[data-regard]', 'Réparer'));
  p.cliquer(p.suite());
  expect(p.lui('Anna').items!.find((i) => i.uid === 'usee')!.damageTaken ?? 0).toBe(0);
});

it('une pièce magique se compose, dit ce qu’elle engage, puis se commande', () => {
  const p = auComptoir(240 * 20000, catalogueDuJeu5e);
  p.cliquer(p.par('[data-regard]', 'Pièce magique'));
  p.cliquer(p.page.querySelector<HTMLElement>('[data-touche="F"]'));
  p.cliquer(p.page.querySelector<HTMLElement>('[data-id="chose/epee"]'));
  expect([p.suite().textContent, p.page.querySelector('.gs-contrat')]).toEqual([expect.stringContaining('Choisir sa magie'), null]);
  p.cliquer(p.suite());
  p.cliquer(p.page.querySelector<HTMLElement>('[data-id="chose/embrasee"]'));
  const contrat = () => p.page.querySelector('.gs-contrat')!.textContent;
  expect(contrat()).toMatch(/16 semaines.*2 Activités.*Faveur mineure.*Réussie/);
  p.cliquer(p.page.querySelector<HTMLElement>('[data-id="chose/funeste"]'));
  const tenues = () => p.tous('.gs-rayons [aria-pressed="true"]').map((x) => x.dataset.id);
  expect(tenues()).toEqual(['chose/funeste']);
  p.cliquer(p.page.querySelector<HTMLElement>('[data-touche="P"]'));
  p.cliquer(p.page.querySelector<HTMLElement>('[data-id="chose/embrasee"]'));
  expect(tenues().sort()).toEqual(['chose/embrasee', 'chose/funeste']);
  p.cliquer(p.page.querySelector<HTMLElement>('[data-id="essai/Bern"]'));
  p.cliquer(p.suite());
  expect(p.banc.getState().pendingOrders).toMatchObject([{ genre: 'ouvrage', heroId: 'Bern', objet: { trappingId: 'epee' } }]);
  expect(p.par('.gs-panier', 'En commande')?.textContent).toMatch(/pour Bern, dans 16 semaines/);
});

it('qui ne prend que ce qu’il cherche n’a que la page Vendre, son seul bien, et dit ce qu’il en donne (Lustria 85 l.7 ; MyEdO/game#5399)', () => {
  const p = auComptoir(24000, catalogueDuBanc, 'forgeron');
  expect(p.tous('.gs-modes button, .gs-modes [data-regard]').map((x) => x.textContent!.trim())).toEqual(['Vendre']);
  const biens = p.tous('.gs-rayons [data-id]');
  expect(biens.map((x) => x.textContent)).toEqual([expect.stringContaining('Obsinite')]);
  p.cliquer(biens[0]);
  expect(p.page.textContent).toMatch(/2 fois/);
});
