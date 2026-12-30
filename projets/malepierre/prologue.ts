/** LA SEMAINE 0 (MyEdO/game#5215) : une bande prêtée entre dans Mordheim, seule avec les rôdeurs du quartier où sa faction s'établit. Le paquet et le
 *  jeu de la campagne, réduits à ces deux lieux. Valeurs d'adaptation MyEdO/game#5215 */
import { campagneDuPaquet, MINUTES_PER_DAY } from '../../src/noyau';
import { composerLeJeu } from '../../src/hote/catalogue';
import type { ContenuDUnJeu } from '../../src/hote/contenu';
import type { Prologue } from '../../src/hote/guide';
import { partieDeCampagne } from '../../src/hote/partieDeCampagne';
import { garanti } from '../../src/lib/garanti';
import {
  ESCARMOUCHE,
  JOURS_PAR_SEMAINE,
  OUVERTURE,
  PRETES,
  PROFILS,
  REGLAGE_DU_TOUR,
  troupePretee,
} from './contenu';
import { COMPOSITION, type Bande, type LIVRE } from './livre';
import malepierreProjet from './malepierre-projet.json';
import type { JeuOuvert } from '../../src/hote/partie';

type Lieu = (typeof malepierreProjet.worldMap.places)[number];

/** Le quartier où la faction `faction` s'établit : celui de son camp, ou, d'un camp hors des ruines, la porte où mène sa route. */
function quartierDe(faction: Bande): Lieu {
  const carte = malepierreProjet.worldMap;
  const camp = garanti(carte.places.find((p) => p.compagnies?.some((c) => c.profil === faction)), faction, 'camp de la faction');
  if ('site' in camp) return camp;
  const route = garanti(carte.routes.find((r) => r.a.id === camp.id || r.b.id === camp.id), camp.id, 'route du camp');
  const porte = route.a.id === camp.id ? route.b.id : route.a.id;
  return garanti(carte.places.find((p) => p.id === porte), porte, 'porte de la cité');
}

/** Le paquet de la semaine 0 de `faction` : le camp de départ de la carte, où attend la bande, son quartier, que tiennent des rôdeurs, et la route de l'un à l'autre. */
function paquetDuPrologue(faction: Bande) {
  const { worldMap: carte, scenes, narratif, ...identite } = malepierreProjet;
  const quartier = quartierDe(faction);
  const depart = garanti(carte.places.find((p) => p.id === carte.depart.id), carte.depart.id, 'départ de la carte');
  const bande = garanti(carte.places.flatMap((p) => p.compagnies ?? []).find((c) => c.profil === faction), faction, 'compagnie de la faction');
  const { tenant: _tenant, services: _services, poi: _poi, ...nu } = quartier as Lieu & Partial<Record<'tenant' | 'services' | 'poi', unknown>>;
  const [modele] = carte.routes;
  return {
    ...identite, id: `malepierre-semaine-0-${faction}`,
    narratif: Object.fromEntries(Object.entries(narratif).map(([cle, valeur]) => [cle, Array.isArray(valeur) ? [] : valeur])),
    scenes: scenes.filter((s) => [depart.scene.id, quartier.scene.id, 'ruines'].includes(s.id)).map((s) => ({ ...s, triggers: [] })),
    worldMap: {
      ...carte,
      places: [{ ...depart, services: [], heberge: [faction], compagnies: [bande] }, { ...nu, compagnies: [{ label: 'Les rôdeurs', profil: 'rodeurs', faction: { id: 'forcats-evades' } }], tenant: { faction: { id: 'forcats-evades' } } }],
      routes: [{ ...modele, id: `${depart.id}--${quartier.id}`, a: { id: depart.id }, b: { id: quartier.id } }],
    },
  };
}

/** Le jeu de la semaine 0 : une troupe sans chef ni solde, une bataille simple. */
const JEU_DU_PROLOGUE = (campagne: ReturnType<typeof campagneDuPaquet>): ContenuDUnJeu<typeof LIVRE> => ({
  id: 'malepierre', tailleDuGroupe: PRETES, formatDuContenu: null, successionDuPatron: null, offreLesPretires: false, richesseDeDepartDeCompagnie: { gold: 5, silver: 0, brass: 0 },
  profilsDeCompagnie: PROFILS,
  reglageDuTour: { ...REGLAGE_DU_TOUR, levees: undefined, lieutenants: undefined, scenarios: [ESCARMOUCHE] } as JeuOuvert<typeof LIVRE>['reglageDuTour'],
  composition: COMPOSITION, campagnes: [campagne], scenarios: [],
});

/** La semaine 0 de la faction `faction` : sa partie, qui finit la veille de la campagne, et la troupe qu'on lui prête. */
export function prologue(faction: string): Prologue {
  const bande = faction as Bande;
  const paquet = campagneDuPaquet(paquetDuPrologue(bande) as unknown as Parameters<typeof campagneDuPaquet>[0], 'malepierre-projet.json', composerLeJeu(COMPOSITION));
  return {
    partie: partieDeCampagne(paquet, JEU_DU_PROLOGUE(paquet), { ouverture: { date: OUVERTURE.date - JOURS_PAR_SEMAINE * MINUTES_PER_DAY, tour: 0 } }),
    troupe: troupePretee(bande),
  };
}
