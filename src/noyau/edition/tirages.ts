/** Le tirage d'une valeur dans l'éditeur, le retrait et le renommage qu'il refuse. */
import type { Scene } from '../monde/scene';
import { auxDes, avecLePnj, etablissementTire, relire, tiragesProposes, type GesteDeTirage } from '../generateur';
import { refusDIdDeRacine } from '../sceneEdit/racine';
import { sceneAvecLEntite } from '../sceneEdit/rencontres';
import { editEntity } from '../sceneEdit/entites';
import { refusDIdDEntree } from '../sceneEdit/entrees';
import { ECRITURES_DES_PORTEURS, projetSansLePorteur } from '../sceneEdit/registres';
import { entiteDeLaSelection } from '../sceneEditLecture';
import { porteurDeLaSel } from '../porteursDuProjet';
import { type EcritureDeValeur, type RefusDeValeur } from './formulaire';
import { collectionDuCatalogue, entreeDe, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { fautesDesDesImposes } from '../../data/schemas/catalogue/effectTables';
import type { TirageDuGenerateur } from '../../data/schemas/grammaire/generateur';
import { memeJsonCanonique } from '../../lib/jsonCanonique.mjs';
import { etablissementEcrit } from '../worldMapEdit';
import { type PlaceService } from '../worldMap';
import {
  avecLeLieuPatche,
  ecrireSurLaSelection,
  type GesteDEdition,
  idDeLaSceneEditee,
  lieuDeLaSelection,
  projetAvecLaValeur,
  projetEdite,
  racinesDeLHistorique,
  sceneEditee,
  type SessionDEdition,
} from './session';

/** Pourquoi la session `s` n'écrit pas la valeur du geste `g` (`RefusDeValeur`) ; `null` si elle l'écrit. */
export function refusDeLaValeur(s: SessionDEdition, g: Extract<GesteDEdition, { geste: 'valeur' }>): RefusDeValeur | null {
  const ecrite = projetAvecLaValeur(s, g);
  return ecrite.ok ? null : ecrite.refus;
}

/** Ce que tirent, relancent et figent les gestes de tirage : l'établissement `etablissement` du lieu sélectionné, sans lui
 *  le personnage sélectionné ; `undefined` sans elle. `cle` : ce dont se sèment ses dés ; `tirage` : celui qu'elle porte ;
 *  `convient` : la sortie d'un générateur la rend ; `tiree` : la session où elle devient ce qu'un tirage rend
 *  (`avecLePnj`, `sceneAvecLEntite` ; `etablissementTire`), ou son refus ; `figee` : celle où elle perd son tirage et garde
 *  le reste. MyEdO/game#7489 */
export function cibleDuTirage(s: SessionDEdition, etablissement?: string) {
  const cat = s.catalogue;
  if (etablissement === undefined) {
    const scene = sceneEditee(s);
    const ent = entiteDeLaSelection(scene, s.sel);
    if (ent?.kind !== 'personnage') return undefined;
    const ecrite = (sc: Scene) => ecrireSurLaSelection(s, sc, (x) => entiteDeLaSelection(x, s.sel));
    return {
      cle: ent.id as string,
      tirage: ent.tirage,
      convient: ({ sortie }: EntreeDuDataset<'generateurs'>) => sortie.genre === 'pnj',
      tiree: ({ sortie, ...gen }: EntreeDuDataset<'generateurs'>, tirage: TirageDuGenerateur): EcritureDeValeur<SessionDEdition> => {
        if (sortie.genre !== 'pnj') return { ok: false, refus: 'nonOffert' };
        const pnj = avecLePnj(ent, { ...gen, sortie }, tirage, cat);
        if ('fautes' in pnj) return { ok: false, refus: { regle: pnj.fautes[0].message } };
        const posee = sceneAvecLEntite(scene, ent, pnj.ent, cat);
        return posee.ok ? { ok: true, valeur: ecrite(posee.valeur) } : posee;
      },
      figee: () => ecrite(editEntity(scene, ent.id, { tirage: undefined }, cat)),
    };
  }
  const lieu = lieuDeLaSelection(s);
  const service = lieu?.services?.find((sv) => sv.id === etablissement);
  if (!lieu || !service) return undefined;
  const ecrite = (sv: PlaceService) => avecLeLieuPatche(s, () => etablissementEcrit(lieu, sv));
  return {
    cle: `${lieu.id}/${service.id}`,
    tirage: service.tirage,
    convient: ({ sortie }: EntreeDuDataset<'generateurs'>) => sortie.genre === 'etablissement' && sortie.sorte.id === service.kind.id,
    tiree: ({ sortie, ...gen }: EntreeDuDataset<'generateurs'>, tirage: TirageDuGenerateur): EcritureDeValeur<SessionDEdition> => {
      if (sortie.genre !== 'etablissement') return { ok: false, refus: 'nonOffert' };
      const tire = etablissementTire(service, { ...gen, sortie }, tirage, cat);
      return 'fautes' in tire ? { ok: false, refus: { regle: tire.fautes[0].message } } : { ok: true, valeur: ecrite(tire.service) };
    },
    figee: () => {
      const { tirage: _, ...fige } = service;
      return ecrite(fige);
    },
  };
}

/** Le tirage que montre l'inspecteur de la session `s` pour sa cible (`cibleDuTirage`) : les générateurs du catalogue dont
 *  la sortie lui convient, le tirage qu'elle porte et, si son générateur en est et qu'il se relit (`relire`), ce générateur
 *  et ses rangées ; `undefined` sans cible. MyEdO/game#7489 */
export function tirageOffert(s: SessionDEdition, etablissement?: string) {
  const cible = cibleDuTirage(s, etablissement);
  if (!cible) return undefined;
  const { tirage } = cible;
  const generateurs = collectionDuCatalogue('generateurs', s.catalogue).filter(cible.convient);
  const gen = tirage && generateurs.find((g) => g.id === tirage.generateur.id);
  const lu = gen && relire(gen, tirage, s.catalogue);
  return { generateurs, tirage, lu: lu && 'rangees' in lu ? { gen, rangees: lu.rangees } : undefined };
}

/** La session `s` où la cible du geste `g` (`cibleDuTirage`) est ce qu'il tire : le premier tirage proposé
 *  (`tiragesProposes`) qu'elle admet, qui joue chaque étape imposée et dont une rangée change, à défaut le premier qu'elle
 *  admet ; sinon le refus du premier. Un dé imposé fautif se refuse (`fautesDesDesImposes`) ; hors d'une cible, d'un
 *  générateur qui lui convient ou d'une étape tirée à relancer, le geste n'est pas offert. MyEdO/game#7489 */
export function sessionApresTirage(s: SessionDEdition, g: GesteDeTirage): EcritureDeValeur<SessionDEdition> {
  const cat = s.catalogue;
  const cible = cibleDuTirage(s, g.etablissement);
  const id = g.geste === 'tirer' ? g.generateur : cible?.tirage?.generateur.id;
  const gen = entreeDe('generateurs', id, cat);
  if (!cible || !gen || !cible.convient(gen) || (g.geste === 'relancer' && cible.tirage?.des[g.etape] === undefined)) return { ok: false, refus: 'nonOffert' };
  const imposes = (g.geste === 'tirer' && g.des) || {};
  const [faute] = fautesDesDesImposes(gen, imposes, cat);
  if (faute) return { ok: false, refus: { regle: faute.message } };
  const { tirage } = cible;
  const actuelles = tirage && auxDes(gen, tirage.des, cat).rangees;
  let repli: EcritureDeValeur<SessionDEdition> | undefined;
  for (const { des, rangees } of tiragesProposes(cible.cle, tirage?.des ?? {}, gen, g, cat)) {
    const ecartee = gen.etapes.find((e) => imposes[e.id] !== undefined && des[e.id] === undefined);
    const ecrite: EcritureDeValeur<SessionDEdition> = ecartee
      ? { ok: false, refus: { regle: `étape « ${ecartee.label} » imposée, que le tirage écarte` } }
      : cible.tiree(gen, { generateur: { id: gen.id }, des });
    if (ecrite.ok && !memeJsonCanonique(rangees, actuelles)) return ecrite;
    if (!repli?.ok && (ecrite.ok || !repli)) repli = ecrite;
  }
  return repli!;
}

/** Pourquoi la session `s` ne joue pas le tirage du geste `g` (`sessionApresTirage`) ; `null` si elle le joue. */
export function refusDuTirage(s: SessionDEdition, g: GesteDeTirage): RefusDeValeur | null {
  const ecrite = sessionApresTirage(s, g);
  return ecrite.ok ? null : ecrite.refus;
}

/** Pourquoi la session `s` ne supprime pas sa sélection, ou l'élément `element` de son porteur : le refus du retrait par
 *  la table de sa sorte (`projetSansLePorteur`), dit à l'auteur ; `null` si elle le supprime. #3606 */
export function refusDeRetrait(s: SessionDEdition, element?: string): string | null {
  const porteur = porteurDeLaSel(s.sel, s.document, idDeLaSceneEditee(s));
  const retrait = porteur && projetSansLePorteur(projetEdite(s), idDeLaSceneEditee(s), porteur, element, s.catalogue);
  return retrait && !retrait.ok ? retrait.regle : null;
}

/** Pourquoi la session `s` ne donne pas le nom du geste `g` au porteur sélectionné, ou l'identifiant du geste à son
 *  élément : le refus que la table de sa sorte dit (`ECRITURES_DES_PORTEURS`, `refusDeRenommer`), le nom laissé vide
 *  compris ; `null` si elle le donne, ou si sa sorte ne dit pas ce refus. #3606 B8 */
export function refusDuRenommage(s: SessionDEdition, g: Extract<GesteDEdition, { geste: 'nommer' | 'identifier' }>): string | null {
  if (g.geste === 'nommer' && s.sel?.type === 'entry') return refusDIdDEntree(sceneEditee(s), s.sel.id, g.nom ?? '');
  if (g.geste === 'identifier' && g.element === undefined && s.sel === null && s.document === 'scene')
    return refusDIdDeRacine(idDeLaSceneEditee(s), racinesDeLHistorique(s.historique), g.id);
  const porteur = porteurDeLaSel(s.sel, s.document, idDeLaSceneEditee(s));
  const refus = porteur && s.sel ? ECRITURES_DES_PORTEURS[porteur.sorte].refusDeRenommer : undefined;
  if (!porteur || !refus) return null;
  if (g.geste === 'nommer') return refus(projetEdite(s), idDeLaSceneEditee(s), porteur.id, g.nom ?? '', undefined, s.entreesDeFiche, undefined, s.catalogue);
  return g.element === undefined ? null : refus(projetEdite(s), idDeLaSceneEditee(s), porteur.id, g.id, g.element, s.entreesDeFiche, g.parent, s.catalogue);
}
