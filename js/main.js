/**
 * Wires the three forms (convert, rounding, arithmetic) and the tabs to the logic modules.
 * Errors thrown by the logic (including "not implemented yet") are shown in the panel's error box.
 */
(function () {
  'use strict';

  const ui = Decimal64UI;
  const $ = (id) => document.getElementById(id);
  const errorsOf = (panelId) => $(panelId).querySelector('.errors');

  function showTab(panelId) {
    document.querySelectorAll('.tab').forEach((tab) => {
      const selected = tab.dataset.panel === panelId;
      tab.setAttribute('aria-selected', String(selected));
      $(tab.dataset.panel).hidden = !selected;
    });
  }

  /** Clears the panel's outputs, runs `handler`, and shows any thrown error. */
  function runPanel(panelId, clearOutputs, handler) {
    const errors = errorsOf(panelId);
    ui.showErrors(errors, []);
    clearOutputs();
    try {
      handler();
    } catch (err) {
      ui.showErrors(errors, [err instanceof Error ? err.message : String(err)]);
    }
  }

  const fail = (message) => { throw new Error(message); };

  function signedCoefficient(value) {
    return `${value.sign ? '-' : '+'}${value.coefficient.toString().padStart(Decimal64.PRECISION, '0')}`;
  }

  /** Explains an encoding built by Decimal64.encodeDecimal64; it only reads the fields, it does not encode. */
  function describeEncoding(value, encoding) {
    if (value.kind === 'nan') return [`NaN: combination field = ${encoding.combination}`];
    if (value.kind === 'infinity') {
      return [`${value.sign ? '-' : '+'}Infinity: sign = ${encoding.sign}, combination field = ${encoding.combination}`];
    }
    const digits = value.coefficient.toString().padStart(Decimal64.PRECISION, '0');
    const declets = digits.slice(1).match(/.{3}/g) || [];
    const exponentBits = encoding.combination.startsWith('11') && !encoding.combination.startsWith('1111')
      ? encoding.combination.slice(2, 4)
      : encoding.combination.slice(0, 2);
    return [
      `Normalize to 16 whole digits: ${signedCoefficient(value)} x 10^${value.exponent}`,
      `Sign bit: ${encoding.sign} (${value.sign ? 'negative' : 'positive'})`,
      `e' = e + ${Decimal64.BIAS} = ${value.exponent} + ${Decimal64.BIAS} = ${value.exponent + Decimal64.BIAS} = ${exponentBits} ${encoding.exponentContinuation}`,
      `MSD = ${digits[0]}, combination field = ${encoding.combination}`,
      `Exponent continuation = ${encoding.exponentContinuation}`,
      `Coefficient continuation (DPD of ${declets.join(' ')}) = ${ui.groupBits(encoding.coefficientContinuation, 10)}`,
    ];
  }

  function onConvert() {
    runPanel('convert', () => {
      ui.renderFields($('convert-fields'), null);
      $('convert-binary').textContent = '–';
      $('convert-hex').textContent = '–';
      ui.renderSteps($('convert-steps'), []);
    }, () => {
      const text = $('convert-input').value.trim();
      if (!text) fail('Enter a decimal number.');
      const { value, encoding, error } = Decimal64.convertDecimal(text);
      if (error) fail(error);
      ui.renderFields($('convert-fields'), encoding);
      $('convert-binary').textContent = encoding.binary;
      $('convert-hex').textContent = encoding.hex;
      ui.renderSteps($('convert-steps'), describeEncoding(value, encoding));
    });
  }

  function onRound() {
    runPanel('rounding', () => ui.renderRoundingResults($('rounding-results'), null), () => {
      const text = $('rounding-input').value.trim();
      const digits = Number($('rounding-digits').value);
      if (!text) fail('Enter a number.');
      if (!Number.isInteger(digits) || digits < 1) fail('Digits to keep must be a whole number of at least 1.');
      const results = Rounding.roundNumberText(text, $('rounding-base').value, digits);
      if (results.error) fail(results.error);
      ui.renderRoundingResults($('rounding-results'), results);
    });
  }

  function readOperand(name, mode) {
    const label = `Operand ${name.toUpperCase()}`;
    const text = $(`operand-${name}`).value.trim();
    if (!text) fail(`${label} is empty.`);
    if ($(`operand-${name}-format`).value === 'hex') {
      const { value, error } = Decimal64.decodeDecimal64(text);
      if (error) fail(`${label}: ${error}`);
      return value;
    }
    const { value, error } = Decimal64.parseDecimal(text);
    if (error) fail(`${label}: ${error}`);
    return Decimal64.normalize(value, mode);
  }

  function onCalculate() {
    runPanel('arithmetic', () => {
      ui.renderSteps($('arithmetic-steps'), []);
      ['result-decimal', 'result-binary', 'result-hex'].forEach((id) => { $(id).textContent = '–'; });
    }, () => {
      const mode = $('arithmetic-mode').value;
      const a = readOperand('a', mode);
      const b = readOperand('b', mode);
      const operation = $('operation').value === 'divide' ? Arithmetic.divide : Arithmetic.subtract;
      const { steps, result } = operation(a, b, { mode });
      ui.renderSteps($('arithmetic-steps'), steps);
      const encoding = Decimal64.encodeDecimal64(result);
      $('result-decimal').textContent = Decimal64.formatValue(result);
      $('result-binary').textContent = encoding.binary;
      $('result-hex').textContent = encoding.hex;
    });
  }

  function onSubmit(handler) {
    return (event) => {
      event.preventDefault();
      handler();
    };
  }

  document.querySelectorAll('.tab').forEach((tab) => tab.addEventListener('click', () => showTab(tab.dataset.panel)));
  document.querySelectorAll('.mode-select').forEach((select) => ui.fillModeSelect(select, Rounding.MODES));
  $('convert-form').addEventListener('submit', onSubmit(onConvert));
  $('rounding-form').addEventListener('submit', onSubmit(onRound));
  $('arithmetic-form').addEventListener('submit', onSubmit(onCalculate));
})();
