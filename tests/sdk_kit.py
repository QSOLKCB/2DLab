"""Prove the built kit runs in a clean directory, with only its public imports."""
from hashlib import sha256
import json
import re
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
version = "1.0.0"
with ZipFile(ROOT / f"build/2DLab-SDK-{version}.zip") as kit, TemporaryDirectory() as tmp:
    assert kit.testzip() is None
    names = set(kit.namelist()) - {"SHA256SUMS"}
    assert {"LICENSE", "NOTICE", "docs/SDK.md", "sdk/v1/index.mjs", "examples/inspect.mjs"} <= names
    assert kit.read("index.html") == (ROOT / "build/2DLab-SDK-Examples.html").read_bytes()
    expected = "".join(f"{sha256(kit.read(k)).hexdigest()}  {k}\n" for k in sorted(names))
    assert expected == kit.read("SHA256SUMS").decode()
    kit.extractall(tmp)

    def run(*args, success=True):
        result = subprocess.run(["bun", *args], cwd=tmp, text=True, capture_output=True)
        assert result.returncode == (0 if success else 1), result.stderr
        return json.loads(result.stdout if success else result.stderr)

    # Run in separate processes so the extracted client cannot resolve checkout imports.
    surface = """
      import * as sdk from './sdk/v1/index.mjs'
      function describe(module, root=true) {
        return Object.fromEntries(Object.entries(module).map(([key,v])=>[
          key,root&&typeof v==="object"?describe(v,false):typeof v]))
      }
      console.log(JSON.stringify(describe(sdk)))
    """
    assert run("-e", surface) == json.loads(subprocess.check_output(["bun", "-e", surface], cwd=ROOT))

    # The ZIP contains no src/ or vendor/. A missing dependency breaks this client.
    assert run("-e", """
      import {graphics,renderer} from './sdk/v1/index.mjs'
      const data=renderer.plan(graphics.pierMap(),64,16,16,64)
      console.log(JSON.stringify([data.instances.byteLength,data.batches.at(-1)]))
    """) == [2304, {"offset": 1920, "count": 64}]
    assert run("-e", """
      import {ai} from './sdk/v1/index.mjs'
      const routes=ai.convoy([[2],[2],[3,4],[],[]],[0,1],[3,4])
      const first=ai.plan(ai.battle()).lines[0].orders[0]
      console.log(JSON.stringify([routes.duration,routes.conflicts,first.to]))
    """) == [3, 1, 83]
    assert run("-e", """
      import {sound,replay} from './sdk/v1/index.mjs'
      const cues=sound.events(replay.record('platformer',[{a:true}]))
      console.log(JSON.stringify([cues[0], sound.wav(cues).length]))
    """) == [{"at": 0, "kind": "jump", "x": 58, "y": 205}, 14444]
    mix = run("-e", """
      import {effects} from './sdk/v1/index.mjs'
      const settings={...effects.defaults,weather:'rain',smash:true,ripples:true}
      console.log(JSON.stringify({format:effects.format,frame:124,settings}))
    """)
    Path(tmp, "mix.json").write_text(json.dumps(mix))
    sample = run("examples/inspect.mjs", "mix.json")
    assert sample["kind"] == "effects" and sample["drops"] == 112 and sample["fragments"] == 16
    island = run("-e", """
      import {world} from './sdk/v1/index.mjs'
      console.log(JSON.stringify(world.generate({seed:42,sea:48,forest:40})))
    """)
    Path(tmp, "island.json").write_text(json.dumps(island))
    report = run("examples/inspect.mjs", "island.json")
    assert report["kind"] == "world" and report["ok"] and report["steps"] == 20
    assert run("-e", """
      import {director,readProject} from './sdk/v1/index.mjs'
      const run=director.compile(readProject(JSON.stringify({format:director.format,upper:3,lower:4,bend:1,
        nodes:[{x:7,y:0,next:0,hold:1,blend:0,ease:'linear'}]})).data)
      console.log(JSON.stringify(run.sample(100).tip))
    """) == {"x": 7, "y": 0}
    Path(tmp, "motion.json").write_text(json.dumps({
        "format": "qsol.2dlab.director.v1", "upper": 62, "lower": 48, "bend": -1,
        "nodes": [{"x": 0, "y": 10, "hold": 5, "blend": 6, "ease": "smooth", "next": 0}]}))
    assert run("examples/inspect.mjs", "motion.json")["period"] == 11
    assert run("-e", """
      import {physics} from './sdk/v1/index.mjs'
      const sim=physics.create({restitution:.8,bodies:[
        {x:210,y:88,radius:14,vx:240},{x:350,y:88,radius:14}]})
      console.log(JSON.stringify(sim.seek(28).bodies.map(b=>b.vx)))
    """) == [24, 216]
    Path(tmp, "field.json").write_text(json.dumps({
        "format": "qsol.2dlab.field.v2", "raids": True,
        "orders": [{"tick": 1, "ids": [0, 1, 2, 3, 4], "to": 178, "shape": "line"}]}))
    convoy = run("examples/inspect.mjs", "field.json")
    assert convoy["flow"]["stock"] == 10 and convoy["individual"]["stock"] == 9
    assert run("-e", """
      import {replay,readProject,scenes} from "./sdk/v1/index.mjs"
      import {example,trace} from "./examples/sdk/trace.mjs"
      const raw=replay.serialize(example("platformer"))
      await Bun.write("run.json",raw)
      const out=scenes.ids.map(id=>{
        const p=readProject(replay.serialize(example(id))).data
        const {run}=trace(p),end=run.seek(run.length)
        run.seek(0)
        return Bun.deepEquals(replay.player(run.branch(p.inputs)).seek(run.length),end)
      })
      console.log(JSON.stringify(out))
    """) == [True] * 6
    result = run("examples/inspect.mjs", "run.json")
    assert result["ticks"] == 447 and result["result"] == "Relay reached"
    Path(tmp, "broken.json").write_text('{"format":"qsol.2dlab.replay.v1"}')
    assert "error" in run("examples/inspect.mjs", "broken.json", success=False)
    assert run("-e", """
      import {intelligence} from "./sdk/v1/index.mjs"
      const p=intelligence.assignSlots([[1],[]],[0,1],[1,0])
      console.log(JSON.stringify([p.cost,p.slots,p.distances[0][0]]))
    """) == [0, [1, 0], 1]
    assert run("-e", """
      import {lighting} from "./sdk/v1/index.mjs"
      const frame=lighting.surface(1,new Uint8Array([255,255,255,255]))
      const light=lighting.radiance.render({frame,x:20,y:20,scale:4})
      console.log(JSON.stringify([light.emitters,light.distance[0],light.field.length]))
    """) == [1, 10, 36864]
    assert run("-e", """
      import {terrain as t} from "./sdk/v1/index.mjs"
      const map=t.starter(),a=t.navigation(map),b=t.navigation(t.fill(map,8,6,"#"))
      console.log(JSON.stringify([a.steps,t.edges(map,8,6).links,t.compareReach(a,b).lost.length]))
    """) == [15, 10, 48]
    assert run("-e", """
      import {particles} from "./sdk/v1/index.mjs"
      const spray=particles.create({effect:"spray"})
      spray.sample(4095)
      const {live,droppedTotal}=spray.sample(124)
      console.log(JSON.stringify([live,droppedTotal]))
    """) == [128, 156]
    assert run("examples/inspect.mjs")["name"] == "Relay Courier"
    info = run("-e", """
      import {VERSION,turntable,patterns,scenes} from './sdk/v1/index.mjs'
      const baked=turntable.bake(turntable.model('Kestrel VTOL'),{count:16})
      await Bun.write('atlas.json',JSON.stringify(turntable.atlas(baked).metadata))
      await Bun.write('route.json',JSON.stringify(patterns.starter('Helix')))
      console.log(JSON.stringify([VERSION,scenes.create('shooter').step({fire:true}).tick]))
    """)
    assert info == [version, 1]
    assert run("-e", """
      import {actions,collision,sprites} from './sdk/v1/index.mjs'
      const p=actions.starter(),f=p.moves[0].frames
      f[4].hit=[5,-33,6,12]
      f[5].hit=f[6].hit=[53,-33,6,12]
      const {first,swept}=actions.compareCollisions(p)
      const frame=sprites.atlas(sprites.sample('courier')).metadata.frames[0]
      console.log(JSON.stringify([first,swept.log.at(-1).pair[0].damage,
        collision.maskContact(frame,0,0,frame,0,0).count>0]))
    """) == [6, 32, True]
    assert run("-e", """
      import {sprites,animationFrame} from './sdk/v1/index.mjs'
      const sprite=sprites.setDuration(sprites.setDuration(sprites.sample('courier'),0,217),3,41)
      const seq=sprites.sequence(sprite)
      const {metadata}=sprites.atlas(sprite,{columns:3,padding:2})
      console.log(JSON.stringify(seq.spans.every(s=>[s.first,s.last].every(t=>
        seq.sample(t).index===s.index && animationFrame(metadata,t*1000/60).index===s.index))))
    """) is True
    assert run("-e", """
      import {relay,sprites} from "./sdk/v1/index.mjs"
      const row=relay.replay([{dx:0,a:true,grace:0,buffer:0}])[0]
      console.log(JSON.stringify([row.accepted,sprites.timing(sprites.sample("courier")).inspect(0).elapsed]))
    """) == ["ground", 0]
    assert run("examples/inspect.mjs", "atlas.json")["frames"] == 16
    assert run("examples/inspect.mjs", "route.json")["ticks"] == 600
    assert "error" in run("examples/inspect.mjs", "NOTICE", success=False)
    batch = run("examples/inspect.mjs", "--at", "750", "run.json", "field.json", "motion.json", "island.json")
    assert [t["position"] for t in batch["tracks"]] == [15, 1, 10, 0]
    assert batch["tracks"][1]["data"]["flow"]["tick"] == 1
    assert "error" in run("examples/inspect.mjs", "--at", "-1", "run.json", success=False)
    assert "error" in run("examples/inspect.mjs", "--at", "1", "motion.json", "broken.json", success=False)
    examples = re.findall(r"```js\n(.*?)```", kit.read("docs/SDK.md").decode(), re.S)
    assert len(examples) == 12
    for source in examples:
        subprocess.run(["bun", "-e", source], cwd=tmp, check=True, stdout=subprocess.DEVNULL)
    subprocess.run(["bun", ROOT / "tests/kit_parity.mjs", Path(tmp, "sdk/v1/index.mjs")],
                   cwd=tmp, check=True)
    print(f"Verified {len(names)} kit files, headless consumer and local inspector.")
