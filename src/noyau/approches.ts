/**
 * APPROCHER UNE PLACE (MyEdO/game#7710) : une compagnie y envoie son meilleur éclaireur en compter les hommes (`reperer`, l'Activité `reperage`), ou
 * y gagner un complice (`infiltrer`, l'Activité `infiltration`), en secret. Le complice la renseigne (`gardesSues`), puis sert une fois, à l'assaut.
 * Règle optionnelle `renseignement`. ADE II 28 l.11-50
 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { voiesDeclarees } from '../engine/equipageDEtape';
import { testCombine } from '../engine/activities';
import { catalogueDu } from '../engine/catalogueDu';
import { dayIndex, echeancesFranchies } from '../engine/clock';
import { DE_CENT } from '../engine/dice';
import { nombreDHommes, troupesDe } from '../engine/effectifs';
import type { ApprocheDite } from '../engine/journal';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { peutTenter, skillBaseValue, testValue, type TestDesigne } from '../engine/skills';
import { cibleDe, easeDifficulty } from '../engine/tests';
import type { Combatant, Difficulty } from '../engine/types';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import { jugee } from './accords';
import { connaitLesPrisonniers } from './captifs';
import { avecLaCompagnie, compagnieParId, designeLaCompagnie, enLice, estDUnJoueur, membresDebout } from './compagnies';
import type { IdDeCompagnie } from './designations';
import { faireTomberLEntente } from './ententes';
import type { Compagnie, Jeu } from './etat';
import { ecrireAuLieu } from './etatsDesLieux';
import type { Get, Set as Ecrire } from './flowTypes';
import { enseigneDeLaGarde, factionDuTenant, gardeDuLieu, hommesEnNombre, postesDeLaFaction, tenantEnPersonne } from './garde';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { prendreAuLieu } from './prisonniers';
import { PARTS_DU_MENSONGE, gardesSues, observatrice, seRenseigne } from './renseignement';
import { effectiveTarget } from './libellesDeJet';
import { avecLaRumeur } from './rumeurs';
import { deSansFenetre, lEmporteEnSecret, tirerLeCombineEnSecret, type TestSecret } from './testSansFenetre';
import { designeLeLieu, placeById } from './worldMap';

type EnJeu = Jeu & Partial<CatalogueDeLaPartie>;

/** Les façons d'approcher une place, chacune un ordre du tour (`OrdreDeCampagne`). */
export const APPROCHES = ['reperer', 'infiltrer'] as const;
export type Approche = (typeof APPROCHES)[number];
const ACTIVITES = { reperer: 'reperage', infiltrer: 'infiltration' } as const satisfies Record<Approche, string>;

/** Les crans que coûte à l'infiltré une place où nul homme n'est de sa Race. Valeur maison. ADE II 28 l.21 */
const CRANS_D_UNE_AUTRE_RACE = 2;
/** Le DR où un Repérage raté met les éclaireurs ennemis sur ses traces, et celui où il ne rapporte rien à temps. Le second, valeur maison. ADE II 28 l.46 */
export const DR_DE_LA_POURSUITE = -6;
const DR_SANS_NOUVELLE = -4;
/** Sur cent, la chance par semaine qu'un lieu découvre un complice : gardé par un Guet, ou sans. Valeur maison. */
const DECOUVERTE = { guet: 20, sans: 5 } as const;

/** La compagnie `c` peut-elle approcher ainsi le lieu voisin `lieu` : la garde d'une place y sert un autre qu'elle et les siens, et elle n'y a pas de complice. PUR. */
export function seApproche(s: EnJeu, c: Compagnie, lieu: IdDeLieu): boolean {
  const etat = s.postesDesLieux[lieu];
  return seRenseigne(s) && !!placeById(s.worldMap!, lieu)?.effectif && enseigneDeLaGarde(s, lieu) !== undefined
    && postesDeLaFaction(s, c.faction, lieu).length === 0 && !tenantEnPersonne(s, lieu, c) && !etat?.complices?.includes(c.id);
}

/** Un des deux Tests que le même jet confronte. LDB 12 l.202-206 */
type VoieCombinee = ReturnType<typeof voiesDeclarees>[number];

/** Celui de la compagnie `id` qui approche ainsi un lieu : le membre debout dont la moins bonne des deux lectures est la meilleure, à la voie de l'Activité où il y excelle ;
 *  `undefined` : personne ne peut tenter les deux Tests. PUR. ADE II 28 l.19, l.46 ; LDB 12 l.202-206 */
function eclaireurDe(s: EnJeu, id: IdDeCompagnie, approche: Approche): { heros: Combatant; voie: readonly [VoieCombinee, VoieCombinee] } | undefined {
  const cat = catalogueDu(s);
  const activite = garanti(entreeDe('activities', ACTIVITES[approche], cat), ACTIVITES[approche], 'activité');
  const commun = garanti(testCombine(activite), activite.id, 'Test combiné'), voies = voiesDeclarees(activite).map((voie) => [voie, commun] as const);
  const valeur = (heros: Combatant, voie: readonly VoieCombinee[]) => Math.min(...voie.map(({ test }) => testValue(heros, test, undefined, cat)));
  return membresDebout(s, id).flatMap((heros) => voies.filter((voie) => voie.every(({ test }) => peutTenter(heros, test, cat))).map((voie) => ({ heros, voie })))
    .reduce<ReturnType<typeof eclaireurDe>>((a, b) => (a && valeur(a.heros, a.voie) >= valeur(b.heros, b.voie) ? a : b), undefined);
}

/** Ce qui empêche la compagnie `c` d'approcher ainsi le lieu `lieu` : elle l'a tenté ce mois-ci, ou personne n'y saurait ; `null` : rien. PUR. ADE II 28 l.11 */
export function refusDApprocher(s: EnJeu, c: Compagnie, approche: Approche, lieu: IdDeLieu): RaisonDuRefus | null {
  const derniere = c.approches?.[lieu]?.[approche];
  if (derniere !== undefined && !echeancesFranchies(derniere, s.gameTime, { mois: 1 }, derniere, catalogueDu(s)).length) {
    return { motif: 'approcheFaite', compagnie: dataLabel(c.label), lieu: dataLabel(garanti(placeById(s.worldMap!, lieu), lieu, 'lieu approché').label) };
  }
  return eclaireurDe(s, c.id, approche) ? null : { motif: 'sansEclaireur', compagnie: dataLabel(c.label) };
}

/** La Race du combattant `c`. PUR. */
const raceDe = (c: Combatant, cat: Catalogue) => entreeDe('species', c.species, cat)?.refChar.id ?? entreeDe('creatures', c.creatureId, cat)?.appearance?.species;

/** Le Test `test` de `acteur`, à la Difficulté `difficulte`, tel qu'il se tire en secret. PUR. */
export const enSecret = (acteur: Combatant, test: TestDesigne, difficulte: Difficulty, cat: Catalogue): TestSecret =>
  ({ jet: { porteur: acteur.id, teste: test }, cible: cibleDe(effectiveTarget(acteur, test, difficulte, undefined, cat)), base: skillBaseValue(acteur, test, cat) });

/** `heros` sème-t-il ses poursuivants `hommes` : son Test opposé de Discrétion contre la meilleure de leurs Perceptions ; sans personne, oui. ADE II 28 l.19, l.46 */
export function semeLesHommes(s: EnJeu, heros: Combatant, hommes: readonly Combatant[]): boolean {
  const cat = catalogueDu(s);
  const [discretion, perception]: TestDesigne[] = [{ skill: { id: 'discretion' } }, { skill: { id: 'perception' } }];
  const meilleur = hommes.map((homme) => enSecret(homme, perception, 'intermediaire', cat)).reduce<TestSecret | undefined>((a, b) => (a && a.cible.valeur >= b.cible.valeur ? a : b), undefined);
  return !meilleur || lEmporteEnSecret(enSecret(heros, discretion, 'intermediaire', cat), meilleur, cat);
}

/** Les hommes de la garnison du lieu `lieu`, un par sorte. PUR. */
function guetteursDuLieu(s: EnJeu, lieu: IdDeLieu): Combatant[] {
  const garde = gardeDuLieu(s, lieu);
  return garde ? hommesEnNombre({ compagnies: [garde] }, [garde.id], catalogueDu(s)).map(({ homme }) => homme) : [];
}

/** Le nombre que rapporte un éclaireur trompé d'une garnison de `hommes` hommes : l'une des `PARTS_DU_MENSONGE`, jamais le vrai. ADE II 28 l.46 */
function fauxNombre(hommes: number): number {
  const faux = Math.round(hommes * PARTS_DU_MENSONGE[deSansFenetre({ n: 1, sides: PARTS_DU_MENSONGE.length }) - 1]);
  return faux === hommes ? hommes + 1 : faux;
}

/** Écrit au journal du tour ce qu'il advient `issue` de l'approche `approche` du lieu `lieu` par la compagnie `id`. */
function direLApproche(get: Get, id: IdDeCompagnie, lieu: IdDeLieu, dit: ApprocheDite): void {
  const s = get();
  s.ecrireAuJournal({ sorte: 'tour', fait: { genre: 'approche', numero: garanti(s.tourDeCampagne, 'tourDeCampagne', 'tour').numero, compagnie: designeLaCompagnie(s, id), lieu: designeLeLieu(s.worldMap, lieu), ...dit } });
}

/** La compagnie `id` approche ainsi le lieu `lieu`, au terme du tour : le Test combiné secret de son éclaireur (`eclaireurDe`), et sa suite. Un Repérage lui rapporte un nombre, vrai ou
 *  non sans qu'elle le sache ; une Infiltration, un complice. Le joueur en lit le compte rendu, l'IA n'en dit rien. ADE II 28 l.19-21, l.46 */
function approcher(get: Get, set: Ecrire, id: IdDeCompagnie, approche: Approche, lieu: IdDeLieu): void {
  const s: EnJeu = get();
  const cat = catalogueDu(s);
  const c = compagnieParId(s, id);
  const eclaireur = c && enLice(s, c) && c.position && seApproche(s, c, lieu) ? eclaireurDe(s, id, approche) : undefined;
  if (!c?.position || !eclaireur) return;
  const { heros, voie: [premier, commun] } = eclaireur;
  const dire = (dit: ApprocheDite) => { if (estDUnJoueur(c)) direLApproche(get, id, lieu, dit); };
  set((etat: Jeu) => ({ compagnies: avecLaCompagnie(etat.compagnies, id, (x) => ({ ...x, approches: { ...x.approches, [lieu]: { ...x.approches?.[lieu], [approche]: etat.gameTime } } })) }));
  const effectif = placeById(s.worldMap!, lieu)?.effectif;
  const race = raceDe(heros, cat);
  const etranger = approche === 'infiltrer' && !troupesDe(effectif).some((h) => entreeDe('creatures', h.id, cat)?.appearance?.species === race);
  const duHeros = ({ test, difficulty }: VoieCombinee) => enSecret(heros, test, easeDifficulty(difficulty, etranger ? -CRANS_D_UNE_AUTRE_RACE : 0), cat);
  const { reussi, sl } = tirerLeCombineEnSecret([duHeros(premier), duHeros(commun)], cat);
  if (reussi && approche === 'infiltrer') {
    ecrireAuLieu(get, set, 'postesDesLieux', lieu, (e) => ({ ...e, complices: [...(e?.complices ?? []), id] }));
    return dire({ issue: 'complice' });
  }
  const garde = gardeDuLieu(s, lieu);
  if (!reussi && (approche === 'infiltrer' || sl <= DR_DE_LA_POURSUITE)) {
    if (garde && connaitLesPrisonniers(s, garde) && !semeLesHommes(s, heros, guetteursDuLieu(s, lieu))) return prendreAuLieu(get, set, heros.id, lieu);
    return dire({ issue: approche === 'infiltrer' ? 'repousse' : 'rien' });
  }
  if (!reussi && sl <= DR_SANS_NOUVELLE) return dire({ issue: 'rien' });
  const vrai = nombreDHommes(garde?.effectif);
  const hommes = reussi ? vrai : fauxNombre(vrai || (gardesSues(s, observatrice(s, id))(lieu)?.hommes ?? 0));
  const { position } = c;
  set((etat: Jeu) => ({ rumeurs: avecLaRumeur(etat, { genre: 'garnison', porteur: id, neeA: position.lieu, jour: dayIndex(etat.gameTime), lieu, hommes, vue: true }) }));
  dire({ issue: 'compte', hommes });
}

/** Les approches ordonnées au tour, jouées à son terme, dans l'ordre des compagnies ; puis, chaque semaine ouverte depuis la minute `debut`, chaque lieu cherche les complices qu'on y a (`DECOUVERTE`) :
 *  découvert, il est perdu, et le tenant tient sa compagnie pour hostile. */
export function menerLesApproches(get: Get, set: Ecrire, debut: number): void {
  if (!seRenseigne(get())) return;
  const { ordres } = garanti(get().tourDeCampagne, 'tourDeCampagne', 'tour');
  for (const { id } of get().compagnies) {
    const ordre = ordres[id];
    if (ordre?.verbe === 'reperer' || ordre?.verbe === 'infiltrer') approcher(get, set, id, ordre.verbe, ordre.lieu);
  }
  if (!echeancesFranchies(debut, get().gameTime, { semaines: 1 }, debut, catalogueDu(get())).length) return;
  for (const { id: lieu, effectif } of get().worldMap?.places ?? []) {
    const seuil = nombreDHommes(effectif, 'guet') > 0 ? DECOUVERTE.guet : DECOUVERTE.sans;
    for (const id of get().postesDesLieux[lieu]?.complices ?? []) {
      const c = compagnieParId(get(), id);
      if (c && deSansFenetre(DE_CENT) > seuil) continue;
      perdreLeComplice(get, set, lieu, id);
      if (!c) continue;
      const tenant = factionDuTenant(get(), lieu);
      if (tenant !== undefined) faireTomberLEntente(get, set, tenant, jugee(get(), { compagnie: { id } }), 'hostile');
      direLApproche(get, id, lieu, { issue: 'decouvert' });
    }
  }
}

/** Le complice de la compagnie `id` au lieu `lieu` n'y est plus. */
function perdreLeComplice(get: Get, set: Ecrire, lieu: IdDeLieu, id: IdDeCompagnie): void {
  ecrireAuLieu(get, set, 'postesDesLieux', lieu, (e) => {
    const { complices = [], ...reste } = e ?? {};
    const autres = complices.filter((x) => x !== id);
    return autres.length ? { ...reste, complices: autres } : reste;
  });
}

/** Le complice d'une des compagnies `camp` au lieu `lieu` y sert à leur assaut, `clos` ou non, et n'y est plus. */
export function servirLeComplice(get: Get, set: Ecrire, lieu: IdDeLieu, camp: readonly IdDeCompagnie[], clos: boolean): void {
  const id = garanti(camp.find((c) => get().postesDesLieux[lieu]?.complices?.includes(c)), lieu, 'complice au lieu');
  perdreLeComplice(get, set, lieu, id);
  direLApproche(get, id, lieu, { issue: clos ? 'porteOuverte' : 'sabotage' });
}
