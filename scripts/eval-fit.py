"""Check the STL orientation solver and exported meshes independently.

Optional dependencies: NumPy, SciPy and trimesh. No user files required.
"""
import io
import json
import subprocess
import base64
from pathlib import Path
import numpy as np
from scipy.optimize import minimize_scalar
from scipy.spatial import ConvexHull
import trimesh

ROOT = Path(__file__).resolve().parents[1]
NODE = """
const S=require('./docs/fit/stl.js'),M=require('./docs/fit/mesh.js'),P=require('./docs/fit/pose.js'),E=require('./docs/fit/examples.js');
const cases=JSON.parse(require('fs').readFileSync(0,'utf8'));
const rows=cases.map(({pts,up,bed})=>{
 const mesh={vertices:Float64Array.from(pts.flat())};
 mesh.box=S.bounds(mesh.vertices);
 const p=P.project(mesh,up);
 const angle=P.best(p,bed);
 const v=P.pose(p,bed,1,angle);
 return [angle,v.span,v.fits];
});
const demos=[];
for(const source of [E.comb(),E.open()]){
 const m=M.index(source),bed={w:220,d:220,h:240,g:5};
 const p=P.project(m,[0,0,1]),v=P.pose(p,bed,1,P.best(p,bed));
 const raw=P.save(v);
 const after=M.index(S.parse(raw).data);
 demos.push({triangles:m.n,span:v.span,angle:v.angle,stats:after.stats,raw:Buffer.from(raw).toString('base64')});
}
process.stdout.write(JSON.stringify({rows,demos}));
"""


def evaluate(pts, up, bed, record):
    # Measure every projected point at each angle. This reference uses a
    # dense angular scan and local minimization, not a support-event list.
    z = np.array(up, dtype=float)
    z /= np.linalg.norm(z)
    x = np.cross([0., 1., 0.] if abs(z[1]) < .99 else [0., 0., 1.], z)
    x /= np.linalg.norm(x)
    y = np.cross(z, x)
    xyz = np.asarray(pts) @ np.column_stack([x, y, z])
    xy = xyz[ConvexHull(xyz[:, :2]).vertices, :2]
    height = np.ptp(xyz[:, 2])
    available = np.array([bed["w"]-2*bed["g"], bed["d"]-2*bed["g"]])

    def dims(t):
        c, s = np.cos(t), np.sin(t)
        return np.ptp(xy @ np.array([[c, s], [-s, c]]), axis=0)

    def objective(t):
        return np.max(dims(t)/available)

    step = np.pi / 1440
    grid = np.arange(1440)*step
    c, s = np.cos(grid), np.sin(grid)
    w = np.ptp(xy @ np.stack([c, -s]), axis=0)
    d = np.ptp(xy @ np.stack([s, c]), axis=0)
    cost = np.maximum(w/available[0], d/available[1])
    minima = np.flatnonzero((cost <= np.roll(cost, 1)) & (cost <= np.roll(cost, -1)))
    candidate = float(np.min(cost))
    for i in minima:
        local = minimize_scalar(objective, bounds=(grid[i]-step, grid[i]+step),
                                method="bounded", options={"xatol": 1e-13})
        candidate = min(candidate, local.fun)
    angle, span, fits = record
    found = objective(np.deg2rad(angle))
    actual = np.r_[dims(np.deg2rad(angle)), height]
    np.testing.assert_allclose(span, actual, rtol=1e-8, atol=1e-8)
    if fits != bool(np.all(actual <= np.r_[available, bed["h"]]+1e-7)):
        raise AssertionError("fit flag disagrees with dimensions")
    if found > candidate + 1e-8:
        raise AssertionError((candidate, found, angle))
    return abs(float(found-candidate))


def main():
    rng = np.random.default_rng(91705)
    cases = []
    for i in range(500):
        pts = rng.normal(size=(int(rng.integers(5, 170)), 3)) * rng.uniform(2, 88, size=3)
        bed = dict(w=float(rng.uniform(100, 420)), d=float(rng.uniform(100, 430)),
                   h=float(rng.uniform(80, 450)), g=int(rng.integers(0, 13)))
        up = rng.normal(size=3).tolist() if i % 2 else [0, 0, 1]
        cases.append(dict(pts=pts.tolist(), up=up, bed=bed))
    response = json.loads(subprocess.check_output(
        ["node", "-e", NODE], cwd=ROOT, input=json.dumps(cases).encode()))
    if len(response["rows"]) != len(cases):
        raise ValueError("Incomplete solver output")
    errors = [evaluate(**row, record=value) for row, value in zip(cases, response["rows"])]
    print("Point sets", len(cases), "fit", sum(v[2] for v in response["rows"]),
          "max absolute difference in occupancy ratio", max(errors))
    for i, record in enumerate(response["demos"]):
        mesh = trimesh.load_mesh(io.BytesIO(base64.b64decode(record["raw"])), file_type="stl")
        st = record["stats"]
        if len(mesh.faces) != record["triangles"] or mesh.is_watertight != (i == 0):
            raise AssertionError("face count or edge structure")
        np.testing.assert_allclose(mesh.extents, record["span"], rtol=1e-6)
        np.testing.assert_allclose(mesh.bounds[0, 2], 0, atol=1e-6)
        np.testing.assert_allclose(mesh.area, st["area"], rtol=1e-7)
        if i == 0:
            np.testing.assert_allclose(mesh.volume, st["volume"], rtol=1e-7)
        edges = np.bincount(mesh.edges_unique_inverse)
        if int(np.sum(edges == 1)) != st["boundary"]:
            raise AssertionError("boundary edges")
        print("Demo", i+1, "faces", len(mesh.faces), "angle", record["angle"],
              "dimensions", mesh.extents, "boundary", st["boundary"])


if __name__ == "__main__":
    main()
