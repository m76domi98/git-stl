"""Mesh builders and request helpers shared by the tests."""

import numpy as np
import trimesh
from fastapi.testclient import TestClient


def post_stl(client: TestClient, body: bytes):
    return client.post("/clean", files={"file": ("upload.stl", body, "application/octet-stream")})


def unit_cube() -> trimesh.Trimesh:
    return trimesh.creation.box(extents=(1.0, 1.0, 1.0))


def cube_with_hole() -> trimesh.Trimesh:
    """A unit cube with one triangle missing, so it is open."""
    cube = unit_cube()
    return trimesh.Trimesh(cube.vertices, cube.faces[1:], process=False)


def cube_with_split_vertices() -> trimesh.Trimesh:
    """A unit cube stored the way raw STL does: three own vertices per face (36)."""
    triangles = unit_cube().triangles.reshape(-1, 3)
    return trimesh.Trimesh(triangles, np.arange(36).reshape(-1, 3), process=False)


def cube_with_flipped_face() -> trimesh.Trimesh:
    cube = unit_cube()
    faces = cube.faces.copy()
    faces[0] = faces[0][::-1]
    return trimesh.Trimesh(cube.vertices, faces, process=False)


def cubes_sharing_an_edge() -> trimesh.Trimesh:
    """Two unit cubes touching along one edge: that edge has four faces (non-manifold)."""
    other = unit_cube()
    other.apply_translation((1.0, 1.0, 0.0))
    mesh = trimesh.util.concatenate([unit_cube(), other])
    mesh.merge_vertices()
    return mesh
