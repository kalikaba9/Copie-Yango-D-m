// Code d'accès bêta : protège un serveur en ligne qui tourne en mode test (sans SMS).
process.env.AUTH_MODE = 'dev';
process.env.BETA_ACCESS_CODE = '482913';

const { phoneFromToken } = require('../src/auth');

test('le bon code ouvre la session', async () => {
  await expect(phoneFromToken('dev:+221771234567:482913')).resolves.toBe('+221771234567');
});

test('sans code ou avec un mauvais code : refusé', async () => {
  await expect(phoneFromToken('dev:+221771234567')).rejects.toMatchObject({ status: 401 });
  await expect(phoneFromToken('dev:+221771234567:000000')).rejects.toMatchObject({ status: 401 });
  await expect(phoneFromToken('dev:pas-un-numero:482913')).rejects.toMatchObject({ status: 401 });
});

test('en production, le mode test exige un code d’accès', () => {
  const load = (env) => {
    const saved = { ...process.env };
    Object.assign(process.env, env);
    try {
      jest.isolateModules(() => require('../src/config'));
    } finally {
      process.env = saved;
    }
  };
  expect(() => load({ NODE_ENV: 'production', AUTH_MODE: 'dev', BETA_ACCESS_CODE: '' })).toThrow(/BETA_ACCESS_CODE/);
  expect(() => load({ NODE_ENV: 'production', AUTH_MODE: 'dev', BETA_ACCESS_CODE: '171717' })).not.toThrow();
});
