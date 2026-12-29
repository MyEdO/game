/**
 * LA RÉGIE DES LIEUX (MyEdO/game#6075) : à la clôture d'un tour, sous la règle optionnelle `regie-des-lieux`, ce que chaque lieu rapporte à qui le tient, puis, sous `cout-de-la-guerre`,
 * la solde de sa garnison : entière, à demi, ou due à des hommes qui partent. ADE II 08 l.55-56 ; EDOC 05 l.236-242
 */
import type { Get, Set } from './flowTypes';
import type { EtatDesPostes, Jeu } from './etat';
import type { CascadeStep } from './pendings/cascade';
import type { BuiltCascadeStep } from './stepBrand';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { PosteDuLieu } from '../engine/effectifs';
import type { EffectifDuLieu } from '../data/schemas/grammaire/effectif';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Id } from '../data/schemas/grammaire/ref';
import { regle } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { catalogueDu } from '../engine/catalogueDu';
import { testValue } from '../engine/skills';
import { dayIndex, joursParSemaine } from '../engine/clock';
import { auxPostes, manquantsEntre, nombreDHommes, reunis } from '../engine/effectifs';
import { toBrass } from '../engine/money';
import { testDeRegle } from '../engine/reglesChiffrees';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import {
  bourseDuSeigneur,
  ecrireLeTresor,
  lieuxDeLaFaction,
  peutPayer,
  plafondDuTresor,
  puiser,
  revenuDuLieu,
  tresorDe,
  verser,
} from './bourseDuLieu';
import { laRegie } from './constructionsDuLieu';
import { conditionCtxDe } from './bourseFlow';
import { ecrireAuLieu, estEnferme } from './etatsDesLieux';
import {
  capitaine,
  disperser,
  ecrireLEffectif,
  ecrireLesManquants,
  enseigneDeLaGarde,
  factionDuTenant,
  hommesDuLieuEntier,
  postesSousLEnseigne,
  rappelerLesEquipes,
} from './garde';
import { groupeVoitLaGarde } from './renseignement';
import { jetSansPorteur } from './testSansFenetre';
import { etapeDeLaSolde, soldeDuJour, suiteDesImpayes } from './soldeDesTroupes';
import { constater } from './viesDesChefs';
import { gouvernementEnPlace } from './villes';
import { designeLeLieu, placeById, type MapPlace } from './worldMap';

type EnJeu = Jeu & Partial<CatalogueDeLaPartie>;

/** Les semaines de charges d'avance sans lesquelles nul n'engage d'homme ni d'ouvrage. Valeur maison. */
const SEMAINES_DE_CHARGES = 2;

/** Les postes du lieu `place` que paie qui le tient : les siens, hors du Guet que paie son conseil. PUR. EDOC 05 l.238 */
function postesDuSeigneur(s: EnJeu, place: MapPlace): PosteDuLieu[] {
  const enseigne = enseigneDeLaGarde(s, place.id);
  return enseigne ? postesSousLEnseigne(s, place, enseigne).filter((p) => p !== 'guet' || !gouvernementEnPlace(s, place)) : [];
}

/** Les hommes du lieu `place` que paie qui le tient (`postesDuSeigneur`). PUR. */
const hommesDuSeigneur = (s: EnJeu, place: MapPlace): EffectifDuLieu => auxPostes(hommesDuLieuEntier(s, place.id) ?? {}, postesDuSeigneur(s, place));

/** Les garnisons se paient-elles : la régie des lieux et le coût de la guerre, ensemble. PUR. */
const soldeDue = (s: EnJeu): boolean => laRegie(s) && regle('cout-de-la-guerre', catalogueDu(s));

/** Ce que coûte par jour à qui le tient le lieu `place`, en sous de cuivre, au complet de ses hommes si `auComplet`. PUR. */
export const chargeDuLieu = (s: EnJeu, place: MapPlace, auComplet = false): number => {
  if (!soldeDue(s)) return 0;
  const hommes = hommesDuSeigneur(s, place);
  const morts = auComplet ? auxPostes(s.postesDesLieux[place.id]?.manquants ?? {}, postesDuSeigneur(s, place)) : {};
  return toBrass(soldeDuJour({ effectif: reunis(hommes, morts) }, catalogueDu(s)));
};

/** Ce que coûtent en `SEMAINES_DE_CHARGES` à la faction `faction` les garnisons de ses lieux et ses compagnies en campagne, en sous de cuivre. PUR. */
export function chargesDeLaFaction(s: EnJeu, faction: Id<'faction'>): number {
  const cat = catalogueDu(s);
  const troupes = regle('cout-de-la-guerre', cat) ? s.compagnies.filter((c) => c.pilotage && !c.garde && !c.franche && c.faction === faction) : [];
  const parJour = lieuxDeLaFaction(s, faction).reduce((n, p) => n + chargeDuLieu(s, p), 0) + troupes.reduce((n, c) => n + toBrass(soldeDuJour(c, cat)), 0);
  return parJour * joursParSemaine(cat) * SEMAINES_DE_CHARGES;
}

/** Qui tient le lieu `lieu` a-t-il de quoi remplacer ses morts au poste `poste` : `SEMAINES_DE_CHARGES` de sa solde au complet ; vrai d'un poste qu'il ne paie pas. PUR. */
export function peutRecruter(s: EnJeu, lieu: IdDeLieu, poste: PosteDuLieu): boolean {
  if (!soldeDue(s)) return true;
  const place = garanti(placeById(s.worldMap!, lieu), lieu, 'lieu qui recrute');
  const bourse = postesDuSeigneur(s, place).includes(poste) ? bourseDuSeigneur(s, lieu) : null;
  return bourse === null || peutPayer(s, bourse, chargeDuLieu(s, place, true) * joursParSemaine(catalogueDu(s)) * SEMAINES_DE_CHARGES);
}

/** Écrit la solde `solde` de la garnison du lieu `lieu`, absente quand elle est payée entière. */
const ecrireLaSolde = (get: Get, set: Set, lieu: IdDeLieu, solde: EtatDesPostes['solde']): void =>
  ecrireAuLieu(get, set, 'postesDesLieux', lieu, (e) => {
    const { solde: _avant, ...reste } = e ?? {};
    return solde ? { ...reste, solde } : e && reste;
  });

/** Écrit au journal du tour ce qu'il advient de la solde de la garnison du lieu `lieu`. */
const dire = (get: Get, lieu: IdDeLieu, fait: { etat: 'demie' } | { etat: 'impayee' | 'retenue'; jours: number } | { etat: 'partie'; hommes?: number }): void => {
  const s = get();
  s.ecrireAuJournal({ sorte: 'tour', fait: { genre: 'solde-du-lieu', numero: s.tourDeCampagne!.numero, lieu: designeLeLieu(s.worldMap, lieu), ...fait } });
};

/** Les hommes impayés du lieu `lieu` partent (`disperser`) : ils y sont à remplacer, quand l'argent reviendra (`peutRecruter`). ADE II 08 l.56 */
function laisserPartirLaGarnison(get: Get, set: Set, lieu: IdDeLieu): void {
  const s = get();
  const partent = hommesDuSeigneur(s, garanti(placeById(s.worldMap!, lieu), lieu, 'lieu impayé'));
  rappelerLesEquipes(get, set, lieu);
  ecrireLEffectif(get, set, lieu, (e) => manquantsEntre(e, partent));
  ecrireLesManquants(get, set, lieu, (morts) => reunis(morts, partent));
  ecrireLaSolde(get, set, lieu, undefined);
  disperser(get, set, factionDuTenant(s, lieu), lieu, partent);
  dire(get, lieu, { etat: 'partie', ...(groupeVoitLaGarde(s, lieu) ? { hommes: nombreDHommes(partent) } : {}) });
}

/** L'issue du Test qui retient la garnison impayée du lieu `lieu` : réussi, elle tient autant de jours que son DR `sl` ; raté, elle part. ADE II 08 l.56 */
function jugerLaSolde(get: Get, set: Set, lieu: IdDeLieu, { success, sl }: { success: boolean; sl: number }): void {
  if (!success) return laisserPartirLaGarnison(get, set, lieu);
  const s = get();
  const impayee = garanti(s.postesDesLieux[lieu]?.solde?.impayee, lieu, 'jours impayés');
  ecrireLaSolde(get, set, lieu, { impayee: { ...impayee, tenueJusquA: dayIndex(s.gameTime) + sl } });
  dire(get, lieu, { etat: 'retenue', jours: sl });
}

/** L'issue de l'étape `step`, que joue le héros qui commande la garnison du lieu `lieu` (`jugerLaSolde`). */
export const retenirLaGarnison = (get: Get, set: Set, lieu: IdDeLieu, step: CascadeStep): void =>
  jugerLaSolde(get, set, lieu, garanti(step.result, step.id, 'jet du capitaine'));

/** Paie `jours` jours de la garnison du lieu `place`, entière, à demi, ou pas ; impayée deux jours, son chef la retient au Test, rendu s'il est un héros. ADE II 08 l.55-56 */
function solderLaGarnison(get: Get, set: Set, place: MapPlace, jours: number): BuiltCascadeStep | undefined {
  const s = get();
  const { id: lieu } = place;
  const bourse = bourseDuSeigneur(s, lieu);
  const { solde = {} } = s.postesDesLieux[lieu] ?? {};
  if (bourse === null || estEnferme(s, lieu)) return undefined;
  const du = chargeDuLieu(s, place) * jours;
  if (puiser(get, set, bourse, du, t('bourse.source.garnison', { lieu: place.label }))) return void (s.postesDesLieux[lieu]?.solde && ecrireLaSolde(get, set, lieu, undefined));
  if (puiser(get, set, bourse, Math.ceil(du / 2), t('bourse.source.garnison', { lieu: place.label }))) {
    ecrireLaSolde(get, set, lieu, { demie: true });
    if (!solde.demie) dire(get, lieu, { etat: 'demie' });
    return undefined;
  }
  const { suite, jours: dus } = suiteDesImpayes(solde, jours, dayIndex(s.gameTime));
  if (suite === 'partent') return void laisserPartirLaGarnison(get, set, lieu);
  ecrireLaSolde(get, set, lieu, { impayee: { ...solde.impayee, jours: dus } });
  constater(get, set, { lieu, poste: 'garnison' }, 'sansGages');
  if (suite === 'attendent') {
    if (!solde.impayee) dire(get, lieu, { etat: 'impayee', jours: dus });
    return undefined;
  }
  const cat = catalogueDu(s);
  const { heros, joue } = capitaine(s, { lieu, garde: { effectif: hommesDuSeigneur(s, place) } });
  if (joue) return etapeDeLaSolde(lieu, dataLabel(place.label), [heros], { lieu }, cat);
  const { skill, difficulty } = testDeRegle('cout-de-la-guerre', 'retenir', cat);
  jugerLaSolde(get, set, lieu, jetSansPorteur(get, { skill }, testValue(heros, { skill }, undefined, cat), difficulty));
  return undefined;
}

/** Ce que les lieux rapportent en `jours` jours à qui les tient, rien de ceux qu'un siège enferme : une faction le met à son trésor, qui n'y gagne rien au-delà de son plein (`plafondDuTresor`), une compagnie à sa bourse. */
function toucherLesRevenus(get: Get, set: Set, jours: number): void {
  const s = get();
  const ctx = conditionCtxDe(s);
  const gains = new Map<Id<'faction'>, number>();
  for (const place of s.worldMap?.places ?? []) {
    const bourse = bourseDuSeigneur(s, place.id);
    if (bourse === null || estEnferme(s, place.id)) continue;
    const gain = revenuDuLieu(s, place, ctx) * jours;
    if ('faction' in bourse) gains.set(bourse.faction, (gains.get(bourse.faction) ?? 0) + gain);
    else verser(get, set, bourse, gain, t('bourse.source.revenuDuLieu', { lieu: place.label }));
  }
  for (const [faction, gain] of gains) {
    const tresor = tresorDe(s, faction);
    ecrireLeTresor(set, faction, Math.max(tresor, Math.min(tresor, plafondDuTresor(s, faction)) + gain));
  }
}

/** La régie des lieux à la clôture d'un tour parti à la minute `debut` : leurs revenus, puis la solde de leurs garnisons. Rend les Tests des héros qui retiennent la leur. */
export function tenirLaRegie(get: Get, set: Set, debut: number): BuiltCascadeStep[] {
  const jours = dayIndex(get().gameTime) - dayIndex(debut);
  if (jours <= 0 || !laRegie(get())) return [];
  toucherLesRevenus(get, set, jours);
  if (!soldeDue(get())) return [];
  return (get().worldMap?.places ?? []).flatMap((place) => (chargeDuLieu(get(), place) > 0 ? solderLaGarnison(get, set, place, jours) ?? [] : []));
}
