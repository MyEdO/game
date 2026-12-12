/** Marchandage de la halle, du port et de l’échoppe. Le jet opposé remplace le socle (#4411, #5236). */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Bouton, Jet } from '../../src/hote/elements';
import { BUSTES } from './bustes';
import { CADRES, fenetreDuBas, place } from './ecran';
import { dessinerLesElements, type DessinsDeLHote } from './elements';
import { esc, picto, portrait } from './kit';
import { d10, reserves, sceau } from './marques';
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
    typeof arg === 'string' && /^(?:(?:halle|port)-(?:achat|vente)|marchand)-marchandage-\d+$/.test(arg));
}

/** Un d100 se lit en dizaines et unités. Aucune valeur ni cible n’est déduite d’un jet caché. */
function camp(j: Jet, d: DessinsDeLHote, marchand: boolean): string {
  const de = j.resultat && /^(?:\d{1,2}|100)$/.test(j.resultat) ? j.resultat : null;
  const des = de ? d10(String(Math.floor(Number(de) / 10) % 10 * 10)) + d10(String(Number(de) % 10)) : d10('') + d10('');
  const total = sceau(de ?? '', 'moyen', { etat: !de ? 'vide' : j.ton === 'reussite' ? 'reussite' : '' });
  const seuil = esc(j.cible ?? '');
  const visage = j.combattant ? d.portrait(j.combattant) : marchand ? portrait(BUSTES.drapier, 'pnj') : '';
  const identite = j.qui ? nom({ texte: esc(j.qui), taille: 'petit' }) + sousTitre({ texte: esc(j.libelle) })
    : nom({ texte: esc(j.libelle), taille: 'petit' });
  const detail = j.detail ?? (!de ? j.resultat : null);
  const issue = [!de && j.resultat, j.verdict, j.dr].filter(Boolean).join(' · ');
  return `<div data-zone="fenetre.corps"><div class="camp-du-jet" data-element="jet" data-id="${esc(j.id)}" data-ton="${j.ton}"${detail ? ` data-bulle="${esc(detail)}"` : ''}>
    ${visage}<div class="lecture-du-jet">${identite}
    <div class="des-du-jet chiffres">${marchand ? total + des + seuil : seuil + des + total}</div></div>
    <div class="issue-du-jet">${esc(issue)}${dessinerLesElements(j.modificateurs, d)}</div>
  </div></div>`;
}

/** La fenêtre reste jouable à la reprise sans devis local. Le prix et les enjeux sont ceux de la
 * projection lorsqu’elle les fournit. La réussite individuelle ne préjuge pas de l’issue du duel. */
export function marchandage(z: Fenetre, d: DessinsDeLHote, contexte: Contexte = {}): string {
  const gestes = z['fenetre.gestes'];
  const reglages = z['fenetre.reglages'];
  const reconnu = [...gestes, ...reglages].some((e) => e.type === 'bouton' ? etapeDuMarche(e)
    : e.type !== 'formulaire' && e.valeurs.some(etapeDuMarche));
  if (!reconnu) return '';
  const corps = z['fenetre.corps'];
  const jets = corps.filter((e) => e.type === 'jet');
  if (jets.length !== 2) return '';
  // Le marchand jette en premier, mais la compagnie occupe toujours le camp gauche.
  const [vendeur, heros] = jets;
  const titre = z['fenetre.titre'].map((l) => esc(l.texte)).join(' ');
  const sous = [contexte.lot, contexte.prix ? null : contexte.estimation].filter(Boolean).join(' · ');
  const autres = corps.filter((e) => e.type !== 'jet');
  const centre = [
    sous && sousTitre({ texte: esc(sous) }),
    `<div data-zone="fenetre.etape">${dessinerLesElements(z['fenetre.etape'], d)}</div>`,
    contexte.prix && nom({ texte: esc(contexte.prix) }),
    !heros.resultat && contexte.enjeux?.map((e) => etiquette({ texte: esc(e) })).join(' '),
    `<div data-zone="fenetre.corps">${dessinerLesElements(autres, d)}</div>`,
    `<div data-zone="fenetre.reglages">${dessinerLesElements(reglages, d)}</div>`,
  ].filter(Boolean).join('');
  const points = contexte.reserves?.length ? reserves(contexte.reserves.map((r) =>
    ({ nom: esc(r.nom), valeur: r.valeur, icone: picto(d.icone(r.icone)) }))) : '';
  const choix = `<div data-zone="fenetre.gestes">${points}${dessinerLesElements(gestes, d)}</div>`;
  const panneau = fenetreDuBas(titre, { gauche: camp(heros, d, false), centre, droite: camp(vendeur, d, true) }, [choix], { classe: 'duel' });
  return `<div class="place-cadre fenetre-du-tour marchandage" ${place(CADRES.fenetre)}>${panneau}</div>`;
}
