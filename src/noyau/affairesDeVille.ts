/**
 * LES AFFAIRES D'UNE VILLE (MyEdO/game#7769) : à chaque clôture du tour, un lieu gouverné (`MapPlace.gouvernement`) lève son impôt et paie
 * son Guet et ses ouvriers ; ce qui s'y passe fait naître des affaires (`affaires-de-ville.json`), et son gouvernement tranche ses délibérations à leur
 * échéance (`engine/gouvernement.ts`). La décision change son impôt, son Guet, ses portes, ses rues, l'humeur de ses habitants ou l'emploi de sa
 * milice. EERC 102 ; EERC 108 l.5-39 ; EDOC 027 l.5-7
 */
import type { Get, Set } from './flowTypes';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Gouvernement } from '../data/schemas/grammaire/gouvernement';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { currentSeason } from '../engine/travelStages';
import { apresLesPertes, avecLesHommes, effectifEnArmes, nombreDHommes, troupesDe } from '../engine/effectifs';
import { prixDeLaConstruction } from '../engine/constructions';
import { gagesDesOuvriers, trancher } from '../engine/gouvernement';
import { jaugeDuCatalogue } from '../engine/jauges';
import { toBrass } from '../engine/money';
import { garanti } from '../lib/garanti';
import { revenuDesConstructions } from './bourseDuLieu';
import { ouvrirLeChantier } from './chantierDuLieu';
import { effectifDeLaCompagnie } from './compagnies';
import { ecrireLEffectif, ecrireLesManquants } from './garde';
import { constaterAuLieu, noterAuLieu } from './humeurDesLieux';
import { pourvoirLeSiege, tenirLesSieges } from './siegerEnVille';
import { soldeDuJour } from './soldeDesTroupes';
import { constater } from './viesDesChefs';
import { estEngorge, renvoyerLesRefugies } from './refugies';
import {
  constructionDeLIssue,
  coutDeLIssue,
  deliberationDe,
  deliberationsOuvertes,
  ecrireLaVille,
  ELIRE,
  gouvernementEnPlace,
  gouvernementJoue,
  impotLeve,
  ouvriersDe,
  recettes,
  siegeDeLElection,
  villeDe,
  type Affaire,
  type VilleEnJeu,
} from './villes';
import { designeLeLieu, ecrireLaCarte, placeById, type MapPlace } from './worldMap';

type EffetsDIssue = NonNullable<Affaire['issues'][number]['effects']>;

/** L'affaire `affaire` naît-elle à la ville `lieu` : tout ce que dit `quand` y est vrai ; sans `quand`, jamais d'elle-même. PUR. */
function nait(s: VilleEnJeu, lieu: IdDeLieu, { when: quand }: Affaire, menacee: boolean): boolean {
  if (!quand) return false;
  const { caisse, impot = 'ordinaire', corvee } = villeDe(s, lieu);
  const parSemaine = recettes(s, lieu);
  const semaines = parSemaine > 0 ? caisse / parSemaine : 0;
  const { humeur, caisseAuPlus = Infinity, caisseAuMoins = 0 } = quand;
  const score = humeur && (s.postesDesLieux[lieu]?.jauges?.[humeur.jauge.id]?.score ?? jaugeDuCatalogue(humeur.jauge.id, catalogueDu(s)).base);
  return semaines <= caisseAuPlus && semaines >= caisseAuMoins && (score === undefined || score <= humeur!.auPlus)
    && (!quand.impot || quand.impot.includes(impot)) && (!quand.menace || (menacee && !corvee)) && (!quand.refugies || estEngorge(s, lieu));
}

/** Réécrit le lieu `lieu` de la carte par `f`. */
const ecrireLeLieu = (get: Get, set: Set, lieu: IdDeLieu, f: (p: MapPlace) => MapPlace): void =>
  ecrireLaCarte(get, set, (carte) => ({ ...carte, places: carte.places.map((p) => (p.id === lieu ? f(p) : p)) }));

/** Porte le complet du Guet du lieu `lieu` à `pct` pour cent de plus ou de moins, d'un homme au moins, sans descendre sous un : ceux qui lui
 *  manquent s'y lèvent (`remplacerLesMorts`) ; à la baisse, les places à pourvoir se ferment d'abord, et ses hommes en trop rejoignent la
 *  milice. Valeur maison. DSLF 084 l.9 */
function porterLeGuet(get: Get, set: Set, lieu: IdDeLieu, pct: number): void {
  const { guet, effectif = {} } = placeById(get().worldMap!, lieu)!;
  const dus = get().postesDesLieux[lieu]?.manquants?.guet;
  const [homme] = troupesDe({ guet: [...(effectif.guet ?? []), ...(dus ?? [])] });
  if (!guet || !homme || pct === 0) return;
  const complet = Math.max(1, guet.complet + Math.sign(pct) * Math.max(1, Math.round((guet.complet * Math.abs(pct)) / 100)));
  ecrireLeLieu(get, set, lieu, (p) => ({ ...p, guet: { ...guet, complet } }));
  if (complet > guet.complet) return ecrireLesManquants(get, set, lieu, (morts) => avecLesHommes(morts, { poste: 'guet', id: homme.id }, complet - guet.complet));
  const restentDus = apresLesPertes({ guet: dus }, guet.complet - complet);
  if (dus) ecrireLesManquants(get, set, lieu, (morts) => ({ ...morts, ...restentDus }));
  const deTrop = nombreDHommes(effectif, 'guet') + nombreDHommes(restentDus) - complet;
  if (deTrop <= 0) return;
  const reste = apresLesPertes({ guet: effectif.guet }, deTrop);
  const partis = nombreDHommes(effectif, 'guet') - nombreDHommes(reste);
  const [milicien] = effectif.milice ?? [];
  ecrireLEffectif(get, set, lieu, (e) => (milicien ? avecLesHommes({ ...e, ...reste }, { poste: 'milice', id: milicien.id }, partis) : { ...e, ...reste }));
}

/** Ce qu'une issue aux effets `effets` note à l'humeur du lieu `place` : sa tenue manquée quand ses hommes en armes n'y suffisent pas. PUR. EERC 108 l.39 */
export function humeurNotee(s: VilleEnJeu, { effectif = {} }: Pick<MapPlace, 'effectif'>, { humeur, tenue }: EffetsDIssue) {
  const enArmes = nombreDHommes(effectifEnArmes(effectif, currentSeason(s.gameTime, catalogueDu(s)), catalogueDu(s)));
  return tenue && enArmes < tenue.hommes ? tenue.sinon : humeur;
}

/** Joue l'issue `issue` à la ville `lieu` : son coût pris à la caisse, puis ses effets. */
function jouerLIssue(get: Get, set: Set, lieu: IdDeLieu, issue: Affaire['issues'][number]): void {
  const { impot, guet, corvee, portes, rues, renvoi } = issue.effects ?? {};
  const humeur = humeurNotee(get(), placeById(get().worldMap!, lieu)!, issue.effects ?? {});
  const batie = constructionDeLIssue(get(), lieu, issue);
  const cout = coutDeLIssue(get(), lieu, issue) - (batie ? prixDeLaConstruction(batie, get().catalogue) : 0);
  ecrireLaVille(get, set, lieu, (v) => ({ ...v, caisse: v.caisse - cout, ...(impot ? { impot } : {}), ...(corvee ? { corvee } : {}), ...(rues ? { rues } : {}) }));
  if (humeur) noterAuLieu(get, set, lieu, jaugeDuCatalogue(humeur.jauge.id, catalogueDu(get())), humeur.facteur.id);
  if (guet !== undefined) porterLeGuet(get, set, lieu, guet);
  if (renvoi) renvoyerLesRefugies(get, set, lieu);
  if (batie) ouvrirLeChantier(get, set, lieu, batie, { ville: lieu });
  if (portes) ecrireLeLieu(get, set, lieu, ({ controle: _avant, ...p }) => ({ ...p, ...(portes.controle ? { controle: portes.controle } : {}) }));
}

/** Ce que paie par jour la ville `place`, en sous de cuivre : son Guet, et les ouvriers de ses rues. PUR. EDOC 027 l.5-7 ; MCLB 30 l.38 */
export const gagesDeLaVille = (s: VilleEnJeu, { id, effectif }: Pick<MapPlace, 'id' | 'effectif'>): number =>
  toBrass(soldeDuJour({ effectif: { guet: effectif?.guet } }, catalogueDu(s))) + gagesDesOuvriers(ouvriersDe(s, id, villeDe(s, id).rues), catalogueDu(s));

/** L'impôt, le revenu de ses constructions et les gages des `jours` écoulés à la ville `lieu` : la caisse ne passe pas sous zéro, et le chef d'un Guet qu'elle ne paie pas s'en souvient (`constater`) ; un impôt haut ou bas, des rues
 *  laissées se ressentent. EDOC 027 l.5-7 ; MCLB 30 l.38 */
function tenirLaCaisse(get: Get, set: Set, lieu: IdDeLieu, jours: number): void {
  const s = get();
  const { impot = 'ordinaire', rues } = villeDe(s, lieu);
  const place = placeById(s.worldMap!, lieu)!;
  const gages = (gagesDeLaVille(s, place) - revenuDesConstructions(s, place)) * jours;
  const solde = villeDe(s, lieu).caisse + impotLeve(s, lieu, impot, jours) - gages;
  ecrireLaVille(get, set, lieu, (v) => ({ ...v, caisse: Math.max(0, solde) }));
  if (solde < 0) constater(get, set, { lieu, poste: 'guet' }, 'sansGages');
  if (impot !== 'ordinaire') constaterAuLieu(get, set, lieu, impot === 'haut' ? 'impotHaut' : 'impotBas');
  if (rues === 'laissees') constaterAuLieu(get, set, lieu, 'ruesLaissees');
}

/** Tranche la délibération `cle` à la ville `lieu` : son gouvernement en décide (`trancher`), un héros parti n'y comptant que s'il a déjà
 *  voté ; une élection pourvoit son siège, une affaire joue son issue, fait `affaire-tranchee`. EERC 100 l.63 */
function trancherLaDeliberation(get: Get, set: Set, lieu: IdDeLieu, g: Gouvernement, cle: string): void {
  const s = get();
  const d = garanti(deliberationDe(s, lieu, g, cle), cle, 'délibération échue');
  const joue = gouvernementJoue(s, lieu, g);
  const la = new Set(s.compagnies.filter((c) => c.position?.lieu === lieu).flatMap((c) => effectifDeLaCompagnie(s, c.id)).map((h) => h.id));
  const siegent = joue.sieges.map((x) => x.id).filter((id) => id !== d.candidat && (la.has(id) || id in d.dites || g.sieges.some((x) => x.id === id)));
  const { issue: retenue, par } = trancher(joue, d.issues, d.dites, {
    seigneurPresent: joue.seigneur !== undefined && !joue.seigneur.absent, duSeigneur: d.duSeigneur, presents: new Set(siegent), sinon: d.sinon,
  });
  const siege = siegeDeLElection(cle);
  if (siege !== undefined) return pourvoirLeSiege(get, set, lieu, g, siege, garanti(d.candidat, cle, 'candidat'), retenue === ELIRE);
  const issue = garanti(entreeDe('affairesDeVille', cle, catalogueDu(s))?.issues.find((i) => i.id === retenue), cle, 'issue de l’affaire');
  jouerLIssue(get, set, lieu, issue);
  ecrireLaVille(get, set, lieu, ({ affaires: { [cle]: _close, ...affaires } = {}, ...v }) =>
    ({ ...v, ...(Object.keys(affaires).length ? { affaires } : {}), tranchees: { ...v.tranchees, [cle]: s.gameTime } }));
  s.ecrireAuJournal({ sorte: 'tour', fait: {
    genre: 'affaire-tranchee', numero: s.tourDeCampagne!.numero, lieu: designeLeLieu(s.worldMap, lieu),
    affaire: { id: cle, nom: d.label }, issue: { id: issue.id, nom: issue.label }, par,
  } });
}

/** Les villes gouvernées à la clôture d'un tour parti à la minute `debut` : la caisse tenue, les sièges des héros tenus, les affaires
 *  nouvelles, chacune une fois passé son repos, puis les délibérations échues tranchées. `menacee` : l'ennemi approche du lieu ; la
 *  menace passée, sa milice n'est plus aux travaux. EERC 102 l.9-15 */
export function tenirLesConseils(get: Get, set: Set, debut: number, menacee: (lieu: IdDeLieu) => boolean): void {
  const { gameTime } = get();
  const jours = dayIndex(gameTime) - dayIndex(debut);
  const catalogue = collectionDuCatalogue('affairesDeVille', catalogueDu(get()));
  for (const place of get().worldMap?.places ?? []) {
    const g = gouvernementEnPlace(get(), place);
    if (!g) continue;
    const lieu = place.id;
    const enVue = menacee(lieu);
    tenirLaCaisse(get, set, lieu, jours);
    tenirLesSieges(get, set, lieu);
    if (!enVue && villeDe(get(), lieu).corvee) ecrireLaVille(get, set, lieu, ({ corvee: _finie, ...v }) => v);
    for (const affaire of catalogue) {
      const { affaires, tranchees } = villeDe(get(), lieu);
      const reposee = gameTime >= (tranchees?.[affaire.id] ?? -Infinity) + affaire.repos * MINUTES_PER_DAY;
      if (!affaires?.[affaire.id] && reposee && nait(get(), lieu, affaire, enVue))
        ecrireLaVille(get, set, lieu, (v) => ({ ...v, affaires: { ...v.affaires, [affaire.id]: { echeance: gameTime + affaire.delai * MINUTES_PER_DAY } } }));
    }
    for (const cle of deliberationsOuvertes(villeDe(get(), lieu))) {
      if (deliberationDe(get(), lieu, g, cle)!.echeance <= gameTime) trancherLaDeliberation(get, set, lieu, g, cle);
    }
  }
}
