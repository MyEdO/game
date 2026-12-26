/** Les PX de la bataille des ruines (MyEdO/game#5204, conception MyEdO/game#5201 § 7) : la victoire rapporte l'objectif
 *  principal au groupe ; le solde, après l'issue, victoire comme défaite, la survie et l'antagoniste si sa bande a mis
 *  le chef adverse hors de combat ; chaque Homme de main en reçoit la moitié par son patron. CRB 076 l.129, l.132,
 *  l.137 ; CRB 101 l.17 */
import { describe, expect, it } from 'vitest';
import type { Combatant } from '../../../src/engine/types';
import type { PartieAuGroupe } from '../../../src/hote/partie';
import { livrerBataille, solderLaBataille } from '../bataille';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { deuxBandes } from './bandes.testkit';

/** Les PX de chaque héros des deux bandes de `o`, par id. */
const pxDes = (o: PartieAuGroupe): Map<string, number> => {
  const s = o.partie.etat();
  return new Map([...s.party, ...s.compagnies.flatMap((c) => c.reserve.map((m) => m.heros))].map((h) => [h.id, h.xp ?? 0]));
};
/** Les PX gagnés par chaque héros depuis `avant`. */
const gainsDepuis = (o: PartieAuGroupe, avant: Map<string, number>) => new Map([...pxDes(o)].map(([id, xp]) => [id, xp - avant.get(id)!]));

/** Les effectifs des deux bandes : quatre au groupe, trois en face. */
const EFFECTIFS = [4, 3] as const;
/** Les graines qui donnent chaque cas, essayées d'abord : le groupe ne met jamais le chef adverse hors de combat, un Homme de
 *  main l'y met, la bataille est perdue et un Homme de main survit. */
const MESUREES = [1, 6, 14];
/** Les graines où chaque test cherche son cas, chacune jouée une fois pour toute la suite : un lot qui ajoute un jet au
 *  monde décale les dés des `MESUREES`, et la recherche continue de 1 à 40. MyEdO/game#7188 */
const GRAINES = [...MESUREES, ...Array.from({ length: 40 }, (_, i) => i + 1).filter((g) => !MESUREES.includes(g))];

/** La bataille de la graine `graine` entre deux bandes de `EFFECTIFS`, `avantLeSolde` joué sur son groupe, puis son
 *  solde : l'issue, le groupe et les auteurs de la mise hors de combat du chef adverse, la bande adverse, les gains
 *  après l'issue puis après le solde. */
function bataille(graine: number, avantLeSolde: (groupe: Combatant[], chefAdverse: string) => void = () => {}) {
  const { o, adversaire } = deuxBandes(graine, EFFECTIFS);
  try {
    const avant = pxDes(o);
    const { issue, chefAdverse } = livrerBataille(o, adversaire);
    const groupe: Combatant[] = o.partie.etat().party;
    avantLeSolde(groupe, chefAdverse);
    const auteurs = groupe.filter((h) => h.misHorsDeCombat?.includes(chefAdverse));
    const apresLIssue = gainsDepuis(o, avant);
    expect(solderLaBataille(o, chefAdverse).issue, 'un groupe sans survivant n’a personne à solder').toBe(groupe.some((h) => !h.dead) ? 'appliquee' : 'refusee');
    return { graine, issue, groupe, auteurs, adversaire: adversaire.membres, apresLIssue, apresLeSolde: gainsDepuis(o, avant) };
  } finally {
    o.partie.fermer();
  }
}

type Bataille = ReturnType<typeof bataille>;
/** Les batailles déjà jouées, par graine. */
const jouees = new Map<number, Bataille>();

/** La bataille de la première graine de `GRAINES` qui tombe dans le cas `cas` ; le test échoue si aucune. */
function batailleDuCas(cas: (b: Bataille) => boolean): Bataille {
  for (const graine of GRAINES) {
    if (!jouees.has(graine)) jouees.set(graine, bataille(graine));
    if (cas(jouees.get(graine)!)) return jouees.get(graine)!;
  }
  throw new Error(`aucune des ${GRAINES.length} graines ne donne ce cas`);
}

/** Le seul auteur de la mise hors de combat du chef adverse est un Homme de main du chef du groupe. */
const parUnHommeDeMain = (b: Bataille) => b.auteurs.length === 1 && b.auteurs[0]!.patron === b.groupe[0]!.id;
/** La bataille perdue : défaite ou fuite, au même solde. */
const perdue = (b: Bataille) => b.issue === 'defaite' || b.issue === 'fuite';
const tousVivants = (b: Bataille) => b.groupe.every((h) => !h.dead);
/** La bataille perdue où le groupe ne met jamais le chef adverse hors de combat, le chef du groupe et un Homme de main vivants. */
const perdueSansLeChef = (b: Bataille) => perdue(b) && !b.auteurs.length && !b.groupe[0]!.dead && b.groupe.some((h) => h.patron === b.groupe[0]!.id && !h.dead);
/** Les PX attendus de chaque membre de `groupe`, le chef en premier : `chef` à lui, `homme` à chaque Homme de main, rien à un mort. */
const auxVivants = (groupe: readonly Combatant[], chef: number, homme: number) => groupe.map((h, i) => (h.dead ? 0 : i ? homme : chef));

describe('les PX de la bataille des ruines', () => {
  sousLaCadence('auto');

  it('victoire, le chef adverse mis hors de combat par un Homme de main : 50 au chef du groupe, puis la survie et 15 ; la moitié à ses Hommes de main ; rien à la bande vaincue', () => {
    const { groupe, adversaire, apresLIssue, apresLeSolde } = batailleDuCas((b) => b.issue === 'victoire' && parUnHommeDeMain(b) && tousVivants(b));
    expect(groupe.map((h) => apresLIssue.get(h.id))).toEqual([50, 25, 25, 25]);
    expect(groupe.map((h) => apresLeSolde.get(h.id))).toEqual([115, 57, 57, 57]);
    expect(adversaire.map((id) => apresLeSolde.get(id))).toEqual([0, 0, 0]);
  }, 240_000);

  it('victoire, le chef adverse jamais mis hors de combat par le groupe : 50, puis la survie', () => {
    const { groupe, adversaire, apresLIssue, apresLeSolde } = batailleDuCas((b) => b.issue === 'victoire' && !b.auteurs.length && tousVivants(b));
    expect(groupe.map((h) => apresLIssue.get(h.id))).toEqual([50, 25, 25, 25]);
    expect(groupe.map((h) => apresLeSolde.get(h.id))).toEqual([100, 50, 50, 50]);
    expect(adversaire.map((id) => apresLeSolde.get(id))).toEqual([0, 0, 0]);
  }, 240_000);

  it('bataille perdue, le chef adverse jamais mis hors de combat par le groupe : la survie seule, aux membres vivants du groupe', () => {
    const { groupe, adversaire, apresLIssue, apresLeSolde } = batailleDuCas(perdueSansLeChef);
    expect(groupe.map((h) => apresLIssue.get(h.id))).toEqual([0, 0, 0, 0]);
    expect(groupe.map((h) => apresLeSolde.get(h.id))).toEqual(auxVivants(groupe, 50, 25));
    expect(adversaire.map((id) => apresLeSolde.get(id))).toEqual([0, 0, 0]);
  }, 240_000);

  it('bataille perdue, le chef adverse mis hors de combat par un Homme de main : la survie et 15 au chef du groupe, la moitié à ses Hommes de main', () => {
    // Rare aux dés : la chute du chef adverse sous un Homme de main du chef du groupe se pose sur une bataille perdue rejouée.
    const { graine } = batailleDuCas(perdueSansLeChef);
    const cas = bataille(graine, (g, chef) => {
      const homme = g.find((h) => h.patron === g[0]!.id && !h.dead)!;
      homme.misHorsDeCombat = [...(homme.misHorsDeCombat ?? []), chef];
    });
    expect(perdue(cas) && parUnHommeDeMain(cas), 'chemin : le cas posé').toBe(true);
    const { groupe, adversaire, apresLIssue, apresLeSolde } = cas;
    expect(groupe.map((h) => apresLIssue.get(h.id))).toEqual([0, 0, 0, 0]);
    expect(groupe.map((h) => apresLeSolde.get(h.id))).toEqual(auxVivants(groupe, 65, 32));
    expect(adversaire.map((id) => apresLeSolde.get(id))).toEqual([0, 0, 0]);
  }, 240_000);
});
