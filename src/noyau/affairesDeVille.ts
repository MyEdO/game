/**
 * LES AFFAIRES D'UNE VILLE (MyEdO/game#7769) : à chaque clôture du tour, un lieu gouverné (`MapPlace.gouvernement`) lève son impôt et paie
 * son Guet ; ce qui s'y passe fait naître des affaires (`affaires-de-ville.json`), et son gouvernement tranche ses délibérations à leur
 * échéance (`engine/gouvernement.ts`). La décision change son impôt, son Guet, ses portes, l'humeur de ses habitants ou l'emploi de sa
 * milice. EERC 102 ; EERC 108 l.5-39 ; EDOC 05 l.238-240
 */
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Gouvernement } from '../data/schemas/grammaire/gouvernement';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { avecLesHommes, nombreDHommes, troupesDe } from '../engine/effectifs';
import { trancher } from '../engine/gouvernement';
import { jaugeDuCatalogue } from '../engine/jauges';
import { toBrass } from '../engine/money';
import { garanti } from '../lib/garanti';
import { ecrireLEffectif, ecrireLesManquants } from './garde';
import { constaterAuLieu, noterAuLieu } from './humeurDesLieux';
import { pourvoirLeSiege, tenirLesSieges } from './siegerEnVille';
import { soldeDuJour } from './soldeDesTroupes';
import {
  coutDeLIssue,
  deliberationDe,
  deliberationsOuvertes,
  ecrireLaVille,
  ELIRE,
  gouvernementEnPlace,
  gouvernementJoue,
  recettes,
  siegeDeLElection,
  villeDe,
  type Affaire,
  type VilleEnJeu,
} from './villes';
import { designeLeLieu, placeById, type MapPlace } from './worldMap';

/** L'affaire `affaire` naît-elle à la ville `lieu` : tout ce que dit `quand` y est vrai ; sans `quand`, jamais d'elle-même. PUR. */
function nait(s: VilleEnJeu, lieu: IdDeLieu, g: Gouvernement, { quand }: Affaire, menacee: boolean): boolean {
  if (!quand) return false;
  const { caisse, impot = 'ordinaire', corvee } = villeDe(s, lieu, g);
  const semaines = caisse / recettes(s, g);
  const { humeur, caisseAuPlus = Infinity, caisseAuMoins = 0 } = quand;
  const score = humeur && (s.postesDesLieux[lieu]?.jauges?.[humeur.jauge.id]?.score ?? jaugeDuCatalogue(humeur.jauge.id, catalogueDu(s)).base);
  return semaines <= caisseAuPlus && semaines >= caisseAuMoins && (score === undefined || score <= humeur!.auPlus)
    && (!quand.impot || quand.impot.includes(impot)) && (!quand.menace || (menacee && !corvee));
}

/** Réécrit le lieu `lieu` de la carte par `f`. */
const ecrireLeLieu = (set: Set, lieu: IdDeLieu, f: (p: MapPlace) => MapPlace): void =>
  set((s: Jeu) => ({ worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id === lieu ? f(p) : p)) } }));

/** Porte le complet du Guet du lieu `lieu` à `pct` pour cent de plus ou de moins, un homme au moins : ses hommes en trop rejoignent la
 *  milice, ceux qui lui manquent s'y lèvent (`remplacerLesMorts`). Valeur maison. DSLF 084 l.9 */
function porterLeGuet(get: Get, set: Set, lieu: IdDeLieu, pct: number): void {
  const { guet, effectif = {} } = placeById(get().worldMap!, lieu)!;
  const [homme] = troupesDe({ guet: effectif.guet });
  if (!guet || !homme) return;
  const complet = Math.max(1, Math.round(guet.complet * (1 + pct / 100)));
  ecrireLeLieu(set, lieu, (p) => ({ ...p, guet: { ...guet, complet } }));
  const qui = { poste: 'guet' as const, id: homme.id };
  const deTrop = Math.min(nombreDHommes(effectif, 'guet') - complet, homme.nombre);
  if (deTrop > 0) {
    const [milicien] = effectif.milice ?? [];
    ecrireLEffectif(get, set, lieu, (e) => {
      const reste = avecLesHommes(e, qui, -deTrop);
      return milicien ? avecLesHommes(reste, { poste: 'milice', id: milicien.id }, deTrop) : reste;
    });
  }
  const dus = complet - guet.complet;
  if (dus > 0) ecrireLesManquants(get, set, lieu, (morts) => avecLesHommes(morts, qui, dus));
}

/** Joue l'issue `issue` à la ville `lieu` : son coût pris à la caisse, puis ses effets. */
function jouerLIssue(get: Get, set: Set, lieu: IdDeLieu, g: Gouvernement, issue: Affaire['issues'][number]): void {
  const { humeur, impot, guet, corvee, portes } = issue.effets ?? {};
  const cout = coutDeLIssue(get(), g, issue);
  ecrireLaVille(get, set, lieu, g, (v) => ({ ...v, caisse: v.caisse - cout, ...(impot ? { impot } : {}), ...(corvee ? { corvee } : {}) }));
  if (humeur) noterAuLieu(get, set, lieu, jaugeDuCatalogue(humeur.jauge.id, catalogueDu(get())), humeur.facteur.id);
  if (guet !== undefined) porterLeGuet(get, set, lieu, guet);
  if (portes) ecrireLeLieu(set, lieu, ({ controle: _avant, ...p }) => ({ ...p, ...(portes.controle ? { controle: portes.controle } : {}) }));
}

/** L'impôt et les gages des `jours` écoulés à la ville `lieu` : la caisse ne passe pas sous zéro ; un impôt haut ou bas se ressent dans la rue.
 *  EDOC 05 l.238-240 */
function tenirLaCaisse(get: Get, set: Set, lieu: IdDeLieu, g: Gouvernement, jours: number): void {
  const s = get();
  const { impot = 'ordinaire' } = villeDe(s, lieu, g);
  const { guet } = placeById(s.worldMap!, lieu)!.effectif ?? {};
  const gages = toBrass(soldeDuJour({ effectif: { guet } }, catalogueDu(s))) * jours;
  ecrireLaVille(get, set, lieu, g, (v) => ({ ...v, caisse: Math.max(0, v.caisse + recettes(s, g, impot, jours) - gages) }));
  if (impot !== 'ordinaire') constaterAuLieu(get, set, lieu, impot === 'haut' ? 'impotHaut' : 'impotBas');
}

/** Tranche la délibération `cle` à la ville `lieu` : son gouvernement en décide (`trancher`), sinon son issue `sinon` vaut ; une élection
 *  pourvoit son siège, une affaire joue son issue, fait `affaire-tranchee`. */
function trancherLaDeliberation(get: Get, set: Set, lieu: IdDeLieu, g: Gouvernement, cle: string): void {
  const s = get();
  const d = garanti(deliberationDe(s, lieu, g, cle), cle, 'délibération échue');
  const joue = gouvernementJoue(s, lieu, g);
  const verdict = trancher(joue, d.issues, d.positions, {
    seigneurPresent: joue.seigneur !== undefined && !joue.seigneur.absent, duSeigneur: d.duSeigneur,
    presents: new Set(joue.sieges.map((x) => x.id).filter((id) => id !== d.candidat)),
  });
  const retenue = verdict?.issue ?? d.sinon;
  const siege = siegeDeLElection(cle);
  if (siege !== undefined) return pourvoirLeSiege(get, set, lieu, g, siege, garanti(d.candidat, cle, 'candidat'), retenue === ELIRE);
  const issue = garanti(entreeDe('affairesDeVille', cle, catalogueDu(s))?.issues.find((i) => i.id === retenue), cle, 'issue de l’affaire');
  jouerLIssue(get, set, lieu, g, issue);
  ecrireLaVille(get, set, lieu, g, ({ affaires: { [cle]: _close, ...affaires } = {}, ...v }) =>
    ({ ...v, ...(Object.keys(affaires).length ? { affaires } : {}), tranchees: { ...v.tranchees, [cle]: s.gameTime } }));
  s.ecrireAuJournal({ sorte: 'tour', fait: {
    genre: 'affaire-tranchee', numero: s.tourDeCampagne!.numero, lieu: designeLeLieu(s.worldMap, lieu),
    affaire: { id: cle, nom: d.label }, issue: { id: issue.id, nom: issue.label }, par: verdict?.par ?? 'sinon',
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
    tenirLaCaisse(get, set, lieu, g, jours);
    tenirLesSieges(get, set, lieu, g);
    if (!enVue && villeDe(get(), lieu, g).corvee) ecrireLaVille(get, set, lieu, g, ({ corvee: _finie, ...v }) => v);
    for (const affaire of catalogue) {
      const { affaires, tranchees } = villeDe(get(), lieu, g);
      const reposee = gameTime >= (tranchees?.[affaire.id] ?? -Infinity) + affaire.repos * MINUTES_PER_DAY;
      if (!affaires?.[affaire.id] && reposee && nait(get(), lieu, g, affaire, enVue))
        ecrireLaVille(get, set, lieu, g, (v) => ({ ...v, affaires: { ...v.affaires, [affaire.id]: { echeance: gameTime + affaire.delai * MINUTES_PER_DAY } } }));
    }
    for (const cle of deliberationsOuvertes(villeDe(get(), lieu, g))) {
      if (deliberationDe(get(), lieu, g, cle)!.echeance <= gameTime) trancherLaDeliberation(get, set, lieu, g, cle);
    }
  }
}
