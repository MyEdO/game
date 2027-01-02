/** Le banc d’une bataille rangée : son groupe, ses Rounds et ses gestes. */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { type MassBattleState } from './chocDeBataille';
import { battleActivityById, peutTenterAction } from './massBattleFlow';
import type { MassBattleSpec } from '../engine/massBattle';
import type { Combatant } from '../engine/types';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { type CompteDeFlux, type EntreeDuJournal } from '../engine/journal';
import { etapeCourante } from './cargaison.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import type { CascadeStep } from './pendings/cascade';
import { garanti } from '../lib/garanti';
import { catalogueDeBataille } from './batailleDeMasse.testkit';

export let banc: Banc;
export const rouvrirLeBanc = (catalogue: Catalogue = catalogueDeBataille): void => { banc = ouvrirLeBanc({ catalogue }); };

export const groupeDeBataille = () => [
  combattantDeTest({
    id: 'soldat-du-banc', label: 'Soldat', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 32, 'capacite-de-tir': 25, force: 35, endurance: 37, initiative: 35,
      agilite: 34, intelligence: 33, sociabilite: 23 },
    skills: [
      { id: 'commandement', characteristic: 'sociabilite', advances: 5 },
      { id: 'corps-a-corps', spec: 'base', characteristic: 'capacite-de-combat', advances: 8 },
      { id: 'resistance', characteristic: 'endurance', advances: 5 },
    ],
  }),
  combattantDeTest({
    id: 'chasseur-du-banc', label: 'Chasseur', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 49, 'capacite-de-tir': 42, endurance: 36, initiative: 50, agilite: 44,
      intelligence: 44, sociabilite: 30 },
    skills: [
      { id: 'perception', characteristic: 'initiative', advances: 5 },
      { id: 'discretion', spec: 'rurale', characteristic: 'agilite', advances: 5 },
      { id: 'resistance', characteristic: 'endurance', advances: 5 },
    ],
  }),
];

/** Amorce une bataille avec un groupe de test et le RNG seedé. Par défaut ouvre AUSSI un
 *  interlude doté du budget d'Activités (3 par héros) : c'est le budget UNIQUE dans lequel puise la
 *  préparation de bataille (ADE II 28 l.9 / LDB 23 l.5). Ses Rounds présentent trois Scènes écrites. `interludeLeft: 0` (ou absence) simule une
 *  bataille SANS interlude (aucune préparation possible → Round 1 direct). */
export function start(
  spec: Partial<MassBattleSpec> = {},
  party = groupeDeBataille(),
  opts: { interludeLeft?: number } = {},
) {
  seedBattleRng(1234);
  const left = opts.interludeLeft ?? 3;
  const perHero = Object.fromEntries(party.map((h) => [h.id, { left, revenueBrass: 0 }]));
  banc.setState({
    party, battle: null,
    interlude: left > 0 ? { semaines: 3, phase: 'activities', perHero } as any : null,
  });
  banc.getState().amorcerLaBataille({ puissanceAlliee: 50, puissanceEnnemie: 55, plannedRounds: 3, situations: [['motivation', 'ligne-de-mire', 'compte-a-rebours']], ...spec });
}

/** `h` à `advances` Augmentations en Compétence `id` (spécialisée `spec`). */
export function aguerri(h: Combatant, id: string, advances: number, spec?: string): Combatant {
  const garde = h.skills.filter((s) => !(s.id === id && s.spec === spec));
  const characteristic = garanti(entreeDe('skills', id, banc.getState().catalogue), id, 'compétence du banc').characteristic;
  return { ...h, skills: [...garde, { id, spec, characteristic, advances }] };
}

/** Le groupe doté de Savoir (Guerre) — Compétence Avancée que la Planification exige (LDB 09 l.30), à `advances`
 *  Augmentations chacun. */
export function partyWithWarLore(party = groupeDeBataille(), advances = 5): Combatant[] {
  return party.map((h) => aguerri(h, 'savoir', advances, 'guerre'));
}

/** Budget d'Activités d'interlude restant d'un héros. */
export const leftOf = (heroId: string) => banc.getState().interlude?.perHero[heroId]?.left ?? 0;

/** L'étape de bataille que la cascade tient ouverte, `null` sans cascade. */
export const etape = (): CascadeStep | null => (banc.getState().pendingCascade ? etapeCourante(banc.getState) : null);

/** Joue l'étape courante, son dé posé à `de` (« Dés fixés ») : un Test, une table ou un dé nu. */
export const jeter = (de: number): void => { avanceEtapeCascade(banc.getState, () => de); };

/** Le d100 qui tire le DR `dr` sur la plus basse des cibles de l'étape courante, seconde lecture d'un Test combiné
 *  comprise : le DR est l'écart des dizaines du dé à la cible. LDB 12 l.149 */
function deAuDR(dr: number): number {
  const e = etapeCourante(banc.getState);
  const cible = Math.min(garanti(e.target, e.id, 'cible de l’étape'), e.second?.target ?? Infinity);
  const de = cible - 10 * dr;
  expect(de, `un d100 entre 1 et 95 tire DR ${dr} sous la cible ${cible}`).toBeGreaterThanOrEqual(1);
  expect(de).toBeLessThanOrEqual(95);
  return de;
}

/** Jette l'étape courante au DR `dr` (`deAuDR`), puis la valide. */
export const jeterAuDR = (dr: number): void => jeter(deAuDR(dr));

export const mbState = (): MassBattleState => banc.getState().massBattle!;

/** Joue le Test spectaculaire de Puissance du Round, l'armée alliée au d100 `deAllie`, l'ennemie au d100 `deEnnemi`. */
export const choquer = (deAllie = 50, deEnnemi = 50): void => {
  banc.getState().fenetreChoisir('batailleDeMasse', 'engager', true);
  jeter(deAllie);
  jeter(deEnnemi);
};

/** Quitte le Rassemblement du dernier Round pour l'issue de la bataille. */
export const finir = (): void => { banc.getState().fenetreValider('batailleDeMasse'); };

/** L'entrée du compte `compte`, la Scène ou l'Activité `id` par sa donnée, et les seules entrées `compte` d'un relevé. */
export const C = (compte: CompteDeFlux): EntreeDuJournal => ({ sorte: 'compte', compte });
export const A = (id: string) => ({ category: 'activities', id }) as const;
export const comptes = (entrees: readonly EntreeDuJournal[]) => entrees.filter((e) => e.sorte === 'compte');

/** La préparation close, la bataille engage son Round 1 sur son écran, comme la clôture de l'interlude l'engage. */
export const auRound = () => {
  banc.getState().engagerLaBataille();
  banc.setState({ screen: 'massBattle' });
};
/** Poste chaque PJ `heroIds` au poste `posteId` (`batailleDeMasse.ajouterAuPoste`). */
export const poster = (posteId: string, ...heroIds: string[]) => {
  for (const h of heroIds) banc.getState().fenetreChoisir('batailleDeMasse', 'ajouterAuPoste', posteId, h);
};
/** Poste `heroIds` (défaut : le premier PJ) à la Scène `sceneId`, puis l'engage. */
export const engager = (sceneId: string, ...heroIds: string[]) => {
  poster(sceneId, ...(heroIds.length ? heroIds : [banc.getState().party[0].id]));
  banc.getState().fenetreChoisir('batailleDeMasse', 'scene', sceneId);
};

/** Le premier héros du groupe qui peut tenter la préparation `id` (`peutTenterAction`), à défaut le premier. */
export const meneurCapable = (id: string): string => {
  const { catalogue, party } = banc.getState();
  const def = battleActivityById(id, catalogue)!;
  return (party.find((h) => peutTenterAction(h, def, catalogue)) ?? party[0]).id;
};
/** Ouvre la préparation `id` MENÉE par `heroId`, par défaut `meneurCapable(id)`. */
export const prep = (id: string, heroId = meneurCapable(id)) => banc.getState().menerLActionDeBataille(heroId, id);
/** Le refus du dernier geste, dit à l’écran (`refuserGeste`). */
export const derniereLigne = () => banc.getState().refus?.raison;
