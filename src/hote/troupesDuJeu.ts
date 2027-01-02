/**
 * LES PROFILS DES COMPAGNIES D'UN JEU DE CAMPAGNE, FAITS DE SES TROUPES (MyEdO/game#5215) : de son `troupes.json` (`troupesDeCampagneSchema`), les bandes que mène
 * l'IA à chaque niveau de difficulté, les recrues qu'une bande s'offre chez elle, les menaces et les candidats de ses lieux.
 */
import type { Livre } from '../data/schemas/catalogue/composition';
import type { ReglagesDeCampagne } from '../data/schemas/defs-scenes/reglages';
import { troupesDeCampagneSchema, type TroupesDeCampagne } from '../data/schemas/defs-scenes/troupes';
import { rapportDeFautes, validateDocument } from '../data/schemas/validate';
import { garanti } from '../lib/garanti';
import { joursParSemaine, MINUTES_PER_DAY, type ProfilsDeCompagnie, type RecrueDuProfil } from '../noyau/index';
import { composerLeJeu } from './catalogue';
import { niveauDeBase, type ProjetDeCampagne } from './jeuDeCampagne';
import type { JeuOuvert } from './partie';

type Recrue = RecrueDuProfil<Livre>;
type Profil = ProfilsDeCompagnie<Livre>[string];
type Rangee = TroupesDeCampagne['candidats'][number]['recrues'][number];
type Rivaux = NonNullable<ReglagesDeCampagne['niveaux'][number]['rivaux']>;

/** Le métier d'une recrue : la créature de sa fiche, ou sa carrière. */
const metierDe = (r: Recrue): string => ('fiche' in r ? r.fiche.ref : r.carriere);

/** Les recrues que dit la rangée `r`, un franc-tireur pris à la liste `francs`. */
function recruesDe(r: Rangee, francs: TroupesDeCampagne['francs']): Recrue[] {
  if ('franc' in r) {
    const { id: ref, ...parcours } = garanti(francs.find((f) => f.id === r.franc), r.franc, 'franc-tireur');
    return [{ fiche: { ref, parcours } } as unknown as Recrue];
  }
  const { count = 1, chef, ...reste } = r;
  const recrue = (): Recrue => {
    if ('creature' in reste) {
      const { creature: ref, nom, porte, carrieres, talentsDeCarriere, competencesDeCarriere, dotationsDeCarriere } = reste;
      const parcours = carrieres && { carrieres, ...(talentsDeCarriere && { talentsDeCarriere }), ...(competencesDeCarriere && { competencesDeCarriere }), ...(dotationsDeCarriere && { dotationsDeCarriere }) };
      return { fiche: { ref, ...(nom && { nom }), ...(parcours && { parcours }), ...(porte && { porte }) }, ...(chef && { chef }) } as unknown as Recrue;
    }
    const { niveau = 1, px = 0, ...metier } = reste;
    return { ...metier, ...(chef && { chef, important: true }), budget: { px, argent: { gold: 0, silver: 0, brass: 0 }, naissance: niveau } } as unknown as Recrue;
  };
  return Array.from({ length: count }, recrue);
}

/** Les troupes `document` d'un jeu composé par `composition` et réglé par `reglages`, lues dans `fichier` ; lève leurs fautes. Ce que `ProjetDeCampagne` en attend : les profils de
 *  ses compagnies, dont celui des recrues que chaque bande s'offre chez elle (`recrues-<bande>`), ceux des bandes que mène l'IA à un niveau (`rangs` de leur liste, `enPlus` compris, leur élite et leurs
 *  francs-tireurs seulement sans `troupiers`), et les hommes que la semaine 0 prête à une faction, les premiers de sa liste derrière son chef, sauf ceux des métiers `jamais`. */
export function troupesDuJeu<L extends Livre>(document: unknown, fichier: string, composition: JeuOuvert<L>['composition'], reglages: ReglagesDeCampagne): Pick<ProjetDeCampagne<L>, 'profils' | 'auNiveau' | 'troupe'> {
  const catalogue = composerLeJeu(composition);
  const fautes = validateDocument(troupesDeCampagneSchema, document, catalogue);
  if (fautes) throw new Error(rapportDeFautes(fichier, fautes));
  const { recompense, marche, francs, bandes, menaces, candidats } = document as TroupesDeCampagne;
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
