/**
 * LES FENÊTRES QUE `fenetreDuJeu` PEUT RENDRE (#2898, #2928), relevées pour les tests de totalité : chaque modale
 * (`MODAL_DEFS`), chaque situation `HORS_MODAL` qui tient la main, chaque surface partagée qui se ferme
 * (`SURFACES_A_ISSUE`) et, pour la cascade (politique `partial`, ses verbes
 * sont ceux de l'étape courante), chaque étape-jet de combat (`JET_AUTO`), chaque fenêtre réactive qu'elle ouvre en
 * son sein (`FENETRE_DU_JET`) et chaque interaction (`VERBES_D_INTERACTION`), avec sa clé, ses gestes et de quoi rendre le `pid` qu'ils prennent. Lu par
 * `fenetres-nomment-leurs-verbes.hors-store.test.ts` et `hote/gestes.hors-store.test.ts`.
 */
import { creerPartie, etatInitialDuJeu, type EntreesDeLaPartie } from './index';
import { MODAL_DEFS, HORS_MODAL, type CleDeRegistre, type GesteDuJeu, type HorsModalDef, type ModalDef, type VerbesDeFenetre } from './modalArbiter';
import {
  CLES_DE_FENETRE,
  FENETRE_DU_JET,
  JET_AUTO,
  SURFACES_A_ISSUE,
  VERBES_D_INTERACTION,
  gestesDeLaFenetre,
  gestesDeLaSurface,
  fenetreDuJeu,
  gestesDuJet,
} from './combatAuto';
import type { CascadeStep } from './pendings/cascade';
import type { Jeu } from './etat';
import { FLOW_VERBS, type FlowKey } from './flowVerbs';
import { cleDeFixture } from './noyau.testkit';
import { cibleDuTest, evaluateTest } from '../engine/tests';
import { t } from '../i18n';
import { catalogueDuBanc } from './banc.testkit';
import { TESTE_DE_TEST } from './cascade.testkit';

const ENTREES: EntreesDeLaPartie = { graine: 7, get catalogue() { return catalogueDuBanc(); }, cadence: 'manuel', desFixes: false, persisterLeHeros: () => {} };
/** L'état d'une partie neuve : ses actions. */
export const ETAT = creerPartie(etatInitialDuJeu(), ENTREES).etat();

/** `pid` : la fenêtre a-t-elle de quoi rendre l'id de la rangée que ses gestes désignent, quand il en faut un ? */
export interface Fenetre { nom: string; cle: string; gestes: readonly GesteDuJeu[]; declaree?: VerbesDeFenetre | readonly GesteDuJeu[]; pid: boolean }

/** Le flux de jet `cle` désigne-t-il ses rangées par leur id (flux multi : premier argument `pid`) ? */
const fluxAPid = (cle: FlowKey): boolean => FLOW_VERBS[cle].kind === 'multi';
const multi = (def: ModalDef): boolean => (def.flux ?? []).some(fluxAPid);

/** Les modales hors de la cascade, et la clé de la cascade (politique `partial`). */
export const MODALES = (MODAL_DEFS as readonly ModalDef[]).filter((d) => d.auto.mode !== 'partial');
const CASCADE = (MODAL_DEFS as readonly ModalDef[]).find((d) => d.auto.mode === 'partial')!.key;
/** Chaque fenêtre que `fenetreDuJeu` peut rendre, le `pid` d'une interaction lu sur l'étape témoin à rangées `temoin`. */
export const fenetresDuJeu = (temoin: CascadeStep): readonly Fenetre[] => {
  // L'étape-jet à issues (`MonoSpec.issues`) : ses issues hors du défaut, rendues par `fenetreDuJeu`.
  const options = [{ key: 'a', label: t('cargo.conclureLeMarche') }, { key: 'b', label: t('cargo.refuserLeMarche') }];
  const aIssues: CascadeStep = { id: 'etape', kind: cleDeFixture('note'), teste: TESTE_DE_TEST, difficulty: 'intermediaire', rollLabel: 'Marchandage', target: 50, result: evaluateTest(1, cibleDuTest(50)), options, defaultChoice: 'a' };
  const issues = fenetreDuJeu({ ...ETAT, pendingCascade: { title: 'Témoin', purpose: 'test', cursor: 0, seq: 1, participants: [aIssues] } } as Jeu)!;
  return [
    ...MODALES.map((d) => ({ nom: `modale ${d.key}`, cle: d.key, gestes: gestesDeLaFenetre(d), declaree: d.verbes, pid: !multi(d) || !!d.rangees })),
    ...(HORS_MODAL as readonly HorsModalDef[]).filter((d) => d.tientLaMain).map((d) => ({ nom: `hors modale ${d.key}`, cle: d.key, gestes: gestesDeLaFenetre(d), declaree: d.verbes, pid: true })),
    ...SURFACES_A_ISSUE.map((d) => ({ nom: `surface ${d.key}`, cle: d.key, gestes: gestesDeLaSurface(d), pid: true })),
    ...(Object.keys(JET_AUTO) as (keyof typeof JET_AUTO)[]).flatMap((jet) => {
      const { flux, rangees, reactives = [] } = FENETRE_DU_JET[jet];
      return [
        { nom: `cascade, étape-jet ${jet}`, cle: CASCADE, gestes: gestesDuJet(jet), pid: !(flux && fluxAPid(flux)) || !!rangees },
        ...reactives.map((r) => ({ nom: `cascade, étape-jet ${jet}, fenêtre ${r.flux}`, cle: CASCADE, gestes: gestesDuJet(jet, r), pid: !fluxAPid(r.flux) || !!r.rangees })),
      ];
    }),
    ...Object.entries(VERBES_D_INTERACTION).map(([i, { gestes, pid }]) => ({ nom: `cascade, interaction ${i}`, cle: CASCADE, gestes, declaree: gestes, pid: !gestes.length || !!pid(temoin) })),
    { nom: 'cascade, étape-jet à issues', cle: CASCADE, gestes: issues.gestes, pid: !!issues.pid },
  ];
};

/** Les fenêtres, sans rangée témoin : leurs clés et leurs gestes ne dépendent pas du `pid`. */
const SANS_RANGEE = fenetresDuJeu({ id: 'etape', kind: cleDeFixture('note') });

/** Chaque clé de fenêtre que `fenetreDuJeu` peut rendre. */
export const CLES_DES_FENETRES: readonly CleDeRegistre[] = CLES_DE_FENETRE.filter((cle) => SANS_RANGEE.some((f) => f.cle === cle));

/** Chaque verbe qu'une fenêtre peut offrir. */
export const VERBES_DES_FENETRES: ReadonlySet<string> = new Set(SANS_RANGEE.flatMap((f) => f.gestes.map((g) => g.verbe)));
