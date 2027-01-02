/**
 * L'ÉCRAN DE LA GRANDE SCÈNE (MyEdO/game#7827) : le plateau du lieu en plein écran, la vue sur le meneur, ce que le groupe
 * peut aborder à son nom, ses sorties, puis ce que le kit pose autour (`grandeScene`, `origines`). Un clic marche ou
 * aborde, un glisser déplace la vue, la molette la rapproche, une touche joue le geste qui la porte (`data-touche`). Le
 * groupe marche le long de son chemin, la vue avec lui ; ce qui l'attend s'ouvre quand il arrive.
 */
import type { Appel, Jeu } from '../../src/hote/elements';
import { garanti } from '../../src/lib/garanti';
import type { VueDuBilan } from '../kit/bilanDeScene';
import type { VueDeLaReserve } from '../kit/reserveDeScene';
import type { VueDeLaCite } from '../kit/citeDeScene';
import type { VueDesBesoins } from '../kit/besoinsDeScene';
import type { VueDeLaCompagnie } from '../kit/compagnieDeScene';
import type { VueDuComptoirDeScene } from '../kit/comptoirDeScene';
import type { VueDeLaCreation } from '../kit/creationDeScene';
import type { VueDuDepart } from '../kit/departDeScene';
import type { VueDuDomaine } from '../kit/domaineDeScene';
import type { DessinsDeLHote } from '../kit/elements';
import type { VueDeLaFiche } from '../kit/ficheDeScene';
import type { VueDeLaFondation } from '../kit/fondationDeScene';
import { monterLeGabarit, type EcranMonte } from '../kit/gabarits';
import type { VueDeLaGrandeScene } from '../kit/grandeScene';
import type { VueDuMoment } from '../kit/momentDeScene';
import type { VueDuNiveau } from '../kit/niveauDeScene';
import type { VueDeLaComposition, VueDesOrigines, VueDesPersonnages } from '../kit/origines';
import type { VueDuRecrutement } from '../kit/recrutementDeScene';
import type { VueDeLaSemaine } from '../kit/semaineDeScene';
import type { MondeAMontrer } from './carte';
import { recadrer } from './ecranDeScene/cadrage';
import { brancherLaScene } from './ecranDeScene/gestes';
import { montrerAilleurs, montrerLeLieu } from './ecranDeScene/lieu';
import { poserDevant } from './ecranDeScene/pose';
import { ouvrirLaScene, type ClicDeScene, type Decor, type Etat } from './ecranDeScene/scene';
import { peindreLeSol, poserUnDecor } from './ecranDeScene/sol';

/** Une page du groupe, un moment de sa semaine, un comptoir ou une fenêtre (`null`), devant la scène assombrie. */
type EnFond = { fiche: VueDeLaFiche } | { compagnie: VueDeLaCompagnie } | { besoins: VueDesBesoins } | { reserve: VueDeLaReserve } | { recrutement: VueDuRecrutement } | { depart: VueDuDepart } | { fondation: VueDeLaFondation }
  | { domaine: VueDuDomaine } | { semaine: VueDeLaSemaine } | { moment: VueDuMoment } | { bilan: VueDuBilan } | { comptoir: VueDuComptoirDeScene } | { creation: VueDeLaCreation } | null;

/** Le choix d'un personnage ou d'une origine, ou la bande qui se fonde, devant la scène où l'histoire commence. */
type AuDepart = { personnages: VueDesPersonnages } | { origines: VueDesOrigines } | { composition: VueDeLaComposition } | { fondation: VueDeLaFondation } | { niveau: VueDuNiveau } | { creation: VueDeLaCreation };

function pageEnFond(ecran: EnFond, d: DessinsDeLHote): EcranMonte {
  if (!ecran) return monterLeGabarit('fondDeScene', null, d);
  if ('fiche' in ecran) return monterLeGabarit('ficheDeScene', ecran.fiche, d);
  if ('compagnie' in ecran) return monterLeGabarit('compagnieDeScene', ecran.compagnie, d);
  if ('besoins' in ecran) return monterLeGabarit('besoinsDeScene', ecran.besoins, d);
  if ('domaine' in ecran) return monterLeGabarit('domaineDeScene', ecran.domaine, d);
  if ('reserve' in ecran) return monterLeGabarit('reserveDeScene', ecran.reserve, d);
  if ('semaine' in ecran) return monterLeGabarit('semaineDeScene', ecran.semaine, d);
  if ('moment' in ecran) return monterLeGabarit('momentDeScene', ecran.moment, d);
  if ('bilan' in ecran) return monterLeGabarit('bilanDeScene', ecran.bilan, d);
  if ('comptoir' in ecran) return monterLeGabarit('comptoirDeScene', ecran.comptoir, d);
  if ('depart' in ecran) return monterLeGabarit('departDeScene', ecran.depart, d);
  if ('recrutement' in ecran) return monterLeGabarit('recrutementDeScene', ecran.recrutement, d);
  return pageDeFondation(ecran, d);
}

const pageDeFondation = (ecran: { fondation: VueDeLaFondation } | { creation: VueDeLaCreation }, d: DessinsDeLHote): EcranMonte =>
  ('fondation' in ecran ? monterLeGabarit('fondationDeScene', ecran.fondation, d) : monterLeGabarit('creationDeScene', ecran.creation, d));

function pageDuDepart(ecran: Exclude<AuDepart, { fondation: unknown } | { niveau: unknown } | { creation: unknown }>, d: DessinsDeLHote): EcranMonte {
  if ('origines' in ecran) return monterLeGabarit('origines', ecran.origines, d);
  return 'composition' in ecran ? monterLeGabarit('composition', ecran.composition, d) : monterLeGabarit('personnages', ecran.personnages, d);
}

export function monterLEcranDeScene(racine: HTMLElement, dessins: DessinsDeLHote, { cliquer, vie }: { cliquer: ClicDeScene; vie: AbortSignal }) {
  const s = ouvrirLaScene(racine, dessins, cliquer);
  brancherLaScene(s, vie);
  const momentTenu = (): string => racine.dataset.moment ?? 'jour';
  return {
    cacher: () => { racine.hidden = true; },
    /** Montre la cité vue du camp, sur le plan `plan`. MyEdO/game#7875 */
    montrerLaCite(plan: MondeAMontrer, vue: VueDeLaCite): void {
      // La carte s'ouvre entière, la fiche de son lieu pliée à son pied (`gs-pli`, au téléphone).
      if (!racine.matches('.en-cite')) racine.classList.add('fiche-pliee');
      poserDevant(s, monterLeGabarit('citeDeScene', vue, dessins), { moment: momentTenu(), au: 'cite' });
      s.fondDeLaCite.montrer(plan, { cite: vue.cite, chef: (vue.equipe.find((m) => m.rang === 'chef') ?? vue.equipe[0])?.id });
      s.fondDeLaCite.mesurer();
    },
    /** Assombrit la scène montrée derrière `ecran` ; une page n'attend pas que la scène soit montrée : une partie reprise s'ouvre sur la sienne ;
     *  `arrivee` : le décor du lieu où le groupe vient d'arriver, qui prend la place de celui qu'il a quitté. */
    enFond(ecran: EnFond, arrivee: { decor: Decor; catalogue: Etat['catalogue'] } | null = null): void {
      if (arrivee) poserUnDecor(s, arrivee.decor, arrivee.catalogue);
      if (s.sol || ecran) poserDevant(s, pageEnFond(ecran, dessins), { moment: momentTenu(), au: 'fond' });
      for (const tenu of racine.querySelectorAll('.gs-domaine [aria-pressed=true], .gs-semaine .gs-corps .gs-ligne.tenu, .gs-a-completer')) amenerEnVue(tenu);
      if (!arrivee) return;
      recadrer(s);
      void peindreLeSol(s, arrivee.decor.id);
    },
    /** Joue `suite` quand la marche en cours arrive, sur-le-champ sans elle ; jamais si un autre geste l'interrompt. */
    aLArrivee: (suite: () => void) => { if (s.marche) s.marche.puis = suite; else suite(); },
    /** Montre la scène de `etat` et ce que la vue `v` en dit, le groupe marchant d'abord le long des cases `chemin` ; `ailleurs` : le décor d'un
     *  autre lieu, où cela se passe. */
    montrer(etat: Etat, v: VueDeLaGrandeScene, chemin: readonly { x: number; y: number; z: number }[] = [], ailleurs: Decor | null = null): void {
      if (ailleurs) montrerAilleurs(s, v, ailleurs, etat.catalogue);
      else montrerLeLieu(s, etat, v, chemin);
    },
    /** Montre `ecran` devant la scène `scene` où l'histoire commence. */
    montrerLeDepart(etat: Etat, ecran: AuDepart, scene: string): void {
      poserUnDecor(s, garanti(etat.campaignDoc?.scenes.find((x) => x.id === scene), scene, 'scène d’une origine'), etat.catalogue);
      const [page, au] = 'niveau' in ecran ? [monterLeGabarit('niveauDeScene', ecran.niveau, dessins), 'fond'] as const : 'fondation' in ecran || 'creation' in ecran ? [pageDeFondation(ecran, dessins), 'fond'] as const : [pageDuDepart(ecran, dessins), 'depart'] as const;
      poserDevant(s, page, { moment: 'soir', au });
      for (const manque of racine.querySelectorAll('.gs-a-completer')) amenerEnVue(manque);
      recadrer(s);
      void peindreLeSol(s, scene);
    },
  };
}

/** Amène en vue le choix tenu `tenu` et, dessous, ce qui le précise jusqu'au choix suivant. */
function amenerEnVue(tenu: Element): void {
  let fin = tenu;
  while (fin.nextElementSibling && !fin.nextElementSibling.matches('.gs-ligne, .gs-famille, button, h3')) fin = fin.nextElementSibling;
  for (const e of [fin, tenu]) e.scrollIntoView?.({ block: 'nearest', inline: 'center' });
}

/** Le jeu d'un clic du champ `verbe` sur la case ou la chose visée. */
export const jeuDuClicDeScene = (verbe: Appel['type']) => (cible: { x: number; y: number; z: number }, id?: string): Jeu => ({ type: verbe, args: id === undefined ? [cible] : [cible, id] });
