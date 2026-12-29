/**
 * LA CARTE VUE DU LIEU DU GROUPE (MyEdO/game#7801) : aux données de la cité vue du camp (`CiteEnScene`), le lieu où il se tient, ceux qu'une
 * route y relie avec leurs jours de route, les autres au loin ; celui que l'on choisit, dit en pastilles, et ce qui s'y ordonne. Lecteur PUR.
 */
import {
  argentEnMots, catalogueDu, compagnieParId, eclaireursEnVue, entreeDe, lieuDuGroupe, lieuDuNoeud, ouverturesAuGroupe, trajetsDepuis, humanizeRefus,
  type Catalogue, type EclaireurAuLieu, type Jeu, type LieuMisEnPage, type PlanMisEnPage, type TrajetEnVue,
} from '../noyau/index';
import { pluriel, t } from '../i18n';
import { nomDuMode } from './ecran/carte';
import {
  bandesAuLieu,
  eclaireurEtPistes,
  gensDuLieu,
  lieuDeLObjectif,
  tenantDuLieu,
  type BandeDuLieu,
  type CiteEnScene,
  type GesteDeLaCite,
  type LieuDeLaCite,
  type QuartierChoisi,
} from './citeEnScene';
import { blasonDeLaFaction, type Blason, type Jeu as JeuDeLHote } from './elements';
import { departEnScene, precisionsDuDepart } from './enScene';
import type { Pastille } from './pastille';
import { quandDuMonde } from './projection';

type Partie = Jeu & { readonly catalogue?: Catalogue };

const ORDRES = {
  embusquer: { nom: 'ecran.carte.embusquer', precision: 'ecran.voyage.embusquer.effet' },
  reperer: { nom: 'ecran.carte.reperer', precision: 'ecran.voyage.approche.effet' },
  infiltrer: { nom: 'ecran.carte.infiltrer', precision: 'ecran.voyage.approche.effet' },
} as const satisfies Record<TrajetEnVue['ordres'][number]['ordre'], { nom: string; precision: string }>;

const enSuite = (dits: readonly (string | null)[]): string => dits.filter(Boolean).join(t('ecran.separateur'));
const joursDits = (jours: number): string => (jours > 1 ? t('ecran.carte.jours', { n: jours, s: pluriel(jours) }) : t('ecran.voyage.moinsDUnJour'));
/** Combien d'établissements d'un lieu se disent avant de se compter. */
const DITS = 4;

/** Les lieux qu'une route relie à celui du groupe. PUR. */
export function lieuxVoisins(s: Partie): Set<string> {
  const ici = lieuDuGroupe(s);
  return new Set(ici ? trajetsDepuis(s, s.worldMap!, ici).map((x) => x.destination) : []);
}
/** Le geste `g` d'un mode est le départ `j` : même route et même mode, sans allure ni rythme choisis quand il se prépare. */
const memeDepart = (g: { verbe: string; args: readonly unknown[] }, j: JeuDeLHote): boolean => {
  if (!('type' in j) || j.type !== g.verbe) return false;
  const [route, mode, , conduite] = g.args;
  return j.type === 'ouvrirLesPreparatifs' ? conduite === undefined && route === j.args[0] && mode === j.args[1] : JSON.stringify(j.args) === JSON.stringify(g.args);
};

/** Ce qui s'ordonne au lieu `l`, vu d'un autre : s'y rendre, au plus court ou autrement, ce qui se donne au bout de la route qui y mène, y envoyer un éclaireur, suivre chaque bande que l'on y sait et que l'on peut suivre, entrer
 *  au plan de sa ville. */
function gestesDuLieu(s: Partie, monde: PlanMisEnPage, l: LieuMisEnPage, eclaireur: EclaireurAuLieu, cat: Catalogue): GesteDeLaCite[] {
  const id = lieuDuNoeud(l), depart = departEnScene(s, id), ici = lieuDuGroupe(s);
  const trajet = ici && trajetsDepuis(s, s.worldMap!, ici).find((x) => x.destination === id);
  const jeuDe = ({ verbe, args }: { verbe: string; args: readonly unknown[] }): JeuDeLHote => ({ type: verbe, args: [...args] }) as JeuDeLHote;
  return [
    ...(depart && !l.ici ? [{ id: 'partir', nom: depart.geste, precision: precisionsDuDepart(depart).join(t('ecran.separateur')), refus: depart.refus, semaine: !depart.surLeChamp, jeu: depart.jeu, partir: depart.lieu }] : []),
    ...(trajet?.modes ?? []).filter((m) => !depart || !memeDepart(m.geste, depart.jeu)).map((m, i) => ({
      id: `mode/${i}`, nom: nomDuMode(m), precision: enSuite([m.jours === null ? null : joursDits(m.jours), m.prix && t('ecran.enScene.prixDuPassage', { prix: argentEnMots(m.prix) })]),
      refus: humanizeRefus(m.refus, cat), semaine: true, jeu: jeuDe(m.geste),
    })),
    ...(trajet?.ordres ?? []).map((o) => ({ id: o.ordre, nom: t(ORDRES[o.ordre].nom), precision: t(ORDRES[o.ordre].precision), refus: humanizeRefus(o.refus, cat), semaine: true, jeu: jeuDe(o.geste) })),
    ...eclaireurEtPistes(s, eclaireur, bandesAuLieu(s, monde, id).ici, 'voyage', cat).filter((g) => g.id === 'eclairer' || g.refus === null),
    ...(l.ville ? [{ id: 'ville', nom: t('ecran.voyage.planDeLaVille'), precision: '', refus: null, semaine: false, jeu: jeuDe(l.ville) }] : []),
    ...(monde.ville ? [{ id: 'monde', nom: t('ecran.voyage.touteLaCarte'), precision: '', refus: null, semaine: false, jeu: jeuDe(monde.ville.sortie) }] : []),
  ];
}

/** Ce que le lieu `id` ouvre au groupe, hors le siège de son `tenant`, les premiers à leur icône, les autres comptés. */
function ouvertures(s: Partie, id: string, tenant: string | null | undefined, cat: Catalogue): Pastille[] {
  const liste = ouverturesAuGroupe({ ...s, catalogue: cat }, id).filter((o) => o.nom !== tenant).map(({ nom, icone }): Pastille => ({ nom, ...(icone && { icone }) }));
  const reste = liste.length - DITS;
  return reste > 1 ? [...liste.slice(0, DITS), { nom: t('ecran.voyage.autres', { n: reste }), pale: true }] : liste;
}

/** L'écu de la faction `faction`, nu quand elle n'a ni couleur ni emblème. */
const ecuDe = (faction: string | null | undefined, cat: Catalogue): Blason => blasonDeLaFaction(entreeDe('factions', faction, cat) ?? {}, cat);

/** À qui est le lieu `l` : `sien`, à la bande du groupe. */
const enPossession = (s: Partie, l: LieuMisEnPage) => ({ id: lieuDuNoeud(l), sien: l.tenant?.genre === 'compagnie' && l.tenant.id === s.compagnieDuGroupe, treve: false });

/** Le lieu `l` choisi, dit au joueur ; de celui du groupe, dont la scène montre le reste, seul où aller. */
function lieuChoisi(s: Partie, monde: PlanMisEnPage, l: LieuMisEnPage, eclaireur: EclaireurAuLieu, cat: Catalogue): QuartierChoisi {
  const tenu = enPossession(s, l);
  return {
    id: l.id, titre: l.ici ? t('ecran.voyage.ouAller') : l.nom, aAlleger: (!l.ici && departEnScene(s, tenu.id)?.aAlleger) || null, gestes: gestesDuLieu(s, monde, l, eclaireur, cat),
    tenant: l.ici ? null : tenu.sien ? t('ecran.cite.aVous') : l.taille ?? null, phrases: [],
    atouts: l.ici ? [] : [
      { titre: t('ecran.cite.gens'), liste: gensDuLieu(s, monde, { ...tenu, aPortee: false, eclaireur: eclaireur.eclaireur }, cat, ecuDe) },
      { titre: t('ecran.cite.trouve'), liste: ouvertures(s, tenu.id, l.tenant?.nom, cat) },
    ].filter((x) => x.liste.length),
  };
}

/** L'écu `icone` porte-t-il une couleur ou un emblème. */
const seReconnait = (icone: string | Blason): boolean => typeof icone === 'string' || !!(icone.champ ?? icone.embleme);
/** Qui tient le lieu `l`, si son écu se reconnaît, et qui l'on y sait, chacun au sien. */
function bandesDuLieu(s: Partie, monde: PlanMisEnPage, l: LieuMisEnPage, cat: Catalogue): BandeDuLieu[] {
  const tenant = tenantDuLieu(s, monde, enPossession(s, l), cat, ecuDe);
  return [
    ...(tenant && seReconnait(tenant.icone) ? [{ icone: tenant.icone, nom: tenant.nom, nombre: null }] : []),
    ...bandesAuLieu(s, monde, lieuDuNoeud(l)).ici.filter((c) => !tenant?.est(c)).map((c) => ({ icone: ecuDe(c.faction?.id, cat), nom: c.nom, nombre: c.effectif })),
  ];
}

/** La carte sur le plan `monde`, le lieu `choisi` (`null` : celui de l'objectif s'il est voisin, sinon celui du groupe) ouvert ; `null` quand le groupe n'est à aucun lieu. PUR. */
export function carteEnScene(s: Partie, monde: PlanMisEnPage, choisi: string | null = null): CiteEnScene | null {
  const ou = lieuDuGroupe(s);
  if (!ou) return null;
  const cat = catalogueDu(s), voisins = lieuxVoisins(s);
  const but = lieuDeLObjectif(s);
  const ouvert = monde.lieux.find((l) => l.id === choisi) ?? monde.lieux.find((l) => lieuDuNoeud(l) === but && voisins.has(but)) ?? monde.lieux.find((l) => l.ici) ?? monde.lieux[0];
  const nous = compagnieParId(s, s.compagnieDuGroupe);
  const eclaireur = nous ? eclaireursEnVue({ ...s, catalogue: cat }, nous)(lieuDuNoeud(ouvert)) : { eclairer: null, eclaireur: null };
  return {
    lieux: monde.lieux.map((l): LieuDeLaCite => {
      const id = lieuDuNoeud(l), offert = !l.ici && voisins.has(id);
      const depart = offert ? departEnScene(s, id) : null;
      return {
        id: l.id, nom: l.nom, x: l.x, y: l.y, etat: l.ici ? 'camp' : offert ? 'offert' : 'loin', sien: false, couleur: l.tenant?.couleur ?? null, signes: [],
        bandes: l.ici ? [] : bandesDuLieu(s, monde, l, cat),
        dessous: l.ici ? t('ecran.voyage.ici') : depart && !depart.surLeChamp ? joursDits(depart.jours) : null,
      };
    }),
    choisi: lieuChoisi(s, monde, ouvert, eclaireur, cat), revenir: null, semaine: { titre: '', dates: quandDuMonde(s.gameTime) },
  };
}
