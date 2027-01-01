// @vitest-environment jsdom
/** Tenir la Concession : son port laissé à Aldegonde, le Capitole que des rivaux prennent. Lustria 86 l.60-72, l.100 ; MyEdO/game#7026 */
import { describe, expect, it } from 'vitest';
import type { GameOp } from '../../../src/data/schemas/grammaire/mecanique/typesDesOps';
import { garanti } from '../../../src/lib/garanti';
import { conditionCtxDe } from '../../../src/noyau/bourseFlow';
import { draineCascade, poseSansEffet } from '../../../src/noyau/cascade.testkit';
import { tenantDe } from '../../../src/engine/factions';
import { drainerCeQuiArrete } from '../../../src/tourAuSiege.testkit';
import { partie } from '../skeggi';
import {
  ICI,
  PLACE,
  PRIX,
  SEMAINE,
  aSwampTown,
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
import { evalCondition } from '../../../src/engine/conditionsDuFlux';

describe('le port de la Concession', () => {
  const PORT = 'port-de-colonie';
  const exporte = ({ s }: Raconte) => evalCondition({ kind: 'etablissements', sortes: [PORT], min: 1, duGroupe: true } as never, conditionCtxDe(s()));
  const duPort = (r: Raconte) => tenantDe(r.s(), { lieu: ICI, etablissement: garanti(lieu(r).services?.find((x) => x.kind.id === PORT), PORT, 'port bâti').id });

  it('son port se laisse à Aldegonde contre huit couronnes ; il n’exporte plus, et revient au bout de deux mois à qui tient le lieu', () => aSwampTown((r) => {
    fonder(r);
    r.flow({ type: 'setFlag', flag: 'projet_choisi' });
    r.parler('comptoir-du-negociant', 'aldegonde');
    expect(reponses(r), 'sans port, rien à laisser').not.toContain('port');
    r.clore();
    r.allerA(ICI);
    r.flow(...['ferme', PORT].map((id) => ({ type: 'batir' as const, sorte: { id: id as never } })));
    expect(exporte(r)).toBe(true);
    const avant = bourse(r);
    r.parler('comptoir-du-negociant', 'aldegonde', 'port', 'moi', 'oui');
    r.clore();
    expect([bourse(r) - avant, duPort(r), exporte(r), tenue(r)]).toEqual([1920, { faction: { id: 'maisonnee-du-negociant' } }, false, nous(r)]);
    r.parler('comptoir-du-negociant', 'aldegonde');
    expect(reponses(r), 'un seul bail à la fois').not.toContain('port');
    r.clore();
    for (let n = 0; n < 7; n++) {
      nourrir(r);
      r.s().avancerLeTemps(SEMAINE);
    }
    nourrir(r);
    r.s().avancerLeTemps(SEMAINE - 24 * 60);
    expect(exporte(r)).toBe(false);
    r.allerA(ICI);
    r.flow(...['ferme', PORT].map((id) => ({ type: 'batir' as const, sorte: { id: id as never } })));
    expect(exporte(r), 'un second port n’est pas loué').toBe(true);
    r.parler('comptoir-du-negociant', 'aldegonde');
    expect(reponses(r), 'un seul bail à la fois, un second port bâti').not.toContain('port');
    r.clore();
    r.s().avancerLeTemps(24 * 60);
    expect([duPort(r), exporte(r)]).toEqual([null, true]);
    r.parler('comptoir-du-negociant', 'aldegonde');
    expect(reponses(r), 'le bail fini, elle en propose un autre').toContain('port');
    r.clore();
  }), 60_000);
});

describe('la Concession d’un mort', () => {
  it('que nul ne tient plus se reprend au prix de Griet, bâtiments compris ; Joost et elle disent que personne n’y commande', () => aSwampTown((r) => {
    const autre = partie.prets[1], origine = 'le-debarquement';
    fonder(r);
    r.flow({ type: 'setFlag', flag: 'projet_choisi' });
    r.allerA(ICI);
    r.flow({ type: 'batir', sorte: { id: 'ferme' as never } });
    r.ops({ op: 'kill' } as GameOp);
    for (let i = 0; i < 12 && !r.s().partyWiped; i++) {
      if (r.s().pendingFateSave) r.j.o.partie.envoyer({ type: 'fenetreChoisir', args: ['destin', 'issue', 'accepter'] } as never);
      else draineCascade(r.s, 60, poseSansEffet);
    }
    expect(r.s().partyWiped).toBe(true);
    r.j.prendreLaSuite(r.j.aComposer(origine, autre), false);
    r.j.commencer(() => {}, origine, true);
    r.j.o.partie.envoyer({ type: 'fenetreFermer', args: ['ecranDuLieu'] } as never);
    r.ops({ op: 'money', montant: { brass: PRIX }, groupe: true } as GameOp);
    expect(tenue(r) ?? null).toBeNull();
    r.allerA(ICI);
    r.parler(PLACE, 'joost', 'r1');
    r.clore();
    expect(r.s().objectives.map((x) => x.id)).toContain('reprendre-la-concession');
    r.allerA('swamp-town');
    const avant = bourse(r);
    r.parler('swamp-town-place', 'griet', 'r1', 'r1');
    r.clore();
    expect([bourse(r) - avant, tenue(r), lieu(r).services!.map((x) => x.kind.id), r.s().objectives.map((x) => x.id).filter((x) => x.includes('concession'))]).toEqual([-PRIX, nous(r), ['ferme'], ['rejoindre-la-concession']]);
    r.allerA(ICI);
    r.parler(PLACE, 'joost');
    expect(reponses(r), 'il rend de nouveau compte').not.toEqual(['r1', 'r2']);
    r.clore();
  }), 60_000);
});

describe('ce que l’on bâtit à la Concession', () => {
  it('chaque structure paraît dans sa scène, bâtie, et en sort, détruite', () => aSwampTown((r) => {
    fonder(r);
    r.allerA(ICI);
    r.parler(PLACE, 'joost');
    r.clore();
    const decors = () => new Set(r.s().scene!.entities.flatMap((e) => (e.batiAvec ? [e.batiAvec.id as string] : [])));
    expect([...decors()]).toEqual([]);
    const sortes = ['ferme', 'ferme', 'ferme', 'ferme', 'port-de-colonie', 'monument', 'lieu-de-divertissement', 'lieu-de-divertissement', 'fortification', 'capitole'];
    r.flow(...sortes.map((id) => ({ type: 'batir' as const, sorte: { id: id as never } })));
    expect([...decors()].sort()).toEqual(lieu(r).services!.map((x) => x.id as string).sort());
    r.ops({ op: 'detruireDesStructures', n: 1, sortes: ['monument'], substitution: 'aucune' } as GameOp);
    expect(decors().has('monument')).toBe(false);
  }), 60_000);
});

describe('le Capitole qu’on ne tient plus (Lustria 86 l.100)', () => {
  const RIVAUX = 'pirates-de-port-reaver';
  const rapaces = ({ s }: Raconte) => s().compagnies.filter((c) => c.pilotage?.pretention?.lieu === ICI);
  const levees = ({ s }: Raconte) => s().faitsDuTour.filter(({ fait }) => fait.genre === 'levee' && fait.pretention).length;
  const batir = (r: Raconte, ...sortes: string[]) => r.flow(...sortes.map((id) => ({ type: 'batir' as const, sorte: { id: id as never } })));
  const jusqua = (r: Raconte, tours: number, fini: () => boolean) => { for (let n = 0; n < tours && !fini(); n++) unTour(r, drainerCeQuiArrete); };

  /** Un Capitole bâti sous sa réputation, puis le port et le monument perdus. */
  const dechoir = (r: Raconte) => {
    fonder(r);
    r.allerA(ICI);
    batir(r, 'ferme', 'ferme', 'ferme', 'ferme', 'port-de-colonie', 'monument', 'lieu-de-divertissement', 'capitole');
    unTour(r, drainerCeQuiArrete);
    expect([lieu(r).services?.length, rapaces(r)], 'tenu, nul ne vient').toEqual([8, []]);
    r.ops(...['port-de-colonie', 'monument'].map((id) => ({ op: 'detruireDesStructures', n: 1, sortes: [id], substitution: 'aucune' } as GameOp)));
    expect(lieu(r).services?.length).toBe(6);
    r.allerA('swamp-town');
  };

  it('des rivaux lèvent un équipage à leur port au premier mois qui passe et la prennent, elle seule ; Joost le dit, et le groupe qui y passe la semaine la reprend en son nom', () => aSwampTown((r) => {
    const pris = () => { const t = tenue(r); return t != null && 'faction' in t; };
    dechoir(r);
    jusqua(r, 6, () => rapaces(r).length > 0);
    expect([rapaces(r).map((c) => [c.faction, c.pilotage?.pretention?.site]), levees(r)]).toEqual([[[RIVAUX, 'port-reaver']], 1]);
    r.ops({ op: 'deplacerCompagnie', compagnie: { id: rapaces(r)[0].id }, vers: { lieu: { id: ICI } } } as unknown as GameOp);
    jusqua(r, 3, pris);
    expect([tenue(r), r.s().tenants['swamp-town' as typeof ICI], lieu(r).services?.length]).toEqual([{ faction: { id: RIVAUX } }, undefined, 6]);
    r.allerA(ICI);
    r.parler(PLACE, 'joost', 'r1');
    r.clore();
    jusqua(r, 4, () => { r.allerA(ICI); return !pris(); });
    expect([tenue(r), r.s().compagnies.find((c) => c.id === r.s().compagnieDuGroupe)?.lieuxPerdus, lieu(r).services?.length]).toEqual([nous(r), [], 6]);
  }), 240_000);
});
