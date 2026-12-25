import { globSync, readFileSync } from 'node:fs';

import { expect, it } from 'vitest';

const srcFolder = new URL('../', import.meta.url);
const sources = globSync('**/*.{css,ts,tsx}', {
  cwd: srcFolder,
  exclude: ['**/*.test.*'],
}).map((file) => ({
  file,
  text: readFileSync(new URL(file, srcFolder), 'utf8'),
}));
const theme = readFileSync(new URL('./theme.css', import.meta.url), 'utf8');
const everySource = sources.map(({ text }) => text).join('\n');

const paletteStep = /--(?:navy|blue|green|red)-\d+/;
const paletteDeclaration = new RegExp(`^\\s*${paletteStep.source}:`);
const rawColor =
  /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(|(?<![-\w])(?:white|black)(?![-\w])/i;

function readDeclarations(css: string) {
  return [...css.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(
    ([, name, value]) => ({ name, value })
  );
}

function readThemeBlock(selector: string) {
  return theme
    .split('}')
    .filter((block) => block.includes(`${selector} {`))
    .flatMap(readDeclarations);
}

it('defines every color name in both themes', () => {
  const declared = readDeclarations(everySource).map(({ name }) => name);
  const used = [...everySource.matchAll(/var\((--[\w-]+)/g)].map(
    ([, name]) => name
  );
  expect(used).not.toHaveLength(0);
  expect(used.filter((name) => !declared.includes(name))).toEqual([]);

  const root = readThemeBlock(':root');
  const rootNames = root.map(({ name }) => name);
  const darkColors = root
    .filter(({ value }) => paletteStep.test(value))
    .map(({ name }) => name);
  const lightNames = readThemeBlock("[data-theme='light']").map(
    ({ name }) => name
  );
  expect(darkColors).not.toHaveLength(0);
  expect(darkColors.filter((name) => !lightNames.includes(name))).toEqual([]);
  expect(lightNames.filter((name) => !rootNames.includes(name))).toEqual([]);
});

it('keeps raw colors in the palette and palette steps in the theme', () => {
  const misplacedColors = sources.flatMap(({ file, text }) =>
    text
      .split('\n')
      .filter((line) =>
        file === 'styles/theme.css'
          ? rawColor.test(line) && !paletteDeclaration.test(line)
          : rawColor.test(line) || paletteStep.test(line)
      )
      .map((line) => `${file}: ${line.trim()}`)
  );
  expect(misplacedColors).toEqual([]);
});
