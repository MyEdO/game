/** Les trois cités du sud : Tlaxtlan, Axlotl et Quetza s'atteignent, se fouillent et se quittent ; Tlaxtlan n'ouvre qu'à qui écrit sa langue, et
 *  répond seule de ce qu'on lui prend ; la preuve rapportée de Quetza se paie une fois. Lustria 25 l.27-37 ; Lustria 26 l.5-29 ; Lustria 29 l.31-37 ;
 *  Lustria 42 l.71-73 ; Lustria 44 l.5-29 ; Lustria 84 l.47-51 ; MyEdO/game#8124 */
import { describe, expect, it } from 'vitest';
import { conditionCtxDe } from '../../../src/noyau/bourseFlow';
import { visiblePlaces } from '../../../src/noyau/routesDuPlan';
import { griefsDuMonde } from '../../../src/noyau/griefs';
import { lesDesA } from '../../../src/noyau/battleRng.testkit';
import { drainerCeQuiArrete } from '../../../src/tourAuSiege.testkit';
import { seulsAuPays } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { partie } from '../skeggi';
import { auLarge } from './grandLarge.testkit';

const TLAXTLAN = 'tlaxtlan', AVENUE = 'tlaxtlan-avenue', AXLOTL = 'axlotl', PILIERS = 'axlotl-piliers', QUETZA = 'quetza', CRATERE = 'quetza-cratere';
const ROULEAU = 'rouleau-gratte-par-des-griffes';
const REUSSI = 2, DE = 5;
type Meneur = Parameters<Parameters<typeof auLarge>[0]>[0];

const avecBaldo = ({ parler, clore }: Meneur) => {
  parler('skeggi-quartier-des-etrangers', 'interprete', 'r-engage', 'r1');
  clore();
};
const conversation = (x: Meneur) => x.s().dialogue?.nodeId;

/** Le groupe remis des rencontres de sa route et ses affiches de recrutement ôtées, le temps d'une fouille aux dés fixés : un dé fixé retire sans fin le même Talent à la recrue qu'une affiche lève. */
const pretAFouiller = (x: Meneur) => x.reprendre((data) => ({ ...data, affiches: [], party: data.party.map((h) => ({ ...h, conditions: [], wounds: { ...h.wounds, current: h.wounds.max } })) }));

const visibles = (s: Parameters<Parameters<typeof auLarge>[0]>[0]['s']) => visiblePlaces(s().worldMap!, conditionCtxDe(s())).map((p) => p.id as string);
describe('les cités du sud', () => {
  it('Baldo, Berenguela et Black Jens disent où elles sont', () => auLarge(({ s, parler, clore }) => {
    expect([TLAXTLAN, AXLOTL, QUETZA].filter((id) => visibles(s).includes(id))).toEqual([]);
    parler('l-auberge-du-phare', 'berenguela', 'r-cites', 'r1');
    clore();
    expect(visibles(s)).toContain(TLAXTLAN);
    parler('nouvelle-bechafen-quai', 'black-jens', 'r3');
    clore();
    expect(visibles(s)).toContain(AXLOTL);
    parler(PILIERS, 'edda', 'r4', 'r1');
    clore();
    expect(visibles(s)).toContain(QUETZA);
  }));

  it('un groupe que personne n’aide à écrire la langue reste devant les lances de Tlaxtlan ; avec Baldo, il est reçu', () => auLarge((x) => {
    const { parler, clore, poser, reponses } = x;
    poser(TLAXTLAN);
    parler(AVENUE, 'ixa');
    expect(reponses()).toEqual(['r3', 'r4']);
    clore();
    for (const personne of ['tzku-ta', 'tetto-eko']) { parler(AVENUE, personne); expect(conversation(x), personne).toBe('ferme'); clore(); }
    avecBaldo(x);
    parler(AVENUE, 'ixa', 'r1');
    clore();
    for (const personne of ['tzku-ta', 'tetto-eko']) { parler(AVENUE, personne); expect(conversation(x), personne).toBe('accueil'); clore(); }
  }), 60_000);

  it('chaque cité donne de quoi manger et dormir à un groupe sans le sou', () => auLarge((x) => {
    const { parler, clore, porte, jouer } = x;
    jouer({ type: 'setFlag', flag: 'recu_a_tlaxtlan' }, { type: 'ops', on: 'groupe', ops: [{ op: 'money', montant: { brass: -1_000_000 } }] });
    const avant = porte('ration');
    parler(AVENUE, 'tzku-ta', 'r3', 'r1');
    clore();
    parler(PILIERS, 'edda', 'r2', 'r1');
    clore();
    expect(porte('ration') - avant).toBeGreaterThanOrEqual(7);
    for (const [scene, qui, ...dormir] of [[AVENUE, 'tzku-ta', 'r4', 'r1'], [PILIERS, 'edda', 'r3', 'r1'], [CRATERE, 'dorn', 'r3', 'r1']]) {
      const jour = Math.floor(x.s().gameTime / 1440);
      parler(scene, qui, ...dormir);
      clore();
      expect(Math.floor(x.s().gameTime / 1440), scene).toBe(jour + 1);
    }
  }), 60_000);

  it('la preuve de Quetza se prend sans être vu, ou se gagne au combat ; Tetto’Eko la paie vingt-cinq couronnes, une fois', () => auLarge((x) => {
    const { parler, clore, porte, gain, jouer, poser } = x;
    jouer({ type: 'setFlag', flag: 'recu_a_tlaxtlan' });
    avecBaldo(x);
    poser(QUETZA);
    lesDesA(DE, REUSSI, () => parler(CRATERE, 'dorn', 'r2', 'r1'));
    clore();
    expect(porte(ROULEAU)).toBe(1);
    poser(TLAXTLAN);
    expect(gain(() => { parler(AVENUE, 'tetto-eko', 'r2'); clore(); })).toBe(6000);
    expect(porte(ROULEAU)).toBe(0);
    parler(AVENUE, 'tetto-eko');
    expect(conversation(x)).toBe('sait');
    clore();
    poser(QUETZA);
    parler(CRATERE, 'dorn');
    expect(x.reponses(), 'la preuve remise, on ne redescend plus').not.toContain('r2');
  }), 60_000);

  it('repéré au fond de Quetza, on se bat contre deux hommes-rats', () => auLarge((x) => {
    const { parler, clore, porte, jouer, poser, s } = x;
    avecBaldo(x);
    poser(QUETZA);
    for (let n = 0; n < 20 && !s().battle; n++) {
      if (porte(ROULEAU)) jouer({ type: 'ops', on: 'groupe', ops: [{ op: 'payerEnObjets', objet: { id: ROULEAU }, count: porte(ROULEAU) }] });
      parler(CRATERE, 'dorn', 'r2', 'r1');
      if (!s().battle) clore();
    }
    expect(s().battle?.combatants.map((c) => c.id)).toEqual(expect.arrayContaining([1, 2].map((n) => expect.stringContaining(`gardien-de-quetza-${n}`))));
  }), 60_000);

  it('Tetto’Eko dit ce qu’il cherche à qui connaît déjà Quetza, attend qui il y envoie, et reconnaît qui en revient', () => auLarge((x) => {
    const { parler, clore, jouer, recevoir } = x;
    jouer(...['recu_a_tlaxtlan', 'quetza_connue'].map((flag) => ({ type: 'setFlag', flag })));
    recevoir(ROULEAU);
    parler(AVENUE, 'tetto-eko');
    expect([conversation(x), x.reponses()]).toEqual(['accueil', ['r1', 'r2', 'r3']]);
    clore();
    jouer({ type: 'ops', on: 'groupe', ops: [{ op: 'payerEnObjets', objet: { id: ROULEAU }, count: 1 }] });
    parler(AVENUE, 'tetto-eko', 'r1', 'r1', 'r1');
    clore();
    parler(AVENUE, 'tetto-eko');
    expect(conversation(x)).toBe('attend');
    clore();
    recevoir(ROULEAU);
    parler(AVENUE, 'tetto-eko');
    expect(conversation(x)).toBe('revient');
  }), 60_000);

  it('ce qu’on prend à Tlaxtlan ne regarde qu’elle : elle seule lève sa bande, à Tlaxtlan', () => auLarge((x) => {
    const { envoyer, poser, s, jouer } = x;
    poser(TLAXTLAN);
    jouer({ type: 'giveTrapping', objet: { id: 'ration' }, count: 40 });
    pretAFouiller(x);
    lesDesA(DE, REUSSI, () => {
      envoyer('entrerAuSite');
      for (const fouille of ['infiltrer-la-cite', 'piller-la-cite-vivante']) envoyer('fouillerLeSite', s().party[0].id, fouille);
      for (const { grief } of griefsDuMonde(s())) envoyer('fouillerLeSite', s().party[0].id, grief.poursuite);
      envoyer('quitterLeSite');
    });
    expect(griefsDuMonde(s()).map((g) => g.grief.lese)).toEqual([TLAXTLAN]);
    const bandes = () => s().compagnies.filter((c) => c.pilotage?.grief).map((c) => [c.faction, c.pilotage!.grief!.site]);
    poser('santa-magritta');
    envoyer('ouvrirLeLieu');
    x.reprendre((data) => ({ ...data, party: data.party.map((h) => ({ ...h, items: h.items!.map((i) => (i.grief ? { ...i, grief: { ...i.grief, levees: 0 } } : i)) })) }));
    seulsAuPays(x.j.o.partie, [TLAXTLAN]);
    for (let n = 0; n < 8 && !bandes().length; n++) drainerCeQuiArrete(x.j.o, () => partie.jouerLeTour(x.j.o));
    expect(bandes()).toEqual([[TLAXTLAN, TLAXTLAN]]);
  }), 90_000);

  it.each([
    [TLAXTLAN, 'santa-magritta', 'fleuve-santa-magritta-tlaxtlan', ['infiltrer-la-cite', 'piller-la-cite-vivante']],
    [AXLOTL, 'nouvelle-bechafen', 'fleuve-nouvelle-bechafen-axlotl', ['eviter-les-guetteurs', 'fouiller-la-cite']],
    [QUETZA, AXLOTL, 'piste-axlotl-quetza', ['contourner-la-garnison', 'butin-des-profanateurs']],
  ])('%s s’atteint depuis %s, se fouille, et l’on en revient vivant avec sa prise', (cite, depuis, route, fouilles) => auLarge((x) => {
    const { aller, envoyer, ici, jouer, poser, s } = x;
    jouer(...['tlaxtlan_connue', 'axlotl_connue', 'quetza_connue'].map((flag) => ({ type: 'setFlag', flag })), { type: 'giveTrapping', objet: { id: 'ration' }, count: 40 });
    poser(depuis);
    const mode = route.startsWith('piste') ? 'pied' : 'barque-fluviale';
    aller(drainerCeQuiArrete, route, cite, mode);
    expect(ici()).toBe(cite);
    const prises = () => s().party.flatMap((h) => h.items ?? []).filter((i) => i.trappingId !== 'ration').map((i) => i.uid).sort();
    const avant = [x.bourse(), prises()];
    pretAFouiller(x);
    lesDesA(DE, REUSSI, () => {
      envoyer('entrerAuSite');
      for (const fouille of fouilles) envoyer('fouillerLeSite', s().party[0].id, fouille);
      for (const { grief } of griefsDuMonde(s())) envoyer('fouillerLeSite', s().party[0].id, grief.poursuite);
      envoyer('quitterLeSite');
    });
    expect(s().site).toBeNull();
    expect([x.bourse(), prises()], 'la fouille rapporte').not.toEqual(avant);
    aller(drainerCeQuiArrete, route, depuis, mode);
    expect([ici(), s().party.filter((h) => h.dead)]).toEqual([depuis, []]);
  }), 90_000);
});
