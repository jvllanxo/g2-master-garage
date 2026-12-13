"""Paint the 3D model with a side photo of the real scooter.

The STL has no colours. This script lines up a side photo (scooter facing left,
white background, left side visible) with the model and projects it onto the
surface like a slide projector, so logos, orange springs, reflectors, the brake
disc and the tail light come from the real scooter.

Steps:
1. Project the model sideways and fit its outline to the photo's outline
   (scale + offset, then a smooth local correction found by block matching).
2. For every vertex, decide if it is visible from the left side (depth buffer)
   and how much it faces the camera.
3. Left side: the sharp photo. Right side: the photo seen from behind would be
   mirrored, so a blurred copy is used only around the springs and swing arms
   (orange springs and reflectors), not on the wheels (the brake disc is only on
   the left) or where the logos are.
4. Optional top photo of the deck: projected straight down onto the deck plate.
5. Write G2M2: the G2M1 file plus, per vertex, float32 (u, v) into the side
   photo, float32 (u, v) into the top photo and uint8 (left, right, top)
   weights. Also write a texture atlas with three panels: sharp side photo,
   blurred side photo, top photo; alpha = scooter pixels only.

Usage (Windows):
    py -m pip install numpy scipy pillow
    py scripts\\bake_photo_colors.py public\\models\\g2-master.bin side-photo.webp public\\models\\g2-master.bin public\\models\\g2-master-photo.webp deck-top-photo.jpg
"""

import struct
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

LENGTH = 1.26  # official length in metres, same scaling as the app
SIZE = 1000  # working resolution (photo is resized to SIZE x SIZE)
FRONT_AXLE = (0.515, 0.115)  # app coordinates (see stlSegments.ts)
REAR_AXLE = (-0.49, 0.118)

# KuKirin logo on the deck side in the side photo (pixels, 1000 px photo). Must
# match LOGO_RECT in src/features/viewer/materials.tsx (as u, v = 1 - y/1000).
LOGO_RECT = (424, 586, 805, 826)  # x0, x1, y0, y1

# Deck plate in the top photo (pixels: left = front edge, right = rear edge,
# top = right side of the scooter) and on the model (metres, app coordinates).
TOP_PHOTO_PLATE = (62, 715, 322, 538)  # x0, x1, y0, y1 in the 867 px photo
MODEL_PLATE = (0.26, -0.295, 0.097, -0.097)  # x at x0, x at x1, z at y0, z at y1


def read_mesh(path):
    data = open(path, "rb").read()
    if data[:4] not in (b"G2M1", b"G2M2"):
        sys.exit("not a G2M1/G2M2 file")
    nv, nf = struct.unpack("<II", data[4:12])
    verts = np.frombuffer(data, "<f4", nv * 3, 12).reshape(-1, 3).astype(np.float64)
    faces = np.frombuffer(data, "<u4", nf * 3, 12 + nv * 12).reshape(-1, 3)
    return verts, faces


def to_app(v):
    """Same mapping as fitStlToScooter in stlSegments.ts."""
    mn, mx = v.min(0), v.max(0)
    s = LENGTH / (mx[1] - mn[1])
    cy, cx = (mn[1] + mx[1]) / 2, (mn[0] + mx[0]) / 2
    return np.stack([-(v[:, 1] - cy) * s, (v[:, 2] - mn[2]) * s, -(v[:, 0] - cx) * s], 1)


def vertex_normals(p, f):
    fn = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
    n = np.zeros_like(p)
    for k in range(3):
        np.add.at(n, f[:, k], fn)
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)


def project(points, params):
    ax, bx, ay, by = params
    return -points[:, 0] * ax + bx, -points[:, 1] * ay + by


def silhouette(samples, params):
    px, py = project(samples, params)
    px, py = px.astype(int), py.astype(int)
    ok = (px >= 0) & (px < SIZE) & (py >= 0) & (py < SIZE)
    m = np.zeros((SIZE, SIZE), bool)
    m[py[ok], px[ok]] = True
    return ndimage.binary_fill_holes(ndimage.binary_closing(m, iterations=2))


def iou(a, b):
    return (a & b).sum() / max((a | b).sum(), 1)


def fit_global(samples, photo_mask):
    ys, xs = np.nonzero(photo_mask)
    x0, x1 = samples[:, 0].min(), samples[:, 0].max()
    y0, y1 = samples[:, 1].min(), samples[:, 1].max()
    ax = (xs.max() - xs.min()) / (x1 - x0)
    ay = (ys.max() - ys.min()) / (y1 - y0)
    best = np.array([ax, xs.min() + ax * x1, ay, ys.max() + ay * y0])
    score = iou(silhouette(samples, best), photo_mask)
    for step in (8, 4, 2, 1, 0.5):
        improved = True
        while improved:
            improved = False
            for k in range(4):
                for sign in (-1, 1):
                    trial = best.copy()
                    trial[k] += sign * step * (5 if k in (0, 2) else 1)
                    s = iou(silhouette(samples, trial), photo_mask)
                    if s > score:
                        best, score, improved = trial, s, True
    print(f"global fit IoU {score:.3f}")
    return best


def fit_local(model_mask, photo_mask, block=90, stride=30, reach=28, sigma=35):
    """Smooth displacement field (dy, dx) that moves the model outline onto the photo."""
    m, p = model_mask.astype(float), photo_mask.astype(float)
    acc = np.zeros((3, SIZE, SIZE))
    h = block // 2
    for cy in range(h, SIZE - h, stride):
        for cx in range(h, SIZE - h, stride):
            blk = m[cy - h : cy + h, cx - h : cx + h]
            if not 0.05 < blk.mean() < 0.95:
                continue
            zero = -np.abs(blk - p[cy - h : cy + h, cx - h : cx + h]).mean()
            best, shift = -1.0, (0, 0)
            for dy in range(-reach, reach + 1, 2):
                for dx in range(-reach, reach + 1, 2):
                    y0, x0 = cy - h + dy, cx - h + dx
                    if y0 < 0 or x0 < 0 or y0 + block > SIZE or x0 + block > SIZE:
                        continue
                    v = -np.abs(blk - p[y0 : y0 + block, x0 : x0 + block]).mean()
                    if v > best:
                        best, shift = v, (dy, dx)
            w = max(best - zero, 0) + 0.002 if best > -0.08 else 0
            acc[:, cy, cx] += (w * shift[0], w * shift[1], w)
    weight = ndimage.gaussian_filter(acc[2], sigma) + 1e-9
    dy = ndimage.gaussian_filter(acc[0], sigma) / weight
    dx = ndimage.gaussian_filter(acc[1], sigma) / weight
    return dy, dx


def visible_from(points, params, side):
    """True where a vertex is the closest surface along z for viewers at side=-1 (left) or +1."""
    px, py = project(points, params)
    ix = np.clip(px.astype(int), 0, SIZE - 1)
    iy = np.clip(py.astype(int), 0, SIZE - 1)
    depth = -side * points[:, 2]  # smaller = closer to the viewer
    zbuf = np.full((SIZE, SIZE), np.inf)
    np.minimum.at(zbuf, (iy, ix), depth)
    zbuf = ndimage.minimum_filter(zbuf, size=3)
    return depth <= zbuf[iy, ix] + 0.006


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def main():
    if len(sys.argv) not in (5, 6):
        sys.exit(
            "usage: bake_photo_colors.py <model.bin> <side-photo> <out.bin> <out-atlas.webp> [top-photo]"
        )
    verts_raw, faces = read_mesh(sys.argv[1])
    pts = to_app(verts_raw)
    normals = vertex_normals(pts, faces)
    centres = pts[faces].mean(1)
    samples = np.concatenate([pts, centres])

    photo = Image.open(sys.argv[2]).convert("RGB").resize((SIZE, SIZE), Image.LANCZOS)
    rgb = np.asarray(photo).astype(np.float64)
    foreground = rgb.min(2) < 235
    photo_mask = ndimage.binary_fill_holes(foreground)

    params = fit_global(samples, photo_mask)
    model_mask = silhouette(samples, params)
    dy, dx = fit_local(model_mask, photo_mask)

    px, py = project(pts, params)
    ix = np.clip(px.astype(int), 0, SIZE - 1)
    iy = np.clip(py.astype(int), 0, SIZE - 1)
    sx, sy = px + dx[iy, ix], py + dy[iy, ix]

    left_w = visible_from(pts, params, -1) * smoothstep(0.15, 0.5, -normals[:, 2])
    right_w = visible_from(pts, params, 1) * smoothstep(0.15, 0.5, normals[:, 2])
    on_wheel = np.minimum(
        np.hypot(pts[:, 0] - FRONT_AXLE[0], pts[:, 1] - FRONT_AXLE[1]),
        np.hypot(pts[:, 0] - REAR_AXLE[0], pts[:, 1] - REAR_AXLE[1]),
    ) < 0.105
    # Mirrored text would be wrong and blurred text looks smeared, so the right side
    # only takes the photo around the springs and swing arms (reflectors), not on
    # the stem or the deck side where the logos are.
    near_axles = ((pts[:, 0] > 0.3) | (pts[:, 0] < -0.3)) & (pts[:, 1] < 0.4)
    right_seen = right_w.copy()
    right_w = right_w * (~on_wheel) * near_axles * 0.85
    # Exception: the KuKirin logo on the deck side. The viewer mirrors the photo
    # inside LOGO_RECT for the right side, so the text reads correctly there too.
    x0, x1, y0, y1 = LOGO_RECT
    in_logo = (px + dx[iy, ix] > x0 - 4) & (px + dx[iy, ix] < x1 + 4)
    in_logo &= (py + dy[iy, ix] > y0 - 3) & (py + dy[iy, ix] < y1 + 3)
    right_w = np.where(in_logo, right_seen, right_w)

    # Top photo of the deck plate, projected straight down.
    top_rgba = np.zeros((SIZE, SIZE, 4))
    top_uv = np.zeros((len(pts), 2))
    top_w = np.zeros(len(pts))
    if len(sys.argv) == 6:
        top = Image.open(sys.argv[5]).convert("RGB")
        scale = SIZE / top.width
        top_rgba[..., :3] = np.asarray(top.resize((SIZE, SIZE), Image.LANCZOS))
        tx0, tx1, ty0, ty1 = (v * scale for v in TOP_PHOTO_PLATE)
        top_rgba[int(ty0) + 3 : int(ty1) - 3, int(tx0) + 3 : int(tx1) - 3, 3] = 255
        top_rgba[..., 3] = ndimage.gaussian_filter(top_rgba[..., 3], 1.5)
        mx0, mx1, mz0, mz1 = MODEL_PLATE
        ux = tx0 + (pts[:, 0] - mx0) / (mx1 - mx0) * (tx1 - tx0)
        uy = ty0 + (pts[:, 2] - mz0) / (mz1 - mz0) * (ty1 - ty0)
        top_uv = np.stack([ux / SIZE, 1 - uy / SIZE], 1)
        on_plate = (pts[:, 1] > 0.245) & (pts[:, 1] < 0.3)
        top_w = on_plate * smoothstep(0.6, 0.9, normals[:, 1])

    # Texture atlas: sharp | blurred | top, alpha marks scooter pixels a little
    # inside the outline (no white halo).
    alpha = ndimage.gaussian_filter(ndimage.binary_erosion(foreground, iterations=2).astype(float), 0.7)
    soft = np.stack([ndimage.gaussian_filter(rgb[..., c], 2.5) for c in range(3)], -1)
    atlas = np.zeros((SIZE, SIZE * 3, 4))
    atlas[:, :SIZE, :3] = rgb
    atlas[:, SIZE : 2 * SIZE, :3] = soft
    atlas[:, :SIZE, 3] = alpha * 255
    atlas[:, SIZE : 2 * SIZE, 3] = alpha * 255
    atlas[:, 2 * SIZE :] = top_rgba
    Image.fromarray(atlas.round().clip(0, 255).astype(np.uint8), "RGBA").resize(
        (3072, 1024), Image.LANCZOS
    ).save(sys.argv[4], quality=92, method=6)

    # (u, v) with v = 0 at the bottom of the photo (three.js flips textures).
    side_uv = np.stack([np.clip(sx, 0, SIZE - 1) / SIZE, 1 - np.clip(sy, 0, SIZE - 1) / SIZE], 1)
    uv = np.concatenate([side_uv, np.clip(top_uv, 0, 1)], 1)
    weights = (np.stack([left_w, right_w, top_w], 1) * 255).round().clip(0, 255).astype(np.uint8)
    out = open(sys.argv[3], "wb")
    out.write(b"G2M2")
    out.write(struct.pack("<II", len(verts_raw), len(faces)))
    out.write(np.ascontiguousarray(verts_raw, "<f4").tobytes())
    out.write(np.ascontiguousarray(faces, "<u4").tobytes())
    out.write(np.ascontiguousarray(uv, "<f4").tobytes())
    out.write(weights.tobytes())
    out.close()
    print(f"side photo on {(np.maximum(left_w, right_w) > 0.5).mean() * 100:.1f}% of vertices")
    print(f"top photo on {(top_w > 0.5).mean() * 100:.1f}% of vertices")


if __name__ == "__main__":
    main()
