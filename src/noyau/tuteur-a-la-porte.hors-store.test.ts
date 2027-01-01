/**
 * Le prix du tuteur d'Apprentissage particulier et d'Entraînement est une valeur liée (`prixDuTuteur`) dont le dé passe
 * par la porte des dés de monde à la prise de l'Activité (`lierLaSuite`, MyEdO/game#5489) ; le prix tiré se juge et se
 * paie par `bourseFlow`, sur la bourse du héros qui pratique ; refusé, l'Activité n'est pas consommée.
 * LDB 23 l.64-70, l.130-134 ; CRB 048 l.214-226 ; CRB 046 l.13 ; LDB 22 l.135
 */
import { joue } from '../engine/effetsDActivite';
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, poseSurDeNonTombe } from './cascade.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { withBourseMoney, bourseOf } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { cleDEntrainement, entrainementOptions, type EntrainementOption } from '../engine/apprentissage';
import { type ActivityDef } from '../engine/equipageDEtape';
import { chargerLaSave, snapshotSave } from './persistance/save';
import { pratiquer, tirerSansEffet, activiteOuverte, issueDActivite } from './interlude.testkit';
import { testScene } from '../scenes/scene.testkit';
import { garanti } from '../lib/garanti';
import type { CleDeProgression } from '../engine/modeleDeProgression';
import type { ModificateurDIntermede } from './opsDIntermede';
import { drFixe, verdictFixe } from '../engine/tests.testkit';

const source4e = { book: 'livre-de-base', page: 1 };
const source5e = { book: 'core-rulebook-5e', page: 1 };
const TALENT = idDeFixture('talent', 'tuteur-talent');
const COMPETENCE = idDeFixture('skill', 'tuteur-competence');
const AVANCEE = idDeFixture('skill', 'tuteur-avancee');
const APPRENDRE_4E = idDeFixture('activity', 'tuteur-apprendre-4e');
const APPRENDRE_5E = idDeFixture('activity', 'tuteur-apprendre-5e');
const ENTRAINER_4E = idDeFixture('activity', 'tuteur-entrainer-4e');
const ENTRAINER_5E = idDeFixture('activity', 'tuteur-entrainer-5e');

const activite = (id: string, source: typeof source4e, flow: NonNullable<ActivityDef['flow']>) =>
  ({ id, type: 'activities', label: id, icon: 'navigation/compendium', contexts: ['interlude'], source, temps: { activites: 1 }, flow }) as ActivityDef;
const APPRENTISSAGE = { kind: 'effet', effet: { type: 'apprendreLeTalent' } } as const;
const ENTRAINEMENT = { kind: 'effet', effet: { type: 'sEntrainer' } } as const;
poserLeDataset('activities', (livre) => [
  ...livre.filter((a) => !joue('apprendreLeTalent')(a) && !joue('sEntrainer')(a)),
  activite(APPRENDRE_4E, source4e, { kind: 'test', test: { aComposer: 'talent', difficulty: 'difficile' }, reussite: APPRENTISSAGE, echec: { kind: 'effet', effet: { type: 'apprendreLeTalent', enVain: true } } }),
  activite(APPRENDRE_5E, source5e, APPRENTISSAGE),
  activite(ENTRAINER_4E, source4e, ENTRAINEMENT),
  activite(ENTRAINER_5E, source5e, ENTRAINEMENT),
]);
poserLeDataset('talents', (livre) => [...livre, { id: TALENT, type: 'talents', label: 'Talent du tuteur', max: 3, specs: [], source: source4e }]);
poserLeDataset('skills', (livre) => [
  ...livre,
  { id: COMPETENCE, type: 'skills', label: 'Compétence du tuteur', characteristic: 'intelligence', acces: 'base', specs: [], source: source4e },
  { id: AVANCEE, type: 'skills', label: 'Compétence avancée du tuteur', characteristic: 'intelligence', acces: 'avancee', specs: [], source: source4e },
]);

const HEROS = 'heros-du-tuteur';
const AUTRE = 'autre-heros';

/** Le banc d'un interlude d'une semaine ouvert, son tirage drainé sans effet, pour le héros `HEROS` du modèle `progression`
 *  (`prises` du Talent du tuteur déjà acquises, `bourse` sous en bourse), et l'`autre` héros, `autre` sous en bourse. */
function ouvrir(progression: CleDeProgression, bourse: number, o: { prises?: number; autre?: number; modificateurs?: ModificateurDIntermede[] } = {}): Banc {
  const heros = (id: string, sous: number, talents: { talentId: string; times: number }[] = []) =>
    withBourseMoney(combattantDeTest({ id, label: id, camp: 'groupe', ...(progression === '5e' ? { progression } : {}), xp: 2000, talents }), fromBrass(sous), idsDeTest);
  const banc = ouvrirLeBanc({ desFixes: true });
  banc.setState({ party: [heros(HEROS, bourse, o.prises ? [{ talentId: TALENT, times: o.prises }] : []), ...(o.autre === undefined ? [] : [heros(AUTRE, o.autre)])], battle: null, interlude: null, bank: [], pendingOrders: [], pendingCascade: null, journal: [] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().ouvrirLInterlude(1);
  tirerSansEffet(banc.getState);
  const itl = garanti(banc.getState().interlude, HEROS, 'interlude ouvert');
  banc.setState({ interlude: { ...itl, modificateurs: undefined, perHero: { ...itl.perHero, [HEROS]: { ...itl.perHero[HEROS], modificateurs: o.modificateurs, left: 2 } } } });
  return banc;
}

const lu = (banc: Banc) => garanti(banc.getState().party.find((h) => h.id === HEROS), HEROS, 'héros du tuteur');
const bourse = (banc: Banc) => toBrass(bourseOf(lu(banc)));
const restantes = (banc: Banc) => banc.getState().interlude?.perHero[HEROS]?.left;
const etapes = (banc: Banc) => (banc.getState().pendingCascade?.participants ?? []).map((s) => ({ kind: s.kind, worldOwner: s.worldOwner, spec: s.de?.spec }));
const poser = (banc: Banc, valeur: number) => avanceEtapeCascade(() => banc.getState(), poseSurDeNonTombe(valeur));
const option = (banc: Banc, avancee: boolean): EntrainementOption =>
  garanti(entrainementOptions(lu(banc)).find((o) => o.id === (avancee ? AVANCEE : COMPETENCE)), HEROS, 'option du tuteur');

describe('T4 — Apprentissage 4e : le dé du tuteur à la porte, le prix au Test', () => {
  it('(a) la prise ouvre le dé du tuteur au monde ; aucun jet, bourse et Activités intactes', () => {
    const banc = ouvrir('4e', 5000);
    pratiquer(banc.getState, HEROS, APPRENDRE_4E, { talentId: TALENT });
    expect([etapes(banc), activiteOuverte(banc.getState()), bourse(banc), restantes(banc)])
      .toEqual([[{ kind: 'valeurLieeDe', worldOwner: true, spec: { n: 2, sides: 10 } }], null, 5000, 2]);
  });

  it('(b) le dé posé à 7, le Test s’ouvre, 84 sous payés au tuteur', () => {
    const banc = ouvrir('4e', 5000);
    pratiquer(banc.getState, HEROS, APPRENDRE_4E, { talentId: TALENT, tuteur: 7 });
    expect([activiteOuverte(banc.getState())?.talentId, bourse(banc)]).toEqual([TALENT, 5000 - 84]);
  });

  it('(c) Test raté : le tuteur est payé quand même, la tentative comptée', () => {
    const banc = ouvrir('4e', 5000);
    pratiquer(banc.getState, HEROS, APPRENDRE_4E, { talentId: TALENT, tuteur: 7 });
    banc.setState((s) => issueDActivite(s, { roll: 95, success: verdictFixe(false), sl: drFixe(-3) }));
    banc.getState().jetValider('cascade');
    expect([bourse(banc), banc.getState().party[0].echecsDApprentissage?.[TALENT], restantes(banc)]).toEqual([5000 - 84, 1, 1]);
  });

  it('(d) une bourse de 50 sous : le prix tiré est refusé, l’Activité n’est pas consommée', () => {
    const banc = ouvrir('4e', 50);
    pratiquer(banc.getState, HEROS, APPRENDRE_4E, { talentId: TALENT, tuteur: 7 });
    expect([activiteOuverte(banc.getState()), bourse(banc), restantes(banc), banc.getState().refus?.raison])
      .toEqual([null, 50, 2, { motif: 'bourseInsuffisante', cout: fromBrass(84) }]);
  });

  it('(e) le prix est celui du héros : la bourse d’un autre ne le couvre pas', () => {
    const banc = ouvrir('4e', 50, { autre: 5000 });
    pratiquer(banc.getState, HEROS, APPRENDRE_4E, { talentId: TALENT, tuteur: 7 });
    expect([activiteOuverte(banc.getState()), bourse(banc), restantes(banc)]).toEqual([null, 50, 2]);
  });

  it('A10 — tant que le dé du tuteur attend, une seconde prise est refusée, et dite', () => {
    const banc = ouvrir('4e', 5000);
    pratiquer(banc.getState, HEROS, APPRENDRE_4E, { talentId: TALENT });
    const avant = banc.getState().pendingCascade;
    pratiquer(banc.getState, HEROS, APPRENDRE_4E, { talentId: TALENT });
    expect([banc.getState().pendingCascade, banc.getState().refus?.raison])
      .toEqual([avant, { motif: 'deEnAttente', qui: HEROS }]);
  });
});

describe('T5 — Apprentissage 5e, sans Test', () => {
  it('4d10 posé à 20 : le Talent appris, 240 sous payés, une Activité consommée', () => {
    const banc = ouvrir('5e', 5000);
    pratiquer(banc.getState, HEROS, APPRENDRE_5E, { talentId: TALENT });
    expect(etapes(banc)).toEqual([{ kind: 'valeurLieeDe', worldOwner: true, spec: { n: 4, sides: 10 } }]);
    poser(banc, 20);
    expect([lu(banc).talents.find((x) => x.talentId === TALENT)?.times, bourse(banc), restantes(banc)]).toEqual([1, 5000 - 240, 1]);
  });
});

describe('T6 — Entraînement', () => {
  it('4e : (PX + 1d10) sous, doublé pour une Compétence avancée', () => {
    for (const avancee of [false, true]) {
      const banc = ouvrir('4e', 5000);
      const opt = option(banc, avancee);
      pratiquer(banc.getState, HEROS, ENTRAINER_4E, { entrainement: cleDEntrainement(opt), tuteur: 7 });
      expect([bourse(banc), restantes(banc)], `avancée : ${avancee}`).toEqual([5000 - (opt.xpCost + 7) * (avancee ? 2 : 1), 1]);
    }
  });

  it('5e : PX sous, sans dé ni étape', () => {
    const banc = ouvrir('5e', 5000);
    const opt = option(banc, false);
    pratiquer(banc.getState, HEROS, ENTRAINER_5E, { entrainement: cleDEntrainement(opt) });
    expect([banc.getState().pendingCascade, bourse(banc), restantes(banc)]).toEqual([null, 5000 - opt.xpCost, 1]);
  });
});

describe('T7 — la période ajuste le prix du tuteur, au tirage comme au refus qui le précède', () => {
  const rabais: ModificateurDIntermede[] = [{ op: 'modificateurDActivite', activites: [APPRENDRE_4E], talents: [TALENT], pctDuTuteur: -20 }];

  it('−20 % : une tranche posée à 10 coûte 96 sous', () => {
    const banc = ouvrir('4e', 5000, { modificateurs: rabais });
    pratiquer(banc.getState, HEROS, APPRENDRE_4E, { talentId: TALENT, tuteur: 10 });
    expect([activiteOuverte(banc.getState())?.talentId, bourse(banc)]).toEqual([TALENT, 5000 - 96]);
  });

  it('une bourse de 20 sous passe le refus avant le tirage (au plus bas, 19 sous)', () => {
    const banc = ouvrir('4e', 20, { modificateurs: rabais });
    pratiquer(banc.getState, HEROS, APPRENDRE_4E, { talentId: TALENT });
    expect(etapes(banc).map((e) => e.kind)).toEqual(['valeurLieeDe']);
  });
});

describe('T8 — sauvegardée pendant que le dé du tuteur attend, la partie reprend l’Activité', () => {
  it('chargée puis posée à 7 : le Test s’ouvre, le prix tiré payé', () => {
    const banc = ouvrir('4e', 5000);
    pratiquer(banc.getState, HEROS, APPRENDRE_4E, { talentId: TALENT });
    banc.setState(chargerLaSave(JSON.parse(JSON.stringify(snapshotSave(banc.getState(), 'x')))).etat);
    poser(banc, 7);
    expect([activiteOuverte(banc.getState())?.talentId, bourse(banc)]).toEqual([TALENT, 5000 - 84]);
  });
});
