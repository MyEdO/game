/** LDB 08. */
import { ECHELONS_DE_STATUT, libelleDEchelon, libelleDuStatut, type Status, type StatutCompare } from './money';
import { findTableEntry } from './tables';
import type { RangeeDe } from '../data/schemas/rangees';
import type * as reactionAuStatut from '../data/schemas/defs/personnages/reaction-au-statut';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, regleActive, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { ligneDuHeros, premierNiveau, type NiveauDeCarriere, type PorteurDeNiveaux } from '../data/schemas/catalogue/porteurs';
import type { EcartDeStatut } from '../data/schemas/grammaire/valeurs/recolte';
import { qualitesQuiServent } from './pieceDArmure';
import type { ActiveEffect, Combatant, EffectSource } from './types';
import type { IdDeRegion } from '../lib/idDeLieu';
import { valeurSansTirage } from './formule';
import { evalCondition } from './conditionsDuFlux';
import { groupMatch } from './groups';
import { auDessusDe, vaincuSansMerite } from './combatFeatures/dispatch';
import { effetsAgissants, passifsPosesSur } from './suspension';
import { passiveMods } from './trauma';
import { effectiveTalents } from './talentsPossedes';

/** Ce que lit le Statut tenu d'un personnage, bâti ou non : sa carrière, son niveau et ses entrées de Niveau prises. */
export interface PorteurDeStatut extends PorteurDeNiveaux {
  career?: string;
  careerLevel?: number;
}

/** Statut d'un personnage dont la carrière ou le niveau est introuvable dans la donnée. */
const STATUT_SANS_CARRIERE: Status = { tier: 'bronze', standing: 1 };

/** Statut TENU : celui du Niveau de sa Carrière (`niveauTenu`), ou celui de `statutSous` pour un personnage bâti qui en
 *  remplit la condition ; brique d'`actorStatus`. LDB 08 l.9 ; HEPG 44 l.211 */
export function statutTenu(c: PorteurDeStatut | Combatant, cat: Catalogue = catalogueDuProcessus()): Status {
  const sous = entreeDe('careers', c.career, cat)?.statutSous;
  if (sous && 'skills' in c && evalCondition(sous.when, { flags: {}, gameTime: 0, party: [c] }, cat)) return sous.statut;
  return niveauTenu(c, cat)?.statut ?? STATUT_SANS_CARRIERE;
}

/** L'entrée que la ligne de `c` (`ligneDuHeros`) porte à son niveau, la dernière prise de ce rang, au plus proche
 *  si elle ne l'atteint pas ou commence plus haut ; `undefined` sans Carrière connue. LDB 08 l.9 */
const niveauTenu = (c: PorteurDeStatut, cat: Catalogue): NiveauDeCarriere | undefined => {
  const levels = entreeDe('careers', c.career, cat) ? ligneDuHeros(c, c.career!, cat) : [];
  const rang = Math.max(levels[0]?.niveau ?? 1, c.careerLevel ?? 1);
  return levels.reduce<NiveauDeCarriere | undefined>((tenu, l) => (l.niveau <= rang && (!tenu || l.niveau > tenu.niveau) ? l : tenu), undefined);
};

/** Les Standings d'un Échelon. LDB 08 l.9 */
const STANDINGS_PAR_ECHELON = 5;

/** Le Statut `statut` décalé de `delta` Points de Standing ; vers le haut, sans changement d'Échelon.
 *  LDB 08 l.9, l.101 */
export function decalerLeStatut(statut: Status, delta: number): Status {
  if (delta >= 0) return { tier: statut.tier, standing: statut.standing + delta };
  let { tier, standing } = statut;
  for (let i = 0; i > delta && standing > 0; i--) {
    standing -= 1;
    const rang = ECHELONS_DE_STATUT.indexOf(tier);
    if (standing === 0 && rang > 0) {
      tier = ECHELONS_DE_STATUT[rang - 1];
      standing = STANDINGS_PAR_ECHELON;
    }
  }
  return { tier, standing };
}

type MetierIllegal = NonNullable<EntreeDuDataset<'talents'>['metierIllegal']>;

/** Les métiers illégaux que donnent les Talents de `c`, et le niveau de chacun. LDB 10 l.285 */
export const metiersIllegaux = (c: Combatant, cat: Catalogue): { metier: MetierIllegal; niveau: number }[] =>
  effectiveTalents(c, cat).flatMap((t) => { const metier = entreeDe('talents', t.talentId, cat)?.metierIllegal; return metier ? [{ metier, niveau: t.times ?? 1 }] : []; });

/** La réserve que `metier` laisse à `c` chez les siens, sous sa règle ; `undefined` pour une autre race. DPG 20 l.53 */
export const reserveChezLesSiens = (c: Pick<Combatant, 'species'>, metier: MetierIllegal, cat: Catalogue): MetierIllegal['auChoixChezLesSiens'] | undefined =>
  (regleActive(metier.auChoixChezLesSiens.rule.id, cat) && entreeDe('species', c.species, cat)?.refChar.id === metier.auChoixChezLesSiens.race.id ? metier.auChoixChezLesSiens : undefined);

/** Le public `devant` tient-il `c` pour un criminel, d'un Statut inférieur au sien ? LDB 10 l.144, l.298 ; DPG 20 l.53 */
const malVuDe = (c: Combatant, devant: readonly string[], cat: Catalogue): boolean => {
  const enEst = (groupes: readonly string[]) => groupes.some((g) => groupMatch(g, devant, cat));
  return metiersIllegaux(c, cat).some(({ metier }) => !enEst(metier.entreSoi) && !enEst(reserveChezLesSiens(c, metier, cat)?.aupresDe ?? [])
    && !effectiveTalents(c, cat).some((t) => t.talentId === metier.levePar.id));
};

/** Statut EFFECTIF : le Statut de carrière décalé de la SOMME des passifs `statusMod`, puis des Échelons perdus
 *  (`echelonMod`), jusqu'au plus bas, relevé au plus haut `plancher`. Un passif à `groupes` ne compte que devant un public
 *  `devant` (les ids de ses Groupes) qui en est ; un public qui le tient pour un criminel (`malVuDe`) lui compte un
 *  Échelon de moins, et au plus bas aucun Standing. SEUL lecteur du Statut d'un personnage. LDB 08 l.101, LDB 23 l.232 ;
 *  CRB 048 l.206 ; DPG 19 l.101 ; LDB 10 l.298 */
export function actorStatus(c: Combatant, cat: Catalogue = catalogueDuProcessus(), devant?: readonly string[]): Status {
  const mods = passiveMods(c, cat).flatMap(({ op }) => (op.op === 'statusMod' && (!op.groupes || op.groupes.some((g) => groupMatch(g, devant ?? [], cat))) ? [op] : []));
  const { tier, standing } = decalerLeStatut(statutTenu(c, cat), mods.reduce((s, op) => s + valeurSansTirage(op.amount, c, cat), 0));
  const rang = Math.max(0, ECHELONS_DE_STATUT.indexOf(tier) + effetsAgissants(c).reduce((s, e) => s + (e.echelonMod ?? 0), 0));
  const statut = mods.reduce<Status>((s, op) => statutAuMoins(s, op.plancher), { tier: ECHELONS_DE_STATUT[rang], standing });
  if (!devant || !malVuDe(c, devant, cat)) return statut;
  const vu = ECHELONS_DE_STATUT.indexOf(statut.tier) - 1;
  return vu < 0 ? { tier: statut.tier, standing: 0 } : { tier: ECHELONS_DE_STATUT[vu], standing: statut.standing };
}

/** Le Statut effectif de `c` à un Test social de la Compétence `competence` : `actorStatus`, relevé des Échelons que ses
 *  effets lui comptent à ce Test (op passive `statutAuxTests`), au plus haut, devant le public `devant`. Salzenmund 65 l.90 */
export function statutAuTest(c: Combatant, competence: string, cat: Catalogue = catalogueDuProcessus(), devant?: readonly string[]): Status {
  const { tier, standing } = actorStatus(c, cat, devant);
  const releve = passifsPosesSur(c).reduce((n, o) => (o.op === 'statutAuxTests' && o.skills.some((x) => x === competence) ? n + o.echelons : n), 0);
  return { tier: ECHELONS_DE_STATUT[Math.min(ECHELONS_DE_STATUT.length - 1, ECHELONS_DE_STATUT.indexOf(tier) + releve)], standing };
}

/** Le sens où une Activité change le Statut d'un héros. DSLF 040 l.37 */
export type SensDuStatut = 'relever' | 'rabaisser';

/** Les instances des Talents de `c` qui lui prêtent une identité (`TalentData.identite`). LDB 10 l.568 */
const talentsDIdentite = (c: Pick<Combatant, 'talents'>, cat: Catalogue) => c.talents.filter((x) => entreeDe('talents', x.talentId, cat)?.identite);

/** Les identités qu'un Talent de `c` lui prête (`TalentData.identite`), à l'interlude seulement sous `interlude` : la Carrière
 *  de sa spécialisation, au Niveau que `c` tient dans la sienne (valeur maison). LDB 10 l.568 ; CRB 021 l.574-576 */
export const identitesDuTalent = (c: Pick<Combatant, 'talents' | 'careerLevel'>, cat: Catalogue, interlude = false): NiveauDeCarriere[] =>
  talentsDIdentite(c, cat).filter((x) => !interlude || entreeDe('talents', x.talentId, cat)?.identite === 'interlude').flatMap((x) => niveauTenu({ career: x.spec, careerLevel: c.careerLevel }, cat) ?? []);

/** Les Statuts d'emprunt que `c` peut compter à un Test social dans la région de lignée `ici` : celui du métier honnête de sa
 *  Carrière (`CareerData.couverture`), ceux de ses identités établies là (op `identiteDEmprunt`), partout s'il en a le Talent, et
 *  ceux que ce Talent lui prête (`identitesDuTalent`). LDB 10 l.566-568 ; DSLF 039 l.29 ; DSLF 040 l.29 */
export function identitesDEmprunt(c: Pick<Combatant, 'activeEffects' | 'talents' | 'career' | 'careerLevel'>, ici: readonly IdDeRegion[], cat: Catalogue): Status[] {
  const partout = talentsDIdentite(c, cat).length > 0;
  const couverture = entreeDe('careers', c.career, cat)?.couverture;
  return [
    ...(couverture ? [couverture.statut] : []),
    ...identitesDuTalent(c, cat).map((n) => n.statut),
    ...effetsAgissants(c).flatMap(({ identite }) => (identite && (partout || (identite.region === undefined ? !ici.length : ici.includes(identite.region))) ? [identite.statut] : [])),
  ];
}

/** Le rang du Statut `s` sur l'échelle de tous les Standings, Échelon après Échelon (`decalerLeStatut`). LDB 08 l.9, l.101 */
const rangDeStatut = (s: Status): number => ECHELONS_DE_STATUT.indexOf(s.tier) * STANDINGS_PAR_ECHELON + s.standing;
/** Les Standings qui séparent `sien` de `vise`, plus haut ; 0 s'il ne l'est pas. DSLF 040 l.29 */
export const standingsAGravir = (sien: Status, vise: Status): number => Math.max(0, rangDeStatut(vise) - rangDeStatut(sien));

/** Source des Standings perdus aux devoirs du rang (`perdreUnStanding`). CRB 048 l.19 */
export const CHARGES_DU_POUVOIR: EffectSource = { kind: 'regle', id: 'charges-du-pouvoir' };

const standingPerdu = (e: ActiveEffect): boolean => e.source?.kind === CHARGES_DU_POUVOIR.kind && e.source.id === CHARGES_DU_POUVOIR.id;

/** Les Standings que `c` a perdus aux devoirs du rang, et qu'il n'a pas regagnés. CRB 048 l.19 */
export const standingsPerdus = (c: Pick<Combatant, 'activeEffects'>): number => (c.activeEffects ?? []).filter(standingPerdu).length;

/** `c` perd un Standing pour de bon dans son Échelon ; le perdre jusqu'à 0 le fait redescendre d'un Niveau de sa
 *  carrière, jamais sous le premier, sans PX, et la perte est soldée. Rend le Niveau d'arrivée d'une redescente, sinon `null`. Mute `c`.
 *  CRB 048 l.19-25 */
export function perdreUnStanding(c: Combatant, label: string, cat: Catalogue = catalogueDuProcessus()): number | null {
  if (statutTenu(c, cat).standing - standingsPerdus(c) - 1 > 0) {
    c.activeEffects = [...(c.activeEffects ?? []), { label, bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'statusMod', amount: -1 }], source: { ...CHARGES_DU_POUVOIR } }];
    return null;
  }
  c.activeEffects = (c.activeEffects ?? []).filter((e) => !standingPerdu(e));
  c.careerLevel = Math.max(premierNiveau(c.career ?? '', cat)?.niveau ?? 1, (c.careerLevel ?? 1) - 1);
  return c.careerLevel;
}

/** `c` regagne un des Standings perdus aux devoirs du rang, s'il en a perdu. Mute `c`. CRB 048 l.19 */
export function regagnerUnStanding(c: Combatant): boolean {
  const i = (c.activeEffects ?? []).findIndex(standingPerdu);
  if (i < 0) return false;
  c.activeEffects = c.activeEffects!.filter((_, j) => j !== i);
  return true;
}

function ecartDEchelon(actor: StatutCompare, target: StatutCompare): number {
  const ecart = ECHELONS_DE_STATUT.indexOf(actor.tier) - ECHELONS_DE_STATUT.indexOf(target.tier);
  if (!actor.auDessus === !target.auDessus) return ecart;
  return actor.auDessus ? Math.max(1, ecart) : Math.min(-1, ecart);
}

/** LDB 08 l.9-11. */
function ecartDeStatut(actor: StatutCompare, target: StatutCompare): number {
  return ecartDEchelon(actor, target) || actor.standing - target.standing;
}

/** L'écart de `de` avec `avec`, positif quand `de` est au-dessus : en Échelons (−2 à 2), ou son signe dans l'ordre des
 *  Statuts (`statut`). LDB 08 l.9-11 */
export const ecartDeStatuts = (mesure: EcartDeStatut, de: StatutCompare, avec: StatutCompare): number =>
  (mesure === 'echelon' ? ecartDEchelon(de, avec) : Math.sign(ecartDeStatut(de, avec)));

/** Les crans qui séparent un visiteur de Statut `visiteur` des gens d'un lieu d'Échelon `echelon`, dans les deux sens, et un
 *  de plus quand il lui manque leur étiquette (`sansEtiquette`). PUR. GMB 33 l.23-25, l.39-43 */
export const ecartDAccueil = (visiteur: Status, echelon: Status['tier'], sansEtiquette: boolean): number =>
  Math.abs(ecartDeStatuts('echelon', visiteur, { tier: echelon, standing: 0 })) + (sansEtiquette ? 1 : 0);

/** `vainqueur`, d'un Échelon plus haut, n'a aucun mérite à battre `vaincu` (`CombatFeature.vaincuSansMerite`). LDB 10 l.611 */
export const sansMeriteAVaincre = (vainqueur: Combatant, vaincu: Combatant, cat: Catalogue): boolean =>
  vaincuSansMerite(vaincu, cat) && ecartDeStatuts('echelon', actorStatus(vainqueur, cat), actorStatus(vaincu, cat)) > 0;

/** LDB 08 l.9-11. */
export function statusMeets(actual: Status, need: Status): boolean {
  return ecartDeStatut(actual, need) >= 0;
}

/** `propre`, ou un Échelon au-dessus de `sien` au même Standing quand il y gagne. ADE II 21 l.267 ; CRB 021 l.440 */
const unEchelonAuDessus = (propre: Status, sien: Status): Status =>
  statutAuMoins(propre, { tier: ECHELONS_DE_STATUT[Math.min(ECHELONS_DE_STATUT.length - 1, ECHELONS_DE_STATUT.indexOf(sien.tier) + 1)], standing: propre.standing });

/** Le Statut `propre` de `c` tel qu'il compte face à qui a le Statut `sien` et les Groupes `devant` : ses Talents le tiennent
 *  au-dessus, d'un Échelon ou d'un Standing au moins (`auDessusDesAutres`). CRB 021 l.440 ; LDB 10 l.824 */
export function statutFaceA(c: Combatant, sien: Status, cat: Catalogue, devant: readonly string[], propre: Status = actorStatus(c, cat, devant)): StatutCompare {
  const auDessus = auDessusDe(c, 'echelon', devant, cat);
  const releve = auDessus ? unEchelonAuDessus(propre, sien) : propre;
  return { ...(auDessusDe(c, 'statut', devant, cat) ? statutAuMoins(releve, { tier: sien.tier, standing: sien.standing + 1 }) : releve), ...(auDessus ? { auDessus } : {}) };
}

/** Le Statut que l'interlocuteur de Statut `sien` prête à `c` à un Test de `competence` (`statutFaceA`) : celui de `c` à ce Test
 *  (`statutAuTest`, devant le public `devant`), ou un Échelon au-dessus de `sien` quand un objet qui sert `c` le lui vaut et
 *  qu'il y gagne. ADE II 21 l.267 */
export function statutPourLInterlocuteur(c: Combatant, competence: string, sien: Status, cat: Catalogue = catalogueDuProcessus(), devant: readonly string[] = []): StatutCompare {
  const propre = statutAuTest(c, competence, cat, devant);
  const parObjet = c.items?.some((it) => qualitesQuiServent(c, it, cat).some(({ caps }) => caps?.echelonAuDessus?.some((s) => s === competence)));
  return statutFaceA(c, sien, cat, devant, parObjet ? unEchelonAuDessus(propre, sien) : propre);
}

/** Le plus haut de `statut` et de `plancher` : le Statut auquel se comptent des gains, ou celui qu'un public reconnaît. PUR.
 *  LDB 08 l.110 ; ADE3 06 l.40 ; Lustria 88 l.52 ; DPG 19 l.101 */
export const statutAuMoins = (statut: Status, plancher: Status | undefined): Status => (plancher && !statusMeets(statut, plancher) ? plancher : statut);

/** Le Statut qu'une source de gains fait compter ; `impose`, il se compte même sous celui du héros. LSS 41 l.9 */
export type StatutDesGains = Status & { impose?: true };

/** Le Statut auquel se comptent les gains d'un héros de Statut `sien` : `statut` s'il s'impose, sinon le plus haut des
 *  deux (`statutAuMoins`). PUR. LSS 41 l.9 */
export const statutDesGains = (sien: Status, statut: StatutDesGains | undefined): Status => (statut?.impose ? statut : statutAuMoins(sien, statut));

/** Le modificateur de DR de la rangée que donne `de` sur la table Capricieux. PUR. MSRC 52 l.21-29 */
export const drDuCapricieux = (de: number, cat: Catalogue = catalogueDuProcessus()): number =>
  findTableEntry(collectionDuCatalogue('tableauCapricieux', cat), de).dr;

type LigneDeReactionAuStatut = RangeeDe<typeof reactionAuStatut>;

/** L'issue d'un tirage de Réaction au Statut. */
export type IssueDeReaction = LigneDeReactionAuStatut['issue'];

/** L'issue de la rangée que donne `de` sur la table de Réaction au Statut. PUR. LDB 08 l.40-46 */
export const reactionAuStatutDe = (de: number, cat: Catalogue = catalogueDuProcessus()): IssueDeReaction =>
  findTableEntry(collectionDuCatalogue('reactionAuStatut', cat), de).issue;

/** Les deux Statuts face à face, par leurs Échelons, ou leurs Standings au sein d'un même Échelon. LDB 08 l.9-11 */
export function coteDesStatuts(de: StatutCompare, avec: Status): string {
  const cmp = { '1': '>', '0': '=', '-1': '<' }[String(ecartDeStatuts('statut', de, avec))]!;
  return de.tier === avec.tier
    ? `${libelleDuStatut(de)}${cmp}${avec.standing}`
    : `${libelleDEchelon(de.tier)}${cmp}${libelleDEchelon(avec.tier)}`;
}
