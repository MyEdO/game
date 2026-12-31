/**
 * LES CONCURRENTS D'UNE ENTREPRISE (MyEdO/game#5481, `docs/plans/2026-12-24-concurrents-d-une-entreprise.md`) : le rival
 * (`rivalDe`) s'installe dans la ville, prend des gens à l'Entreprise ou lui en laisse, perd ceux qu'on intimide, les
 * niveaux qu'il n'a plus de quoi tenir, et ferme (op `rivalite`). ADE3 09 l.31 ; ADE3 12 l.33-35, l.47-65 (maison)
 */
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { cleDuNoeud, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import { catalogueDu } from '../engine/catalogueDu';
import { compteDeLaMarque, marqueDeLaSorte } from '../engine/croissances';
import { etablissementDe, rivalDe } from '../engine/factions';
import { entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import type { DemandeDe } from '../engine/faitsDOp';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { dechoir, detruireLesEtablissements, developper, ecrireLesBatis, niveauDe } from './developpement';
import { niveauAtteint, sorteDeLEntreprise, type EtatDesEntreprises } from './entreprises';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { demarquer, marquer } from './marques';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { changerDEffectif, gensDus, tirerLesConsciences } from './personnel';
import { nomDuLieu, placeById, villeDuLieu, type PlaceService } from './worldMap';
import { etablissementAjoute, etablissementNeuf, majLieu } from './worldMapEdit';

type Rivalite = Extract<GameOp, { op: 'rivalite' }>;

/** Chaque DR fait partir un employé du rival sur dix qu'on intimide, un sur cinq qu'on bat. Valeurs maison */
const PART_PERDUE = { menacer: 10, frapper: 5 } as const;

/** Le rival de l'Entreprise de l'établissement `ref` (`rivalDe`) ; `undefined` : aucun. PUR. */
export const rivalDeLEntreprise = (s: Jeu & Partial<CatalogueDeLaPartie>, ref: RefDeLieu): RefDeLieu | undefined =>
  rivalDe({ ...s, cat: catalogueDu(s), villeDuLieu: (lieu) => villeDuLieu(s.worldMap, lieu) }, ref);

/** Le compte de chaque poste de l'établissement `ref`, dans l'ordre de sa sorte. */
function gensDe(s: EtatDesEntreprises, ref: RefDeLieu): { id: string; n: number }[] {
  const service = garanti(etablissementDe(s.worldMap, ref), cleDuNoeud(ref), 'établissement et son concurrent');
  return (entreeDe('lieuxServices', service.kind.id, catalogueDu(s))?.marques ?? [])
    .flatMap(({ id, poste }) => (poste ? [{ id, n: compteDeLaMarque(service.marques ?? [], id) }] : []));
}

/** Installe dans la ville de l'Entreprise `ref` un rival de son niveau, avec ses gens, ou fait monter d'un niveau celui qui y
 *  est ; rend l'entrée du journal qui le dit, aucune quand il ne monte plus. */
function installer(get: Get, set: Set, ref: RefDeLieu, sorte: PlaceService['kind']['id']): EntreeDuJournal[] {
  const dite = (rival: RefDeLieu, etat: 'installe' | 'agrandi') =>
    entreeDeDonnee({ category: 'lieuxServices', id: sorte }, { nature: 'rival', etat, lieu: nomDuLieu(get().worldMap, rival.lieu), niveau: niveauDe(get(), rival) });
  const present = rivalDeLEntreprise(get(), ref);
  if (!present) {
    const s = get();
    const cat = catalogueDu(s);
    const place = garanti(s.worldMap && placeById(s.worldMap, ref.lieu), ref.lieu, 'lieu de l’Entreprise');
    const label = t('entreprise.rival', { sorte: dataLabel(garanti(entreeDe('lieuxServices', sorte, cat), sorte, 'sorte du concurrent').label) });
    const neuf = { ...etablissementNeuf(place, sorte, cat), niveau: Math.max(1, niveauDe(s, ref)), label };
    ecrireLesBatis(get, set, (carte) => majLieu(carte, place.id, etablissementAjoute(place, neuf)));
    const rival = { lieu: place.id, etablissement: neuf.id };
    changerDEffectif(get, set, rival, { niveau: 0, gens: new Map() });
    return [dite(rival, 'installe')];
  }
  const niveau = niveauDe(get(), present);
  developper(get, set, present);
  return niveauDe(get(), present) > niveau ? [dite(present, 'agrandi')] : [];
}

/** Le rival `rival`, qui n'avait personne avant ses pertes (`sansGens`), perd un niveau, sinon ceux dont il n'a plus les gens
 *  (`niveauAtteint`), et ferme au dernier ; rend l'entrée du journal qui le dit. ADE3 09 l.11 (maison) */
function reduire(get: Get, set: Set, rival: RefDeLieu, sansGens: boolean): EntreeDuJournal[] {
  const { kind } = garanti(etablissementDe(get().worldMap, rival), cleDuNoeud(rival), 'concurrent');
  const lieu = nomDuLieu(get().worldMap, rival.lieu);
  const avant = niveauDe(get(), rival);
  const tenu = sansGens ? avant - 1 : niveauAtteint(get(), rival);
  if (tenu >= avant) return [];
  while (niveauDe(get(), rival) > tenu) dechoir(get, set, rival);
  if (tenu === 0) detruireLesEtablissements(get, set, rival.lieu, [garanti(rival.etablissement, rival.lieu, 'établissement du concurrent')]);
  return [entreeDeDonnee({ category: 'lieuxServices', id: kind.id }, { nature: 'rival', etat: tenu ? 'reduit' : 'ferme', lieu, niveau: tenu })];
}

/** Le héros `heroId` joue le geste de l'op entre son Entreprise `ref` et son rival, au DR `sl` du Test ; rend les entrées
 *  du journal qui le disent, aucune sans rival, ou la demande du dé qui désigne l'employé pris. Le rival ne prend que ceux
 *  qui lui manquent à son niveau (`gensDus`) ; un autre s'en va. */
export function rivaliser(get: Get, set: Set, ref: RefDeLieu, { geste }: Rivalite, heroId: string, sl: number | undefined, des: ReadonlyMap<string, number> | undefined): EntreeDuJournal[] | DemandeDe {
  const sorte = sorteDeLEntreprise(get(), ref);
  if (geste === 'ouvrir') return installer(get, set, ref, sorte);
  const rival = rivalDeLEntreprise(get(), ref);
  if (!rival) return [];
  const [de, vers] = geste === 'subir' ? [ref, rival] : [rival, ref];
  const avant = gensDe(get(), de);
  const total = avant.reduce((n, x) => n + x.n, 0);
  const dr = Math.max(1, sl ?? 1);
  const pertes = demarquer(get, set, de, { op: 'demarquer', ...(geste === 'subir' ? { auHasard: true } : { n: geste === 'debaucher' ? dr : Math.max(dr, Math.ceil((total * dr) / PART_PERDUE[geste])) }) }, heroId, Number, des);
  if (!Array.isArray(pertes)) return pertes;
  const lignes = gensDe(get(), de).flatMap(({ id, n }) => {
    const partis = garanti(avant.find((x) => x.id === id), id, 'poste de la sorte').n - n;
    if (partis <= 0) return [];
    const engages = geste === 'menacer' || geste === 'frapper' ? 0
      : geste === 'debaucher' ? partis
        : Math.min(partis, (gensDus(get(), rival).gens.get(id) ?? 0) - garanti(gensDe(get(), rival).find((x) => x.id === id), id, 'poste de la sorte').n);
    if (engages > 0) marquer(get, set, vers, { marque: id, compte: engages }, Number, undefined);
    return [entreeDeDonnee({ category: 'lieuxServices', id: sorte }, {
      nature: 'gensDuRival', geste: geste, marque: dataLabel(garanti(marqueDeLaSorte(sorte, id, catalogueDu(get())), id, 'poste de la sorte').label), n: partis,
    })];
  });
  if (geste === 'subir') return lignes;
  return [...lignes, ...tirerLesConsciences(get, set, ref), ...reduire(get, set, rival, total === 0)];
}
