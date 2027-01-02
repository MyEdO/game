import { compagnieParId, membresDebout, positionDuGroupe, detentionDe } from '../compagnies';
import { lieuDuHeros } from '../worldMap';
import { demasqueLeFaux } from '../../engine/fauxEtMorts';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { possessionRequiseManquante } from '../../engine/casesDeCarriere';
import { catalogueDu } from '../../engine/catalogueDu';
import { findEffectTableById } from '../../data/schemas/catalogue/effectTables';
import { evalCondition } from '../../engine/conditionsDuFlux';
import { walkFlow } from '../../engine/flowCore';
import type { DiceSpec } from '../../engine/dice';
import { refusDAccesDuPreneur } from '../interactionsDExploration';
import { coutDesMateriaux } from '../opsDIntermede';
import type { EtatDuMarche, ModificateurDIntermede } from '../opsDIntermede';
import type { IdDeNiveauDeCarriere } from '../designations';
import { entrepriseDuHeros, sourceDuHeros, sourceInterditeDe, sourcesEnRepos, sourcesOuvertes, viseLesRevenus } from '../entreprises';
import type { IdDeSource, EtatDesEntreprises } from '../entreprises';
import { gainAjusteParLesTalents } from '../../engine/combatFeatures/dispatch';
import type { GainDeCarriere } from '../../engine/combatFeatures/dispatch';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { Combatant } from '../../engine/types';
import { actorStatus, metiersIllegaux, reserveChezLesSiens, identitesDuTalent, statutDesGains } from '../../engine/social';
import type { StatutDesGains } from '../../engine/social';
import { fromBrass, toBrass, desReunis, gainDeStatut } from '../../engine/money';
import { partDuGain } from '../../engine/activities';
import { prendLesRevenus } from '../../engine/effetsDActivite';
import type { ActivityDef } from '../../engine/equipageDEtape';
import { activitesDeLOuvrage, materiauxDeLOuvrage } from '../../engine/ouvrages';
import type { OuvrageFixe } from '../../data/schemas/grammaire/ouvrage';
import { conditionCtxDe, refusDeBourse } from '../bourseFlow';
import { garanti } from '../../lib/garanti';
import { dataLabel } from '../../data/schemas/dataLabel';
import { nomDe } from '../../engine/nom';
import { isOutOfAction } from '../../engine/poseDesEtats';
import type { EtatDInterlude } from './etat';
import { herosDe, nomDuHeros } from './etat';
import { refusAvantLesActivites, refusDeLaBete, refusDAccueil, activiteDeLEdition, refusDeLaGeole, activiteDuVerbe } from './accueil';
import { modificateursDuGenre, viseLaClasse, evenementDe, modificateursDe } from './tirage';
import { coutDeLActivite } from './offre';
import { voiesDeGain, carriereDesRevenus, voiesDeLaSource } from './voiesDuTest';
import { revenusInterditsAuLieu, interditsIci } from './periode';
import type { CiblesChoisies } from './cibles';
import type { Chantier } from './ouvrages';
import type { CompositionDActivite } from './composition';
import { refusDuMetier } from './metier';
import { optionsDuChantier } from './ouvrages';

/** Refus d'un geste qui CONSOMME `n` Activités d'interlude, au titre de l'Activité `activiteId` du catalogue : sa phase
 *  attendue, ce que son Trait laisse à une bête (`refusDeLaBete`), l'accueil du lieu (`refusDAccueil`), moins d'Activités restantes, puis, hors
 *  des Revenus eux-mêmes (`pourLesRevenus`), la dépense qui laisserait au héros moins que les Revenus que la période
 *  l'oblige à prendre (`obligationDeRevenus`). Verdict UNIQUE des gestes d'Activité et de l'écran. LDB 23 l.5 ;
 *  CRB 048 l.131 ; ADE3 09 l.31, l.55 */
export function refusDActivite(s: EtatDInterlude, heroId: string, activiteId?: string, n = 1, pourLesRevenus = false): RaisonDuRefus | null {
  const left = s.interlude?.perHero[heroId]?.left ?? 0;
  const h = herosDe(s, heroId);
  const refus = refusAvantLesActivites(s, heroId) ?? refusDeLaBete(s, h, activiteId) ?? (h && isOutOfAction(h, catalogueDu(s)) ? { motif: 'unableToAct' } : null) ?? refusDAccueil(s, heroId, activiteId) ?? (left < n ? { motif: 'noActivityLeft', qui: nomDuHeros(s, heroId) } : null);
  if (refus || pourLesRevenus) return refus;
  const obligees = obligationDeRevenus(s, heroId);
  return obligees !== undefined && left - n < obligees ? { motif: 'revenusObliges', qui: nomDuHeros(s, heroId) } : null;
}

/** Les Activités que coûtent au héros `heroId` les Revenus que la période l'oblige à prendre (`revenusObliges` ; par une
 *  Source de son Entreprise sous `parLEntreprise`), au moins cher de leurs voies, ou, sous `toutes`, chacune de celles
 *  qui lui restent ; `undefined` : rien ne l'oblige, il les a pris, ou il ne le peut pas (`refusDeRevenus`, `refusDAccesDuPreneur`). SEUL
 *  prédicat de l'obligation, lu par `refusDActivite` et par la clôture. ADE3 09 l.31, l.55 ; ADE3 11 l.29 ; LSS 41 l.9 */
export function obligationDeRevenus(s: EtatDInterlude, heroId: string): number | undefined {
  const st = s.interlude?.perHero[heroId];
  const h = herosDe(s, heroId);
  const obliges = h ? modificateursDuGenre(s, heroId, 'revenusObliges').filter((m) => viseLaClasse(m, h, catalogueDu(s))) : [];
  if (!st || !h || isOutOfAction(h, catalogueDu(s)) || !obliges.length) return undefined;
  const def = activiteDeLEdition(h, 'revenus', catalogueDu(s));
  if (refusDAccesDuPreneur(s, def, h)) return undefined;
  const parSource = obliges.some((m) => m.parLEntreprise);
  const toutes = obliges.some((m) => m.toutes);
  if (!toutes && (parSource ? (st.sourcesDeRevenus ?? []).length > 0 : st.didRevenus)) return undefined;
  const sources = sourcesOuvertes(s, heroId, sourcesDesAutres(s, heroId)).map((x) => x.id);
  const voies: (IdDeSource | undefined)[] = parSource ? sources : [undefined, ...sources];
  const couts = voies.filter((sourceId) => refusDeRevenus(s, heroId, def, { sourceId }) === null).map((id) => coutDeLActivite(s, heroId, def, { sourceId: id }));
  if (!couts.length || (toutes && st.left <= 0)) return undefined;
  return toutes ? st.left : Math.min(...couts);
}

/** Les modificateurs de Revenus de la période pour la Classe, la carrière et la Compétence de gain du héros `h`, membre de réserve compris, et
 *  pour les Revenus pris par la Source `sourceId` (`viseLesRevenus`), et leur pourcentage cumulé : chacun vise le gain de
 *  base, ils s'additionnent, sauf un gain annulé (−100) que rien ne relève. LDB 22 l.40, l.44, l.83, l.91 ; CRB 046 l.41 ;
 *  ADE3 09 l.31 ; ADE3 18 l.31 ; Salzenmund 71 l.87, l.96 */
export function revenusDeLaPeriode(s: EtatDInterlude, h: Combatant, sourceId?: IdDeSource): { effets: Extract<ModificateurDIntermede, { op: 'revenusDIntermede' }>[]; pct: number } {
  const effets = modificateursDuGenre(s, h.id, 'revenusDIntermede').filter((m) => viseLaClasse(m, h, catalogueDu(s)) && viseLesRevenus(m, sourceId) && (!m.carrieres || m.carrieres.some((c) => c === h.career))
    && (!m.skills || voiesDeGain(h, catalogueDu(s)).some((v) => m.skills!.some((c) => c === v.skill?.id)))
    && !(m.fausseMonnaie && demasqueLeFaux(h, catalogueDu(s))));
  return { effets, pct: effets.some((e) => (e.pct ?? 0) <= -100) ? -100 : effets.reduce((n, e) => n + (e.pct ?? 0), 0) };
}

/** Les modificateurs `mods` du héros `h` sans ceux des tables que tire le Flow joué avant ses Revenus
 *  (`careers.avantLesRevenus`), qui ne pèsent que sur eux. Salzenmund 71 l.69 */
export function sansLeTirageDesRevenus(mods: readonly ModificateurDIntermede[], h: Combatant, cat: Catalogue): ModificateurDIntermede[] {
  const avant = h.career && entreeDe('careers', h.career, cat)?.avantLesRevenus;
  const siennes = new Set<string | undefined>();
  if (avant) walkFlow(avant, (n) => {
    if (n.kind !== 'effet' || n.effet.type !== 'ops') return;
    for (const o of n.effet.ops) if (o.op === 'tirageCommun' && o.table) for (const r of findEffectTableById(o.table.id, cat).entries) siennes.add(r.id);
  });
  return mods.filter((m) => m.source === undefined || !siennes.has(m.source));
}

/** Le Standing que les modificateurs de la période ajoutent au calcul du gain des Revenus du héros `h` pris par la Source
 *  `sourceId`. CRB 047 l.25 */
export function standingDesRevenus(s: EtatDInterlude, h: Combatant, sourceId?: IdDeSource): number {
  return revenusDeLaPeriode(s, h, sourceId).effets.reduce((n, e) => n + (e.standing ?? 0), 0);
}

/** Ce dont un héros prend ses Revenus : le Statut `statut` quand il passe le sien, la Source `sourceId` de son Entreprise,
 *  et, de sa Carrière, le Test qui les vaut (`gain`). ADE3 06 l.40 ; CRB 021 l.169 */
export interface PriseDesRevenus { statut?: StatutDesGains; sourceId?: IdDeSource; gain?: GainDeCarriere }

/** Les gains que les métiers illégaux de `h` ajoutent à ses Revenus : la somme de son Niveau de carrière, une par niveau de
 *  Talent, sauf là où il s'en garde (`reserveChezLesSiens`). LDB 10 l.289-296 ; DPG 20 l.53 */
function gainsIllegaux(s: EtatDInterlude, h: Combatant): Pick<GainDeRevenus, 'de' | 'unite'>[] {
  const cat = catalogueDu(s);
  return metiersIllegaux(h, cat).flatMap(({ metier, niveau }) => {
    const reserve = reserveChezLesSiens(h, metier, cat);
    if (reserve && evalCondition(reserve.when, { ...conditionCtxDe(s), party: [h] }, cat)) return [];
    const { monnaie, count } = metier.revenus[Math.min(h.careerLevel ?? 1, metier.revenus.length) - 1];
    return [{ de: desReunis('fixed' in count ? { n: 0, sides: 1, plus: count.fixed } : count.roll, niveau), unite: monnaie }];
  });
}

/** Un gain de Revenus : `payoutPct` pour cent des dés `de` de pièces de `unite`, ajustés de `pct` pour cent, puis, d'un gain de Carrière
 *  (`deCarriere`), de ses Talents. LDB 08 l.110-118 ;
 *  LDB 23 l.189 ; CRB 021 l.169 */
export interface GainDeRevenus extends ReturnType<typeof gainDeStatut> { payoutPct: number; pct: number; deCarriere?: GainDeCarriere }
/** Les Revenus à prendre : le gain du Statut, s'il se tire deux fois, ceux des métiers illégaux (`gainsIllegaux`), tirés une
 *  fois, et les modificateurs de la période qui y pèsent. */
export interface RevenusAPrendre { gain: GainDeRevenus; deuxFois: boolean; illegaux: GainDeRevenus[]; effets: ReturnType<typeof revenusDeLaPeriode>['effets'] }

/** Le héros `h` tel que le juge la période, dans la Carrière `carriere` dont il prend ses Revenus. CRB 021 l.574-576 */
export const dansLaCarriere = (h: Combatant, carriere: string | undefined): Combatant => (carriere === undefined || carriere === h.career ? h : { ...h, career: carriere });

/** Les Revenus de `h` à `payoutPct` pour cent du gain de son Statut, ou du Statut `statut` quand il passe le sien
 *  (`statutDesGains`), au Standing accru par la période (`standingDesRevenus`), sous ses modificateurs (`revenusDeLaPeriode`) :
 *  ceux de l'interlude comme ceux d'une compagnie au travail (`gainDesRevenus.ts`). PUR. LDB 08 l.110-118 ; LDB 10 l.289-296 ; LDB 23 l.189 ;
 *  CRB 047 l.25 ; CRB 048 l.143-155 ; Lustria 88 l.52 ; ADE3 09 l.31 ; Salzenmund 71 l.95 */
export function revenusAPrendre(s: EtatDInterlude & Partial<EtatDesEntreprises>, h: Combatant, payoutPct: number, { statut, sourceId, gain }: PriseDesRevenus = {}): RevenusAPrendre {
  const { tier, standing } = statutDesGains(actorStatus(h, catalogueDu(s)), statut);
  const preneur = dansLaCarriere(h, gain?.carriere);
  const { effets, pct } = revenusDeLaPeriode(s, preneur, sourceId);
  const part = { payoutPct, pct };
  return {
    gain: { ...gainDeStatut(tier, standing + standingDesRevenus(s, preneur, sourceId)), ...part, ...(gain ? { deCarriere: gain } : {}) },
    deuxFois: effets.some((e) => e.meilleurDeDeux),
    illegaux: gainsIllegaux(s, h).map((g) => ({ ...g, ...part })), effets,
  };
}

/** Le dé du gain `gain` ; `undefined` pour un gain certain : celui d'un Statut Or, ou un gain nul. PUR. LDB 08 l.114-118 */
export function deDuGain({ de, payoutPct, pct }: GainDeRevenus): DiceSpec | undefined {
  return de.n > 0 && payoutPct > 0 && pct > -100 ? de : undefined;
}

/** Le gain `gain` de `h`, en sous de cuivre, au `total` de son dé (`deDuGain`), absent d'un gain certain ; d'un gain de
 *  Carrière, tel que ses Talents l'ajustent (`gainAjusteParLesTalents`). PUR. CRB 021 l.169, l.238, l.736 */
export function gainAuTotal(h: Combatant, { payoutPct, pct, deCarriere, ...gain }: GainDeRevenus, cat: Catalogue, total = 0): number {
  const brass = Math.max(0, Math.floor((toBrass(partDuGain(gain, () => total, payoutPct)) * (100 + pct)) / 100));
  return deCarriere ? gainAjusteParLesTalents(h, brass, deCarriere, cat) : brass;
}

/** Ceux qui peuvent jeter ou soutenir l'évasion `def` du détenu `heroId`, chacun une Activité à y donner : lui, et ceux du
 *  groupe engagé debout au lieu de sa geôle ; hors d'un interlude, lui, s'il tient debout, et les membres debout de sa compagnie à ce lieu. DSLF 095 l.5 */
export function evadeursPossibles(s: EtatDInterlude, heroId: string, def: ActivityDef): Combatant[] {
  const detenu = detentionDe(s, heroId);
  if (detenu && !s.interlude) {
    const auLieu = compagnieParId(s, detenu.compagnie)?.position?.lieu === detenu.lieu.lieu;
    return [...(isOutOfAction(detenu.heros, catalogueDu(s)) ? [] : [detenu.heros]), ...(auLieu ? membresDebout(s, detenu.compagnie) : [])];
  }
  const surPlace = detenu && positionDuGroupe(s)?.lieu === detenu.lieu.lieu ? s.party.filter((h) => !h.dead && s.interlude?.perHero[h.id]) : [];
  return [...(detenu ? [detenu.heros] : []), ...surPlace].filter((h) => refusDActivite(s, h.id, def.id, coutDeLActivite(s, h.id, def)) === null);
}

/** Un modificateur de la période interdit-il les Revenus, pris par l'Activité `activiteId`, à la Classe du héros, ou à celle
 *  de l'identité d'emprunt `identite` sous laquelle il les prend, hors
 *  `horsCarrieres` et `horsActivites`, ou la ville où il se tient les siens (`Combatant.revenusInterditsAux`) : la raison, ou
 *  `null`. Une portée d'Entreprise ne bloque que la Source qu'elle vise (`refusDeLaSource`). Lu par la chronique ; le geste et l'écran lisent
 *  `refusDeRevenus`. LDB 22 l.32, l.64, l.72, l.111, l.123 ; ADE3 09 l.15 ; LSS 41 l.9, l.33 ; Salzenmund 71 l.96 ;
 *  CRB 021 l.574 */
export function blocageDeRevenus(s: EtatDInterlude, heroId: string, activiteId?: string, identite?: IdDeNiveauDeCarriere): RaisonDuRefus | null {
  const h = herosDe(s, heroId);
  const preneur = h && dansLaCarriere(h, carriereDesRevenus(h, identite, catalogueDu(s)));
  const bloquant = preneur && revenusInterditsAuLieu(s, heroId).find((m) => viseLaClasse(m, preneur, catalogueDu(s)) && viseLesRevenus(m, undefined)
    && !m.horsCarrieres?.some((c) => c === preneur.career) && !m.horsActivites?.some((a) => a === activiteId));
  if (h && bloquant) return { motif: 'incomeBlocked', qui: nomDe(h), ...evenementDe(bloquant, catalogueDu(s)) };
  return h && interditsIci(s, h).length ? { motif: 'revenusInterditsIci', qui: nomDe(h) } : null;
}

/** La voie choisie des Revenus : une Source de l'Entreprise, ou une identité d'emprunt. ADE3 06 l.40 ; CRB 021 l.576 */
export type VoieDesRevenus = Pick<CiblesChoisies, 'sourceId' | 'identite'>;

/** Refus d'entreprendre les Revenus, ou l'Activité `def` qui les compte, par la voie choisie : celui de toute Activité, le blocage de l'Événement,
 *  puis, de l'Activité des Revenus (`prendLesRevenus`), la Source de revenu choisie `sourceId` (`refusDeLaSource`) ou, sans elle, une
 *  possession requise manquante (`possessionRequiseManquante`), ou aucune
 *  compétence de gain, Source ouverte (`sourcesOuvertes`) ni identité d'emprunt (`identitesDuTalent`). Leur coût est celui de `def` (`coutDeLActivite`, l'offre
 *  comprise), une Activité sans elle. Verdict UNIQUE du geste, de l'entrée et du volet. LDB 22, LDB 23 l.5 ;
 *  Lustria 88 l.49-51 ; ADE3 06 l.40 ; ADE3 09 l.47, l.119 ; DPG 20 l.25 */
export function refusDeRevenus(s: EtatDInterlude, heroId: string, def?: Pick<ActivityDef, 'id' | 'flow' | 'consultationLibre' | 'temps'>, { sourceId, identite }: VoieDesRevenus = {}): RaisonDuRefus | null {
  const h = herosDe(s, heroId);
  const refus = refusDeLaGeole(s, heroId) ?? refusDActivite(s, heroId, def?.id, def ? coutDeLActivite(s, heroId, def, { sourceId }) : 1, true) ?? blocageDeRevenus(s, heroId, def?.id, identite);
  if (refus || !h || (def && !prendLesRevenus(def))) return refus;
  if (sourceId !== undefined) return refusDeLaSource(s, h, sourceId);
  const requises = possessionRequiseManquante(h, catalogueDu(s));
  if (requises) return { motif: 'possessionRequiseManquante', qui: nomDe(h), objets: requises.map((id) => ({ id })) };
  return voiesDeGain(h, catalogueDu(s)).length || sourcesOuvertes(s, heroId, sourcesDesAutres(s, heroId)).length || identitesDuTalent(h, catalogueDu(s), true).length ? null : { motif: 'sansCompetenceDeGain', qui: nomDe(h) };
}

/** Les Sources que les autres héros ont prises cet interlude, chacune autant de fois. ADE3 06 l.40 */
const sourcesDesAutres = (s: EtatDInterlude, heroId: string): IdDeSource[] =>
  Object.entries(s.interlude?.perHero ?? {}).flatMap(([id, st]) => (id === heroId ? [] : st.sourcesDeRevenus ?? []));

/** Refus des Revenus de `h` par la Source `sourceId` : une Source que n'a pas l'Entreprise qu'il gère (`sourceDuHeros`),
 *  qu'un modificateur de la période interdit (`sourceInterditeDe`, au compte des Revenus qu'il a pris par ses Sources
 *  cet interlude), qui se repose cet interlude (`sourcesEnRepos`), dont nulle pièce n'est libre (`sourcesOuvertes`), ou
 *  sans aucune voie (`voiesDeLaSource`). ADE3 06 l.40 ; ADE3 09 l.15, l.35, l.47, l.67 ; ADE3 18 l.27 ;
 *  ADE3 19 l.25 */
function refusDeLaSource(s: EtatDInterlude, h: Combatant, sourceId: IdDeSource): RaisonDuRefus | null {
  const source = sourceDuHeros(s, h.id, sourceId);
  if (!source) return { motif: 'sourceInconnue', qui: nomDe(h) };
  const interdite = sourceInterditeDe(modificateursDe(s, h.id), sourceId, (s.interlude?.perHero[h.id]?.sourcesDeRevenus ?? []).length);
  if (interdite) return { motif: 'sourceInterdite', source: dataLabel(source.label), ...evenementDe(interdite, catalogueDu(s)) };
  if (sourcesEnRepos(s, garanti(entrepriseDuHeros(s, h.id), h.id, 'Entreprise du héros')).includes(sourceId)) return { motif: 'sourceEnRepos', source: dataLabel(source.label) };
  if (!sourcesOuvertes(s, h.id, sourcesDesAutres(s, h.id)).some((x) => x.id === sourceId)) return { motif: 'sourceSansPiece', source: dataLabel(source.label) };

  return activiteDuVerbe(h, prendLesRevenus, catalogueDu(s)) && voiesDeLaSource(h, source, catalogueDu(s)).length ? null : { motif: 'sourceSansCompetenceDeGain', qui: nomDe(h) };
}

/** Refus d'engager ou de poursuivre (`chantier`) l'ouvrage à DR fixe `o` de `def` : le Métier qu'exige son outillage
 *  (`refusDuMetier`) ; à l'engagement, son accès, hors de tout lieu ce qui se mène sur place, une option qui ne s'ouvre pas à `h`,
 *  les Activités de son premier Test
 *  (`activitesDeLOuvrage`), puis des matériaux hors de sa bourse. LSS 42 l.15-73 ; VDM 21 l.62-84 */
export function refusDeLOuvrageFixe(s: EtatDInterlude & EtatDuMarche, h: Combatant, def: ActivityDef, o: OuvrageFixe, chantier: Chantier | undefined, c: CompositionDActivite): RaisonDuRefus | null {
  const refus = o.outillage ? refusDuMetier(s, h, def, undefined) : null;
  if (refus || chantier) return refus;
  const ferme = refusDAccesDuPreneur(s, o, h);
  if (ferme) return ferme;
  if (o.surPlace && !lieuDuHeros(s, h.id)) return { motif: 'activiteDUnAutreLieu', activite: dataLabel(def.label) };
  const prises = optionsDuChantier(s, h, o, c).flatMap(({ valeurs }) => valeurs);
  const fermee = prises.flatMap((v) => refusDAccesDuPreneur(s, v, h) ?? [])[0];
  if (fermee) return fermee;
  const enPlus = activitesDeLOuvrage(prises) - 1;
  const temps = enPlus ? refusDActivite(s, h.id, def.id, coutDeLActivite(s, h.id, def) + enPlus) : null;
  const materiaux = materiauxDeLOuvrage(o, prises);
  return temps ?? (materiaux ? refusDeBourse(h, fromBrass(coutDesMateriaux(s, materiaux)), (qui, cout) => ({ motif: 'craftMaterialsKo', qui, cout })) : null);
}

/** La voie des Revenus `def` de `heroId` que juge le verdict avant leur choix : sa Carrière, sinon la première de ses
 *  identités d'emprunt (`identitesDuTalent`) ou Sources ouvertes (`sourcesOuvertes`) par laquelle ils se prennent, une
 *  offre de son Entreprise les ouvrant hors budget. ADE3 09 l.119 ; CRB 021 l.576 */
export function voieAvantLeChoix(s: EtatDInterlude, heroId: string, def: ActivityDef): VoieDesRevenus {
  const h = herosDe(s, heroId);
  const voies: VoieDesRevenus[] = [{}, ...(h ? identitesDuTalent(h, catalogueDu(s), true) : []).map((n) => ({ identite: n.id })), ...sourcesOuvertes(s, heroId, sourcesDesAutres(s, heroId)).map((x) => ({ sourceId: x.id }))];
  return voies.find((v) => refusDeRevenus(s, heroId, def, v) === null) ?? {};
}
