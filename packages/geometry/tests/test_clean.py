"""Behaviour of POST /clean: what a cleaned mesh looks like, and what gets refused."""

import pytest

from support import (
    cube_with_flipped_face,
    cube_with_hole,
    cube_with_split_vertices,
    cubes_sharing_an_edge,
    post_stl,
    unit_cube,
)

VOLUME_TOLERANCE = 1e-6


def test_clean_cube_comes_back_unchanged(clean):
    result = clean(unit_cube())

    assert result.mesh.is_watertight
    assert result.mesh.is_winding_consistent
    assert len(result.mesh.faces) == 12
    assert len(result.mesh.vertices) == 8
    assert result.mesh.volume == pytest.approx(1.0, abs=VOLUME_TOLERANCE)


def test_headers_report_the_counts_of_the_returned_mesh(clean):
    result = clean(unit_cube())

    assert result.face_header == len(result.mesh.faces)
    assert result.vertex_header == len(result.mesh.vertices)


def test_hole_is_filled_and_cube_volume_restored(clean):
    open_cube = cube_with_hole()
    assert not open_cube.is_watertight

    result = clean(open_cube)

    assert result.mesh.is_watertight
    assert result.mesh.is_winding_consistent
    # A one-triangle hole is filled flat, so the volume is exact (and positive: not inside out).
    assert result.mesh.volume == pytest.approx(1.0, abs=VOLUME_TOLERANCE)


def test_flipped_face_is_turned_back_outward(clean):
    flipped = cube_with_flipped_face()
    assert not flipped.is_winding_consistent

    result = clean(flipped)

    assert result.mesh.is_winding_consistent
    assert result.mesh.volume == pytest.approx(1.0, abs=VOLUME_TOLERANCE)


def test_duplicate_vertices_are_merged(clean):
    raw = cube_with_split_vertices()
    assert len(raw.vertices) == 36

    result = clean(raw)

    assert len(result.mesh.vertices) == 8
    assert result.vertex_header == 8


def test_non_manifold_edge_is_accepted_and_geometry_kept(clean):
    # Pins current behaviour: the mesh passes through unrepaired. Delete this test
    # when non-manifold repair lands (test_non_manifold_edge_is_repaired will XPASS).
    result = clean(cubes_sharing_an_edge())

    assert not result.mesh.is_watertight
    assert len(result.mesh.faces) == 24
    assert result.mesh.volume == pytest.approx(2.0, abs=VOLUME_TOLERANCE)


@pytest.mark.xfail(strict=True, reason="cleaning does not repair non-manifold edges yet")
def test_non_manifold_edge_is_repaired(clean):
    result = clean(cubes_sharing_an_edge())

    assert result.mesh.is_watertight


@pytest.mark.parametrize(
    "body",
    [b"", b"not an stl file" * 10, bytes(84)],
    ids=["empty", "random-bytes", "zero-faces"],
)
def test_unusable_upload_is_refused_with_a_message(client, body):
    res = post_stl(client, body)

    assert res.status_code == 422
    detail = res.json()["detail"]
    assert isinstance(detail, str) and detail


def test_health_reports_ok(client):
    res = client.get("/health")

    assert res.status_code == 200
    assert res.json() == {"status": "ok"}
