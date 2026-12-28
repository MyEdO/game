/** La page Rencontres de l'Atelier des PNJ : ce qu'elle montre (la liste, la rencontre ouverte, le dialogue ouvert) et ses
 *  gestes, chacun sur la seule rencontre ouverte. Il assemble les gestes d'une rencontre (`rencontres.ts`) sur le document
 *  de la page, et garde ce qui ne vit que le temps de la page : la rencontre ouverte, sa mesure en cours, la mémoire des
 *  tirages et le dialogue. MyEdO/game#7507, MyEdO/game#6553 */
import type { BilanDeLaRencontre, EncadreDAtelier, ListeDAtelier, SaisieDAtelier } from '../../hotes/pions/pageDAtelier';
import { enListe } from '../../src/lib/enListe';
import { numerote } from '../../src/lib/numerote';
import { parseRefKey, refKey } from '../../src/noyau';
import {
  choixDeLaCadence, editionDeLaRencontre, libelleDe, mesurerLaRencontre, ouvrirLaRencontre, pionsDuPlacement, survivantsDeLaRencontre, texteDeLEtat,
  type Equipe, type IssueDuCombat, type MesureDeLaRencontre, type SceneEntity,
} from './atelier';
import { compteRendu, enTexte, type CombatGarde } from './compteRendu';
import { arbre } from './listes';
import { ecrireLeDocument, rencontreNeuve, type PnjGarde, type RencontreGardee } from './mesPnj';
import {
  ajouter, auxBarresDuCombat, campDe, changerDeCamp, changerDeTerrain, COMBATS_MESURES, DANGERS, intactsDuTirage, lireLaMesure, lireLaRencontre,
  membresDe, refusDuNom, reglerLeNombre, renommer, tirerAuDanger, viseeDuTirage,
  type Danger, type EssaiDuTirage, type MemoireDuTirage, type Resultat, type Tirage,
} from './rencontres';
import { milieuxATirer } from './tirage';

/** Le plus d'exemplaires d'un personnage que « Ajouter à une rencontre » pose d'un coup. */
const EXEMPLAIRES_MAX = 30;
/** La source de « Mes personnages » dans la clé d'un ajout (`refKey`), à côté de celles d'`arbreDesPnj`. */
const MIEN = 'mien';
/** Les camps d'une rencontre et leur titre. */
const CAMPS = [['allie', 'Alliés'], ['ennemi', 'Adversaires']] as const satisfies readonly (readonly [Equipe, string])[];

const nombreLu = (n: number): string => Math.round(n).toLocaleString('fr-FR');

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
  fiche: (entite: SceneEntity) => EncadreDAtelier;
}

/** Le dialogue ouvert de la page. */
type Dialogue =
  | { sorte: 'tirage'; graine: number }
  | { sorte: 'terrain' | 'supprimer' }
  | { sorte: 'fiche'; id: string }
  | { sorte: 'dans'; qui: PnjGarde[]; vers: string; nom: string; camp: Equipe; nombre: number; refus?: string }
  | { sorte: 'pose'; dit: string; refus: string[]; nom: string }
  | { sorte: 'journaux'; rang: number };

export function gestesDesRencontres(e: Document, { tirerUneGraine, enregistrer, vises, offre, neuf, mien, fiche }: Portes) {
  let ouverte: string | undefined;
  /** La mesure de la rencontre ouverte, un combat par pas ; `essai`, celle d'un tirage qui se corrige (`tirerAuDanger`). */
  let mesure: { pas: Generator<Partial<EssaiDuTirage>, void>; lue?: MesureDeLaRencontre; essai?: EssaiDuTirage; enCours: boolean } | undefined;
  /** Le dernier combat joué de la rencontre ouverte. */
  let joue: CombatGarde | undefined;
  /** Le lieu et le danger du dernier tirage, proposés au suivant ; aucun lieu tant qu'aucun n'est choisi. */
  let lieu: string | undefined;
  let danger: Danger = 'equilibree';
  const tirages = new Map<string, { memoire: MemoireDuTirage; dit: string }>();
  let dialogue: Dialogue | undefined;

  const arene = rencontreNeuve('').scene.id;
  const terrainDe = ({ scene }: RencontreGardee): string => (scene.id === arene ? 'Terrain vide' : scene.label ?? scene.id);
  const deNom = (nom: string) => e.rencontres.find((r) => r.nom === nom)!;
  const courante = () => deNom(ouverte!);
  const noms = () => e.rencontres.map((r) => r.nom).sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }));
  const nomNeuf = () => numerote('Rencontre', new Set(noms()));
  const libelleDuDanger = () => DANGERS.find((d) => d.id === danger)!.libelle.toLowerCase();
  const lieuDuTirage = () => lieu ?? milieuxATirer()[0].id;

  /** Arrête la mesure de la rencontre `nom` et oublie ce que ses combats ont dit. */
  function effacer(nom: string): void {
    if (nom === ouverte) mesure = joue = undefined;
    e.bilans.delete(nom);
  }
  function ouvrir(nom: string | undefined): void {
    if (ouverte !== undefined) effacer(ouverte);
    ouverte = nom;
    dialogue = undefined;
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
    for (const lue of mesurerLaRencontre(r.scene, r.combat!, tirerUneGraine(), COMBATS_MESURES)) yield { mesure: lue };
  }

  /** Pose dans la rencontre ouverte la bande de `tirage`, et retient ce qu'elle dit d'elle. */
  function poserLaBande({ rencontre, refus, bande, valeur, visee, memoire }: Tirage): void {
    const dite = bande.map(({ profil, effectif }) => `${libelleDe('creatures', profil)}${effectif > 1 ? ` ×${effectif}` : ''}`);
    const pour = visee.source === 'groupeNeuf' ? ` pour ${nombreLu(visee.valeur)} visés` : '';
    tirages.set(ouverte!, { memoire, dit: `Tirés : ${enListe(dite)}, valeur ${nombreLu(valeur)}${pour}. Danger demandé : ${libelleDuDanger()}.` });
    garder(e.rencontres.map((r) => (r.nom === ouverte ? { ...rencontre, nom: r.nom } : r)), refus);
  }

  /** Tire une bande dans la rencontre ouverte sur `graine`, à la place de la précédente ; face à des alliés, les pas de la
   *  mesure la corrigent (`tirerAuDanger`). */
  function tirerDansLaRencontre(graine: number): void {
    const r = courante();
    const pas = tirerAuDanger(r, { lieu: lieuDuTirage(), danger, graine }, tirages.get(r.nom)?.memoire);
    const essai = pas.next().value!;
    if (essai.tirage.rencontre === r) return void (e.message = essai.tirage.refus.join('\n'));
    effacer(r.nom);
    poserLaBande(essai.tirage);
    if (essai.tirage.visee.source === 'campDEnFace') mesure = { pas, essai, enCours: true };
  }

  /** Pose les personnages du dialogue « Ajouter à une rencontre » dans la rencontre qu'il vise, née au besoin, et le dit. */
  function poserDansLaRencontre(d: Extract<Dialogue, { sorte: 'dans' }>): void {
    const nom = d.vers || d.nom.trim();
    const refusee = d.vers ? undefined : refusDuNom(nom, e.rencontres);
    if (refusee) return void (dialogue = { ...d, refus: refusee });
    let r = d.vers ? deNom(nom) : rencontreNeuve(nom);
    const entres: string[] = [];
    const refus: string[] = [];
    for (const p of d.qui) {
      const pose = ajouter(r, d.camp, p.entite, d.nombre);
      if (pose.rencontre !== r && membresDe(pose.rencontre).length > membresDe(r).length) entres.push(mien(p).nom);
      r = pose.rencontre;
      refus.push(...pose.refus);
    }
    if (!entres.length) return void (dialogue = { ...d, refus: refus.join('\n') });
    effacer(nom);
    garder(d.vers ? e.rencontres.map((x) => (x.nom === nom ? r : x)) : [...e.rencontres, r]);
    const fois = d.nombre > 1 && !refus.length ? `, ${d.nombre} fois${entres.length > 1 ? ' chacun' : ''}` : '';
    dialogue = { sorte: 'pose', nom, refus, dit: `${enListe(entres)} ${entres.length > 1 ? 'sont' : 'est'} dans « ${nom} »${fois}.` };
  }

  /** Joue le geste `a` de la page Rencontres, ou de ses dialogues. */
  function saisir(a: string, { valeur, id, k, sorte }: SaisieDAtelier): void {
    e.message = '';
    switch (a) {
      case 'nouvelleRencontre': {
        const nom = nomNeuf();
        garder([...e.rencontres, rencontreNeuve(nom)]);
        return ouvrir(nom);
      }
      case 'voirLaRencontre': return k === ouverte ? void (dialogue = undefined) : ouvrir(k);
      case 'quitterLaRencontre': return ouvrir(undefined);
      case 'lieu': if (ouverte !== undefined) effacer(ouverte); return;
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
      case 'ficheDeLaRencontre': dialogue = { sorte: 'fiche', id: id! }; return;
      case 'passerEnFace': dialogue = undefined; return ecrire(changerDeCamp(courante(), id!, k as Equipe));
      case 'tirerUneBande': dialogue = { sorte: 'tirage', graine: tirerUneGraine() }; return;
      case 'lieuDuTirage': lieu = valeur || lieu; return;
      case 'dangerDuTirage': mesure = undefined; danger = k as Danger; return;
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
      case 'arreterLaMesure': if (mesure) mesure.enCours = false; return;
      case 'lireLesCombats': dialogue = { sorte: 'journaux', rang: 0 }; return;
      case 'combatALire': dialogue = { sorte: 'journaux', rang: Number(valeur) }; return;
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
        dialogue = { sorte: 'dans', qui: vises(k === 'selection'), vers: ouverte ?? noms()[0] ?? '', nom: nomNeuf(), camp: 'ennemi', nombre: 1 };
        return;
      case 'fermerDialogue': dialogue = undefined; return;
    }
    if (dialogue?.sorte !== 'dans') return;
    const { refus: _r, ...d } = dialogue;
    switch (a) {
      case 'versLaRencontre': dialogue = { ...d, vers: valeur }; break;
      case 'nomDeLaNeuve': dialogue = { ...d, nom: valeur }; break;
      case 'campDansLaRencontre': dialogue = { ...d, camp: k as Equipe }; break;
      case 'nombreDansLaRencontre': dialogue = { ...d, nombre: Math.min(EXEMPLAIRES_MAX, Math.max(1, Math.trunc(Number(valeur)) || 1)) }; break;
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

    /** Joue un combat de plus de la mesure en cours, la bande qu'elle corrige posée à mesure ; vrai s'il en reste à
     *  jouer. */
    avancerLaMesure(): boolean {
      if (!mesure?.enCours) return false;
      const { value, done } = mesure.pas.next();
      if (value?.tirage && value.tirage !== mesure.essai!.tirage) poserLaBande(value.tirage);
      mesure = { ...mesure, lue: value?.mesure ?? mesure.lue, essai: value?.tirage ? value as EssaiDuTirage : mesure.essai };
      mesure.enCours = !done && (!!mesure.essai || mesure.lue!.combats < COMBATS_MESURES);
      return mesure.enCours;
    },

    /** Ouvre le combat de la rencontre ouverte ; sa `fin` en garde le bilan, et comme `quitter` les raccourcis
     *  (`auxBarresDuCombat`). */
    jouer() {
      const r = courante();
      effacer(r.nom);
      const { partie, recus } = ouvrirLaRencontre(r.scene, r.combat!, tirerUneGraine(), e.aLaMain);
      const clore = (combat: CombatGarde): void => {
        joue = combat;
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
      /** Ce qu'est un personnage sans espèce ni carrière. */
      const source = (id: string) => (r.scene.entities.find((x) => x.id === id)!.creature ? 'Bestiaire' : 'Saisi à la main');
      return {
        liste,
        ouverte: {
          nom: ouverte, terrain: terrainDe(r), refus: refusDeLancer(r), bilan: e.bilans.get(ouverte), essais: COMBATS_MESURES, cadence: choixDeLaCadence(e.aLaMain),
          camps: CAMPS.map(([camp, titre]) => ({
            camp, titre, valeur: nombreLu(lue[camp].valeur), main: e.aLaMain[camp] ? 'joueur' as const : 'ordinateur' as const,
            lignes: lue[camp].lignes.map(({ ids, ids: [id], nom, sousTitre, nombre }) => ({ id, ids, nom, sousTitre: sousTitre || source(id), nombre, figure: figures.get(id) })),
          })),
          offre: { groupes: [
            ...(e.mes.length ? [{ nom: 'Mes personnages', entrees: e.mes.map((p) => ({ ...mien(p), cle: refKey(MIEN, p.entite.id) })) }] : []),
            ...(offre.groupes ?? []),
          ] },
          tirage: tirage && intactsDuTirage(r, tirage.memoire).length ? tirage.dit : undefined,
          mesure: mesure && {
            enCours: mesure.enCours, joues: mesure.lue?.combats ?? 0, lecture: mesure.lue && lireLaMesure(mesure.lue),
            bande: mesure.essai?.essai,
          },
          journaux: combats().length,
        },
      };
    },

    /** Les données du dialogue ouvert, `undefined` sans lui. */
    dialogue() {
      const d = dialogue;
      switch (d?.sorte) {
        case undefined: return undefined;
        case 'tirage': {
          const { valeur, source } = viseeDuTirage(courante(), danger, d.graine);
          const allies = lireLaRencontre(courante()).allie.valeur;
          return {
            sorte: 'tirage', lieux: arbre(milieuxATirer()), lieu: lieuDuTirage(), dangers: DANGERS.map((x) => [x.id, x.libelle] as const), danger,
            part: `${Math.round(DANGERS.find((x) => x.id === danger)!.part * 100)} %`, vise: nombreLu(valeur), allies: source === 'campDEnFace' ? nombreLu(allies) : undefined,
          } as const;
        }
        case 'terrain': return { sorte: 'terrain' } as const;
        case 'supprimer': return { sorte: 'supprimer', nom: ouverte! } as const;
        case 'fiche': {
          const r = courante();
          const membre = membresDe(r).find((m) => m.entite.id === d.id)!;
          const camp = campDe(membre);
          const { nom, nombre } = lireLaRencontre(r)[camp].lignes.find((l) => l.ids.includes(d.id))!;
          return { sorte: 'fiche', id: d.id, nom, nombre, camp, fiche: fiche(membre.entite) } as const;
        }
        case 'dans': return {
          sorte: 'dans', qui: d.qui.map((p) => mien(p).nom), rencontres: noms(), vers: d.vers, nom: d.nom, camps: CAMPS, camp: d.camp,
          nombre: d.nombre, nombreMax: EXEMPLAIRES_MAX, refus: d.refus,
        } as const;
        case 'pose': return d as Extract<Dialogue, { sorte: 'pose' }>;
        case 'journaux': {
          const gardes = combats();
          const rang = Math.min(d.rang, gardes.length - 1);
          return { sorte: 'journaux', rang, combats: gardes.map((c, i) => `${nomDuCombat(i)} : ${compteRendu({ ...c, faits: [] }).issue}`), lu: compteRendu(gardes[rang]) } as const;
        }
      }
    },
  };
}
