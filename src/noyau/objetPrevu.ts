/**
 * L'objet prévu d'un Talent (`objetPrevu`) : son porteur tire de ses poches un objet qu'il aurait acheté plus tôt, payé sur
 * sa bourse. Le verdict (`refusDeLObjetPrevu`) est celui de l'offre comme du geste ; l'usage se compte au registre de
 * séance (`usagesDeSeance`), puis en Points de Chance quand le Talent en demande. LDB 10 ; CRB 021 l.740
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { findTrappingEnVente, trappingsEnVente } from '../data/schemas/catalogue/objets';
import type { TrappingData } from '../data/schemas/trappings.types';
import { catalogueDu } from '../engine/catalogueDu';
import { featuresOf } from '../engine/combatFeatures/talents';
import { entreeDeFait } from '../engine/faits';
import { ecrireLeGrimoire, jetsDeLIdentite } from '../engine/grimoire';
import { peutDepenserLaChance } from '../engine/fortune';
import { recevoirLesObjets } from '../engine/items/reception';
import { contexteDeNaissanceDObjet } from '../engine/items/naissance';
import { itemFromTrappingById } from '../engine/items/gabarit';
import type { EntreeDuJournal } from '../engine/journal';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { toBrass, type Money } from '../engine/money';
import { nomDe } from '../engine/nom';
import { facteurDePrixALaNaissance } from '../engine/size';
import { varierLaReserve } from '../engine/talentEffects';
import type { Combatant } from '../engine/types';
import { prendreLUsageDeSeance, usagesDeSeancePris } from '../engine/usagesDeSeance';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { refusDeBourse, debitBourse } from './bourseFlow';
import { membreParId } from './compagnies';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { GesteAChoix } from './gestesDeLObjet';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import { prixDAchat } from './etalDuMarchand';
import { ecrireActeur } from './monde/combatants';
import { refuserGeste } from './refusVisible';
import { refusHorsDEtatDAgir } from './refusDuTour';
import type { IdDArticle, IdDeMembre } from './designations';
import type { GestesDe } from './classesDesActions';

/** Le Talent de `hero` qui porte `objetPrevu`, sa borne, et la Chance que coûte son prochain usage : 0 tant que la séance
 *  lui en laisse, `null` quand il n'en a plus. */
function prevoyanceDe(hero: Combatant, cat: Catalogue) {
  const porte = featuresOf(hero, cat).find(({ def }) => def.objetPrevu);
  const borne = porte?.def.objetPrevu;
  if (!porte || !borne) return null;
  const de = { id: porte.ctx.source.id };
  const libre = usagesDeSeancePris(hero, de) < borne.parSeance * porte.ctx.level;
  return { de, borne, chance: libre ? 0 : borne.puisChance ?? null };
}
type Prevoyance = NonNullable<ReturnType<typeof prevoyanceDe>>;

/** Le prix de `t` pour `hero`, à la version de Taille où il lui naît ; `null` sans prix. */
function prixDeLObjetPrevu(hero: Combatant, t: TrappingData, cat: Catalogue): Money | null {
  const prix = prixDAchat(t.id, facteurDePrixALaNaissance(t, hero.size, cat), cat);
  return prix && toBrass(prix) > 0 ? prix : null;
}

/** L'objet `t` tient-il dans les poches que borne `borne` : son Encombrement, sa Disponibilité, un prix ? */
const tientDansLesPoches = (hero: Combatant, t: TrappingData, { borne }: Prevoyance, cat: Catalogue): boolean =>
  typeof t.enc === 'number' && t.enc <= borne.encMax && borne.disponibilites.some((d) => d === t.availability) && prixDeLObjetPrevu(hero, t, cat) !== null;

/** Refus de tirer un objet, quel qu'il soit : sans le Talent, hors d'état d'agir (`refusHorsDEtatDAgir`), ou ses usages épuisés sans Chance qui les prolonge. */
function refusDeLaPrevoyance(hero: Combatant, p: Prevoyance | null, cat: Catalogue): RaisonDuRefus | null {
  if (!p) return { motif: 'objetPrevuSansTalent', qui: nomDe(hero) };
  const horsDEtat = refusHorsDEtatDAgir(hero, cat);
  if (horsDEtat) return horsDEtat;
  if (p.chance === 0) return null;
  return p.chance === null || !peutDepenserLaChance(hero, p.chance, cat) ? { motif: 'objetPrevuEpuise', qui: nomDe(hero) } : null;
}

/** Refus de tirer de ses poches l'objet `trappingId`, ou `null`. Verdict UNIQUE de `prendreDansSesPoches` et de son offre
 *  (`objetsPrevusEnVue`). */
export function refusDeLObjetPrevu(hero: Combatant, trappingId: string, cat: Catalogue): RaisonDuRefus | null {
  const p = prevoyanceDe(hero, cat);
  const refus = refusDeLaPrevoyance(hero, p, cat);
  if (refus || !p) return refus;
  const t = findTrappingEnVente(trappingId, cat);
  if (!t || !tientDansLesPoches(hero, t, p, cat)) return { motif: 'objetPrevuHorsDesPoches', qui: nomDe(hero), objet: refLabel('trappings', { id: trappingId }, undefined, cat) };
  return refusDeBourse(hero, garanti(prixDeLObjetPrevu(hero, t, cat), t.id, 'prix de l’objet prévu'), (qui, cout) => ({ motif: 'bourseDuHerosInsuffisante', qui, cout }));
}

/** Les objets en vente que `hero` peut tirer de ses poches, sa bourse à part ; aucun sans le Talent. */
export function objetsPrevus(hero: Combatant, cat: Catalogue): TrappingData[] {
  const p = prevoyanceDe(hero, cat);
  return p ? trappingsEnVente(cat).filter((t) => tientDansLesPoches(hero, t, p, cat)) : [];
}

/** L'offre de tirer un objet de ses poches au membre `membreId` et le Talent qui l'ouvre, `null` sans lui. PUR. */
export function objetsPrevusEnVue(s: Jeu & Partial<CatalogueDeLaPartie>, membreId: string): { talent: string; offre: GesteAChoix<TrappingData> } | null {
  const hero = membreParId(s, membreId);
  const cat = catalogueDu(s);
  const p = hero && prevoyanceDe(hero, cat);
  if (!hero || !p) return null;
  return {
    talent: p.de.id,
    offre: {
      refus: refusDeLaPrevoyance(hero, p, cat),
      choix: objetsPrevus(hero, cat).map((t) => ({ cible: t, libelle: dataLabel(t.label), geste: { verbe: 'prendreDansSesPoches', args: [membreId, t.id] }, refus: refusDeLObjetPrevu(hero, t.id, cat) })),
    },
  };
}

/** Le membre `membreId` tire de ses poches l'objet `trappingId` : sa bourse paie, son Talent compte l'usage, la Chance que
 *  coûte cet usage part, l'objet lui revient. */
function prendreDansSesPoches(get: Get, set: Set, membreId: string, trappingId: string): void {
  const etat = get();
  const cat = etat.catalogue;
  const hero = membreParId(etat, membreId);
  if (!hero) return void refuserGeste(get, set, { motif: 'horsDesPlaces' });
  const refus = refusDeLObjetPrevu(hero, trappingId, cat);
  if (refus) return void refuserGeste(get, set, refus);
  const { de, chance } = garanti(prevoyanceDe(hero, cat), membreId, 'Talent d’objet prévu');
  const prix = garanti(prixDeLObjetPrevu(hero, garanti(findTrappingEnVente(trappingId, cat), trappingId, 'objet prévu'), cat), trappingId, 'prix de l’objet prévu');
  const ne = garanti(itemFromTrappingById(trappingId, etat.forgerUnId, undefined, contexteDeNaissanceDObjet(hero, cat), cat), trappingId, 'objet prévu');
  const objet = ecrireLeGrimoire(ne, jetsDeLIdentite(ne.uid), cat);
  const source = { entite: { kind: 'talent', id: de.id } } as const;
  const paye = debitBourse(get, set, membreId, prix, { motif: 'achat', source }) ?? [];
  let dits: EntreeDuJournal[] = [];
  set((s) => ecrireActeur(s, membreId, (h) => {
    const suivant: Combatant = structuredClone(h);
    const recus: EntreeDuJournal[] = [];
    recevoirLesObjets(suivant, [structuredClone(objet)], recus, source, cat);
    prendreLUsageDeSeance(suivant, de);
    const depense = chance ? varierLaReserve(suivant, 'fortune', -chance, cat) : null;
    dits = [...(depense ? [entreeDeFait(suivant, depense)] : []), ...paye, ...recus];
    return suivant;
  }));
  get().ecrireAuJournal([
    { sorte: 'usageDeSeance', nom: nomDe(hero), source: { category: 'talents', ...de } }, ...dits,
  ]);
}

/** Les actions que `creerActionsDeLObjetPrevu` joue. */
export interface ActionsDeLObjetPrevu {
  /** Tire de ses poches un objet prévu, payé sur sa bourse, sous un Talent (`objetPrevu`). LDB 10 ; CRB 021 l.740 */
  prendreDansSesPoches: (membreId: IdDeMembre, trappingId: IdDArticle) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  prendreDansSesPoches: { classe: 'invité', qui: 'arg0' },
} as const satisfies GestesDe<ActionsDeLObjetPrevu>;

export function creerActionsDeLObjetPrevu(get: Get, set: Set) {
  return { prendreDansSesPoches: (membreId, trappingId) => prendreDansSesPoches(get, set, membreId, trappingId) } satisfies FabriqueDuNoyau;
}
