/**
 * LES AMÉNAGEMENTS D'UNE ENTREPRISE (MyEdO/game#5481, `docs/plans/2026-12-24-regles-des-entreprises.md`) : ce que ses
 * investisseurs choisissent à chaque niveau (`NiveauDEtablissement.amenagements`), posé en marque sur l'établissement avec le
 * choix qui l'a ouvert, les pièces qu'il livre et les gens qu'il emploie ; et ce que consacre un lieu de culte.
 * ADE3 06 l.42 ; ADE3 10 à 19
 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { rangeesNommees } from '../data/schemas/catalogue/effectTables';
import { dataLabel } from '../data/schemas/dataLabel';
import type { AmenagementsDuNiveau } from '../data/schemas/grammaire/etablissement';
import { cleDuNoeud, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDu } from '../engine/catalogueDu';
import { refKey } from '../engine/careerSlots';
import { marqueDeLaSorte, seConsacre, type MarquePosee, type OrigineDAmenagement } from '../engine/croissances';
import { etablissementDe } from '../engine/factions';
import { miraclesDuDieu } from '../engine/grimoire';
import { entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { garanti } from '../lib/garanti';
import { livrerLeBien, retirerLesBiens } from './biensDEntreprise';
import { competencesDeLAtelier, entrepriseDe, nombreDInvestisseurs, porteurDuPalier, rangsDe } from './entreprises';
import type { Get, Set } from './flowTypes';
import { ecrireLEtablissement, ecrireLesMarques, marquer, pertesDepuis } from './marques';
import type { BuiltCascadeStep } from './stepBrand';
import { tirerLesConsciences } from './personnel';
import { jouerLaRangee } from './rangeesDeTable';
import { choiceStep, idDansLaSequence, openSequence } from './rollSeam';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { divinitesABatir } from './verdictsDInterlude/benedictions';
import type { PlaceService } from './worldMap';

/** Ce que consacre un choix (`AmenagementsDuNiveau.consacre`). */
type Consacre = NonNullable<AmenagementsDuNiveau['consacre']>;

/** Un choix de l'établissement, et le niveau qui l'ouvre. */
interface ChoixDeNiveau { niveau: number; choix: AmenagementsDuNiveau }

/** Le choix qui attend, ses options, et l'aménagement `marque` dont il précise l'atelier ; `dOffice` : sans alternative. */
interface ChoixAFaire extends ChoixDeNiveau { marque?: string; options: { key: string; label: PlayerText }[]; dOffice: boolean; label: PlayerText }

/** Les choix que déclarent les niveaux de l'établissement `ref` jusqu'au plus haut du réel et de l'effectif. ADE3 06 l.42 ;
 *  ADE3 09 l.115 */
function choixDeclares(get: Get, ref: RefDeLieu): ChoixDeNiveau[] {
  const { niveaux, reel, atteint } = rangsDe(get(), ref);
  return niveaux.slice(0, Math.max(reel, atteint)).flatMap((n, k) => (n.amenagements ?? []).map((choix) => ({ niveau: k + 1, choix })));
}

const issuDe = (m: MarquePosee, { niveau, choix }: ChoixDeNiveau): boolean => m.origine?.choix === choix.id && m.origine.niveau === niveau;

/** Les Compétences que l'aménagement `marque` peut encore servir à l'établissement `service` de l'Entreprise `ref`, chacune une
 *  fois ; `undefined` sans atelier. ADE3 11 l.25 */
function competencesLibres(get: Get, ref: RefDeLieu, service: PlaceService, marque: string): ReturnType<typeof competencesDeLAtelier> | undefined {
  const cat = catalogueDu(get());
  const atelier = marqueDeLaSorte(service.kind.id, marque, cat)?.apporte?.atelier;
  const servies = new Set([entrepriseDe(get(), ref)?.competence, ...(service.marques ?? []).map((m) => m.competence)].flatMap((x) => (x ? [refKey(x.id, x.spec)] : [])));
  return atelier && competencesDeLAtelier(atelier, cat).filter((x) => !servies.has(refKey(x.id, x.spec)));
}

/** Ce que peut consacrer `quoi` au lieu de culte `service`. ADE3 13 l.19, l.25-27 */
function aConsacrer(service: PlaceService, quoi: Consacre, cat: Catalogue): readonly string[] {
  if (service[quoi] !== undefined) return [];
  if (quoi === 'dieu') return divinitesABatir(cat);
  return quoi === 'benediction' ? entreeDe('gods', service.dieu?.id, cat)?.blessings ?? [] : miraclesDuDieu(service.dieu?.id, cat);
}

/** Le premier choix de l'établissement `ref` qui attend ses investisseurs, ou l'atelier que précise l'aménagement `marque`
 *  retenu ; `undefined` : tout est fait. ADE3 06 l.42 */
function choixSuivant(get: Get, ref: RefDeLieu, marque?: string): ChoixAFaire | undefined {
  const cat = catalogueDu(get());
  const service = etablissementDe(get().worldMap, ref);
  if (!service) return undefined;
  const nomDe = (id: string) => dataLabel(garanti(marqueDeLaSorte(service.kind.id, id, cat), id, 'aménagement de la sorte').label);
  for (const c of new Map(choixDeclares(get, ref).map((x) => [x.choix.id, x])).values()) { // Le plus haut niveau l'emporte. ADE3 10 l.27
    const { consacre, parmi = [], seuls = [], count: nombre = 1 } = c.choix;
    if (consacre) {
      const options = aConsacrer(service, consacre, cat).map((id) => ({ key: id, label: dataLabel(refLabel(consacre === 'dieu' ? 'gods' : 'spells', { id }, undefined, cat)) }));
      if (options.length) return { ...c, options, dOffice: options.length === 1, label: t(`entreprise.consacrer.${consacre}`) };
      continue;
    }
    const poses = (service.marques ?? []).filter((m) => issuDe(m, c));
    const reste = nombre - poses.length;
    if (reste <= 0 || poses.some((m) => seuls.includes(m.id))) continue;
    const libres = parmi.filter((id) => (poses.length === 0 || !seuls.includes(id))
      && (competencesLibres(get, ref, service, id)?.length ?? (service.marques?.some((m) => m.id === id) ? 0 : 1)) > 0);
    if (marque !== undefined && libres.includes(marque)) {
      const options = (competencesLibres(get, ref, service, marque) ?? []).map((x) => ({ key: refKey(x.id, x.spec), label: dataLabel(refLabel('skills', x, undefined, cat)) }));
      return { ...c, marque, options, dOffice: options.length === 1, label: t('entreprise.amenagement.competence', { amenagement: nomDe(marque) }) };
    }
    if (libres.length) {
      return {
        ...c, options: libres.map((id) => ({ key: id, label: nomDe(id) })), dOffice: libres.length <= reste && !libres.some((id) => seuls.includes(id)),
        label: t(nombre > 1 ? 'entreprise.amenagement.reste' : 'entreprise.amenagement', { niveau: c.niveau, reste }),
      };
    }
  }
  return undefined;
}

/** Retire de l'établissement `ref` ce que ses niveaux n'offrent plus : ses aménagements, sa consécration et ses pièces, celles
 *  d'un niveau que la dette suspend à livrer de nouveau quand elle est soldée ; rend les entrées du journal qui le disent.
 *  ADE3 09 l.11, l.79 */
function retirerLesPerdus(get: Get, set: Set, ref: RefDeLieu): EntreeDuJournal[] {
  const cat = catalogueDu(get());
  const avant = etablissementDe(get().worldMap, ref);
  if (!avant) return [];
  const declares = choixDeclares(get, ref);
  const { livre } = rangsDe(get(), ref);
  const tenu = ({ niveau, choix }: OrigineDAmenagement) => declares.some((c) => c.niveau === niveau && c.choix.id === choix);
  if (avant.marques?.some((m) => m.origine && !tenu(m.origine))) ecrireLesMarques(get, set, ref, (marques) => marques.filter((m) => !m.origine || tenu(m.origine)));
  if (avant.marques?.some((m) => m.servis && m.origine && m.origine.niveau > livre)) {
    ecrireLesMarques(get, set, ref, (marques) => marques.map(({ servis, ...m }) => (servis && !(m.origine && m.origine.niveau > livre) ? { ...m, servis } : m)));
  }
  if (seConsacre(avant.kind.id, cat)) {
    const consacres = new Set(declares.flatMap((c) => c.choix.consacre ?? []));
    const oublies = (['dieu', 'benediction', 'miracle'] as const).filter((quoi) => avant[quoi] !== undefined && !consacres.has(quoi));
    if (oublies.length) ecrireLEtablissement(get, set, ref, (service) => Object.fromEntries(Object.entries(service).filter(([cle]) => !oublies.some((quoi) => quoi === cle))) as typeof service);
  }
  return [...pertesDepuis(get, ref, avant), ...retirerLesBiens(get, set, cleDuNoeud(ref), nomDeLEntreprise(get, ref), (b) => livre === 0 || (b.niveau ?? 0) > livre)];
}

/** Le nom de l'établissement `ref`. */
function nomDeLEntreprise(get: Get, ref: RefDeLieu): PlayerText {
  const service = garanti(etablissementDe(get().worldMap, ref), cleDuNoeud(ref), 'établissement de l’Entreprise');
  return dataLabel(service.label ?? garanti(entreeDe('lieuxServices', service.kind.id, catalogueDu(get())), service.kind.id, 'sorte de l’établissement').label);
}

/** Fait à l'établissement `ref` le choix `c` sur son option `cle`, le héros `heroId` décidant : le consacre ; ou y pose
 *  l'aménagement, engage ses gens au niveau réel et joue sa rangée. Rend les entrées du journal qui le disent, ou l'aménagement
 *  dont l'atelier reste à préciser. ADE3 06 l.42 ; ADE3 11 l.25 ; ADE3 13 l.19-27 */
function faireLeChoix(get: Get, set: Set, ref: RefDeLieu, c: ChoixAFaire, cle: string, heroId: string): { lignes: EntreeDuJournal[]; aPreciser?: string } {
  const cat = catalogueDu(get());
  const service = garanti(etablissementDe(get().worldMap, ref), cleDuNoeud(ref), 'établissement aménagé');
  const { niveau, choix: { id: choix, consacre } } = c;
  const category = { category: 'lieuxServices' as const, id: service.kind.id };
  if (consacre) {
    ecrireLEtablissement(get, set, ref, (x) => ({ ...x, [consacre]: { id: cle } }));
    return { lignes: [entreeDeDonnee(category, { nature: 'consacre', quoi: consacre, a: garanti(c.options.find((o) => o.key === cle), cle, 'consécration').label })] };
  }
  const id = c.marque ?? cle;
  const marque = garanti(marqueDeLaSorte(service.kind.id, id, cat), id, 'aménagement de la sorte');
  if (marque.apporte?.atelier && c.marque === undefined) return { lignes: [], aPreciser: id };
  const competence = c.marque === undefined ? undefined : garanti(competencesLibres(get, ref, service, id)?.find((x) => refKey(x.id, x.spec) === cle), cle, 'Compétence de l’atelier');
  ecrireLesMarques(get, set, ref, (marques) => [...marques, { id, origine: { niveau, choix }, ...(competence ? { competence } : {}) }]);
  const lignes = [entreeDeDonnee(category, { nature: 'marquePosee', marque: dataLabel(marque.label) })];
  if (niveau <= (service.niveau ?? 0)) {
    for (const p of marque.gens ?? []) lignes.push(...marquer(get, set, ref, { marque: p.id, compte: p.count * (p.parInvestisseur ? nombreDInvestisseurs(entrepriseDe(get(), ref)) : 1) }, Number, undefined));
    lignes.push(...tirerLesConsciences(get, set, ref));
  }
  if (marque.rangee !== undefined) {
    const hero = garanti(get().party.find((h) => h.id === heroId), heroId, 'investisseur qui décide');
    lignes.push(...jouerLaRangee(get, set, garanti(rangeesNommees(cat).find((r) => r.rangee.id === marque.rangee)?.rangee, marque.rangee, 'rangée de l’aménagement'), [hero], 'chaqueHeros').filter((l): l is EntreeDuJournal => typeof l === 'object'));
  }
  return { lignes };
}

/** Livre les pièces dues des aménagements de l'établissement `ref` : celles de l'Entreprise au héros `heroId`, et les siennes à
 *  chacun de ses investisseurs du groupe qui ne les a pas (`servis`) ; rend les entrées du journal qui les disent.
 *  ADE3 10 l.19-23 */
function livrerLesDus(get: Get, set: Set, ref: RefDeLieu, heroId: string): EntreeDuJournal[] {
  const cat = catalogueDu(get());
  const service = etablissementDe(get().worldMap, ref);
  const { livre } = rangsDe(get(), ref);
  const investisseurs = Object.keys(entrepriseDe(get(), ref)?.investi ?? {}).filter((id) => get().party.some((h) => h.id === id && !h.dead));
  return (service?.marques ?? []).flatMap((m) => {
    const biens = m.origine && m.origine.niveau <= livre && marqueDeLaSorte(service!.kind.id, m.id, cat)?.biens;
    const attendus = investisseurs.filter((id) => !m.servis?.includes(id));
    if (!biens || (m.servis && !attendus.length)) return [];
    ecrireLesMarques(get, set, ref, (marques) => marques.map((x) => (x === m ? { ...m, servis: [...(m.servis ?? []), ...attendus] } : x)));
    return biens.flatMap((bien) => (bien.parInvestisseur ? attendus : m.servis ? [] : [heroId]).flatMap((id) => livrerLeBien(get, set, ref, bien, id, m.origine!.niveau)));
  });
}

/** Mène les choix de l'établissement `ref` jusqu'au premier qui a une alternative, son atelier à préciser étant celui de
 *  `aPreciser`, puis livre ce qui est dû ; rend les entrées du journal qui le disent et l'étape du choix qui attend. */
function avancer(get: Get, set: Set, ref: RefDeLieu, aPreciser?: string): { lignes: EntreeDuJournal[]; etape?: BuiltCascadeStep } {
  const lignes = retirerLesPerdus(get, set, ref);
  const heroId = porteurDuPalier(get(), ref, get().party);
  if (heroId === undefined) return { lignes };
  let precise = aPreciser;
  let c = choixSuivant(get, ref, precise);
  while (c?.dOffice) {
    const fait = faireLeChoix(get, set, ref, c, c.options[0].key, heroId);
    lignes.push(...fait.lignes);
    precise = fait.aPreciser;
    c = choixSuivant(get, ref, precise);
  }
  lignes.push(...livrerLesDus(get, set, ref, heroId));
  const etape = c && choiceStep({
    id: idDansLaSequence(get, `amenagement-${cleDuNoeud(ref)}`, 'test'), kind: AMENAGEMENT, actorId: heroId, icon: 'ressource/bourse', label: c.label, options: c.options, defaultChoice: c.options[0].key,
    meta: { bien: ref, amenagement: { niveau: c.niveau, choix: c.choix.id }, ...(c.marque === undefined ? {} : { marque: c.marque }) },
  });
  return { lignes, ...(etape ? { etape } : {}) };
}

/** Accorde l'Entreprise de l'établissement `ref` à son niveau : retire ce qu'il n'offre plus, fait ses choix, l'un après
 *  l'autre, par l'investisseur au plus grand apport (`porteurDuPalier`), et livre leurs pièces ; rend les entrées du journal
 *  qui le disent. Rien sans Entreprise. ADE3 06 l.42 */
export function amenager(get: Get, set: Set, ref: RefDeLieu): EntreeDuJournal[] {
  if (!entrepriseDe(get(), ref)) return [];
  const { lignes, etape } = avancer(get, set, ref);
  const { pendingCascade: suite } = get();
  const pose = suite?.participants.slice(suite.cursor).some((x) => x.kind === AMENAGEMENT && x.meta?.bien && cleDuNoeud(x.meta.bien) === cleDuNoeud(ref));
  if (etape && !pose) openSequence(get, set, { title: t('entreprise.amenager', { entreprise: nomDeLEntreprise(get, ref) }), purpose: 'test', steps: [etape] });
  return lignes;
}

const AMENAGEMENT = 'amenagement';
/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [AMENAGEMENT] as const;
/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [AMENAGEMENT]: (get, set, { id, chosen, meta }, hero) => {
      const ref = garanti(meta?.bien, id, 'établissement aménagé');
      const c = choixSuivant(get, ref, typeof meta?.marque === 'string' ? meta.marque : undefined);
      if (!hero || !c || c.niveau !== meta?.amenagement?.niveau || c.choix.id !== meta.amenagement.choix || c.marque !== meta.marque || !c.options.some((o) => o.key === chosen)) return {};
      const fait = faireLeChoix(get, set, ref, c, garanti(chosen, id, 'option choisie'), hero.id);
      const { lignes, etape } = avancer(get, set, ref, fait.aPreciser);
      return { applique: [...fait.lignes, ...lignes], ...(etape ? { insert: [etape] } : {}) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
