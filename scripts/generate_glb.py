import json
import math
import os
import struct


def vec_sub(a, b):
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def vec_cross(a, b):
    return (
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    )


def vec_norm(v):
    l = math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2])
    if l < 1e-8:
        return (0.0, 1.0, 0.0)
    return (v[0] / l, v[1] / l, v[2] / l)


class MeshBuilder:
    def __init__(self):
        self.positions = []
        self.normals = []
        self.indices = []

    def add_tri(self, p0, p1, p2, n=None):
        if n is None:
            n = vec_norm(vec_cross(vec_sub(p1, p0), vec_sub(p2, p0)))
        base = len(self.positions)
        self.positions.extend([p0, p1, p2])
        self.normals.extend([n, n, n])
        self.indices.extend([base, base + 1, base + 2])

    def add_quad(self, p0, p1, p2, p3):
        self.add_tri(p0, p1, p2)
        self.add_tri(p0, p2, p3)

    def add_box(self, cx, cy, cz, sx, sy, sz):
        hx, hy, hz = sx / 2, sy / 2, sz / 2
        v = [
            (cx - hx, cy - hy, cz - hz),
            (cx + hx, cy - hy, cz - hz),
            (cx + hx, cy + hy, cz - hz),
            (cx - hx, cy + hy, cz - hz),
            (cx - hx, cy - hy, cz + hz),
            (cx + hx, cy - hy, cz + hz),
            (cx + hx, cy + hy, cz + hz),
            (cx - hx, cy + hy, cz + hz),
        ]
        # +Z, -Z, +X, -X, +Y, -Y
        self.add_quad(v[4], v[5], v[6], v[7])
        self.add_quad(v[1], v[0], v[3], v[2])
        self.add_quad(v[5], v[1], v[2], v[6])
        self.add_quad(v[0], v[4], v[7], v[3])
        self.add_quad(v[7], v[6], v[2], v[3])
        self.add_quad(v[0], v[1], v[5], v[4])

    def add_cylinder(self, cx, cy, cz, r_bot, r_top, height, segs=16, axis="y"):
        hy = height / 2
        ring_b = []
        ring_t = []
        for i in range(segs):
            a = (i / segs) * math.tau
            ca, sa = math.cos(a), math.sin(a)
            if axis == "y":
                ring_b.append((cx + ca * r_bot, cy - hy, cz + sa * r_bot))
                ring_t.append((cx + ca * r_top, cy + hy, cz + sa * r_top))
            elif axis == "x":
                ring_b.append((cx - hy, cy + ca * r_bot, cz + sa * r_bot))
                ring_t.append((cx + hy, cy + ca * r_top, cz + sa * r_top))
            else:
                ring_b.append((cx + ca * r_bot, cy + sa * r_bot, cz - hy))
                ring_t.append((cx + ca * r_top, cy + sa * r_top, cz + hy))

        center_b = (cx, cy - hy, cz) if axis == "y" else ((cx - hy, cy, cz) if axis == "x" else (cx, cy, cz - hy))
        center_t = (cx, cy + hy, cz) if axis == "y" else ((cx + hy, cy, cz) if axis == "x" else (cx, cy, cz + hy))

        for i in range(segs):
            j = (i + 1) % segs
            self.add_quad(ring_b[i], ring_t[i], ring_t[j], ring_b[j])
            self.add_tri(center_b, ring_b[i], ring_b[j])
            self.add_tri(center_t, ring_t[j], ring_t[i])

    def add_sphere(self, cx, cy, cz, rx, ry, rz, rings=10, segs=14, bumpy=0.0, seed=0):
        grid = []
        for r in range(rings + 1):
            phi = (r / rings) * math.pi
            sp, cp = math.sin(phi), math.cos(phi)
            row = []
            for s in range(segs):
                theta = (s / segs) * math.tau
                st, ct = math.sin(theta), math.cos(theta)
                bump = 1.0
                if bumpy > 0:
                    bump += bumpy * math.sin(phi * 5 + seed) * math.cos(theta * 4 + seed)
                row.append((
                    cx + sp * ct * rx * bump,
                    cy + cp * ry * bump,
                    cz + sp * st * rz * bump,
                ))
            grid.append(row)

        for r in range(rings):
            for s in range(segs):
                ns = (s + 1) % segs
                p00 = grid[r][s]
                p01 = grid[r][ns]
                p10 = grid[r + 1][s]
                p11 = grid[r + 1][ns]
                if r > 0:
                    self.add_tri(p00, p01, p11)
                if r < rings - 1:
                    self.add_tri(p00, p11, p10)

    def add_loft(self, sections):
        """Loft between closed cross-section rings of equal vertex count."""
        n = len(sections[0])
        for s in range(len(sections) - 1):
            r0 = sections[s]
            r1 = sections[s + 1]
            for i in range(n):
                j = (i + 1) % n
                self.add_quad(r0[i], r1[i], r1[j], r0[j])
        # Cap ends
        c0 = tuple(sum(p[k] for p in sections[0]) / n for k in range(3))
        c1 = tuple(sum(p[k] for p in sections[-1]) / n for k in range(3))
        for i in range(n):
            j = (i + 1) % n
            self.add_tri(c0, sections[0][j], sections[0][i])
            self.add_tri(c1, sections[-1][i], sections[-1][j])


def write_glb(path, parts):
    """
    parts: list of dicts:
      { name, mesh: MeshBuilder, color: (r,g,b,a), metallic: float, roughness: float, emissive: (r,g,b) }
    """
    bin_chunks = bytearray()
    buffer_views = []
    accessors = []
    materials = []
    meshes = []
    nodes = []

    def append_bytes(data: bytes, target: int):
        offset = len(bin_chunks)
        bin_chunks.extend(data)
        while len(bin_chunks) % 4 != 0:
            bin_chunks.append(0)
        bv_idx = len(buffer_views)
        buffer_views.append({
            "buffer": 0,
            "byteOffset": offset,
            "byteLength": len(data),
            "target": target,
        })
        return bv_idx

    for idx, part in enumerate(parts):
        mb: MeshBuilder = part["mesh"]
        pos_bytes = b"".join(struct.pack("<3f", *p) for p in mb.positions)
        norm_bytes = b"".join(struct.pack("<3f", *n) for n in mb.normals)
        idx_bytes = b"".join(struct.pack("<I", i) for i in mb.indices)

        min_p = [min(p[k] for p in mb.positions) for k in range(3)]
        max_p = [max(p[k] for p in mb.positions) for k in range(3)]

        bv_pos = append_bytes(pos_bytes, 34962)
        bv_norm = append_bytes(norm_bytes, 34962)
        bv_idx = append_bytes(idx_bytes, 34963)

        acc_pos = len(accessors)
        accessors.append({
            "bufferView": bv_pos,
            "componentType": 5126,
            "count": len(mb.positions),
            "type": "VEC3",
            "min": min_p,
            "max": max_p,
        })
        acc_norm = len(accessors)
        accessors.append({
            "bufferView": bv_norm,
            "componentType": 5126,
            "count": len(mb.normals),
            "type": "VEC3",
        })
        acc_idx = len(accessors)
        accessors.append({
            "bufferView": bv_idx,
            "componentType": 5125,
            "count": len(mb.indices),
            "type": "SCALAR",
        })

        mat = {
            "name": part["name"] + "_mat",
            "pbrMetallicRoughness": {
                "baseColorFactor": list(part["color"]),
                "metallicFactor": part.get("metallic", 0.1),
                "roughnessFactor": part.get("roughness", 0.5),
            },
        }
        if "emissive" in part:
            mat["emissiveFactor"] = list(part["emissive"])
        mat_idx = len(materials)
        materials.append(mat)

        mesh_idx = len(meshes)
        meshes.append({
            "name": part["name"],
            "primitives": [{
                "attributes": {"POSITION": acc_pos, "NORMAL": acc_norm},
                "indices": acc_idx,
                "material": mat_idx,
            }],
        })
        nodes.append({"name": part["name"], "mesh": mesh_idx})

    gltf = {
        "asset": {"version": "2.0", "generator": "SpeedRush-GLB-Builder"},
        "scene": 0,
        "scenes": [{"nodes": list(range(len(nodes)))}],
        "nodes": nodes,
        "meshes": meshes,
        "materials": materials,
        "accessors": accessors,
        "bufferViews": buffer_views,
        "buffers": [{"byteLength": len(bin_chunks)}],
    }

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4 != 0:
        json_bytes += b" "

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_chunks)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total_len))
        f.write(struct.pack("<II", len(json_bytes), 0x4E4F534A))
        f.write(json_bytes)
        f.write(struct.pack("<II", len(bin_chunks), 0x004E4942))
        f.write(bin_chunks)


def build_gt_car(out_path):
    # Car faces -Z (forward), +Y is up, width ~2.0, length ~4.3
    body = MeshBuilder()
    # Sculpted GT cross-sections from front (-Z) to rear (+Z)
    # Each cross section: 8 points around (bottom-left, mid-left, top-left, crown-left, crown-right, top-right, mid-right, bottom-right)
    def sec(z, hw, y_bot, y_mid, y_top, y_crown):
        return [
            (-hw * 0.92, y_bot, z),
            (-hw * 1.00, y_mid, z),
            (-hw * 0.86, y_top, z),
            (-hw * 0.35, y_crown, z),
            (hw * 0.35, y_crown, z),
            (hw * 0.86, y_top, z),
            (hw * 1.00, y_mid, z),
            (hw * 0.92, y_bot, z),
        ]

    sections = [
        sec(-2.12, 0.80, 0.18, 0.32, 0.44, 0.48),  # front splitter/nose
        sec(-1.82, 0.96, 0.18, 0.42, 0.58, 0.62),  # front bumper
        sec(-1.25, 1.02, 0.18, 0.48, 0.68, 0.72),  # front wheel arch flare
        sec(-0.65, 0.94, 0.18, 0.50, 0.72, 0.75),  # hood base / door waist
        sec(0.55, 0.96, 0.18, 0.52, 0.75, 0.78),   # mid door
        sec(1.25, 1.04, 0.18, 0.54, 0.78, 0.82),   # rear haunch flare
        sec(1.85, 0.98, 0.20, 0.52, 0.76, 0.79),   # rear quarter
        sec(2.10, 0.86, 0.22, 0.48, 0.68, 0.70),   # rear bumper
    ]
    body.add_loft(sections)

    # Side mirrors
    body.add_box(-1.02, 0.78, -0.45, 0.22, 0.10, 0.16)
    body.add_box(1.02, 0.78, -0.45, 0.22, 0.10, 0.16)

    # Roof (body-colored top)
    roof = MeshBuilder()
    roof.add_loft([
        sec(-0.22, 0.64, 1.08, 1.12, 1.15, 1.17),
        sec(0.52, 0.62, 1.08, 1.12, 1.15, 1.17),
    ])

    # Cabin glass (windshield + side windows + rear window)
    glass = MeshBuilder()
    glass.add_loft([
        sec(-0.76, 0.78, 0.68, 0.72, 0.74, 0.75),
        sec(-0.24, 0.66, 0.76, 0.94, 1.10, 1.13),
        sec(0.54, 0.64, 0.76, 0.94, 1.10, 1.13),
        sec(1.22, 0.74, 0.76, 0.80, 0.82, 0.83),
    ])

    # Dual racing stripes (hood + roof + trunk)
    stripes = MeshBuilder()
    for sx in (-0.22, 0.22):
        # Hood stripe
        stripes.add_box(sx, 0.70, -1.35, 0.16, 0.08, 1.32)
        # Roof stripe
        stripes.add_box(sx, 1.155, 0.15, 0.15, 0.04, 0.74)
        # Trunk stripe
        stripes.add_box(sx, 0.80, 1.62, 0.16, 0.06, 0.78)

    # Wheels (4 tires)
    wheels = MeshBuilder()
    rims = MeshBuilder()
    for wx in (-0.94, 0.94):
        for wz in (-1.28, 1.25):
            wheels.add_cylinder(wx, 0.34, wz, 0.34, 0.34, 0.28, segs=18, axis="x")
            rims.add_cylinder(wx * 1.04, 0.34, wz, 0.21, 0.21, 0.24, segs=12, axis="x")

    # Rear GT Spoiler
    spoiler = MeshBuilder()
    spoiler.add_box(0.0, 0.98, 1.92, 1.76, 0.06, 0.26)
    spoiler.add_box(-0.50, 0.85, 1.92, 0.07, 0.24, 0.18)
    spoiler.add_box(0.50, 0.85, 1.92, 0.07, 0.24, 0.18)

    # Headlights & Taillights
    headlights = MeshBuilder()
    headlights.add_box(-0.66, 0.50, -1.98, 0.26, 0.10, 0.14)
    headlights.add_box(0.66, 0.50, -1.98, 0.26, 0.10, 0.14)

    taillights = MeshBuilder()
    taillights.add_box(-0.62, 0.58, 2.08, 0.32, 0.10, 0.10)
    taillights.add_box(0.62, 0.58, 2.08, 0.32, 0.10, 0.10)

    parts = [
        {"name": "Body", "mesh": body, "color": (0.85, 0.10, 0.10, 1.0), "metallic": 0.65, "roughness": 0.22},
        {"name": "Roof", "mesh": roof, "color": (0.85, 0.10, 0.10, 1.0), "metallic": 0.65, "roughness": 0.22},
        {"name": "Stripes", "mesh": stripes, "color": (0.96, 0.96, 0.96, 1.0), "metallic": 0.20, "roughness": 0.35},
        {"name": "Glass", "mesh": glass, "color": (0.06, 0.10, 0.16, 1.0), "metallic": 0.90, "roughness": 0.08},
        {"name": "Wheels", "mesh": wheels, "color": (0.07, 0.08, 0.10, 1.0), "metallic": 0.10, "roughness": 0.82},
        {"name": "Rims", "mesh": rims, "color": (0.78, 0.82, 0.88, 1.0), "metallic": 0.88, "roughness": 0.25},
        {"name": "Spoiler", "mesh": spoiler, "color": (0.10, 0.12, 0.15, 1.0), "metallic": 0.40, "roughness": 0.40},
        {"name": "Headlights", "mesh": headlights, "color": (1.0, 0.97, 0.82, 1.0), "metallic": 0.1, "roughness": 0.1, "emissive": (1.0, 0.95, 0.75)},
        {"name": "Taillights", "mesh": taillights, "color": (1.0, 0.16, 0.14, 1.0), "metallic": 0.1, "roughness": 0.15, "emissive": (1.0, 0.12, 0.10)},
    ]
    write_glb(out_path, parts)


def build_tree_lush(out_path):
    trunk = MeshBuilder()
    trunk.add_cylinder(0, 0.75, 0, 0.26, 0.16, 1.5, segs=12, axis="y")

    canopy_dark = MeshBuilder()
    canopy_mid = MeshBuilder()
    canopy_light = MeshBuilder()

    # Tiered 3D foliage spheres matching the lush rounded-conical trees in refrensi1.jpg
    canopy_dark.add_sphere(0.0, 1.55, 0.0, 1.15, 0.75, 1.15, rings=10, segs=14, bumpy=0.08, seed=1)
    canopy_dark.add_sphere(-0.45, 1.48, 0.28, 0.72, 0.58, 0.72, rings=8, segs=12, bumpy=0.08, seed=2)
    canopy_dark.add_sphere(0.45, 1.50, -0.25, 0.70, 0.56, 0.70, rings=8, segs=12, bumpy=0.08, seed=3)

    canopy_mid.add_sphere(0.0, 2.08, 0.0, 0.94, 0.70, 0.94, rings=10, segs=14, bumpy=0.08, seed=4)
    canopy_mid.add_sphere(-0.32, 1.98, -0.22, 0.62, 0.50, 0.62, rings=8, segs=12, bumpy=0.08, seed=5)
    canopy_mid.add_sphere(0.30, 1.96, 0.25, 0.60, 0.50, 0.60, rings=8, segs=12, bumpy=0.08, seed=6)

    canopy_light.add_sphere(0.0, 2.58, 0.0, 0.66, 0.56, 0.66, rings=10, segs=14, bumpy=0.07, seed=7)
    canopy_light.add_sphere(-0.12, 2.86, -0.08, 0.42, 0.38, 0.42, rings=8, segs=12, bumpy=0.06, seed=8)

    parts = [
        {"name": "Trunk", "mesh": trunk, "color": (0.34, 0.20, 0.09, 1.0), "metallic": 0.0, "roughness": 0.90},
        {"name": "CanopyDark", "mesh": canopy_dark, "color": (0.14, 0.36, 0.09, 1.0), "metallic": 0.0, "roughness": 0.85},
        {"name": "CanopyMid", "mesh": canopy_mid, "color": (0.22, 0.52, 0.13, 1.0), "metallic": 0.0, "roughness": 0.80},
        {"name": "CanopyLight", "mesh": canopy_light, "color": (0.34, 0.68, 0.18, 1.0), "metallic": 0.0, "roughness": 0.75},
    ]
    write_glb(out_path, parts)


def build_tree_palm(out_path):
    trunk = MeshBuilder()
    segs = 6
    for i in range(segs):
        y0 = i * 0.52
        x0 = math.sin(i * 0.22) * 0.16
        r0 = 0.22 - i * 0.018
        r1 = 0.22 - (i + 1) * 0.018
        trunk.add_cylinder(x0, y0 + 0.26, 0, r0, r1, 0.54, segs=10, axis="y")

    fronds = MeshBuilder()
    top_x = math.sin(5 * 0.22) * 0.16
    top_y = segs * 0.52
    for f in range(7):
        ang = (f / 7) * math.tau
        ca, sa = math.cos(ang), math.sin(ang)
        # Build arched frond from 4 segments
        pts = []
        for s in range(5):
            t = s / 4
            dist = t * 1.45
            fy = top_y + math.sin(t * math.pi * 0.75) * 0.45 - t * 0.55
            w = (1 - t * 0.8) * 0.24
            cx, cz = top_x + ca * dist, sa * dist
            px, pz = -sa * w, ca * w
            pts.append((
                (cx - px, fy, cz - pz),
                (cx, fy + 0.06, cz),
                (cx + px, fy, cz + pz),
            ))
        for s in range(4):
            a0, m0, b0 = pts[s]
            a1, m1, b1 = pts[s + 1]
            fronds.add_quad(a0, m0, m1, a1)
            fronds.add_quad(m0, b0, b1, m1)
            fronds.add_quad(a1, m1, m0, a0)
            fronds.add_quad(m1, b1, b0, m0)

    parts = [
        {"name": "PalmTrunk", "mesh": trunk, "color": (0.40, 0.25, 0.12, 1.0), "metallic": 0.0, "roughness": 0.90},
        {"name": "PalmFronds", "mesh": fronds, "color": (0.20, 0.55, 0.14, 1.0), "metallic": 0.0, "roughness": 0.72},
    ]
    write_glb(out_path, parts)


def build_rock(out_path):
    rock = MeshBuilder()
    rock.add_sphere(0, 0.35, 0, 0.85, 0.55, 0.75, rings=6, segs=9, bumpy=0.18, seed=11)
    parts = [
        {"name": "Rock", "mesh": rock, "color": (0.48, 0.50, 0.48, 1.0), "metallic": 0.05, "roughness": 0.88},
    ]
    write_glb(out_path, parts)


def build_coin(out_path):
    coin = MeshBuilder()
    coin.add_cylinder(0, 0, 0, 0.68, 0.68, 0.14, segs=24, axis="z")
    star = MeshBuilder()
    # Raised 5-point star on both faces
    for sz in (-0.08, 0.08):
        center = (0, 0, sz)
        outer = []
        inner = []
        for i in range(5):
            a_out = math.pi / 2 + i * math.tau / 5
            a_in = a_out + math.tau / 10
            outer.append((math.cos(a_out) * 0.42, math.sin(a_out) * 0.42, sz))
            inner.append((math.cos(a_in) * 0.18, math.sin(a_in) * 0.18, sz))
        for i in range(5):
            ni = (i + 1) % 5
            if sz > 0:
                star.add_tri(center, outer[i], inner[i])
                star.add_tri(center, inner[i], outer[ni])
            else:
                star.add_tri(center, inner[i], outer[i])
                star.add_tri(center, outer[ni], inner[i])

    parts = [
        {"name": "CoinRim", "mesh": coin, "color": (0.96, 0.74, 0.12, 1.0), "metallic": 0.85, "roughness": 0.22},
        {"name": "CoinStar", "mesh": star, "color": (1.0, 0.88, 0.32, 1.0), "metallic": 0.90, "roughness": 0.18, "emissive": (0.25, 0.18, 0.02)},
    ]
    write_glb(out_path, parts)


if __name__ == "__main__":
    base = os.path.join(os.path.dirname(os.path.dirname(__file__)), "assets", "models")
    build_gt_car(os.path.join(base, "gt-car.glb"))
    build_tree_lush(os.path.join(base, "tree-lush.glb"))
    build_tree_palm(os.path.join(base, "tree-palm.glb"))
    build_rock(os.path.join(base, "rock.glb"))
    build_coin(os.path.join(base, "coin.glb"))
    print("Generated GLB models in:", base)
