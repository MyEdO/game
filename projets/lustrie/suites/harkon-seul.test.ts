/** Luthor Harkon que personne n'arrête : sa politique monte d'un cran par mois, jusqu'à Axlotl. Lustria 29 l.25-37 ; MyEdO/game#8124 */
import { expect, it } from 'vitest';
import { toDate } from '../../../src/noyau';
import { drainerCeQuiArrete } from '../../../src/tourAuSiege.testkit';
import { auLarge } from './grandLarge.testkit';
import { armee, auCran, AXLOTL, battre, cran, HARKON, installer, passerLesSemaines, seuls, type Meneur } from './harkon.testkit';

const semaines = passerLesSemaines(drainerCeQuiArrete);
const mois = (x: Meneur) => toDate(x.s().gameTime, x.s().catalogue).mois?.index;

it('laissé à lui-même, Harkon monte d’un cran par mois, chacun écrit au journal ; son armée attend au quai, prend Axlotl, et vise Santa Magritta ; perdue alors, rien ne renaît la semaine suivante', () => auLarge((x) => {
  seuls(x);
  installer(x, 'la-pointe-de-la-lustrie');
  semaines(x, 1);
  auCran(x, 'chercher');
  const montees: { cran: unknown; mois: unknown }[] = [];
  for (let n = 0; n < 16 && cran(x) !== 'regner'; n++) {
    const avant = cran(x);
    semaines(x, 1);
    if (cran(x) !== avant) montees.push({ cran: cran(x), mois: mois(x) });
    if (cran(x) === 'lever') for (const a of armee(x)) expect(a.position?.lieu, 'à quai tout le mois').toBe('nouvelle-bechafen');
  }
  expect(montees.map((m) => m.cran)).toEqual(['lever', 'marcher', 'regner']);
  expect(montees[0].mois).not.toBe(montees[1].mois);
  expect(x.s().tenants[AXLOTL]).toEqual({ faction: { id: HARKON } });
  const dits = x.s().faitsDuTour.flatMap(({ fait }) => (fait.genre === 'politique' && fait.faction.id === HARKON ? [fait.choix.id] : []));
  expect(dits).toEqual(['lever', 'marcher', 'regner']);
  battre(x);
  semaines(x, 3);
  expect([cran(x), armee(x)]).toEqual(['rassembler', []]);
}), 90_000);
