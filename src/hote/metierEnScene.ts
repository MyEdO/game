/**
 * UN MÉTIER QUI S'OFFRE (MyEdO/game#7967) : le meneur, le Niveau de Carrière qu'on vient de lui ouvrir (`passagesOuverts`), ce qu'il y
 * apprendrait, ce qu'il coûte et le geste qui le prend. Lecteur PUR.
 */
import { catalogueDu, changementVers, humanizeRefus, meneurDuMonde, niveauxDeLaCarriere, nomEnVue, type Catalogue, type Jeu } from '../noyau/index';
import { t } from '../i18n';
import { minuscule } from './comptoirEnScene';
import type { Jeu as JeuDeLHote } from './elements';
import { achatsDuHeros, apportsDuNiveau } from './enTeteDeLaFiche';

type Partie = Jeu & { readonly catalogue?: Catalogue };

export interface MetierEnScene {
  /** Le passage ouvert : sa carrière et son rang (`passagesDuMeneur`). */
  cle: string;
  heros: { id: string; nom: string; metier: string; px: number };
  nom: string;
  statut: string;
  /** Ce qu'il apprend à son pas, par genre : ses Caractéristiques, ses Compétences, ses Talents. */
  apprend: { nom: string; dit: string }[];
  prix: number;
  jeu: JeuDeLHote;
  refus: string | null;
}

/** Les passages ouverts au meneur, chacun par sa clé, dans l'ordre où on les lui a ouverts. */
export const passagesDuMeneur = (s: Partie): string[] => Object.entries(meneurDuMonde(s, catalogueDu(s))?.passagesOuverts ?? {}).map(([career, niveau]) => `${career}/${niveau}`);

/** Le métier que le passage `cle` ouvre au meneur ; `null` : rien à y prendre. */
export function metierEnScene(s: Partie, cle: string): MetierEnScene | null {
  const meneur = meneurDuMonde(s, catalogueDu(s)), achats = meneur && achatsDuHeros(s, meneur.id);
  const [career, rang] = cle.split('/');
  const cat = catalogueDu(s);
  const niveau = meneur && niveauxDeLaCarriere(meneur, career, cat).find((n) => String(n.level) === rang && !n.alternatif);
  if (!achats || !niveau) return null;
  const { heros, vue, conditions } = achats, cases = conditions.find((c) => c.genre === 'cases');
  const { cout, geste, refus } = changementVers(s, heros, vue, career, niveau.level);
  return {
    cle, heros: { id: heros.id, nom: nomEnVue(s, heros.id) ?? '', metier: minuscule(vue.levelLabel), px: vue.xp },
    nom: minuscule(niveau.label), statut: niveau.statut,
    apprend: apportsDuNiveau(niveau.id, cat).filter((a) => a.elements.some((e) => !e.id.startsWith('objet/'))).map((a) => ({ nom: a.nom, dit: a.elements.map((e) => (e.type === 'puce' ? e.libelle : '')).join(', ') })),
    prix: cout, jeu: { type: geste.verbe, args: geste.args }, refus: refus && (refus.motif === 'levelNotCompleted' && cases ? t(cases.sur - cases.n > 1 ? 'ecran.metier.apprentissage' : 'ecran.metier.apprentissagePourUn', { n: cases.sur - cases.n, metier: minuscule(vue.levelLabel) }) : cout > vue.xp ? t('ecran.metier.manque', { px: cout - vue.xp }) : humanizeRefus(refus, cat)),
  };
}
