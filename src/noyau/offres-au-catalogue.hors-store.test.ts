import { expect, it } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { AUX_ARMES_DE_TEST, catalogueDeTest, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blesseDeTest, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { poserLEtat } from '../engine/conditions';
import { engage } from '../engine/engagement';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items';
import type { Combatant, EntreeBarre } from '../engine/types';
import { t } from '../i18n';
import { ACTION_CANDIDATES, offresDeLActif, refusDuGeste } from './actionRegistry';
import { ouvrirLeBanc } from './banc.testkit';
import { CLE_D_OBJET, CLE_DE_SORT, poserDansBarre } from './dispositionConsole';
import { emplacementsRapides } from './emplacementsRapides';
import type { BattleState } from './etat';

const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const SORT = 'sort-du-temoin';
const OBJET = 'remede-du-temoin';
const OUTRE = 'outre-du-temoin';
const FRENESIE = 'frenesie-du-temoin';
const MARINS = ['premier-marin-du-temoin', 'second-marin-du-temoin'] as const;
const ETAT = { type: 'etats', marqueCouleur: '#885555', source: SOURCE } as const;
const TRAPPING = { type: 'trappings' as const, accord: 'masculin' as const, categorie: 'trapping' as const, subType: null, availability: null, price: null, qualities: [], source: SOURCE };

function livre(lettre: 'A' | 'B' | 'C'): Catalogue {
  const a = lettre === 'A';
  const actions: NonNullable<LivreDeTest['actions.json']> = [
    { id: 'desengagement', type: 'actions', label: 'Engagement du témoin', icon: 'melee/se-desengager', surface: 'grille', gate: 'engage', run: 'rompreLEngagement', coutAction: 'action', rendu: null },
    { id: 'frenesie', type: 'actions', label: 'Frénésie du témoin', icon: 'drapeau/frenesie', surface: 'grille', gate: 'frenesie-possible', run: 'entrerEnFrenesie', coutAction: 'action', rendu: null },
    { id: 'soins', type: 'actions', label: 'Soin du témoin', icon: 'journal/soin', surface: 'deduite-du-set', gate: 'action-libre-hors-frenesie', run: 'armerLeMode', armed: true, mode: 'soins', candidates: 'cibles-soin', coutAction: 'action', rendu: null },
    { id: 'aspersion', type: 'actions', label: 'Aspersion du témoin', icon: 'action/asperger', surface: 'deduite-du-set', gate: 'action-libre-hors-frenesie', run: 'aspergerDEau', candidates: 'cibles-aspersion', coutAction: 'action', rendu: null },
    { id: 'incantation', type: 'actions', label: 'Incantation du témoin', icon: a ? 'action/incanter' : 'drapeau/focalisation', surface: 'grille', gate: 'action-libre-hors-frenesie', run: 'incanterLeSort', armed: true, mode: 'incantation', candidates: 'sorts-du-heros', coutAction: 'action', rendu: null },
    { id: 'usage-objet', type: 'actions', label: 'Usage du témoin', icon: 'action/consommer', surface: 'deduite-du-set', gate: 'toujours', run: 'utiliserLObjet', candidates: 'consommables', coutAction: 'gratuit', rendu: null },
    ...(a ? [{ id: 'defensive', type: 'actions', label: 'Défensive du témoin', icon: 'drapeau/posture-defensive', surface: 'grille', gate: 'action-libre', run: 'prendreLaDefensive', coutAction: 'action', rendu: null } as const] : []),
  ];
  return catalogueDeTest({
    'actions.json': actions,
    'etats.json': [
      { ...ETAT, id: 'hemorragique', label: 'Hémorragique', retireParSoins: { libelle: 'Arrêter l’Hémorragie du témoin', difficulty: 'intermediaire' }, ...(a ? {} : { lockedUntil: { kind: 'has', who: 'target', what: 'group', ref: { id: 'nain' } } }) },
      { ...ETAT, id: 'munition-logee', label: 'Munition logée' },
    ],
    'skills.json': [{ id: 'guerison', type: 'skills', label: 'Guérison', characteristic: 'intelligence', acces: a ? 'base' : 'avancee', source: SOURCE }],
    'spells.json': [{ id: SORT, type: 'spells', label: `Sort ${lettre}`, family: 'mineure', ecole: 'Magie mineure', subType: null, cn: null, range: null, target: null, duration: null, desc: 'Sort du témoin.', source: SOURCE }],
    'traits.json': [
      { id: FRENESIE, type: 'traits', label: 'Frénésie du témoin', capabilities: { frenzyCapable: a }, source: SOURCE },
      ...MARINS.map((id, index): NonNullable<LivreDeTest['traits.json']>[number] => ({
        id, type: 'traits', label: `Marin ${index + 1}`, source: SOURCE,
        passive: [{ op: 'offTerrainMod', terrain: { id: 'eau' }, suffocates: lettre === (index === 0 ? 'A' : 'B') }],
      })),
    ],
    'trappings.json': [
      { ...TRAPPING, accord: 'feminin', id: OUTRE, label: 'Outre du témoin', capabilities: { waterContainer: true } },
      { ...TRAPPING, id: OBJET, label: `Remède ${lettre}`, consumable: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'heal', amount: 1 }] } } },
    ],
    'reglesOptionnelles.json': REGLES_DES_FLUX,
    ...AUX_ARMES_DE_TEST,
    regles: { 'combat-aa-blessures': 'aa', 'combat-mort-subite': a ? 'off' : 'tous' },
  });
}

const A = livre('A');
const B = livre('B');
const C = livre('C');
const PARTIES = [A, B, A];

function etats(active: Combatant, autres: Combatant[] = [], acted = false) {
  const combatants = [active, ...autres];
  const battle: BattleState = {
    combatants, order: combatants.map((c) => c.id), turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted, log: [], over: null,
  };
  const banc = ouvrirLeBanc({ catalogue: C });
  return PARTIES.map((catalogue) => ({ ...banc.getState(), party: [active], mode: 'battle' as const, battle, catalogue }));
}

function offres(state: ReturnType<typeof etats>[number], active: Combatant, actionId: string) {
  return offresDeLActif({ state, active, battle: state.battle, scene: state.scene, gameTime: state.gameTime })
    .filter((o) => o.actionId === actionId);
}

it('offre le désengagement si le figurant engagé à zéro Blessure combat encore dans cette partie', () => {
  const actif = combattantDeTest({ id: 'actif', kind: 'heros' });
  const ennemi = blesseDeTest(0, { id: 'ennemi', kind: 'ennemi', porteurDeFiche: FICHE_DE_TEST });
  engage(actif, ennemi);
  expect(etats(actif, [ennemi]).map((s) => offres(s, actif, 'desengagement').length)).toEqual([1, 0, 1]);
});

it('offre la Frénésie selon le Trait du catalogue de la partie', () => {
  const actif = combattantDeTest({ id: 'actif', kind: 'heros', traits: [{ id: FRENESIE }] });
  expect(etats(actif).map((s) => offres(s, actif, 'frenesie').length)).toEqual([1, 0, 1]);
});

it('offre les soins des Blessures selon que la Guérison est de base dans la partie', () => {
  const actif = blesseDeTest(5, { id: 'actif', kind: 'heros' });
  expect(etats(actif).map((s) => offres(s, actif, 'soins').length)).toEqual([1, 0, 1]);
});

it('offre les soins de l’Hémorragie selon le verrou de l’État dans la partie', () => {
  const actif = combattantDeTest({ id: 'actif', kind: 'heros', skills: [{ id: 'guerison', characteristic: 'intelligence', advances: 1 }] });
  poserLEtat(actif, 'hemorragique', 1, A, { auteur: null });
  expect(etats(actif).map((s) => offres(s, actif, 'soins').length)).toEqual([1, 0, 1]);
});

it('n’offre que l’aspersion du marin qui souffre hors de l’eau dans la partie', () => {
  const { actif, marins } = aspergeurEtMarins();
  expect(etats(actif, marins).map((s) => offres(s, actif, 'aspersion').map((o) => o.args.targetId)))
    .toEqual([['marin-1'], ['marin-2'], ['marin-1']]);
});

function aspergeurEtMarins() {
  const actif = combattantDeTest({ id: 'actif', kind: 'heros', pos: { x: 1, y: 1 }, items: [itemFromTrappingById(OUTRE, idsDeTest, undefined, undefined, A)!] });
  const marins = MARINS.map((id, i) => combattantDeTest({ id: `marin-${i + 1}`, kind: 'heros', pos: { x: 1 + i, y: 2 }, traits: [{ id }], offTerrain: true }));
  return { actif, marins };
}

it('juge l’aspersion omise comme la cible explicite du catalogue de la partie', () => {
  const { actif, marins } = aspergeurEtMarins();
  const [premierA, sousB, secondA] = etats(actif, marins);
  for (const [s, cible, refuse] of [[premierA, 'marin-1', 'marin-2'], [sousB, 'marin-2', 'marin-1'], [secondA, 'marin-1', 'marin-2']] as const) {
    const omis = refusDuGeste(s, { verbe: 'aspergerDEau', args: [] });
    expect(omis).toMatchObject({ def: { id: 'aspersion' }, args: { targetId: cible } });
    expect(refusDuGeste(s, { verbe: 'aspergerDEau', args: [cible] })).toEqual(omis);
    expect(refusDuGeste(s, { verbe: 'aspergerDEau', args: [refuse] })).toHaveProperty('refus');
  }
});

it('le sélecteur des alliés sans bouclier lit le catalogue porté par son état', () => {
  const actif = combattantDeTest({ id: 'actif', kind: 'ennemi', pos: { x: 1, y: 1 }, porteurDeFiche: FICHE_DE_TEST });
  const allie = blesseDeTest(0, { id: 'allie', kind: 'ennemi', pos: { x: 2, y: 1 }, porteurDeFiche: FICHE_DE_TEST });
  const candidats = etats(actif, [allie]).map((state) => ACTION_CANDIDATES['allies-sans-bouclier-adjacents']({
    state, active: actif, battle: state.battle, scene: state.scene, gameTime: state.gameTime,
  }));
  expect(candidats).toEqual([[allie], [], [allie]]);
});

const SORT_MEMORISE = { actionId: 'incantation', cle: `${CLE_DE_SORT}${SORT}` } as const;
const OBJET_MEMORISE = { actionId: 'usage-objet', cle: `${CLE_D_OBJET}${OBJET}` } as const;
const ACTION_MEMORISEE = { actionId: 'defensive', cle: 'defensive' } as const;

function projeterLesCases() {
  const pose = (c: Combatant, index: number, entree: EntreeBarre | null) => poserDansBarre(c, { zone: 'capacites', index }, entree);
  const combattant = combattantDeTest({ id: 'actif', kind: 'heros', spells: [SORT] });
  const actif = pose(pose(pose(pose(combattant, 0, SORT_MEMORISE), 2, OBJET_MEMORISE), 3, ACTION_MEMORISEE), 4, null);
  const avant = structuredClone(actif);
  const cases = etats(actif, [], true).map((s) => emplacementsRapides(s, actif));
  expect(actif).toEqual(avant);
  return cases;
}

it('garde à son rang le sort dont le catalogue donne le libellé et dont l’offre est fermée', () => {
  const cases = projeterLesCases().map((rangs) => rangs[0]);
  for (const [caseDeSort, lettre] of cases.map((r, i) => [r, ['A', 'B', 'A'][i]] as const)) {
    expect(caseDeSort).toMatchObject({ entree: SORT_MEMORISE, label: `Sort ${lettre}`, sort: SORT, geste: { verbe: 'incanterLeSort', args: ['actif', SORT] }, refus: expect.any(String) });
  }
});

it('garde à son rang le consommable dont le catalogue donne le libellé même sans offre', () => {
  const cases = projeterLesCases().map((rangs) => rangs[2]);
  for (const [caseDObjet, lettre] of cases.map((r, i) => [r, ['A', 'B', 'A'][i]] as const)) {
    expect(caseDObjet).toMatchObject({ entree: OBJET_MEMORISE, label: `Remède ${lettre}`, sort: null, geste: null, refus: t('rapides.plusEnMain'), armee: false });
  }
});

it('lit l’icône de l’action et distingue les rangs vides de l’action disparue du catalogue', () => {
  const [sousA, sousB, retourA] = projeterLesCases();
  expect([sousA[0]?.icon, sousB[0]?.icon, retourA[0]?.icon]).toEqual(['action/incanter', 'drapeau/focalisation', 'action/incanter']);
  expect(retourA[3]).toEqual(sousA[3]);
  expect(sousA[3]).toMatchObject({ entree: ACTION_MEMORISEE, label: 'Défensive du témoin', icon: 'drapeau/posture-defensive' });
  expect(sousB[3]).toEqual({ entree: ACTION_MEMORISEE, label: 'defensive', sort: null, icon: 'interface/interdit', geste: null, refus: t('rapides.plusEnMain'), armee: false });
  for (const cases of [sousA, sousB, retourA]) {
    expect(cases).toHaveLength(6);
    expect([cases[1], cases[4], cases[5]]).toEqual([null, null, null]);
  }
});
