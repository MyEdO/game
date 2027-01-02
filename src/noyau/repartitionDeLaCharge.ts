/**
 * LA CHARGE D'UNE BANDE (MyEdO/game#7875) : ce qu'un membre a dans son sac sans que ce soit à lui (`butinDuSac`), et le partage qui soulage
 * les trop chargés (`repartirLaCharge`) par les dons du joueur (`transmettreLObjet`). Un homme de main ne reçoit que ce qui se
 * reprend à lui (`refusDEquiperLHomme`, `refusDePrendreALHomme`). LDB 61 l.5, l.35-40 ; CRB 085 l.38-43 ; CRB 101 l.17
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { estIncessible } from '../engine/gages';
import { BANDAGES } from '../engine/healing';
import { encombrementPorte, maxEncumbrance, totalEncumbrance } from '../engine/items/charge';
import { isRation } from '../engine/items/inventaire';
import { refusDOter } from '../engine/items/mecanisme';
import { entreeDeGeste } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { nomDe } from '../engine/nom';
import type { Combatant, ItemInstance } from '../engine/types';
import { isHeld } from '../engine/weaponLoad';
import { effectifDeLaCompagnie } from './compagnies';
import type { Jeu } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import { refusDEquiperLHomme, refusDePrendreALHomme } from './lieutenants';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import { possessionsDuPlan } from './monde/planDuNiveau';
import { refusDePoser } from './objetsAuSol';
import type { DonDeSac } from './partageDesSacs';
import { transmettreLObjet } from './progressionDuHeros';
import { refuserGeste } from './refusVisible';
import { refusDInventaire } from './verrousDeFiche';
import type { GestesDe } from './classesDesActions';

type EnJeu = Jeu & Partial<CatalogueDeLaPartie>;

/** Ce que `h` porte au-delà de sa limite, 0 en deçà. LDB 61 l.5 */
export const surchargeDe = (h: Combatant, cat: Catalogue): number => Math.max(0, totalEncumbrance(h, cat) - maxEncumbrance(h, cat));

/** Ce que `h` a dans son sac et qui peut le quitter : ni ce qu'il porte, tient ou garde dans une panoplie, ni son argent, ses munitions,
 *  un contenant plein et ce qu'il contient, ni ce que son plan attend (`possessionsDuPlan`), ni ce qu'on ne lui prend pas. */
export function amovibles(s: EnJeu, h: Combatant): ItemInstance[] {
  const cat = catalogueDu(s), items = h.items ?? [];
  const duPlan = possessionsDuPlan(h, cat);
  const enPanoplie = new Set((h.loadouts ?? []).flatMap((lo) => [lo.main, lo.secondaire]));
  return items.filter((i) => !isHeld(h, i) && !enPanoplie.has(i.uid) && !i.money && i.kind !== 'ammo' && !i.inside && !i.horsDuMonde && !i.conjured
    && !items.some((x) => x.inside === i.uid) && !duPlan.has(i) && !refusDOter(i, cat) && !estIncessible(h, i, cat) && !refusDePrendreALHomme(s, h, [i]));
}

/** Le butin que `h` a dans son sac et qui se pose au sol (`amovibles`, `refusDePoser`), ses Rations et ses Bandages laissés. PUR. */
export const butinDuSac = (s: EnJeu, h: Combatant): ItemInstance[] =>
  amovibles(s, h).filter((i) => !isRation(i, catalogueDu(s)) && i.trappingId !== BANDAGES && !refusDePoser(s, i.uid));

/** Les dons qui ramènent chacun de `membres` à sa limite sans qu'aucun ne dépasse la sienne : de ce que `cede` rend de lui, l'objet le
 *  plus léger qui y suffit, sinon le plus lourd, à qui garde le plus de place et le `recoit`. PUR. LDB 61 l.5 */
export function donsDesTropCharges(membres: readonly Combatant[], cat: Catalogue, cede: (h: Combatant) => readonly ItemInstance[], recoit: (h: Combatant, it: ItemInstance) => boolean = () => true): DonDeSac[] {
  const place = new Map(membres.map((h) => [h, maxEncumbrance(h, cat) - totalEncumbrance(h, cat)]));
  const dons: DonDeSac[] = [];
  for (const h of membres) {
    let reste = place.get(h)! < 0 ? cede(h).filter((it) => encombrementPorte(it, h, cat) > 0) : [];
    while (place.get(h)! < 0) {
      const offres = reste.flatMap((it) => {
        const [vers] = membres.filter((x) => x !== h && encombrementPorte(it, x, cat) <= place.get(x)! && recoit(x, it)).sort((a, b) => place.get(b)! - place.get(a)!);
        return vers ? [{ it, vers, enc: encombrementPorte(it, h, cat) }] : [];
      });
      const suffisent = offres.filter(({ enc }) => enc >= -place.get(h)!);
      const [don] = suffisent.length ? suffisent.sort((a, b) => a.enc - b.enc) : offres.sort((a, b) => b.enc - a.enc);
      if (!don) break;
      dons.push({ uid: don.it.uid, vers: don.vers.id });
      place.set(h, place.get(h)! + don.enc).set(don.vers, place.get(don.vers)! - encombrementPorte(don.it, don.vers, cat));
      reste = reste.filter((it) => it !== don.it);
    }
  }
  return dons;
}

const membresDuGroupe = (s: EnJeu): Combatant[] => effectifDeLaCompagnie(s, s.compagnieDuGroupe).filter((h) => !h.dead);

/** Les dons entre les membres du groupe qui soulagent les trop chargés (`donsDesTropCharges`). PUR. */
const repartition = (s: EnJeu): DonDeSac[] => donsDesTropCharges(membresDuGroupe(s), catalogueDu(s), (h) => amovibles(s, h),
  (h, it) => !(refusDEquiperLHomme(s, h, [it]) ?? refusDePrendreALHomme(s, h, [it])));

/** Ce qui empêche le groupe de répartir sa charge ; `null` : rien. PUR. */
export function refusDeRepartir(s: EnJeu): RaisonDuRefus | null {
  const verrou = refusDInventaire(s);
  if (verrou) return verrou;
  if (!membresDuGroupe(s).some((h) => surchargeDe(h, catalogueDu(s)))) return { motif: 'personneTropCharge' };
  return repartition(s).length ? null : { motif: 'chargeSansPreneur' };
}

/** Répartit la charge du groupe (`repartition`), don après don (`transmettreLObjet`), et dit qui déborde encore. */
function repartirLaCharge(get: Get, set: SetFn): void {
  const refus = refusDeRepartir(get());
  if (refus) return void refuserGeste(get, set, refus);
  const dons = repartition(get());
  for (const { uid, vers } of dons) transmettreLObjet(get, set, uid, vers);
  get().ecrireAuJournal([entreeDeGeste(null, { verbe: 'repartir', objets: dons.length, restent: membresDuGroupe(get()).flatMap((h) => {
    const de = surchargeDe(h, get().catalogue);
    return de ? [{ qui: nomDe(h), de }] : [];
  }) })]);
}

/** Les actions que `creerActionsDeLaCharge` joue. */
export interface ActionsDeLaCharge {
  /** Passe le butin des membres trop chargés du groupe à ceux qui ont de la place (`repartitionDeLaCharge.ts`). LDB 61 l.5 */
  repartirLaCharge: () => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  repartirLaCharge: { classe: 'monde', sujets: [] },
} as const satisfies GestesDe<ActionsDeLaCharge>;

/** Les corps des verbes de la charge du groupe. */
export const creerActionsDeLaCharge = (get: Get, set: SetFn) => ({ repartirLaCharge: () => repartirLaCharge(get, set) }) satisfies FabriqueDuNoyau;
