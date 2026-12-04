# Renders the hero's sky assets (sun, moon, two clouds) as transparent PNGs.
# Run headless:  /Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/sky-assets.py -- <out_dir>
# Then encode to WebP with scripts/encode-sky.sh. Matte "clay" look so the
# objects sit on the flat sky colour instead of reading as glossy 3D blobs.
import bpy, sys, math, random, os
from mathutils import Vector

out = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '/tmp'
os.makedirs(out, exist_ok=True)
# Optional list of assets to render, e.g. -- <out> moon cloud-a
want = set(sys.argv[sys.argv.index('--') + 2:]) if '--' in sys.argv else set()
ok = lambda n: not want or n in want


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    try:
        s.cycles.device = 'GPU'
    except Exception:
        pass
    s.cycles.samples = 96
    s.cycles.use_denoising = True
    s.render.film_transparent = True
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGBA'
    s.view_settings.view_transform = 'Standard'
    s.view_settings.look = 'None'
    s.view_settings.exposure = 0
    w = bpy.data.worlds.new('w')
    s.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (1, 1, 1, 1)
    bg.inputs['Strength'].default_value = 0.55
    return s


def camera(s, ortho, res):
    cam = bpy.data.cameras.new('cam')
    cam.type = 'ORTHO'
    cam.ortho_scale = ortho
    o = bpy.data.objects.new('cam', cam)
    s.collection.objects.link(o)
    o.location = (0, -10, 0)
    o.rotation_euler = (math.radians(90), 0, 0)
    s.camera = o
    s.render.resolution_x, s.render.resolution_y = res
    s.render.resolution_percentage = 100


def area(s, loc, energy, size, color=(1, 1, 1)):
    l = bpy.data.lights.new('key', 'AREA')
    l.energy = energy
    l.size = size
    l.color = color
    o = bpy.data.objects.new('key', l)
    s.collection.objects.link(o)
    o.location = loc
    d = Vector((0, 0, 0)) - Vector(loc)
    o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


def clay(name, color, rough=0.9, emit=0.0, bump_scale=6.0, bump=0.08, crater=False, sss=0.15):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Roughness'].default_value = rough
    if 'Subsurface Weight' in p.inputs:
        p.inputs['Subsurface Weight'].default_value = sss
    if emit:
        p.inputs['Emission Color'].default_value = (*color, 1)
        p.inputs['Emission Strength'].default_value = emit
    tex = nt.nodes.new('ShaderNodeTexVoronoi' if crater else 'ShaderNodeTexNoise')
    tex.inputs['Scale'].default_value = bump_scale
    b = nt.nodes.new('ShaderNodeBump')
    b.inputs['Strength'].default_value = bump
    nt.links.new(tex.outputs['Distance' if crater else 'Fac'], b.inputs['Height'])
    nt.links.new(b.outputs['Normal'], p.inputs['Normal'])
    return m


def sphere(s, mat, r=1.0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=r)
    o = bpy.context.active_object
    bpy.ops.object.shade_smooth()
    o.data.materials.append(mat)
    return o


def render(s, name):
    s.render.filepath = os.path.join(out, name + '.png')
    bpy.ops.render.render(write_still=True)
    print('wrote', s.render.filepath)


if ok('sun'):
    # Sun: warm clay ball that glows a little, lit from the upper left.
    s = reset()
    camera(s, 2.5, (720, 720))
    sphere(s, clay('sun', (1.0, 0.55, 0.08), rough=0.6, emit=0.35, bump_scale=14, bump=0.04, sss=0.3))
    s.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.25
    area(s, (-4, -6, 5), 700, 5, (1, 0.93, 0.8))
    area(s, (5, -4, -3), 260, 5, (1, 0.45, 0.2))
    render(s, 'sun')


if ok('moon'):
    # Moon: NASA SVS CGI Moon Kit colour map (LROC WAC mosaic, public domain),
    # set MOON_TEX to its path. Matte regolith (roughness 1, no specular), sun
    # from the front-left so a thin terminator and the crater relief show.
    tex_path = os.environ.get('MOON_TEX')
    s = reset()
    s.cycles.samples = 128
    s.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.0
    camera(s, 2.12, (640, 640))
    m = bpy.data.materials.new('moon')
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes['Principled BSDF']
    p.inputs['Roughness'].default_value = 1.0
    for k in ('IOR Level', 'Specular'):
        if k in p.inputs:
            p.inputs[k].default_value = 0.0
    img = nt.nodes.new('ShaderNodeTexImage')
    img.image = bpy.data.images.load(tex_path)
    img.interpolation = 'Cubic'
    cc = nt.nodes.new('ShaderNodeBrightContrast')
    cc.inputs['Bright'].default_value = 0.04
    cc.inputs['Contrast'].default_value = 0.18
    nt.links.new(img.outputs['Color'], cc.inputs['Color'])
    nt.links.new(cc.outputs['Color'], p.inputs['Base Color'])
    bw = nt.nodes.new('ShaderNodeRGBToBW')
    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.35
    bump.inputs['Distance'].default_value = 0.02
    nt.links.new(img.outputs['Color'], bw.inputs['Color'])
    nt.links.new(bw.outputs['Val'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], p.inputs['Normal'])
    o = sphere(s, m)
    # Equirectangular map: turn the sphere so the familiar near side faces the camera.
    o.rotation_euler = (0, 0, math.radians(float(os.environ.get('MOON_ROT', '270'))))
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 4.2; sun.angle = math.radians(0.5)
    so = bpy.data.objects.new('sun', sun); s.collection.objects.link(so)
    so.rotation_euler = (math.radians(84), 0, math.radians(-24))
    render(s, 'moon')


# Clouds: real volumetrics. A metaball cumulus gives the silhouette, two
# displacement passes make the boundary billow, and a noise-driven Principled
# Volume gives wisps and depth. Sun lamp warm from above, sky-blue world for
# the shadow side, so they read as clouds on the flat sky colour.
def cloud(name, seed, width, rows):
    random.seed(seed)
    s = reset()
    s.cycles.samples = 160
    s.cycles.volume_bounces = 4
    s.cycles.volume_step_rate = 0.5
    bg = s.world.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (0.32, 0.55, 0.95, 1)
    bg.inputs['Strength'].default_value = 1.4
    camera(s, width * 1.15, (1600, 800))
    mb = bpy.data.metaballs.new(name)
    mb.resolution = 0.08
    mb.render_resolution = 0.06
    o = bpy.data.objects.new(name, mb)
    s.collection.objects.link(o)
    o.location = (0, 0, -0.3)
    for (count, z, r, spread) in rows:
        for i in range(count):
            t = (i + 0.5) / count
            e = mb.elements.new()
            e.co = ((t - 0.5) * width * spread + random.uniform(-0.15, 0.15), random.uniform(-0.3, 0.3), z + random.uniform(-0.1, 0.2) * r)
            e.radius = r * random.uniform(0.85, 1.2)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.convert(target='MESH')
    m = bpy.context.active_object
    rm = m.modifiers.new('rm', 'REMESH'); rm.mode = 'VOXEL'; rm.voxel_size = 0.04
    for sc, st in ((0.9, 0.3), (0.45, 0.32), (0.16, 0.12)):
        tex = bpy.data.textures.new('c%s' % sc, 'CLOUDS')
        tex.noise_scale = sc
        tex.noise_depth = 4
        d = m.modifiers.new('d%s' % sc, 'DISPLACE'); d.texture = tex; d.strength = st; d.mid_level = 0.5
        d.texture_coords = 'GLOBAL'
    mat = bpy.data.materials.new('vapour')
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.remove(nt.nodes['Principled BSDF'])
    vol = nt.nodes.new('ShaderNodeVolumePrincipled')
    vol.inputs['Color'].default_value = (1, 1, 1, 1)
    vol.inputs['Anisotropy'].default_value = 0.45
    nz = nt.nodes.new('ShaderNodeTexNoise')
    nz.inputs['Scale'].default_value = 2.6
    nz.inputs['Detail'].default_value = 10
    nz.inputs['Roughness'].default_value = 0.62
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs['From Min'].default_value = 0.42
    mr.inputs['From Max'].default_value = 0.62
    mr.inputs['To Min'].default_value = 1.6  # density floor: no see-through core
    mr.inputs['To Max'].default_value = 28.0
    nt.links.new(nz.outputs['Fac'], mr.inputs['Value'])
    nt.links.new(mr.outputs['Result'], vol.inputs['Density'])
    nt.links.new(vol.outputs['Volume'], nt.nodes['Material Output'].inputs['Volume'])
    m.data.materials.clear()
    m.data.materials.append(mat)
    sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 5.5; sun.color = (1, 0.95, 0.86); sun.angle = math.radians(3)
    so = bpy.data.objects.new('sun', sun); s.collection.objects.link(so)
    so.rotation_euler = (math.radians(35), math.radians(-28), 0)
    render(s, name)


if ok('cloud-a'):
    cloud('cloud-a', 7, 6.0, [(12, -0.5, 0.68, 0.74), (7, 0.05, 0.8, 0.58), (4, 0.62, 0.86, 0.36), (2, 1.1, 0.66, 0.12)])
if ok('cloud-b'):
    cloud('cloud-b', 23, 4.4, [(10, -0.5, 0.62, 0.74), (5, 0.05, 0.74, 0.52), (2, 0.6, 0.72, 0.22)])
