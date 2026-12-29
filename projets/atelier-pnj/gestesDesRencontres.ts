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
  type Equipe,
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
const CAMPS = [['allie', 'Alliés'], ['ennemi', 'Adversaires']] as const satisfies readonly (readonly [Equipe, string])[];
/** Le plus grand nombre qu'une ligne de camp accepte à la saisie : valeur d'adaptation. */
const LIGNE_AU_PLUS = 40;

/** `r` où chaque PNJ d'`entites` entre une fois au camp `camp` (`ajouter`). */
const ajouterTous = (r: RencontreGardee, camp: Equipe, entites: readonly SceneEntity[]): Resultat => entites.reduce<Resultat>((pose, entite) => {
  const { rencontre, refus } = ajouter(pose.rencontre, camp, entite, 1);
  return { rencontre, refus: [...pose.refus, ...refus] };
}, { rencontre: r, refus: [] });

/** Pourquoi la rencontre `r` ne se lance pas, `undefined` si elle se lance : chaque camp a au moins un membre.
 *  MyEdO/game#6549 */
function refusDeLancer(r: RencontreGardee): string | undefined {
  const membres = membresDe(r);
  const vides = CAMPS.map(([camp]) => camp).filter((camp) => !membres.some((m) => campDe(m) === camp));
  return vides.length === 2 ? 'Ajoutez un allié et un adversaire pour jouer.' : vides.length ? `Ajoutez un ${vides[0] === 'allie' ? 'allié' : 'adversaire'} pour jouer.` : undefined;
}

/** Ce que l'issue d'une rencontre dit pour le camp allié, et les survivants de chaque camp
 *  (`survivantsDeLaRencontre`) : nom, Blessures restantes sur leur maximum, États. */
function bilanDeLaRencontre(issue: IssueDuCombat): BilanDeLaRencontre {
  const survivants = survivantsDeLaRencontre(issue);
  return {
    issue: issue.issue === 'victoire' ? 'Le camp allié l’emporte' : 'Le camp allié est vaincu',
    camps: ([['Alliés debout', 'allie'], ['Adversaires debout', 'ennemi']] as const).map(([titre, camp]) => ({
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
  aLaMain: Record<Equipe, boolean>;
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
  | { sorte: 'dans'; qui: PnjGarde[]; vers: string; camp: Equipe; refus?: string }
  | { sorte: 'journaux'; rang: number; combats: readonly CombatGarde[] };

export function gestesDesRencontres(e: Document, { tirerUneGraine, enregistrer, vises, offre, neuf, mien, membre }: Portes) {
  let ouverte: string | undefined;
  /** Le membre de la rencontre ouverte dont on regarde la fiche. */
  let regarde: string | undefined;
  /** La mesure de la rencontre ouverte, un combat par pas ; `essai`, celle d'un tirage qui se corrige (`tirerAuDanger`). */
  let mesure: { pas: Generator<Partial<EssaiDuTirage>, void>; lue?: MesureDeLaRencontre; essai?: EssaiDuTirage; enCours: boolean } | undefined;
  /** Rendre la main au milieu d'un combat de la mesure : ce que dit l'appel en cours d'`avancerLaMesure`. */
  let ceder = (): boolean => false;
  /** Ce que disait de la rencontre ouverte l'essai d'avant son dernier changement. */
  let essaiDAvant: Pick<MesureDeLaRencontre, 'combats' | 'victoires'> | undefined;
  /** Le dernier combat joué de la rencontre ouverte. */
  let joue: CombatGarde | undefined;
  /** Le lieu et le danger du dernier tirage, proposés au suivant ; aucun lieu tant qu'aucun n'est choisi. */
  let lieu: string | undefined;
  let danger: Danger = 'equilibree';
  /** Ce que le dernier tirage de chaque rencontre y a posé. */
  const tirages = new Map<string, MemoireDuTirage>();
  let dialogue: Dialogue | undefined;

  const arene = rencontreNeuve('').scene.id;
  const terrainDe = ({ scene }: RencontreGardee): string => (scene.id === arene ? 'Terrain vide' : scene.label ?? scene.id);
  const deNom = (nom: string) => e.rencontres.find((r) => r.nom === nom)!;
  const courante = () => deNom(ouverte!);
  const noms = () => e.rencontres.map((r) => r.nom).sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }));
  const nomNeuf = () => numerote('Rencontre', new Set(noms()));
  const lieuDuTirage = () => lieu ?? milieuxATirer()[0].id;

  /** Arrête la mesure de la rencontre `nom` et oublie ce que ses combats ont dit. */
  function effacer(nom: string): void {
    if (nom === ouverte) {
      essaiDAvant = mesure?.lue ?? essaiDAvant;
      cesserLaMesure();
      mesure = joue = undefined;
    }
    e.bilans.delete(nom);
  }
  /** Abandonne le combat en cours de la mesure ; ceux déjà joués restent lus. */
  function cesserLaMesure(): void {
    if (!mesure?.enCours) return;
    mesure.enCours = false;
    mesure.pas.return();
  }
  function ouvrir(nom: string | undefined): void {
    if (ouverte !== undefined) effacer(ouverte);
    // Rien n'y est encore : elle ne se garde pas.
    const quittee = e.rencontres.find((r) => r.nom === ouverte);
    if (quittee && ouverte !== nom && !membresDe(quittee).length && quittee.scene.id === arene) garder(e.rencontres.filter((r) => r !== quittee));
    ouverte = nom;
    dialogue = essaiDAvant = undefined;
  }
  /** Ferme la rencontre ouverte si le document ne la tient plus. */
  function verifier(): void {
    if (ouverte !== undefined && !e.rencontres.some((r) => r.nom === ouverte)) ouvrir(undefined);
  }
  /** Garde les rencontres `rencontres`, et dit `refus` après ce que l'enregistrement dit. */
  function garder(rencontres: RencontreGardee[], refus: readonly string[] = []): void {
    e.rencontres = rencontres;
    enregistrer();
    e.message = [e.message, ...refus].filter(Boolean).join('\n');
  }
  /** Garde ce qu'un geste rend de la rencontre ouverte ; inchangée, sa mesure et son bilan restent. */
  function ecrire({ rencontre, refus }: Resultat): void {
    if (rencontre === courante()) return void (e.message = refus.join('\n'));
    effacer(rencontre.nom);
    garder(e.rencontres.map((r) => (r.nom === rencontre.nom ? rencontre : r)), refus);
  }

  /** Les combats dont la rencontre ouverte garde le journal : le dernier joué, ou ceux de sa mesure. */
  const combats = (): readonly CombatGarde[] => (joue ? [joue] : mesure?.lue?.joues ?? []);
  const nomDuCombat = (rang: number): string => (joue ? 'Combat joué' : `Combat ${rang + 1}`);

  function* mesurer(r: RencontreGardee): Generator<Partial<EssaiDuTirage>, void> {
    for (const lue of mesurerLaRencontre(r.scene, r.combat!, tirerUneGraine(), COMBATS_MESURES, () => ceder())) yield { mesure: lue };
  }

  /** Pose dans la rencontre ouverte la bande de `tirage`. */
  function poserLaBande({ rencontre, refus, memoire }: Tirage): void {
    tirages.set(ouverte!, memoire);
    garder(e.rencontres.map((r) => (r.nom === ouverte ? { ...rencontre, nom: r.nom } : r)), refus);
  }

  /** Tire une bande dans la rencontre ouverte sur `graine`, à la place de la précédente ; face à des alliés, les pas de la
   *  mesure la corrigent (`tirerAuDanger`). */
  function tirerDansLaRencontre(graine: number): void {
    const r = courante();
    const pas = tirerAuDanger(r, { lieu: lieuDuTirage(), danger, graine }, tirages.get(r.nom), () => ceder());
    const essai = pas.next().value!;
    if (essai.tirage.rencontre === r) return void (e.message = essai.tirage.refus.join('\n'));
    effacer(r.nom);
    poserLaBande(essai.tirage);
    if (essai.tirage.visee.source === 'campDEnFace') mesure = { pas, essai, enCours: true };
  }

  /** Pose les personnages du dialogue « Ajouter à une rencontre » dans la rencontre qu'il vise, née au besoin, et l'ouvre. */
  function poserDansLaRencontre(d: Extract<Dialogue, { sorte: 'dans' }>): void {
    const nom = d.vers || nomNeuf();
    const avant = d.vers ? deNom(nom) : rencontreNeuve(nom);
    const { rencontre: r, refus } = ajouterTous(avant, d.camp, d.qui.map((p) => p.entite));
    if (membresDe(r).length === membresDe(avant).length) return void (dialogue = { ...d, refus: refus.join('\n') });
    effacer(nom);
    garder(d.vers ? e.rencontres.map((x) => (x.nom === nom ? r : x)) : [...e.rencontres, r], refus);
    e.choisis = undefined;
    ouvrir(nom);
  }

  /** Joue le geste `a` de la page Rencontres, ou de ses dialogues. */
  function saisir(a: string, { valeur, id, k, sorte }: SaisieDAtelier): void {
    e.message = '';
    switch (a) {
      case 'nouvelleRencontre': {
        ouvrir(undefined);
        const nom = nomNeuf();
        garder([...e.rencontres, rencontreNeuve(nom)]);
        return ouvrir(nom);
      }
      case 'voirLaRencontre': regarde = undefined; return k === ouverte ? void (dialogue = undefined) : ouvrir(k);
      case 'quitterLaRencontre': return ouvrir(undefined);
      case 'lieu': regarde = undefined; return ouvrir(undefined);
      case 'nomDeLaRencontre': {
        const [de, vers] = [ouverte!, valeur.trim()];
        const rendu = renommer(e.rencontres, e.bilans, de, vers);
        if ('refus' in rendu) return void (e.message = rendu.refus);
        e.bilans = rendu.bilans;
        const tirage = tirages.get(de);
        if (tirages.delete(de)) tirages.set(vers, tirage!);
        ouverte = vers;
        return garder(rendu.rencontres);
      }
      case 'ajouterALaRencontre': {
        if (!valeur) return;
        const { id: source, spec } = parseRefKey(valeur);
        const entite = source === MIEN ? e.mes.find((p) => p.entite.id === spec)!.entite : neuf(valeur);
        return ecrire(ajouter(courante(), sorte as Equipe, entite, 1));
      }
      case 'moinsDUn': case 'plusDUn': {
        const { nombre } = Object.values(lireLaRencontre(courante())).flatMap((c) => c.lignes).find((l) => l.ids.includes(id!))!;
        return ecrire(reglerLeNombre(courante(), id!, nombre + (a === 'plusDUn' ? 1 : -1)));
      }
      case 'combienDansLeCamp':
        if (valeur.trim()) ecrire(reglerLeNombre(courante(), id!, Math.min(LIGNE_AU_PLUS, Math.max(0, Math.round(Number(valeur))))));
        return;
      case 'groupeDebutant': return ecrire(ajouterTous(courante(), 'allie', groupeNeuf(tirerUneGraine())));
      case 'ficheDeLaRencontre': regarde = id; return;
      case 'quitterLaFiche': regarde = undefined; return;
      case 'passerEnFace': regarde = undefined; return ecrire(changerDeCamp(courante(), id!, k as Equipe));
      case 'tirerUneBande': dialogue = { sorte: 'tirage', graine: tirerUneGraine() }; return;
      case 'lieuDuTirage': lieu = valeur || lieu; return;
      case 'dangerDuTirage': danger = k as Danger; return;
      case 'tirerLaBande': {
        const { graine } = dialogue as Extract<Dialogue, { sorte: 'tirage' }>;
        dialogue = undefined;
        return tirerDansLaRencontre(graine);
      }
      case 'tirerANouveau': return tirerDansLaRencontre(tirerUneGraine());
      case 'mesurerLaRencontre': {
        const r = courante();
        effacer(r.nom);
        mesure = { pas: mesurer(r), enCours: true };
        return;
      }
      case 'arreterLaMesure': return cesserLaMesure();
      case 'lireLesCombats': dialogue = { sorte: 'journaux', rang: 0, combats: combats() }; return;
      case 'combatALire': dialogue = { ...dialogue as Extract<Dialogue, { sorte: 'journaux' }>, rang: Number(valeur) }; return;
      case 'quiDirige': e.aLaMain = { ...e.aLaMain, [sorte as Equipe]: k === 'joueur' }; return;
      case 'cadenceDuCombat': e.aLaMain = { ...e.aLaMain, allie: k !== 'auto' }; return;
      case 'changerDeTerrain': dialogue = { sorte: 'terrain' }; return;
      case 'terrainVide': return poserSurLeTerrain();
      case 'supprimerLaRencontre': dialogue = { sorte: 'supprimer' }; return;
      case 'oublierLaRencontre': {
        const nom = ouverte!;
        ouvrir(undefined);
        tirages.delete(nom);
        return garder(e.rencontres.filter((r) => r.nom !== nom));
      }
      case 'dansUneRencontre':
        dialogue = { sorte: 'dans', qui: vises(k === 'selection'), vers: ouverte ?? noms()[0] ?? '', camp: 'ennemi' };
        return;
      case 'fermerDialogue': dialogue = undefined; return;
    }
    if (dialogue?.sorte !== 'dans') return;
    const { refus: _r, ...d } = dialogue;
    switch (a) {
      case 'versLaRencontre': dialogue = { ...d, vers: valeur }; break;
      case 'campDansLaRencontre': dialogue = { ...d, camp: k as Equipe }; break;
      case 'poserDansLaRencontre': poserDansLaRencontre(d); break;
    }
  }

  /** La rencontre ouverte passe sur la scène `scene`, l'arène vide sans elle, ses personnages reposés. */
  function poserSurLeTerrain(scene?: RencontreGardee['scene']): void {
    dialogue = undefined;
    e.message = '';
    ecrire(changerDeTerrain(courante(), scene ? { scene, combat: null } : rencontreNeuve(ouverte!)));
  }

  return {
    saisir, effacer, ouvrir, verifier, poserSurLeTerrain,

    /** Joue un combat de plus de la mesure en cours, ou sa part que `rendre` interrompt, la bande qu'elle corrige posée à
     *  mesure : s'il en `reste` à jouer, et si l'appel en a fini un (`neuf`). */
    avancerLaMesure(rendre: () => boolean = () => false): { reste: boolean; neuf: boolean } {
      if (!mesure?.enCours) return { reste: false, neuf: false };
      ceder = rendre;
      const { value, done } = mesure.pas.next();
      const neuve = value?.tirage && value.tirage !== mesure.essai!.tirage;
      if (neuve) poserLaBande(value.tirage!);
      const lue = value?.mesure?.combats ? value.mesure : mesure.lue;
      const neuf = !!done || !!neuve || lue !== mesure.lue;
      mesure = { ...mesure, lue, essai: value?.tirage ? value as EssaiDuTirage : mesure.essai };
      mesure.enCours = !done && (!!mesure.essai || (lue?.combats ?? 0) < COMBATS_MESURES);
      return { reste: mesure.enCours, neuf };
    },

    /** Ouvre le combat de la rencontre ouverte ; sa `fin` en garde le bilan, et comme `quitter` les raccourcis
     *  (`auxBarresDuCombat`) et qui y dirigeait les alliés. */
    jouer() {
      const r = courante();
      effacer(r.nom);
      const { partie, recus } = ouvrirLaRencontre(r.scene, r.combat!, tirerUneGraine(), e.aLaMain);
      const clore = (combat: CombatGarde): void => {
        joue = combat;
        e.aLaMain = { ...e.aLaMain, allie: alliesALaMain() };
        const { rencontre, mes } = auxBarresDuCombat(r, e.mes, combat.combattants);
        Object.assign(e, { mes, rencontres: e.rencontres.map((x) => (x.nom === r.nom ? rencontre : x)) });
        enregistrer();
        partie.partie.fermer();
      };
      return {
        partie, recus,
        fin(issue: IssueDuCombat) {
          e.bilans.set(r.nom, bilanDeLaRencontre(issue));
          clore({ issue: issue.issue, combattants: issue.combattants, faits: issue.faits });
        },
        quitter: (faits: CombatGarde['faits']) => clore({ combattants: partie.partie.etat().battle?.combatants ?? [], faits }),
      };
    },

    /** Le fichier de la rencontre ouverte, seule. */
    exporter: () => ({ nom: ouverte!, contenu: ecrireLeDocument([], [courante()]) }),

    /** Le journal du combat de rang `rang` en texte, ou, sans rang, ceux de tous les combats gardés. */
    exporterLesJournaux(rang?: number) {
      const enTete = `${ouverte!}, ${terrainDe(courante())}`;
      const textes = combats().map((c, i) => enTexte(`${enTete}, ${nomDuCombat(i).toLowerCase()}`, compteRendu(c)));
      return rang === undefined
        ? { nom: `${ouverte!} - journaux`, contenu: [...(!joue && mesure?.lue ? [`${enTete}\n${lireLaMesure(mesure.lue).phrase}\n`] : []), ...textes].join(`\n${'='.repeat(60)}\n\n`) }
        : { nom: `${ouverte!} - ${nomDuCombat(rang).toLowerCase()}`, contenu: textes[rang] };
    },

    /** La liste, et la rencontre ouverte s'il y en a une. */
    donnees() {
      const liste = noms().map((nom) => {
        const r = deNom(nom);
        const pions = pionsDuPlacement(editionDeLaRencontre(nom, r.scene), r.combat).map((p) => ({ ...p, id: `${nom}/${p.id}` }));
        return { nom, terrain: terrainDe(r), camps: { allie: pions.filter((p) => p.camp === 'heros'), ennemi: pions.filter((p) => p.camp === 'ennemi') } };
      });
      if (ouverte === undefined) return { liste };
      const r = courante();
      const lue = lireLaRencontre(r);
      const tirage = tirages.get(ouverte);
      const figures = new Map(pionsDuPlacement(editionDeLaRencontre(r.nom, r.scene), r.combat).map((p) => [p.id, p]));
      return {
        liste,
        ouverte: {
          nom: ouverte, terrain: terrainDe(r), refus: refusDeLancer(r), bilan: e.bilans.get(ouverte), essais: COMBATS_MESURES, cadence: choixDeLaCadence(e.aLaMain),
          camps: CAMPS.map(([camp, titre]) => ({
            camp, titre, main: e.aLaMain[camp] ? 'joueur' as const : 'ordinateur' as const,
            lignes: lue[camp].lignes.map(({ ids, ids: [id], nom, sousTitre, nombre }) => ({ id, ids, nom, sousTitre, nombre, figure: figures.get(id) })),
          })),
          offre: { groupes: [
            ...(e.mes.length ? [{ nom: 'Mes personnages', entrees: e.mes.map((p) => ({ ...mien(p), cle: refKey(MIEN, p.entite.id) })) }] : []),
            ...(offre.groupes ?? []),
          ] },
          tiree: !!tirage && intactsDuTirage(r, tirage).length > 0,
          mesure: mesure && {
            enCours: mesure.enCours, joues: mesure.lue?.combats ?? 0, lecture: mesure.lue && lireLaMesure(mesure.lue),
          },
          essaiDAvant,
          journaux: combats().length,
        },
      };
    },

    /** Le membre regardé de la rencontre ouverte ; aucun quand elle ne l'a plus. */
    regarde(): MembreRegarde | undefined {
      const vu = ouverte === undefined ? undefined : membresDe(courante()).find((m) => m.entite.id === regarde);
      if (!vu) return undefined;
      const camp = campDe(vu);
      const { nom, nombre } = lireLaRencontre(courante())[camp].lignes.find((l) => l.ids.includes(vu.entite.id))!;
      return { ...membre(vu.entite), nom, nombre, enFace: camp === 'ennemi' ? 'allie' : 'ennemi' };
    },

    /** Les données du dialogue ouvert, `undefined` sans lui. */
    dialogue() {
      const d = dialogue;
      switch (d?.sorte) {
        case undefined: return undefined;
        case 'tirage': {
          return {
            sorte: 'tirage', lieux: arbre(milieuxATirer()), lieu: lieuDuTirage(), dangers: DANGERS.map((x) => [x.id, x.libelle] as const), danger,
            ajuste: viseeDuTirage(courante(), danger, d.graine).source === 'campDEnFace',
          } as const;
        }
        case 'terrain': return { sorte: 'terrain' } as const;
        case 'supprimer': return { sorte: 'supprimer', nom: ouverte! } as const;
        case 'dans': return {
          sorte: 'dans', qui: d.qui.map((p) => mien(p).nom), rencontres: noms(), vers: d.vers, camps: CAMPS, camp: d.camp, refus: d.refus,
        } as const;
        case 'journaux': {
          const { rang, combats: gardes } = d;
          return { sorte: 'journaux', rang, combats: gardes.map((c, i) => `${nomDuCombat(i)} : ${compteRendu({ ...c, faits: [] }).issue}`), lu: compteRendu(gardes[rang]) } as const;
        }
      }
    },
  };
}
