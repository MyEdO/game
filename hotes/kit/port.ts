/** Les quatre services du port, MDG 12 à 15, MyEdO/game#4411, #6506. Le négoce partage les lots de la halle. */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Element, Entite, Puce } from '../../src/hote/elements';
import { bouton, dessinerLesElements, type DessinsDeLHote } from './elements';
import { cartouche } from './figures';
import { halle } from './halle';
import { esc, plaque } from './kit';
import { glose, ligne, nom, rubrique } from './textes';

const SERVICES = [
  ['negoce', 'Négoce de cargaison', 'interface/balance'],
  ['chantier', 'Chantier naval', 'objet/marteau'],
  ['recrutement', 'Recrutement', 'nautique/equipage'],
  ['avitaillement', 'Avitaillement', 'objet/tonneau'],
] as const;

const faits = (elements: Element[], ids?: string[]) => elements.flatMap((e) =>
  e.type === 'puce' && (!ids || ids.includes(e.id)) ? [ligne({ libelle: esc(e.libelle), valeur: esc(e.valeur ?? '') })] : []).join('');

const choix = (id: string, actif: boolean) => `data-negoce="${esc(id)}" aria-pressed="${actif}"`;

function registre(liste: Entite[], selection: string, d: DessinsDeLHote) {
  const elu = liste.find((e) => e.id === selection) ?? liste[0];
  const lignes = liste.map((e) => {
    const infos = e.elements.filter((x): x is Puce => x.type === 'puce').map((x) =>
      x.id === 'enc' ? x.valeur + ' Enc' : x.id === 'inscrits' ? x.valeur + ' à bord' : x.valeur);
    return plaque(esc(e.nom), choix(e.id, e === elu), { taille: 'petite', gauche: true, armee: e === elu, prix: esc(infos.join(' · ')) });
  }).join('');
  const refus = elu?.elements.find((e) => e.type === 'bouton' && e.refus);
  const corps = elu ? rubrique({ texte: esc(elu.nom) }) + faits(elu.elements)
    + dessinerLesElements(elu.elements.filter((e) => e.type !== 'puce'), d)
    + (refus?.type === 'bouton' && refus.refus ? glose({ texte: esc(refus.refus), variante: 'avertissement' }) : '') : '';
  return { liste: `<div class="registre-du-port">${lignes}</div>`, corps };
}

export function pagesDuPort(z: ZonesDeLEcran, d: DessinsDeLHote, selection: string) {
  const corps = z['fenetre.corps'];
  const entites = corps.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith('escale/'));
  const navire = entites.find((e) => e.id === 'escale/navire');
  const service = selection.startsWith('escale/pose/') ? 'chantier' : selection.startsWith('escale/role/') ? 'recrutement'
    : SERVICES.find(([id]) => id === selection)?.[0] ?? 'negoce';
  const lieu = corps.find((e) => e.id === 'marche/lieu');
  const rail = SERVICES.map(([id, libelle, icone]) => plaque(libelle, choix(id, id === service), {
    gauche: true, icone: d.icone(icone), armee: id === service, fermee: id !== 'negoce' && !navire,
  })).join('') + faits(corps, ['bourse']) + glose({ texte: 'Le navire reste à quai.' });
  const commun = { titre: 'Le port', sous: lieu?.type === 'puce' ? lieu.valeur ?? '' : '', rail };
  if (service === 'negoce' || !navire) {
    const { modes, centre, detail, ruban } = halle(z, d, selection);
    return { ...commun, centre: modes + centre, detail, ruban };
  }
  const entete = (icone: string, nom: string, sous: string) => cartouche({ icone: d.icone(icone), nom: esc(nom), sous: esc(sous) });
  const bord = (ids: string[]) => entete('voyage/navire-a-voile', navire.nom, 'Navire du groupe') + faits(navire.elements, ids);
  const autres = dessinerLesElements(z['fenetre.gestes'], d);
  const titre = (texte: string) => nom({ texte: esc(texte), taille: 'grand' });
  if (service === 'chantier') {
    const pose = registre(entites.filter((e) => e.id.startsWith('escale/pose/')), selection, d);
    const centre = entete('objet/marteau', 'Le constructeur naval', 'Améliorations à poser') + pose.liste + bord(['coque', 'salissures']);
    const travaux = entites.find((e) => e.id === 'escale/chantier')?.elements ?? [];
    const entretien = travaux.map((e) => e.type === 'bouton' ? bouton(e, d)
      + (e.refus ? glose({ texte: esc(e.refus), variante: 'avertissement' }) : '') : '').join('');
    const detail = titre(navire.nom) + pose.corps + '<details class="autres-gestes"'
      + (travaux.some((e) => e.type === 'bouton' && !e.refus) ? ' open' : '')
      + '><summary>Réparations et carénage</summary>' + entretien + '</details>' + autres;
    return { ...commun, centre, detail, ruban: 'Le chantier' };
  }
  if (service === 'recrutement') {
    const roles = registre(entites.filter((e) => e.id.startsWith('escale/role/')), selection, d);
    const centre = entete('nautique/equipage', 'Taverne des marins', 'Solde hebdomadaire · à bord') + roles.liste + bord(['places', 'sansSurcharge', 'solde']);
    const detail = titre('Les salariés du bord') + roles.corps
      + dessinerLesElements(navire.elements.filter((e) => e.type === 'ligne'), d) + glose({ texte: 'La solde se règle chaque semaine.' }) + autres;
    return { ...commun, centre, detail, ruban: 'L’équipage' };
  }
  const centre = entete('objet/tonneau', 'L’avitailleur', 'Vivres et eau douce') + bord(['vivres', 'eau'])
    + faits(corps.filter((e) => e.id.startsWith('marche/porteur/')));
  const vivres = entites.find((e) => e.id === 'escale/avitaillement')?.elements ?? [];
  const detail = titre('Vivres et eau douce') + dessinerLesElements(vivres, d) + autres;
  return { ...commun, centre, detail, ruban: 'L’avitaillement' };
}
