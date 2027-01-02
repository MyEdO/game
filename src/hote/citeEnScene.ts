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
  renvoyable,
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
import { regle } from '../data/schemas/catalogue/catalogue';
import {
  enPhrase,
  listeEt,
  nomEtNombre,
  t,
  enTete,
} from '../i18n';
import { apercuDuRenvoyable } from './ficheDePnj';
import { blasonDeLaFaction, type Blason, type Jeu as JeuDeLHote } from './elements';
import { aAlleger, pisteEnScene, type DepartEnScene } from './enScene';
import type { Pastille } from './pastille';
import { quandDuMonde } from './formesDeLaProjection';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

type Partie = Jeu & { readonly catalogue?: Catalogue };

/** Un ordre ou un passage : ce qu'il est, ce qu'il coûte ou rapporte, la raison qui le ferme ; `semaine` : il la prend ; `jeu` nul : trop loin, il ne se joue pas ; `partir` : le lieu où il mène le groupe. */
export interface GesteDeLaCite { id: string; nom: string; precision?: string; dit?: string; marque?: string; refus: string | null; semaine: boolean; jeu: JeuDeLHote | null; partir?: string }

/** Une chose qui distingue un lieu, à son icône ; `mal` : elle dessert. */
export interface SigneDuLieu { icone: string; mal: boolean }
/** Une bande sur la carte à son écu (`ecuDe`), son `nom`, et combien des siens s'y voient ; `null` : elle tient le lieu, nul des siens en vue ; une menace, au crâne de sa taille (`signeDeLaBande`). */
export interface BandeDuLieu { icone: string | Blason; nom: string; nombre: number | null; menace?: TailleDeMenace }
/** Une menace du lieu choisi : le crâne de sa `taille`, son `nom`, le visage de son chef, le danger qu'elle est et combien elle est, au survol (`dit`) ; les `tresors` qu'il porte ; `pale` : vue là, plus en vue. */
export interface MenaceDuLieu { icone: string; taille: TailleDeMenace; nom: string; visage?: string; dit: string; tresors: Pastille[]; pale: boolean }
type TailleDeMenace = NonNullable<CompagnieDuPlan['menace']>['taille'];

/** Un lieu de la cité, à sa place en fractions du plan : le camp, un lieu où l'on peut aller, ou trop loin ; à qui il est (`couleur`), qui le
 *  tient et s'y voit (`bandes`), ce qui s'en dit d'autre (`dessous`), l'icône de ce qu'on y gagne d'abord (`gain`), les `signes` de ce qu'on y gagne et ouvre, puis de ses effets et de ses dangers (`mal`). */
export interface LieuDeLaCite { id: string; nom: string; x: number; y: number; etat: 'camp' | 'offert' | 'loin'; sien: boolean; couleur: string | null; bandes: BandeDuLieu[]; dessous: string | null; gain: string | null; signes: SigneDuLieu[] }

/** Le lieu choisi : son `sousTitre`, qui le tient contre la bande (`tenant`), les menaces qui l'occupent, ce qui s'en dit en `lignes` (qui le tient ou s'y est vu, ce qu'on y gagne, ses effets et ses dangers), la `bataille` qui s'y livrerait, ce qui s'y fait, et le membre à alléger d'abord pour y aller. */
export interface QuartierChoisi { id: string; titre: string; sousTitre: string | null; tenant?: string; menaces: MenaceDuLieu[]; lignes: Pastille[]; bataille: Pastille | null; gestes: GesteDeLaCite[]; aAlleger: DepartEnScene['aAlleger'] }

export interface CiteEnScene {
  lieux: LieuDeLaCite[];
  choisi: QuartierChoisi;
  /** Le geste qui ramène au camp la bande passée chez elle ; `null` à son camp. */
  revenir: (GesteDeLaCite & { jeu: JeuDeLHote }) | null;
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
/** Une menace à sa taille : son signe, et ce qu'il en dit. */
const MENACES = { 1: { icone: 'creature/crane', dit: 'ecran.cite.menace.1' }, 2: { icone: 'creature/crane-cornu', dit: 'ecran.cite.menace.2' }, 3: { icone: 'creature/crane-couronne', dit: 'ecran.cite.menace.3' } } as const;
/** Combien d'objets d'un tirage se nomment avant de se compter. */
const OBJETS_NOMMES = 4;

function tirageEnMots(objets: { objet: string; n: number }[], cat: Catalogue): string {
  const noms = [...new Set(objets.map((o) => o.objet))].map((objet) => {
    const nombres = objets.filter((o) => o.objet === objet).map((o) => o.n), nombre = Math.max(...nombres), min = Math.min(...nombres), nom = refLabelSousCatalogue('trappings', { id: objet }, undefined, cat);
    return min < nombre ? t('ecran.cite.gain.entre', { min, max: nombre, nom }) : nomEtNombre({ nom, nombre });
  }), reste = noms.length - OBJETS_NOMMES;
  return reste > 1 ? t('ecran.cite.autres', { noms: noms.slice(0, OBJETS_NOMMES).join(', '), n: reste }) : listeEt(noms);
}

/** Ce qui distingue le plus un lieu d'un autre, d'abord : ce que la cité entière convoite (`ApportDuLieu.coffre`), un trésor, un objet, un métier, un avantage, des recrues, de l'argent. */
const RANG_DU_GAIN = ['convoite', 'tresor', 'objet', 'service', 'avantage', 'recrues', 'bourse'] as const;
interface GainDuLieu { genre: (typeof RANG_DU_GAIN)[number]; pastille: Pastille }

/** Ce que le lieu `l` change pour la bande : ce qu'elle y gagne et y ouvre à le tenir, puis ses effets et ses dangers ; chacun son détail, au survol. */
function atoutsDuLieu({ apports, magie, ouvertures, ferme, aguerri, fouille, treve }: LieuVuDuCamp, cat: Catalogue): { gains: GainDuLieu[]; autres: Pastille[] } {
  const dit = (icone: Pastille['icone'], nom: string, effet: string): Pastille => ({ ...(icone && { icone }), nom, dit: effet });
  const mal = (...x: Parameters<typeof dit>): Pastille => ({ ...dit(...x), mal: true });
  const gain = (genre: GainDuLieu['genre'], ...x: Parameters<typeof dit>): GainDuLieu => ({ genre, pastille: dit(...x) });
  const nomDe = (objet: string): string => refLabelSousCatalogue('trappings', { id: objet }, undefined, cat);
  const deLObjet = (genre: GainDuLieu['genre'], objet: string, nom: string, effet: string): GainDuLieu => ({ genre, pastille: objetEnPastille(objet, nom, effet, cat) });
  const parSemaine = t('ecran.cite.gain.chaqueSemaine');
  const riche = fouille?.richesse && !treve ? { objet: fouille.objet as string, n: fouille.richesse, dit: t('ecran.cite.fouille.riche', { richesse: fouille.richesse }) } : null;
  const seRecolte = apports.some((a) => a.genre === 'objet' && a.objet === riche?.objet);
  return {
    gains: [...(riche && !seRecolte ? [deLObjet('convoite', riche.objet, t('ecran.cite.gain.fouille', { richesse: riche.n }), riche.dit)] : []), ...apports.flatMap((a) => {
      switch (a.genre) {
        case 'bourse': return [gain('bourse', 'ressource/bourse', argentEnMots(fromBrass(a.sous)), parSemaine)];
        case 'objet': return [deLObjet(a.coffre ? 'convoite' : 'objet', a.objet, nomEtNombre({ nom: nomDe(a.objet), nombre: a.n }), [parSemaine, ...(a.objet === riche?.objet ? [riche.dit] : [])].join(', '))];
        case 'tirage': return a.objets.length ? [a.objets.every((o) => o.objet === a.objets[0].objet) ? deLObjet('objet', a.objets[0].objet, tirageEnMots(a.objets, cat), parSemaine)
          : gain('objet', iconeDeLObjet({ trappingId: a.objets[0].objet }, cat), t('ecran.cite.gain.hasard'), tirageEnMots(a.objets, cat))] : [];
        case 'avantage': return [gain('avantage', 'interface/etoile', enTete(listeEt(a.ops.map((o) => humanizeOp('temporary' in o ? { ...o, temporary: undefined } : o, cat)))), parSemaine)];
        default: return [];
      }
    }), ...(ferme ? [] : ouvertures.map((o): GainDuLieu => {
      const { genre, pastille } = o.recrute && !o.vend ? gain('recrues', 'action/enroler', t('ecran.cite.recrues'), o.nom) : gain('service', o.recrute ? 'action/enroler' : o.icone, o.nom, [o.vend, o.recrute && t('ecran.cite.recrues')].filter(Boolean).join(', '));
      return { genre, pastille: { ...pastille, ...(o.qui && { visage: o.qui.id }) } };
    }))],
    autres: [
      ...(aguerri === null ? [] : [dit('action/commander', aguerri, t('ecran.cite.effet.aguerri', { dr: regle('chef-aguerri-dr', cat) }))]),
      ...magie.aides.map(({ vents, dr }) => {
        const domaines = vents.map((v) => entreeDe('domains', v, cat));
        return dit('scenario/magie', domaines.every((x) => x?.famille === 'chaos') ? t('ecran.cite.effet.magieNoire', { dr }) : t('ecran.cite.effet.magie', { dr, vents: listeEt(domaines.map((x, k) => x?.label ?? vents[k])) }), t('ecran.cite.effet.focalisation', { dr }));
      }),
      ...apports.flatMap((a) => (a.genre === 'exposition' ? [mal('creature/oeil-du-chaos', t('ecran.cite.danger.corruption'), t(DANGERS[a.niveau]))]
        : a.genre === 'hostilite' ? [mal(ecuDe(a.faction, cat), t('ecran.cite.danger.hostile', { faction: enPhrase(libelleDe('factions', a.faction, cat)) }), t('ecran.cite.danger.ennemi'))] : [])),
      ...(magie.rateGrave ? [mal('interface/attention', t('ecran.cite.danger.rates'), t('ecran.cite.danger.rates.effet'))] : []),
    ],
  };
}

/** L'objet `objet`, nommé `nom`, avec ce qu'il fait. */
const objetEnPastille = (objet: string, nom: string, dit: string, cat: Catalogue): Pastille =>
  ({ icone: iconeDeLObjet({ trappingId: objet }, cat), nom, dit, apercu: apercuDuRenvoyable(renvoyable('trappings', objet, nom, cat), cat) });

/** Ce que vaut le lieu `l` à qui le tient : ses `gains`, les `tresors` qu'on y garde compris, ce qui le distingue le plus d'abord, puis ses `autres` effets et dangers. */
export function valeurDuLieu(l: LieuVuDuCamp, cat: Catalogue, tresors: readonly Pastille[] = []): { gains: Pastille[]; autres: Pastille[] } {
  const { gains, autres } = atoutsDuLieu(l, cat);
  return { gains: [...tresors.map((pastille) => ({ genre: 'tresor' as const, pastille })), ...gains].sort((a, b) => RANG_DU_GAIN.indexOf(a.genre) - RANG_DU_GAIN.indexOf(b.genre)).map((g) => g.pastille), autres };
}

/** Les signes du lieu `l` sur la carte, chacun une fois : ce qui le distingue d'un autre, donc pas les ratés, graves presque partout ; trop loin, ses effets et ses dangers seuls. */
function signesDuLieu(l: LieuVuDuCamp, cat: Catalogue): SigneDuLieu[] {
  const { gains, autres } = atoutsDuLieu({ ...l, magie: { ...l.magie, rateGrave: false } }, cat);
  const hostile = l.apports.some((a) => a.genre === 'hostilite') ? [{ icone: 'drapeau/hostilite', mal: true }] : [];
  const signes = [...(l.aPortee ? gains.map((g) => g.pastille) : []), ...autres, ...hostile].flatMap(({ icone, mal }) => (typeof icone === 'string' ? [{ icone, mal: !!mal }] : []));
  return signes.filter((x, k) => signes.findIndex((y) => y.icone === x.icone) === k);
}

/** L'écu de la faction `faction`, sinon, sans emblème, l'icône de ce qui rôde là. */
export function ecuDe(faction: string | null | undefined, cat: Catalogue): string | Blason {
  const entree = entreeDe('factions', faction, cat);
  return entree?.embleme ? blasonDeLaFaction(entree, cat) : 'creature/cornes';
}

/** La bande `c` à son signe : une menace, au crâne de sa taille ; toute autre, à son écu (`ecu`). */
const signeDeLaBande = (c: CompagnieDuPlan, cat: Catalogue, ecu: typeof ecuDe = ecuDe): string | Blason => (c.menace ? MENACES[c.menace.taille].icone : ecu(c.faction?.id, cat));

/** Qui tient le lieu `l` contre la bande, à son écu (`ecu`) : le nom de sa faction, et si la compagnie `c` en est ; `null` : personne, elle-même, ou un camp ouvert. */
export function tenantDuLieu(s: Partie, monde: PlanMisEnPage, l: Pick<LieuVuDuCamp, 'sien' | 'treve'> & { id: string }, cat: Catalogue, ecu: typeof ecuDe = ecuDe): { nom: string; icone: string | Blason; est: (c: CompagnieDuPlan) => boolean } | null {
  const tenant = monde.lieux.find((x) => lieuDuNoeud(x) === l.id)?.tenant;
  if (!tenant || l.sien || l.treve) return null;
  const parFaction = tenant.genre === 'faction', faction = parFaction ? tenant.id : compagnieParId(s, tenant.id)?.faction;
  return { nom: entreeDe('factions', faction, cat)?.label ?? tenant.nom ?? tenant.id, icone: ecu(faction, cat), est: (c) => (parFaction ? c.faction?.id === tenant.id : c.id === tenant.id) };
}

/** Ce que l'on voit de la bande `c` : combien, quand, et de qui. */
const vueDeLaBande = (c: CompagnieDuPlan, cat: Catalogue = catalogueDuProcessus()): string => [
  c.vueLe === undefined ? t('ecran.cite.enVue', { n: c.effectif }) : t('ecran.cite.vus', { n: c.effectif, quand: quandDuMonde(c.vueLe, cat) }),
  ...(c.composition?.length ? [listeEt([...new Set(c.composition)].map((nom) => nomEtNombre({ nom, nombre: c.composition!.filter((x) => x === nom).length })))] : []),
].join(', ');

/** Les trésors que gardent `bandes`, chacun avec ce qu'il fait. */
const tresorsDuLieu = (bandes: readonly CompagnieDuPlan[], cat: Catalogue): Pastille[] => bandes.flatMap((c) => (c.tresors ?? []).map(({ id, nom }) => ({ ...objetEnPastille(id, nom, t('ecran.cite.tresor'), cat), precieux: true })));

/** Les menaces parmi `bandes`. */
const menacesDuLieu = (bandes: readonly CompagnieDuPlan[], cat: Catalogue): MenaceDuLieu[] => bandes.flatMap((c) => (c.menace
  ? [{ icone: MENACES[c.menace.taille].icone, taille: c.menace.taille, nom: c.nom, ...(c.menace.chef !== undefined && { visage: c.menace.chef }), dit: `${t(MENACES[c.menace.taille].dit)} : ${vueDeLaBande(c, cat)}`, tresors: tresorsDuLieu([c], cat), pale: c.vueLe !== undefined }] : []));

/** Qui tient le lieu `l`, la bande comprise, une menace exceptée, puis qui d'autre s'y est vu, chacun à son écu (`ecu`) ; l'éclaireur qui y est. */
export function gensDuLieu(s: Partie, monde: PlanMisEnPage, l: Pick<LieuVuDuCamp, 'sien' | 'treve' | 'eclaireur'> & { id: string }, cat: Catalogue, ecu: typeof ecuDe = ecuDe): Pastille[] {
  const { ici, vues } = bandesAuLieu(s, monde, l.id), toutes = [...ici, ...vues], la = toutes.filter((c) => !c.menace), contre = tenantDuLieu(s, monde, l, cat, ecu), tient = contre && toutes.some((c) => c.menace && contre.est(c)) ? null : contre, siens = tient ? la.filter(tient.est) : [];
  return [
    ...(l.sien ? [{ icone: ecu(compagnieParId(s, s.compagnieDuGroupe)?.faction, cat), nom: t('ecran.cite.aVous') }] : []),
    ...(tient ? [{ icone: tient.icone, nom: t('ecran.cite.tenu', { faction: enPhrase(tient.nom) }), dit: siens.length ? t('ecran.cite.gens.tient', { vus: siens.map((c) => vueDeLaBande(c, cat)).join(', ') }) : t('ecran.cite.gens.absent') }] : []),
    ...la.filter((c) => !siens.includes(c)).map((c): Pastille => ({ icone: signeDeLaBande(c, cat, ecu), nom: t('ecran.cite.passage', { bande: enPhrase(c.nom) }), dit: t('ecran.cite.gens.vus', { vus: vueDeLaBande(c, cat) }), ...(c.vueLe === undefined ? {} : { pale: true }) })),
    ...(l.eclaireur ? [{ icone: 'interface/oeil', nom: t('ecran.cite.eclaireur', { nom: l.eclaireur }), dit: t('ecran.cite.eclaireur.effet') }] : []),
  ];
}

/** Ce qui s'ordonne au lieu `l`, puis y passer, y envoyer un éclaireur, puis suivre chaque bande qui s'y tient. */
function gestesDuLieu(s: Partie, l: LieuVuDuCamp, ici: readonly CompagnieDuPlan[], cat: Catalogue): GesteDeLaCite[] {
  const bataille = l.bataille ? {
    dit: [...(l.bataille.siOnRentre === null ? [] : [t(l.sien ? 'ecran.cite.bataille.rentrer' : 'ecran.cite.bataille.rentre', { scenario: l.bataille.siOnRentre })]), ...(l.fouille ? [t('ecran.cite.fouille', { des: l.fouille.des, victoire: l.fouille.victoire })] : [])].join(' '),
  } : {};
  const mots = {
    sortir: { nom: t(l.sien ? 'ecran.cite.garder' : 'ecran.cite.aller'), ...bataille },
    embusquer: { nom: t('ecran.cite.guetter'), dit: t('ecran.cite.guetter.effet') },
    camper: { nom: t('ecran.cite.camper'), dit: t('ecran.cite.camper.effet') },
  };
  return [
    ...(l.aPortee || l.ferme || l.treve ? [] : [{ id: 'sortir', nom: mots.sortir.nom, refus: t('ecran.cite.loin'), semaine: true, jeu: null }]),
    ...l.gestes.map((g) => ({ id: g.ordre, ...mots[g.ordre], refus: humanizeRefus(g.refus, cat), semaine: true, jeu: jeuDe(g) })),
    ...passageAuLieu(l, cat),
    ...eclaireurEtPistes(s, l, ici, 'cite', cat),
  ];
}

/** Envoyer un éclaireur au lieu `l`, puis suivre chaque bande de `ici` qui se suit, aux mots de la carte `carte` ; celle de `voyage` tait la filature qui se refuse. */
export const eclaireurEtPistes = (s: Partie, l: EclaireurAuLieu, ici: readonly CompagnieDuPlan[], carte: 'cite' | 'voyage', cat: Catalogue): GesteDeLaCite[] => [
  ...(l.eclairer ? [{ id: 'eclairer', nom: t('ecran.cite.eclairer'), dit: t(`ecran.${carte}.eclairer.effet`, { heros: l.eclairer.heros, chances: l.eclairer.chances }), marque: t('ecran.cite.eclairer.chances', { chances: l.eclairer.chances }), refus: humanizeRefus(l.eclairer.refus, cat), semaine: false, jeu: jeuDe(l.eclairer) }] : []),
  ...ici.flatMap((c) => {
    const piste = pisteEnScene(s, c);
    return piste && (carte === 'cite' || piste.refus === null) ? [{ id: `suivre/${c.id}`, nom: t('ecran.cite.suivre', { bande: c.nom }), dit: t(`ecran.${carte}.suivre.effet`), refus: piste.refus, semaine: true, jeu: piste.jeu }] : [];
  }),
];

/** Passer sans attendre au lieu `l` que l'on tient, s'il ouvre quelque chose. */
const passageAuLieu = ({ passer, ouvertures }: LieuVuDuCamp, cat: Catalogue): GesteDeLaCite[] =>
  (passer && ouvertures.length ? [{ id: 'passer', nom: t('ecran.cite.passer'), dit: t('ecran.cite.passer.effet'), refus: humanizeRefus(passer.refus, cat), semaine: false, jeu: jeuDe(passer) }] : []);

/** Le geste qui ramène au camp la bande passée chez elle. */
const retourAuCamp = ({ revenir }: CampEnVue, cat: Catalogue): CiteEnScene['revenir'] =>
  revenir && { id: 'revenir', nom: t('ecran.cite.revenir'), refus: humanizeRefus(revenir.refus, cat), semaine: false, jeu: jeuDe(revenir) };

/** Le camp choisi : le repaire perdu et qui le tient, les quartiers que la bande tient et ce que chacun ouvre, où elle passe sans attendre. */
function campChoisi(vue: CampEnVue, monde: PlanMisEnPage, noms: ReadonlyMap<string, string>, cat: Catalogue): QuartierChoisi {
  const { camp, lieux } = vue, siens = lieux.filter((l) => l.sien);
  return {
    id: camp, titre: t('ecran.cite.votreCamp'), sousTitre: vue.logis ?? noms.get(camp) ?? null, menaces: [], lignes: [...lieux.filter((l) => l.perdu).map((l): Pastille => {
      const tenant = monde.lieux.find((x) => x.id === l.id)?.tenant?.nom;
      return { icone: 'interface/attention', mal: true, nom: t('ecran.cite.repaire', { lieu: noms.get(l.id) ?? l.id }), dit: [...(tenant ? [t('ecran.cite.repaire.tenant', { tenant })] : []), t('ecran.cite.repaire.effet')].join(' ') };
    }), ...(siens.length ? [] : [{ icone: 'interface/attention', nom: t('ecran.cite.sansQuartier'), dit: t('ecran.cite.sansQuartier.effet') }])],
    bataille: null, aAlleger: null, gestes: siens.flatMap((l) => passageAuLieu(l, cat).map((g) => ({ ...g, id: `passer/${l.id}`, nom: noms.get(l.id) ?? l.id, precision: enTete(listeEt(l.ouvertures.map((o) => enPhrase(o.nom)))) }))),
  };
}

/** Le lieu `l` choisi, dit au joueur. */
function quartierChoisi(s: Partie, monde: PlanMisEnPage, l: LieuVuDuCamp, noms: ReadonlyMap<string, string>, cat: Catalogue): QuartierChoisi {
  const nom = noms.get(l.id) ?? l.id, maFaction = entreeDe('factions', compagnieParId(s, s.compagnieDuGroupe)?.faction, cat);
  const tenant = tenantDuLieu(s, monde, l, cat);
  const { ici, vues } = bandesAuLieu(s, monde, l.id), la = [...ici, ...vues], { gains, autres } = valeurDuLieu(l, cat, tresorsDuLieu(la.filter((c) => !c.menace), cat));
  return {
    id: l.id, titre: nom, sousTitre: null, ...(tenant && { tenant: tenant.nom }), menaces: menacesDuLieu(la, cat),
    lignes: [
      ...(l.perdu ? [{ icone: 'interface/attention', nom: t('ecran.cite.perdu'), dit: t('ecran.cite.perdu.effet') }] : []),
      ...(l.treve ? [{ icone: 'scenario/village', nom: t('ecran.cite.treve') }] : []),
      ...(l.ferme ? [{ icone: 'interface/verrou', mal: true, nom: t('ecran.cite.fermeAVous'), ...(maFaction && { dit: t('ecran.cite.ferme', { lieu: nom, bande: enPhrase(maFaction.label) }) }) }] : []),
      ...gensDuLieu(s, monde, l, cat), ...gains, ...autres,
    ],
    bataille: l.aPortee && l.bataille ? { icone: 'action/attaquer', nom: t('ecran.cite.scenario', { nom: l.bataille.label }), dit: l.bataille.annonce } : null,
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
  const nous = compagnieParId(s, s.compagnieDuGroupe);
  const ouvert = choisi ?? lieuParDefaut(s, vue);
  const quartier = lieux.get(ouvert);
  return {
    lieux: monde.lieux.flatMap(({ id, nom, x, y, tenant }): LieuDeLaCite[] => {
      if (id === vue.camp) return [{ id, nom: t('ecran.cite.votreCamp'), x, y, etat: 'camp', sien: true, couleur: null, bandes: [], dessous: vue.logis ?? nom, gain: null, signes: [] }];
      const l = lieux.get(id);
      if (!l) return [];
      const { ici, vues } = bandesAuLieu(s, monde, id), premier = l.aPortee ? valeurDuLieu(l, cat, tresorsDuLieu([...ici, ...vues], cat)).gains[0]?.icone : null, tient = tenantDuLieu(s, monde, l, cat);
      return [{
        id, nom, x, y, etat: l.aPortee ? 'offert' : 'loin', sien: l.sien, couleur: tenant?.couleur ?? null,
        bandes: [...(l.sien ? [{ icone: ecuDe(nous?.faction, cat), nom: t('ecran.cite.aVous'), nombre: null }] : []), ...(tient && !ici.some(tient.est) ? [{ icone: tient.icone, nom: tient.nom, nombre: null }] : []), ...ici.map((c) => ({ icone: signeDeLaBande(c, cat), nom: c.nom, nombre: c.effectif, ...(c.menace && { menace: c.menace.taille }) }))],
        dessous: l.ferme ? t('ecran.cite.fermeAVous') : null, gain: typeof premier === 'string' ? premier : null, signes: signesDuLieu(l, cat),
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
  const ouverts = vue?.lieux.filter((l) => passageAuLieu(l, cat).length) ?? [], gens = ouverts.flatMap((l) => l.ouvertures.flatMap((o) => o.qui?.nom ?? []));
  return vue && { id: vue.camp, revenir: retourAuCamp(vue, cat), semaine: semaineEnCours(s), quartiers: ouverts.length ? quiAttend(gens) : null };
}
