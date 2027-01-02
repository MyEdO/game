// @vitest-environment jsdom
/** La Concession : Griet et ses familles l'ouvrent au groupe, on y coupe du bois et on y bâtit, sa ruine s'annonce, se lève chez le prêtre du
 *  fleuve ou la vide. Lustria 86 l.17-64 ; Lustria 87 l.15 ; Lustria 88 l.11-41 ; MyEdO/game#7026 */
import { describe, expect, it } from 'vitest';
import { garanti } from '../../../src/lib/garanti';
import { conditionCtxDe } from '../../../src/noyau/bourseFlow';
import { evenementDuJet } from '../../../src/noyau/verdictsDInterlude/tirage';
import { t } from '../../../src/i18n';
import { trajetsDepuis } from '../../../src/noyau/carteEnVue';
import { pratiquer } from '../../../src/noyau/interlude.testkit';
import { preparerLaSemaine } from '../../../src/hote/semaine';
import { flowFromEffects, lireSave } from '../../../src/noyau';
import { lesDesA } from '../../../src/noyau/battleRng.testkit';
import { draineCascade, poseSansEffet } from '../../../src/noyau/cascade.testkit';
import { drainerCeQuiArrete } from '../../../src/tourAuSiege.testkit';
import { CATALOGUE, partie } from '../skeggi';
import { griefDeLOr } from './skeggi.testkit';
import {
  ICI,
  PLACE,
  PRIX,
  RUINES,
  SEMAINE,
  TEMPLE,
  aSwampTown,
  auBois,
  bois,
  bourse,
  fonder,
  lieu,
  nourrir,
  nous,
  reponses,
  tenue,
  unTour,
  type Raconte,
} from './concession.testkit';
import { visiblePlaces } from '../../../src/noyau/routesDuPlan';

const visibles = ({ s }: Raconte) => visiblePlaces(s().worldMap!, conditionCtxDe(s())).map((p) => p.id);

/** L'interlude d'une semaine s'ouvre au lieu, ses dés d'Événement tombés sur leur rangée sans effet. */
function ouvrirLaSemaine(r: Raconte): void {
  expect(r.j.o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'interlude', semaines: 1 }]) }).refus).toBeUndefined();
  draineCascade(r.s, 60, poseSansEffet);
  expect(r.s().interlude, 'l’interlude s’ouvre').not.toBeNull();
}

/** Les tours passent au lieu, le groupe soigné et nourri, jusqu'à la fin de la période ouverte à la minute `ouverte`. */
function finirLaPeriode(r: Raconte, ouverte: number): void {
  while (r.s().gameTime < ouverte + 3 * SEMAINE) unTour(r, drainerCeQuiArrete);
  nourrir(r);
}

/** Une semaine d'interlude où le meneur pratique `activite`. */
function semaine(r: Raconte, activite: string, compose: Parameters<typeof pratiquer>[3] = {}): void {
  const { o } = r.j;
  ouvrirLaSemaine(r);
  if (r.s().interlude!.phase === 'achats') o.partie.envoyer({ type: 'fenetreValider', args: ['interlude'] } as never);
  pratiquer(r.s, r.s().party[0].id, activite, compose);
  draineCascade(r.s, 60, poseSansEffet);
  o.partie.envoyer({ type: 'fenetreValider', args: ['interlude'] } as never);
  draineCascade(r.s, 200, poseSansEffet);
  expect(r.s().interlude).toBeNull();
}

/** Les moyens de remonter la rivière qui s'offrent au groupe : le mode, s'il est à lui, son prix. */
const surLaRiviere = ({ s }: Raconte) => {
  const etat = s();
  return trajetsDepuis(etat, etat.worldMap!, garanti(etat.worldMap!.places.find((p) => p.id === ICI), ICI, 'lieu de Skeggi'))
    .filter((t) => t.route === 'fleuve-concession-temple').flatMap((t) => t.modes).map((m) => ({ mode: m.mode.id, aSoi: m.aSoi, prix: m.prix, refus: m.refus }));
};

describe('la Concession', () => {
  it('inconnue avant Griet, elle est au groupe contre quarante couronnes, avec douze habitants et le bois de la première ferme', () => aSwampTown((r) => {
    expect(visibles(r)).not.toEqual(expect.arrayContaining([ICI]));
    const avant = bourse(r);
    fonder(r);
    expect([bourse(r) - avant, tenue(r), auBois(r), bois(r)]).toEqual([-PRIX, nous(r), 12, 100]);
    expect(visibles(r)).toEqual(expect.arrayContaining([ICI, TEMPLE]));
    r.parler('swamp-town-place', 'griet');
    expect(reponses(r), 'Griet ne vend pas deux fois').toEqual(['r1']);
    r.clore();
    expect(typeof lireSave(JSON.stringify(partie.sauver(r.j.o, '2026-12-30T00:00:00.000Z')), null, CATALOGUE), 'la partie se relit').toBe('object');
  }), 60_000);

  it('une ferme se bâtit du bois des familles, une semaine à la hache en rapporte dix, et qui n’a pas d’ordre en coupe', () => aSwampTown((r) => {
    fonder(r);
    r.allerA(ICI);
    r.parler(PLACE, 'joost', 'r1');
    r.clore();
    expect(r.s().objectives?.map((x) => x.id) ?? []).not.toContain('rejoindre-la-concession');

    semaine(r, 'construction', { batiment: 'ferme' });
    expect([lieu(r).services?.map((x) => x.kind.id), bois(r)]).toEqual([['ferme'], 0]);
    semaine(r, 'deforestation');
    expect(bois(r)).toBeGreaterThanOrEqual(10);

    const mission = () => { const p = preparerLaSemaine(r.j.o, partie); try { return p.enVue([r.s().party[0].id]).meneurs[0]?.mission?.id; } finally { p.fermer(); } };
    expect(mission()).toBe('deforestation');
    r.allerA('swamp-town');
    expect(mission()).not.toBe('deforestation');
  }), 120_000);

  it('le premier toit bâti, des défricheurs de Skeggi demandent à rester ; accueillis, ils peuplent le lieu et leurs compagnies y ont leur place', () => aSwampTown((r) => {
    fonder(r);
    r.allerA(ICI);
    r.parler(PLACE, 'joost');
    expect(reponses(r), 'rien n’est bâti').toHaveLength(4);
    r.clore();
    semaine(r, 'construction', { batiment: 'ferme' });
    r.parler(PLACE, 'joost', 'r2', 'r3');
    expect([auBois(r), lieu(r).presences ?? []], 'on peut en parler plus tard').toEqual([12, []]);
    r.clore();
    r.parler(PLACE, 'joost', 'r1');
    r.clore();
    expect([auBois(r), lieu(r).presences]).toEqual([24, ['defricheurs-du-cap', 'defricheurs-de-la-baie']]);
    r.parler(PLACE, 'joost');
    expect(reponses(r), 'ils ne redemandent pas').toHaveLength(4);
    r.clore();
  }), 120_000);

  it('prise par d’autres, elle n’est pas rasée : Griet le dit et ne la revend pas', () => aSwampTown((r) => {
    fonder(r);
    r.ops({ op: 'changerDeTenant', lieu: { lieu: { id: ICI } }, tenant: { faction: { id: 'pirates-de-port-reaver' as never } } });
    r.parler('swamp-town-place', 'griet', 'r1');
    expect(reponses(r)).toEqual(['r1']);
    r.clore();
    expect(auBois(r)).toBe(12);
  }), 60_000);

  it('un ordre que rien ne permet plus se refuse, et la semaine le redemande', () => aSwampTown((r) => {
    fonder(r);
    r.allerA(ICI);
    const { id } = r.s().party[0], page = preparerLaSemaine(r.j.o, partie);
    const choisir = (axe: string, valeur: string) => page.prendre({ type: 'fenetreChoisir', args: ['interlude', axe, valeur, id] } as never, [id]);
    choisir('activite', 'construction');
    choisir('batiment', 'ferme');
    r.allerA('swamp-town');
    page.lancer();
    const avancer = () => page.avancer(() => {}, null);
    expect(() => { while (!avancer()) draineCascade(r.s, 60, poseSansEffet); }).toThrow();
    expect([page.lancee(), r.s().interlude!.perHero[id].left], 'le meneur garde son Activité').toEqual([false, 1]);
    const { meneurs: [meneur], alertes } = page.enVue([id]);
    expect(meneur.mission?.id).not.toBe('construction');
    const { evenement } = r.s().interlude!.perHero[id];
    expect(alertes[0], 'la page dit ce qui est survenu').toBe(t('ecran.bilan.evenement', { nom: evenementDuJet(evenement!.tableId, evenement!.roll).label }));
    page.fermer();
  }), 60_000);

  it.each([['un objet des temples rendu', 'r1', true], ['rien à rendre, un jet réussi', 'r5', true], ['rien à rendre, un jet raté', 'r5', false]] as const)(
    'la ruine annoncée se lève chez le prêtre du fleuve : %s', (_, reponse, leve) => aSwampTown((r) => {
      fonder(r);
      r.menacer();
      r.parler(PLACE, 'joost', 'r1', 'r1');
      expect(r.s().objectives?.map((x) => x.id)).toContain('sauver-la-concession');
      if (reponse === 'r1') r.flow({ type: 'giveTrapping', objet: { id: 'plaque-sacree' } });
      r.allerA(TEMPLE);
      r.parler('temple-du-fleuve-place', 'xoloq', 'r1');
      expect(reponses(r).includes('r1'), 'rendre se propose à qui a de quoi').toBe(reponse === 'r1');
      lesDesA(1, leve ? 5 : 95, () => {
        r.repondre(reponse);
        draineCascade(r.s, 20);
      });
      r.clore();
      expect(r.s().ruinesAnnoncees[ICI] ?? false).toBe(!leve);
      if (leve) return;
      r.parler('temple-du-fleuve-place', 'xoloq', 'r1');
      expect(reponses(r), 'le prêtre n’écoute plus').toEqual(['r7']);
    }), 60_000);

  it('le bateau bâti au Port et laissé à quai attend le groupe, et remonte la rivière jusqu’au temple (Lustria 86 l.72 ; Lustria 88 l.35)', () => aSwampTown((r) => {
    fonder(r);
    r.allerA(ICI);
    const louee = { mode: 'barque-fluviale', aSoi: false, prix: expect.any(Object), refus: null };
    expect(surLaRiviere(r), 'sans bateau, une barque des familles se loue').toEqual([louee]);
    r.flow({ type: 'givePossession', nature: 'navire', possession: { id: 'barque-fluviale', type: 'vehicle' }, auLieu: true });
    r.allerA('swamp-town');
    r.allerA(ICI);
    expect(surLaRiviere(r)).toEqual([louee, { mode: 'barque-fluviale', aSoi: true, prix: null, refus: null }]);
  }), 120_000);

  it('laissée à son sort, elle est rasée au tirage suivant ; Joost et Griet le savent, et d’autres familles repartent au même prix', () => aSwampTown((r) => {
    fonder(r);
    r.allerA(ICI);
    semaine(r, 'deforestation');
    const ouverte = r.s().gameTime;
    r.menacer();
    semaine(r, 'deforestation');
    expect([r.s().ruinesAnnoncees[ICI], tenue(r)], 'la même période court encore').toEqual([true, nous(r)]);
    finirLaPeriode(r, ouverte);
    ouvrirLaSemaine(r);
    expect([r.s().ruinesAnnoncees[ICI], tenue(r) ?? null, lieu(r).effectif, lieu(r).services ?? [], bois(r)]).toEqual([undefined, null, undefined, [], 0]);
    expect(visibles(r), 'rasée, elle reste sur la carte').toContain(ICI);
    r.j.o.partie.envoyer({ type: 'fenetreValider', args: ['interlude'] } as never);
    r.j.o.partie.envoyer({ type: 'fenetreValider', args: ['interlude'] } as never);
    draineCascade(r.s, 200, poseSansEffet);

    r.j.o.partie.envoyer({ type: 'ouvrirLeLieu', args: [] } as never);
    r.j.o.partie.envoyer({ type: 'fenetreFermer', args: ['ecranDuLieu'] } as never);
    expect(r.s().scene?.id, 'le groupe resté là ressort dans les ruines').toBe(RUINES);
    r.parler(RUINES, 'joost-aux-ruines', 'r1');
    r.clore();
    r.allerA('swamp-town');
    const avant = bourse(r);
    r.parler('swamp-town-place', 'griet', 'r1', 'r1');
    r.clore();
    expect([bourse(r) - avant, tenue(r), bois(r)]).toEqual([-PRIX, nous(r), 100]);
    r.allerA(ICI);
    r.j.o.partie.envoyer({ type: 'ouvrirLeLieu', args: [] } as never);
    r.j.o.partie.envoyer({ type: 'fenetreFermer', args: ['ecranDuLieu'] } as never);
    expect(r.s().scene?.id, 'rebâtie').toBe(PLACE);
  }), 180_000);

  it('garder ce que les Hommes-Lézards réclament fait tirer la colère des cités, une fois par période, à son ouverture (Lustria 87 l.15)', () => aSwampTown((r) => {
    fonder(r);
    r.allerA(ICI);
    const tiree = () => {
      ouvrirLaSemaine(r);
      for (let i = 0; i < 2; i++) r.j.o.partie.envoyer({ type: 'fenetreValider', args: ['interlude'] } as never);
      draineCascade(r.s, 200, poseSansEffet);
      expect(r.s().interlude).toBeNull();
      return r.s().entreDeuxAventures!.tablesTirees?.includes('colere-des-cites') ?? false;
    };
    expect(tiree(), 'rien ne lui est réclamé').toBe(false);
    r.flow({ type: 'giveTrapping', objet: { id: 'plaque-sacree' } });
    r.s().party[0].items!.find((x) => x.trappingId === 'plaque-sacree')!.grief = griefDeLOr(r.s().gameTime);
    expect(tiree(), 'la période est déjà ouverte').toBe(false);
    finirLaPeriode(r, r.s().entreDeuxAventures!.ouverte);
    expect(tiree()).toBe(true);
  }), 120_000);
});
