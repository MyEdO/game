/** Contrat de composition des aventures. Les projets fournissent des données. Seule la page demande le rendu.
 * Les emplacements de composition refusent les chaînes, y compris les attributs de clic. MyEdO/game#5236 */
import { dessinDeLIcone } from '../../src/hote/icones';
import { buste } from '../pions/figures';
import { apparenceDuCombattant } from '../../src/hote/figurinesEnVue';
import * as membre from './piecesDAventure';
import * as marques from './marquesDuMembre';
import * as services from './servicesDeCompagnie';
import * as fiche from './ficheDAventure';
import * as recit from './recitDAventure';
import { reglageDeTaille, cartonDAventure, ecranDAventure, type EcranDAventure, type CartonDAventure } from './ecranDAventure';
import { lieuDAventure as dessinerLieu, type ActionDuSac as ActionInterne } from './lieuxDAventure';
import { vignetteDeSalle, type Vignette } from './vignettesDAventure';

export type { ApercuDAventure } from './renduDAventure';
export type { Mesure } from './servicesDeCompagnie';
export type { ConditionDuNiveau } from './ficheDAventure';
export type ActionDuSac = Omit<ActionInterne, 'apercu'> & { apercu?: ApercuDAventure };

import { configurer, dessin, rendre, type ApercuDAventure, type Configuration, type Piece } from './renduDAventure';
export type { Piece } from './renduDAventure';
export type { SocleDAventure } from './ecranDAventure';
export type { Vignette } from './vignettesDAventure';
type Options<F extends (...args: never[]) => unknown> = Parameters<F>[0];
type Places<T, K extends keyof T> = { [P in keyof T]: P extends K ? Piece : T[P] };

/** Les séquelles d'un porteur par nature (`label`) : leur nombre, leur issue (« repos N j », les jours de convalescence
 *  les plus longs ; « chirurgie », sinon « permanente », LDB 18 l.206, l.237) et le texte du livre de la première. */
interface SequelleEnVue { label: string; n: number; issue: string; desc?: string }
export function sequellesDe(c: Parameters<typeof apparenceDuCombattant>[0]): SequelleEnVue[] {
  const groupes = new Map<string, { n: number; jours?: number; chirurgie: boolean; desc?: string }>();
  for (const t of c.traumas ?? []) {
    const g = groupes.get(t.label);
    if (g) { g.n++; if (t.recoveryDays != null) g.jours = Math.max(g.jours ?? 0, t.recoveryDays); } else groupes.set(t.label, { n: 1, jours: t.recoveryDays, chirurgie: !!t.needsSurgery, desc: t.desc || undefined });
  }
  return [...groupes].map(([label, g]) => ({
    label, n: g.n, issue: g.jours != null ? `repos ${g.jours} j` : g.chirurgie ? 'chirurgie' : 'permanente', desc: g.desc,
  }));
}

export const busteDuMembre = configurer((c: Parameters<typeof apparenceDuCombattant>[0]) => buste(apparenceDuCombattant(c), 'groupe'));
export const icone = configurer(dessinDeLIcone);
type Icone = ReturnType<typeof icone>;
export const signeDeVoie = configurer(marques.signeDeVoie);
export const ligneDuMembre = configurer(marques.ligneDuMembre);
export const marquesDuMembre = configurer(marques.marquesDuMembre);
export const vieDuMembre = configurer(membre.vieDuMembre);
export const chargeDuMembre = configurer(membre.chargeDuMembre);
export const dureeDuSejour = configurer(membre.dureeDuSejour);
export const listeDeMembres = configurer((rangs: Piece[]) => rangs.map(rendre).join(''));
export type UsageDuPortrait = 'fiche' | 'recrue' | 'soins' | 'socle' | 'service';
export const portraitDuMembre = configurer((figure: Piece, usage: UsageDuPortrait, voie?: { signe: Piece; nom: string }) =>
  membre.portraitDuMembre(rendre(figure), usage === 'recrue' || usage === 'soins' ? 'affiche' : 'grand',
    voie && { nom: voie.nom, signe: rendre(voie.signe) }, usage === 'socle'));
export const rangDuMembre = configurer((figure: Piece, nom: string, etat: { vie: Options<typeof membre.vieDuMembre>; hors: boolean } | { id: string; sejour: Piece }) =>
  membre.rangDuMembre(rendre(figure), nom, 'sejour' in etat ? { ...etat, sejour: rendre(etat.sejour) } : etat));
type Carte = Omit<Places<Options<typeof membre.carteDuMembre>, 'portrait' | 'mesure' | 'etat'>, 'role' | 'sejour'> & { role?: Icone; sejour?: Icone };
export const carteDuMembre = configurer((c: Carte) => membre.carteDuMembre({
  ...c, role: c.role?.[dessin](), sejour: c.sejour?.[dessin](), portrait: rendre(c.portrait), mesure: rendre(c.mesure), etat: rendre(c.etat),
}));
type Entete = Omit<Places<Options<typeof membre.enteteDuMembre>, 'portrait' | 'mesure'>, 'role'> & { role?: { nom: string; icone: Icone } };
export const enteteDuMembre = configurer((c: Entete) => membre.enteteDuMembre({
  ...c, portrait: rendre(c.portrait), mesure: rendre(c.mesure), role: c.role && { nom: c.role.nom, icone: c.role.icone[dessin]() },
}));
type Provision = Omit<Options<typeof membre.sacDuMembre>[number], 'icone'> & { icone: Icone };
export const sacDuMembre = configurer((sac: Provision[], id?: string) =>
  membre.sacDuMembre(sac.map((p) => ({ ...p, icone: p.icone[dessin]() })), id));

/** Achats. Le projet calcule le prix et le refus. Le kit décide de la taille et porte les arguments. */
export const apercuDesPaliers = configurer(services.apercuDesPaliers);
type Paliers = ReturnType<typeof apercuDesPaliers>;
export type ActionDuService = Exclude<services.ActionDuService, { action: 'ameliorer' }> | { action: 'ameliorer'; id: string; paliers: Paliers };
export const gesteDuService = (geste: ActionDuService, nombre = 1) => ({ commande: { geste, nombre } });
type Commande = ReturnType<typeof gesteDuService>['commande'] | { id: string; offre: Pick<fiche.OffreEnPX, 'geste' | 'apercu'> };
export interface Achat { commande: Commande; verbe: string; icone?: string; suite?: string; refus?: string | null }
export const offreDAchat = configurer(({ commande, verbe, prix, refus, icone: id }: Achat & { prix: string }) => {
  const contenu = { verbe, prix, refus, icone: id ? dessinDeLIcone(id) : undefined };
  if ('offre' in commande) return membre.offreDAchat({ ...contenu, ...fiche.gesteEnPX(commande.id, commande.offre) });
  const { geste, nombre } = commande;
  const action = 'paliers' in geste ? { ...geste, paliers: geste.paliers[dessin]() } : geste;
  return membre.offreDAchat({ ...contenu, ...services.gesteDuService(action, nombre) });
});
export function achatEnPX(achat: (o: Achat & { prix: number; avoir: number }) => Piece, id: string, offre: fiche.OffreEnPX) {
  const { geste, apercu, ...prix } = offre;
  return achat({ ...prix, commande: { id, offre: { geste, apercu } } });
}

/** Services du hameau. */
export const enseigneDeRoute = configurer(services.enseigneDeRoute);
export const enseigneDuJournal = configurer(services.enseigneDuJournal);
export const placard = configurer(services.placard);
export const offreFermee = configurer(services.offreFermee);
export const carteDeRoute = configurer(services.carteDeRoute);
type Enseigne = Omit<Places<Options<typeof services.enseigneDeService>, 'ameliorer'>, 'apercu'> & { apercu: Paliers };
export const enseigneDeService = configurer((o: Enseigne) =>
  services.enseigneDeService({ ...o, ameliorer: o.ameliorer && rendre(o.ameliorer), apercu: o.apercu[dessin]() }));
export const carteDeService = configurer((o: Omit<Options<typeof services.carteDeService>, 'gestes'> & { gestes?: Piece[] }) =>
  services.carteDeService({ ...o, gestes: o.gestes?.map(rendre) }));
type Recrue = Options<typeof services.carteDeRecrue>;
export const carteDeRecrue = configurer((o: Omit<Places<Recrue, 'portrait' | 'engager'>, 'voie'> & { voie?: Places<NonNullable<Recrue['voie']>, 'signe'> }) =>
  services.carteDeRecrue({ ...o, portrait: rendre(o.portrait), engager: rendre(o.engager), voie: o.voie && { ...o.voie, signe: rendre(o.voie.signe) } }));
export const tuileDEquipement = configurer((o: Places<Options<typeof services.tuileDEquipement>, 'qualites'>) =>
  services.tuileDEquipement({ ...o, qualites: rendre(o.qualites) }));
export const carteDArticle = configurer((o: Places<Options<typeof services.carteDArticle>, 'qualites' | 'acheter'>) =>
  services.carteDArticle({ ...o, qualites: rendre(o.qualites), acheter: rendre(o.acheter) }));
export const provisionsEnVente = configurer(services.provisionsEnVente);

type Depart = Extract<services.PageDeService, { type: 'depart' }>;
export type PageDeService =
  | { type: 'cartes'; cartes: Piece[] }
  | { type: 'equipement'; porteur: Piece; emplacements: Piece[]; offres: Piece[]; vide: Piece }
  | { type: 'soins'; porteur: Piece; etats: Piece; sequelles: Piece; sejours?: Piece; soins: Piece[]; remedes: Piece }
  | { type: 'progression'; progression: Piece }
  | Extract<services.PageDeService, { type: 'chronique' }>
  | Omit<Depart, 'groupe'> & { groupe: Places<Depart['groupe'][number], 'tete' | 'sac' | 'provisions'>[] };

function pageDeService(p: PageDeService): services.PageDeService {
  switch (p.type) {
    case 'cartes': return { ...p, cartes: p.cartes.map(rendre) };
    case 'equipement': return { ...p, porteur: rendre(p.porteur), emplacements: p.emplacements.map(rendre), offres: p.offres.map(rendre), vide: rendre(p.vide) };
    case 'soins': return { type: p.type, porteur: rendre(p.porteur) + rendre(p.etats) + rendre(p.sequelles), sejours: p.sejours && rendre(p.sejours), soins: p.soins.map(rendre), remedes: rendre(p.remedes) };
    case 'progression': return { ...p, progression: rendre(p.progression) };
    case 'chronique': return p;
    case 'depart': return { ...p, groupe: p.groupe.map((h) => ({ ...h, tete: rendre(h.tete), sac: rendre(h.sac), provisions: rendre(h.provisions) })) };
  }
}
type Cadre = Omit<Places<Options<typeof services.cadreDeService>, 'tete'>, 'page'> & { page: PageDeService };
export const cadreDeService = configurer((o: Cadre) => services.cadreDeService({ ...o, tete: rendre(o.tete), page: pageDeService(o.page) }));

/** Fiche et formation. Le même contenu de progression sert aux deux endroits. */
export type Augmentations = Places<fiche.Augmentations, 'achat'>;
export type CaracDAventure = Omit<fiche.CaracDAventure, 'augmentations'> & { augmentations?: Augmentations };
export type CompetenceDAventure = Omit<fiche.CompetenceDAventure, 'augmentations'> & { augmentations: Augmentations };
type Progression = Options<typeof fiche.progressionDAventure>;
type Acquisition = Places<Progression['talents'][number], 'achat'>;
type Formation = Pick<Progression, 'carriere' | 'pxDisponibles'> & {
  porteur: Piece;
  suivant: string | Places<Exclude<Progression['suivant'], string>, 'achat'>;
  plan?: Places<NonNullable<Progression['plan']>, 'achat'>;
  caracs: CaracDAventure[];
  competences: CompetenceDAventure[];
  talents: Acquisition[];
  sorts?: { titre: string; liste: Acquisition[] | string };
};
const points = (x: Augmentations) => ({ ...x, achat: x.achat && rendre(x.achat) });
const carac = (c: CaracDAventure) => ({ ...c, augmentations: c.augmentations && points(c.augmentations) });
const competence = (c: CompetenceDAventure) => ({ ...c, augmentations: points(c.augmentations) });
const acquisition = (a: Acquisition) => ({ ...a, achat: a.achat && rendre(a.achat) });
export const progressionDAventure = configurer((p: Formation) => fiche.progressionDAventure({
  ...p, porteur: rendre(p.porteur),
  suivant: typeof p.suivant === 'string' ? p.suivant : { ...p.suivant, achat: rendre(p.suivant.achat) },
  plan: p.plan && { ...p.plan, achat: rendre(p.plan.achat) },
  caracs: p.caracs.map(carac), competences: p.competences.map(competence), talents: p.talents.map(acquisition),
  sorts: p.sorts && { ...p.sorts, liste: typeof p.sorts.liste === 'string' ? p.sorts.liste : p.sorts.liste.map(acquisition) },
}));
type Fiche = Options<typeof fiche.ficheDAventure>;
type Detail = Extract<Fiche['vue'], { identite: unknown }>;
type Halte = Extract<Detail['gauche']['contenu'], { provisions: unknown }>;
type Priere = NonNullable<Halte['priere']>;
type Reserve = Omit<Halte, 'provisions' | 'priere'> & {
  provisions: (Omit<Halte['provisions'][number], 'icone'> & { icone: Icone })[];
  priere?: Omit<Priere, 'blesses'> & { blesses: Places<Priere['blesses'][number], 'buste'>[] };
};
type Equipement = Extract<Detail['droite'], { equipement: unknown }>;
type Carnet = Omit<Extract<Detail['droite'], { talents: unknown }>, 'talents'> & { talents: Acquisition[] }
  | Omit<Extract<Detail['droite'], { sorts: unknown }>, 'sorts'> & { sorts: Acquisition[] }
  | Omit<Places<Equipement, 'encombrement' | 'sac'>, 'equipement'> & {
  equipement: (Omit<Equipement['equipement'][number], 'icone'> & { icone?: Icone })[];
};
type FicheConfiguree = Omit<Fiche, 'vue'> & { vue: { progression: Piece } | {
  identite: Omit<Places<Detail['identite'], 'portrait'>, 'marques'> & { marques: (Piece | '')[] };
  bande: CaracDAventure[];
  activites: { ruban: string; contenu: Reserve | CompetenceDAventure[] | string };
  carnet: Carnet;
} };
function reserve(c: Reserve | CompetenceDAventure[] | string): Detail['gauche']['contenu'] {
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) return c.map(competence);
  return {
    ...c, provisions: c.provisions.map((p) => ({ ...p, icone: p.icone[dessin]() })),
    priere: c.priere && { ...c.priere, blesses: c.priere.blesses.map((b) => ({ ...b, buste: rendre(b.buste) })) },
  };
}
export const ficheDAventure = configurer(({ vue, ...f }: FicheConfiguree) => {
  if ('progression' in vue) return fiche.ficheDAventure({ ...f, vue: { progression: rendre(vue.progression) } });
  const { identite, bande, activites: gauche, carnet: droite } = vue;
  return fiche.ficheDAventure({ ...f, vue: {
    identite: { ...identite, portrait: rendre(identite.portrait), marques: identite.marques.map(rendre) },
    bande: bande.map(carac), gauche: { ruban: gauche.ruban, contenu: reserve(gauche.contenu) },
    droite: 'equipement' in droite ? {
      ...droite, encombrement: rendre(droite.encombrement), sac: rendre(droite.sac),
      equipement: droite.equipement.map((p) => ({ ...p, icone: p.icone?.[dessin]() })),
    } : 'talents' in droite ? { ...droite, talents: droite.talents.map(acquisition) }
      : { ...droite, sorts: droite.sorts.map(acquisition) },
  } });
});

/** Cartons et lieux. Le carnet d'un lieu couvert reste paresseux. */
type Epreuve = Options<typeof recit.epreuveEnPieces>;
export const epreuveEnPieces = configurer((e: Omit<Epreuve, 'victimes'> & { victimes: Places<Epreuve['victimes'][number], 'buste'>[] }) =>
  recit.epreuveEnPieces({ ...e, victimes: e.victimes.map((v) => ({ ...v, buste: rendre(v.buste) })) }));
export const recitEnLignes = configurer(recit.recitEnLignes);
export const gestesDuRecit = configurer(recit.gestesDuRecit);
export const choixDAventure = configurer(recit.choixDAventure);
export const confirmationDeReprise = configurer(recit.confirmationDeReprise);
export function preferencesDAventure(cle: string) {
  const taille = reglageDeTaille(cle);
  return { taille: { [dessin]: () => taille } };
}
type Texte = Pick<CartonDAventure<Vignette>, 'texte' | 'gestes'>;
export type Carton = Omit<CartonDAventure<Vignette>, keyof Texte> & ({ contenu: Configuration<Texte> } | Places<Texte, keyof Texte>);
export const carton = configurer((o: Carton) => cartonDAventure({
  ruban: o.ruban, vignette: o.vignette, titre: o.titre, surTitre: o.surTitre,
  ...('contenu' in o ? o.contenu[dessin]() : { texte: rendre(o.texte), gestes: rendre(o.gestes) }),
}, vignetteDeSalle));

type Lieu<M, V> = Parameters<typeof dessinerLieu<M, V>>[1];
type Voyage<M, V> = Extract<Lieu<M, V>, { type: 'voyage' }>;
type CarnetDuVoyage<M, V> = ReturnType<Voyage<M, V>['carnet']>;
type Sac<M, V> = Omit<Places<CarnetDuVoyage<M, V>['sacs'][number], 'porteur' | 'objets'>, 'actions'> & {
  actions: readonly ActionDuSac[];
};
type LieuConfigure<M, V> = {
  fiche: Piece | ''; carte: Piece | ''; service: { cadre: Piece } | null;
} & (Omit<Extract<Lieu<M, V>, { type: 'hameau' }>, 'fiche' | 'carte' | 'service'>
  | Omit<Voyage<M, V>, 'fiche' | 'carte' | 'service' | 'carnet'> & {
    carnet: () => Omit<CarnetDuVoyage<M, V>, 'sacs'> & { sacs: Sac<M, V>[] };
  });
export function aventure<M, V extends { chances: number }>(p: {
  priorite: (m: M) => number;
  carte: (...args: Parameters<Parameters<typeof ecranDAventure<M, V>>[1]['carte']>) => Piece;
}) {
  const dessiner = (vue: EcranDAventure<M, V>) => ecranDAventure(vue, { priorite: p.priorite, carte: (...args) => rendre(p.carte(...args)) });
  return {
    ecran: configurer((o: Omit<Places<EcranDAventure<M, V>, 'cadres'>, 'classe'>) => dessiner({ ...o, cadres: rendre(o.cadres) })),
    lieuDAventure: configurer((o: LieuConfigure<M, V>) => {
      const commun = { fiche: rendre(o.fiche), carte: rendre(o.carte), service: o.service && { cadre: rendre(o.service.cadre) } };
      if (o.type === 'hameau') return dessinerLieu(dessiner, { ...o, ...commun });
      return dessinerLieu(dessiner, { ...o, ...commun, carnet: () => {
        const c = o.carnet();
        return { ...c, sacs: c.sacs.map((s) => ({ ...s, porteur: rendre(s.porteur), objets: rendre(s.objets) })) };
      } });
    }),
  };
}
