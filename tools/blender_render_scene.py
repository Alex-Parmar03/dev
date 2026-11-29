import bpy
import json
import math
import os
import random
import sys
from mathutils import Vector


def read_payload():
    if "--" not in sys.argv:
        raise RuntimeError("Missing Blender scene payload path.")
    payload_path = sys.argv[sys.argv.index("--") + 1]
    with open(payload_path, "r", encoding="utf-8") as payload_file:
        return json.load(payload_file)


def make_material(name, color, roughness=0.82):
    material = bpy.data.materials.new(name=name)
    material.diffuse_color = (*color, 1.0)
    material.use_nodes = True
    shader = material.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1.0)
    shader.inputs["Roughness"].default_value = roughness
    return material


def add_sphere(name, location, scale, material, segments=16, rings=10):
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=segments,
        ring_count=rings,
        radius=1,
        location=location,
    )
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    obj.data.materials.append(material)
    for face in obj.data.polygons:
        face.use_smooth = True
    return obj


def add_cylinder(name, location, radius, depth, material, vertices=12):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=vertices,
        radius=radius,
        depth=depth,
        location=location,
    )
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(material)
    return obj


def parent_to_root(obj, root):
    obj.parent = root
    obj.matrix_parent_inverse = root.matrix_world.inverted()
    return obj


def add_character(kind, name, x, materials):
    palettes = {
        "monkey": ("brown", "cream", "red"),
        "rabbit": ("ivory", "ivory", "teal"),
        "fox": ("orange", "cream", "green"),
        "bear": ("brown", "tan", "yellow"),
        "boy": ("skin", "blue", "blue"),
        "girl": ("skin", "pink", "pink"),
        "lion": ("gold", "gold", "red"),
        "elephant": ("slate", "slate", "purple"),
        "bird": ("blue", "gold", "green"),
    }
    if kind not in palettes:
        raise RuntimeError("No procedural 3D character model is available for: " + kind)

    body_key, face_key, clothing_key = palettes[kind]
    root = bpy.data.objects.new("Character_" + name, None)
    bpy.context.collection.objects.link(root)
    root.location = (x, 0, 0)
    animated_parts = []

    def part(part_name, loc, size, material_key):
        obj = add_sphere(
            name + "_" + part_name,
            loc,
            size,
            materials[material_key],
        )
        parent_to_root(obj, root)
        if part_name in ("LeftArm", "RightArm", "LeftLeg", "RightLeg", "LeftEar", "RightEar", "LeftWing", "RightWing", "Tail"):
            animated_parts.append(obj)
        return obj

    if kind == "lion":
        part("Mane", (x, 0, 2.25), (0.82, 0.48, 0.86), "mane")
    part("Body", (x, 0, 1.25), (0.57, 0.39, 0.8), body_key)
    part("Head", (x, -0.02, 2.3), (0.67, 0.5, 0.64), body_key)
    part("Muzzle", (x, -0.47, 2.12), (0.34, 0.17, 0.22), face_key)
    part("Nose", (x, -0.62, 2.27), (0.09, 0.07, 0.07), "dark")
    part("LeftEye", (x - 0.23, -0.47, 2.43), (0.075, 0.055, 0.1), "dark")
    part("RightEye", (x + 0.23, -0.47, 2.43), (0.075, 0.055, 0.1), "dark")
    part("Outfit", (x, -0.02, 1.48), (0.59, 0.4, 0.38), clothing_key)

    if kind in ("monkey", "bear", "fox", "lion"):
        ear_material = face_key if kind == "fox" else body_key
        part("LeftEar", (x - 0.45, 0, 2.76), (0.2, 0.18, 0.23), ear_material)
        part("RightEar", (x + 0.45, 0, 2.76), (0.2, 0.18, 0.23), ear_material)
    elif kind == "rabbit":
        part("LeftEar", (x - 0.23, 0, 3.13), (0.16, 0.14, 0.65), "ivory")
        part("RightEar", (x + 0.23, 0, 3.13), (0.16, 0.14, 0.65), "ivory")
        part("LeftEarInner", (x - 0.23, -0.13, 3.15), (0.07, 0.035, 0.47), "pink")
        part("RightEarInner", (x + 0.23, -0.13, 3.15), (0.07, 0.035, 0.47), "pink")
    elif kind in ("boy", "girl"):
        part("Hair", (x, 0.02, 2.77), (0.61, 0.48, 0.3), "hair")
    elif kind == "elephant":
        part("TrunkUpper", (x, -0.52, 2.0), (0.19, 0.18, 0.42), "slate")
        part("TrunkLower", (x, -0.66, 1.7), (0.15, 0.16, 0.34), "slate")
        part("LeftTusk", (x - 0.2, -0.52, 1.96), (0.08, 0.08, 0.22), "ivory")
        part("RightTusk", (x + 0.2, -0.52, 1.96), (0.08, 0.08, 0.22), "ivory")
    elif kind == "bird":
        part("Beak", (x, -0.51, 2.18), (0.2, 0.24, 0.14), "gold")
        part("LeftWing", (x - 0.5, -0.02, 1.5), (0.28, 0.16, 0.49), "blue")
        part("RightWing", (x + 0.5, -0.02, 1.5), (0.28, 0.16, 0.49), "blue")

    if kind == "monkey":
        tail = part("Tail", (x + 0.48, 0.15, 1.3), (0.11, 0.12, 0.67), "brown")
        tail.rotation_euler[1] = 0.8
    if kind in ("monkey", "rabbit", "bear", "boy", "girl", "elephant", "lion"):
        part("LeftArm", (x - 0.64, -0.02, 1.58), (0.17, 0.19, 0.55), body_key)
        part("RightArm", (x + 0.64, -0.02, 1.58), (0.17, 0.19, 0.55), body_key)
    elif kind == "fox":
        part("LeftArm", (x - 0.62, -0.02, 1.55), (0.16, 0.18, 0.5), "orange")
        part("RightArm", (x + 0.62, -0.02, 1.55), (0.16, 0.18, 0.5), "orange")
    for side, offset in (("Left", -0.31), ("Right", 0.31)):
        part(side + "Leg", (x + offset, 0.02, 0.52), (0.2, 0.23, 0.5), body_key)
        part(side + "Foot", (x + offset, -0.16, 0.17), (0.28, 0.4, 0.17), "dark")
    return root, animated_parts


def animate_character(root, parts, action, frame_count, fps, x):
    pose = (action.get("pose") or action.get("action") or "standing").lower()
    movement = "run" in pose or "run" in action.get("description", "").lower()
    walking = movement or "walk" in pose or "search" in pose
    jumping = "jump" in pose or "hop" in pose
    waving = "wave" in pose or "help" in pose
    midpoint = max(2, frame_count // 2)
    end = frame_count
    start_x = x - (0.55 if walking else 0)
    end_x = x + (0.55 if walking else 0)
    root.location = (start_x, 0, 0)
    root.keyframe_insert(data_path="location", frame=1)
    root.location = (x, 0, 0.32 if jumping else 0.1)
    root.keyframe_insert(data_path="location", frame=midpoint)
    root.location = (end_x, 0, 0)
    root.keyframe_insert(data_path="location", frame=end)
    for index, obj in enumerate(parts):
        if obj.name.endswith("LeftArm") or obj.name.endswith("RightArm"):
            phase = 1 if obj.name.endswith("LeftArm") else -1
            amplitude = 0.95 if waving else 0.48 if walking else 0.18
            obj.rotation_euler[1] = phase * amplitude
            obj.keyframe_insert(data_path="rotation_euler", frame=1)
            obj.rotation_euler[1] = -phase * amplitude
            obj.keyframe_insert(data_path="rotation_euler", frame=midpoint)
            obj.rotation_euler[1] = phase * amplitude
            obj.keyframe_insert(data_path="rotation_euler", frame=end)
        elif obj.name.endswith("LeftLeg") or obj.name.endswith("RightLeg"):
            phase = 1 if obj.name.endswith("LeftLeg") else -1
            amplitude = 0.55 if walking else 0.12
            obj.rotation_euler[1] = phase * amplitude
            obj.keyframe_insert(data_path="rotation_euler", frame=1)
            obj.rotation_euler[1] = -phase * amplitude
            obj.keyframe_insert(data_path="rotation_euler", frame=midpoint)
            obj.rotation_euler[1] = phase * amplitude
            obj.keyframe_insert(data_path="rotation_euler", frame=end)
        elif obj.name.endswith("Ear") or obj.name.endswith("Tail"):
            base = obj.rotation_euler[1]
            obj.keyframe_insert(data_path="rotation_euler", frame=1)
            obj.rotation_euler[1] = base + 0.22
            obj.keyframe_insert(data_path="rotation_euler", frame=midpoint)
            obj.rotation_euler[1] = base
            obj.keyframe_insert(data_path="rotation_euler", frame=end)
    if root.animation_data and root.animation_data.action:
        for curve in root.animation_data.action.fcurves:
            for key in curve.keyframe_points:
                key.interpolation = "BEZIER"
    for obj in parts:
        if obj.animation_data and obj.animation_data.action:
            for curve in obj.animation_data.action.fcurves:
                for key in curve.keyframe_points:
                    key.interpolation = "BEZIER"


def add_environment(setting, materials, scene_number):
    lower = setting.lower()
    ground_material = materials["sand"] if "beach" in lower else materials["asphalt"] if "city" in lower else materials["grass"]
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -0.08))
    ground = bpy.context.object
    ground.name = "Environment_Ground"
    ground.data.materials.append(ground_material)
    random.seed(scene_number * 101 + 5)
    if "city" in lower:
        for index in range(6):
            x = -7 + index * 2.8
            height = random.uniform(3.0, 6.0)
            bpy.ops.mesh.primitive_cube_add(size=1, location=(x, 4.5, height / 2))
            building = bpy.context.object
            building.name = "City_Building_%02d" % index
            building.scale = (1.2, 1.2, height / 2)
            building.data.materials.append(materials["building"])
    elif "village" in lower:
        for index, x in enumerate((-5.0, 5.0)):
            bpy.ops.mesh.primitive_cube_add(size=1, location=(x, 4.0, 1.1))
            house = bpy.context.object
            house.name = "Village_House_%02d" % index
            house.scale = (1.5, 1.1, 1.1)
            house.data.materials.append(materials["house"])
            bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=1.6, radius2=0, depth=1.5, location=(x, 4.0, 2.65))
            roof = bpy.context.object
            roof.name = "Village_Roof_%02d" % index
            roof.rotation_euler[2] = math.pi / 4
            roof.data.materials.append(materials["roof"])
    elif "beach" in lower:
        bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 9.0, 0.0))
        water = bpy.context.object
        water.name = "Beach_Ocean"
        water.rotation_euler[0] = math.radians(90)
        water.data.materials.append(materials["sea"])
        for index, x in enumerate((-5.5, 5.5)):
            add_cylinder("Palm_Trunk_%02d" % index, (x, 3.8, 2.0), 0.18, 4.0, materials["trunk"])
            for leaf_index in range(5):
                leaf = add_sphere("Palm_Leaf_%02d_%02d" % (index, leaf_index), (x, 3.8, 4.0), (0.18, 0.75, 0.14), materials["leaf"])
                leaf.rotation_euler[1] = leaf_index * math.tau / 5
    else:
        for index in range(7):
            x = random.uniform(-6.5, 6.5)
            y = random.uniform(2.0, 5.0)
            height = random.uniform(2.4, 4.2)
            trunk = add_cylinder(
                "Jungle_Tree_Trunk_%02d" % index,
                (x, y, height / 2),
                0.24,
                height,
                materials["trunk"],
            )
            crown = add_sphere(
                "Jungle_Tree_Crown_%02d" % index,
                (x, y, height + 0.45),
                (random.uniform(0.7, 1.15), 0.68, random.uniform(0.8, 1.25)),
                materials["leaf"],
                segments=12,
                rings=8,
            )
            trunk["scene_asset"] = "tree"
            crown["scene_asset"] = "tree"
        for index in range(6):
            x = random.uniform(-5.4, 5.4)
            y = random.uniform(-0.2, 1.5)
            add_sphere(
                "Jungle_Bush_%02d" % index,
                (x, y, 0.35),
                (random.uniform(0.45, 0.85), 0.45, random.uniform(0.35, 0.7)),
                materials["leaf_light"],
                segments=10,
                rings=6,
            )
        if "fantasy" in lower or "magical" in lower:
            for index in range(4):
                orb = add_sphere("Fantasy_Glow_%02d" % index, (-4.0 + index * 2.5, 2.0, 1.2 + index % 2), (0.15, 0.15, 0.15), materials["glow"])
                orb["scene_asset"] = "fantasy_light"
    if any(word in lower for word in ("fruit", "food", "berry", "mango")):
        for index, color in enumerate(("fruit_red", "fruit_yellow", "fruit_orange")):
            add_sphere(
                "Story_Fruit_%02d" % index,
                (-0.8 + index * 0.8, -0.5, 0.2),
                (0.24, 0.22, 0.22),
                materials[color],
                segments=12,
                rings=8,
            )


def aim_at(obj, point):
    direction = Vector(point) - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def setup_camera(scene, frame_count, camera_direction):
    bpy.ops.object.camera_add(location=(0, -13.8, 5.4))
    camera = bpy.context.object
    camera.name = "Cinematic_Camera"
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = 8.5
    aim_at(camera, (0, 0, 1.55))
    scene.camera = camera
    direction = camera_direction.lower()
    pan = -0.8 if "right" in direction else 0.8 if "left" in direction else 0.0
    camera.location.x = pan
    camera.keyframe_insert(data_path="location", frame=1)
    camera.location.x = -pan
    camera.data.ortho_scale = 8.0
    camera.keyframe_insert(data_path="location", frame=frame_count)
    camera.data.keyframe_insert(data_path="ortho_scale", frame=1)
    camera.data.keyframe_insert(data_path="ortho_scale", frame=frame_count)
    return camera


def build_scene(payload):
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    scene = bpy.context.scene
    materials = {
        "brown": make_material("Warm Brown Fur", (0.31, 0.13, 0.07)),
        "cream": make_material("Cream Muzzle", (0.83, 0.65, 0.46)),
        "ivory": make_material("Rabbit Ivory", (0.91, 0.87, 0.78)),
        "pink": make_material("Soft Pink", (0.87, 0.35, 0.44)),
        "teal": make_material("Teal Outfit", (0.03, 0.34, 0.36)),
        "orange": make_material("Fox Orange", (0.85, 0.25, 0.05)),
        "green": make_material("Forest Green Outfit", (0.08, 0.3, 0.12)),
        "tan": make_material("Bear Tan", (0.57, 0.35, 0.22)),
        "yellow": make_material("Golden Outfit", (0.92, 0.58, 0.06)),
        "skin": make_material("Warm Skin", (0.63, 0.35, 0.22)),
        "blue": make_material("Blue Outfit", (0.04, 0.22, 0.62)),
        "hair": make_material("Dark Hair", (0.07, 0.035, 0.02)),
        "gold": make_material("Lion Gold", (0.75, 0.43, 0.05)),
        "mane": make_material("Lion Mane", (0.47, 0.18, 0.025)),
        "slate": make_material("Elephant Slate", (0.32, 0.4, 0.46)),
        "purple": make_material("Purple Outfit", (0.3, 0.12, 0.42)),
        "dark": make_material("Eyes and Details", (0.025, 0.018, 0.016)),
        "grass": make_material("Jungle Grass", (0.045, 0.22, 0.075)),
        "sand": make_material("Beach Sand", (0.58, 0.44, 0.23)),
        "sea": make_material("Ocean Blue", (0.03, 0.28, 0.52)),
        "asphalt": make_material("City Road", (0.12, 0.14, 0.16)),
        "building": make_material("City Building", (0.27, 0.32, 0.4)),
        "house": make_material("Village House", (0.72, 0.51, 0.31)),
        "roof": make_material("Terracotta Roof", (0.43, 0.13, 0.08)),
        "glow": make_material("Fantasy Glow", (0.35, 0.78, 0.45), roughness=0.25),
        "trunk": make_material("Tree Bark", (0.21, 0.095, 0.045)),
        "leaf": make_material("Canopy Green", (0.035, 0.25, 0.065)),
        "leaf_light": make_material("Light Foliage", (0.08, 0.35, 0.09)),
        "fruit_red": make_material("Fruit Red", (0.72, 0.04, 0.025)),
        "fruit_yellow": make_material("Fruit Yellow", (0.92, 0.58, 0.02)),
        "fruit_orange": make_material("Fruit Orange", (0.9, 0.21, 0.015)),
    }
    scene_number = int(payload["scene"]["sceneNumber"])
    scene_description = payload["scene"].get("visualDescription", "")
    setting = payload["scene"].get("setting", "jungle")
    add_environment(setting + " " + scene_description, materials, scene_number)

    actions = payload["scene"].get("characterActions") or []
    characters = payload.get("characters") or []
    by_type = {character["type"]: character for character in characters}
    action_list = []
    if actions:
        for action in actions:
            kind = (action.get("characterType") or "monkey").lower()
            name = action.get("characterName") or by_type.get(kind, {}).get("name") or kind.title()
            action_list.append({"type": kind, "name": name, "pose": action.get("pose", "standing"), "mood": action.get("mood", "happy")})
    else:
        for character in characters[:3]:
            action_list.append({"type": character["type"].lower(), "name": character.get("name", character["type"]), "pose": "standing", "mood": "happy"})
    if not action_list:
        raise RuntimeError("The screenplay scene has no supported characters.")

    frame_count = int(payload["frameCount"])
    fps = int(payload["fps"])
    rendered = []
    for index, action in enumerate(action_list[:3]):
        x = (index - (min(len(action_list), 3) - 1) / 2) * 2.4
        root, parts = add_character(action["type"], action["name"], x, materials)
        animate_character(root, parts, action, frame_count, fps, x)
        rendered.append({"type": action["type"], "name": action["name"], "stableId": action["type"] + ":" + action["name"]})

    setup_camera(scene, frame_count, payload["scene"].get("cameraDirection", "wide"))
    bpy.ops.object.light_add(type="AREA", location=(-5, -7, 9))
    key_light = bpy.context.object
    key_light.name = "Warm_Key_Light"
    key_light.data.energy = 1100
    key_light.data.shape = "DISK"
    key_light.data.size = 7
    bpy.ops.object.light_add(type="AREA", location=(5, 2, 6))
    fill_light = bpy.context.object
    fill_light.name = "Jungle_Fill_Light"
    fill_light.data.energy = 700
    fill_light.data.color = (0.55, 0.78, 1.0)
    fill_light.data.size = 6
    scene.world.color = (0.08, 0.14, 0.09)
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    scene.render.resolution_x = int(payload["width"])
    scene.render.resolution_y = int(payload["height"])
    scene.render.resolution_percentage = 100
    scene.render.fps = fps
    scene.frame_start = 1
    scene.frame_end = frame_count
    scene.render.threads_mode = "FIXED"
    scene.render.threads = int(payload.get("threads", 2))
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.compression = 35
    scene.render.filepath = os.path.join(payload["frameDir"], "frame_")
    scene.render.film_transparent = False
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "Medium High Contrast"
    scene.view_settings.exposure = 0
    scene.view_settings.gamma = 1
    scene.render.use_file_extension = True
    scene.frame_set(1)
    return scene, rendered, action_list


def main():
    payload = read_payload()
    os.makedirs(payload["frameDir"], exist_ok=True)
    scene, characters, actions = build_scene(payload)
    os.makedirs(os.path.dirname(payload["manifestPath"]), exist_ok=True)

    def report_rendered_frame(rendered_scene):
        print(
            "BLENDER_FRAME_PROGRESS %d/%d"
            % (rendered_scene.frame_current, payload["frameCount"]),
            flush=True,
        )

    bpy.app.handlers.render_post.append(report_rendered_frame)
    bpy.ops.render.render(animation=True)
    manifest = {
        "engine": "blender-procedural-3d",
        "blenderVersion": bpy.app.version_string,
        "sceneNumber": payload["scene"]["sceneNumber"],
        "renderedFrames": int(payload["frameCount"]),
        "fps": int(payload["fps"]),
        "resolution": [int(payload["width"]), int(payload["height"])],
        "cameraKeyframes": 2,
        "characters": characters,
        "animationActions": [
            {
                "character": character["stableId"],
                "pose": action.get("pose") or action.get("action") or "standing",
                "mood": action.get("mood") or "happy",
                "keyframes": 3,
            }
            for character, action in zip(characters, actions)
        ],
    }
    with open(payload["manifestPath"], "w", encoding="utf-8") as manifest_file:
        json.dump(manifest, manifest_file, ensure_ascii=False, indent=2)
    print("BLENDER_SCENE_COMPLETE " + json.dumps(manifest), flush=True)


main()
