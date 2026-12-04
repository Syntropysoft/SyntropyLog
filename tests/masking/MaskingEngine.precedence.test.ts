/**
 * FILE: tests/masking/MaskingEngine.precedence.test.ts
 * DESCRIPTION: Which rule decides a field — custom rules before the defaults — and the
 * camelCase twins of the default terms, checked in the JS engine and in the native addon
 * fed from the same rule list.
 */

import { createRequire } from 'node:module';
import { describe, it, expect } from 'vitest';
import {
  MaskingEngine,
  MaskingStrategy,
} from '../../src/masking/MaskingEngine';
import { SerializationManager } from '../../src/serialization/SerializationManager';

const process = (engine: MaskingEngine, meta: Record<string, unknown>) =>
  engine.process(meta) as Record<string, unknown>;

const PHONE = '1155554444';

/** A custom rule that claims a field the defaults also match. */
const customPhoneRule = {
  pattern: /phone/i,
  strategy: MaskingStrategy.PASSWORD,
};

/** Names whose snake_case form the defaults always matched; their camelCase twin must too. */
const CAMEL_TWINS: Record<string, string> = {
  socialSecurity: '123456789',
  SocialSecurityNumber: '123456789',
  securityNumber: '123456789',
  mobileNumber: PHONE,
  MobileNumber: PHONE,
  paymentNumber: '4111111111111234',
  connectionString: 'Server=db;Password=hunter2',
  ConnectionString: 'Server=db;Password=hunter2',
  walletLocation: '/secure/wallet',
};

describe('MaskingEngine — custom rules decide their field', () => {
  it('a custom rule overrides the default rule for the same field', () => {
    const engine = new MaskingEngine({ rules: [customPhoneRule] });
    expect(process(engine, { phone: PHONE }).phone).toBe('[REDACTED]');
  });

  it('a custom rule added with addRule() also overrides the defaults', () => {
    const engine = new MaskingEngine();
    engine.addRule({ pattern: /email/i, strategy: MaskingStrategy.PASSWORD });
    expect(process(engine, { email: 'ana@example.com' }).email).toBe(
      '[REDACTED]'
    );
  });

  it('custom rules keep their declared order among themselves', () => {
    const engine = new MaskingEngine({
      rules: [
        { pattern: /phone/i, strategy: MaskingStrategy.PASSWORD },
        { pattern: /phone/i, strategy: MaskingStrategy.PHONE },
      ],
    });
    expect(process(engine, { phone: PHONE }).phone).toBe('[REDACTED]');
  });

  it('without custom rules the defaults mask as before', () => {
    const engine = new MaskingEngine();
    expect(process(engine, { phone: PHONE }).phone).toBe('******4444');
  });

  it('getNativeRules() exports the custom rules first', () => {
    const engine = new MaskingEngine({ rules: [customPhoneRule] });
    const rules = engine.getNativeRules()!;
    expect(rules[0].pattern).toBe('phone');
    expect(rules[0].spec).toEqual({ redact: true });
  });
});

describe('MaskingEngine — default rules match the camelCase twins', () => {
  const engine = new MaskingEngine();

  for (const [key, value] of Object.entries(CAMEL_TWINS)) {
    it(`masks ${key}`, () => {
      expect(process(engine, { [key]: value })[key]).not.toBe(value);
    });
  }

  it('leaves business fields in clear', () => {
    const out = process(engine, { codigo: 'A-1', sku: 'S-9', cliente: 'Ana' });
    expect(out).toEqual({ codigo: 'A-1', sku: 'S-9', cliente: 'Ana' });
  });
});

/** The locally built addon, or null when this machine has none (CI's benchmark job covers it). */
function loadLocalAddon(): Record<string, any> | null {
  try {
    return createRequire(import.meta.url)('../../syntropylog-native/index.js');
  } catch {
    return null;
  }
}

const addon = loadLocalAddon();

describe.skipIf(!addon)(
  'native addon — same decisions from the same rule list',
  () => {
    const engine = new MaskingEngine({ rules: [customPhoneRule] });
    const manager = new SerializationManager({
      maskingRules: engine.getNativeRules(),
    });
    const configured = addon?.configureNative(
      (manager as any).buildNativeConfigJson()
    );

    const nativeMask = (meta: Record<string, unknown>) =>
      JSON.parse(
        addon!.fastSerializeFromJson(
          'info',
          'm',
          0,
          'svc',
          JSON.stringify(meta)
        )
      );

    it('accepts the rule set', () => {
      expect(configured).toBe(true);
    });

    it('a custom rule overrides the default rule for the same field', () => {
      expect(nativeMask({ phone: PHONE }).phone).toBe('[REDACTED]');
    });

    for (const [key, value] of Object.entries(CAMEL_TWINS)) {
      it(`masks ${key} like the JS engine`, () => {
        expect(nativeMask({ [key]: value })[key]).toBe(
          process(engine, { [key]: value })[key]
        );
      });
    }
  }
);
