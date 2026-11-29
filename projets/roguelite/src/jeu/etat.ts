/**
 * L'état d'une partie et sa création : la compagnie, les candidats, le hameau.
 */
import { nouvelleRecrue, porterAuNiveau, preparerLesPossessionsDeCarriere, tirerUneEspece, type Combatant, type Money } from '../noyau';

import {
  candidatsAuPalier,
  ESPECES,
  estUtile,
  IdBatiment,
  type Rang,
  type LieuDeSejour,
  OR_INITIAL,
  PROFILS,
  Profil,
  TypeDeSalle,
} from './valeurs';
import { choisir, enCouronnes, mouvoirLaBourse, noter, tirer } from './outils';
import { prendreSesArmes, remettreLesObjets, tenirLesObjets } from './boutiques';
import type { Tutoriel } from './quete';

/** Un séjour au bâtiment `ou` : `reste` jours sur `total` ; le héros ne part pas en expédition. */
export interface Sejour { ou: LieuDeSejour; reste: number; total: number }
/** `rang` : où le joueur l'a placé à l'entrée d'une rencontre (`rangDe`) ; sa consigne de combat est la doctrine de son
 *  combattant (`Combatant.aiDoctrine`). */
export interface Heros { c: Combatant; carriere: string; espece: string; expeditions: number; victoires: number; sejour?: Sejour; rang?: Rang }
/** `ouverte` : le groupe est entré dans une salle à choix (`EPREUVES`, `CAMP`) et attend le choix de son action. */
export interface Salle { type: TypeDeSalle; ennemis: string[]; faite: boolean; ouverte?: true }
/** `prieres` : les Bénis qui ont déjà prié pour soigner pendant l'expédition. */
/** `munitions` : les munitions de chaque héros au départ, par objet du catalogue ; elles sont ramassées au retour. */
/** `jourAPasser` : la journée de la dernière salle franchie, que le groupe passe en repartant ou en rentrant. */
/** `bourseAuDepart` : ce que portaient ensemble les bourses du groupe au départ ; le gain de l'expédition se lit au-delà
 *  (`gainDeLExpedition`). */
export interface Expedition { destination: string; salles: Salle[]; index: number; groupe: string[]; bourseAuDepart: Money; trophees: number; px: number; prieres: string[]; munitions?: Record<string, Record<string, number>>; jourAPasser?: true }

/** `tutoriel` : les quêtes d'une partie neuve (`./quete`), `null` une fois soldées ou passées. La monnaie vit dans la
 *  bourse de chaque héros. */
export interface Etat {
  version: 6;
  graine: number;
  jour: number;
  trophees: number;
  batiments: Record<IdBatiment, number>;
  roster: Heros[];
  candidats: Heros[];
  expedition: Expedition | null;
  bossVaincus: string[];
  journal: string[];
  tutoriel: Tutoriel | null;
}


export function nouvellePartie(graine: number): Etat {
  const e: Etat = {
    version: 6, graine, jour: 1, trophees: 0,
    batiments: { relais: 0, temple: 0, salle: 0, forge: 0, cartographe: 0 },
    roster: [], candidats: [], expedition: null, bossVaincus: [], journal: [], tutoriel: { vus: [] },
  };
  for (const p of compagnieDeDepart(e)) e.roster.push(recrue(e, p));
  renouvelerLesCandidats(e);
  mouvoirLaBourse(e, e.roster, enCouronnes(OR_INITIAL), 1);
  noter(e, 'Quatre aventuriers descendent de la diligence à Grisefosse. Le hameau est en ruines ; tout reste à bâtir.');
  return e;
}

/** La compagnie de départ : le front et le soigneur ouverts au relais 0, puis deux autres carrières de ce palier tirées
 *  sans doublon. */
function compagnieDeDepart(e: Etat): Profil[] {
  const ouvertes = PROFILS.filter((p) => p.relais === 0);
  const fixes = (['front', 'soigneur'] as const).map((r) => ouvertes.find((p) => p.role === r)!);
  const rng = tirer(e);
  const autres = ouvertes.filter((p) => !fixes.includes(p));
  const premier = choisir(rng, autres);
  return [...fixes, premier, choisir(rng, autres.filter((p) => p !== premier))];
}

/** Une recrue de la carrière `p` : une espèce que sa carrière admet (`tirerUneEspece`), son dieu tiré parmi ceux du
 *  profil, créée par le brouillon du noyau (`nouvelleRecrue`), portée par le noyau au niveau où la carrière s'engage
 *  (`porterAuNiveau`), puis équipée des possessions prévues par son profil de recrutement. */
export function recrue(e: Etat, p: Profil): Heros {
  const rng = tirer(e);
  const espece = tirerUneEspece(rng, p.id, Object.keys(ESPECES));
  const identite = p.dieux ? { ...p.identite, talent: { ...p.identite.talent, spec: choisir(rng, p.dieux) } } : p.identite;
  const graine = e.graine++;
  const h: Heros = { c: porterAuNiveau(nouvelleRecrue(graine, p.id, espece, identite, estUtile), p.niveau, graine), carriere: p.id, espece, expeditions: 0, victoires: 0 };
  const possessions = preparerLesPossessionsDeCarriere(h.c, p.possessionsDeCarriere ?? [], e.graine++);
  h.c = possessions.heros;
  tenirLesObjets(e, h, possessions.objets);
  if (p.dotation) remettreLesObjets(e, h, p.dotation);
  prendreSesArmes(e, h);
  return h;
}

/** Les candidats du relais (`candidatsAuPalier`) : chacun tiré à chance égale parmi les carrières ouvertes par le palier du relais dont le
 *  rôle manque encore au tirage, et parmi toutes les carrières ouvertes quand chaque rôle y est déjà. */
export function renouvelerLesCandidats(e: Etat): void {
  const ouvertes = PROFILS.filter((p) => p.relais <= e.batiments.relais);
  const rng = tirer(e);
  const tires: Profil[] = [];
  e.candidats = Array.from({ length: candidatsAuPalier(e.batiments.relais) }, () => {
    const neuves = ouvertes.filter((x) => !tires.some((t) => t.role === x.role));
    const p = choisir(rng, neuves.length ? neuves : ouvertes);
    tires.push(p);
    return recrue(e, p);
  });
}
