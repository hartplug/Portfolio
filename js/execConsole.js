// execConsole.js
// Simple wrapper that could invoke RequestEngine based on UI actions.
// Currently only provides a clear function.
export const ExecConsole = {
  clear() {
    const textarea = document.querySelector('#execConsole textarea');
    if (textarea) textarea.value = '';
  },
  init() {
    const textarea = document.querySelector('#execConsole textarea');
    if (textarea) textarea.value = 'Ready. Select a node to see actions.';
  },
  // Milestone 2: append one log line to the execution console.
  log(line) {
    const textarea = document.querySelector('#execConsole textarea');
    if (!textarea) return;
    textarea.value += (textarea.value && !textarea.value.endsWith('\n') ? '\n' : '') + line + '\n';
    textarea.scrollTop = textarea.scrollHeight; // keep the latest line visible
  }
};

