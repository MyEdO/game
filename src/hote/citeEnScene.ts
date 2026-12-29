/**
 * LA CITÉ VUE DU CAMP (`campEnVue`, MyEdO/game#7875) : la carte où la bande choisit sa semaine. Chaque lieu à sa place, avec qui s'y voit et
 * ce qu'il rapporte ; celui que l'on choisit, dit en phrases, et ce qui s'y ordonne. Lecteur PUR.
 */
import {
  argentEnMots, campEnVue, catalogueDu, compagnieParId, entreeDe, fromBrass, humanizeRefus, iconeDeLObjet, jourImperial, joursDuTour, MINUTES_PER_DAY, objectifEnTete, objectifsDeLaPartie, toDate,
  type ApportDuLieu, type CampEnVue, type Catalogue, type CompagnieDuPlan, type GesteFermable, type Jeu, type LieuVuDuCamp, type PlanMisEnPage,
} from '../noyau/index';
import { enPhrase, listeEt, nomEtNombre, pluriel, t } from '../i18n';
import type { Jeu as JeuDeLHote } from './elements';
import { aAlleger, pisteEnScene, type DepartEnScene } from './enScene';
import { quandDuMonde } from './projection';

type Partie = Jeu & { readonly catalogue?: Catalogue };

/** Un ordre ou un passage : ce qu'il est, ce qu'il coûte ou rapporte, la raison qui le ferme ; `semaine` : il la prend ; `partir` : le lieu où il mène le groupe. */
export interface GesteDeLaCite { id: string; nom: string; precision: string; refus: string | null; semaine: boolean; jeu: JeuDeLHote; partir?: string }

/** Un lieu de la cité, à sa place en fractions du plan : le camp, un lieu où l'on peut aller, ou trop loin ; à qui il est (`couleur`), qui s'y
 *  voit (`dessous`), les icônes de ce qu'il rapporte et ouvre. */
export interface LieuDeLaCite { id: string; nom: string; x: number; y: number; etat: 'camp' | 'offert' | 'loin'; sien: boolean; couleur: string | null; dessous: string | null; signes: string[] }

/** Le lieu choisi : à qui il est, ce qui s'en dit, une phrase chacun, ce qui s'y fait, et le membre à alléger d'abord pour y aller. */
export interface QuartierChoisi { id: string; titre: string; tenant: string; phrases: string[]; gestes: GesteDeLaCite[]; aAlleger: DepartEnScene['aAlleger'] }

export interface CiteEnScene {
  lieux: LieuDeLaCite[];
  choisi: QuartierChoisi;
  /** Le geste qui ramène au camp la bande passée chez elle ; `null` à son camp. */
  revenir: GesteDeLaCite | null;
  semaine: { titre: string; dates: string };
}

const jeuDe = ({ geste }: Pick<GesteFermable, 'geste'>): JeuDeLHote => ({ type: geste.verbe, args: [...geste.args] }) as JeuDeLHote;

/** Les bandes du plan `monde` autres que celle du groupe et que des recrues à prendre (`Compagnie.candidats`), au lieu `lieu` : en vue, ou vues là pour la dernière fois. */
export function bandesAuLieu(s: Partie, monde: PlanMisEnPage, lieu: string): { ici: CompagnieDuPlan[]; vues: CompagnieDuPlan[] } {
  const la = monde.compagnies.filter((c) => c.id !== s.compagnieDuGroupe && !compagnieParId(s, c.id)?.candidats && 'lieu' in c.ou && c.ou.lieu === lieu);
  return { ici: la.filter((c) => c.vueLe === undefined), vues: la.filter((c) => c.vueLe !== undefined) };
}
const bandeEtNombre = (c: CompagnieDuPlan): string => (c.effectif > 1 ? `${c.nom}, ${c.effectif}` : c.nom);

const RISQUES = { mineure: 'ecran.cite.risque.mineure', moderee: 'ecran.cite.risque.moderee', majeure: 'ecran.cite.risque.majeure' } as const;
/** Combien d'objets d'un tirage se nomment avant de se compter. */
const OBJETS_NOMMES = 4;

const objetEnMots = ({ objet, n }: { objet: string; n: number }, cat: Catalogue): string => nomEtNombre({ nom: entreeDe('trappings', objet, cat)?.label ?? objet, nombre: n });
function tirageEnMots(objets: { objet: string; n: number }[], cat: Catalogue): string {
  const noms = [...new Set(objets.map((o) => objetEnMots(o, cat)))], reste = noms.length - OBJETS_NOMMES;
  return t('ecran.cite.rapporte.tirage', { objets: reste > 1 ? t('ecran.cite.rapporte.autres', { objets: noms.slice(0, OBJETS_NOMMES).join(', '), n: reste, s: pluriel(reste) }) : listeEt(noms) });
}

/** Ce que rapporte un lieu à qui le tient, en phrases : ses gains d'une phrase, puis chaque risque. */
export function apportsEnPhrases(apports: readonly ApportDuLieu[], cat: Catalogue): string[] {
  const gains = apports.flatMap((a) => (a.genre === 'bourse' ? [argentEnMots(fromBrass(a.sous))] : a.genre === 'objet' ? [objetEnMots(a, cat)] : a.genre === 'tirage' ? [tirageEnMots(a.objets, cat)] : []));
  return [
    ...(gains.length ? [t('ecran.cite.rapporte', { gains: listeEt(gains) })] : []),
    ...apports.flatMap((a) => (a.genre === 'exposition' ? [t(RISQUES[a.niveau])] : a.genre === 'hostilite' ? [t('ecran.cite.hostile', { faction: enPhrase(entreeDe('factions', a.faction, cat)?.label ?? a.faction) })] : [])),
  ];
}

/** Les icônes de ce qu'un lieu rapporte et ouvre, chacune une fois. */
function signesDuLieu({ apports, ouvertures }: LieuVuDuCamp, cat: Catalogue): string[] {
  const deLObjet = (objet: string): string => iconeDeLObjet({ trappingId: objet }, cat);
  return [...new Set([
    ...apports.flatMap((a) => (a.genre === 'bourse' ? ['ressource/bourse'] : a.genre === 'objet' ? [deLObjet(a.objet)] : a.genre === 'tirage' && a.objets.length ? [deLObjet(a.objets[0].objet)] : [])),
    ...(ouvertures.some((o) => o.recrute) ? ['outil-de-carte/personnage'] : []),
  ])];
}

/** Ce qui s'ordonne au lieu `l`, puis y passer, y envoyer un éclaireur, puis suivre chaque bande qui s'y tient. */
function gestesDuLieu(s: Partie, l: LieuVuDuCamp, ici: readonly CompagnieDuPlan[], cat: Catalogue): GesteDeLaCite[] {
  const mots = {
    sortir: { nom: t(l.sien ? 'ecran.cite.garder' : 'ecran.cite.aller'), precision: t(ici.length ? 'ecran.cite.aller.bataille' : 'ecran.cite.aller.fouille') },
    embusquer: { nom: t('ecran.cite.guetter'), precision: t('ecran.cite.guetter.effet') },
    camper: { nom: t('ecran.cite.camper'), precision: t(ici.length && !l.treve ? 'ecran.cite.camper.bataille' : 'ecran.cite.camper.effet') },
  };
  return [
    ...l.gestes.map((g) => ({ id: g.ordre, ...mots[g.ordre], refus: humanizeRefus(g.refus, cat), semaine: true, jeu: jeuDe(g) })),
    ...passageAuLieu(l, cat),
    ...(l.eclairer ? [{ id: 'eclairer', nom: t('ecran.cite.eclairer'), precision: t('ecran.cite.eclairer.effet', { heros: l.eclairer.heros, chances: l.eclairer.chances }), refus: humanizeRefus(l.eclairer.refus, cat), semaine: false, jeu: jeuDe(l.eclairer) }] : []),
    ...ici.flatMap((c) => {
      const piste = pisteEnScene(s, c);
      return piste ? [{ id: `suivre/${c.id}`, nom: t('ecran.cite.suivre', { bande: c.nom }), precision: t('ecran.cite.suivre.effet'), refus: piste.refus, semaine: true, jeu: piste.jeu }] : [];
    }),
  ];
}

/** Passer sans attendre au lieu `l` que l'on tient, s'il ouvre quelque chose. */
const passageAuLieu = ({ passer, ouvertures }: LieuVuDuCamp, cat: Catalogue): GesteDeLaCite[] =>
  (passer && ouvertures.length ? [{ id: 'passer', nom: t('ecran.cite.passer'), precision: t('ecran.cite.passer.effet'), refus: humanizeRefus(passer.refus, cat), semaine: false, jeu: jeuDe(passer) }] : []);

/** Le geste qui ramène au camp la bande passée chez elle. */
const retourAuCamp = ({ revenir }: CampEnVue, cat: Catalogue): GesteDeLaCite | null =>
  revenir && { id: 'revenir', nom: t('ecran.cite.revenir'), precision: '', refus: humanizeRefus(revenir.refus, cat), semaine: false, jeu: jeuDe(revenir) };

/** Le camp choisi : le repaire perdu et qui le tient, les quartiers que la bande tient et ce que chacun ouvre, où elle passe sans attendre. */
function campChoisi(vue: CampEnVue, monde: PlanMisEnPage, noms: ReadonlyMap<string, string>, cat: Catalogue): QuartierChoisi {
  const { camp, lieux } = vue, siens = lieux.filter((l) => l.sien);
  return {
    id: camp, titre: t('ecran.cite.votreCamp'), tenant: vue.logis ?? noms.get(camp) ?? '', phrases: [...lieux.filter((l) => l.perdu).map((l) => {
      const lieu = noms.get(l.id) ?? l.id, tenant = monde.lieux.find((x) => x.id === l.id)?.tenant?.nom;
      return tenant ? t('ecran.cite.repaireA', { lieu, tenant }) : t('ecran.cite.repaire', { lieu });
    }), ...(siens.length ? [] : [t('ecran.cite.sansQuartier')])],
    aAlleger: null, gestes: siens.flatMap((l) => passageAuLieu(l, cat).map((g) => ({ ...g, id: `passer/${l.id}`, nom: noms.get(l.id) ?? l.id, precision: listeEt(l.ouvertures.map((o) => o.nom)) }))),
  };
}

/** Le lieu `l` choisi, dit au joueur. */
function quartierChoisi(s: Partie, monde: PlanMisEnPage, l: LieuVuDuCamp, noms: ReadonlyMap<string, string>, cat: Catalogue): QuartierChoisi {
  const { ici, vues } = bandesAuLieu(s, monde, l.id), nom = noms.get(l.id) ?? l.id;
  const tenant = monde.lieux.find((x) => x.id === l.id)?.tenant?.nom;
  const maFaction = entreeDe('factions', compagnieParId(s, s.compagnieDuGroupe)?.faction, cat);
  return {
    id: l.id, titre: nom,
    tenant: l.sien ? t('ecran.cite.aVous') : l.treve ? t('ecran.cite.treve') : tenant ? t('ecran.lieuTenu.tenant', { tenant }) : t('ecran.lieuTenu.sansTenant'),
    phrases: [
      ...(ici.length ? [t('ecran.cite.enVue', { bandes: listeEt(ici.map((c) => enPhrase(bandeEtNombre(c)))) })] : []),
      ...vues.map((c) => t('ecran.cite.dejaVue', { bande: bandeEtNombre(c), quand: quandDuMonde(c.vueLe!) })),
      ...vues.flatMap((c) => (c.composition?.length ? [t('ecran.cite.composition', { bande: c.nom, hommes: listeEt([...new Set(c.composition)].map((nom) => nomEtNombre({ nom, nombre: c.composition!.filter((x) => x === nom).length }))) })] : [])),
      ...(l.eclaireur ? [t('ecran.cite.eclaireur', { heros: l.eclaireur })] : []),
      ...(l.perdu ? [t('ecran.cite.perdu')] : []),
      ...(l.ferme ? [maFaction ? t('ecran.cite.ferme', { lieu: nom, bande: enPhrase(maFaction.label) }) : t('ecran.cite.fermeAVous')] : []),
      ...apportsEnPhrases(l.apports, cat),
      ...(l.ouvertures.length && !l.ferme ? [t(l.treve ? 'ecran.cite.trouve' : 'ecran.cite.ouvre', { lieux: listeEt(l.ouvertures.map((o) => (o.recrute ? t('ecran.cite.recrute', { lieu: enPhrase(o.nom) }) : enPhrase(o.nom)))) })] : []),
      ...(l.mene.length && !l.ferme ? [t('ecran.cite.mene', { lieux: listeEt(l.mene.map((id) => enPhrase(noms.get(id) ?? id))) })] : []),
      ...(l.aPortee || l.ferme ? [] : [t('ecran.cite.loin')]),
    ],
    gestes: gestesDuLieu(s, l, ici, cat), aAlleger: l.gestes.map((g) => aAlleger(s, g.refus)).find((m) => m) ?? null,
  };
}

/** Le lieu où mène l'objectif en tête. */
export const lieuDeLObjectif = (s: Partie): string | undefined => objectifEnTete(objectifsDeLaPartie(s.objectives))?.vers?.lieu.id;

/** Le lieu que l'écran choisit de lui-même : celui de l'objectif s'il est à portée, sinon le premier où l'on sort, ou qui dit pourquoi l'on ne sort pas, sinon le camp. */
function lieuParDefaut(s: Partie, { camp, lieux }: CampEnVue): string {
  const but = lieuDeLObjectif(s);
  const voisins = lieux.filter((l) => l.gestes.some((g) => g.ordre === 'sortir')), ouverts = voisins.filter((l) => l.gestes.some((g) => g.ordre === 'sortir' && g.refus === null));
  const offerts = ouverts.length ? ouverts : voisins;
  return (offerts.find((l) => l.id === but) ?? offerts.find((l) => !l.sien) ?? offerts[0])?.id ?? camp;
}

/** Les dates d'une période de `jours` jours ouverte à la minute `debut`, de son premier jour au dernier, le mois et l'année dits une fois. */
export function datesDeLaPeriode(debut: number, jours: number, cat: Catalogue): string {
  const [a, b] = [debut, debut + (jours - 1) * MINUTES_PER_DAY].map((m) => toDate(m, cat));
  const memeMois = !a.intercalaire && !b.intercalaire && a.mois.nom === b.mois.nom && a.annee === b.annee;
  return t('ecran.semaine.dates', { du: memeMois ? String(a.jour) : a.intercalaire ? a.intercalaire.nom : `${a.jour} ${a.mois.nom}`, au: jourImperial(b) });
}

/** La semaine en cours : son numéro et ses dates. */
function semaineEnCours(s: Partie): CiteEnScene['semaine'] {
  const { numero, debut } = s.tourDeCampagne!, catalogue = catalogueDu(s);
  return { titre: t('ecran.cite.semaine', { n: numero }), dates: datesDeLaPeriode(debut, joursDuTour({ ...s, catalogue }), catalogue) };
}

/** La cité sur le plan `monde`, le lieu `choisi` (`null` : `lieuParDefaut`) ouvert ; `null` sans camp. PUR. */
export function citeEnScene(s: Partie, monde: PlanMisEnPage, choisi: string | null = null): CiteEnScene | null {
  const cat = catalogueDu(s);
  const vue = campEnVue({ ...s, catalogue: cat });
  if (!vue) return null;
  const noms = new Map(monde.lieux.map((l) => [l.id, l.nom]));
  const lieux = new Map(vue.lieux.map((l) => [l.id as string, l]));
  const ouvert = choisi ?? lieuParDefaut(s, vue);
  const quartier = lieux.get(ouvert);
  return {
    lieux: monde.lieux.flatMap(({ id, nom, x, y, tenant }): LieuDeLaCite[] => {
      if (id === vue.camp) return [{ id, nom: t('ecran.cite.votreCamp'), x, y, etat: 'camp', sien: true, couleur: null, dessous: vue.logis ?? nom, signes: [] }];
      const l = lieux.get(id);
      if (!l) return [];
      const { ici } = bandesAuLieu(s, monde, id);
      return [{
        id, nom, x, y, etat: l.aPortee ? 'offert' : 'loin', sien: l.sien, couleur: tenant?.couleur ?? null,
        dessous: l.ferme ? t('ecran.cite.fermeAVous') : ici.length ? listeEt(ici.map((c) => enPhrase(bandeEtNombre(c)))) : l.aPortee ? t(l.sien ? 'ecran.cite.aVous' : 'ecran.cite.personne') : null, signes: l.aPortee ? signesDuLieu(l, cat) : [],
      }];
    }),
    choisi: quartier ? quartierChoisi(s, monde, quartier, noms, cat) : campChoisi(vue, monde, noms, cat),
    revenir: retourAuCamp(vue, cat),
    semaine: semaineEnCours(s),
  };
}

/** Ce que la scène dit de la semaine d'une bande qui vit à son camp : son `id`, la semaine en cours, combien de lieux sont `aPortee`, si l'un de ses
 *  `quartiers` lui ouvre quelque chose, et le geste qui l'y ramène quand elle est passée chez elle ; `null` sans camp. PUR. */
export function campEnScene(s: Partie): Pick<CiteEnScene, 'revenir' | 'semaine'> & { id: string; aPortee: number; quartiers: boolean } | null {
  const cat = catalogueDu(s), vue = campEnVue({ ...s, catalogue: cat });
  return vue && { id: vue.camp, revenir: retourAuCamp(vue, cat), semaine: semaineEnCours(s), aPortee: vue.lieux.filter((l) => l.aPortee).length, quartiers: vue.lieux.some((l) => passageAuLieu(l, cat).length) };
}
