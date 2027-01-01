/**
 * LE PERSONNEL D'UN ÉTABLISSEMENT (MyEdO/game#5481) : les gens que ses postes emploient (`MarqueDeSorte.poste`), comptés parmi
 * ses marques. Chacun tire à son embauche sa Conscience professionnelle ; l'Expansion d'une Entreprise engage ceux de son
 * niveau, sa perte les congédie, la fin de l'interlude remplace les partis. ADE3 06 l.42 ; ADE3 09 l.11, l.59 ;
 * AA 74 l.186-206 ; `docs/plans/2026-12-24-personnel-des-etablissements.md`
 */
import { entreeDe, regle } from '../data/schemas/catalogue/catalogue';
import { effectTableDie } from '../data/schemas/catalogue/effectTables';
import { dataLabel } from '../data/schemas/dataLabel';
import { cleDuNoeud, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import { catalogueDu } from '../engine/catalogueDu';
import { amenagementsActifs, compteDeLaMarque, gensDuNiveau, marqueDeLaSorte, marquesActives, type MarquePosee } from '../engine/croissances';
import { etablissementDe, tenantDe } from '../engine/factions';
import { CONSCIENCE_PROFESSIONNELLE } from '../engine/gages';
import { entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import type { CascadeStep } from './pendings/cascade';
import type { Jeu } from './etat';
import { enEquipe, enGeole } from './compagnies';
import { conscienceEnSilence, conscienceTiree } from './conscience';
import { entrepriseDe, etablissementsDEntreprise, nombreDInvestisseurs } from './entreprises';
import type { Get, Set } from './flowTypes';
import { congedier, ecrireLesMarques, marquer, pertesDepuis } from './marques';
import { dieStep } from './etapesSansTest';
import { idDansLaSequence, ouvrirLEtape } from './rollSeam';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

/** Le premier des gens de l'établissement `ref` dont la Conscience professionnelle reste à tirer ; `undefined` : aucun,
 *  règle éteinte, ou aucun héros ne les emploie (`employeursDe`). */
function aTirer(get: Get, ref: RefDeLieu): MarquePosee | undefined {
  const cat = catalogueDu(get());
  const service = etablissementDe(get().worldMap, ref);
  if (!service || !regle(CONSCIENCE_PROFESSIONNELLE, cat) || !employeursDe(get(), ref).length) return undefined;
  return service.marques?.find((m) => m.conscience === undefined && marqueDeLaSorte(service.kind.id, m.id, cat)?.poste?.conscience);
}

/** Un des gens `m` de l'établissement `ref` garde la Conscience professionnelle tirée au dé `jet` ; celui qu'elle fait absent
 *  et qu'aucun poste ne tient s'en va (`ecrireLesMarques`) ; rend les entrées du journal qui le disent. AA 74 l.186-206 */
function garderSaConscience(get: Get, set: Set, ref: RefDeLieu, m: MarquePosee, jet: number): EntreeDuJournal[] {
  const cat = catalogueDu(get());
  const avant = garanti(etablissementDe(get().worldMap, ref), cleDuNoeud(ref), 'établissement qui engage');
  const { rangee, dite } = conscienceTiree(cat, jet, dataLabel(garanti(marqueDeLaSorte(avant.kind.id, m.id, cat), m.id, 'poste de la sorte').label));
  ecrireLesMarques(get, set, ref, (marques) => marques.flatMap((x) => {
    if (x !== m) return [x];
    const { compte = 1, ...sans } = m;
    return [...(compte > 1 ? [{ ...sans, compte: compte - 1 }] : []), { ...sans, conscience: rangee }];
  }));
  return [dite, ...pertesDepuis(get, ref, avant)];
}

/** Tire en silence les Consciences professionnelles des gens de l'établissement `ref` qui n'ont pas la leur
 *  (`conscienceEnSilence`) ; rend les entrées du journal qui les disent, et l'étape du premier dont le MJ jette le dé. */
function tirer(get: Get, set: Set, ref: RefDeLieu): { lignes: EntreeDuJournal[]; etape?: CascadeStep } {
  const lignes: EntreeDuJournal[] = [];
  for (let m = aTirer(get, ref); m; m = aTirer(get, ref)) {
    const jet = conscienceEnSilence(get);
    if (jet === undefined) {
      const cat = catalogueDu(get());
      const { kind } = garanti(etablissementDe(get().worldMap, ref), cleDuNoeud(ref), 'établissement qui engage');
      const etape = dieStep({
        id: idDansLaSequence(get, `conscience-${cleDuNoeud(ref)}`, 'test'), kind: CONSCIENCE_D_UN_EMPLOYE, icon: 'navigation/des', worldOwner: true, auMJ: true,
        label: t('gages.conscience.de', { name: dataLabel(garanti(marqueDeLaSorte(kind.id, m.id, cat), m.id, 'poste de la sorte').label) }),
        spec: effectTableDie(CONSCIENCE_PROFESSIONNELLE, cat), meta: { bien: ref },
      });
      return { lignes, ...(etape ? { etape } : {}) };
    }
    lignes.push(...garderSaConscience(get, set, ref, m, jet));
  }
  return { lignes };
}

/** Tire la Conscience professionnelle de chacun des gens neufs de l'établissement `ref`, en silence ou par les dés du monde
 *  que jette le MJ, l'un après l'autre ; rend les entrées du journal qui les disent. AA 74 l.186-206 */
export function tirerLesConsciences(get: Get, set: Set, ref: RefDeLieu): EntreeDuJournal[] {
  const { lignes, etape } = tirer(get, set, ref);
  if (etape) ouvrirLEtape(get, set, etape, t('gages.consciences'));
  return lignes;
}

/** Les gens que l'établissement `ref` doit à son niveau `niveau` et à ses aménagements (`gensDuNiveau`). PUR. */
export function gensDus(s: Parameters<typeof etablissementsDEntreprise>[0], ref: RefDeLieu): { niveau: number; gens: ReadonlyMap<string, number> } {
  const service = etablissementDe(s.worldMap, ref);
  const niveau = service?.niveau ?? 0;
  const cat = catalogueDu(s);
  const niveaux = service && entreeDe('lieuxServices', service.kind.id, cat)?.niveaux;
  return { niveau, gens: gensDuNiveau(niveaux ?? [], niveau, nombreDInvestisseurs(entrepriseDe(s, ref)), service ? amenagementsActifs(service, niveau, cat) : []) };
}

/** Les héros qui emploient les gens de l'établissement `ref` : les investisseurs de son Entreprise, ou celui qui le tient. PUR. */
function employeursDe(s: Parameters<typeof tenantDe>[0] & Parameters<typeof entrepriseDe>[0], ref: RefDeLieu): string[] {
  const e = entrepriseDe(s, ref);
  const tenant = tenantDe(s, ref);
  return e ? Object.keys(e.investi) : tenant && 'heros' in tenant ? [tenant.heros.id] : [];
}

/** L'établissement `ref`, qui devait les gens `avant` à son niveau précédent, change de poste (`promu`) de quoi devoir ceux du
 *  sien (`gensDus`), puis engage ceux qu'il gagne à monter, ou congédie ceux de trop, ses équipes et ses détenus comptés (`enEquipe`, `enGeole`) ; sans niveau, tout le monde. Rend les entrées du journal qui le disent.
 *  ADE3 09 l.11 ; ADE3 11 l.21-23 */
export function changerDEffectif(get: Get, set: Set, ref: RefDeLieu, avant: ReturnType<typeof gensDus>): EntreeDuJournal[] {
  const service = etablissementDe(get().worldMap, ref);
  const postes = (service && entreeDe('lieuxServices', service.kind.id, catalogueDu(get()))?.marques?.filter((m) => m.poste)) ?? [];
  if (!service || !postes.length) return [];
  const compte = (id: string) => compteDeLaMarque(etablissementDe(get().worldMap, ref)?.marques ?? [], id);
  const { niveau, gens: apres } = gensDus(get(), ref);
  const ecarts = new Map(postes.map((p) => [p.id, niveau ? (apres.get(p.id) ?? 0) - (avant.gens.get(p.id) ?? 0) : -compte(p.id)]));
  const ecart = (id: string) => ecarts.get(id) ?? 0;
  const lignes: EntreeDuJournal[] = [];
  for (const { id: haut, poste } of postes) {
    const bas = poste?.promu;
    if (bas === undefined) continue;
    const [de, vers, dus] = ecart(haut) > 0 ? [bas, haut, ecart(haut)] : [haut, bas, Math.min(-ecart(haut), ecart(bas))];
    const n = Math.min(dus, compte(de));
    if (n <= 0) continue;
    let reste = n;
    ecrireLesMarques(get, set, ref, (marques) => marques.flatMap((m) => {
      const passes = m.id === de ? Math.min(reste, m.compte ?? 1) : 0;
      reste -= passes;
      return passes ? [...((m.compte ?? 1) > passes ? [{ ...m, compte: (m.compte ?? 1) - passes }] : []), { ...m, id: vers, compte: passes }] : [m];
    }));
    ecarts.set(vers, ecart(vers) - n).set(de, ecart(de) + n);
    lignes.push(entreeDeDonnee({ category: 'lieuxServices', id: service.kind.id }, { nature: 'gensPromus', marque: dataLabel(garanti(postes.find((p) => p.id === vers), vers, 'poste de l’établissement').label), n }));
  }
  for (const { id } of postes) {
    const deTrop = Math.min(-ecart(id), compte(id), compte(id) + enEquipe(get(), ref, id) + enGeole(get(), ref, id) - (apres.get(id) ?? 0));
    if (ecart(id) > 0 && niveau > avant.niveau) lignes.push(...marquer(get, set, ref, { marque: id, compte: ecart(id) }, Number, undefined));
    if (deTrop > 0) lignes.push(...congedier(get, set, ref, id, deTrop, employeursDe(get(), ref)));
  }
  return [...lignes, ...tirerLesConsciences(get, set, ref)];
}

/** Le nombre de gens du poste `poste` qui manquent à l'établissement `ref` pour en avoir autant qu'il en doit à son niveau
 *  (`gensDus`), ceux de ses équipes comptés (`enEquipe`), et sous `attendus` ceux qu'il attend et ceux qu'une geôle rendra
 *  (`enGeole`). PUR. DSLF 060 l.49 */
export function manquants(s: Parameters<typeof gensDus>[0] & Pick<Jeu, 'compagnies' | 'detenus'>, ref: RefDeLieu, poste: string, attendus = false): number {
  const service = etablissementDe(s.worldMap, ref);
  if (!service) return 0;
  const presents = compteDeLaMarque(attendus ? service.marques ?? [] : marquesActives(service), poste);
  return Math.max(0, (gensDus(s, ref).gens.get(poste) ?? 0) - presents - enEquipe(s, ref, poste) - (attendus ? enGeole(s, ref, poste) : 0));
}

/** Le nombre de gens du poste `poste` de l'établissement `ref` qui ne répondront pas au prochain appel : ceux qui manquent
 *  (`manquants`), et ses recrues présentes (`MarquePosee.recrue`). PUR. DSLF 060 l.49 */
export const sourdsALAppel = (s: Parameters<typeof manquants>[0], ref: RefDeLieu, poste: string): number =>
  manquants(s, ref, poste) + compteDeLaMarque(marquesActives(etablissementDe(s.worldMap, ref) ?? {}).filter((m) => m.recrue), poste);

/** L'établissement `ref` engage ceux de ses gens qui lui manquent (`manquants`), les absents exceptés, recrues attendues à l'interlude
 *  suivant sous `attente` ; rend les entrées du journal qui le disent. ADE3 09 l.59 ; DSLF 060 l.49 */
export function remplacer(get: Get, set: Set, ref: RefDeLieu, attente?: true): EntreeDuJournal[] {
  const lignes = [...gensDus(get(), ref).gens.keys()].flatMap((marque) => {
    const manque = manquants(get(), ref, marque, true);
    return manque > 0 ? marquer(get, set, ref, { marque, compte: manque, ...(attente ? { attente, recrue: true } : {}) }, Number, undefined) : [];
  });
  return [...lignes, ...tirerLesConsciences(get, set, ref)];
}

/** Chaque Entreprise remplace ceux de ses gens qui lui manquent (`remplacer`). ADE3 09 l.59 */
export function remplacerLePersonnel(get: Get, set: Set): void {
  for (const ref of etablissementsDEntreprise(get())) for (const l of remplacer(get, set, ref)) get().ecrireAuJournal(l);
}

const CONSCIENCE_D_UN_EMPLOYE = 'conscienceDUnEmploye';
/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [CONSCIENCE_D_UN_EMPLOYE] as const;
/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [CONSCIENCE_D_UN_EMPLOYE]: (get, set, { id, de, meta }) => {
      const ref = garanti(meta?.bien, id, 'établissement qui engage');
      const m = aTirer(get, ref);
      if (!m) return {};
      const applique = garderSaConscience(get, set, ref, m, garanti(de?.result, id, 'dé tombé').total);
      const { lignes, etape } = tirer(get, set, ref);
      return { applique: [...applique, ...lignes], ...(etape ? { insert: [etape] } : {}) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
