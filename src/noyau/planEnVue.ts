/**
 * LE PLAN CONSEILLÉ EN VUE (MyEdO/game#5214 D2, #5601) — ce qu'un hôte montre du plan conseillé d'un héros : les étapes de
 * son niveau (`planDuNiveau`), aux dés de la graine, sous la sélection du lieu (`selectionDuLieu`), chacune à son coût en PX ; l'équipement de son
 * plan qui lui manque (`equipementManquant`), chaque objet avec ce qui le refuse au lieu où se tient sa compagnie
 * (`lignesDuLieu`) ; et le geste qui le lui fait suivre (`suivreLePlanDuHeros`). Lecteur PUR, lu par héros comme les
 * gestes d'un objet (`gestesDeLObjet`).
 */
import { tientSaBourse } from './lieutenants';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { nomDe } from '../engine/nom';
import type { Combatant } from '../engine/types';
import type { GesteDAchatDeProgression } from './progressionDuHeros';
import { refusDuChangementDeCarriere, type EtatDeChangement } from './verdictsDInterlude/carriere';
import type { Jeu } from './etat';
import type { GesteFermable } from './actionsDuNoyau';
import { budgetDeDevis, equipementManquant, planDuNiveau, type EtapeDuPlan, type ObjetDuPlan } from './monde/planDuNiveau';
import { lignesDuLieu, selectionDuLieu } from './merchantFlow';
import { type LigneDAchat } from './etalDuMarchand';
import { membreParId, placeDuHeros } from './compagnies';
import { rangDAbord, refusDeSuivreLePlan } from './delegationDuPlan';
import { refusDeFixerLaProgression, suitDOffice } from './progressionDOffice';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import { sourceDeLaGraine } from './rollSeam';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';

/** Ce qui refuse un objet au lieu : aucune échoppe ouverte du lieu ne le porte (`horsDuLieu`), ou la ligne de l'étal qui
 *  le porte le refuse (`etal`, le refus de `lignesDAchat`). */
export type RefusAuLieu = { genre: 'horsDuLieu' } | { genre: 'etal'; refus: RaisonDuRefus };

/** Une étape du plan : son genre, la Caractéristique ou la référence qu'elle achète, son nom, combien de fois, les points
 *  qu'elle ajoute (Augmentations), son coût en PX, et ce qui refuse le passage de niveau une fois le niveau courant
 *  complet et ses PX en main (`refusDuChangementDeCarriere`, `null` : rien). MSRC 61 l.177 ; CRB 048 l.72 */
export type EtapeEnVue = Exclude<EtapeDuPlan, { genre: 'objet' }> extends infer E ? E extends unknown ? Omit<E, 'geste'> & { refus: RaisonDuRefus | null } : never : never;

/** Un objet du plan qui manque au héros : sa référence, son nom, et ce qui le refuse au lieu (`null` : il s'y achète). */
export interface ObjetEnVue { ref: ObjetDuPlan['ref']; nom: string; refus: RefusAuLieu | null }

/** Le plan conseillé d'un héros : ses étapes, ses objets manquants, et le geste qui le lui fait suivre ; `dOffice` : s'il le suit d'office
 *  (`suitDOffice`) et le geste qui en change, absent quand rien n'y suit son plan d'office. */
export interface PlanEnVue { heros: string; etapes: EtapeEnVue[]; objets: ObjetEnVue[]; suivre: GesteFermable; dOffice?: GesteFermable & { suivi: boolean } }

/** Le refus au lieu de l'objet `id` parmi les lignes `lignes` : aucune ligne, `horsDuLieu` ; une ligne qui l'offre sans
 *  refus, `null` ; sinon le refus de la première. */
function refusAuLieu(lignes: readonly LigneDAchat[], id: string): RefusAuLieu | null {
  const siennes = lignes.filter((l) => l.id === id);
  if (!siennes.length) return { genre: 'horsDuLieu' };
  const refus = siennes.every((l) => l.refus !== null) ? siennes[0].refus : null;
  return refus === null ? null : { genre: 'etal', refus };
}

/** Ce qui refuserait en jeu à `c`, son niveau complet et ses PX en main, le passage que joue `geste`. */
const refusDuPassage = (s: EtatDeChangement, c: Combatant, { args: [, carriere, niveau, alternatif] }: GesteDAchatDeProgression<'changerDeCarriere'>): RaisonDuRefus | null =>
  refusDuChangementDeCarriere(s, budgetDeDevis(c), carriere, niveau, true, alternatif);

/** Le plan conseillé du membre `heroId` de l'état `s` ; `null` sans ce membre placé (`placeDuHeros`), ou sans étape ni objet à lui conseiller.
 *  Le geste se ferme sur le refus du verbe (`refusDeSuivreLePlan`), sinon quand aucun objet ne s'achète au lieu et que
 *  la première étape se refuse, son passage de niveau refusé laissant les PX en surplus à la suivante, ou que ses PX ne la paient pas (`pxDeLaPremiereEtape`) ; sans étape, sur le refus du premier objet. Qui tient sa
 *  bourse achète les siens lui-même (`tientSaBourse`). PUR. */
export function planEnVue(s: Jeu & Partial<CatalogueDeLaPartie>, heroId: string): PlanEnVue | null {
  const c = placeDuHeros(s, heroId) && membreParId(s, heroId);
  if (!c) return null;
  const cat = catalogueDu(s);
  const etat = { ...s, catalogue: cat };
  const lignes = lignesDuLieu(etat, heroId);
  const aLui = tientSaBourse(etat, c) ? { motif: 'acheteDeSaSolde' as const, qui: nomDe(c) } : null;
  const objets = equipementManquant(c, cat).map(({ ref }): ObjetEnVue => ({
    ref, nom: garanti(entreeDe('trappings', ref.id, cat), ref.id, 'objet du plan').label, refus: aLui ? { genre: 'etal', refus: aLui } : refusAuLieu(lignes, ref.id),
  }));
  const etapes = planDuNiveau(c, sourceDeLaGraine, selectionDuLieu(etat, heroId), cat, rangDAbord(s)).map(({ geste, ...e }): EtapeEnVue => ({
    ...e, refus: geste.verbe === 'changerDeCarriere' ? refusDuPassage(etat, c, geste) : null,
  }));
  if (!objets.length && !etapes.length) return null;
  const premier = objets[0]?.refus, surplus = etapes.length > 1 && etapes[0].genre === 'niveau' && (c.xp ?? 0) >= etapes[0].cout + etapes[1].cout;
  const refusDesObjets: RaisonDuRefus | null = !premier ? null : premier.genre === 'etal' ? premier.refus : { motif: 'echoppesSansObjet' };
  const refus: RaisonDuRefus | null = refusDeSuivreLePlan(s, heroId) ?? (objets.some((o) => o.refus === null) ? null
    : etapes[0] ? (surplus ? null : etapes[0].refus) ?? ((c.xp ?? 0) < etapes[0].cout ? { motif: 'pxDeLaPremiereEtape', etape: dataLabel(etapes[0].label), px: etapes[0].cout } : null)
    : refusDesObjets);
  const suivi = suitDOffice(c);
  const reglage = refusDeFixerLaProgression(s, heroId) ? {} : { dOffice: { geste: { verbe: 'fixerLaProgression' as const, args: [heroId, !suivi] as [string, boolean] }, refus: null, suivi } };
  return { heros: heroId, etapes, objets, suivre: { geste: { verbe: 'suivreLePlanDuHeros', args: [heroId] }, refus }, ...reglage };
}
