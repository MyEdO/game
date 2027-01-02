// @vitest-environment jsdom
/** Une semaine vue de trois places : la même expédition s'offre à qui cherche un engagement et à qui veut la financer depuis sa colonie,
 *  la semaine où d'autres se disputent un lieu. Lustria 88 l.70-87 ; MyEdO/game#7026, MyEdO/game#7781 */
import { expect, it } from 'vitest';
import { draineCascade, poseSansEffet } from '../../../src/noyau/cascade.testkit';
import { pratiquer } from '../../../src/noyau/interlude.testkit';
import { refusDeLaCompagnie } from '../../../src/noyau/besoinsDeCompagnie';
import { bourseDeLaCompagnie } from '../../../src/noyau/bourseFlow';
import { expeditionAFinancer, flowFromEffects } from '../../../src/noyau/index';
import { toBrass } from '../../../src/engine/money';
import { preparerLaSemaine } from '../../../src/hote/semaine';
import { drainerCeQuiArrete } from '../../../src/tourAuSiege.testkit';
import { partie } from '../skeggi';
import { ICI, PLACE, SEMAINE, aSwampTown, bourse, fonder, nourrir, unTour, type Raconte } from './concession.testkit';

/** Les affaires d'une semaine où d'autres que le groupe se disputent un lieu ou une route. */
const AFFAIRES = ['issue', 'embuscade', 'bras-de-fer'];

/** La compagnie `id` prendrait-elle un garde qui se présente à elle. */
const engagerait = (r: Raconte, id: string) => refusDeLaCompagnie(r.s(), id, [{ ...r.s().party[0], career: 'garde-5e' }]);

it('une expédition où s’engager, la même à financer depuis son Capitole, d’autres aux prises ailleurs ; la compagnie financée part avec la mise', () => aSwampTown((r) => {
  fonder(r);
  r.allerA(ICI);
  r.flow(...['ferme', 'ferme', 'ferme', 'ferme', 'port-de-colonie', 'lieu-de-divertissement', 'lieu-de-divertissement', 'capitole'].map((id) => ({ type: 'batir' as const, sorte: { id: id as never } })));
  r.parler(PLACE, 'joost', 'r1');
  r.clore();
  for (let n = 0; n < 9; n++) { nourrir(r); r.s().avancerLeTemps(SEMAINE); }
  let affaires: string[] = [];
  for (let n = 0; n < 5 && !expeditionAFinancer(r.s()); n++) affaires = unTour(r, drainerCeQuiArrete).map((f) => f.genre).filter((g) => AFFAIRES.includes(g));
  expect(affaires, 'la même semaine, d’autres ont leur affaire').not.toEqual([]);
  const { compagnie, site } = expeditionAFinancer(r.s())!;
  expect(engagerait(r, compagnie.id), 'elle prend un garde qui se présente').toBeNull();

  const { id } = r.s().party[0], page = preparerLaSemaine(r.j.o, partie);
  const { missions, familles } = page.enVue([id]).choix;
  const financement = [...missions, ...familles.flatMap((f) => f.missions)].find((m) => m.id === 'financer-une-expedition');
  expect(financement).toMatchObject({ refus: null, effet: expect.stringMatching(new RegExp(`${compagnie.nom}.*${site.nom}`)) });
  page.fermer();

  r.j.o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'interlude', semaines: 1 }]) });
  draineCascade(r.s, 60, poseSansEffet);
  if (r.s().interlude!.phase === 'achats') r.j.o.partie.envoyer({ type: 'fenetreValider', args: ['interlude'] } as never);
  const [avant, sienne] = [bourse(r), toBrass(bourseDeLaCompagnie(r.s(), compagnie.id))];
  pratiquer(r.s, id, 'financer-une-expedition', { montant: 20 });
  expect([bourse(r) - avant, toBrass(bourseDeLaCompagnie(r.s(), compagnie.id)) - sienne]).toEqual([-4800, 4800]);
  draineCascade(r.s, 60, poseSansEffet);
  r.j.o.partie.envoyer({ type: 'fenetreValider', args: ['interlude'] } as never);
  draineCascade(r.s, 200, poseSansEffet);
  const parti = () => r.s().faitsDuTour.some(({ fait: f }) => f.genre === 'expedition-partie' && f.compagnie.id === compagnie.id && f.site.id === site.id);
  for (let n = 0; n < 5 && !parti(); n++) unTour(r, drainerCeQuiArrete);
  expect(parti(), 'elle part pour le site annoncé').toBe(true);
}, true), 180_000);
