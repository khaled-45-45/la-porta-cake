import { readServerEnv } from './env';

describe('readServerEnv', () => {
  it('reads the JSON files by default', () => {
    expect(readServerEnv({}, false)).toEqual({ dataSource: 'local' });
  });

  it('needs DATABASE_URL for the database under Node.js', () => {
    expect(() => readServerEnv({ DATA_SOURCE: 'db' }, false)).toThrow(/DATABASE_URL/);
    expect(readServerEnv({ DATA_SOURCE: 'db', DATABASE_URL: ' postgres://x ' }, false)).toEqual({
      dataSource: 'db',
      databaseUrl: 'postgres://x',
    });
  });

  it('takes the database from Hyperdrive on Cloudflare (decision 0025)', () => {
    expect(readServerEnv({ DATA_SOURCE: 'db' }, true)).toEqual({
      dataSource: 'db',
      databaseUrl: undefined,
    });
  });

  it('refuses an unknown data source', () => {
    expect(() => readServerEnv({ DATA_SOURCE: 'files' }, false)).toThrow(/Unknown DATA_SOURCE/);
  });
});
