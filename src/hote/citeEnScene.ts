/**
 * LA CITÉ VUE DU CAMP (`campEnVue`, MyEdO/game#7875) : la carte où la bande choisit sa semaine. Chaque lieu à sa place, avec qui s'y voit et
 * ce qu'il rapporte ; celui que l'on choisit, dit en pastilles, et ce qui s'y ordonne. Lecteur PUR.
 */
import {
  argentEnMots,
  campEnVue,
  catalogueDu,
  compagnieParId,
  entreeDe,
  libelleDe,
  refLabelSousCatalogue,
  fromBrass,
  humanizeOp,
  humanizeRefus,
  iconeDeLObjet,
  jourImperial,
  joursDuTour,
  MINUTES_PER_DAY,
  objectifEnTete,
  objectifsDeLaPartie,
  toDate,
  type CampEnVue,
  type Catalogue,
  type CompagnieDuPlan,
  type GesteFermable,
  type Jeu,
  type LieuVuDuCamp,
  type PlanMisEnPage,
  lieuDuNoeud,
  type EclaireurAuLieu,
} from '../noyau/index';
import { enPhrase, listeEt, nomEtNombre, pluriel, t } from '../i18n';
import { blasonDeLaFaction, type Blason, type Jeu as JeuDeLHote } from './elements';
import { aAlleger, pisteEnScene, type DepartEnScene } from './enScene';
import type { GroupeDePastilles, Pastille } from './pastille';
import { quandDuMonde } from './formesDeLaProjection';

type Partie = Jeu & { readonly catalogue?: Catalogue };

/** Un ordre ou un passage : ce qu'il est, ce qu'il coûte ou rapporte, la raison qui le ferme ; `semaine` : il la prend ; `partir` : le lieu où il mène le groupe. */
export interface GesteDeLaCite { id: string; nom: string; precision?: string; dit?: string; marque?: string; refus: string | null; semaine: boolean; jeu: JeuDeLHote; partir?: string }

/** Une chose qui distingue un lieu, à son icône ; `mal` : elle dessert. */
export interface SigneDuLieu { icone: string; mal: boolean }
/** Une bande sur la carte à son écu (`ecuDe`), son `nom`, et combien des siens s'y voient ; `null` : elle tient le lieu, nul des siens en vue. */
export interface BandeDuLieu { icone: string | Blason; nom: string; nombre: number | null }

/** Un lieu de la cité, à sa place en fractions du plan : le camp, un lieu où l'on peut aller, ou trop loin ; à qui il est (`couleur`), qui le
 *  tient et s'y voit (`bandes`), ce qui s'en dit d'autre (`dessous`), les `signes` de ce qu'on y gagne et ouvre, puis de ses effets et de ses dangers (`mal`). */
export interface LieuDeLaCite { id: string; nom: string; x: number; y: number; etat: 'camp' | 'offert' | 'loin'; sien: boolean; couleur: string | null; bandes: BandeDuLieu[]; dessous: string | null; signes: SigneDuLieu[] }

/** Le lieu choisi : ce qui le met à part (`tenant`), pourquoi l'on n'y va pas (`phrases`), qui s'y trouve, ce qu'on y gagne, ses effets et ses dangers (`atouts`), ce qui s'y fait, et le membre à alléger d'abord pour y aller. */
export interface QuartierChoisi { id: string; titre: string; tenant: string | null; phrases: string[]; atouts: GroupeDePastilles[]; gestes: GesteDeLaCite[]; aAlleger: DepartEnScene['aAlleger'] }

export interface CiteEnScene {
  lieux: LieuDeLaCite[];
  choisi: QuartierChoisi;
  /** Le geste qui ramène au camp la bande passée chez elle ; `null` à son camp. */
  revenir: GesteDeLaCite | null;
  semaine: { titre: string; dates: string };
}

/** Le geste du siège qui joue un geste du noyau. */
export const jeuDe = ({ geste }: Pick<GesteFermable, 'geste'>): JeuDeLHote => ({ type: geste.verbe, args: [...geste.args] }) as JeuDeLHote;

/** Les bandes du plan `monde` autres que celle du groupe et que des recrues à prendre (`Compagnie.candidats`), au lieu `lieu` : en vue, ou vues là pour la dernière fois. */
export function bandesAuLieu(s: Partie, monde: PlanMisEnPage, lieu: string): { ici: CompagnieDuPlan[]; vues: CompagnieDuPlan[] } {
  const la = monde.compagnies.filter((c) => c.id !== s.compagnieDuGroupe && !compagnieParId(s, c.id)?.candidats && 'lieu' in c.ou && c.ou.lieu === lieu);
  return { ici: la.filter((c) => c.vueLe === undefined), vues: la.filter((c) => c.vueLe !== undefined) };
}
const DANGERS = { mineure: 'ecran.cite.danger.corruption.mineure', moderee: 'ecran.cite.danger.corruption.moderee', majeure: 'ecran.cite.danger.corruption.majeure' } as const;
/** Combien d'objets d'un tirage se nomment avant de se compter. */
const OBJETS_NOMMES = 4;

const objetEnMots = ({ objet, n }: { objet: string; n: number }, cat: Catalogue): string => nomEtNombre({ nom: refLabelSousCatalogue('trappings', { id: objet }, undefined, cat), nombre: n });
function tirageEnMots(objets: { objet: string; n: number }[], cat: Catalogue): string {
  const noms = [...new Set(objets.map((o) => objetEnMots(o, cat)))], reste = noms.length - OBJETS_NOMMES;
  return reste > 1 ? t('ecran.cite.autres', { noms: noms.slice(0, OBJETS_NOMMES).join(', '), n: reste, s: pluriel(reste) }) : listeEt(noms);
}

/** Ce que le lieu `l` change pour la bande : ce qu'elle y gagne et y ouvre à le tenir, ses effets, ses dangers. */
function atoutsDuLieu({ apports, magie, ouvertures, ferme }: LieuVuDuCamp, cat: Catalogue): Record<'gains' | 'services' | 'effets' | 'dangers', Pastille[]> {
  const deLObjet = (objet: string): string => iconeDeLObjet({ trappingId: objet }, cat);
  const pastille = (sert: boolean) => (icone: string | undefined, nom: string, valeur: string): Pastille => ({ ...(icone && { icone }), nom, ...(valeur && { valeur }), ...(sert ? {} : { mal: true }) }), bon = pastille(true), mal = pastille(false);
  return {
    gains: apports.flatMap((a) => {
      switch (a.genre) {
        case 'bourse': return [bon('ressource/bourse', t('ecran.cite.gain.argent'), t('ecran.cite.gain.semaine', { gain: argentEnMots(fromBrass(a.sous)) }))];
        case 'objet': return [bon(deLObjet(a.objet), refLabelSousCatalogue('trappings', { id: a.objet }, undefined, cat), t('ecran.cite.gain.semaine', { gain: a.n }))];
        case 'tirage': return a.objets.length ? [bon(deLObjet(a.objets[0].objet), t('ecran.cite.gain.hasard'), tirageEnMots(a.objets, cat))] : [];
        case 'avantage': return [bon('interface/etoile', t('ecran.cite.gain.bande'), a.ops.map((o) => humanizeOp(o, cat)).join(', '))];
        default: return [];
      }
    }),
    services: ferme ? [] : ouvertures.map((o) => bon(o.recrute ? 'outil-de-carte/personnage' : o.icone, o.nom, [...(o.vend ? [o.vend] : []), ...(o.recrute ? [t('ecran.cite.recrues')] : [])].join(', '))),
    effets: magie.aides.map(({ vents, dr }) => {
      const domaines = vents.map((v) => entreeDe('domains', v, cat));
      return bon('magie/puissance', domaines.every((x) => x?.famille === 'chaos') ? t('ecran.cite.effet.magieNoire') : t('ecran.cite.effet.magie', { vents: listeEt(domaines.map((x, k) => x?.label ?? vents[k])) }), t('ecran.cite.effet.focalisation', { dr }));
    }),
    dangers: [
      ...apports.flatMap((a) => (a.genre === 'exposition' ? [mal('navigation/mutation', t('ecran.cite.danger.corruption'), t(DANGERS[a.niveau]))]
        : a.genre === 'hostilite' ? [{ icone: ecuDe(a.faction, cat), nom: libelleDe('factions', a.faction, cat), valeur: t('ecran.cite.danger.ennemi'), mal: true }] : [])),
      ...(magie.rateGrave ? [mal('interface/attention', t('ecran.cite.danger.rates'), t('ecran.cite.danger.rates.effet'))] : []),
    ],
  };
}

/** Ce que le lieu `l` donne à qui le tient et lui ouvre, sous le titre `titre` ; aucun groupe s'il ne donne rien. */
export function gainsDuLieu(l: LieuVuDuCamp, cat: Catalogue, titre: string): GroupeDePastilles[] {
  const { gains, services } = atoutsDuLieu(l, cat), liste = [...gains, ...services];
  return liste.length ? [{ titre, liste }] : [];
}

/** Ce que le lieu `l` change pour la bande, en groupes : ce qu'elle a, ou aurait, à le tenir, ce qu'un camp ouvre à tous, ses effets, ses dangers. */
export function valeurDuLieu(l: LieuVuDuCamp, cat: Catalogue): GroupeDePastilles[] {
  const { effets, dangers } = atoutsDuLieu(l, cat);
  return [
    ...gainsDuLieu(l, cat, t(l.treve ? 'ecran.cite.trouve' : l.sien ? 'ecran.cite.donne' : 'ecran.cite.gains')),
    ...[{ titre: t('ecran.cite.effets'), liste: effets }, { titre: t('ecran.cite.dangers'), liste: dangers }].filter((x) => x.liste.length),
  ];
}

/** Les signes du lieu `l` sur la carte, chacun une fois : ce qui le distingue d'un autre, donc pas les ratés, graves presque partout ; trop loin, ses effets et ses dangers seuls. */
function signesDuLieu(l: LieuVuDuCamp, cat: Catalogue): SigneDuLieu[] {
  const { gains, services, effets, dangers } = atoutsDuLieu({ ...l, magie: { ...l.magie, rateGrave: false } }, cat);
  const hostile = l.apports.some((a) => a.genre === 'hostilite') ? [{ icone: 'drapeau/hostilite', mal: true }] : [];
  const signes = [...(l.aPortee ? [...gains, ...services] : []), ...effets, ...dangers, ...hostile].flatMap(({ icone, mal }) => (typeof icone === 'string' ? [{ icone, mal: !!mal }] : []));
  return signes.filter((x, k) => signes.findIndex((y) => y.icone === x.icone) === k);
}

/** L'écu de la faction `faction`, sinon, sans emblème, l'icône de ce qui rôde là. */
export function ecuDe(faction: string | null | undefined, cat: Catalogue): string | Blason {
  const entree = entreeDe('factions', faction, cat);
  return entree?.embleme ? blasonDeLaFaction(entree, cat) : 'creature/cornes';
}

/** Qui tient le lieu `l` contre la bande, à son écu (`ecu`) : son nom, et si la compagnie `c` en est ; `null` : personne, elle-même, ou un camp ouvert. */
export function tenantDuLieu(s: Partie, monde: PlanMisEnPage, l: Pick<LieuVuDuCamp, 'sien' | 'treve'> & { id: string }, cat: Catalogue, ecu: typeof ecuDe = ecuDe): { nom: string; icone: string | Blason; est: (c: CompagnieDuPlan) => boolean } | null {
  const tenant = monde.lieux.find((x) => lieuDuNoeud(x) === l.id)?.tenant;
  if (!tenant || l.sien || l.treve) return null;
  const parFaction = tenant.genre === 'faction';
  return { nom: tenant.nom ?? tenant.id, icone: ecu(parFaction ? tenant.id : compagnieParId(s, tenant.id)?.faction, cat), est: (c) => (parFaction ? c.faction?.id === tenant.id : c.id === tenant.id) };
}

/** Qui se trouve au lieu `l`, chacun à son écu (`ecu`) : son tenant, les bandes en vue ou vues là, l'éclaireur qui y est ; personne, si l'on y voit. */
export function gensDuLieu(s: Partie, monde: PlanMisEnPage, l: Pick<LieuVuDuCamp, 'sien' | 'treve' | 'aPortee' | 'eclaireur'> & { id: string }, cat: Catalogue, ecu: typeof ecuDe = ecuDe): Pastille[] {
  const { ici, vues } = bandesAuLieu(s, monde, l.id), tenant = tenantDuLieu(s, monde, l, cat, ecu);
  const bandes = [...ici, ...vues].map((c): Pastille => ({
    icone: ecu(c.faction?.id, cat), nom: c.nom, ...(c.vueLe === undefined ? {} : { pale: true }),
    valeur: [
      ...(tenant?.est(c) ? [t('ecran.cite.tient')] : []),
      c.vueLe === undefined ? t('ecran.cite.enVue', { n: c.effectif }) : t('ecran.cite.vus', { n: c.effectif, quand: quandDuMonde(c.vueLe) }),
      ...(c.composition?.length ? [listeEt([...new Set(c.composition)].map((nom) => nomEtNombre({ nom, nombre: c.composition!.filter((x) => x === nom).length })))] : []),
    ].join(', '),
  }));
  return [
    ...(tenant && ![...ici, ...vues].some(tenant.est) ? [{ icone: tenant.icone, nom: tenant.nom, valeur: t('ecran.cite.tient') }] : []),
    ...bandes,
    ...(l.eclaireur ? [{ icone: 'interface/oeil', nom: l.eclaireur, valeur: t('ecran.cite.eclaireur') }] : []),
    ...(l.aPortee && !l.sien && !ici.length ? [{ nom: t('ecran.cite.personne'), pale: true }] : []),
  ];
}

/** Ce qui s'ordonne au lieu `l`, puis y passer, y envoyer un éclaireur, puis suivre chaque bande qui s'y tient. */
function gestesDuLieu(s: Partie, l: LieuVuDuCamp, ici: readonly CompagnieDuPlan[], cat: Catalogue): GesteDeLaCite[] {
  const combat = ici.length ? { marque: t('ecran.enScene.combat') } : {};
  const mots = {
    sortir: { nom: t(l.sien ? 'ecran.cite.garder' : 'ecran.cite.aller'), ...combat },
    embusquer: { nom: t('ecran.cite.guetter'), dit: t('ecran.cite.guetter.effet') },
    camper: { nom: t('ecran.cite.camper'), dit: t('ecran.cite.camper.effet'), ...(l.treve ? {} : combat) },
  };
  return [
    ...l.gestes.map((g) => ({ id: g.ordre, ...mots[g.ordre], refus: humanizeRefus(g.refus, cat), semaine: true, jeu: jeuDe(g) })),
    ...passageAuLieu(l, cat),
    ...eclaireurEtPistes(s, l, ici, 'cite', cat),
  ];
}

/** Envoyer un éclaireur au lieu `l`, puis suivre chaque bande de `ici` qui se suit, aux mots de la carte `carte` ; celle de `voyage` tait la filature qui se refuse. */
export const eclaireurEtPistes = (s: Partie, l: EclaireurAuLieu, ici: readonly CompagnieDuPlan[], carte: 'cite' | 'voyage', cat: Catalogue): GesteDeLaCite[] => [
  ...(l.eclairer ? [{ id: 'eclairer', nom: t('ecran.cite.eclairer'), dit: t(`ecran.${carte}.eclairer.effet`, { heros: l.eclairer.heros, chances: l.eclairer.chances }), marque: t('ecran.enScene.chances', { chances: l.eclairer.chances }), refus: humanizeRefus(l.eclairer.refus, cat), semaine: false, jeu: jeuDe(l.eclairer) }] : []),
  ...ici.flatMap((c) => {
    const piste = pisteEnScene(s, c);
    return piste && (carte === 'cite' || piste.refus === null) ? [{ id: `suivre/${c.id}`, nom: t('ecran.cite.suivre', { bande: c.nom }), dit: t(`ecran.${carte}.suivre.effet`), refus: piste.refus, semaine: true, jeu: piste.jeu }] : [];
  }),
];

/** Passer sans attendre au lieu `l` que l'on tient, s'il ouvre quelque chose. */
const passageAuLieu = ({ passer, ouvertures }: LieuVuDuCamp, cat: Catalogue): GesteDeLaCite[] =>
  (passer && ouvertures.length ? [{ id: 'passer', nom: t('ecran.cite.passer'), dit: t('ecran.cite.passer.effet'), refus: humanizeRefus(passer.refus, cat), semaine: false, jeu: jeuDe(passer) }] : []);

/** Le geste qui ramène au camp la bande passée chez elle. */
const retourAuCamp = ({ revenir }: CampEnVue, cat: Catalogue): GesteDeLaCite | null =>
  revenir && { id: 'revenir', nom: t('ecran.cite.revenir'), refus: humanizeRefus(revenir.refus, cat), semaine: false, jeu: jeuDe(revenir) };

/** Le camp choisi : le repaire perdu et qui le tient, les quartiers que la bande tient et ce que chacun ouvre, où elle passe sans attendre. */
function campChoisi(vue: CampEnVue, monde: PlanMisEnPage, noms: ReadonlyMap<string, string>, cat: Catalogue): QuartierChoisi {
  const { camp, lieux } = vue, siens = lieux.filter((l) => l.sien);
  return {
    id: camp, titre: t('ecran.cite.votreCamp'), tenant: vue.logis ?? noms.get(camp) ?? null, atouts: [], phrases: [...lieux.filter((l) => l.perdu).map((l) => {
      const lieu = noms.get(l.id) ?? l.id, tenant = monde.lieux.find((x) => x.id === l.id)?.tenant?.nom;
      return tenant ? t('ecran.cite.repaireA', { lieu, tenant }) : t('ecran.cite.repaire', { lieu });
    }), ...(siens.length ? [] : [t('ecran.cite.sansQuartier')])],
    aAlleger: null, gestes: siens.flatMap((l) => passageAuLieu(l, cat).map((g) => ({ ...g, id: `passer/${l.id}`, nom: noms.get(l.id) ?? l.id, precision: listeEt(l.ouvertures.map((o) => o.nom)) }))),
  };
}

/** Le lieu `l` choisi, dit au joueur. */
function quartierChoisi(s: Partie, monde: PlanMisEnPage, l: LieuVuDuCamp, noms: ReadonlyMap<string, string>, cat: Catalogue): QuartierChoisi {
  const nom = noms.get(l.id) ?? l.id, maFaction = entreeDe('factions', compagnieParId(s, s.compagnieDuGroupe)?.faction, cat);
  const { peril } = l, fouille = peril && l.gestes.some((g) => g.ordre === 'sortir')
    ? [{ icone: iconeDeLObjet({ trappingId: peril.objet }, cat), nom: refLabelSousCatalogue('trappings', { id: peril.objet }, undefined, cat), valeur: t('ecran.cite.fouille.chances', { fouille: peril.sansBataille, victoire: peril.victoire }) }] : [];
  const route = l.mene.length && !l.ferme && !l.sien ? [{ icone: 'outil-de-carte/chemin', nom: listeEt(l.mene.map((id) => noms.get(id) ?? id)) }] : [];
  return {
    id: l.id, titre: nom, tenant: l.sien ? t('ecran.cite.aVous') : l.treve ? t('ecran.cite.treve') : null,
    phrases: [
      ...(l.perdu ? [t('ecran.cite.perdu')] : []),
      ...(l.ferme ? [maFaction ? t('ecran.cite.ferme', { lieu: nom, bande: enPhrase(maFaction.label) }) : t('ecran.cite.fermeAVous')] : l.aPortee ? [] : [t('ecran.cite.loin')]),
    ],
    atouts: [
      { titre: t('ecran.cite.gens'), liste: gensDuLieu(s, monde, l, cat) }, { titre: t('ecran.cite.fouille'), liste: fouille }, ...valeurDuLieu(l, cat), { titre: t('ecran.cite.mene'), liste: route },
    ].filter((x) => x.liste.length),
    gestes: gestesDuLieu(s, l, bandesAuLieu(s, monde, l.id).ici, cat), aAlleger: l.gestes.map((g) => aAlleger(s, g.refus)).find((m) => m) ?? null,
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
  const nous = compagnieParId(s, s.compagnieDuGroupe);
  const ouvert = choisi ?? lieuParDefaut(s, vue);
  const quartier = lieux.get(ouvert);
  return {
    lieux: monde.lieux.flatMap(({ id, nom, x, y, tenant }): LieuDeLaCite[] => {
      if (id === vue.camp) return [{ id, nom: t('ecran.cite.votreCamp'), x, y, etat: 'camp', sien: true, couleur: null, bandes: [], dessous: vue.logis ?? nom, signes: [] }];
      const l = lieux.get(id);
      if (!l) return [];
      const { ici } = bandesAuLieu(s, monde, id), tient = tenantDuLieu(s, monde, l, cat);
      return [{
        id, nom, x, y, etat: l.aPortee ? 'offert' : 'loin', sien: l.sien, couleur: tenant?.couleur ?? null,
        bandes: [...(l.sien ? [{ icone: ecuDe(nous?.faction, cat), nom: t('ecran.cite.aVous'), nombre: null }] : []), ...(tient && !ici.some(tient.est) ? [{ icone: tient.icone, nom: tient.nom, nombre: null }] : []), ...ici.map((c) => ({ icone: ecuDe(c.faction?.id, cat), nom: c.nom, nombre: c.effectif }))],
        dessous: l.ferme ? t('ecran.cite.fermeAVous') : null, signes: signesDuLieu(l, cat),
      }];
    }),
    choisi: quartier ? quartierChoisi(s, monde, quartier, noms, cat) : campChoisi(vue, monde, noms, cat),
    revenir: retourAuCamp(vue, cat),
    semaine: semaineEnCours(s),
  };
}

/** Qui attend la bande : un ou deux nommés, leur titre tu, au-delà comptés ; vide : personne. PUR. */
function quiAttend(gens: readonly string[]): { dit?: string } {
  if (gens.length > 2) return { dit: t('ecran.cite.attendentNombre', { n: gens.length }) };
  const noms = gens.map((nom) => nom.split(',')[0]);
  return noms.length === 0 ? {} : { dit: noms.length === 1 ? t('ecran.cite.attend', { nom: noms[0] }) : t('ecran.cite.attendent', { noms: listeEt(noms) }) };
}

/** Ce que la scène dit de la semaine d'une bande qui vit à son camp : son `id`, la semaine en cours, qui l'attend dans
 *  ses `quartiers` (`null` : aucun ne lui ouvre rien), et le geste qui l'y ramène quand elle est passée chez elle ; `null` sans camp. PUR. */
export function campEnScene(s: Partie): Pick<CiteEnScene, 'revenir' | 'semaine'> & { id: string; quartiers: { dit?: string } | null } | null {
  const cat = catalogueDu(s), vue = campEnVue({ ...s, catalogue: cat });
  const ouverts = vue?.lieux.filter((l) => passageAuLieu(l, cat).length) ?? [], gens = ouverts.flatMap((l) => l.ouvertures.flatMap((o) => o.qui ?? []));
  return vue && { id: vue.camp, revenir: retourAuCamp(vue, cat), semaine: semaineEnCours(s), quartiers: ouverts.length ? quiAttend(gens) : null };
}
