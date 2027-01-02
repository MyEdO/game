/**
 * LE DESSIN D'UN SORT (MyEdO/game#7801) : ce qu'il fait, lu à ses opérations, à la couleur de sa magie, en un id que l'hôte peint
 * (`DessinsDeLHote.objet`).
 */
import { spellEffectOps } from '../engine/flowCore';
import type { Combatant } from '../engine/types';
import { domaineDuLancement } from '../engine/grimoire';
import { diviniteDeLaPriere } from '../engine/canauxDeMagie';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { SpellData } from '../data';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';

/** La couleur d'un sort que ne colorent ni Domaine ni dieu, par sa famille. */
const COULEUR_DE_LA_FAMILLE: Record<SpellData['famille'], string> = { arcane: '#b9c6ff', invocation: '#f4f0ff', beni: '#f4f0ff', mineure: '#9fc4ff', chaos: '#d0508f', runique: '#ff9a4a' };

const est = (...noms: readonly GameOp['op'][]) => (o: GameOp): boolean => noms.includes(o.op);
const positif = (n: unknown): boolean => typeof n !== 'number' || n > 0;
/** Ce que font les opérations d'un sort, du plus parlant au plus commun : le premier motif dont une opération répond le dessine. */
const MOTIFS: readonly (readonly [string, (o: GameOp) => boolean])[] = [
  ['invocation', est('summon')],
  ['passage', est('teleport')],
  ['lumiere', est('light')],
  ['soin', est('heal')],
  ['delivrance', est('removeCondition')],
  ['chance', est('freeReroll')],
  ['egide', est('attackWardFM')],
  ['griffe', est('critTwice')],
  ['souffle', est('noBreath')],
  ['repos', est('reduceDiseaseDays')],
  ['commandements', est('gardeDesCommandements')],
  ['vent', (o) => o.op === 'push' || (o.op === 'feuDuDecor' && o.geste === 'eteindre')],
  ['cle', est('porteDuDecor')],
  ['feu', est('feuDuDecor')],
  ['hate', (o) => (o.op === 'moveMod' && positif(o.mod)) || (o.op === 'moveScale' && o.num > (o.den ?? 1))],
  ['entrave', est('moveMod', 'moveScale', 'restriction', 'loseTurn')],
  ['regard', est('reveler')],
  ['lame', est('augmentWeapon', 'grantWeapon')],
  ['armure', est('ap', 'mitigateIncoming')],
  ['zone', est('zone')],
  ['malefice', (o) => est('condition', 'wounds', 'suffocate', 'kill')(o) || (o.op === 'charMod' && !positif(o.mod))],
  ['renfort', est('charMod', 'testMod', 'skillMod', 'skillDRBonus', 'grantTalent', 'grantTrait')],
];

/** D'où `lanceur` tient le sort `s` : le Domaine où il le lance, sinon le dieu qu'il y prie ou qui l'accorde, l'aspect sous le dieu dont il est un visage. */
export function origineDuSort(s: SpellData, lanceur: Combatant, cat: Catalogue): EntreeDuDataset<'domains'> | EntreeDuDataset<'gods'> | undefined {
  const prie = s.famille === 'beni' || s.famille === 'invocation' ? diviniteDeLaPriere(lanceur, s.id, cat) : undefined;
  const dieu = prie ? entreeDe('gods', prie, cat) : collectionDuCatalogue('gods', cat).find((g) => g.miracles.includes(s.id) || g.miraclesFacultatifs?.includes(s.id) || g.chaosSpells?.includes(s.id));
  const domaine = domaineDuLancement(lanceur, s, cat);
  return (domaine && entreeDe('domains', domaine, cat)) || (dieu?.aspectDe ? entreeDe('gods', dieu.aspectDe.id, cat) : dieu);
}

/** La Caractéristique que les opérations `ops` haussent, quand elles n'en haussent qu'une. */
function caracteristiqueHaussee(ops: readonly GameOp[]): string | null {
  const [une, ...autres] = new Set(ops.flatMap((o) => (o.op === 'charMod' && positif(o.mod) ? [o.characteristic] : [])));
  return une && !autres.length ? une : null;
}

/** Le dessin du sort `s` que lance `lanceur` : `sort/<motif>/<couleur>`, le motif d'un renfort suivi de la seule Caractéristique qu'il hausse. */
export const dessinDuSort = (s: SpellData, lanceur: Combatant, cat: Catalogue): string => dessinDuSortALaCouleur(s, origineDuSort(s, lanceur, cat)?.couleur);

/** Le dessin du sort `s` à la couleur `couleur` de sa magie. */
export function dessinDuSortALaCouleur(s: SpellData, couleur = COULEUR_DE_LA_FAMILLE[s.famille]): string {
  const ops = spellEffectOps(s.effects);
  const motif = s.missile ? 'projectile' : MOTIFS.find(([, repond]) => ops.some(repond))?.[0] ?? 'charme';
  const haussee = motif === 'renfort' && caracteristiqueHaussee(ops);
  return `sort/${motif}${haussee ? `-${haussee}` : ''}/${couleur}`;
}
