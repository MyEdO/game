import { describe, expect, it } from 'vitest';
import { apparenceDuCombattant, teteDessineePortee, type CombattantProjete } from '../../src/hote/projection';
import { combattantDeTest } from '../../src/engine/combattantDeTest.testkit';
import { poserLeDataset } from '../../src/data/datasetDeTest.testkit';
import type { Id } from '../../src/data/schemas/grammaire/ref';
import { buste, figurine, hauteurDeLaFigurine, teteDeLaFigurine } from './figures';
import { catalogueDuProcessus } from '../../src/data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../../src/data/schemas/catalogue/catalogue';
import { dessinDeLaCoiffure, dessinDeLaTete, dessinDuCorps, gardeRobe } from '../../src/noyau/index';

type Apparence = Pick<CombattantProjete, 'portee' | 'forme'>;
type Portee = NonNullable<Apparence['portee']>;
type Element = Portee['portees'][number];

/** Le contenu d'un document SVG, sans sa balise ouvrante. */
const corpsDuDessin = (svg: string) => svg.slice(svg.indexOf('>') + 1);
/** Le document `svg` tel que la figurine l'imbrique dans la boîte de coin (`x`, `y`). */
const imbriquee = (svg: string, x: number, y: number, l: number, h: number) => svg.replace(/^<svg\b/, `<svg x="${x}" y="${y}" width="${l}" height="${h}"`);

const humain = (portees: Element[], autres: Partial<Portee> = {}): Apparence => ({
  portee: { portees, rapport: [], sex: 'M', facteurs: { sl: 1, st: 1, legs: 1, arms: 1, head: 1 }, ...autres },
  forme: { echelle: 1 },
});

describe('figurines depuis l’apparence de l’hôte', () => {
  it('dessine la forme de l’objet et place une arme à deux mains entre ses deux poings', () => {
    const hache = (mains: 1 | 2): Element => ({
      cle: { champ: 'apparence', id: 'hache_naine', racine: 'hache' }, label: 'Épée', point: 'main', mains,
    });
    const uneMain = figurine(humain([hache(1)]), 'heros');
    const deuxMains = figurine(humain([hache(2)]), 'heros');
    expect(uneMain).toContain('M17.6,-67C25,-72.4');
    expect(deuxMains).toContain('M17.6,-67C25,-72.4');
    expect(uneMain).toContain('translate(6.5,-20.0) rotate(-0.8,12.5,-30)');
    expect(deuxMains).toContain('translate(-4.5,-7.0) rotate(13.2,12.5,-30)');
  });

  it.each([
    ['fleau_armes', 'M17,-52Q23,-60 27,-51'],
    ['masse', 'M11.6,-24L15.6,-23L24.6,-55'],
    ['demi_lance', 'M19.2,-83.4L15.6,-88.4'],
    ['couteau', 'M13.4,-38.4L15.8,-37.6'],
    ['arbalete_poing', 'translate(8,-36.6) scale(.7) translate(-8,36.6)'],
  ])('dessine la forme %s portée en main', (id, trace) => {
    const tenue: Element = { cle: { champ: 'apparence', id }, label: 'Objet', point: 'main', mains: 1 };
    expect(figurine(humain([tenue]), 'heros')).toContain(trace);
    expect(figurine(humain([]), 'heros')).not.toContain(trace);
  });

  it('dessine chaque corps du plan de bestiaire de sa propre ligne de garde-robe, sans en nommer aucun (#6433)', () => {
    const corps = collectionDuCatalogue('planDeBestiaire', catalogueDuProcessus()).flatMap((e) => (e.corps ? [e.corps.id] : []));
    expect(corps.length, 'le plan porte des corps').toBeGreaterThan(0);
    for (const id of corps) {
      const { svg } = dessinDuCorps({ id });
      expect(figurine({ portee: null, forme: { echelle: 1, corps: { id } } }, 'heros'), id).toContain(svg.slice(svg.indexOf('>') + 1));
    }
  });

  describe('le corps d’une créature (#6433)', () => {
    const trace = 'M-20,-10L20,-30';
    const id = 'corps-des-figures' as Id<'gardeRobe', 'corps'>;
    poserLeDataset('gardeRobe', (livre) => [...livre, {
      type: 'garde-robe', id, kind: 'corps', label: 'Corps de test', pointDeTete: { x: 10, y: -20 }, sommet: -70,
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -130 100 150"><path d="${trace}" fill="var(--fourrure, #8a7660)"/></svg>`,
    }]);
    const creature: Apparence = { portee: null, forme: { echelle: 1.2, corps: { id, palette: { fourrure: '#446655' } } } };

    it('se peint de son dessin dans le repère de la figurine, sous les couleurs de sa palette', () => {
      const pion = figurine(creature, 'ennemi');
      expect(pion).toContain(`<svg x="-50" y="-130" width="100" height="150" xmlns="http://www.w3.org/2000/svg" viewBox="-50 -130 100 150"><path d="${trace}"`);
      expect(pion).toContain('--fourrure:#446655;--fourrure-ombre:#30473c');
      expect(pion).toContain('scale(-1,1) scale(1.2)');
    });

    it('cadre son buste et place sa tête depuis son point de tête', () => {
      expect(buste(creature, 'heros')).toContain(trace);
      expect(teteDeLaFigurine(creature, 'heros')).toEqual([12, -24]);
      expect(teteDeLaFigurine(creature, 'ennemi')).toEqual([-12, -24]);
    });

    it('s’élève jusqu’au sommet de son dessin, à son échelle', () => {
      expect(hauteurDeLaFigurine(creature)).toBeCloseTo(84);
    });
  });

  it('dessine chaque matériau depuis la pièce portée, sans cuirasse sous un casque seul', () => {
    const groupe = (id: string, groupeDArmure: string): Element => ({
      cle: { champ: 'piece', id }, label: 'Armure', groupeDArmure,
    });
    const traceDeLaPlate = 'M-6.6,-51C-7.8,-47 -7.6,-44 -7,-41.6';
    const traceDeLaMaille = 'M-10.6,-50.6Q0,-48 10.6,-50.6';
    const traceDuCuir = 'M-1.8,-49h3.6M-1.8,-45h3.6';
    const traceDuCasque = 'M-7,-2.6C-7.4,-12.6 7.4,-12.6 7,-2.6Z';
    expect(figurine(humain([groupe('plastron', 'cuir-souple')]), 'heros')).toContain(traceDuCuir);
    expect(figurine(humain([groupe('plastron', 'mailles')]), 'heros')).toContain(traceDeLaMaille);
    expect(figurine(humain([groupe('plastron', 'plate')]), 'heros')).toContain(traceDeLaPlate);
    const justaucorps = figurine(humain([groupe('plastron', 'cuir-souple'), groupe('brassards', 'cuir-souple'), groupe('tassettes', 'cuir-souple'), { cle: { champ: 'apparence', id: 'epee' }, point: 'main', label: 'Épée' }], { palette: { vet1: '#8e2a24' } }), 'heros');
    expect(justaucorps, 'le cuir se porte en justaucorps : les manches gardent l’étoffe').toMatch(/stroke="url\(#f-8e2a24\)" stroke-width="4.4"/);
    expect(justaucorps, 'la jupe aussi').toContain(`d="${'M-11,-34.6L-12.8,-20.6Q0,-18 12.8,-20.6L11,-34.6Q0,-32.6 -11,-34.6Z'}" fill="url(#f-8e2a24)"`);
    const casque = figurine(humain([groupe('casque', 'plate')]), 'heros');
    expect(casque).toContain(traceDuCasque);
    expect(casque).not.toContain(traceDeLaPlate);
  });

  it('une pièce variante sans dessin garde celui de sa pièce racine (#3446) : le milicien coiffé d’un heaume garde son casque', () => {
    const traceDuCasque = 'M-7,-2.6C-7.4,-12.6 7.4,-12.6 7,-2.6Z';
    const heaume = { uid: 'h', label: 'Heaume', trappingId: 'heaume', kind: 'armor' as const, enc: 1, qualities: [], equipped: true, locs: ['tete' as const] };
    const milicien = apparenceDuCombattant(combattantDeTest({ kind: 'heros', species: 'humain', career: 'milicien', items: [heaume] }));
    expect(milicien.portee?.portees.map(({ cle }) => cle)).toContainEqual({ champ: 'piece', id: 'chapel-de-fer', racine: 'casque' });
    expect(figurine(milicien, 'heros')).toContain(traceDuCasque);
  });

  it('peint la tenue selon la portée, sous la coiffe du buste', () => {
    const portees: Element[] = [
      { cle: { champ: 'tete', id: 'humain' }, label: 'Tête' },
      { cle: { champ: 'piece', id: 'chapeau-pointu' }, point: 'tete', label: 'Coiffe' },
      { cle: { champ: 'piece', id: 'robe' }, label: 'Tenue' },
    ];
    const manteau = 'M-15,-6Q0,-.6 15,-6';
    const coiffe = 'M-6.6,-5C-5,-12 -3,-19 5.6,-25.4';
    const pretre = buste(humain(portees, { palette: { vet1: '#654a26' } }), 'heros');
    expect(pretre).toContain(manteau);
    expect(pretre).toContain('fill="url(#f-654a26)"');
    expect(pretre).toContain('stop-color="#654a26"');
    expect(pretre.indexOf(corpsDuDessin(dessinDeLaTete({ id: 'humain' }).svg))).toBeLessThan(pretre.indexOf(coiffe));
  });

  describe('les races, de leur ligne de donnée (#6432)', () => {
    const tete = (id: string): Element => ({ cle: { champ: 'tete', id }, label: 'Tête' });
    const coiffure = (id: string): Element => ({ cle: { champ: 'coiffure', id }, label: 'Coiffure' });
    const dessinDe = (id: string) => corpsDuDessin(dessinDeLaCoiffure({ id }).svg!);

    it('dessine chaque tête de la garde-robe de sa propre ligne, sans en nommer aucune', () => {
      const tetes = gardeRobe.filter((e) => e.kind === 'tete');
      expect(tetes.length, 'la garde-robe porte des têtes').toBeGreaterThan(0);
      for (const { id } of tetes) expect(figurine(humain([tete(id)]), 'heros'), id).toContain(corpsDuDessin(dessinDeLaTete({ id }).svg));
    });

    it('coiffe chaque sexe de la coiffure de sa race, et de celle de sa tenue', () => {
      const barbe = dessinDe('barbe-longue');
      const nain = figurine(humain([tete('nain'), coiffure('crete')]), 'heros');
      expect(nain).toContain(barbe);
      expect(nain).toContain(dessinDe('crete'));
      expect(figurine(humain([tete('nain'), coiffure('crete')], { sex: 'F' }), 'heros')).not.toContain(barbe);
      expect(figurine(humain([tete('humain')]), 'heros')).not.toContain(barbe);
    });

    it('une coiffure rase ôte la couleur des cheveux de la tête, et d’elle seule', () => {
      const palette = { cheveux: '#aa5511' };
      const rasee = '<g style="--cheveux:initial;--cheveux-ombre:initial">';
      const tueur = figurine(humain([tete('humain'), coiffure('crete')], { palette }), 'heros');
      expect(tueur).toContain(`${rasee}${imbriquee(dessinDeLaTete({ id: 'humain' }).svg, -20, -30, 40, 40)}</g>`);
      expect(tueur).toContain('--cheveux:#aa5511');
      expect(figurine(humain([tete('humain'), coiffure('cheveux-longs')], { palette }), 'heros')).not.toContain(rasee);
    });

    it('s’élève jusqu’au plus haut de sa tête et de ses coiffures dessinées, ou de sa coiffe, et cadre son buste dessus', () => {
      const coiffures = gardeRobe.filter((e) => e.kind === 'coiffure' && e.svg !== undefined);
      for (const { id } of gardeRobe.filter((e) => e.kind === 'tete')) {
        for (const c of [undefined, ...coiffures]) {
          const pion = humain([tete(id), ...(c ? [coiffure(c.id)] : [])]);
          const portee = teteDessineePortee(pion.portee)!;
          const sommet = Math.min(portee.sommet, ...portee.coiffures.flatMap(({ sommet: s }) => (s === undefined ? [] : [s])));
          expect(hauteurDeLaFigurine(pion), `${id} ${c?.id ?? 'nue'}`).toBeCloseTo(-(teteDeLaFigurine(pion, 'heros')[1] + sommet));
          expect(Number(/viewBox="[-\d.]+ ([-\d.]+)/.exec(buste(pion, 'heros'))![1]), `${id} ${c?.id ?? 'nue'}`).toBeLessThan(-hauteurDeLaFigurine(pion));
        }
      }
      const nue = humain([tete('humain')]);
      const coiffee = humain([tete('humain'), { cle: { champ: 'piece', id: 'chapeau-pointu' }, point: 'tete', label: 'Coiffe' }]);
      expect(hauteurDeLaFigurine(coiffee), 'la coiffe monte plus haut que la tête nue').toBeGreaterThan(hauteurDeLaFigurine(nue));
    });

    it('prend l’allure et la nudité de sa race', () => {
      const os = 'M-9,-54.4H9';
      const torseNu = 'M-7,-46.4Q-3.4,-44 0,-46.4';
      expect(figurine(humain([tete('squelette')]), 'heros')).toContain(os);
      expect(figurine(humain([tete('humain')]), 'heros')).not.toContain(os);
      expect(figurine(humain([tete('homme-bete')]), 'heros')).toContain(torseNu);
      expect(figurine(humain([tete('humain')]), 'heros')).not.toContain(torseNu);
    });

    it('pose le haut du corps sur ses jambes, la tête à sa taille, le tout à sa stature', () => {
      const facteurs = { sl: 0.5, st: 1, legs: 0.5, arms: 1, head: 2 };
      const petit = humain([tete('humain')], { facteurs });
      expect(teteDeLaFigurine(petit, 'heros')).toEqual([0, (-62 + 18) * 0.5]);
      expect(hauteurDeLaFigurine(petit)).toBeCloseTo((-dessinDeLaTete({ id: 'humain' }).sommet * 2 + 44) * 0.5);
      const pion = figurine(petit, 'heros');
      expect(pion).toContain('scale(0.5)');
      expect(pion).toContain('<g transform="scale(1,0.5)">');
      expect(pion).toContain('<g transform="translate(0,-44) scale(2)">');
    });

    it('allonge les bras depuis l’épaule, le poing au bout sans se déformer, l’arme suivant le poing à sa taille', () => {
      const epee: Element = { cle: { champ: 'apparence', id: 'epee' }, label: 'Épée', point: 'main', mains: 1 };
      const bras = (arms: number) => ({ facteurs: { sl: 1, st: 1, legs: 1, arms, head: 1 } });
      const long = figurine(humain([epee], bras(2)), 'heros');
      expect(long).toContain('cx="27.5" cy="-47.5" r="2.5"');
      expect(long).toContain('<g transform="translate(14.0,-12.5) rotate(-5.0,13.5,-35)"><path d="M13.2,-38.6L16,-37.6');
      expect(figurine(humain([epee]), 'heros')).toContain('cx="19" cy="-50" r="2.5"');
      const auRepos = figurine(humain([], bras(2)), 'heros');
      expect(auRepos, 'le poing au repos, rond, au bout du bras allongé').toContain('<g transform="translate(10.5,-52.5) scale(1,2) translate(-10.5,52.5)"><path d="M9.6,-54.6C15,-52.6 17,-45 15.8,-37L11.6,-37C11.6,-43 10.6,-48.6 8,-51Z" fill="url(#f-8a684d)" stroke="#15100c" stroke-width=".8" stroke-linejoin="round"/></g><circle cx="13.6" cy="-17.5" r="2.4"');
    });

    it('tient la hallebarde du troll à sa taille, la hampe à la hauteur que lui donnent des bras sans allonge', () => {
      const hallebarde: Element = { cle: { champ: 'apparence', id: 'hallebarde' }, label: 'Hallebarde', point: 'main', mains: 2 };
      const troll = (arms: number) => figurine(humain([{ cle: { champ: 'tete', id: 'troll' }, label: 'Tête' }, hallebarde], { facteurs: { sl: 1.45, st: 1.55, legs: 0.7, arms, head: 1 } }), 'heros');
      const pose = /<g transform="translate\([-\d.]+,([-\d.]+)\) rotate\(([-\d.]+),13.9,-37\)">(<[^>]*>)/;
      const [, dy, pente, trace] = pose.exec(troll(1.6)) ?? [];
      expect(trace, 'l’arme dessinée sans mise à l’échelle').toContain('d="M9.6,1L19.4,-86"');
      expect([dy, pente], 'la hampe à la hauteur qu’elle a au bout de bras sans allonge').toEqual(pose.exec(troll(1))!.slice(1, 3));
    });
  });

  describe('le corps voûté nu (#6444)', () => {
    const id = 'race-voutee-des-figures', vetue = 'race-voutee-vetue-des-figures';
    const teteDeTest = (race: string) => ({ type: 'garde-robe', id: race as Id<'gardeRobe', 'tete'>, kind: 'tete', label: 'Tête de test', sommet: -20, svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -30 40 40"><path d="M0 0"/></svg>' } as const);
    poserLeDataset('gardeRobe', (livre) => [...livre, teteDeTest(id), teteDeTest(vetue)]);
    poserLeDataset('raceAppearance', (livre) => [...livre, { type: 'raceAppearance', id, label: 'Race de test', gabarit: { id: 'moyen' }, allure: 'voute', nu: true },
      { type: 'raceAppearance', id: vetue, label: 'Race vêtue de test', gabarit: { id: 'moyen' }, allure: 'voute' }]);
    const peau = '#a0c8f0';
    const torse = 'M-11,-27C-15.6,-37 -12,-49 -3,-53C5,-56 13,-51 14.6,-43C15.8,-35 13,-29 11.4,-25L9,-19L6,-24L3,-18L0,-24L-3,-18.6L-6,-24.6L-9,-20Z';
    const jambes = 'M-9,-26L-11,-3V0H-1.6L-2.6,-3L-2,-24ZM2,-24L3,-3V0H12.4L11,-3L10,-26Z';
    const voute = (race: string, portees: Element[] = []) => figurine(humain([{ cle: { champ: 'tete', id: race }, label: 'Tête' }, ...portees], { palette: { peau } }), 'heros');

    it('peint son torse et ses jambes de la peau de sa palette', () => {
      const pion = voute(id);
      expect(pion).toContain(`d="${torse}" fill="${peau}"`);
      expect(pion, 'la peau assombrie aux jambes').toContain(`d="${jambes}" fill="#80a0c0"`);
    });

    it('couvre le torse d’une race voûtée vêtue, ou d’une race nue qui porte une chemise', () => {
      const vetu = voute(vetue);
      expect(vetu).toContain(`d="${torse}" fill="url(#f-8a684d)"`);
      expect(vetu, 'les jambes brunes').toContain(`d="${jambes}" fill="#3a3228"`);
      const enChemise = voute(id, [{ cle: { champ: 'piece', id: 'chemise' }, label: 'Chemise' }]);
      expect(enChemise).toContain(`d="${torse}" fill="url(#f-8a684d)"`);
      expect(enChemise).not.toContain(`d="${torse}" fill="${peau}"`);
    });
  });

  describe('les pièces que la tenue porte (#6427)', () => {
    const piece = (id: string, point?: string): Element => ({ cle: { champ: 'piece', id }, label: 'Pièce', ...(point ? { point } : {}) });
    const peau = '#d6b596';
    const torse = 'M-10,-55C-12.6,-48 -12,-40 -11,-34Q0,-32 11,-34C12,-40 12.6,-48 10,-55Q0,-58.4 -10,-55Z';

    it('va torse nu quand sa tenue ne couvre pas le torse, tatoué s’il porte ses tatouages', () => {
      const tatouages = 'M-6.6,-51q3.4,2.6 .4,6';
      const deLaTenue = (id: string): Element => ({ ...piece(id), par: { type: 'tenue', id: 'tenue-de-test', label: 'Tenue' } });
      const tueur = figurine(humain([piece('tatouages'), deLaTenue('haut-de-chausses'), deLaTenue('bottes')], { palette: { peau } }), 'heros');
      expect(tueur).toContain(`d="${torse}" fill="${peau}"`);
      expect(tueur).toContain(tatouages);
      const vetu = figurine(humain([deLaTenue('chemise'), deLaTenue('haut-de-chausses')], { palette: { peau } }), 'heros');
      expect(vetu).not.toContain(`d="${torse}" fill="${peau}"`);
      expect(figurine(humain([piece('cape')], { palette: { peau } }), 'heros'), 'sans tenue, les objets portés gardent la tunique').not.toContain(`d="${torse}" fill="${peau}"`);
    });

    it.each([
      ['pourpoint', 'M-9,-56C-17,-57 -19,-48 -15.6,-43L-8.6,-47Z'],
      ['baudrier', 'M-9.6,-54L10,-36.4'],
      ['foulard', 'M-7.4,-57Q0,-51.6 7.4,-57'],
    ])('montre son %s', (id, trace) => {
      expect(figurine(humain([piece('chemise'), piece(id)]), 'heros')).toContain(trace);
      expect(figurine(humain([piece('chemise')]), 'heros')).not.toContain(trace);
    });

    it('montre une variante par sa pièce racine, que porte sa clé', () => {
      const variante: Element = { cle: { champ: 'piece', id: 'variante-des-figures', racine: 'baudrier' }, label: 'Variante' };
      expect(figurine(humain([piece('chemise'), variante]), 'heros')).toContain('M-9.6,-54L10,-36.4');
    });

    it('plante le plumet au cimier d’un casque, pas sur une coiffe qui a sa plume', () => {
      const plume = 'M-4,-8.6C-13,-10 -19.6,-17 -16.4,-26.4';
      expect(figurine(humain([piece('casque', 'tete'), piece('plumet')]), 'heros')).toContain(plume);
      expect(figurine(humain([piece('casque', 'tete')]), 'heros')).not.toContain(plume);
      expect(figurine(humain([piece('capuche'), piece('plumet')]), 'heros')).not.toContain(plume);
    });

    describe('l’emblème du porteur', () => {
      const trace = 'M1 2 L3 4';
      const id = 'embleme-des-figures' as Id<'gardeRobe', 'embleme'>;
      poserLeDataset('gardeRobe', (livre) => [...livre, { type: 'garde-robe', id, kind: 'embleme', label: 'Emblème de test', svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><path d="${trace}"/></svg>` }]);

      it('se peint sur son insigne et son bouclier', () => {
        const rondache: Element = { cle: { champ: 'apparence', id: 'rond' }, label: 'Rondache', point: 'secondaire' };
        const pretre = figurine(humain([piece('robe'), piece('insigne', 'poitrine'), rondache], { embleme: { id } }), 'heros');
        expect(pretre).toContain(`<svg x="-7.4" y="-49.6" width="5.6" height="5.6" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><path d="${trace}"/></svg>`);
        expect(pretre.split(trace)).toHaveLength(3);
        expect(figurine(humain([piece('robe'), piece('insigne', 'poitrine')]), 'heros'), 'sans emblème, l’insigne reste').toContain('cx="-4.6" cy="-46.8" r="3.4"');
      });
    });
  });
});
