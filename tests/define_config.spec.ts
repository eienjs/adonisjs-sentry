import { test } from '@japa/runner';
import { defineConfig } from '../src/define_config.js';

test.group('defineConfig', () => {
  test('returns the config when valid', ({ assert }) => {
    const config = { enabled: true, environment: 'production', dsn: 'https://a@b.io/1' };
    assert.deepEqual(defineConfig(config), config);
  });

  test('throws without environment', ({ assert }) => {
    assert.throws(() => defineConfig({ enabled: false, environment: '' }), /environment/);
  });

  test('throws when enabled without dsn', ({ assert }) => {
    assert.throws(() => defineConfig({ enabled: true, environment: 'production' }), /dsn/);
  });

  test('allows missing dsn when disabled', ({ assert }) => {
    assert.doesNotThrow(() => defineConfig({ enabled: false, environment: 'development' }));
  });
});
