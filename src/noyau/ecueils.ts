/**
 * LES ÉCUEILS DU FLEUVE, rochers et eaux peu profondes : le nautonier qui les fait passer contre son prix, l'imposteur qui y
 * mène le bateau, puis le timonier qui les repère ou les évite. MSRC 31 l.13-27 ; MSRC 37 l.297-299 ; MSRC 42 l.17-25
 */
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { Applique } from '../engine/faits';
import { nomDe } from '../engine/nom';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { entreeDeRefus, entreeDeSansObjet, type EntreeDuJournal } from '../engine/journal';
import { formatMoney, fromBrass } from '../engine/money';
import { findRiverPeril, navigationFluviale, type RiverPerilDef } from '../engine/riverNavigation';
import { refusPersonneNePeutTenter, type TestDesigne } from '../engine/skills';
import { findTableEntry } from '../engine/tables';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { faitsDuMouvement, payFromGroup, refusDuMontant } from './bourseFlow';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { patchDay } from './jourDuFleuve';
import type { CascadeStepMeta } from './pendings/etape';
import { aAugmente, riverNavSkill } from './propulsionDeRiviere';
import { jouerLaRangee } from './rangeesDeTable';
import { choiceStep, displayStep, monoStep, stepDetail, worldStep } from './rollSeam';
import type { BuiltCascadeStep } from './stepBrand';
import type { GenreDEtape, PartDeTable } from './tablesPosees';
import { damageVesselHull } from './voyageEnMer/coque';

/** Un péril du fleuve que l'on heurte faute de le repérer. */
export type Ecueil = RiverPerilDef & Required<Pick<RiverPerilDef, 'onHit'>>;

export const CHANCE_DE_BRECHE = 'fleuve-chance-breche';
export const CHANCE_D_ECHOUAGE = 'fleuve-chance-echouage';
const CHANCE_D_IMPOSTEUR = 'fleuve-chance-imposteur';

/** Le Test qui repère un écueil à temps. MSRC 31 l.19 */
const PERCEPTION: TestDesigne = { skill: { id: 'perception' } };
/** Le Test qui évite un écueil vu trop tard. MSRC 31 l.19 */
export const AGILITE: TestDesigne = { characteristic: 'agilite' };

/** L'écueil que porte l'étape ou le jour `perilId`. */
const ecueilDe = (get: Get, perilId: unknown): Ecueil => {
  const peril = garanti(findRiverPeril(String(perilId ?? ''), get().catalogue), String(perilId), 'écueil du fleuve');
  return { ...peril, onHit: garanti(peril.onHit, peril.id, 'impact de l’écueil') };
};

type Suite = { applique: Applique; insert?: BuiltCascadeStep[] };
const suite = (applique: Applique, ...insert: BuiltCascadeStep[]): Suite => ({ applique, ...(insert.length ? { insert } : {}) });

/** Le timonier du jour : qui a tenu la Navigation. MSRC 31 l.19 */
export const timonierDuJour = ({ party, travelPlan }: Pick<Jeu, 'party' | 'travelPlan'>): Combatant | undefined => {
  const id = travelPlan?.river?.day?.timonier;
  return id === undefined ? undefined : party.find((h) => h.id === id);
};

/** Le bateau heurte `peril` : ses Dégâts à la coque vont à `j` ; rend les dés de la percée puis de l'échouage.
 *  MSRC 31 l.19-27 */
export function heurterLePeril(
  get: Get, set: Set, peril: Ecueil, idPrefix: string, j: EntreeDuJournal[],
): BuiltCascadeStep[] {
  const { hullDamage, holeChancePct, echouageChancePct } = peril.onHit;
  j.push(...damageVesselHull(get, set, get().travelPlan!.vehicle!, hullDamage, { label: peril.label }));
  return [
    ...(holeChancePct === undefined ? [] : [desDuMonde(`${idPrefix}-${CHANCE_DE_BRECHE}`, CHANCE_DE_BRECHE, stepDetail(dataLabel(peril.label), t('step.coquePercee')), holeChancePct)]),
    ...(echouageChancePct === undefined ? [] : [chanceDEchouage(idPrefix, peril, echouageChancePct)]),
  ];
}

/** Le d100 du monde qui dit si le péril `peril`, heurté, échoue le bateau. MSRC 31 l.23 ; SYL 09 l.138 */
export const chanceDEchouage = (idPrefix: string, peril: RiverPerilDef, cible: number): BuiltCascadeStep =>
  desDuMonde(`${idPrefix}-${CHANCE_D_ECHOUAGE}`, CHANCE_D_ECHOUAGE, stepDetail(dataLabel(peril.label), t('step.echouage')), cible);

/** Le d100 du monde qui dit si le risque `label`, de `cible` pour cent, survient. */
export const desDuMonde = (id: string, kind: GenreDEtape, label: PlayerText, cible: number, meta?: CascadeStepMeta): BuiltCascadeStep => worldStep({
  id, kind, worldOwner: true, icon: 'nautique/bois-flottant', label, cible: Math.max(0, Math.min(100, cible)),
  verdict: { reussite: t('seuil.survient'), echec: t('seuil.evite') }, ...(meta ? { meta } : {}),
});


/** Le bateau heurte l'écueil `peril` sous l'étape `id`. MSRC 31 l.21-27 */
function heurterLEcueil(get: Get, set: Set, peril: Ecueil, id: string, avant: EntreeDuJournal[] = []): Suite {
  const des = heurterLePeril(get, set, peril, id, avant);
  return suite(avant, ...des);
}

/** Ce que le nautonier demande pour la coque de la descente : 6 pistoles ou 3 CO, par la longueur du bateau. MSRC 31 l.17 */
function prixDuNautonier(get: Get): number {
  const { travelPlan, catalogue } = get();
  const coque = garanti(travelPlan?.vehicle, 'nautonier', 'bateau de la descente');
  const longueur = entreeDe('vehicles', coque.creatureId, catalogue)?.ship?.longueurM ?? 0;
  const { petitBateau, grandBateau } = navigationFluviale(catalogue).nautonier;
  return longueur <= petitBateau.longueurAuPlus ? petitBateau.sous : grandBateau.sous;
}

/** Qui répond au nautonier : le timonier du jour, sinon le premier vivant. */
const quiRepond = (s: Pick<Jeu, 'party' | 'travelPlan'>): Combatant | undefined => timonierDuJour(s) ?? s.party.find((h) => !h.dead);

/** Le timonier du jour qui a augmenté la Navigation du bateau, et passe tout écueil sans Test. MSRC 31 l.19 */
function passeurDuJour(get: Get): Combatant | undefined {
  const { travelPlan, catalogue } = get();
  const timonier = timonierDuJour(get());
  return timonier && aAugmente(timonier, riverNavSkill(travelPlan?.vehicle, catalogue), catalogue) ? timonier : undefined;
}

/** Devant l'écueil `peril`, que le timonier ne connaît pas, un nautonier propose ses services : le prendre ou passer seul.
 *  Le timonier en décide, sinon le premier vivant. MSRC 31 l.17-19 ; MSRC 37 l.297 */
export function aborderLEcueil(get: Get, set: Set, peril: Ecueil, id: string): Suite {
  const s = get();
  const decideur = quiRepond(s);
  if (!decideur || passeurDuJour(get)) return franchirLEcueil(get, set, peril, id);
  const prix = fromBrass(prixDuNautonier(get));
  const refus = refusDuMontant(s, prix);
  const offre = choiceStep({
    id: `${id}-nautonier`, kind: 'fleuveNautonier', actorId: decideur.id, icon: 'nautique/louvoyage',
    label: stepDetail(dataLabel(peril.label), t('step.nautonier')), defaultChoice: 'seul',
    options: [
      { key: 'nautonier', label: t('opt.prendreLeNautonier', { prix: formatMoney(prix) }), detail: t('fleuve.detailDuNautonier'), ...(refus ? { refus } : {}) },
      { key: 'seul', label: t('opt.passerSansNautonier'), detail: t('fleuve.detailSansNautonier') },
    ],
    meta: { perilId: peril.id },
  });
  return suite([], ...(offre ? [offre] : []));
}

/** Le timonier fait face seul à l'écueil `peril` : sa Navigation le connaît, sa Perception le repère, sinon son Agilité l'évite ; sans timonier, le bateau
 *  le heurte. MSRC 31 l.19 ; LDB 09 l.30 */
export function franchirLEcueil(get: Get, set: Set, peril: Ecueil, id: string): Suite {
  const passeur = passeurDuJour(get);
  if (passeur) return suite([entreeDeSansObjet(nomDe(passeur), { motif: 'passageConnu', peril: peril.label })]);
  const timonier = timonierDuJour(get());
  const test = timonier && (reperage(get, peril, id, timonier) ?? evitement(get, peril, id, timonier));
  return test ? suite([], test) : heurterLEcueil(get, set, peril, id, [entreeDeRefus(refusPersonneNePeutTenter(AGILITE))]);
}

/** Le Test de Perception du `timonier` devant l'écueil `peril`. MSRC 31 l.19 */
const reperage = (get: Get, peril: Ecueil, id: string, timonier: Combatant): BuiltCascadeStep | undefined => monoStep({
  id: `${id}-detect`, kind: 'fleuveDetectionDePeril', actor: timonier, icon: 'nautique/bois-flottant', label: stepDetail(dataLabel(peril.label), t('step.detection')),
  difficulty: 'intermediaire', ligne: { test: PERCEPTION },
  stake: stakeRef('voyage', 'fleuve-peril-detection', undefined, get().catalogue), meta: { perilId: peril.id },
}, get().catalogue);

/** Le Test d'Agilité du `timonier` qui n'a pas repéré l'écueil `peril`. MSRC 31 l.19 */
const evitement = (get: Get, peril: Ecueil, id: string, timonier: Combatant): BuiltCascadeStep | undefined => monoStep({
  id: `${id}-evitement`, kind: 'fleuveEvitementDEcueil', actor: timonier, icon: 'nautique/bois-flottant', label: stepDetail(dataLabel(peril.label), t('step.evitement')),
  rollLabel: t('char.agilite'), difficulty: 'intermediaire', ligne: { test: AGILITE },
  stake: stakeRef('voyage', 'fleuve-ecueil-evitement', { values: { damage: peril.onHit.hullDamage } }, get().catalogue), meta: { perilId: peril.id },
}, get().catalogue);

/** Le faux nautonier mène le bateau vers l'écueil `peril` : sa rangée de table, jouée par le timonier, sinon le premier vivant.
 *  MSRC 42 l.19-21 */
function suivreLImposteur(get: Get, set: Set, peril: Ecueil): Applique {
  patchDay(get, set, { ecueil: peril.id });
  const s = get();
  const { table, value } = navigationFluviale(s.catalogue).nautonier.imposteur;
  const rangee = findTableEntry(garanti(findEffectTableById(table.id, s.catalogue), table.id, 'table du faux nautonier').entries, value);
  const referent = quiRepond(s);
  return referent ? jouerLaRangee(get, set, rangee, s.party.filter((h) => !h.dead), { referent: referent.id }) : [];
}

/** Le bateau affronte l'écueil `perilId` derrière un faux nautonier (`imposteur`), sans lui, ou jeté dessus (`heurte`). MSRC 42 l.9-21 */
export function affronterLEcueil(get: Get, set: Set, perilId: string, abord: NonNullable<Extract<GameOp, { op: 'perilDuBateau' }>['abord']>, id: string): Suite {
  const peril = ecueilDe(get, perilId);
  if (abord === 'imposteur') return suite(suivreLImposteur(get, set, peril));
  if (abord === 'sansNautonier') return franchirLEcueil(get, set, peril, id);
  return suite([], displayStep({ id, kind: 'fleuveEcueilHeurte', icon: 'nautique/bois-flottant', label: dataLabel(peril.label), worldOwner: true, meta: { perilId: peril.id } }));
}

/** Les genres d'étape des écueils, que `noyau/riverVoyageFlow.ts` déclare avec les siens. */
export const GENRES_DES_ECUEILS = ['fleuveNautonier', CHANCE_D_IMPOSTEUR, 'fleuveDetectionDePeril', 'fleuveEvitementDEcueil', 'fleuveEcueilHeurte'] as const;

export const APPLIERS_DES_ECUEILS = {
  /** Le nautonier se prend, ou le bateau passe seul. MSRC 31 l.17-19 */
  fleuveNautonier: (get, set, step) => {
    const peril = ecueilDe(get, step.meta?.perilId);
    if (step.chosen !== 'nautonier') return franchirLEcueil(get, set, peril, step.id);
    const { chance } = navigationFluviale(get().catalogue).nautonier.imposteur;
    return { insert: [desDuMonde(`${step.id}-imposteur`, CHANCE_D_IMPOSTEUR, stepDetail(dataLabel(peril.label), t('step.nautonier')), chance, { perilId: peril.id })] };
  },
  /** Le vrai nautonier passe l'écueil et prend sa paie ; le faux joue sa rangée de table. MSRC 31 l.17-19 ; MSRC 42 l.19-21 */
  [CHANCE_D_IMPOSTEUR]: (get, set, step) => {
    const peril = ecueilDe(get, step.meta?.perilId);
    if (!step.result?.success) {
      const paye = payFromGroup(get, set, fromBrass(prixDuNautonier(get)), { motif: 'service' });
      return { applique: [...(paye ? faitsDuMouvement(get(), paye, -1, { libelle: t('step.nautonier') }) : []), entreeDeSansObjet(t('step.nautonier'), { motif: 'passageConnu', peril: peril.label })] };
    }
    return { applique: suivreLImposteur(get, set, peril) };
  },
  /** L'écueil vu trop tard s'évite encore. MSRC 31 l.19 */
  fleuveDetectionDePeril: (get, set, step) => {
    if (!step.result || step.result.success) return;
    const peril = ecueilDe(get, step.meta?.perilId);
    const timonier = get().party.find((h) => h.id === step.actorId);
    const test = timonier && evitement(get, peril, step.id, timonier);
    return test ? { insert: [test] } : heurterLEcueil(get, set, peril, step.id);
  },
  /** L'écueil ni repéré ni évité se heurte. MSRC 31 l.19-27 */
  fleuveEvitementDEcueil: (get, set, step) => {
    if (!step.result || step.result.success) return;
    return heurterLEcueil(get, set, ecueilDe(get, step.meta?.perilId), step.id);
  },
  /** Le faux nautonier jette le bateau sur l'écueil. MSRC 42 l.21 */
  fleuveEcueilHeurte: (get, set, step) => heurterLEcueil(get, set, ecueilDe(get, step.meta?.perilId), step.id),
} satisfies PartDeTable<'appliers', typeof GENRES_DES_ECUEILS>;
