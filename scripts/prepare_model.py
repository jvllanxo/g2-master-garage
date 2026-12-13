"""Turn the raw G2 Master STL into the compact mesh the 3D viewer loads.

Steps: merge duplicate vertices, light Taubin smoothing (removes the lumpy
"scan" noise without shrinking the parts), reduce to the target triangle
count, write an indexed binary file (much smaller than STL).

Output format (little endian):
    char[4] "G2M1", uint32 vertex_count, uint32 triangle_count,
    float32[vertex_count * 3] positions (same axes/units as the input),
    uint32[triangle_count * 3] indices

Usage (Windows):
    py -m pip install trimesh fast_simplification numpy scipy
    py scripts\\prepare_model.py input.stl public\\models\\g2-master.bin 400000 6
"""

import struct
import sys

import fast_simplification
import numpy as np
import trimesh


def main() -> None:
    if len(sys.argv) != 5:
        sys.exit("usage: prepare_model.py <input.stl> <output.bin> <triangles> <smooth_iterations>")
    src, dst = sys.argv[1], sys.argv[2]
    target, iterations = int(sys.argv[3]), int(sys.argv[4])

    mesh = trimesh.load(src, force="mesh")
    mesh.merge_vertices()
    if iterations > 0:
        trimesh.smoothing.filter_taubin(mesh, lamb=0.5, nu=0.53, iterations=iterations)

    reduction = max(0.0, 1 - target / len(mesh.faces))
    verts, faces = fast_simplification.simplify(
        mesh.vertices.astype(np.float32),
        mesh.faces.astype(np.int32),
        target_reduction=reduction,
    )
    verts = np.ascontiguousarray(verts, dtype="<f4")
    faces = np.ascontiguousarray(faces, dtype="<u4")
    with open(dst, "wb") as out:
        out.write(b"G2M1")
        out.write(struct.pack("<II", len(verts), len(faces)))
        out.write(verts.tobytes())
        out.write(faces.tobytes())
    print(f"vertices {len(verts)}  triangles {len(faces)}")


if __name__ == "__main__":
    main()
