/**
 * LES HÉROS PRÊTS D'UNE CAMPAGNE (MyEdO/game#7827), que le projet offre à qui n'en crée pas un. Un héros prêt est un
 * brouillon de création levé dans la partie, aux mêmes règles que celui que le joueur compose.
 */
import {
  brouillonDeLaPartie,
  carrieresOffertes,
  entreeDe,
  humanizeRefus,
  rubriquesDeLaPage,
  withCareer,
  withClasse,
  withSpecies,
  type Catalogue,
  type CreatorDraft,
  type Partie,
} from '../noyau/index';
import { garanti } from '../lib/garanti';
import { SEXES } from '../lib/sexe';
import { enTexte } from '../lib/enTexte';

/** Un individu de l'Espèce `id` : sa race au singulier, et sa lignée. */
export function individuDeLEspece(id: string, cat: Catalogue): string {
  const sp = garanti(entreeDe('species', id, cat), id, 'espèce d’un personnage');
  const { individu } = garanti(entreeDe('races', sp.refChar.id, cat), sp.refChar.id, 'race d’une espèce');
  return sp.variant ? `${individu} (${sp.variant})` : individu;
}

/** Un héros prêt : son nom, son Espèce et sa Carrière, et qui il est (`desc`). */
export interface HerosPret { readonly id: string; readonly nom: string; readonly sexe: 'M' | 'F'; readonly espece: string; readonly carriere: string; readonly desc: string }

/** Le brouillon neuf d'un héros aux choix `p`, de graine `graine` et de rang `rang` ; un nom vide se tire avec le reste. */
export function brouillonAuxChoix(p: Pick<HerosPret, 'nom' | 'sexe' | 'espece' | 'carriere'>, graine: number, rang: number, cat: Catalogue): CreatorDraft {
  const depart = withCareer(withSpecies(brouillonDeLaPartie(graine, rang, cat), p.espece, cat), p.carriere);
  return { ...depart, label: p.nom, apparence: { ...depart.apparence, sex: p.sexe } };
}

/** Le brouillon `d` levé dans la partie jusqu'à sa présentation ; lève le refus de la création. */
export function leverLeHeros(partie: Pick<Partie, 'leverLeBrouillon' | 'etat'>, d: CreatorDraft): CreatorDraft {
  const leve = partie.leverLeBrouillon(d, 'presentation');
  if ('refus' in leve) throw new Error(humanizeRefus(leve.refus, partie.etat().catalogue));
  return leve;
}

/** Ce qu'un joueur choisit de son personnage : son peuple, sa classe et son métier, son sexe. */
export type ChoixDuPersonnage = 'espece' | 'classe' | 'carriere' | 'sexe';

/** Une entrée d'un choix, son id vide pour toutes les classes. */
export interface EntreeDeChoix { id: string; nom: string; choisie: boolean }

/** Le brouillon `d` après le choix `choix` de `id` ; un métier que le nouveau peuple n'exerce pas laisse le premier de sa
 *  classe, sinon le premier offert. */
export function apresLeChoix(d: CreatorDraft, choix: ChoixDuPersonnage, id: string, cat: Catalogue): CreatorDraft {
  if (choix === 'classe') return withClasse(d, id || null);
  if (choix === 'carriere') return withCareer(d, id);
  if (choix === 'sexe') return { ...d, apparence: { ...d.apparence, sex: garanti(SEXES.find((s) => s === id), id, 'sexe') } };
  const classe = carrieresOffertes(d, cat).find((c) => c.id === d.careerId)?.class.id;
  const neuf = withSpecies(d, id, cat);
  const offertes = carrieresOffertes(neuf, cat);
  return offertes.some((c) => c.id === d.careerId) ? neuf : withCareer(neuf, (offertes.find((c) => c.class.id === classe) ?? offertes[0]).id);
}

/** Les choix que le brouillon `d` offre : les peuples et les lignées de celui qui est choisi, les classes et les métiers de
 *  celle qui est ouverte. */
export function choixDuPersonnage(d: CreatorDraft, cat: Catalogue): Record<'peuples' | 'lignees' | 'classes' | 'metiers', EntreeDeChoix[]> {
  const options = (page: 'species' | 'career', rubrique: string): EntreeDeChoix[] => rubriquesDeLaPage(d, page, {}, cat)
    .flatMap((r) => (r.genre === 'choix' && r.id === rubrique ? r.options : []))
    .flatMap((o) => (o.genre === 'nom' ? [{ id: enTexte(o.geste.args[0]), nom: o.nom, choisie: o.choisie }] : []));
  const parNom = (l: EntreeDeChoix[]) => l.sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  return { peuples: options('species', 'famille'), lignees: parNom(options('species', 'lignee')), classes: options('career', 'classe'), metiers: parNom(options('career', 'carriere')) };
}

/** Un texte de présentation en une phrase ou deux : son chapeau en italique, sinon ses deux premières phrases. */
export function accroche(texte: string): string {
  const [premier] = texte.trim().split(/\n/);
  return /^\*.*\*\.?$/.test(premier) ? premier.replace(/\*/g, '') : premier.replace(/\*/g, '').split(/(?<=[.!?…])\s+(?=[A-ZÀÉÈÊÎÔ«])/).slice(0, 2).join(' ');
}
