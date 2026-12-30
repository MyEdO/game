/** La cité vue du camp (`citeEnScene`), lue dans la campagne ouverte : où vit chaque bande, où elle peut sortir, ce que chaque quartier rapporte et
 *  ouvre, dit depuis la donnée. MyEdO/game#7875 */
import { afterEach, describe, expect, it } from 'vitest';
import { flowFromEffects, mondeEnVue } from '../../../src/noyau';
import type { GameOp } from '../../../src/data/schemas/grammaire/mecanique/typesDesOps';
import { citeEnScene } from '../../../src/hote/citeEnScene';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { choisirSansJoueur, jouerLesGestesAttendus } from '../../../src/hote/rencontre';
import { auSiege } from '../../../src/hote/geste.testkit';
import { t } from '../../../src/i18n';
import type { Bande } from '../livre';
import { leverLaBande } from '../partie';
import { ouvrirLaCampagne } from './bandes.testkit';

let ouverte: PartieDeLHote | undefined;
afterEach(() => { ouverte?.partie.fermer(); ouverte = undefined; });

/** La campagne de la bande `faction`, trois membres au groupe. */
function campagneDe(faction: Bande): PartieDeLHote {
  const o = (ouverte = ouvrirLaCampagne(2, [faction]));
  leverLaBande(o, 3);
  jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, () => null);
  return o;
}
const cite = (o: PartieDeLHote, choisi: string | null = null) => citeEnScene(o.partie.etat(), mondeEnVue(o.partie.etat())!, choisi)!;
const offerts = (o: PartieDeLHote) => cite(o).lieux.filter((l) => l.etat === 'offert').map((l) => l.id).sort();
const prendre = (o: PartieDeLHote, lieu: string, faction: Bande) =>
  expect(o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'changerDeTenant', lieu: { lieu: { id: lieu } }, tenant: { faction: { id: faction } } }] as GameOp[] }]) }).issue).toBe('appliquee');

describe('la cité vue du camp (MyEdO/game#7875)', () => {
  it('le clan vit au Quartier Pauvre, sort chez ses quatre voisins ; un quartier pris étend sa portée', () => {
    const o = campagneDe('clan-eshin');
    expect(cite(o).lieux.find((l) => l.etat === 'camp')).toMatchObject({ id: 'quartier-pauvre', nom: t('ecran.cite.votreCamp'), dessous: 'Le terrier du clan' });
    expect(offerts(o)).toEqual(['amphitheatre', 'fosse', 'horloge', 'porte-sud']);
    prendre(o, 'porte-sud', 'clan-eshin');
    expect(offerts(o)).toEqual(expect.arrayContaining(['porte-sud', 'roc', 'temple-de-morr']));
    expect(cite(o).lieux.find((l) => l.id === 'porte-sud')).toMatchObject({ sien: true });
    expect(offerts(o), 'Essen n’accueille ni monstre ni possédé').not.toContain('bourg');
    const essen = cite(o, 'bourg');
    expect([essen.lieux.find((l) => l.id === 'bourg')!.dessous, essen.choisi.phrases.pop()]).toEqual([t('ecran.cite.fermeAVous'), t('ecran.cite.ferme', { lieu: 'Essen', bande: 'le clan Eshin' })]);
    expect(essen.choisi.gestes.filter((g) => ['sortir', 'camper', 'embusquer'].includes(g.id)), 'nul ordre n’y mène').toEqual([]);
  });

  it('un éclaireur part voir un quartier hors de vue : sa carte dit qui, puis qui il y a vu', () => {
    const o = campagneDe('clan-eshin');
    expect(cite(o, 'porte-sud').choisi.gestes.map((g) => g.id), 'un quartier voisin se voit').not.toContain('eclairer');
    const eclairer = cite(o, 'executions').choisi.gestes.find((g) => g.id === 'eclairer')!;
    expect([eclairer.refus, eclairer.semaine]).toEqual([null, false]);
    const { type, args } = eclairer.jeu as Extract<typeof eclairer.jeu, { type: unknown }>;
    auSiege(o, type, [...args] as never);
    expect([cite(o, 'executions').choisi.gestes, cite(o, 'palais').choisi.gestes.map((g) => [g.id, g.refus])]).toEqual([[], [['eclairer', t('refus.eclaireurEnRoute')]]]);
    expect(cite(o, 'executions').choisi.atouts[0]).toEqual({ titre: t('ecran.cite.gens'), liste: expect.arrayContaining([{ icone: 'interface/oeil', nom: expect.any(String), valeur: t('ecran.cite.eclaireur') }]) });
  });

  it('la forge du terrier achète la malepierre du clan', () => {
    const o = campagneDe('clan-eshin');
    o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'giveTrapping', objet: { id: 'malepierre-brute' }, count: 1 }] as GameOp[] }]) });
    if (!o.partie.etat().lieuOuvert) auSiege(o, 'ouvrirLeLieu');
    auSiege(o, 'prendreLOffre', ['forge', 'entrer']);
    const eclats = () => o.partie.etat().party.flatMap((h) => h.items ?? []).filter((i) => i.trappingId === 'malepierre-brute');
    const avant = eclats().length;
    auSiege(o, 'fenetreChoisir', ['marchand', 'ajouterALaVente', eclats()[0]!.uid]);
    auSiege(o, 'fenetreChoisir', ['marchand', 'vendre', true]);
    expect(eclats()).toHaveLength(avant - 1);
  });

  it('chaque quartier dit ce qu’il rapporte et ce qu’il ouvre à qui le tient : argent, malepierre et son risque, matériel, rations, recrues', () => {
    const o = campagneDe('clan-eshin');
    const dit = (id: string) => { const { atouts, phrases } = cite(o, id).choisi; return [...atouts.flatMap((a) => a.liste.map((x) => [x.nom, x.valeur].filter(Boolean).join(' : '))), ...phrases].join('\n'); };
    const signes = (id: string) => cite(o).lieux.find((l) => l.id === id)!.signes.map((x) => x.icone);
    expect(dit('amphitheatre')).toMatch(/Argent : 2 couronnes par semaine/);
    expect(dit('amphitheatre')).toContain('L’arène : recrues');
    expect(signes('amphitheatre')).toEqual(['ressource/bourse', 'interface/etoile', 'outil-de-carte/personnage', 'magie/puissance']);
    expect(dit('horloge')).toMatch(/malepierre/i);
    expect(dit('horloge')).toContain('Corruption : chaque semaine tenue');
    expect(dit('petit-moot')).toMatch(/Vivres, 1 jour : 40 par semaine/);
    expect(dit('baraquements')).toMatch(/Un objet au hasard : .*, et 6 autres/);
    expect(dit('quartier-riche'), 'trop loin').toContain(t('ecran.cite.loin'));
    for (const { id } of cite(o).lieux) expect(dit(id), id).not.toMatch(/undefined|\{|\[/);
  });

  it('une menace dit sa taille et le trésor que porte son chef ; son quartier dit la bataille qui s’y joue, et une seule fois son écu par degré', () => {
    const o = campagneDe('clan-eshin');
    const { choisi, lieux } = cite(o, 'amphitheatre');
    const gens = choisi.atouts.find((a) => a.titre === t('ecran.cite.gens'))!.liste.map((x) => `${x.nom} ${x.valeur}`).join('\n');
    expect(gens).toContain(t('ecran.cite.menace.1'));
    expect(gens).toContain(`Massue brise-tibias ${t('ecran.cite.tresor', { porteur: 'Cornes-Noires' })}`);
    const ecus = (id: string) => lieux.find((l) => l.id === id)!.bandes.map((b) => b.fois);
    expect([ecus('amphitheatre'), ecus('fosse')]).toEqual([[1], [3]]);
    expect(choisi.gestes.find((g) => g.id === 'sortir')).toMatchObject({ precision: expect.stringMatching(/^Scénario : ./), dit: expect.stringMatching(/./) });
  });

  it('du camp, les quartiers que la bande tient et ce qu’ils lui ouvrent : y passer ne prend pas la semaine, et l’on en revient ; perdu, il n’est plus offert', () => {
    const o = campagneDe('clan-eshin');
    const siens = () => cite(o, 'quartier-pauvre').choisi;
    expect([siens().gestes, siens().phrases]).toEqual([[], [t('ecran.cite.sansQuartier')]]);
    prendre(o, 'porte-sud', 'clan-eshin');
    const [passer, ...autres] = siens().gestes;
    expect([passer, autres]).toMatchObject([{ id: 'passer/porte-sud', nom: 'La porte Sud', precision: 'Le corps de garde', refus: null, semaine: false }, []]);
    const { type, args } = passer.jeu as { type: string; args: unknown[] };
    auSiege(o, type as never, args as never);
    expect([cite(o).revenir?.id, o.partie.etat().tourDeCampagne!.numero, cite(o).lieux.find((l) => l.etat === 'camp')!.dessous], 'le camp garde son nom').toEqual(['revenir', 1, 'Le terrier du clan']);
    const gagnerLaScene = () => { auSiege(o, 'fenetreFermer', ['ecranDuLieu']); return o.partie.etat().scene!.id; };
    expect(gagnerLaScene()).toBe('quartier-porte-sud');
    const retour = cite(o).revenir!.jeu as { type: string; args: unknown[] };
    auSiege(o, retour.type as never, retour.args as never);
    expect(gagnerLaScene(), 'elle rentre dans son terrier, pas dans sa rue').toBe('camp-clan-eshin');
    prendre(o, 'porte-sud', 'repurgateurs');
    expect(siens().gestes).toEqual([]);
  });

  it('nul ne se bat dans un camp ouvert aux bandes ; il ne reçoit que qui il nomme', () => {
    const o = campagneDe('bande-de-mordheim');
    prendre(o, 'porte-sud', 'bande-de-mordheim');
    prendre(o, 'temple-de-morr', 'bande-de-mordheim');
    const dit = cite(o, 'bourg').choisi;
    expect(dit.titre).toBe(t('ecran.cite.votreCamp'));
    for (const id of ['havre', 'brigandsburg', 'coupe-gorges']) {
      const { tenant, gestes } = cite(o, id).choisi;
      expect(tenant, id).toBe(t('ecran.cite.treve'));
      expect(gestes.some((g) => g.id === 'sortir'), id).toBe(false);
    }
  });
});
