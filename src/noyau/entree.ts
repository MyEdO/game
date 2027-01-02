/** AVANT D'ENTRER : le Test qu'un héros passe au seuil d'un bâtiment, ou avant d'embarquer (`onAvantDEntrer`). VDM 61 l.21 ; VDM 67 l.20 */
import { surfaceDeLEtape } from './surfaceDesJets';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { NatureDEntree } from '../data/schemas/grammaire/mecanique/declencheurs';
import { enjeuDAgirMalgre } from '../data/schemas/catalogue/enjeuDeCascade';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { resoudreFlowTest } from '../engine/decisionDuTest';
import { idsDuNoeud } from '../engine/disease';
import type { TriggeredEffect } from '../engine/flowCore';
import type { EntreeDuJournal } from '../engine/journal';
import { collecteDeLaFiche } from '../engine/fichesFigees';
import { gesteFerme } from '../engine/magic';
import { nomDe } from '../engine/nom';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { attendSonDestin } from './combat/hitModifiers';
import { combatConditionCtx } from './combat/flowEval';
import { etapeDeGarde } from './combat/protection';
import { emitCombatEvent } from './combatEvents';
import { journaliser } from './combatLog';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Jeu } from './etat';
import { faitsDuLieu } from './faitsDuLieu';
import type { Get, Set as SetFn } from './flowTypes';
import { isIndoor, type Scene } from './monde/scene';
import type { Pt } from './monde/path';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { toitsLeves } from './monde/volume/geometrieDuToit';
import type { GesteRetenu } from './pendings/cloture';
import { ouvrirLEtape } from './rollSeam';
import { estJete } from '../engine/tests';
import { effectSourcesOf } from './triggeredEffects';

/** Ce que lit le refus d'entrer : le groupe, l'heure et ceux dont le destin se décide. */
type EtatDuSeuil = Pick<Jeu, 'party' | 'gameTime' | 'campaignNarratif' | 'pendingFateSave' | 'fateSaveQueue'> & Partial<CatalogueDeLaPartie>;

/** Les effets de `h` à l'entrée d'un lieu, lus une fois d'une fiche figée (`collecteDeLaFiche`). */
const effetsDuSeuil = (s: EtatDuSeuil, h: Combatant): TriggeredEffect[] => collecteDeLaFiche(h, 'seuil', catalogueDu(s), () =>
  effectSourcesOf(h, objetDuNarratif(s.campaignNarratif, catalogueDu(s)), undefined, catalogueDu(s), 'onAvantDEntrer').flatMap(({ effects }) => effects));

/** Ceux de `qui`, le groupe d'office, que leur entrée dans un lieu de nature `entree` éprouve, chacun avec ses effets. */
const eprouvesPar = (s: EtatDuSeuil, entree: NatureDEntree, qui: readonly Combatant[] = s.party): { h: Combatant; effets: TriggeredEffect[] }[] =>
  qui.filter((h) => !h.dead && !attendSonDestin(s, h)).flatMap((h) => {
    const effets = effetsDuSeuil(s, h).filter((e) => e.entree === entree);
    return effets.length ? [{ h, effets }] : [];
  });

/** Ce que l'effet `e` ferme ou ouvre à son porteur, par clé d'acte. */
const cleDeLEntree = ({ entree, source }: TriggeredEffect): string => `entree:${entree}:${source?.id ?? ''}`;

/** Celui de `qui`, le groupe d'office, qu'un Test raté du jour retient hors d'un lieu de nature `entree` ; `null` sans aucun. VDM 61 l.21 */
export function refusDEntrer(s: EtatDuSeuil, entree: NatureDEntree, qui?: readonly Combatant[]): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const retenu = eprouvesPar(s, entree, qui).find(({ h, effets }) => effets.some((e) => e.retient && gesteFerme(h, cleDeLEntree(e), s.gameTime, cat)));
  return retenu ? { motif: 'nEntrePas', qui: nomDe(retenu.h), entree } : null;
}

/** `qui`, le groupe d'office, franchit-il le seuil d'un lieu de nature `entree` : le Test de chaque effet qui retient son porteur (`retient`) est réussi. Sinon la
 *  fenêtre du premier garde `geste`, rejoué à sa réussite, et son échec le perd pour le jour. VDM 61 l.21 */
export function franchirLEntree(get: Get, set: SetFn, entree: NatureDEntree, geste: GesteRetenu, qui?: readonly Combatant[]): boolean {
  const cat: Catalogue = catalogueDu(get());
  for (const { h, effets } of eprouvesPar(get(), entree, qui)) {
    for (const e of effets) {
      const cle = cleDeLEntree(e);
      if (!e.retient || e.flow.kind !== 'test' || h.infractionsConsenties?.includes(cle)) continue;
      const { joue, difficulty } = resoudreFlowTest(e.flow.test, { cc: combatConditionCtx(h, { now: get().gameTime, catalogue: cat }, faitsDuLieu(get)), sujet: h, catalogue: cat });
      const etape = joue && etapeDeGarde(get, h, { label: t('fenetre.avantDEntrer'), test: { ...idsDuNoeud(e.flow, cat), difficulty }, stake: enjeuDAgirMalgre(e.source, cat) },
        { source: e.source, consentements: [cle], gestesFermes: [cle], geste });
      if (!etape) continue;
      const surface = surfaceDeLEtape(get, etape);
      const jouee = ouvrirLEtape(get, set, surface === 'I' ? { ...etape, meta: { ...etape.meta, geste: undefined } } : etape, t('fenetre.avantDEntrer'))?.find((x) => x.id === etape.id);
      if (surface !== 'I' || !jouee || !estJete(jouee.result) || !jouee.result.success) return false;
    }
  }
  return true;
}

/** Joue, sur chacun de `qui`, le groupe d'office, qui entre dans un lieu de nature `entree`, ses effets qui ne le retiennent pas. VDM 67 l.20 */
export function eprouverLEntree(get: Get, set: SetFn, entree: NatureDEntree, qui?: readonly Combatant[]): void {
  const lignes: EntreeDuJournal[] = [];
  for (const { h } of eprouvesPar(get(), entree, qui)) emitCombatEvent('onAvantDEntrer', { get, set, battle: get().battle, self: h, sink: (e) => { lignes.push(e); }, triggerCtx: { entree } });
  if (lignes.length) journaliser(get, set, lignes, 'etat');
}

/** Le groupe entre-t-il dans un bâtiment : la scène `vers` est un intérieur, et il vient du dehors. */
export const entreDansUnInterieur = (de: Scene | null, vers: Scene): boolean => isIndoor(vers) && !(de && isIndoor(de));

/** Le pas de `de` à `vers`, dans une scène du dehors, passe-t-il sous un toit de `scene` ? */
export function passeSousUnToit(scene: Scene, de: Pt, vers: Pt, cat: Catalogue): boolean {
  if (isIndoor(scene)) return false;
  const quittes = toitsLeves(scene, [de], cat).map((cle) => cle.split('|')[0]);
  return toitsLeves(scene, [vers], cat).some((cle) => !quittes.includes(cle.split('|')[0]));
}

/** `qui`, le groupe d'office, vient de suivre `trajet`, départ compris : s'il y entre sous un toit, ceux que cela éprouve le sont
 *  (`eprouverLEntree`). Rend si l'un d'eux l'est. VDM 67 l.20 */
export function eprouverLeSeuil(get: Get, set: SetFn, scene: Scene, trajet: readonly Pt[], qui?: readonly Combatant[]): boolean {
  const cat = catalogueDu(get());
  if (!eprouvesPar(get(), 'batiment', qui).length || !trajet.some((pt, i) => i > 0 && passeSousUnToit(scene, trajet[i - 1], pt, cat))) return false;
  eprouverLEntree(get, set, 'batiment', qui);
  return true;
}
