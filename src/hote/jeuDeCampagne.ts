/**
 * UN JEU DE CAMPAGNE BÂTI DE SES RÉGLAGES (MyEdO/game#5215) : de son paquet, de sa composition et de son `reglages.json`
 * (`reglagesDeCampagneSchema`), ce qu'il déclare à sa partie, son ouverture, ses niveaux de difficulté, son guide et sa semaine 0.
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Livre } from '../data/schemas/catalogue/composition';
import { reglagesDeCampagneSchema, type ReglagesDeCampagne } from '../data/schemas/defs-scenes/reglages';
import { rapportDeFautes, validateDocument } from '../data/schemas/validate';
import { garanti } from '../lib/garanti';
import {
  campagneDuPaquet, campaignStart, casesDuRect, chebyshev, flowFromEffects, joursParSemaine, lineOfSightCover, maxBy, MINUTES_PER_DAY, paquetDuJeu, rectJouable, startOf, tientDebout,
  type BuiltinCampaign, type FlowDeScene, type ProfilsDeCompagnie, type RecrueDuProfil, type ReglageDuTour, type Scene,
} from '../noyau/index';
import { composerLeJeu } from './catalogue';
import type { ContenuDUnJeu } from './contenu';
import type { Guide, IssueDeLaSemaineZero, Prologue } from './guide';
import type { JeuOuvert } from './partie';
import { partieDeCampagne, type OuvertureDuJeu, type PartieDeCampagne } from './partieDeCampagne';

type Niveau = ReglagesDeCampagne['niveaux'][number];

/** Les réglages `document` du jeu composé par `composition`, lus dans `fichier` ; lève leurs fautes. */
export function reglagesDuJeu(document: unknown, fichier: string, composition: JeuOuvert<Livre>['composition']): ReglagesDeCampagne {
  const fautes = validateDocument(reglagesDeCampagneSchema, document, composerLeJeu(composition));
  if (fautes) throw new Error(rapportDeFautes(fichier, fautes));
  return document as ReglagesDeCampagne;
}

/** Le niveau qui joue le jeu tel quel : celui qu'on conseille à qui passe la semaine 0. PUR. */
export const niveauDeBase = ({ niveaux, guide }: ReglagesDeCampagne): Niveau => garanti(niveaux.find((n) => n.id === guide.conseils.passee.niveau), 'passee', 'niveau conseillé');

/** Le paquet d'un jeu tel que son projet le remet, dont la semaine 0 lit la carte. */
interface DocumentDuPaquet {
  readonly scenes: readonly { readonly id: string }[];
  readonly worldMap: {
    readonly depart: { readonly id: string };
    readonly regions: readonly { readonly id: string }[];
    readonly places: readonly LieuDuPaquet[];
    readonly routes: readonly { readonly id: string; readonly a: { readonly id: string }; readonly b: { readonly id: string }; readonly ambush?: { readonly scene: { readonly id: string } } }[];
  };
  readonly narratif: Readonly<Record<string, unknown>>;
}
interface LieuDuPaquet { readonly id: string; readonly region?: { readonly id: string }; readonly scene: { readonly id: string }; readonly site?: unknown; readonly compagnies?: readonly { readonly profil?: string }[] }

/** Ce qu'un projet remet : son paquet, `document` tel que commité et `campagne` jugée ; ses réglages ; les profils de ses compagnies, ceux du niveau de base compris, et ceux
 *  des bandes que mène l'IA à un autre niveau (`auNiveau`) ; les hommes que la semaine 0 prête à la faction `faction` (`troupe`). */
export interface ProjetDeCampagne<L extends Livre> {
  readonly id: string;
  readonly composition: JeuOuvert<L>['composition'];
  readonly document: DocumentDuPaquet;
  readonly campagne: BuiltinCampaign;
  readonly reglages: ReglagesDeCampagne;
  readonly profils: ProfilsDeCompagnie<L>;
  auNiveau(rivaux: NonNullable<Niveau['rivaux']>): ProfilsDeCompagnie<L>;
  troupe(faction: string): readonly RecrueDuProfil<L>[];
}

/** Le tour `tour` tel que le niveau qui en déclare `change` le joue. PUR. */
const tourAuNiveau = (tour: ReglageDuTour, change: NonNullable<Niveau['tour']>): ReglageDuTour =>
  ({ ...tour, ...change, ...(tour.lieutenants && { lieutenants: { ...tour.lieutenants, ...change.lieutenants } }) } as ReglageDuTour);

/** Ce que le jeu déclare à l'ouverture de sa partie. */
export const contenuDuJeu = <L extends Livre>({ id, composition, campagne, reglages, profils, auNiveau }: ProjetDeCampagne<L>): ContenuDUnJeu<L> => ({
  id, composition, campagnes: [campagne], scenarios: [],
  tailleDuGroupe: reglages.tailleDuGroupe, formatDuContenu: null, offreLesPretires: false,
  successionDuPatron: reglages.successeur ? { skill: reglages.successeur } : null,
  richesseDeDepartDeCompagnie: reglages.richesseDeDepart, profilsDeCompagnie: profils, reglageDuTour: reglages.tour,
  niveaux: Object.fromEntries(reglages.niveaux.map(({ id: niveau, rivaux, tour, richesseDeDepart }) => [niveau, {
    ...(rivaux && { profilsDeCompagnie: { ...profils, ...auNiveau(rivaux) } }),
    ...(tour && { reglageDuTour: tourAuNiveau(reglages.tour, tour) }),
    ...(richesseDeDepart && { richesseDeDepartDeCompagnie: richesseDeDepart }),
  }])),
});

/** Les minutes d'une semaine du calendrier, sous la composition du projet `p`. */
const semaineDe = <L extends Livre>(p: ProjetDeCampagne<L>): number => joursParSemaine(composerLeJeu(p.composition)) * MINUTES_PER_DAY;

/** Le début de la campagne : ses déclencheurs, puis celui de chaque semaine, à venir. */
function ouvertureDuJeu<L extends Livre>(p: ProjetDeCampagne<L>): OuvertureDuJeu {
  const { jour, joue, chaqueSemaine, recrues } = p.reglages.ouverture;
  const flow = (): FlowDeScene => {
    const { scenes } = paquetDuJeu(p.campagne);
    const flowDe = ({ scene, declencheur }: { scene: string; declencheur: string }) =>
      garanti(scenes.find((s) => s.id === scene)?.triggers.find((d) => d.id === declencheur), declencheur, `déclencheur de ${scene}`).flow;
    return { kind: 'sequence', etapes: [
      ...joue.map(flowDe),
      ...(chaqueSemaine ? [flowFromEffects(Array.from({ length: chaqueSemaine.pendant.semaines }, (_, i) => (
        { type: 'delayedEffect' as const, afterDays: ((i + 1) * semaineDe(p)) / MINUTES_PER_DAY, flow: structuredClone(flowDe(chaqueSemaine)) })))] : []),
    ] };
  };
  return { date: campaignStart() + jour * MINUTES_PER_DAY, flow, recrues: recrues && { etablissement: recrues.etablissement.id, offre: recrues.offre } };
}

/** Le quartier où la faction `faction` s'établit : le lieu de sa compagnie de départ, ou, d'un camp sans site à fouiller, celui où mène sa route. */
function quartierDe({ worldMap: carte }: DocumentDuPaquet, faction: string): LieuDuPaquet {
  const camp = garanti(carte.places.find((p) => p.compagnies?.some((c) => c.profil === faction)), faction, 'camp de la faction');
  if (camp.site) return camp;
  const route = garanti(carte.routes.find((r) => r.a.id === camp.id || r.b.id === camp.id), camp.id, 'route du camp');
  const porte = route.a.id === camp.id ? route.b.id : route.a.id;
  return garanti(carte.places.find((p) => p.id === porte), porte, 'quartier de la route');
}

/** Où part l'adversaire, à `ecart` cases du départ de la scène `scene` : la case praticable en vue de ce départ, qui en a le plus d'autres autour d'elle. PUR. */
function entreeEnVue(scene: Scene, ecart: number, cat: Catalogue): { x: number; y: number } {
  const depart = garanti(startOf(scene), scene.id, 'départ du groupe'), debout = tientDebout(scene, depart, new Set(), cat);
  const enVue = (p: { x: number; y: number }) => debout(p.x, p.y) && !lineOfSightCover(scene, depart, p, [], undefined, cat).blocked;
  const candidates = casesDuRect(rectJouable(scene)).filter((p) => chebyshev(p, depart) === ecart && enVue(p));
  return garanti(maxBy(candidates, ({ x, y }) => casesDuRect({ x: x - 1, y: y - 1, w: 3, h: 3 }).filter(enVue).length)?.item, scene.id, `case en vue à ${ecart} cases du départ`);
}

/** Le paquet de la semaine 0 de `faction` : le lieu de départ de la carte, où attend la bande, son quartier, que tient l'adversaire des réglages, parti en vue (`entreeEnVue`), et la route de l'un à l'autre. */
function paquetDeLaSemaineZero<L extends Livre>({ id, document, campagne, composition, reglages: { semaineZero: { ecart, adversaire: { label, profil, faction: tenant } } } }: ProjetDeCampagne<L>, faction: string) {
  const { worldMap: carte, scenes, narratif, ...identite } = document;
  const quartier = quartierDe(document, faction);
  const depart = garanti(carte.places.find((p) => p.id === carte.depart.id), carte.depart.id, 'départ de la carte');
  const bande = garanti(carte.places.flatMap((p) => p.compagnies ?? []).find((c) => c.profil === faction), faction, 'compagnie de la faction');
  const { tenant: _tenant, services: _services, poi: _poi, ...nu } = quartier as LieuDuPaquet & Partial<Record<'tenant' | 'services' | 'poi', unknown>>;
  const [modele] = carte.routes;
  const terrain = garanti(paquetDuJeu(campagne).scenes.find((s) => s.id === quartier.scene.id), quartier.scene.id, 'scène du quartier');
  const { id: ancre } = garanti(terrain.encounters.find((e) => e.adversaire)?.adversaire, terrain.id, 'ancre de l’adversaire');
  const entryPoints = { ...terrain.entryPoints, [ancre]: entreeEnVue(terrain, ecart, composerLeJeu(composition)) };
  return {
    ...identite, id: `${id}-semaine-0-${faction}`,
    narratif: Object.fromEntries(Object.entries(narratif).map(([cle, valeur]) => [cle, Array.isArray(valeur) ? [] : valeur])),
    scenes: scenes.filter((s) => [depart.scene.id, quartier.scene.id, modele.ambush?.scene.id].includes(s.id)).map((s) => ({ ...s, ...(s.id === terrain.id && { entryPoints }), triggers: [] })),
    worldMap: {
      ...carte,
      regions: carte.regions.filter((r) => r.id === depart.region?.id || r.id === quartier.region?.id),
      places: [
        { ...depart, services: [], heberge: [faction], compagnies: [bande] },
        { ...nu, compagnies: [{ label, profil, faction: { id: tenant } }], tenant: { faction: { id: tenant } } },
      ],
      routes: [{ ...modele, id: `${depart.id}--${quartier.id}`, a: { id: depart.id }, b: { id: quartier.id } }],
    },
  };
}

/** La semaine 0 de la faction `faction` : sa partie, qui finit la veille de la campagne, et la troupe qu'on lui prête, sans chef ni solde. */
function prologueDuJeu<L extends Livre>(p: ProjetDeCampagne<L>, faction: string): Prologue {
  const { tour, semaineZero } = p.reglages;
  const paquet = campagneDuPaquet(paquetDeLaSemaineZero(p, faction), `${p.id}-projet.json`, composerLeJeu(p.composition));
  const jeu: ContenuDUnJeu<L> = {
    ...contenuDuJeu(p), campagnes: [paquet], niveaux: undefined, tailleDuGroupe: semaineZero.pretes, successionDuPatron: null, richesseDeDepartDeCompagnie: semaineZero.richesse,
    reglageDuTour: { ...tour, levees: undefined, lieutenants: undefined, evenementsDeBataille: undefined, scenarios: tour.scenarios!.filter((s) => s.id === semaineZero.scenario) },
  };
  return {
    partie: partieDeCampagne(paquet, jeu, { ouverture: { date: ouvertureDuJeu(p).date - semaineDe(p), tour: 0 } }),
    troupe: p.troupe(faction),
  };
}

/** Comment dire la fin `issue` de la semaine 0, `null` pour qui l'a passée, à qui l'on avait prêté `pretes` hommes. PUR. */
function finDite(issue: IssueDeLaSemaineZero | null, pretes: number): keyof ReglagesDeCampagne['guide']['conseils'] {
  if (!issue) return 'passee';
  if (!issue.pris) return issue.morts === pretes ? 'aucunRevenu' : 'manquee';
  if (issue.morts > 1) return 'desMorts';
  return issue.morts ? 'unMort' : 'sansPerte';
}

/** Le guide du projet `p` : son personnage, lu à sa scène quand il parle (l'écran titre n'attend pas la campagne, #7977), ses bulles, ses niveaux et ses conseils. */
function guideDuJeu<L extends Livre>(p: ProjetDeCampagne<L>): Guide {
  const { guide: { qui: { scene, personnage }, bulles, conseils }, niveaux, semaineZero: { pretes } } = p.reglages;
  let lu: Guide['qui'] | undefined;
  const lire = (): Guide['qui'] => {
    const qui = garanti(paquetDuJeu(p.campagne).scenes.find((s) => s.id === scene)?.entities.find((e) => e.id === personnage), personnage, `guide de ${scene}`);
    return { ...qui, label: garanti(qui.label, personnage, 'nom du guide') };
  };
  return {
    get qui() { return (lu ??= lire()); }, bulles, niveaux,
    conseiller: (issue) => {
      const { niveau, dit } = conseils[finDite(issue, pretes)];
      return { niveau, dit: dit.replace('{morts}', String(issue?.morts)) };
    },
    prologue: (faction) => prologueDuJeu(p, faction),
  };
}

/** La campagne du projet `p`, sa carte et ses compagnies de départ, que sa page joue et observe, sous le contenu `jeu`. */
export const campagneDuProjet = <L extends Livre>(p: ProjetDeCampagne<L>, jeu: ContenuDUnJeu<L>): PartieDeCampagne =>
  partieDeCampagne(p.campagne, jeu, { ouverture: ouvertureDuJeu(p), semaine: p.reglages.semaine, guide: guideDuJeu(p), films: p.reglages.films });
