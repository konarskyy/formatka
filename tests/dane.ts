import { test as base } from '@playwright/test';

/** Przykładowe korpusy skopiowane tak, jak kopiuje je Excel. */
export const LISTA = [
  'Opis\tDługość\tSzerokość\tIlość\tOklejanie\t\t\t\tCecha elementu',
  'Bok\t720\t505\t4\t1\t\t\t\tfrez na plecy',
  'Wieniec\t564\t505\t2\t1\t\t\t\t',
  'Półka\t564\t490\t2\t1\t\t\t\t',
  'Listwa\t564\t100\t4\t\t\t\t\t',
  'Front\t716\t296\t2\t1\t1\t1\t1\t',
  'Cokół\t600\t100\t1\tG\t\t\t\t',
].join('\n');

/** Testy nie łączą się z prawdziwą bazą zleceń. */
export const test = base.extend({
  context: async ({ context }, uzyj) => {
    await context.route(/dexie\.cloud/, (trasa) => trasa.abort());
    await uzyj(context);
  },
});
