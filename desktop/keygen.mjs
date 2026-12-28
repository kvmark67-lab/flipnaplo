/* Kulcsgenerátor a tulajdonosnak.
   Használat:  bun desktop/keygen.mjs 10 1
   Az első szám: hány kulcs kell. A második: hanyadik sorszámtól kezdje (alap: 1).
   A sorszámot írd fel, hogy tudd, melyik kulcs hova ment. */
import { makeKey } from '../lib/license.mjs';

const count = Math.max(1, Number(process.argv[2]) || 1);
const start = Math.max(1, Number(process.argv[3]) || 1);

for (let i = 0; i < count; i += 1) {
  const serial = start + i;
  process.stdout.write(String(serial).padStart(3, ' ') + '.  ' + makeKey(serial) + '\n');
}
