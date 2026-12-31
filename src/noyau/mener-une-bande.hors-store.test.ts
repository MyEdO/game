/**
 * MENER UNE BANDE (MyEdO/game#7467) : un Niveau de carrière dont l'accès est réservé (`careerLevels.json`, `when`) attend
 * que le héros tienne son établissement, où qu'il soit ; la suite des Revenus d'une carrière (`suiteDesRevenus`) se joue une fois l'Activité dépensée, et peut en ôter
 * sur-le-champ ; un héros n'en tient qu'un, où que ce soit (`partout`). Carrières, sorte, Activités, carte et héros DÉCLARÉS par la suite. DSLF 099 l.23-51 ; DSLF 100 l.5-9
 */
import { prendLesRevenus } from '../engine/effetsDActivite';
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { clore, pratiquer, tirerSansEffet, issueDActivite, idDeLActivite } from './interlude.testkit';
import { draineCascade } from './cascade.testkit';
import { avecLaPosition } from './compagnies';
import { activiteDuVerbe } from './verdictsDInterlude/accueil';
import { refusDuChoix } from './choixDeFenetre';
import { fermetureDeLaValidation } from './validationDeFenetre';
import { tableTotale } from '../lib/tableTotale';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { skillCharacteristicById } from '../engine/character';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';

const BRIGAND = 'brigand-de-fixture';
const HONNETE = 'honnete-de-fixture';
const BANDE = 'bande-de-fixture';
const GAGNER = 'gagner-de-fixture';
const FORMER = 'former-de-fixture';
const CHEF = 'chef';
const AUTRE = 'autre';
const BOIS = lieuDeTest('bois');
const RUINE = lieuDeTest('ruine');
const CAMP = etablissementDeTest('camp');
const REFUS = 'Formez d’abord une bande.';
const source = { book: 'deft-steps-light-fingers', page: 101 } as const;
const COMPETENCES = (['athletisme', 'calme', 'escalade', 'esquive', 'resistance', 'intuition', 'perception', 'charme'] as const).map((id) => ({ id }));
const CARACTERISTIQUES_DU_N1 = ['capacite-de-combat', 'endurance', 'force-mentale'] as const;
const partout = { kind: 'etablissements', sortes: [BANDE], min: 1, duHeros: true, partout: true };
const activite = (id: string, reste: object) => ({ type: 'activities', id, label: id, contexts: ['interlude'], source, ...reste });
const CATALOGUE = catalogueAvec({
  'careers.json': [
    { id: BRIGAND, type: 'careers', label: 'Brigand', desc: 'Carrière de fixture.', class: { id: 'guerriers' }, source, races: ['humain'],
      suiteDesRevenus: { kind: 'choix', invite: 'Tenter le sort ?', options: [{ id: 'oui', label: 'Oui', flow: { kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'activitesDIntermede', delta: -3 }] } } }, { id: 'non', label: 'Non' }] } },
    { id: HONNETE, type: 'careers', label: 'Honnête', desc: 'Carrière de fixture.', class: { id: 'guerriers' }, source, races: ['humain'] },
  ],
  'careerLevels.json': [BRIGAND, HONNETE].flatMap((career) => [1, 2].map((level) => ({
    id: `${career}-${level}`, type: 'careerLevels', label: `${career} ${level}`, source, carriere: { id: career }, niveau: level, trappings: [], statut: { tier: 'argent', standing: level },
    skills: level === 1 ? COMPETENCES : [], talents: level === 1 ? [{ id: 'infatigable' }] : [], characteristics: level === 1 ? CARACTERISTIQUES_DU_N1 : ['initiative'], ...(level === 1 ? { gain: { id: 'charme' } } : {}),
    ...(career === BRIGAND && level === 2 ? { when: partout, refus: { texte: REFUS, adapteDe: { book: source.book, page: source.page } } } : {}),
  }))),
  'lieux-services.json': [{ id: BANDE, type: 'lieux-services', label: 'Bande de fixture', icon: 'objet/dague', source,
    niveaux: [{ price: { montant: { brass: 0 }, payeur: 'heros' }, source }], bienDeHeros: true, entretien: [GAGNER, FORMER] }],
  'activities.json': [
    activite(GAGNER, { temps: { activites: 1 },
      flow: { kind: 'test', test: { aComposer: 'gain', difficulty: 'accessible' }, reussite: { kind: 'effet', effet: { type: 'revenus', pct: 100 } }, echec: { kind: 'effet', effet: { type: 'revenus', pct: 50 } } },
      when: { kind: 'not', of: { kind: 'effetDurable', id: 'camp-menace' } }, refus: { texte: 'Le camp est menacé', adapteDe: { book: source.book, page: source.page } } }),
    activite(FORMER, { temps: { activites: 1 }, flow: { kind: 'effet', effet: { type: 'batir', sortes: [BANDE] } },
      when: { kind: 'not', of: partout }, refus: { texte: 'Refus de former', adapteDe: { book: source.book, page: source.page } } }),
  ],
} as never); // ids de fixture hors de l'index des ids (`catalogueAvec`)

/** Un héros `id` de la carrière `career` au Niveau 1 complété, 1000 PX. LDB 07 l.124 */
const heros = (id: string, career = BRIGAND): Combatant => combattantDeTest({
  id, label: id, camp: 'groupe', species: 'humains-reiklander', career, careerLevel: 1, xp: 1000,
  charAdvances: tableTotale(CARACTERISTIQUES_DU_N1, () => 5),
  skills: COMPETENCES.map((c) => ({ id: c.id, characteristic: skillCharacteristicById(c.id, CATALOGUE), advances: 5 })),
  talents: [{ talentId: 'infatigable', times: 1 }],
});

/** Le Chef, de la carrière `career`, et un autre brigand au lieu `ici`, ou sur la route (`null`), entre deux lieux ; dans les bois, une bande que
 *  tient `tenant`, s'il en est un. */
function monter({ tenant, ici = RUINE, career = BRIGAND }: { tenant?: string; ici?: typeof BOIS | null; career?: string } = {}): Banc {
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE, graine: 3, desFixes: true, etat: { party: [heros(CHEF, career), heros(AUTRE)] } });
  const lieu = (id: typeof BOIS) => ({ id, label: id, pos: { x: 0, y: 0 }, scene: { id } });
  banc.setState((s) => ({
    worldMap: { id: 'w', label: 'W', routes: [], places: [{ ...lieu(BOIS), ...(tenant ? { services: [{ id: CAMP, kind: { id: BANDE }, niveau: 1 }] } : {}) }, lieu(RUINE)] } as never,
    tenants: tenant ? { [cleDuNoeud({ lieu: BOIS, etablissement: CAMP })]: { heros: { id: tenant } } as never } : {},
    ...avecLaPosition(s, ici && { lieu: ici }),
  }));
  return banc;
}
/** `monter`, un interlude de trois semaines ouvert, ses Événements tirés sans effet. */
function enInterlude(options: Parameters<typeof monter>[0] = {}): Banc {
  const banc = monter(options);
  banc.setState({ screen: 'interlude' });
  banc.actions.ouvrirLInterlude(3);
  tirerSansEffet(banc.getState);
  return banc;
}
const st = (banc: Banc) => banc.getState().interlude!.perHero[CHEF];
const bandes = (banc: Banc) => banc.getState().worldMap!.places.flatMap((p) => (p.services ?? []).map(() => p.id));
/** Le Chef gagne ses Revenus, son jet réussi, et tranche la suite par `cle` : les étapes de choix ouvertes. */
function gagner(banc: Banc, cle: 'oui' | 'non'): string[] {
  pratiquer(banc.getState, CHEF, GAGNER);
  banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
  banc.setState((s) => issueDActivite(s, { roll: 10, success: verdictFixe(true), sl: drFixe(1) }));
  banc.actions.jetValider('cascade');
  return draineCascade(banc.getState, 50, undefined, () => cle);
}

describe('le Niveau réservé (DSLF 099 l.43 ; DSLF 100 l.5)', () => {
  /** Le Niveau du Chef après avoir demandé le deuxième, et le refus posé. */
  const monteAuNiveau2 = (banc: Banc) => {
    banc.getState().changerDeCarriere(CHEF, BRIGAND, 2);
    return [banc.getState().party[0].careerLevel, banc.getState().refus?.raison ?? null];
  };

  it.each([
    ['sans bande, il est refusé', {}, [1, { motif: 'accesReserve', texte: REFUS }]],
    ['la bande d’un compagnon n’y suffit pas', { tenant: AUTRE }, [1, { motif: 'accesReserve', texte: REFUS }]],
    ['la sienne l’ouvre, d’un autre lieu', { tenant: CHEF }, [2, null]],
    ['la sienne l’ouvre aussi hors de tout lieu', { tenant: CHEF, ici: null }, [2, null]],
  ] as const)('%s', (_, options, attendu) => {
    expect(monteAuNiveau2(monter(options))).toEqual(attendu);
  });
});

describe('la suite des Revenus (DSLF 099 l.25-39)', () => {
  it('refusée, les Revenus coûtent leur Activité et rien de plus', () => {
    const banc = enInterlude();
    const avant = st(banc).left;
    gagner(banc, 'non');
    expect([st(banc).didRevenus, st(banc).left]).toEqual([true, avant - 1]);
  });

  it('tentée, l’Activité dépensée, elle ôte sur-le-champ celles qui restent, jamais sous zéro', () => {
    const banc = enInterlude();
    gagner(banc, 'oui');
    expect([st(banc).didRevenus, st(banc).left]).toEqual([true, 0]);
  });

  it('une carrière sans suite n’en offre aucune', () => {
    const [brigand, honnete] = [enInterlude(), enInterlude({ career: HONNETE })].map((banc) => gagner(banc, 'non').length);
    expect(brigand - honnete).toBe(1);
  });
});

describe('les Revenus que la période oblige à prendre (ADE3 09 l.31)', () => {
  /** Le Chef à sa dernière Activité, les Revenus obligés, sous l'effet durable `effectId` s'il en est un : ce qui lui ferme une autre Activité, ce qui ferme l'interlude. */
  const fermetures = (effectId?: 'camp-menace') => {
    const banc = enInterlude();
    banc.setState((s) => ({
      party: s.party.map((h) => (h.id === CHEF && effectId ? { ...h, activeEffects: [{ label: effectId, bonus: 0, duration: { scale: 'permanent' }, effectId }] } : h)),
      interlude: { ...s.interlude!, perHero: { ...s.interlude!.perHero, [CHEF]: { ...st(banc), left: 1, modificateurs: [{ op: 'revenusObliges' }] } } },
    }));
    return [refusDuChoix(banc.getState(), 'interlude', 'activite', FORMER, CHEF), fermetureDeLaValidation(banc.getState(), 'interlude')];
  };

  it('retiennent sa dernière Activité et la clôture ; fermés par un accès réservé, ni l’une ni l’autre', () => {
    expect([fermetures(), fermetures('camp-menace')]).toEqual([[{ motif: 'revenusObliges', qui: CHEF }, 'revenusObliges'], [null, null]]);
  });
});

describe('l’Activité de gain d’une édition', () => {
  it.each([['4e', undefined], ['5e', '5e']] as const)('en %s, se trouve bien qu’elle se refuse à certains', (_, progression) => {
    expect(activiteDuVerbe({ progression }, prendLesRevenus, CATALOGUE)).toBeDefined();
  });
});

describe('la bande et son camp (DSLF 099 l.43-51)', () => {
  const refusDeFormer = (options: Parameters<typeof monter>[0]) => refusDuChoix(enInterlude(options).getState(), 'interlude', 'activite', FORMER, CHEF);

  it('se forme une fois par héros, où que ce soit', () => {
    const refuse = { motif: 'accesReserve', texte: 'Refus de former' };
    expect([refusDeFormer({}), refusDeFormer({ tenant: CHEF }), refusDeFormer({ tenant: AUTRE })]).toEqual([null, refuse, null]);
  });

  it('une seule des Activités de son entretien la garde ; délaissée, elle se dissout', () => {
    const [menee, delaissee] = [enInterlude({ tenant: CHEF, ici: BOIS }), enInterlude({ tenant: CHEF, ici: BOIS })];
    gagner(menee, 'non');
    clore(menee);
    clore(delaissee);
    expect([bandes(menee), bandes(delaissee)]).toEqual([[BOIS], []]);
  });
});
