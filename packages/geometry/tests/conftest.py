"""Shared fixtures: small meshes built in code, and a client for the service."""

from dataclasses import dataclass

import pytest
import trimesh
from fastapi.testclient import TestClient

from main import app
from support import post_stl


@dataclass(frozen=True)
class Cleaned:
    mesh: trimesh.Trimesh
    vertex_header: int
    face_header: int


@pytest.fixture(scope="session")
def client() -> TestClient:
    return TestClient(app)


@pytest.fixture
def clean(client):
    """Posts a mesh to /clean and returns the parsed result; fails on non-200."""

    def _clean(mesh: trimesh.Trimesh) -> Cleaned:
        res = post_stl(client, mesh.export(file_type="stl"))
        assert res.status_code == 200, res.text
        out = trimesh.load(trimesh.util.wrap_as_stream(res.content), file_type="stl", force="mesh")
        return Cleaned(
            mesh=out,
            vertex_header=int(res.headers["x-vertex-count"]),
            face_header=int(res.headers["x-face-count"]),
        )

    return _clean
