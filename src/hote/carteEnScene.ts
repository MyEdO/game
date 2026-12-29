/**
 * LA CARTE VUE DU LIEU DU GROUPE (MyEdO/game#7801) : aux données de la cité vue du camp (`CiteEnScene`), le lieu où il se tient, ceux qu'une
 * route y relie avec leurs jours de route, les autres au loin ; celui que l'on choisit, dit en phrases, et ce qui s'y ordonne. Lecteur PUR.
 */
import {
  argentEnMots, catalogueDu, lieuDuGroupe, lieuDuNoeud, trajetsDepuis, humanizeRefus,
  type Catalogue, type CompagnieDuPlan, type Jeu, type LieuMisEnPage, type PlanMisEnPage, type TrajetEnVue,
} from '../noyau/index';
import { enPhrase, listeEt, pluriel, t } from '../i18n';
import { nomDuMode } from './ecran/carte';
import { bandesAuLieu, lieuDeLObjectif, type CiteEnScene, type GesteDeLaCite, type LieuDeLaCite, type QuartierChoisi } from './citeEnScene';
import type { Jeu as JeuDeLHote } from './elements';
import { departEnScene, pisteEnScene, precisionsDuDepart } from './enScene';
import { quandDuMonde } from './projection';

type Partie = Jeu & { readonly catalogue?: Catalogue };

const ORDRES = {
  embusquer: { nom: 'ecran.carte.embusquer', precision: 'ecran.voyage.embusquer.effet' },
  reperer: { nom: 'ecran.carte.reperer', precision: 'ecran.voyage.approche.effet' },
  infiltrer: { nom: 'ecran.carte.infiltrer', precision: 'ecran.voyage.approche.effet' },
} as const satisfies Record<TrajetEnVue['ordres'][number]['ordre'], { nom: string; precision: string }>;

const enSuite = (dits: readonly (string | null)[]): string => dits.filter(Boolean).join(t('ecran.separateur'));
const joursDits = (jours: number): string => (jours > 1 ? t('ecran.carte.jours', { n: jours, s: pluriel(jours) }) : t('ecran.voyage.moinsDUnJour'));
const bandeNommee = (c: CompagnieDuPlan): string => (c.effectif > 1 ? t('ecran.voyage.bande', { nom: c.nom, n: c.effectif }) : c.nom);
/** Combien de noms d'une liste se disent avant de se compter. */
const NOMS_DITS = 4;
function lesPremiers(noms: readonly string[]): string {
  const reste = noms.length - NOMS_DITS;
  return reste > 1 ? t('ecran.cite.rapporte.autres', { objets: noms.slice(0, NOMS_DITS).join(', '), n: reste, s: pluriel(reste) }) : listeEt(noms);
}

/** Les lieux qu'une route relie à celui du groupe. PUR. */
export function lieuxVoisins(s: Partie): Set<string> {
  const ici = lieuDuGroupe(s);
  return new Set(ici ? trajetsDepuis(s, s.worldMap!, ici).map((x) => x.destination) : []);
}
const bandesDites = (n: number): string | null => (n ? t('ecran.voyage.bandes', { n, s: pluriel(n) }) : null);
/** Le geste `g` d'un mode est le départ `j` : même route et même mode, sans allure ni rythme choisis quand il se prépare. */
const memeDepart = (g: { verbe: string; args: readonly unknown[] }, j: JeuDeLHote): boolean => {
  if (!('type' in j) || j.type !== g.verbe) return false;
  const [route, mode, , conduite] = g.args;
  return j.type === 'ouvrirLesPreparatifs' ? conduite === undefined && route === j.args[0] && mode === j.args[1] : JSON.stringify(j.args) === JSON.stringify(g.args);
};

/** Ce qui s'ordonne au lieu `l`, vu d'un autre : s'y rendre, au plus court ou autrement, ce qui se donne au bout de la route qui y mène, suivre chaque bande qui s'y tient, entrer
 *  au plan de sa ville. */
function gestesDuLieu(s: Partie, monde: PlanMisEnPage, l: LieuMisEnPage, cat: Catalogue): GesteDeLaCite[] {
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
    ...bandesAuLieu(s, monde, id).ici.flatMap((c) => {
      const piste = pisteEnScene(s, c);
      return piste ? [{ id: `suivre/${c.id}`, nom: t('ecran.cite.suivre', { bande: c.nom }), precision: t('ecran.voyage.suivre.effet'), refus: piste.refus, semaine: true, jeu: piste.jeu }] : [];
    }),
    ...(l.ville ? [{ id: 'ville', nom: t('ecran.voyage.planDeLaVille'), precision: '', refus: null, semaine: false, jeu: jeuDe(l.ville) }] : []),
    ...(monde.ville ? [{ id: 'monde', nom: t('ecran.voyage.touteLaCarte'), precision: '', refus: null, semaine: false, jeu: jeuDe(monde.ville.sortie) }] : []),
  ];
}

/** Le lieu `l` choisi, dit au joueur ; de celui du groupe, dont la scène montre le reste, seules les bandes. */
function lieuChoisi(s: Partie, monde: PlanMisEnPage, l: LieuMisEnPage, cat: Catalogue): QuartierChoisi {
  const id = lieuDuNoeud(l), { ici, vues } = bandesAuLieu(s, monde, id);
  return {
    id: l.id, titre: l.ici ? t('ecran.voyage.ouAller') : l.nom, aAlleger: (!l.ici && departEnScene(s, id)?.aAlleger) || null, gestes: gestesDuLieu(s, monde, l, cat),
    tenant: l.ici ? t('ecran.voyage.choisir') : enSuite([l.taille ?? null, l.tenant?.nom ? t('ecran.voyage.tenant', { tenant: enPhrase(l.tenant.nom) }) : null]),
    phrases: [
      ...(!l.ici && l.etablissements.length ? [t('ecran.cite.trouve', { lieux: lesPremiers(l.etablissements.map(enPhrase)) })] : []),
      ...(ici.length ? [t('ecran.cite.enVue', { bandes: lesPremiers(ici.map(bandeNommee)) })] : []),
      ...vues.map((c) => t('ecran.cite.dejaVue', { bande: bandeNommee(c), quand: quandDuMonde(c.vueLe!) })),
    ],
  };
}

/** La carte sur le plan `monde`, le lieu `choisi` (`null` : celui de l'objectif s'il est voisin, sinon celui du groupe) ouvert ; `null` quand le groupe n'est à aucun lieu. PUR. */
export function carteEnScene(s: Partie, monde: PlanMisEnPage, choisi: string | null = null): CiteEnScene | null {
  const ou = lieuDuGroupe(s);
  if (!ou) return null;
  const cat = catalogueDu(s), voisins = lieuxVoisins(s);
  const but = lieuDeLObjectif(s);
  const ouvert = monde.lieux.find((l) => l.id === choisi) ?? monde.lieux.find((l) => lieuDuNoeud(l) === but && voisins.has(but)) ?? monde.lieux.find((l) => l.ici) ?? monde.lieux[0];
  return {
    lieux: monde.lieux.map((l): LieuDeLaCite => {
      const id = lieuDuNoeud(l), offert = !l.ici && voisins.has(id), bandes = bandesDites(bandesAuLieu(s, monde, id).ici.length);
      const depart = offert ? departEnScene(s, id) : null;
      return {
        id: l.id, nom: l.nom, x: l.x, y: l.y, etat: l.ici ? 'camp' : offert ? 'offert' : 'loin', sien: false, couleur: l.tenant?.couleur ?? null, signes: [],
        dessous: l.ici ? t('ecran.voyage.ici') : enSuite([depart && !depart.surLeChamp ? joursDits(depart.jours) : null, bandes]) || null,
      };
    }),
    choisi: lieuChoisi(s, monde, ouvert, cat), revenir: null, semaine: { titre: '', dates: quandDuMonde(s.gameTime) },
  };
}
