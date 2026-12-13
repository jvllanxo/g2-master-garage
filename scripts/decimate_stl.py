"""Reduce an STL to a target triangle count for the 3D viewer.

Usage (Windows):
    py -m pip install trimesh fast_simplification numpy
    py scripts\\decimate_stl.py input.stl public\\models\\g2-master.stl 200000
"""

import sys

import fast_simplification
import numpy as np
import trimesh


def main() -> None:
    if len(sys.argv) != 4:
        sys.exit("usage: decimate_stl.py <input.stl> <output.stl> <target_triangles>")
    src, dst, target = sys.argv[1], sys.argv[2], float(sys.argv[3])
    mesh = trimesh.load(src, force="mesh")
    reduction = max(0.0, 1 - target / len(mesh.faces))
    verts, faces = fast_simplification.simplify(
        mesh.vertices.astype(np.float32),
        mesh.faces.astype(np.int32),
        target_reduction=reduction,
    )
    trimesh.Trimesh(verts, faces, process=False).export(dst)
    print(f"faces {len(faces)}  verts {len(verts)}")


if __name__ == "__main__":
    main()
