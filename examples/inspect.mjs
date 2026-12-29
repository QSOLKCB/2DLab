// Bun supplies local file I/O. The same SDK powers the browser inspector.
import {VERSION,engine,sprites,MAX_ZIP_BYTES} from '../sdk/v1/index.mjs'

async function load(path) {
  const file=Bun.file(path)
  if(file.size>MAX_ZIP_BYTES) throw Error('File exceeds the size limit.')
  return file.bytes()
}

async function inspect(args) {
  if(args[0]==='--at') {
    const [,pulse,...paths]=args
    if(!/^\d+$/.test(pulse)||paths.length<1||paths.length>4)
      throw Error('Usage: bun examples/inspect.mjs --at PULSE FILE [FILE ...] (1–4 files)')
    const session=engine.compose(await Promise.all(paths.map(load)))
    return session.seek(Number(pulse))
  }
  if(args.length>1) throw Error('Use --at PULSE to inspect multiple projects.')
  const input=args.length?await load(args[0]):sprites.serialize(sprites.sample())
  return engine.open(input).summary()
}

try {
  console.log(JSON.stringify({sdk:VERSION,...await inspect(Bun.argv.slice(2))}))
} catch(error) {
  console.error(JSON.stringify({error:error.message}))
  process.exitCode=1
}
