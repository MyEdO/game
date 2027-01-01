/** La Convalescence dans la semaine de la bande : le Trait qu'elle retire se choisit, et elle ne se donne d'office qu'à qui
 *  porte un Trait acquis. ADE II 34 l.11 ; MyEdO/game#7875 */
import { afterEach, describe, expect, it } from 'vitest';
import { ciblePsy, identiteDeCiblage } from '../../../src/engine/psych/ciblage';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import type { Appel, Choix } from '../../../src/hote/elements';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { choisirSansJoueur, jouerLesGestesAttendus } from '../../../src/hote/rencontre';
import { preparerLaSemaine, type SemaineAPreparer, type SemaineEnVue } from '../../../src/hote/semaine';
import type { SaveGame } from '../../../src/noyau';
import type { Bande } from '../livre';
import { partie } from '../partie';
import { fonder, ouvrirLaCampagne, quitterLeLieu, recharger, sauver } from './bandes.testkit';

const QUAND = '2026-01-01T00:00:00.000Z', CONVALESCENCE = 'convalescence', PHOBIE = { type: 'phobie', cible: ciblePsy.groupe('mort-vivant') };
const ouvertes: { o: PartieDeLHote; semaine: SemaineAPreparer }[] = [];
afterEach(() => {
  for (const { o, semaine } of ouvertes.splice(0)) { semaine.fermer(); o.partie.fermer(); }
});

/** La bande de chaque faction, fondée une fois : de quoi y trouver qui son profil dote d'un Trait, son chef chez les peaux-vertes. */
const fondees = new Map<Bande, SaveGame>();
function fondee(faction: Bande): SaveGame {
  const o = ouvrirLaCampagne(1, [faction]);
  fonder(o, faction === 'peaux-vertes' ? 1 : 5);
  quitterLeLieu(o);
  jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, () => null);
  const save = sauver(o, QUAND);
  o.partie.fermer();
  fondees.set(faction, save);
  return save;
}

/** La semaine d'une bande de `faction`, et un membre que son profil dote du Trait `type` ; `trouble` : il a acquis une Phobie. */
function semaineDe(faction: Bande, type: string, trouble: boolean) {
  const o = recharger(structuredClone(fondees.get(faction) ?? fondee(faction)));
  const atteint = o.partie.etat().party.find((h) => h.psychTraits?.some((p) => p.type === type))!;
  const natifs = atteint.psychTraits!.map((p) => identiteDeCiblage(p.type, p.cible));
  if (trouble) atteint.psychTraits = [...atteint.psychTraits!, PHOBIE];
  const semaine = preparerLaSemaine(o, partie);
  ouvertes.push({ o, semaine });
  return { id: atteint.id, semaine, natifs, vue: () => semaine.enVue([atteint.id]) };
}
const missionDe = (v: SemaineEnVue, id: string) => [...v.meneurs, ...v.groupes.flat()].find((m) => m.id === id)!.mission;
/** Les boutons des Traits offerts à la Convalescence. */
const boutons = (v: SemaineEnVue) => v.choix.precisions.flatMap((e) => (e.id === 'traitPsychologique' && 'valeurs' in e ? (e as Choix).valeurs : []));
/** L'identité de chacun, et s'il est retenu. */
const traits = (v: SemaineEnVue) => boutons(v).map((b) => [(b.jeu as Appel).args[2], b.presse]);

describe('la Convalescence de la semaine (ADE II 34 l.11)', () => {
  sousLaCadence('auto');

  it.each<[Bande, string]>([['peaux-vertes', 'animosite'], ['repurgateurs', 'haine']])('le Trait de son profil ne la donne jamais d’office (%s) ; choisie, elle attend le Trait à retirer', (faction, type) => {
    const { id, semaine, natifs, vue } = semaineDe(faction, type, false);
    const offerte = vue();
    expect(missionDe(offerte, id)?.id).not.toBe(CONVALESCENCE);
    semaine.prendre(offerte.choix.missions.find((m) => m.id === CONVALESCENCE)!.jeu, [id]);
    const prise = vue(), mission = missionDe(prise, id);
    expect([mission?.id, mission?.manque, prise.refus]).toEqual([CONVALESCENCE, expect.any(String), expect.any(String)]);
    expect(traits(prise)).toEqual(natifs.map((x) => [x, false]));
  }, 60_000);

  it('un Trait acquis la donne d’office, et la vise ; un autre Trait se choisit à sa place', () => {
    const { id, semaine, natifs, vue } = semaineDe('peaux-vertes', 'animosite', true);
    const acquis = identiteDeCiblage(PHOBIE.type, PHOBIE.cible), dOffice = vue(), mission = missionDe(dOffice, id);
    expect([mission?.id, mission?.manque]).toEqual([CONVALESCENCE, null]);
    expect(traits(dOffice)).toEqual([[acquis, true], ...natifs.map((x) => [x, false])]);
    semaine.prendre(boutons(dOffice)[1]!.jeu, [id]);
    expect(traits(vue())).toEqual([[acquis, false], ...natifs.map((x, k) => [x, k === 0])]);
  }, 60_000);
});
