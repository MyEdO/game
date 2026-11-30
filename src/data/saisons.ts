import { catalogueDuProcessus } from './catalogueDuProcessus';
import { entreeDe } from './schemas/catalogue/catalogue';

export const saisonParId = (id: string) => entreeDe('weather', id, catalogueDuProcessus());
