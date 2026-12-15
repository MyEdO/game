/** Côte de Lustrie (MyEdO/game#6497, #6499, #6502, #6503). La carte, ses scènes et le livre d'établissements
 * sont les données du projet. Le noyau décide de la croissance, du ravitaillement, du marché et de la traversée. */
import { arena, carteEcrite, entreeDe, idDeLieuSchema, resolvePortRef, type Catalogue, type Scene, type WorldMap } from '../../src/noyau';
import { sceneDuSite } from './maitre';

type Carte = Parameters<typeof carteEcrite>[0];
type Lieu = Carte['places'][number];
type Marche = NonNullable<Lieu['market']>;
type Structure = NonNullable<Lieu['services']>[number];
type Route = Carte['routes'][number];
export const COLONIE = idDeLieuSchema.parse('colonie-de-lustrie');

export const RELAIS_DU_COMPTOIR = 'relais-du-comptoir';
export const SALLE_DU_COMPTOIR = 'salle-du-comptoir';

// Lustria 88 l.37-41.
const source = { book: 'lustria', page: 216, note: 'Lignes 37 à 41' };
const adaptation = 'Coûts de la compagnie sur la côte de Lustrie, valeurs d’adaptation MyEdO/game#6503';

/** Les quatre établissements de la compagnie se paient sur le fret de la colonie. Ils ne portent ni apport ni
 * consommation de ravitaillement et ne figurent pas dans les paliers de croissance du livre. */
const niveau = (enc: number, sorte: string) => ({
  cout: { montant: { brass: 0 }, objets: [{ fret: { id: 'bois-mer' }, enc }], payeur: 'groupe' },
  prerequis: { kind: 'not', of: { kind: 'etablissements', sortes: [sorte], min: 1 } },
  maison: adaptation,
});
const couchage = (id: string) => ({ id, prix: { brass: 0 }, source: { book: 'livre-de-base', page: 302 } });
const offre = (id: string, ecran: 'repos' | 'boutique') => ({
  id, flow: { kind: 'effet', effet: { type: 'ouvrirLEtablissement', ecran } }, temps: { minutes: 0 },
});
const etablissements = [
  { id: RELAIS_DU_COMPTOIR, label: 'Relais', icon: 'repos/chope', hebergement: true, couchages: [couchage('chambre'), couchage('repas')], offres: [offre('dormir', 'repos'), offre('entrer', 'boutique')], merchantArchetype: { id: 'avitailleur' }, bois: 20 },
  { id: 'hospice-du-comptoir', label: 'Hospice', icon: 'journal/soin', hebergement: true, couchages: [couchage('commune'), couchage('repas')], offres: [offre('dormir', 'repos'), offre('entrer', 'boutique')], merchantArchetype: { id: 'medecin' }, bois: 40 },
  { id: 'forge-du-comptoir', label: 'Forge', icon: 'navigation/atelier', offres: [offre('entrer', 'boutique')], merchantArchetype: { id: 'armurier' }, bois: 40 },
  { id: SALLE_DU_COMPTOIR, label: 'Salle d’armes', icon: 'objet/arme', bois: 30 },
] as const;
export const LIVRE_DE_LUSTRIE = {
  'lieux-services.json': etablissements.map(({ bois, ...e }) => ({ type: 'lieux-services', ...e, niveaux: [niveau(bois, e.id)] })),
  'activities.json': [{
    id: 'batir-au-comptoir', type: 'activities', label: 'Bâtir un établissement', icon: 'navigation/atelier', contexts: ['interlude'],
    source, maison: adaptation, temps: { activites: 1 },
    when: { kind: 'all', of: [{ kind: 'croissance', croissance: { id: 'colonie' } }, { kind: 'not', of: { kind: 'jungle' } }] },
    refus: { texte: 'La compagnie doit se trouver à la colonie et avoir dégagé la jungle.', adapteDe: source },
    flow: { kind: 'effet', effet: { type: 'batir', sortes: etablissements.map((e) => e.id) } },
  }],
};

/** Lustria 86 l.17-22. Les effectifs sont autant d'établissements indépendants (destruction, vacance). `monument` : la
 *  Bénédiction et la divinité du Monument (#6733). */
function structures(fermes: number, defenses: number, ports: number, salles = 0, monument?: Required<Pick<Structure, 'benediction' | 'dieu'>>, siege?: string): Structure[] {
  const exemplaires = (id: Structure['kind']['id'], n: number): Structure[] =>
    Array.from({ length: n }, (_, i) => ({ id: id + '-' + (i + 1), kind: { id }, niveau: 1 }));
  const services = [
    ...exemplaires('ferme', fermes), ...exemplaires('fortification', defenses), ...exemplaires('port-de-colonie', ports),
    ...exemplaires('lieu-de-divertissement', salles),
  ];
  if (monument) services.push({ id: 'monument', kind: { id: 'monument' }, niveau: 1, ...monument });
  if (siege) services.push({
    id: 'capitole', label: siege, kind: { id: 'capitole' }, niveau: 1,
    when: { kind: 'flag', expr: 'audience-au-capitole' },
    refus: { texte: 'Le siège du pouvoir reste fermé aux visiteurs.', adapteDe: { book: 'lustria', page: 210 } },
  });
  return services;
}

const region = { id: 'lustrie' };
const position = (id: string, label: string, x: number, y: number) => ({ id, label, pos: { x, y }, region, scene: { id: 'cote-' + id } });

/** Les rangées connues renvoient à la table de Lustria 84 l.23-32. La dernière destination reste à découvrir. */
const sites: (Lieu & { etapes: number; sortie: string; retour: number })[] = [
  { ...position('pyramides-des-lianes', 'Pyramides des Lianes', 42, 51), etapes: 1, sortie: 'swamp-town', retour: 1, site: { rangee: 'cite-ensevelie' } },
  { ...position('bassins-de-jade', 'Bassins de Jade', 40, 18), etapes: 2, sortie: 'skeggi', retour: 2, site: { rangee: 'cite-engloutie' } },
  { ...position('terres-des-cendres', 'Terres des Cendres', 18, 15), etapes: 3, sortie: 'skeggi', retour: 3, site: { rangee: 'cite-profanee' } },
  { ...position('terrasses-vides', 'Terrasses vides', 28, 35), etapes: 2, sortie: 'port-reaver', retour: 2, site: { rangee: 'cite-pillee', surPiste: true } },
  { ...position('arche-des-fougeres', 'Arche des Fougères', 40, 77), etapes: 2, sortie: 'santa-magritta', retour: 1, site: { rangee: 'cite-abandonnee' } },
  { ...position('tours-brisees', 'Tours brisées', 19, 84), etapes: 3, sortie: 'citadelle-du-crepuscule', retour: 3, site: { rangee: 'cite-en-ruine' } },
  { ...position('sanctuaire-du-soleil', 'Sanctuaire du Soleil', 10, 52), etapes: 4, sortie: 'port-reaver', retour: 4, site: { rangee: 'cite-vivante' } },
  { ...position('piste-inconnue', 'Piste inconnue', 27, 62), etapes: 2, sortie: 'santa-magritta', retour: 2, site: {} },
];

const provenance = { maison: 'Distances et Étapes de la côte, valeurs d’adaptation MyEdO/game#6502.' };
const piste = (a: string, b: string, km: number, etapes: number): Route => ({
  id: 'piste-' + a + '-' + b, a: { id: a }, b: { id: b }, km, etapes, modes: ['pied'], region,
  provenances: { km: provenance, etapes: provenance },
});

/** Les ports du gazetteer ont un marché terrestre, traduction des produits du port vers la voie de terre
 * (MSRC 13, adaptation #6506). Aucun chargement de navire n'est converti en fret terrestre. */
export function carteDeLustrie(cat: Catalogue): WorldMap {
  function port(id: string, x: number, y: number, etapes: number, services: Structure[], produits: Marche['produits'], demande: Marche['demande']): Lieu & { etapes: number } {
    const def = entreeDe('navalPorts', id, cat);
    if (!def) throw new Error('Port absent du catalogue de la côte : ' + id);
    return {
      ...position(id, def.label, x, y), etapes, port: resolvePortRef({ ref: def.id }, cat),
      market: { produits, demande }, prose: def.dirigeant, source: def.source,
      services: [{ id: 'boutique', kind: { id: 'boutique' } }, ...services],
    };
  }
  const colonie: Lieu = {
    ...position(COLONIE, 'Le comptoir', 59, 52), croissance: { id: 'colonie' },
    port: { taille: 1, richesse: 1, production: ['bois-mer'] }, services: structures(2, 0, 1),
  };
  /** La Bénédiction et la divinité de chaque Monument (Lustria 86 l.19-22). Port Reaver et Swamp Town nomment leur
   *  divinité au Source ; celles de Skeggi et de la Citadelle du Crépuscule sont des valeurs d'adaptation (#6733), la
   *  seconde prise parmi les divinités qui accordent sa Bénédiction de Protection (`gods.json`). */
  const monument = (benediction: NonNullable<Structure['benediction']>['id'], dieu: NonNullable<Structure['dieu']>['id']) => ({ benediction: { id: benediction }, dieu: { id: dieu } });
  const comptoirs = [
    port('skeggi', 69, 10, 4, structures(10, 5, 1, 1, monument('benediction-de-puissance', 'ulric'), 'Le Haut Siège'), ['bois-terre', 'produits-de-luxe-terre', 'commerce-terre'], ['armement', 'vivres']),
    port('port-reaver', 62, 25, 3, structures(3, 1, 1, 2, monument('benediction-de-tenacite', 'manann')), ['bois-terre', 'produits-de-luxe-terre'], ['armement']),
    port('swamp-town', 65, 39, 1, structures(3, 1, 1, 0, monument('benediction-de-chance', 'ranald')), ['bois-terre', 'produits-de-luxe-terre'], ['vivres']),
    // Santa Magritta n'a pas d'inventaire imprimé. Deux fermes nourrissent le port et la salle (#6499).
    port('santa-magritta', 65, 70, 2, structures(2, 1, 1, 1), ['bois-terre', 'commerce-terre'], ['armement', 'vivres']),
    port('citadelle-du-crepuscule', 72, 89, 4, structures(6, 6, 2, 0, monument('benediction-de-protection', 'myrmidia'), 'Quartiers de l’amiral'), ['commerce-terre'], ['bois-terre']),
  ];
  const routes: Route[] = [];
  const ports = comptoirs.map(({ etapes, ...p }) => {
    routes.push(
      piste(COLONIE, p.id, etapes * 20, etapes),
      { id: 'mer-' + p.id, a: { id: COLONIE }, b: { id: p.id }, modes: ['mer'], region,
        sea: true, seaHeading: p.pos.y < colonie.pos.y ? 'nord' : 'sud', km: etapes * 15, etapes,
        provenances: { km: provenance, etapes: provenance } },
    );
    return p;
  });
  // Une issue vers un comptoir permet de vendre le butin avant de rentrer à la colonie pour l'interlude.
  const ruines = structuredClone(sites).map(({ etapes, sortie, retour, ...site }): Lieu => {
    routes.push(piste(COLONIE, site.id, etapes * 20, etapes), piste(site.id, sortie, retour * 20, retour));
    return { ...site, site: { ...site.site, repli: { id: COLONIE } }, motif: 'lieu/ruine' };
  });
  return carteEcrite({
    id: 'cote-de-lustrie', label: 'La côte de Lustrie', depart: { id: COLONIE },
    regions: [{ ...region, label: 'Lustrie', nouveauMonde: true, merChaude: true, savoir: 'lustrie',
      provenanceDuSavoir: { maison: 'La jungle de la côte lustrienne, MyEdO/game#6502.' }, profilDeVoyage: { id: 'lustrie' },
      // Lustria 83 l.9-17.
      provenanceDuProfilDeVoyage: { source: { book: 'lustria', page: 202, note: 'Lignes 9 à 17' } } }],
    places: [colonie, ...ports, ...ruines], routes,
  });
}

/** Une scène de séjour distincte par lieu pour que l'exploration, puis la sortie, ramènent au même nœud. Une place de
 *  huit cases sur huit, le groupe en (2, 4) : valeur d'adaptation MyEdO/game#6497. */
export const scenesDeLustrie = (carte: WorldMap, cat: Catalogue): Scene[] =>
  carte.places.map((p) => p.site
    ? sceneDuSite(p.site.rangee ?? 'rien-ne-subsiste', p.scene.id, p.label, cat)
    : arena({ id: p.scene.id, label: p.label, w: 8, h: 8, heroStart: { x: 2, y: 4 } }));
