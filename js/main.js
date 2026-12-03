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
    // TODO
  }

  /**
   * Feature 3. Read each operand as decimal (Decimal64.parseDecimal + normalize) or IEEE hex
   * (Decimal64.decodeDecimal64), run Arithmetic.subtract or Arithmetic.divide, then show the steps
   * and the result in decimal, binary and hex.
   */
  function onCalculate() {
    // TODO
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
