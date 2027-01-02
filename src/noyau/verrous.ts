/** Jouer un moyen d'ouverture (`moyensDOuverture`) sur une porte ou un contenant que ses verrous tiennent fermé. LDB 09 l.168-176 ; CRB 027 l.144-170 ; EDO 79 l.70, EDO 80 l.3-17 */
import { catalogueDu } from '../engine/catalogueDu';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { bus, EVT } from './bus';
import { payerLesActions } from './combat/etapes';
import { ouvrirLeTestEtenduDuGroupe } from './effets/testEtendu';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { fermetureDe, type Fermeture } from './monde/decorVise';
import { defaireLesVerrous, setStructureDown, verrouKey, verrousMis, verrouTenteKey, type Scene } from './monde/scene';
import { ouvrirLesPortesBaties } from './monde/gestesDePorte';
import { aCrocheter, rangsDesCles, rangsDuGraveur, serrureDe, type MoyenDOuverture } from './monde/moyensDOuverture';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

const poser = (set: Set, scene: Scene): void => { set({ scene }); bus.emit(EVT.SCENE_DIRTY); };

/** Ouvre ce qui cède à la force : l'arête abattue, la porte du bâti ouverte, le contenant déverrouillé. EDO 80 l.11-17 */
export function cederALaForce(get: Get, set: Set, cle: string): void {
  const { scene, catalogue } = get();
  const tenu = scene && fermetureDe(scene, cle, catalogue);
  if (!tenu) return;
  const sans = defaireLesVerrous(scene, tenu.p);
  poser(set, 'arete' in tenu ? setStructureDown(sans, tenu.arete.x, tenu.arete.y, tenu.arete.side, tenu.arete.z ?? 0, true)
    : 'batie' in tenu ? ouvrirLesPortesBaties(sans, [tenu.batie]) : sans);
}

/** Ce qu'enfonce qui force `tenu` : la solidité que porte l'un de ses verrous mis, sinon la Structure de l'arête, sinon la plus
 *  solide de ses serrures. EDO 80 l.11-17 */
function solidite(scene: Scene, ferme: Fermeture, cat: Catalogue): { BE: number; B: number } {
  const dite = verrousMis(scene, ferme.p).find(({ verrou }) => verrou.solidite)?.verrou.solidite;
  if (dite) return dite;
  const ids = 'arete' in ferme && ferme.arete.structure ? [ferme.arete.structure] : verrousMis(scene, ferme.p).map(({ verrou }) => garanti(serrureDe(verrou, cat).structure, ferme.p.cle, 'Structure de la serrure').id);
  return ids.map((id) => garanti(entreeDe('structures', id, cat), id, 'Structure enfoncée').char).reduce((a, b) => (b.BE + b.B > a.BE + a.B ? b : a));
}

/** Joue le moyen `moyen` sur ce que nomme `cle`, déjà offert (`moyensDOuverture`). */
export function ouvrirParMoyen(get: Get, set: Set, cle: string, moyen: MoyenDOuverture, porteurs: readonly Combatant[]): void {
  const s: Jeu & CatalogueDeLaPartie = get();
  const cat = catalogueDu(s);
  const scene = garanti(s.scene, cle, 'scène du verrou');
  const tenu = garanti(fermetureDe(scene, cle, cat), cle, 'porteur de verrous');
  if (moyen === 'cle') return poser(set, defaireLesVerrous(scene, tenu.p, rangsDesCles(scene, tenu.p, porteurs, cat)));
  if (moyen === 'graveur') return poser(set, defaireLesVerrous(scene, tenu.p, rangsDuGraveur(scene, tenu.p, porteurs)));
  if (moyen === 'force') {
    const { BE, B } = solidite(scene, tenu, cat);
    return get().enfoncerLaPorte({ label: t('contenant' in tenu ? 'verrou.leContenant' : 'verrou.laPorte'), BE, B, heroIds: porteurs.filter((h) => !h.dead).map((h) => h.id), verrou: cle });
  }
  const { rang, test } = garanti(aCrocheter(scene, tenu.p, cat), cle, 'serrure crochetée');
  const { ou, label, drCible, skill, difficulty } = test;
  const seul = moyen === 'dexterite' ? garanti(ou, cle, 'voie du non spécialiste')[0] : undefined;
  const effet: Extract<Effect, { type: 'extendedTest' }> = {
    type: 'extendedTest', label, drCible: seul ? 0 : garanti(drCible, cle, 'DR de la serrure'),
    ...(seul ?? { skill, difficulty }),
  };
  ouvrirLeTestEtenduDuGroupe(get, effet, {
    ...(seul || s.battle ? { tentativesMax: 1 } : {}), ...(s.battle ? { total: s.battle.serruresEntamees?.[verrouKey(tenu.p.cle, rang)] ?? 0, parmi: porteurs.map((h) => h.id) } : {}),
    outcome: { kind: 'crochetage', meta: { cle, moyen } },
  });
}

/** Les issues de Test étendu que ce module déclare (table `issuesDeTestEtendu`). */
export const ISSUES_DE_TEST_ETENDU = ['crochetage'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  issuesDeTestEtendu: {
    /** LDB 09 l.168 ; LDB 13 l.106 */
    crochetage: (get, set, p, done) => {
      const { scene, catalogue } = get();
      const { cle, moyen } = p.outcome?.meta ?? {};
      const tenu = scene && fermetureDe(scene, garanti(cle, p.outcome?.kind, 'fermeture à crocheter'), catalogue);
      const serrure = tenu && aCrocheter(scene, tenu.p, catalogue);
      if (!serrure) return;
      if (done) poser(set, defaireLesVerrous(scene, tenu.p, [serrure.rang]));
      else if (moyen === 'dexterite') poser(set, { ...scene, flags: { ...scene.flags, [verrouTenteKey(tenu.p.cle)]: true } });
      const { battle } = get();
      if (!battle) return;
      set({ battle: { ...battle, serruresEntamees: { ...battle.serruresEntamees, [verrouKey(tenu.p.cle, serrure.rang)]: p.total } } });
      return { applique: payerLesActions(get, set, p.impliques, { kind: 'regle', id: 'serrures' }) };
    },
  } satisfies PartDeTable<'issuesDeTestEtendu', typeof ISSUES_DE_TEST_ETENDU>,
} satisfies FragmentDeTables;
