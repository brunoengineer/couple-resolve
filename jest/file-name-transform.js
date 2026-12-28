// Loads sound files as { testUri: 'win.wav' } in Jest, so tests can tell which sound played.
const path = require('path');
module.exports = {
  process(_source, filename) {
    return { code: `module.exports = { testUri: ${JSON.stringify(path.basename(filename))} };` };
  },
};
