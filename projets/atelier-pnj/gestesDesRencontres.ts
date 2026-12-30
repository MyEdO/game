/** La page Rencontres de l'Atelier des PNJ : ce qu'elle montre (la liste, la rencontre ouverte, le dialogue ouvert) et ses
 *  gestes, chacun sur la seule rencontre ouverte. Il assemble les gestes d'une rencontre (`rencontres.ts`) sur le document
 *  de la page, et garde ce qui ne vit que le temps de la page : la rencontre ouverte, sa mesure en cours, la mémoire des
 *  tirages et le dialogue. MyEdO/game#7507, MyEdO/game#6553 */
import type { IssueDuCombat } from '../../src/hote/combat';
import type { BilanDeLaRencontre, ListeDAtelier, MembreRegarde, SaisieDAtelier } from '../../hotes/pions/pageDAtelier';
import { numerote } from '../../src/lib/numerote';
import { parseRefKey, refKey } from '../../src/noyau';
import {
  editionDeLaRencontre,
  pionsDuPlacement,
  texteDeLEtat,
  type CampDeLAtelier,
  type SceneEntity,
} from './atelier';
import { alliesALaMain, choixDeLaCadence, mesurerLaRencontre, ouvrirLaRencontre, survivantsDeLaRencontre, type MesureDeLaRencontre } from './combatDeRencontre';
import { compteRendu, enTexte, type CombatGarde } from './compteRendu';
import { arbre } from './listes';
import { ecrireLeDocument, rencontreNeuve, type PnjGarde, type RencontreGardee } from './mesPnj';
import {
  ajouter, auxBarresDuCombat, campDe, changerDeCamp, changerDeTerrain, COMBATS_MESURES, DANGERS, intactsDuTirage, lireLaMesure, lireLaRencontre,
  membresDe, reglerLeNombre, renommer, tirerAuDanger, viseeDuTirage,
  type Danger, type EssaiDuTirage, type MemoireDuTirage, type Resultat, type Tirage,
} from './rencontres';
import { groupeNeuf, milieuxATirer } from './tirage';

/** La source de « Mes personnages » dans la clé d'un ajout (`refKey`), à côté de celles d'`arbreDesPnj`. */
const MIEN = 'mien';
/** Les camps d'une rencontre et leur titre. */
const CAMPS = [['groupe', 'Alliés'], ['ennemis', 'Adversaires']] as const satisfies readonly (readonly [CampDeLAtelier, string])[];
/** Le plus grand nombre qu'une ligne de camp accepte à la saisie : valeur d'adaptation. */
const LIGNE_AU_PLUS = 40;

/** `r` où chaque PNJ d'`entites` entre une fois au camp `camp` (`ajouter`). */
const ajouterTous = (r: RencontreGardee, camp: CampDeLAtelier, entites: readonly SceneEntity[]): Resultat => entites.reduce<Resultat>((pose, entite) => {
  const { rencontre, refus } = ajouter(pose.rencontre, camp, entite, 1);
  return { rencontre, refus: [...pose.refus, ...refus] };
}, { rencontre: r, refus: [] });

/** Pourquoi la rencontre `r` ne se lance pas, `undefined` si elle se lance : chaque camp a au moins un membre.
 *  MyEdO/game#6549 */
function refusDeLancer(r: RencontreGardee): string | undefined {
  const membres = membresDe(r);
  const vides = CAMPS.map(([camp]) => camp).filter((camp) => !membres.some((m) => campDe(m) === camp));
  return vides.length === 2 ? 'Ajoutez un allié et un adversaire pour jouer.' : vides.length ? `Ajoutez un ${vides[0] === 'groupe' ? 'allié' : 'adversaire'} pour jouer.` : undefined;
}

/** Ce que l'issue d'une rencontre dit pour le camp allié, et les survivants de chaque camp
 *  (`survivantsDeLaRencontre`) : nom, Blessures restantes sur leur maximum, États. */
function bilanDeLaRencontre(issue: IssueDuCombat): BilanDeLaRencontre {
  const survivants = survivantsDeLaRencontre(issue);
  return {
    issue: issue.issue === 'victoire' ? 'Le camp allié l’emporte' : 'Le camp allié est vaincu',
    camps: ([['Alliés debout', 'groupe'], ['Adversaires debout', 'ennemis']] as const).map(([titre, camp]) => ({
      titre, survivants: survivants[camp].map((c) => ({
        nom: c.nom, etat: [`${Math.max(0, c.blessures[0])}/${c.blessures[1]} Blessures`, ...c.etats.map((x) => texteDeLEtat(x.id, x.valeur))].join(', '),
      })),
    })),
  };
}

/** Ce que la page tient, et que ses gestes écrivent. */
interface Document {
  mes: PnjGarde[];
  rencontres: RencontreGardee[];
  /** Ce que dit le dernier combat de chaque rencontre, par son nom. */
  bilans: Map<string, BilanDeLaRencontre>;
  /** Les camps que dirige le joueur ; l'ordinateur dirige les autres. */
  aLaMain: Record<CampDeLAtelier, boolean>;
  message: string;
  /** Les rangs choisis dans Mes personnages : l'ajout à une rencontre les rend. */
  choisis?: Set<number>;
}
interface Portes {
  tirerUneGraine: () => number;
  enregistrer: () => boolean;
  /** Les personnages gardés que vise un geste : les choisis, ou celui qui est ouvert. */
  vises: (choisies: boolean) => PnjGarde[];
  /** Ce qu'offre « Quel PNJ ? » (`arbreDesPnj`), et le personnage neuf d'une de ses entrées. */
  offre: ListeDAtelier;
  neuf: (cle: string) => SceneEntity;
  mien: (p: PnjGarde) => { cle: string; nom: string; precision: string };
  membre: (entite: SceneEntity) => Omit<MembreRegarde, 'nombre' | 'enFace'>;
}

/** Le dialogue ouvert de la page. */
type Dialogue =
  | { sorte: 'tirage'; graine: number }
  | { sorte: 'terrain' | 'supprimer' }
  | { sorte: 'dans'; qui: PnjGarde[]; vers: string; camp: CampDeLAtelier; refus?: string }
  | { sorte: 'journaux'; rang: number; combats: readonly CombatGarde[] };

/** Ce que la page Rencontres tient : le document et ses portes, et ce qui ne vit que le temps de la page. */
interface Rencontres extends Portes {
  readonly doc: Document;
  /** La scène du terrain vide. */
  readonly arene: string;
  /** Le nom de la rencontre ouverte. */
  ouverte?: string;
  /** Le membre de la rencontre ouverte dont on regarde la fiche. */
  regarde?: string;
  /** La mesure de la rencontre ouverte, un combat par pas ; `essai`, celle d'un tirage qui se corrige (`tirerAuDanger`). */
  mesure?: { pas: Generator<Partial<EssaiDuTirage>, void>; lue?: MesureDeLaRencontre; essai?: EssaiDuTirage; enCours: boolean };
  /** Rendre la main au milieu d'un combat de la mesure : ce que dit l'appel en cours d'`avancerLaMesure`. */
  ceder: () => boolean;
  /** Ce que disait de la rencontre ouverte l'essai d'avant son dernier changement. */
  essaiDAvant?: Pick<MesureDeLaRencontre, 'combats' | 'victoires'>;
  /** Le dernier combat joué de la rencontre ouverte. */
  joue?: CombatGarde;
  /** Le lieu et le danger du dernier tirage, proposés au suivant ; aucun lieu tant qu'aucun n'est choisi. */
  lieu?: string;
  danger: Danger;
  /** Ce que le dernier tirage de chaque rencontre y a posé. */
  readonly tirages: Map<string, MemoireDuTirage>;
  dialogue?: Dialogue;
}


const terrainDe = (s: Rencontres, { scene }: RencontreGardee): string => (scene.id === s.arene ? 'Terrain vide' : scene.label ?? scene.id);
const deNom = (s: Rencontres, nom: string) => s.doc.rencontres.find((r) => r.nom === nom)!;
const courante = (s: Rencontres) => deNom(s, s.ouverte!);
const noms = (s: Rencontres) => s.doc.rencontres.map((r) => r.nom).sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }));
const nomNeuf = (s: Rencontres) => numerote('Rencontre', new Set(noms(s)));
const lieuDuTirage = (s: Rencontres) => s.lieu ?? milieuxATirer()[0].id;

/** Arrête la mesure de la rencontre `nom` et oublie ce que ses combats ont dit. */
function effacer(s: Rencontres, nom: string): void {
  if (nom === s.ouverte) {
    s.essaiDAvant = s.mesure?.lue ?? s.essaiDAvant;
    cesserLaMesure(s);
    s.mesure = s.joue = undefined;
  }
  s.doc.bilans.delete(nom);
}
/** Abandonne le combat en cours de la mesure ; ceux déjà joués restent lus. */
function cesserLaMesure(s: Rencontres): void {
  if (!s.mesure?.enCours) return;
  s.mesure.enCours = false;
  s.mesure.pas.return();
}
function ouvrir(s: Rencontres, nom: string | undefined): void {
  if (s.ouverte !== undefined) effacer(s, s.ouverte);
  // Rien n'y est encore : elle ne se garde pas.
  const quittee = s.doc.rencontres.find((r) => r.nom === s.ouverte);
  if (quittee && s.ouverte !== nom && !membresDe(quittee).length && quittee.scene.id === s.arene) garder(s, s.doc.rencontres.filter((r) => r !== quittee));
  s.ouverte = nom;
  s.dialogue = s.essaiDAvant = undefined;
}
/** Ferme la rencontre ouverte si le document ne la tient plus. */
function verifier(s: Rencontres): void {
  if (s.ouverte !== undefined && !s.doc.rencontres.some((r) => r.nom === s.ouverte)) ouvrir(s, undefined);
}
/** Garde les rencontres `rencontres`, et dit `refus` après ce que l'enregistrement dit. */
function garder(s: Rencontres, rencontres: RencontreGardee[], refus: readonly string[] = []): void {
  s.doc.rencontres = rencontres;
  s.enregistrer();
  s.doc.message = [s.doc.message, ...refus].filter(Boolean).join('\n');
}
/** Garde ce qu'un geste rend de la rencontre ouverte ; inchangée, sa mesure et son bilan restent. */
function ecrire(s: Rencontres, { rencontre, refus }: Resultat): void {
  if (rencontre === courante(s)) return void (s.doc.message = refus.join('\n'));
  effacer(s, rencontre.nom);
  garder(s, s.doc.rencontres.map((r) => (r.nom === rencontre.nom ? rencontre : r)), refus);
}

/** Les combats dont la rencontre ouverte garde le journal : le dernier joué, ou ceux de sa mesure. */
const combats = (s: Rencontres): readonly CombatGarde[] => (s.joue ? [s.joue] : s.mesure?.lue?.joues ?? []);
const nomDuCombat = (s: Rencontres, rang: number): string => (s.joue ? 'Combat joué' : `Combat ${rang + 1}`);

function* mesurer(s: Rencontres, r: RencontreGardee): Generator<Partial<EssaiDuTirage>, void> {
  for (const lue of mesurerLaRencontre(r.scene, r.combat!, s.tirerUneGraine(), COMBATS_MESURES, () => s.ceder())) yield { mesure: lue };
}

/** Pose dans la rencontre ouverte la bande de `tirage`. */
function poserLaBande(s: Rencontres, { rencontre, refus, memoire }: Tirage): void {
  s.tirages.set(s.ouverte!, memoire);
  garder(s, s.doc.rencontres.map((r) => (r.nom === s.ouverte ? { ...rencontre, nom: r.nom } : r)), refus);
}

/** Tire une bande dans la rencontre ouverte sur `graine`, à la place de la précédente ; face à des alliés, les pas de la
 *  mesure la corrigent (`tirerAuDanger`). */
function tirerDansLaRencontre(s: Rencontres, graine: number): void {
  const r = courante(s);
  const pas = tirerAuDanger(r, { lieu: lieuDuTirage(s), danger: s.danger, graine }, s.tirages.get(r.nom), () => s.ceder());
  const essai = pas.next().value!;
  if (essai.tirage.rencontre === r) return void (s.doc.message = essai.tirage.refus.join('\n'));
  effacer(s, r.nom);
  poserLaBande(s, essai.tirage);
  if (essai.tirage.visee.source === 'campDEnFace') s.mesure = { pas, essai, enCours: true };
}

/** Pose les personnages du dialogue « Ajouter à une rencontre » dans la rencontre qu'il vise, née au besoin, et l'ouvre. */
function poserDansLaRencontre(s: Rencontres, d: Extract<Dialogue, { sorte: 'dans' }>): void {
  const nom = d.vers || nomNeuf(s);
  const avant = d.vers ? deNom(s, nom) : rencontreNeuve(nom);
  const { rencontre: r, refus } = ajouterTous(avant, d.camp, d.qui.map((p) => p.entite));
  if (membresDe(r).length === membresDe(avant).length) return void (s.dialogue = { ...d, refus: refus.join('\n') });
  effacer(s, nom);
  garder(s, d.vers ? s.doc.rencontres.map((x) => (x.nom === nom ? r : x)) : [...s.doc.rencontres, r], refus);
  s.doc.choisis = undefined;
  ouvrir(s, nom);
}

/** Joue le geste `a` de la page Rencontres, ou de ses dialogues. */
function saisir(s: Rencontres, a: string, { valeur, id, k, sorte }: SaisieDAtelier): void {
  s.doc.message = '';
  switch (a) {
    case 'nouvelleRencontre': {
      ouvrir(s, undefined);
      const nom = nomNeuf(s);
      garder(s, [...s.doc.rencontres, rencontreNeuve(nom)]);
      return ouvrir(s, nom);
    }
    case 'voirLaRencontre': s.regarde = undefined; return k === s.ouverte ? void (s.dialogue = undefined) : ouvrir(s, k);
    case 'quitterLaRencontre': return ouvrir(s, undefined);
    case 'lieu': s.regarde = undefined; return ouvrir(s, undefined);
    case 'nomDeLaRencontre': {
      const [de, vers] = [s.ouverte!, valeur.trim()];
      const rendu = renommer(s.doc.rencontres, s.doc.bilans, de, vers);
      if ('refus' in rendu) return void (s.doc.message = rendu.refus);
      s.doc.bilans = rendu.bilans;
      const tirage = s.tirages.get(de);
      if (s.tirages.delete(de)) s.tirages.set(vers, tirage!);
      s.ouverte = vers;
      return garder(s, rendu.rencontres);
    }
    case 'ajouterALaRencontre': {
      if (!valeur) return;
      const { id: source, spec } = parseRefKey(valeur);
      const entite = source === MIEN ? s.doc.mes.find((p) => p.entite.id === spec)!.entite : s.neuf(valeur);
      return ecrire(s, ajouter(courante(s), sorte as CampDeLAtelier, entite, 1));
    }
    case 'moinsDUn': case 'plusDUn': {
      const { nombre } = Object.values(lireLaRencontre(courante(s))).flatMap((c) => c.lignes).find((l) => l.ids.includes(id!))!;
      return ecrire(s, reglerLeNombre(courante(s), id!, nombre + (a === 'plusDUn' ? 1 : -1)));
    }
    case 'combienDansLeCamp':
      if (valeur.trim()) ecrire(s, reglerLeNombre(courante(s), id!, Math.min(LIGNE_AU_PLUS, Math.max(0, Math.round(Number(valeur))))));
      return;
    case 'groupeDebutant': return ecrire(s, ajouterTous(courante(s), 'groupe', groupeNeuf(s.tirerUneGraine())));
    case 'ficheDeLaRencontre': s.regarde = id; return;
    case 'quitterLaFiche': s.regarde = undefined; return;
    case 'passerEnFace': s.regarde = undefined; return ecrire(s, changerDeCamp(courante(s), id!, k as CampDeLAtelier));
    case 'tirerUneBande': s.dialogue = { sorte: 'tirage', graine: s.tirerUneGraine() }; return;
    case 'lieuDuTirage': s.lieu = valeur || s.lieu; return;
    case 'dangerDuTirage': s.danger = k as Danger; return;
    case 'tirerLaBande': {
      const { graine } = s.dialogue as Extract<Dialogue, { sorte: 'tirage' }>;
      s.dialogue = undefined;
      return tirerDansLaRencontre(s, graine);
    }
    case 'tirerANouveau': return tirerDansLaRencontre(s, s.tirerUneGraine());
    case 'mesurerLaRencontre': {
      const r = courante(s);
      effacer(s, r.nom);
      s.mesure = { pas: mesurer(s, r), enCours: true };
      return;
    }
    case 'arreterLaMesure': return cesserLaMesure(s);
    case 'lireLesCombats': s.dialogue = { sorte: 'journaux', rang: 0, combats: combats(s) }; return;
    case 'combatALire': s.dialogue = { ...s.dialogue as Extract<Dialogue, { sorte: 'journaux' }>, rang: Number(valeur) }; return;
    case 'quiDirige': s.doc.aLaMain = { ...s.doc.aLaMain, [sorte as CampDeLAtelier]: k === 'joueur' }; return;
    case 'cadenceDuCombat': s.doc.aLaMain = { ...s.doc.aLaMain, groupe: k !== 'auto' }; return;
    case 'changerDeTerrain': s.dialogue = { sorte: 'terrain' }; return;
    case 'terrainVide': return poserSurLeTerrain(s);
    case 'supprimerLaRencontre': s.dialogue = { sorte: 'supprimer' }; return;
    case 'oublierLaRencontre': {
      const nom = s.ouverte!;
      ouvrir(s, undefined);
      s.tirages.delete(nom);
      return garder(s, s.doc.rencontres.filter((r) => r.nom !== nom));
    }
    case 'dansUneRencontre':
      s.dialogue = { sorte: 'dans', qui: s.vises(k === 'selection'), vers: s.ouverte ?? noms(s)[0] ?? '', camp: 'ennemis' };
      return;
    case 'fermerDialogue': s.dialogue = undefined; return;
  }
  if (s.dialogue?.sorte !== 'dans') return;
  const { refus: _r, ...d } = s.dialogue;
  switch (a) {
    case 'versLaRencontre': s.dialogue = { ...d, vers: valeur }; break;
    case 'campDansLaRencontre': s.dialogue = { ...d, camp: k as CampDeLAtelier }; break;
    case 'poserDansLaRencontre': poserDansLaRencontre(s, d); break;
  }
}

/** La rencontre ouverte passe sur la scène `scene`, l'arène vide sans elle, ses personnages reposés. */
function poserSurLeTerrain(s: Rencontres, scene?: RencontreGardee['scene']): void {
  s.dialogue = undefined;
  s.doc.message = '';
  ecrire(s, changerDeTerrain(courante(s), scene ? { scene, combat: null } : rencontreNeuve(s.ouverte!)));
}

/** Joue un combat de plus de la mesure en cours, ou sa part que `rendre` interrompt, la bande qu'elle corrige posée à
 *  mesure : s'il en `reste` à jouer, et si l'appel en a fini un (`neuf`). */
function avancerLaMesure(s: Rencontres, rendre: () => boolean = () => false): { reste: boolean; neuf: boolean } {
  if (!s.mesure?.enCours) return { reste: false, neuf: false };
  s.ceder = rendre;
  const { value, done } = s.mesure.pas.next();
  const neuve = value?.tirage && value.tirage !== s.mesure.essai!.tirage;
  if (neuve) poserLaBande(s, value.tirage!);
  const lue = value?.mesure?.combats ? value.mesure : s.mesure.lue;
  const neuf = !!done || !!neuve || lue !== s.mesure.lue;
  s.mesure = { ...s.mesure, lue, essai: value?.tirage ? value as EssaiDuTirage : s.mesure.essai };
  s.mesure.enCours = !done && (!!s.mesure.essai || (lue?.combats ?? 0) < COMBATS_MESURES);
  return { reste: s.mesure.enCours, neuf };
}

/** Ouvre le combat de la rencontre ouverte ; sa `fin` en garde le bilan, et comme `quitter` les raccourcis
 *  (`auxBarresDuCombat`) et qui y dirigeait les alliés. */
function jouer(s: Rencontres) {
  const r = courante(s);
  effacer(s, r.nom);
  const { partie, recus } = ouvrirLaRencontre(r.scene, r.combat!, s.tirerUneGraine(), s.doc.aLaMain);
  const clore = (combat: CombatGarde): void => {
    s.joue = combat;
    s.doc.aLaMain = { ...s.doc.aLaMain, groupe: alliesALaMain() };
    const { rencontre, mes } = auxBarresDuCombat(r, s.doc.mes, combat.combattants);
    Object.assign(s.doc, { mes, rencontres: s.doc.rencontres.map((x) => (x.nom === r.nom ? rencontre : x)) });
    s.enregistrer();
    partie.partie.fermer();
  };
  return {
    partie, recus,
    fin(issue: IssueDuCombat) {
      s.doc.bilans.set(r.nom, bilanDeLaRencontre(issue));
      clore({ issue: issue.issue, combattants: issue.combattants, faits: issue.faits });
    },
    quitter: (faits: CombatGarde['faits']) => clore({ combattants: partie.partie.etat().battle?.combatants ?? [], faits }),
  };
}

/** Le journal du combat de rang `rang` en texte, ou, sans rang, ceux de tous les combats gardés. */
function exporterLesJournaux(s: Rencontres, rang?: number) {
  const enTete = `${s.ouverte!}, ${terrainDe(s, courante(s))}`;
  const textes = combats(s).map((c, i) => enTexte(`${enTete}, ${nomDuCombat(s, i).toLowerCase()}`, compteRendu(c)));
  return rang === undefined
    ? { nom: `${s.ouverte!} - journaux`, contenu: [...(!s.joue && s.mesure?.lue ? [`${enTete}\n${lireLaMesure(s.mesure.lue).phrase}\n`] : []), ...textes].join(`\n${'='.repeat(60)}\n\n`) }
    : { nom: `${s.ouverte!} - ${nomDuCombat(s, rang).toLowerCase()}`, contenu: textes[rang] };
}

/** La liste, et la rencontre ouverte s'il y en a une. */
function donnees(s: Rencontres) {
  const liste = noms(s).map((nom) => {
    const r = deNom(s, nom);
    const pions = pionsDuPlacement(editionDeLaRencontre(nom, r.scene), r.combat).map((p) => ({ ...p, id: `${nom}/${p.id}` }));
    return { nom, terrain: terrainDe(s, r), camps: { groupe: pions.filter((p) => p.camp === 'groupe'), ennemis: pions.filter((p) => p.camp === 'ennemis') } };
  });
  if (s.ouverte === undefined) return { liste };
  const r = courante(s);
  const lue = lireLaRencontre(r);
  const tirage = s.tirages.get(s.ouverte);
  const figures = new Map(pionsDuPlacement(editionDeLaRencontre(r.nom, r.scene), r.combat).map((p) => [p.id, p]));
  return {
    liste,
    ouverte: {
      nom: s.ouverte, terrain: terrainDe(s, r), refus: refusDeLancer(r), bilan: s.doc.bilans.get(s.ouverte), essais: COMBATS_MESURES, cadence: choixDeLaCadence(s.doc.aLaMain),
      camps: CAMPS.map(([camp, titre]) => ({
        camp, titre, main: s.doc.aLaMain[camp] ? 'joueur' as const : 'ordinateur' as const,
        lignes: lue[camp].lignes.map(({ ids, ids: [id], nom, sousTitre, nombre }) => ({ id, ids, nom, sousTitre, nombre, figure: figures.get(id) })),
      })),
      offre: { groupes: [
        ...(s.doc.mes.length ? [{ nom: 'Mes personnages', entrees: s.doc.mes.map((p) => ({ ...s.mien(p), cle: refKey(MIEN, p.entite.id) })) }] : []),
        ...(s.offre.groupes ?? []),
      ] },
      tiree: !!tirage && intactsDuTirage(r, tirage).length > 0,
      mesure: s.mesure && {
        enCours: s.mesure.enCours, joues: s.mesure.lue?.combats ?? 0, lecture: s.mesure.lue && lireLaMesure(s.mesure.lue),
      },
      essaiDAvant: s.essaiDAvant,
      journaux: combats(s).length,
    },
  };
}

/** Le membre regardé de la rencontre ouverte ; aucun quand elle ne l'a plus. */
function membreRegarde(s: Rencontres): MembreRegarde | undefined {
  const vu = s.ouverte === undefined ? undefined : membresDe(courante(s)).find((m) => m.entite.id === s.regarde);
  if (!vu) return undefined;
  const camp = campDe(vu);
  const { nom, nombre } = lireLaRencontre(courante(s))[camp].lignes.find((l) => l.ids.includes(vu.entite.id))!;
  return { ...s.membre(vu.entite), nom, nombre, enFace: camp === 'ennemis' ? 'groupe' : 'ennemis' };
}

/** Les données du dialogue ouvert, `undefined` sans lui. */
function donneesDuDialogue(s: Rencontres) {
  const d = s.dialogue;
  switch (d?.sorte) {
    case undefined: return undefined;
    case 'tirage': {
      return {
        sorte: 'tirage', lieux: arbre(milieuxATirer()), lieu: lieuDuTirage(s), dangers: DANGERS.map((x) => [x.id, x.libelle] as const), danger: s.danger,
        ajuste: viseeDuTirage(courante(s), s.danger, d.graine).source === 'campDEnFace',
      } as const;
    }
    case 'terrain': return { sorte: 'terrain' } as const;
    case 'supprimer': return { sorte: 'supprimer', nom: s.ouverte! } as const;
    case 'dans': return {
      sorte: 'dans', qui: d.qui.map((p) => s.mien(p).nom), rencontres: noms(s), vers: d.vers, camps: CAMPS, camp: d.camp, refus: d.refus,
    } as const;
    case 'journaux': {
      const { rang, combats: gardes } = d;
      return { sorte: 'journaux', rang, combats: gardes.map((c, i) => `${nomDuCombat(s, i)} : ${compteRendu({ ...c, faits: [] }).issue}`), lu: compteRendu(gardes[rang]) } as const;
    }
  }
}

/** La page Rencontres du document `doc` : ses gestes, et ce que l'hôte en montre. */
export function gestesDesRencontres(doc: Document, portes: Portes) {
  const s: Rencontres = { ...portes, doc, arene: rencontreNeuve('').scene.id, ceder: () => false, danger: 'equilibree', tirages: new Map() };
  return {
    saisir: (a: string, saisie: SaisieDAtelier) => saisir(s, a, saisie),
    effacer: (nom: string) => effacer(s, nom),
    ouvrir: (nom: string | undefined) => ouvrir(s, nom),
    verifier: () => verifier(s),
    poserSurLeTerrain: (scene?: RencontreGardee['scene']) => poserSurLeTerrain(s, scene),
    avancerLaMesure: (rendre?: () => boolean) => avancerLaMesure(s, rendre),
    jouer: () => jouer(s),
    /** Le fichier de la rencontre ouverte, seule. */
    exporter: () => ({ nom: s.ouverte!, contenu: ecrireLeDocument([], [courante(s)]) }),
    exporterLesJournaux: (rang?: number) => exporterLesJournaux(s, rang),
    donnees: () => donnees(s),
    regarde: () => membreRegarde(s),
    dialogue: () => donneesDuDialogue(s),
  };
}
