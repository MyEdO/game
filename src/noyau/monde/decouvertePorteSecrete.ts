import { regle, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { t } from '../../i18n';
import { flowFromEffects } from './flow';
import { EMPTY_FLOW, testFlow } from '../../engine/flowCore';
import { casesDeFace, porteMasquee, secretAuteur, type FaceDArete, type Scene, type Trigger, type WallSeg } from './scene';
import { porteTentee } from './gestesDePorte';
import { sceneMetresPerTile } from '../../geometry/grid';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import { rayonEnCases } from './vision';
import type { RoomFocus } from './rooms';
import type { Pt } from './path';
import { MARQUES_DU_MONDE } from './usable';

/** Un déclencheur EN JEU : authoré (`Trigger`) ou dérivé d'une porte secrète, dont le Flow JOUABLE porte un
 *  Test d'enjeu de catalogue (`testDePorteSecrete`). Même patron d'élargissement que `Layer` (`./scene`). */
export type TriggerEnJeu = Omit<Trigger, 'flow'> & { flow: Flow };

/** Le drapeau que pose un déclencheur `once` joué : sa marque, lue par `checkTriggers`. */
export const marqueDuDeclencheur = (id: string): string => `${MARQUES_DU_MONDE.declencheur}${id}`;

/** Porte secrète encore à DÉCOUVRIR : masquée ET jamais tentée. */
export function porteADecouvrir(scene: Pick<Scene, 'flags'>, seg: WallSeg): boolean {
  return porteMasquee(scene, seg) && !porteTentee(scene, seg);
}

/** Le Test de découverte de la porte secrète `seg`, à la vue des cases `regarde` de sa face, du côté du testeur.
 *  EDO 58 l.239 · LDB 09 l.397 · LDB 67 l.7 · LDB 12 l.189 · CRB 024 l.31 · #700 */
export function testDePorteSecrete(seg: WallSeg, regarde: readonly Pt[], cat: Catalogue): Flow {
  const secret = secretAuteur(seg);
  if (!secret) throw new Error(`testDePorteSecrete : l'arête (${seg.x},${seg.y},${seg.side}) ne porte pas de porte secrète`);
  const arete = { type: 'setDoor', x: seg.x, y: seg.y, side: seg.side, z: seg.z ?? 0 } as const;
  return {
    kind: 'sequence',
    etapes: [
      { kind: 'effet', effet: { ...arete, attempted: true } as Effect },
      testFlow<Effect>(
        { skill: { id: 'perception' }, contexte: 'detailsPrecis', sense: 'vue', regarde: [...regarde], difficulty: secret.difficulty, label: t('eff.porteSecreteTest'), stake: stakeRef('flux', 'perception-detecter', undefined, cat) },
        flowFromEffects([{ ...arete, revealed: true }, { type: 'journal', desc: t('eff.porteSecreteTrouvee') }] as Effect[]),
        EMPTY_FLOW,
      ),
    ],
  };
}

/** Profondeur (en cases) de la zone d'approche : `porte-secrete-rayon-m` (maison) converti par l'échelle
 *  de la scène (`rayonEnCases`), arrondi à l'inférieur, au minimum 1 — la case qui borde l'arête. */
export function profondeurDApproche(scene: Pick<Scene, 'metresPerTile'>, cat: Catalogue): number {
  return Math.max(1, Math.floor(rayonEnCases(regle('porte-secrete-rayon-m', cat), sceneMetresPerTile(scene))));
}

/** Rectangle des cases de la face `face` à ≤ `n` cases de l'arête (Chebyshev depuis la case qui la
 *  borde), à l'étage de l'arête. `N` : porteuse au sud (`y`…), voisine au nord ; `E` : porteuse à
 *  l'ouest (…`x`), voisine à l'est. Une cloison oblique n'a pas de zone d'approche (`undefined`). */
function rectDApproche(seg: WallSeg, face: FaceDArete, n: number): Trigger['rect'] | undefined {
  const z = seg.z ?? 0;
  const profondeur = face === 'les-deux' ? 2 * n : n;
  if (seg.side === 'N') return { x: seg.x - n + 1, y: face === 'porteuse' ? seg.y : seg.y - n, w: 2 * n - 1, h: profondeur, z };
  if (seg.side === 'E') return { x: face === 'voisine' ? seg.x + 1 : seg.x - n + 1, y: seg.y - n + 1, w: profondeur, h: 2 * n - 1, z };
  return undefined;
}

/** Id STABLE du Trigger dérivé d'une arête : `scene.id` encodé (aucune virgule — `evalCondition` découpe
 *  l'expression de drapeau de sa marque (`marqueDuDeclencheur`) sur `,`) + l'arête. */
export function idDeTriggerDePorte(scene: Pick<Scene, 'id'>, seg: WallSeg): string {
  return `porte-secrete~${encodeURIComponent(scene.id)}~${seg.x}~${seg.y}~${seg.side}~${seg.z ?? 0}`;
}

/** Les cases de la face découvrable de `seg` (`casesDeFace`), à son étage, que contient `cases` (clés `"x,y,z"`). */
function casesDeLaFaceDans(seg: WallSeg, cases: ReadonlySet<string>): Pt[] {
  const z = seg.z ?? 0;
  return casesDeFace(seg, secretAuteur(seg)!.face).map((c) => ({ ...c, z })).filter((c) => cases.has(`${c.x},${c.y},${z}`));
}

/** Triggers DÉRIVÉS des portes secrètes à découvrir (`porteADecouvrir`) : un par arête dont une case de
 *  la face découvrable est VUE par le groupe (`casesVues`, clés `"x,y,z"` de la vision canonique
 *  `computeStateVisible` — lumière, fumée, murs). `casesVues` n'est évalué que si une porte est à
 *  découvrir. Aucun `once` : la marque « tentée » de `testDePorteSecrete` retire la porte. PUR. */
export function triggersDePortesSecretes(scene: Scene, casesVues: () => ReadonlySet<string>, cat: Catalogue): TriggerEnJeu[] {
  const portes = (scene.walls ?? []).filter((w) => porteADecouvrir(scene, w));
  if (!portes.length) return [];
  const vues = casesVues();
  const n = profondeurDApproche(scene, cat);
  const out: TriggerEnJeu[] = [];
  for (const seg of portes) {
    const face = secretAuteur(seg)!.face;
    const rect = rectDApproche(seg, face, n);
    if (!rect) continue;
    const regarde = casesDeLaFaceDans(seg, vues);
    if (!regarde.length) continue;
    out.push({ id: idDeTriggerDePorte(scene, seg), rect, flow: testDePorteSecrete(seg, regarde, cat) });
  }
  return out;
}

/** Les Triggers EN JEU d'une scène : authorés (`scene.triggers`) puis dérivés des portes secrètes.
 *  Seul lecteur runtime : `checkTriggers`. Un dérivé ne se dessine jamais. */
export function triggersEnJeu(scene: Scene, casesVues: () => ReadonlySet<string>, cat: Catalogue): TriggerEnJeu[] {
  const derives = triggersDePortesSecretes(scene, casesVues, cat);
  return derives.length ? [...scene.triggers, ...derives] : scene.triggers;
}

/** Portes à découvrir (`porteADecouvrir`) que FOUILLER la pièce `piece` vise : arête à l'étage de la
 *  pièce dont une case de la face découvrable appartient à la pièce, avec ces cases (`regarde`). */
export function portesDeLaPiece(scene: Scene, piece: RoomFocus): { seg: WallSeg; regarde: Pt[] }[] {
  return (scene.walls ?? []).flatMap((seg) => {
    if (!porteADecouvrir(scene, seg) || (seg.z ?? 0) !== piece.z) return [];
    const regarde = casesDeLaFaceDans(seg, piece.tiles);
    return regarde.length ? [{ seg, regarde }] : [];
  });
}

/** Le Flow du geste « Fouiller la pièce » : la découverte (`testDePorteSecrete`) de chaque porte visée,
 *  en UNE séquence — chacune sa difficulté. Aucune porte visée : le Flow VIDE. */
export function fouilleDeLaPiece(scene: Scene, piece: RoomFocus, cat: Catalogue): Flow {
  const portes = portesDeLaPiece(scene, piece);
  return portes.length ? { kind: 'sequence', etapes: portes.map(({ seg, regarde }) => testDePorteSecrete(seg, regarde, cat)) } : EMPTY_FLOW;
}
