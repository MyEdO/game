/** CE QUE LE GUIDE D'UNE VILLE SAIT (MyEdO/game#7261) : les adresses, les habitants, les événements et les vues que sert sa donnée, ce que le visiteur en connaît, et
 *  la fiche de chacun, à leurs ids. PUR. */
import type { CarnetDeVisite } from '../../src/hote/carnetDeVisite';
import type { AdresseDeVille, EvenementEnVue, Panorama, Presence } from '../immersion/immersion';
import type { FicheDuGuide, LigneDuGuide, PointDuGuide, RubriqueDuGuide } from '../kit/guideDeVille';
import { pourLeFiltre } from '../kit/saisies';

type Point = { x: number; z: number };
/** Une ville et son visiteur : son `carnet` s'il en tient un, sinon tout lui est connu ; `nommer`, le quartier d'un lieu de la carte ; `ici`, sa place. */
export interface VilleDuGuide {
  adresses: readonly AdresseDeVille[];
  /** Ceux qui ont une fiche, et les autres gens que le visiteur a rencontrés. */
  habitants: readonly Presence[];
  inconnus: readonly Presence[];
  evenements: readonly EvenementEnVue[];
  panoramas: readonly Panorama[];
  carnet: CarnetDeVisite | null;
  nommer: (lieu: string) => string | undefined;
  ici: Point | null;
}
export type OngletDuGuide = 'adresses' | 'habitants' | 'vues';
/** La clé d'une chose de la ville au guide. */
export const CLES = { adresse: (id: string) => `adresse/${id}`, habitant: (id: string) => `habitant/${id}`, vue: (id: string) => `vue/${id}` };

const ecart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const vue = ({ carnet }: VilleDuGuide, { id }: AdresseDeVille) => !carnet || carnet.adresses.includes(id);
const nommes = ({ habitants, carnet }: VilleDuGuide) => habitants.filter(({ fiche }) => !carnet || carnet.habitants.includes(fiche.id));
const rencontres = (v: VilleDuGuide) => [...nommes(v), ...v.inconnus];
const aDistance = ({ ici }: VilleDuGuide, p: Point) => (ici ? `à ${Math.round(ecart(ici, p))} m` : null);
const heure = (minute: number) => `${Math.floor(minute / 60) % 24} h${minute % 60 ? ` ${String(minute % 60).padStart(2, '0')}` : ''}`;
const proche = ({ adresses }: VilleDuGuide, p: Point) => adresses.reduce<AdresseDeVille | undefined>((a, b) => (!a || ecart(b.arrivee, p) < ecart(a.arrivee, p) ? b : a), undefined);
const joindre = (...dits: (string | null | undefined)[]) => dits.filter(Boolean).join(' · ') || null;

/** Le nom de l'endroit `p` : l'adresse la plus proche. */
export const nomDeLEndroit = (v: VilleDuGuide, p: Point): string => proche(v, p)?.nom ?? '';

/** Ce que le carnet compte, sur ce que la ville a à voir ; vide sans carnet. */
export function bilanDuCarnet(v: VilleDuGuide): string {
  if (!v.carnet) return '';
  const compte = (parmi: readonly AdresseDeVille[]) => `${parmi.filter((a) => vue(v, a)).length} sur ${parmi.length}`;
  const lieux = v.adresses.filter((a) => a.numero !== undefined), reperes = v.adresses.filter((a) => a.numero === undefined);
  return [lieux.length && `Lieux du guide : ${compte(lieux)}`, reperes.length && `Repères : ${compte(reperes)}`, v.habitants.length && `Habitants rencontrés : ${nommes(v).length} sur ${v.habitants.length}${v.inconnus.length ? `, et ${v.inconnus.length} ${v.inconnus.length > 1 ? 'autres' : 'autre'}` : ''}`,
    v.evenements.length && `Événements vus : ${v.evenements.filter((e) => v.carnet!.evenements.includes(e.id)).length} sur ${v.evenements.length}`].filter(Boolean).join(' · ');
}

/** Les lignes des `choses`, chacune sous la rubrique de son titre, dans leur ordre. */
function rubriques<T>(choses: readonly T[], titre: (x: T) => string, ligne: (x: T) => LigneDuGuide): RubriqueDuGuide[] {
  const parTitre = new Map<string, LigneDuGuide[]>();
  for (const x of choses) parTitre.set(titre(x), [...(parTitre.get(titre(x)) ?? []), ligne(x)]);
  return [...parTitre].map(([nom, lignes]) => ({ titre: nom, lignes }));
}
const ligneDAdresse = (v: VilleDuGuide) => (a: AdresseDeVille): LigneDuGuide => ({ cle: CLES.adresse(a.id), nom: a.nom, precision: joindre(a.numero ? `nᵒ ${a.numero}` : null, aDistance(v, a.arrivee)), connue: !!v.carnet && vue(v, a) });
const ligneDHabitant = ({ fiche }: Presence, precision = fiche.metier): LigneDuGuide => ({ cle: CLES.habitant(fiche.id), nom: fiche.nom, precision });
const HORS_DES_QUARTIERS = 'Autres repères';
const quartier = (v: VilleDuGuide, a: AdresseDeVille) => (a.lieu !== undefined && v.nommer(a.lieu)) || HORS_DES_QUARTIERS;

/** Les lignes de l'onglet `onglet` que retient `cherche`, sous leurs rubriques. */
export function rubriquesDuGuide(v: VilleDuGuide, onglet: OngletDuGuide, cherche: string): RubriqueDuGuide[] {
  const mots = pourLeFiltre(cherche.trim()), retenu = (...textes: (string | number | undefined)[]) => pourLeFiltre(textes.filter((x) => x !== undefined).join(' ')).includes(mots);
  if (onglet === 'vues') return rubriques(v.panoramas.filter((p) => retenu(p.nom)), () => 'Points de vue', (p) => ({ cle: CLES.vue(p.id), nom: p.nom }));
  if (onglet === 'habitants') return rubriques(rencontres(v).filter(({ fiche }) => retenu(fiche.nom, fiche.metier)), () => 'Habitants', (h) => ligneDHabitant(h));
  const parQuartier = rubriques(v.adresses.filter((a) => retenu(a.numero, a.nom, quartier(v, a))), (a) => quartier(v, a), ligneDAdresse(v)), aPart = ({ titre }: RubriqueDuGuide) => Number(titre === HORS_DES_QUARTIERS);
  return parQuartier.sort((a, b) => aPart(a) - aPart(b));
}

/** Ce qu'un habitant fait d'une adresse : au titre de sa fiche, et à la ligne de l'adresse. */
const TITRES: Record<Presence['habitudes'][number]['quoi'], string> = { emploi: 'Ouvrage', taverne: 'Tavernes', temple: 'Temples', marche: 'Marchés', promenade: 'Promenades', jeu: 'Jeux', aumone: 'Aumône' };
const Y_VIENT: typeof TITRES = { emploi: 'y travaille', taverne: 'y boit et y mange', temple: 'y prie', marche: 'y fait son marché', promenade: 's’y promène', jeu: 'y joue', aumone: 'y mange par charité' };

type Fiche = Omit<FicheDuGuide, 'cle' | 'aller' | 'gestes'>;
function ficheDAdresse(v: VilleDuGuide, a: AdresseDeVille): Fiche {
  const siens = new Set(v.evenements.filter((e) => e.adresse === a.id).map(({ id }) => id));
  const passants = rencontres(v).flatMap((h) => {
    const quoi = h.habitudes.filter(({ adresses }) => adresses.includes(a.id)).map((habitude) => Y_VIENT[habitude.quoi]), joue = h.fiche.evenements?.some(({ id }) => siens.has(id)) ? ['y prend part à l’événement'] : [];
    return quoi.length || joue.length ? [ligneDHabitant(h, [h.fiche.metier, ...quoi, ...joue].join(', '))] : [];
  });
  return {
    titre: a.nom, sousTitre: joindre(a.numero ? `nᵒ ${a.numero}` : null, a.lieu !== undefined && v.nommer(a.lieu) || null, aDistance(v, a.arrivee)),
    dits: [...(v.carnet && !vue(v, a) ? ['Vous n’y êtes pas encore passé.'] : []),
      ...v.evenements.filter((e) => e.adresse === a.id).map((e) => `${e.nom}, tous les jours de ${heure(e.debut)} à ${heure(e.fin)}${e.enCours ? ' : c’est en ce moment' : ''}.`)],
    rubriques: passants.length ? [{ titre: 'On y croise', lignes: passants }] : [],
  };
}
function ficheDHabitant(v: VilleDuGuide, { fiche, liens, journee, habitudes, ici }: Presence): Fiche {
  const noms = new Map(v.adresses.map((a) => [a.id, a])), tenus = v.evenements.filter((e) => fiche.evenements?.some(({ id }) => id === e.id));
  const loge = v.nommer(liens.quartier);
  return {
    titre: fiche.nom, sousTitre: fiche.metier,
    dits: [`${journee}.`, ...(loge ? [`Loge au quartier : ${loge}.`] : []), ici ? `En ce moment près de : ${nomDeLEndroit(v, ici)}${v.ici ? `, ${aDistance(v, ici)}` : ''}.` : 'N’est pas en ville à cette heure.'],
    rubriques: [...habitudes.map(({ quoi, adresses }) => ({ titre: TITRES[quoi], lignes: adresses.map((id) => ligneDAdresse(v)(noms.get(id)!)) })),
      ...(tenus.length ? [{ titre: 'Événements', lignes: tenus.map((e) => ({ ...ligneDAdresse(v)(noms.get(e.adresse)!), precision: `${e.nom}, de ${heure(e.debut)} à ${heure(e.fin)}` })) }] : [])],
  };
}

/** Une chose choisie au guide : sa fiche, et où elle est, `null` hors de la ville. */
export function choisieAuGuide(v: VilleDuGuide, cle: string | null): { fiche: Fiche; place: Point | null; adresse?: AdresseDeVille; panorama?: Panorama } | null {
  const adresse = v.adresses.find((a) => CLES.adresse(a.id) === cle), habitant = rencontres(v).find(({ fiche }) => CLES.habitant(fiche.id) === cle);
  const panorama = v.panoramas.find((p) => CLES.vue(p.id) === cle);
  if (adresse) return { fiche: ficheDAdresse(v, adresse), place: adresse.arrivee, adresse };
  if (habitant) return { fiche: ficheDHabitant(v, habitant), place: habitant.ici };
  return panorama ? { fiche: { titre: panorama.nom, sousTitre: 'Point de vue', dits: [], rubriques: [] }, place: null, panorama } : null;
}

/** Les points de la ville au plan : ses adresses, et les habitants connus qui sont dehors, de `habitants` choisis. */
export const pointsDuPlan = (v: VilleDuGuide, habitants: (h: Presence) => boolean): PointDuGuide[] => [
  ...v.adresses.map((a) => ({ cle: CLES.adresse(a.id), nom: a.nom, signe: a.numero === undefined ? '' : String(a.numero), connu: vue(v, a), x: a.arrivee.x, z: a.arrivee.z })),
  ...rencontres(v).filter(habitants).flatMap((h) => (h.ici ? [{ cle: CLES.habitant(h.fiche.id), nom: h.fiche.nom, signe: '', connu: true, habitant: true as const, ...h.ici }] : [])),
];
