/** Wires the three forms (convert, rounding, arithmetic) and the tabs to the logic modules. */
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

  /** Feature 1: convert the typed number and show the fields, binary, hex and steps (or the error). */
  function onConvert() {
    const result = Decimal64.convertDecimal($('convert-input').value, $('convert-mode').value);
    ui.showErrors(errorsOf('convert'), result.error ? [result.error] : []);

    if (result.error) {
      // clear the previous answer so it is not mistaken for this input's result
      $('convert-fields').replaceChildren();
      $('convert-binary').textContent = '–';
      $('convert-hex').textContent = '–';
      ui.renderSteps($('convert-steps'), []);
      return;
    }
    ui.renderFields($('convert-fields'), result.encoding);
    $('convert-binary').textContent = result.encoding.binary;
    $('convert-hex').textContent = '0x' + result.encoding.hex;
    ui.renderSteps($('convert-steps'), result.steps);
  }

  /** Feature 2. Use Rounding.roundNumberText with the input, base and digit count. */
    function onRound() {
        const text = $('rounding-input').value;
        const base = $('rounding-base').value;
        const digits = Number($('rounding-digits').value);

        const result = Rounding.roundNumberText(text, base, digits);
        ui.showErrors(errorsOf('rounding'), result.error ? [result.error] : []);

        if (result.error) {
            $('rounding-results').replaceChildren();
            return;
        }
        ui.renderRoundingResults($('rounding-results'), result);
    }

  /**
   * Feature 3. Read each operand as decimal (Decimal64.parseDecimal + normalize) or IEEE hex
   * (Decimal64.decodeDecimal64), run Arithmetic.subtract or Arithmetic.divide, then show the steps
   * and the result in decimal, binary and hex.
   */
  function onCalculate() {
    const mode = $('arithmetic-mode').value;
    const steps = [];
    const errors = [];
    const operands = [];

    for (const [name, inputId, formatId] of [['A', 'operand-a', 'operand-a-format'], ['B', 'operand-b', 'operand-b-format']]) {
      const text = $(inputId).value;
      if ($(formatId).value === 'hex') {
        const decoded = Decimal64.decodeDecimal64(text);
        if (decoded.error) errors.push(`Operand ${name}: ${decoded.error}`);
        else {
          operands.push(decoded.value);
          steps.push(`Operand ${name}: hex ${text.trim()} decodes to ${Decimal64.formatValue(decoded.value)}.`);
        }
      } else {
        const parsed = Decimal64.parseDecimal(text);
        if (parsed.error) errors.push(`Operand ${name}: ${parsed.error}`);
        else {
          const own = [];
          operands.push(Decimal64.normalize(parsed.value, mode, own));
          steps.push(`Operand ${name}: ${text.trim()} as Decimal64 is ${Decimal64.formatValue(operands[operands.length - 1])}.`);
          own.forEach((line) => steps.push(`Operand ${name}: ${line}`));
        }
      }
    }

    ui.showErrors(errorsOf('arithmetic'), errors);
    if (errors.length) {
      // clear the previous answer so it is not mistaken for this input's result
      ui.renderSteps($('arithmetic-steps'), []);
      ['result-decimal', 'result-binary', 'result-hex'].forEach((id) => { $(id).textContent = '–'; });
      return;
    }

    const operate = $('operation').value === 'divide' ? Arithmetic.divide : Arithmetic.subtract;
    const { steps: operationSteps, result } = operate(operands[0], operands[1], { mode });
    ui.renderSteps($('arithmetic-steps'), [...steps, ...operationSteps]);

    const encoding = Decimal64.encodeDecimal64(result);
    $('result-decimal').textContent = Decimal64.formatValue(result);
    $('result-binary').textContent = encoding.binary;
    $('result-hex').textContent = '0x' + encoding.hex;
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
