import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { libelleEffet } from '../../data/schemas/defs-scenes/effets';
import type { Effect } from '../../data/schemas/defs-scenes/effets';
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { Get, PatchDeFlux, Set as SetFn } from '../flowTypes';
import { tableTotale } from '../../lib/tableTotale';
import type { LootGear } from '../pendings/butin';
import type { Perte, PertesDuMembre } from '../pendings/echeances';
import type { Combatant, ItemInstance } from '../../engine/types';
import { estOpDeLaBourseDuGroupe } from '../../engine/famillesDOps';
import { entreeDeFait, faitDePossession, objetPossede, sourceDuLot } from '../../engine/faits';
import { catalogueDu } from '../../engine/catalogueDu';
import { ecrireLeGrimoire, jetsDeLIdentite } from '../../engine/grimoire';
import type { FabriqueDId } from '../../engine/fabriqueDId';
import { contexteDeNaissanceDObjet } from '../../engine/items/naissance';
import { itemFromGive, giveTrappingLabel, itemLabel } from '../../engine/items/don';
import { avecObjet } from '../../engine/items/reception';
import { quitterSonPorteur } from '../../engine/items/charge';
import { unitesDeLObjet } from '../../engine/items/inventaire';
import { kindOf } from '../../engine/items/gabarit';
import type { TrappingResolver } from '../../data/schemas/trappings.types';
import type { IdDeCompagnie, IdDeLigneDeButin } from '../designations';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { etatDeLaRecolte } from '../../engine/harvest';
import { harvestProfileFor } from '../recolteDeLaCreature';
import { qualitesSues, resteAApprendre } from '../../engine/items/connaissance';
import { chatierLeProfanateur } from '../../engine/fauxEtMorts';
import { BOURSE_TRAPPING_ID } from '../../engine/bourse';
import { toBrass, formatMoney, fromBrass } from '../../engine/money';
import { porteursDeLaCotisation, faitsDuMouvement, mouvementDeLaBourseDuGroupe } from '../bourseFlow';
import { verrousDe, verrousMis } from '../monde/scene';
import { flowEffects } from '../../engine/flowCore';
import { isOutOfAction, hasCondition, COND } from '../../engine/conditions';
import type { Camp } from '../../engine/relations';
import { ecrireLesPorteurs, lotDeLObjet, patchDuTransfert } from '../monde/carrier';
import { garanti } from '../../lib/garanti';
import { jsonCanonique } from '../../lib/jsonCanonique.mjs';
import { t } from '../../i18n';
import { dataLabel } from '../../data/schemas/dataLabel';
import { actionsAuthorees, cleFeuilleRamassee, objetDuSol } from '../monde/usable';
import type { Drapeaux } from '../monde/usable';
import type { Scene, SceneEntity } from '../monde/scene';
import { compagnieDeLaPlace, membreParId, placeDuHeros } from '../compagnies';
import { estHommeDeMain } from '../lieutenants';
import type { LotAPrendre } from '../lieutenants';
import { entreeDeConsequencePerdue, entreeDeNarration } from '../../engine/journal';
import type { RaisonDuRefus } from '../../engine/journal';
import { jouerLaDepouille } from '../triggeredEffects';
import { choisirHeros, makeEffectEnv } from './environnement';
import type { EffectEnv } from './environnement';

/** Feuille `ops` qui ne fait que mouvoir la bourse du groupe d'un montant littéral (op `money` à `groupe`) : la feuille
 *  donneuse d'argent, ramassable comme un objet. */
const estFeuilleDArgent = (e: Effect): boolean =>
  e.type === 'ops' && e.ops.length > 0 && e.ops.every((o) => estOpDeLaBourseDuGroupe(o) && typeof o.montant.brass === 'number');

/** Le don que porte la feuille `e` : ses unités (`count`) sont celles de l'objet qui en naît (`ItemInstance.qty`), sa
 *  spécialisation celle de l'objet, ou le sujet de la carte (`sujetDeCarteSchema`). EDOC 053 l.37 */
const donDeLEffet = ({ sujet, ...e }: Extract<Effect, { type: 'giveTrapping' }>) => ({
  ...e, qty: e.count, ...(e.objet && sujet && { objet: { ...e.objet, spec: ('region' in sujet ? sujet.region : sujet.route).id } }),
});

/** Items ramassables d'un décor : l'objet posé au sol qu'il montre (`objetDuSol`, clé = son uid), puis un par feuille
 *  `effet` « donneuse » de CHAQUE action authorée encore jouable (`actionsAuthorees`). `key` =
 *  `<actionId>:eff:<index dans flowEffects(action.flow)>` — elle porte l'action, parce que le ramassage épuise UNE
 *  action, pas un décor. Aucun d'un décor que ses verrous tiennent fermé. `lot` : ce qu'on y prend (`refusDEquiperLHomme`). Effets non-objet & branches (test) ignorés. */
export function entityPickables(
  scene: Pick<Scene, 'flags'> | null, ent: SceneEntity, flags: Drapeaux, objetDe: TrappingResolver, objetsAuSol: Jeu['objetsAuSol'],
  cat: Catalogue = catalogueDuProcessus(),
): { key: string; label: string; lot: LotAPrendre }[] {
  if (scene && verrousMis(scene, verrousDe(ent)).length) return [];
  const out: ReturnType<typeof entityPickables> = objetDuSol(ent, objetsAuSol, cat).map((o) => ({ ...o, lot: objetsAuSol[ent.id] }));
  for (const a of actionsAuthorees(ent, flags))
    flowEffects(a.flow).forEach((e, i) => {
      if (flags[cleFeuilleRamassee(ent.id, a.id, i)]) return; // déjà pris, un objet à la fois
      if (e.type === 'giveTrapping') out.push({ key: `${a.id}:eff:${i}`, label: giveTrappingLabel(donDeLEffet(e), objetDe, cat), lot: [e.objet && objetDe(e.objet.id)].flatMap((fiche) => (fiche ? [{ kind: kindOf(fiche.categorie) }] : [])) });
      else if (estFeuilleDArgent(e)) out.push({ key: `${a.id}:eff:${i}`, label: t('ecran.argent'), lot: [] });
    });
  return out;
}

/** Sépare d'un lot d'Effets les giveTrapping ATTRIBUABLES (sans heroId) → lignes de butin
 *  « qui l'emporte ? ». Brique partagée écran de victoire / fenêtre de loot. Un giveTrapping
 *  AVEC heroId est un don d'auteur ciblé : il reste dans `rest` et s'applique directement. */
export function gearFromEffects(
  effects: Effect[], objetDe: TrappingResolver, idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus(),
): { gear: LigneDeDon[]; rest: Effect[] } {
  const gear: LigneDeDon[] = [];
  const rest: Effect[] = [];
  for (const e of effects) {
    if (e.type === 'giveTrapping' && !e.heroId) gear.push({ uid: idNeuf('it'), label: giveTrappingLabel(donDeLEffet(e), objetDe, cat), effect: e });
    else rest.push(e);
  }
  return { gear, rest };
}

/** Une ligne de butin qui donne un objet neuf (`gearFromEffects`). */
type LigneDeDon = Extract<LootGear, { effect: object }>;

/** Ceux de `combattants` qui laissent leurs possessions au vainqueur : chaque combattant des camps `vaincus` hors de combat sans
 *  `exitReason` et hors des `rentres`, qui survivent et regagnent leur compagnie. #5201 § 7 ; MyEdO/game#7875 */
export const vaincusADepouiller = (combattants: readonly Combatant[], vaincus: readonly Camp[], rentres: ReadonlySet<string>, cat: Catalogue): Combatant[] =>
  combattants.filter((c) => vaincus.includes(c.camp) && !c.exitReason && !rentres.has(c.id) && isOutOfAction(c, cat));

/** Les lignes de butin des possessions de `vaincus` : un lot (`lotDeLObjet`) par objet qu'aucun de ses contenants ne tient, que la
 *  ligne `transfert` fige, l'armure faite pour son porteur (`quitterSonPorteur`) ; leur Bourse va à `verserLesBourses`. Sous `repris`,
 *  les seuls objets qui viennent d'un de ces combattants (`ItemInstance.provenance`).
 *  #5201 § 7 ; ADE3 22 l.11 ; MyEdO/game#7875 ; MyEdO/game#5042 */
export function butinDesVaincus(vaincus: readonly Combatant[], idNeuf: FabriqueDId, cat: Catalogue, repris?: ReadonlySet<string>): LootGear[] {
  return vaincus.flatMap((c) => {
    const items = (c.items ?? []).filter((i) => i.trappingId !== BOURSE_TRAPPING_ID && (!repris || (i.provenance !== undefined && repris.has(i.provenance))));
    const uids = new Set(items.map((i) => i.uid));
    return items.filter((i) => !i.inside || !uids.has(i.inside)).map((objet) => ({
      uid: idNeuf('it'), label: itemLabel(objet, cat),
      transfert: { porteur: c.id, lot: lotDeLObjet(items, objet.uid).map((i) => quitterSonPorteur(i, c, cat)) },
    }));
  });
}

/** Vide les Bourses de `vaincus` dans celles de la compagnie `compagnie` (`mouvementDeLaBourseDuGroupe`), moins les centièmes `equipage`
 *  que l'équipage embauché y prend, le journal les dit, et rend la somme versée, en sous de cuivre. DPG 34 l.313 ; MDG 77 l.9 ;
 *  MyEdO/game#7875 */
export function verserLesBourses(get: Get, set: SetFn, vaincus: readonly Combatant[], compagnie: IdDeCompagnie, equipage = 0): number {
  const sommes = new Map(vaincus.map((c) => [c.id, (c.items ?? []).reduce((n, i) => n + (i.money ? toBrass(i.money) : 0), 0)]));
  const total = [...sommes.values()].reduce((n, x) => n + x, 0);
  if (!total) return 0;
  const vider = (items: ItemInstance[]) => items.map((i) => (i.money ? { ...i, money: fromBrass(0) } : i));
  const vides = [...sommes].filter(([, x]) => x).map(([id]) => id);
  set(ecrireLesPorteurs(get(), tableTotale(vides, () => vider), get().catalogue));
  const source = { libelle: t('fenetre.butin') };
  const pris = tableTotale(vides.filter((id) => membreParId(get(), id)), (id) => fromBrass(sommes.get(id)!));
  const [preneur] = porteursDeLaCotisation(get(), { compagnie }).filter((h) => !h.dead);
  const part = Math.round(total * equipage / 100);
  const verses = mouvementDeLaBourseDuGroupe(get, set, total - part, { compagnie });
  get().ecrireAuJournal([...faitsDuMouvement(get(), pris, -1, source), ...faitsDuMouvement(get(), verses, 1, source), ...(preneur ? chatierLeProfanateur(garanti(membreParId(get(), preneur.id), preneur.id, 'membre de la bande'), get().catalogue) : []), ...(part ? [entreeDeNarration(t('sv.partsDuButin', { montant: formatMoney(fromBrass(part)) }))] : [])]);
  return total - part;
}

/** Les objets de la ligne de butin `g`, celui qu'elle nomme en tête, tels qu'un sac les reçoit. PUR. */
export const objetsDeLaLigne = (s: Pick<Jeu, 'campaignNarratif'> & CatalogueDeLaPartie, g: LootGear): ItemInstance[] => {
  const [tete, ...contenu] = g.transfert ? g.transfert.lot : [objetDuDon(s, g.effect, () => g.uid, undefined)];
  return [{ ...tete, equipped: false, inside: undefined }, ...contenu];
};

/** La ligne `g`, dont le groupe apprend de l'objet ce qu'`apprendre` en écrit : l'Effet garde ce qui reste tu. LDB 59 l.41 ; LDB 10 l.334 */
export function ligneApprise(s: Pick<Jeu, 'campaignNarratif'> & CatalogueDeLaPartie, g: LigneDeDon, apprendre: (it: ItemInstance) => void): LigneDeDon {
  const [objet] = objetsDeLaLigne(s, g);
  apprendre(objet);
  const { identified: _identifie, qualitesSues: _sues, ...reste } = g.effect;
  const effect = objet.identified === false ? { ...reste, identified: false as const, qualitesSues: qualitesSues(objet).map(({ id }) => id) } : reste;
  return { ...g, effect, label: giveTrappingLabel(donDeLEffet(effect), objetDuNarratif(s.campaignNarratif, catalogueDu(s)), catalogueDu(s)) };
}

/** Les lignes de `lignes` groupées par objet pareil à l'œil : même nom, mêmes qualités, ni contenu ni rien qui reste à apprendre. PUR.
 *  MyEdO/game#7875 */
export function lignesPareilles(lignes: readonly LootGear[]): LootGear[][] {
  const groupes = new Map<string, LootGear[]>();
  for (const g of lignes) {
    const qualites = (g.transfert ? g.transfert.lot[0].qualities : g.effect.qualities) ?? [];
    const cle = resteAApprendre(g.transfert ? g.transfert.lot[0] : g.effect) || (g.transfert && g.transfert.lot.length > 1) ? g.uid : jsonCanonique([g.label, g.transfert?.lot[0].qty ?? g.effect?.count ?? 1, qualites]);
    groupes.set(cle, [...(groupes.get(cle) ?? []), g]);
  }
  return [...groupes.values()];
}

/** Ce que portaient les héros avant la réécriture de fin de combat (`finalizeBattle`), par id : s'ils étaient déjà morts, le nombre de leurs
 *  critiques subis, les `uid` de leurs séquelles. */
export type AvantLesPertes = ReadonlyMap<string, { mort: boolean; critiques: number; sequelles: ReadonlySet<string> }>;

/** L'instantané `AvantLesPertes` des héros `heros`. */
export const avantLesPertes = (heros: readonly Combatant[]): AvantLesPertes =>
  new Map(heros.map((h) => [h.id, { mort: !!h.dead, critiques: h.critEntriesSuffered?.length ?? 0, sequelles: new Set((h.traumas ?? []).map((t) => t.uid)) }]));

/** Les pertes du combat des héros réécrits `heros` (`PertesDuMembre`), depuis leur instantané `avant` et leurs
 *  combattants de la bataille `combattants` : la tranche neuve de `critEntriesSuffered`, répétitions comprises, et les
 *  séquelles de fiche (`traumaId`) dont l'`uid` est neuf : une séquelle sans fiche suit son critique, déjà compté
 *  (`stampCriticalEscalation`). Un héros sans perte n'a pas d'entrée, ni celui d'un autre camp que `camp`, `groupe` pour
 *  un héros hors de la bataille. #5742, #7160 */
export function pertesDuCombat(avant: AvantLesPertes, heros: readonly Combatant[], combattants: readonly Combatant[], camp: Exclude<Camp, 'neutre'>, cat: Catalogue): PertesDuMembre[] {
  return heros.flatMap((h) => {
    const c = combattants.find((x) => x.id === h.id);
    if ((c?.camp ?? 'groupe') !== camp) return [];
    const deja = avant.get(h.id);
    const pertes: Perte[] = [
      ...(h.dead && !deja?.mort ? [{ genre: 'mort' } as const] : []),
      ...(c?.exitReason ? [{ genre: 'sortie', raison: c.exitReason } as const] : []),
      ...(c && !h.dead && !c.exitReason && hasCondition(c, COND.inconscient, cat) ? [{ genre: 'horsDeCombat' } as const] : []),
      ...(h.critEntriesSuffered ?? []).slice(deja?.critiques ?? 0).map((critId) => ({ genre: 'critique', critId }) as const),
      ...(h.traumas ?? []).flatMap((t) => (t.traumaId && !deja?.sequelles.has(t.uid) ? [{ genre: 'sequelle', traumaId: t.traumaId } as const] : [])),
    ];
    return pertes.length ? [{ heroId: h.id, pertes }] : [];
  });
}

/** Qui reçoit une ligne de butin destinée à `destinataire`, à défaut au premier du groupe (`choisirHeros`) : lui, ou, pour un homme de
 *  main (`estHommeDeMain`), le premier porteur de sa compagnie. MyEdO/game#7875 */
function receveurDuButin(s: Jeu & CatalogueDeLaPartie, destinataire: string | undefined): Combatant | null {
  const voulu = choisirHeros(s, undefined, destinataire);
  const place = voulu && estHommeDeMain(s, voulu) ? placeDuHeros(s, voulu.id) : undefined;
  const [porteur] = place ? porteursDeLaCotisation(s, { compagnie: compagnieDeLaPlace(s, place) }).filter((h) => !h.dead) : [];
  return porteur ?? voulu;
}

/** Livre chaque ligne de `lignes` à son destinataire (`destinataires`, par `uid` de ligne, `receveurDuButin`), dans l'ordre des
 *  lignes ; sans lui, un don va au premier du groupe, et une dépouille reste sur place. Une ligne `transfert` change son lot de porteur par le cœur de
 *  `transmettreLObjet` (`patchDuTransfert`), son porteur écrit s'il est encore en jeu ; une
 *  ligne `effect` donne son objet (`remettreLeDon`) ; le journal les dit de `titre`. Dépouiller un mort est une profanation (`chatierLeProfanateur`),
 *  et ce qui garde son corps, parmi les `corps` du combat, prend le premier qui y puise (`jouerLaDepouille`). */
export function livrerLeButin(get: Get, set: SetFn, lignes: readonly LootGear[], destinataires: Readonly<Record<string, string>> = {}, corps: readonly Combatant[] = [], titre: string = t('fenetre.butin')): void {
  const pilles = new Set<string>();
  const parReceveur = new Map<string, { receveur: Combatant; transferts: NonNullable<LootGear['transfert']>[] }>();
  for (const g of lignes) {
    const receveur = g.transfert && destinataires[g.uid] !== undefined ? receveurDuButin(get(), destinataires[g.uid]) : null;
    if (receveur) parReceveur.set(receveur.id, { receveur, transferts: [...(parReceveur.get(receveur.id)?.transferts ?? []), g.transfert!] });
  }
  for (const { receveur, transferts } of parReceveur.values()) {
    const { patch, faits } = patchDuTransfert(get(), transferts.map((u) => ({ de: u.porteur, vers: receveur.id, lot: u.lot })), get().catalogue, { libelle: dataLabel(titre) });
    set(patch);
    get().ecrireAuJournal(faits);
    // DPG 34 l.313
    const profanateur = choisirHeros(get(), undefined, receveur.id);
    const chatiment = profanateur ? chatierLeProfanateur(profanateur, get().catalogue) : [];
    if (chatiment.length) get().ecrireAuJournal(chatiment);
    for (const mort of corps.filter((c) => !pilles.has(c.id) && transferts.some((u) => u.porteur === c.id))) {
      pilles.add(mort.id);
      const pilleur = choisirHeros(get(), undefined, receveur.id);
      const maudit = pilleur ? jouerLaDepouille(get, set, mort, pilleur) : [];
      if (maudit.length) get().ecrireAuJournal(maudit);
    }
  }
  for (const g of lignes) if (g.effect) remettreLeDon(get, set, g.effect, receveurDuButin(get(), destinataires[g.uid])?.id, titre);
}

/** Donne à `destinataire`, à défaut au premier du groupe, l'objet de la feuille `don` que le groupe a trouvé : une armure
 *  que l'auteur ne destine à aucun héros (`giveTrapping.heroId`) n'est faite pour personne. ADE3 22 l.11 */
export function remettreLeDon(get: Get, set: SetFn, don: Extract<Effect, { type: 'giveTrapping' }>, destinataire: string | undefined, titre: string = t('fenetre.butin')): void {
  donnerLObjet(structuredClone(don), makeEffectEnv(get, set, undefined, titre), destinataire); // #2097
}

/** Attribue la ligne `uid` du butin hors combat (`pendingLoot`) au héros choisi (`livrerLeButin` : qualités, teinte et
 *  identification conservées), la ligne quitte la fenêtre, que la dernière ferme. Corps du choix `butin.ligne`. */
export function attribuerLaLigne(get: Get, set: SetFn, uid: IdDeLigneDeButin, heroId: string) {
  const bucket = garanti(get().pendingLoot, 'pendingLoot', 'butin ouvert');
  const ligne = garanti(bucket.gear.find((g) => g.uid === uid), uid, 'ligne de butin');
  // Une ligne de butin est un `giveTrapping` ou un transfert par construction (`gearFromEffects`, `butinDesVaincus`) :
  // elle ne porte aucun canal de dés, donc le retrait qui suit ne peut pas passer devant un dé (#1508).
  livrerLeButin(get, set, [ligne], { [uid]: heroId }, [], bucket.title);
  const gear = bucket.gear.filter((g) => g.uid !== uid);
  const retrait: PatchDeFlux = { pendingLoot: gear.length ? { ...bucket, gear } : null };
  set(retrait);
}

/** Destine la ligne `uid` du butin de la victoire au héros `heroId`, reprenable : la ligne reste à la fenêtre, et sa
 *  fermeture la livre à son destinataire (`livrerLeButin`). Corps du choix `victoire.ligne`. */
export function destinerLaLigne(get: Get, set: SetFn, uid: IdDeLigneDeButin, heroId: string) {
  const pv = garanti(get().pendingVictory, 'pendingVictory', 'victoire ouverte');
  set({ pendingVictory: { ...pv, destinataires: { ...pv.destinataires, [uid]: heroId } } });
}

/** Les créatures que le choix `victoire.depecer` offre : les vaincues de `pendingVictory` à profil de récolte. ZI 41-50 */
export function creaturesDeLaRecolte(s: Jeu, cat: Catalogue = catalogueDuProcessus()): string[] {
  const pv = s.pendingVictory;
  if (!pv) return [];
  return [...new Set(pv.defeated.flatMap((d) => (d.creatureId && harvestProfileFor(d.creatureId, cat) ? [d.creatureId] : [])))];
}

/** Refus du dépeçage de la créature `creatureId` de la victoire : ses pièces sont déjà récoltées ; `null` sinon. */
export const refusDeDepecer = (s: Jeu, creatureId: string): RaisonDuRefus | null => (s.pendingVictory?.harvested?.includes(creatureId) ? { motif: 'piecesDejaRecoltees' } : null);

/** Les créatures que le choix `victoire.depecer` accepte : celles de la récolte que rien ne refuse. ZI 46 */
export function creaturesADepecer(s: Jeu, cat: Catalogue = catalogueDuProcessus()): string[] {
  return creaturesDeLaRecolte(s, cat).filter((id) => refusDeDepecer(s, id) === null);
}

/** L'objet neuf de la feuille `e`, né pour `destinataire`. PUR. */
function objetDuDon(s: Pick<Jeu, 'campaignNarratif'> & Partial<CatalogueDeLaPartie>, e: Extract<Effect, { type: 'giveTrapping' }>, idNeuf: FabriqueDId, destinataire: Combatant | undefined): ItemInstance {
  const cat = catalogueDu(s);
  const price = e.price && { gold: e.price.gold ?? 0, silver: e.price.silver ?? 0, brass: e.price.brass ?? 0 };
  const don = donDeLEffet(e);
  return itemFromGive(
    { ...don, trappingId: don.objet?.id, spec: don.objet?.spec, price }, idNeuf, undefined, objetDuNarratif(s.campaignNarratif, cat),
    destinataire ? contexteDeNaissanceDObjet(destinataire, cat) : undefined, cat,
  );
}

/** Donne au héros `heroId`, à défaut au premier du groupe du Flow (`choisirHeros`), l'objet neuf de la feuille `e`. */
export function donnerLObjet(e: Extract<Effect, { type: 'giveTrapping' }>, env: EffectEnv, heroId: string | undefined): void {
  const destinataire = env.hero(heroId);
  const etat = env.get();
  const cat = catalogueDu(etat);
  const ne = objetDuDon(etat, e, etat.forgerUnId, destinataire ?? undefined);
  const ecrit = destinataire ? ecrireLeGrimoire(ne, jetsDeLIdentite(ne.uid), cat) : ne;
  const it = e.heroId ? ecrit : quitterSonPorteur(ecrit, undefined, cat);
  if (e.magicKnown) it.magicKnown = true; // aura détectée en fenêtre de loot → suit l'objet
  if (e.detectTriedBy) it.detectTriedBy = [...e.detectTriedBy];
  if (e.appraiseTriedDay != null) it.appraiseTriedDay = e.appraiseTriedDay;
  if (e.recolte) {
    const recolte = { le: etat.gameTime, ...(e.recolte === 'conservee' ? { conservee: true as const } : {}) };
    it.recolte = { ...recolte, etat: etatDeLaRecolte(recolte, etat.gameTime, cat) };
  }
  const who = env.mutateHero(heroId, (h) => avecObjet(h, it, cat)); // arrive NON équipé
  env.get().ecrireAuJournal(who
    ? entreeDeFait(who, faitDePossession(who, objetPossede(it, cat), unitesDeLObjet(it)), sourceDuLot({ label: env.label }))
    : entreeDeConsequencePerdue({ libelle: libelleEffet('giveTrapping') }, 'cible'), env.porteurId);
}
