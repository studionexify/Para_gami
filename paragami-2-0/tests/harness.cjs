// Test harness: run Paragami engine + a script in a vm, like the lab's Worker does.
const vm = require('vm'), fs = require('fs'), crypto = require('crypto');
function wrap(engine, script, img = 'null') {
  return 'const __NUM=0,__NSZ=5,__FX=null,__IMG=' + img + ';\n' + engine +
    '\n;try{(()=>{\n' + script + '\n})();__done()}catch(e){postMessage({error:String(e&&e.message||e)})}';
}
function run(engine, script, img) {
  let out = null;
  const ctx = vm.createContext({ postMessage: m => { out = m; }, Math, console });
  vm.runInContext(wrap(engine, script, img), ctx, { timeout: 60000 });
  return out;
}
const hash = o => crypto.createHash('sha1').update(JSON.stringify(o)).digest('hex').slice(0, 12);
module.exports = { run, hash, wrap };
