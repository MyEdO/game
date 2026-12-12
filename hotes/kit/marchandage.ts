/** Marchandage de la halle, du port et de l’échoppe. Le jet opposé remplace le socle (#4411, #5236). */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Bouton } from '../../src/hote/elements';
import { CADRES, place } from './ecran';
import { dessinerLesElements, type DessinsDeLHote } from './elements';
import { esc, picto } from './kit';
import { bandeauDeJet } from './tour';
import { reserves } from './marques';
import { etiquette, nom, sousTitre } from './textes';

interface Contexte {
  lot?: string;
  estimation?: string;
  prix?: string;
  enjeux?: readonly string[];
  reserves?: readonly { nom: string; valeur: number; icone: string }[];
}

type Fenetre = Pick<ZonesDeLEcran, 'fenetre.titre' | 'fenetre.etape' | 'fenetre.corps' | 'fenetre.reglages' | 'fenetre.gestes'>;

/** L’identifiant d’étape accompagne le lancer et les interventions sur le jet, y compris le refus
 * du marché après le dé. Ni le libellé traduit ni la présence du commerce derrière ne suffisent. */
function etapeDuMarche(b: Bouton): boolean {
  const { jeu } = b;
  return 'args' in jeu && jeu.args[0] === 'cascade' && jeu.args.some((arg) =>
    typeof arg === 'string' && /^(?:(?:halle|port|offre)-(?:achat|vente)|marchand)-marchandage-\d+$/.test(arg));
}

/** La fenêtre reste jouable à la reprise sans devis local. Le prix et les enjeux sont ceux de la
 * projection lorsqu’elle les fournit. La réussite individuelle ne préjuge pas de l’issue du duel. */
export function marchandage(z: Fenetre, d: DessinsDeLHote, contexte: Contexte = {}): string {
  const gestes = z['fenetre.gestes'];
  const reglages = z['fenetre.reglages'];
  const reconnu = [...gestes, ...reglages].some((e) => e.type === 'bouton' ? etapeDuMarche(e)
    : e.type !== 'formulaire' && e.valeurs.some(etapeDuMarche));
  const corps = z['fenetre.corps'];
  const jets = corps.filter((e) => e.type === 'jet');
  const projete = jets.some(j => j.marchandage);
  if (jets.length !== 2 || (!projete && !reconnu)) return '';
  // Le marchand jette en premier, mais la compagnie occupe toujours le camp gauche.
  const heros = jets.find(j => j.id.endsWith('/reponse')) ?? jets[1];
  const vendeur = jets.find(j => j.id.endsWith('/fige')) ?? jets[0];
  const titre = z['fenetre.titre'].map((l) => esc(l.texte)).join(' ');
  const sous = [contexte.lot, contexte.prix ? null : contexte.estimation].filter(Boolean).join(' · ');
  const autres = corps.filter((e) => e.type !== 'jet');
  const centre = [
    !projete && sous && sousTitre({ texte: esc(sous) }),
    !projete && `<div data-zone="fenetre.etape">${dessinerLesElements(z['fenetre.etape'], d)}</div>`,
    !projete && contexte.prix && nom({ texte: esc(contexte.prix) }),
    !projete && !heros.resultat && contexte.enjeux?.map((e) => etiquette({ texte: esc(e) })).join(' '),
    `<div data-zone="fenetre.corps">${dessinerLesElements(autres, d)}</div>`,
    `<div data-zone="fenetre.reglages">${dessinerLesElements(reglages, d)}</div>`,
  ].filter(Boolean).join('');
  const points = contexte.reserves?.length ? reserves(contexte.reserves.map((r) =>
    ({ nom: esc(r.nom), valeur: r.valeur, icone: picto(d.icone(r.icone)) }))) : '';
  const choix = `<div data-zone="fenetre.gestes">${points}${dessinerLesElements(gestes, d)}</div>`;
  const panneau = bandeauDeJet(d, { titre, premier: heros, suite: [vendeur], centre, gestes: choix, marchand: true });
  return `<div class="place-cadre fenetre-du-tour marchandage" ${place(CADRES.fenetre)}>${panneau}</div>`;
}
