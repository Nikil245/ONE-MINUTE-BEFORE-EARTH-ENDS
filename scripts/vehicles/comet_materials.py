"""glTF 2.0 & Three.js compatible PBR materials for the T-60 Comet v2 sports coupe."""

import bpy


def _srgb(r, g, b):
    """Convert 0-1 sRGB triplet to Blender scene-linear RGBA."""
    def f(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (f(r), f(g), f(b), 1.0)


def _hex(h):
    return _srgb(((h >> 16) & 0xFF) / 255.0, ((h >> 8) & 0xFF) / 255.0, (h & 0xFF) / 255.0)


def _make_pbr(
    name,
    color,
    metallic=0.0,
    roughness=0.5,
    coat_weight=0.0,
    coat_roughness=0.15,
    alpha=1.0,
    emission=None,
    emission_strength=0.0,
    backface_culling=True,
):
    mat = bpy.data.materials.new(name=name)
    # Blender 5.x materials have node trees enabled by default
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness

    if "Coat Weight" in bsdf.inputs and coat_weight > 0.0:
        bsdf.inputs["Coat Weight"].default_value = coat_weight
        bsdf.inputs["Coat Roughness"].default_value = coat_roughness
        if "Coat IOR" in bsdf.inputs:
            bsdf.inputs["Coat IOR"].default_value = 1.52

    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        if hasattr(mat, "surface_render_method"):
            mat.surface_render_method = "BLENDED"
        if hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"

    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = emission_strength

    mat.use_backface_culling = backface_culling
    return mat


def create_materials():
    """Create all named Comet v2 materials compatible with glTF 2.0 + KHR_materials_clearcoat."""
    mats = {}

    # Hero racing red metallic paint with glossy automotive clearcoat
    mats["Comet_Paint"] = _make_pbr(
        "Comet_Paint",
        _hex(0xCC1810),
        metallic=0.42,
        roughness=0.22,
        coat_weight=0.95,
        coat_roughness=0.14,
    )

    # Tires & dark rubber seals
    mats["Comet_Rubber"] = _make_pbr(
        "Comet_Rubber",
        _hex(0x181A1E),
        metallic=0.0,
        roughness=0.86,
    )

    # Multi-spoke dark machined alloy rims & wheel hardware
    mats["Comet_Alloy"] = _make_pbr(
        "Comet_Alloy",
        _hex(0xA8AEB6),
        metallic=0.86,
        roughness=0.26,
    )

    # Ventilated steel brake rotors
    mats["Comet_BrakeDisc"] = _make_pbr(
        "Comet_BrakeDisc",
        _hex(0x888E96),
        metallic=0.90,
        roughness=0.34,
    )

    # Performance racing-red brake calipers
    mats["Comet_BrakeCaliper"] = _make_pbr(
        "Comet_BrakeCaliper",
        _hex(0xC81C14),
        metallic=0.30,
        roughness=0.30,
        coat_weight=0.5,
        coat_roughness=0.2,
    )

    # Matte satin carbon/black exterior trim (splitter, skirts, diffuser, wheel wells, pillars)
    mats["Comet_ExteriorTrim"] = _make_pbr(
        "Comet_ExteriorTrim",
        _hex(0x1B1E24),
        metallic=0.15,
        roughness=0.48,
    )

    # Deep dark honeycomb/slatted front grille & rear mesh fascia
    mats["Comet_Grille"] = _make_pbr(
        "Comet_Grille",
        _hex(0x101216),
        metallic=0.20,
        roughness=0.58,
    )

    # Smoked translucent automotive glazing (alpha 0.50 lets seats & steering wheel read cleanly)
    mats["Comet_Glass"] = _make_pbr(
        "Comet_Glass",
        _hex(0x15222E),
        metallic=0.12,
        roughness=0.08,
        coat_weight=0.8,
        coat_roughness=0.06,
        alpha=0.50,
        backface_culling=False,
    )

    # Cabin tub, carpet, headliner, rear bulkhead, door panels
    mats["Comet_Interior"] = _make_pbr(
        "Comet_Interior",
        _hex(0x1C1F25),
        metallic=0.04,
        roughness=0.82,
    )

    # Soft-touch dark dashboard, steering wheel rim, center console
    mats["Comet_Dashboard"] = _make_pbr(
        "Comet_Dashboard",
        _hex(0x242830),
        metallic=0.12,
        roughness=0.62,
    )

    # Sports seat upholstery (dark charcoal leather/alcantara)
    mats["Comet_Seat"] = _make_pbr(
        "Comet_Seat",
        _hex(0x262932),
        metallic=0.02,
        roughness=0.74,
    )

    # Subtle red interior accent stitching / trim & 12-o'clock wheel stripe
    mats["Comet_InteriorAccent"] = _make_pbr(
        "Comet_InteriorAccent",
        _hex(0xC92118),
        metallic=0.10,
        roughness=0.45,
    )

    # Digital instrument cluster display (deep sleek OLED automotive gauge glow)
    mats["Comet_Cluster"] = _make_pbr(
        "Comet_Cluster",
        _hex(0x0B1520),
        metallic=0.10,
        roughness=0.16,
        emission=_hex(0x28A6E0),
        emission_strength=0.65,
    )

    # Chrome / brushed aluminum accents (exhaust tips, door handles, COMET badge)
    mats["Comet_Chrome"] = _make_pbr(
        "Comet_Chrome",
        _hex(0xD8DCE2),
        metallic=0.94,
        roughness=0.16,
    )

    # Addressable Vehicle Lights (unlit/standby defaults in exported GLB; Three.js boosts emissiveIntensity)
    mats["Comet_Headlights"] = _make_pbr(
        "Comet_Headlights",
        _hex(0xDCE6F5),
        metallic=0.18,
        roughness=0.08,
        emission=_hex(0xFFF6E0),
        emission_strength=0.25,
    )

    mats["Comet_DRL"] = _make_pbr(
        "Comet_DRL",
        _hex(0xFFFFFF),
        metallic=0.05,
        roughness=0.08,
        emission=_hex(0xFFFDF2),
        emission_strength=1.4,
    )

    mats["Comet_Taillights"] = _make_pbr(
        "Comet_Taillights",
        _hex(0xA8120C),
        metallic=0.12,
        roughness=0.12,
        emission=_hex(0xFF1E0E),
        emission_strength=0.75,
    )

    mats["Comet_BrakeLights"] = _make_pbr(
        "Comet_BrakeLights",
        _hex(0x90100A),
        metallic=0.10,
        roughness=0.12,
        emission=_hex(0xFF1808),
        emission_strength=0.30,
    )

    mats["Comet_ReverseLights"] = _make_pbr(
        "Comet_ReverseLights",
        _hex(0xDCE4EC),
        metallic=0.10,
        roughness=0.14,
        emission=_hex(0xFFFFFF),
        emission_strength=0.05,
    )

    return mats

