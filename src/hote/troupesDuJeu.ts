/**
 * LES PROFILS DES COMPAGNIES D'UN JEU DE CAMPAGNE, FAITS DE SES TROUPES (MyEdO/game#5215) : de son `troupes.json` (`troupesDeCampagneSchema`), les bandes que mène
 * l'IA à chaque niveau de difficulté, les recrues qu'une bande s'offre chez elle, les menaces et les candidats de ses lieux ; ou ceux qu'un monde ouvert écrit
 * lui-même (`troupesDuMondeOuvertSchema`, MyEdO/game#8129).
 */
import type { Livre } from '../data/schemas/catalogue/composition';
import type { ReglagesDeCampagne } from '../data/schemas/defs-scenes/reglages';
import { troupesDeCampagneSchema, troupesDuMondeOuvertSchema, type TroupesDeCampagne, type TroupesDuMondeOuvert } from '../data/schemas/defs-scenes/troupes';
import { garanti } from '../lib/garanti';
import { dureeEnJours, joursParSemaine, MINUTES_PER_DAY, toBrass, type ProfilsDeCompagnie, type RecrueDuProfil } from '../noyau/index';
import { composerLeJeu, documentDuJeu } from './catalogue';
import { niveauDeBase, type ProjetDeCampagne } from './jeuDeCampagne';
import type { JeuOuvert } from './partie';

type Recrue = RecrueDuProfil<Livre>;
type Profil = ProfilsDeCompagnie<Livre>[string];
type Rangee = TroupesDeCampagne['candidats'][number]['recrues'][number];
type RangeeDeFiche = Extract<Rangee, { creature: unknown }>;
type ProfilEcrit = TroupesDuMondeOuvert['profils'][number];
type Rivaux = NonNullable<ReglagesDeCampagne['niveaux'][number]['rivaux']>;

const SANS_LE_SOU = { gold: 0, silver: 0, brass: 0 };

/** Le métier d'une recrue : la créature de sa fiche, ou sa carrière. */
const metierDe = (r: Recrue): string => ('fiche' in r ? r.fiche.ref : r.carriere);

/** La recrue du bestiaire que dit la rangée `r`, sans dire si elle mène la bande. */
function recrueDeFiche({ creature: ref, nom, porte, gabarits, carrieres, talentsDeCarriere, competencesDeCarriere, dotationsDeCarriere }: Omit<RangeeDeFiche, 'count' | 'chef'>): Recrue {
  const parcours = carrieres && { carrieres, ...(talentsDeCarriere && { talentsDeCarriere }), ...(competencesDeCarriere && { competencesDeCarriere }), ...(dotationsDeCarriere && { dotationsDeCarriere }) };
  return { fiche: { ref, ...(nom && { nom }), ...(parcours && { parcours }), ...(gabarits && { gabarits }), ...(porte && { porte }) } } as unknown as Recrue;
}

/** Les recrues que dit la rangée `r`, un franc-tireur pris à la liste `francs`. */
function recruesDe(r: Rangee, francs: TroupesDeCampagne['francs']): Recrue[] {
  if ('franc' in r) {
    const { id: ref, ...parcours } = garanti(francs.find((f) => f.id === r.franc), r.franc, 'franc-tireur');
    return [{ fiche: { ref, parcours } } as unknown as Recrue];
  }
  const { count = 1, chef, ...reste } = r;
  const recrue = (): Recrue => {
    if ('creature' in reste) return { ...recrueDeFiche(reste), ...(chef && { chef }) };
    const { niveau = 1, px = 0, ...metier } = reste;
    return { ...metier, ...(chef && { chef, important: true }), budget: { px, argent: SANS_LE_SOU, naissance: niveau } } as unknown as Recrue;
  };
  return Array.from({ length: count }, recrue);
}

/** Les troupes `document` d'un jeu composé par `composition` et réglé par `reglages`, lues dans `fichier` ; lève leurs fautes. Ce que `ProjetDeCampagne` en attend : les profils de
 *  ses compagnies, dont celui des recrues que chaque bande s'offre chez elle (`recrues-<bande>`), ceux des bandes que mène l'IA à un niveau (`rangs` de leur liste, `enPlus` compris, leur élite et leurs
 *  francs-tireurs seulement sans `troupiers`), et les hommes que la semaine 0 prête à une faction, les premiers de sa liste derrière son chef, sauf ceux des métiers `jamais`. */
export function troupesDuJeu<L extends Livre>(document: unknown, fichier: string, composition: JeuOuvert<L>['composition'], reglages: ReglagesDeCampagne): Pick<ProjetDeCampagne<L>, 'profils' | 'auNiveau' | 'troupe'> {
  const catalogue = composerLeJeu(composition);
  const { recompense, marche, francs, bandes, menaces, candidats } = documentDuJeu(troupesDeCampagneSchema, document, fichier, catalogue);
  const recrues = (rangees: readonly Rangee[]): Recrue[] => rangees.flatMap((r) => recruesDe(r, francs));
  // Un profil sans ordres garde son lieu, ou n'est que des candidats. CRB 076 l.129
  const profil = (liste: readonly Recrue[]): Profil => ({ effectif: liste.length, recrues: liste, periode: joursParSemaine(catalogue) * MINUTES_PER_DAY, recompense });
  const listes = new Map(bandes.map((b) => [b.id as string, recrues(b.recrues)])), places = new Map(bandes.map((b) => [b.id as string, b.places]));
  const auNiveau = ({ rangs, effectif, troupiers }: Rivaux): Record<string, Profil> => Object.fromEntries(bandes.map(({ id, recrues: rangees, buts, francs: loues, enPlus = 0 }) => {
    const elite = (r: Rangee) => 'niveau' in r && (r.niveau ?? 1) > 1;
    const liste = recrues(troupiers ? rangees.filter((r, k) => k === 0 || !elite(r)) : rangees).slice(0, effectif + enPlus), depart = rangs + enPlus;
    return [id, { ...profil(liste), recrues: [...liste.slice(0, depart), ...(troupiers ? [] : recrues(loues.map((franc) => ({ franc })))), ...liste.slice(depart)], renforts: liste.length, depart, ordres: { buts, ...marche } }];
  }));
  const profils = {
    ...auNiveau(garanti(niveauDeBase(reglages).rivaux, 'rivaux', 'règle du niveau de base')),
    ...Object.fromEntries([...listes].map(([id, liste]) => [`recrues-${id}`, { ...profil(liste), places: places.get(id) }])),
    ...Object.fromEntries(menaces.map(({ id, taille, recrues: r }) => [id, { ...profil(recrues(r)), menace: taille }])),
    ...Object.fromEntries(candidats.map(({ id, recrues: r }) => [id, profil(recrues(r))])),
  };
  const { jamais, pretes } = reglages.semaineZero;
  return {
    profils: profils as unknown as ProfilsDeCompagnie<L>,
    auNiveau: (rivaux) => auNiveau(rivaux) as unknown as ProfilsDeCompagnie<L>,
    troupe: (faction) => garanti(listes.get(faction), faction, 'liste de la bande').slice(1).filter((r) => !jamais.includes(metierDe(r))).slice(0, pretes) as unknown as readonly RecrueDuProfil<L>[],
  };
}

/** Les recrues que dit la rangée `r` d'un monde ouvert (`RecrueDuProfil`). */
function recruesDuMondeOuvert(r: ProfilEcrit['recrues'][number]): Recrue[] {
  const { count = 1, ...reste } = r;
  return Array.from({ length: count }, () => {
    if ('creature' in reste) return recrueDeFiche(reste);
    const { niveau, px = 0, argent = SANS_LE_SOU, ...metier } = reste;
    return { ...metier, ...(niveau === undefined ? { budget: { px, argent } } : { niveau }) } as unknown as Recrue;
  });
}

/** Les ordres `ordres` d'un profil, à la marche `commune` hors de ce qu'ils y changent. */
function ordresDuMondeOuvert({ sansRepli, ...propres }: NonNullable<ProfilEcrit['ordres']>, commune: TroupesDuMondeOuvert['marche']): NonNullable<Profil['ordres']> {
  const { seuilDeRepli, contratMin, reserve, ...marche } = { ...commune, ...propres };
  return { ...marche, ...(!sansRepli && { seuilDeRepli }), ...(contratMin && { contratMin: toBrass(contratMin) }), ...(reserve && { reserve: toBrass(reserve) }) };
}

/** Les profils des compagnies d'un monde ouvert composé par `composition`, de ses troupes `document` lues dans `fichier` ; lève leurs fautes. MyEdO/game#8129 */
export function profilsDuMondeOuvert<L extends Livre>(document: unknown, fichier: string, composition: JeuOuvert<L>['composition']): ProfilsDeCompagnie<L> {
  const catalogue = composerLeJeu(composition);
  const { periode: commune, recompense, marche, profils } = documentDuJeu(troupesDuMondeOuvertSchema, document, fichier, catalogue);
  return Object.fromEntries(profils.map(({ id, recrues: rangees, periode = commune, ordres, troupe, engins, vehicules, accueille }) => {
    const recrues = rangees.flatMap(recruesDuMondeOuvert);
    return [id, {
      effectif: recrues.length, recrues, periode: dureeEnJours(periode, catalogue) * MINUTES_PER_DAY, recompense,
      ...(ordres && { ordres: ordresDuMondeOuvert(ordres, marche) }), ...(troupe && { troupe }), ...(engins && { engins }), ...(vehicules && { vehicules }), ...(accueille && { accueille }),
    }];
  })) as unknown as ProfilsDeCompagnie<L>;
}
