const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { test } = require("node:test");
const ts = require("typescript");

function load(file, dependencies = {}) {
  const filename = join(__dirname, "../src", file);
  const source = ts.transpile(readFileSync(filename, "utf8"), {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    esModuleInterop: true,
  });
  const mod = { exports: {} };
  new Function("require", "module", "exports", source)(
    (name) => dependencies[name] ?? require(name),
    mod,
    mod.exports
  );
  return mod.exports;
}

const currency = load("lib/currency.ts");

test("defaults to GBP and formats all supported regional currencies", () => {
  assert.equal(currency.DEFAULT_CURRENCY, "GBP");
  assert.equal(currency.normalizeCurrency(undefined), "GBP");
  assert.equal(currency.normalizeCurrency("unknown"), "GBP");
  assert.equal(currency.formatMoney(450, undefined), "£450");
  assert.equal(currency.formatMoney(450, "EUR"), "€450");
  assert.equal(currency.formatMoney(450, "AUD"), "$450");
  assert.equal(currency.formatMoney(450, "CAD"), "$450");
  assert.equal(currency.formatMoney(450, "USD"), "$450");
  assert.equal(currency.formatMoney(450, "INR"), "₹450");
});

test("exposes regional payment methods and WhatsApp dial codes", () => {
  assert.deepEqual(currency.getClinicPaymentMethods("GBP"), ["Card", "Bank Transfer", "Cash", "Insurance"]);
  assert.equal(currency.getDefaultPaymentMethod("GBP"), "Card");
  assert.deepEqual(currency.getClinicPaymentMethods("INR"), ["UPI", "Card", "Bank Transfer", "Cash"]);
  assert.equal(currency.getDefaultPaymentMethod("INR"), "UPI");

  assert.equal(currency.formatWhatsAppRecipient("07700 900123", "GBP"), "447700900123");
  assert.equal(currency.formatWhatsAppRecipient("087 123 4567", "EUR"), "353871234567");
  assert.equal(currency.formatWhatsAppRecipient("0412 345 678", "AUD"), "61412345678");
  assert.equal(currency.formatWhatsAppRecipient("+1 416 555 0199", "CAD"), "14165550199");
  assert.equal(currency.formatWhatsAppRecipient("9820011223", "INR"), "919820011223");
});
