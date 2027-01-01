/** La cité vue du camp (`citeEnScene`), lue dans la campagne ouverte : où vit chaque bande, où elle peut sortir, ce que chaque quartier rapporte et
 *  ouvre, dit depuis la donnée. MyEdO/game#7875 */
import { afterEach, describe, expect, it } from 'vitest';
import { flowFromEffects, mondeEnVue, toBrass } from '../../../src/noyau';
import type { GameOp } from '../../../src/data/schemas/grammaire/mecanique/typesDesOps';
import { citeEnScene } from '../../../src/hote/citeEnScene';
import { bourseDeLaBande } from '../../../src/hote/enScene';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { choisirSansJoueur, jouerLesGestesAttendus } from '../../../src/hote/rencontre';
import { auSiege } from '../../../src/hote/geste.testkit';
import { t } from '../../../src/i18n';
import type { Bande } from '../livre';
import { changer } from '../../../src/noyau/bandesDeJoueurs.testkit';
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
    expect([essen.lieux.find((l) => l.id === 'bourg')!.dessous, essen.choisi.lignes.find((x) => x.nom === t('ecran.cite.fermeAVous'))]).toEqual([t('ecran.cite.fermeAVous'), expect.objectContaining({ mal: true, dit: t('ecran.cite.ferme', { lieu: 'Essen', bande: 'le clan Eshin' }) })]);
    expect(essen.choisi.gestes.filter((g) => ['sortir', 'camper', 'embusquer'].includes(g.id)), 'nul ordre n’y mène').toEqual([]);
  });

  it('un éclaireur part voir un quartier hors de vue : sa carte dit qui, puis qui il y a vu', () => {
    const o = campagneDe('clan-eshin');
    expect(cite(o, 'porte-sud').choisi.gestes.map((g) => g.id), 'un quartier voisin se voit').not.toContain('eclairer');
    const eclairer = cite(o, 'executions').choisi.gestes.find((g) => g.id === 'eclairer')!;
    expect([eclairer.refus, eclairer.semaine]).toEqual([null, false]);
    const { type, args } = eclairer.jeu as Extract<typeof eclairer.jeu, { type: unknown }>;
    auSiege(o, type, [...args] as never);
    expect([cite(o, 'executions').choisi.gestes.map((g) => g.id), cite(o, 'palais').choisi.gestes.map((g) => [g.id, g.refus])]).toEqual([['sortir'], [['sortir', t('ecran.cite.loin')], ['eclairer', t('refus.eclaireurEnRoute')]]]);
    expect(cite(o, 'executions').choisi.lignes).toContainEqual({ icone: 'interface/oeil', nom: expect.stringMatching(/ en éclaireur$/), dit: t('ecran.cite.eclaireur.effet') });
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
    const dit = (id: string) => { const { lignes, gestes } = cite(o, id).choisi; return [...lignes.map((x) => [x.nom, x.dit].filter(Boolean).join(' : ')), ...gestes.map((g) => g.refus ?? '')].join('\n'); };
    const signes = (id: string) => cite(o).lieux.find((l) => l.id === id)!.signes.map((x) => x.icone);
    expect(dit('amphitheatre')).toMatch(/2 couronnes : chaque semaine/);
    expect(dit('amphitheatre')).toContain(`${t('ecran.cite.recrues')} : L’arène`);
    expect(signes('amphitheatre')).toEqual(['ressource/bourse', 'interface/etoile', 'action/enroler', 'scenario/magie']);
    expect(dit('horloge')).toMatch(/malepierre/i);
    expect(dit('horloge')).toContain(`Corruption : ${t('ecran.cite.danger.corruption.moderee')}`);
    expect(dit('petit-moot')).toMatch(/40 × Vivres, 1 jour : chaque semaine/);
    expect(dit('baraquements')).toMatch(/Un objet au hasard : .*, et 6 autres/);
    expect(dit('quartier-riche'), 'trop loin').toContain(t('ecran.cite.loin'));
    for (const { id } of cite(o).lieux) expect(dit(id), id).not.toMatch(/undefined|\{|\[/);
  });

  it('une menace dit sa taille et le trésor que porte son chef ; son quartier dit la bataille qui s’y joue, à un crâne par taille', () => {
    const o = campagneDe('clan-eshin');
    const { choisi, lieux } = cite(o, 'amphitheatre');
    expect(choisi.menaces).toMatchObject([{ taille: 1, nom: 'Les gladiateurs mutés', visage: expect.any(String), dit: expect.stringMatching(/^Dangereux : \d+ en vue/), tresors: [{ nom: 'Massue brise-tibias', dit: t('ecran.cite.tresor'), precieux: true }] }]);
    expect(choisi.menaces[0].tresors[0].apercu?.texte, 'ce que fait le trésor').toMatch(/./);
    const signes = (id: string) => lieux.find((l) => l.id === id)!.bandes.map((b) => [b.icone, b.menace]);
    expect([signes('amphitheatre'), signes('fosse')]).toEqual([[['creature/crane', 1]], [['creature/crane-couronne', 3]]]);
    expect([choisi.bataille, choisi.gestes.find((g) => g.id === 'sortir')?.dit]).toEqual([{ icone: 'action/attaquer', nom: expect.stringMatching(/^« .+ »$/), dit: expect.stringMatching(/./) }, expect.stringMatching(/^Fouille : /)]);
  });

  it('chaque quartier à portée se reconnaît à ce qu’on y gagne d’abord : la malepierre, un trésor, un métier, puis l’argent ; une bande n’y est que de passage, sans danger dit', () => {
    const o = campagneDe('clan-eshin');
    const gains = (id: string) => { const { menaces, lignes } = cite(o, id).choisi; return [menaces[0]?.tresors[0]?.nom ?? null, lignes[0].nom]; };
    expect(['fosse', 'artisans', 'pont'].map(gains)).toEqual([['Égorgeuse', expect.stringMatching(/Malepierre \(brute\)$/)], [null, 'Les ateliers'], [null, '6 couronnes']]);
    expect(gains('palais')[0]).toBe('Couronne de commandement');
    const { lieux } = cite(o);
    for (const l of lieux.filter((x) => x.etat === 'offert')) expect(l.gain, l.id).toMatch(/./);
    expect(lieux.filter((l) => l.etat !== 'offert').map((l) => l.gain)).toEqual(expect.not.arrayContaining([expect.any(String)]));
    const rivale = o.partie.etat().compagnies.find((c) => c.faction === 'repurgateurs' && !c.candidats && c.reserve.length)!;
    changer(o.partie, ({ compagnies }) => ({ compagnies: compagnies.map((c) => (c.id === rivale.id ? { ...c, position: { lieu: 'porte-sud' as never } } : c)) }));
    expect(cite(o, 'porte-sud').choisi).toMatchObject({ menaces: [], lignes: expect.arrayContaining([expect.objectContaining({ nom: expect.stringMatching(/^De passage : /), dit: expect.stringContaining('cette semaine') })]) });
  });

  it('la bourse dit la fin de la semaine : la paie d’abord, en perte, puis ce que rapportent les quartiers ; elle manque quand la paie la dépasse', () => {
    const o = campagneDe('clan-eshin');
    prendre(o, 'porte-sud', 'clan-eshin');
    const lignes = () => bourseDeLaBande(o.partie.etat()).fin!.comptes.lignes!.map((l) => [l.nom, l.ton]);
    const paie = [[t('ecran.bourse'), undefined], [t('ecran.gages'), 'perte'], [t('ecran.bourse.repas'), 'perte']];
    expect([lignes(), bourseDeLaBande(o.partie.etat()).fin!.manque]).toEqual([[...paie, [t('ecran.bourse.quartiers'), undefined], [t('ecran.bourse.reste'), 'somme']], null]);
    const vider = <H extends { items?: readonly { money?: unknown }[] }>(h: H): H => ({ ...h, items: h.items?.map((i) => (i.money ? { ...i, money: { gold: 0, silver: 0, brass: 0 } } : i)) });
    changer(o.partie, ({ party, compagnies }) => ({ party: party.map(vider), compagnies: compagnies.map((c) => ({ ...c, reserve: c.reserve.map((m) => ({ ...m, heros: vider(m.heros) })) })) }));
    expect(lignes()).toEqual([...paie, [t('ecran.bourse.manque'), 'perte'], [t('ecran.bourse.quartiersApres'), undefined]]);
    expect(toBrass(bourseDeLaBande(o.partie.etat()).fin!.manque!)).toBeGreaterThan(0);
  });

  it('du camp, les quartiers que la bande tient et ce qu’ils lui ouvrent : y passer ne prend pas la semaine, et l’on en revient ; perdu, il n’est plus offert', () => {
    const o = campagneDe('clan-eshin');
    const siens = () => cite(o, 'quartier-pauvre').choisi;
    expect([siens().gestes, siens().lignes.map((x) => x.nom)]).toEqual([[], [t('ecran.cite.sansQuartier')]]);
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
      const { lignes, gestes } = cite(o, id).choisi;
      expect(lignes[0].nom, id).toBe(t('ecran.cite.treve'));
      expect(gestes.some((g) => g.id === 'sortir'), id).toBe(false);
    }
  });
});
