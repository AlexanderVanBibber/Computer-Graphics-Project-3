# Project 3: Textured Model Viewer

A WebGL2 viewer that loads OBJ models and draws them with textures, Blinn-Phong lighting, a set of swappable shader effects, and a dedicated gemstone shader with a reflective floor and colored lights.

## Running it

### Link: https://alexandervanbibber.github.io/Computer-Graphics-Project-3/

## The interface at a glance

A control panel floats over the 3D view. At the top is a header with the title and the interaction notes. Under it:

- **Model** dropdown, **Reset view** button, and a status line showing the model's triangle and vertex counts.
- Three **tabs**, each with its own set of controls:
  1. **Lighting**: textures, material, and four lights (the standard shader).
  2. **Effects**: eight alternative shaders, chosen from a dropdown.
  3. **Gems**: a gemstone shader with a reflective floor, colored lights, and a background.

All tabs share the same model and camera. Switching tabs swaps the shader and the controls, and your slider positions are kept when you switch back.

## Mouse and keyboard

| Action | How |
|---|---|
| Orbit | Click and drag on the 3D view |
| Pan | Shift + drag, or right-drag |
| Zoom | Mouse wheel |
| Reset view | **Reset view** button, or the **R** key |
| Hide / show the control panel | **Hide controls** button (bottom right), or the **H** key |
| Randomize the controls | Click the model (a quick click, not a drag) |

**Click to randomize.** Clicking the model assigns random valid values to the controls of the tab you are on. Sliders land on their own steps within their own range, colors are bright and saturated, and dropdowns pick one of their own options. Dragging never randomizes. A few controls are left alone on purpose, such as the floor's height.

On tab 2, a click can also choose a different effect, and the new effect's controls are randomized too.

## Tab 1: Lighting

The standard shader: a texture (or flat color) lit by an ambient term plus a directional light, a point light, and a spot light, using the Blinn-Phong model.

### Textures

| Control | What it does |
|---|---|
| Texture A | The first texture. It changes to the model's own texture when you pick a model. |
| Texture B | The second texture. |
| Blend A→B | 0 shows only A, 1 shows only B, values in between mix them. |
| Use textures | Off draws a flat color instead of textures. Lighting still applies. |
| Base color | The color used when textures are off, or when the model has no texture coordinates. |
| Upload → B | Load your own image from disk and use it as texture B. |

Models without texture coordinates (for example the gemstone models) always use the base color, so the texture controls have no effect on them.

### Material

| Control | What it does | Range (default) |
|---|---|---|
| Shininess | Size of the highlight. Low is broad and plastic, high is a tight, glossy spot. | 1 to 256 (64) |
| Specular | Strength of the highlights. 0 is fully matte. | 0 to 1 (0.5) |

### Ambient light

| Control | What it does | Range (default) |
|---|---|---|
| Color | Color of the light that reaches every surface evenly. | |
| Intensity | Brightness of the ambient light. | 0 to 2 (1) |

### Directional light (a distant "sun")

| Control | What it does | Range (default) |
|---|---|---|
| On | Turns the light on or off. | on |
| Color | Light color. | |
| Intensity | Brightness. | 0 to 2 (0.6) |
| Azimuth ° | Compass direction the light comes from. | 0 to 360 (40) |
| Elevation ° | Height of the light above the horizon. 90 is straight overhead. | -90 to 90 (45) |

### Point light (a bulb that fades with distance)

| Control | What it does | Range (default) |
|---|---|---|
| On | Turns the light on or off. | on |
| Color | Light color. | |
| Intensity | Brightness. | 0 to 3 (1) |
| X, Y, Z | Position in space. The model sits at the origin and fits inside -1 to 1. | -3 to 3 |
| Orbit model | The light circles the model at the distance set by X and Z. Y still sets its height. | on |

### Spot light (a cone of light)

| Control | What it does | Range (default) |
|---|---|---|
| On | Turns the light on or off. | on |
| Color | Light color. | |
| Intensity | Brightness. | 0 to 3 (1) |
| X, Y, Z | Position. The spot always points at the center of the model. | -3 to 3 |
| Cone angle ° | Width of the cone. | 5 to 60 (25) |
| Edge softness ° | How gradually the light fades at the cone's edge. | 0 to 20 (8) |

## Tab 2: Effects

Choose a shader from the **Effect** dropdown. Only the selected effect's controls are shown.

Unless noted, the effects use the lights, material, ambient light, and textures from tab 1, so changing those changes how every effect looks. Effects 5 to 8 also use extra per-vertex data that is prepared when a model loads.

### 1. Black → color

Repaints dark pixels in a color you choose.

| Control | What it does | Range (default) |
|---|---|---|
| Replace black with | The replacement color. | |
| Darkness cutoff | How dark a pixel must be to be replaced. | 0 to 1 (0.15) |
| Edge softness | Width of the blend at the cutoff. | 0 to 0.5 (0.1) |
| Apply to | *Dark texels* recolors the dark parts of the texture before lighting. *Final lit color* recolors whatever ends up dark after lighting, such as the shadowed side. | |

### 2. Contours & height ramp

Draws map-style contour lines that slice the model along an axis, and fills the surface with a color gradient by height.

| Control | What it does | Range (default) |
|---|---|---|
| Slice axis | Which axis the lines and gradient follow. | X, Y, Z (Y) |
| Line spacing | Distance between contour lines. | 0.05 to 0.5 (0.15) |
| Line width | Thickness of the lines. | 0.02 to 0.5 (0.1) |
| Line color | Color of the lines. | |
| Ramp: low / high | Colors at the bottom and top of the gradient. | |
| Ramp amount | 0 keeps the original texture, 1 shows only the gradient. | 0 to 1 (0.7) |

### 3. Dissolve

Burns away parts of the surface using noise, with a glowing edge where it burns.

| Control | What it does | Range (default) |
|---|---|---|
| Dissolve | How much of the surface is gone. | 0 to 1 (0.4) |
| Auto-animate | Sweeps the dissolve back and forth automatically (the slider is ignored while on). | off |
| Noise scale | Size of the pattern. Higher is finer. | 1 to 20 (6) |
| Edge width | Thickness of the glowing edge. | 0.01 to 0.3 (0.08) |
| Edge color | Color of the glow. | |

### 4. Toon + outline

Cartoon shading: lighting snapped into flat bands, a rim glow, and a dark outline at the silhouette.

| Control | What it does | Range (default) |
|---|---|---|
| Shading bands | Number of brightness steps. | 2 to 8 (4) |
| Shadow tint | Color of the darkest band. | |
| Rim color | Color of the glow at the edges. | |
| Rim tightness | Higher makes the rim thinner. | 0.5 to 6 (2.5) |
| Outline width | Thickness of the outline. | 0 to 0.5 (0.25) |
| Outline color | Color of the outline. | |

### 5. Nearest-vertex color

Splits each triangle into three regions and colors each one by its nearest corner. Every original vertex gets its own random color, which gives a stained-glass look.

| Control | What it does | Range (default) |
|---|---|---|
| Effect amount | 0 is the normal look, 1 is pure vertex colors. | 0 to 1 (0.8) |
| Hue shift | Rotates all the colors around the color wheel. | 0 to 1 (0) |
| Saturation | Color intensity. | 0 to 1 (0.8) |
| Show seams | Darkens the lines where regions meet. | on |

### 6. Barycentric patterns

Colors pixels by their position inside each triangle.

| Control | What it does | Range (default) |
|---|---|---|
| Pattern | *Wireframe*: lines along every triangle edge. *Center dots*: a dot in the middle of each triangle in Color A. *Coordinate range*: Color A where the first barycentric coordinate is between Range low and high, and Color B where the second is. *Stripes*: bands alternating between A and B. | |
| Edge width (px) | Wireframe line thickness, in screen pixels. | 0.5 to 6 (1.5) |
| Edge color | Wireframe line color. | |
| Range low / high | Limits for Coordinate range. In Center dots, Range high sets the dot size. | 0 to 1 (0.2 / 0.5) |
| Color A / Color B | The two pattern colors. | |
| Stripe count | Number of bands across each triangle. | 1 to 30 (8) |

### 7. Split-personality lights

Ignores the tab 1 lights and uses two of its own. Each vertex belongs to group A or group B, and the two groups are lit from different directions in different colors. Ambient light and material still come from tab 1.

| Control | What it does | Range (default) |
|---|---|---|
| Vertex groups | How vertices are divided: *Top / bottom half*, *Random*, *Distance from seed*, or *Index parity*. | |
| Blend softness | How smoothly the two groups blend. | 0.01 to 0.5 (0.15) |
| Light A azimuth ° / elevation ° / color | Direction and color of the first light. | 0 to 360 / -90 to 90 |
| Light B azimuth ° / elevation ° / color | Direction and color of the second light. | 0 to 360 / -90 to 90 |

### 8. Infection spread

A color spreads outward from the model's highest vertex, with a glowing front.

| Control | What it does | Range (default) |
|---|---|---|
| Progress | How far the color has spread. | 0 to 1 (0.3) |
| Auto-play | Loops the spread automatically (the Progress slider is ignored while on). | on |
| Speed | How fast auto-play runs. | 0.05 to 1 (0.25) |
| Front width | Softness of the moving edge. | 0.01 to 0.4 (0.1) |
| Infected color | Color of the covered area. | |
| Front glow | Color of the bright line at the edge of the spread. | |

The spread follows straight-line distance from the seed vertex. On a model made of several separate pieces, the other pieces fill in once the front reaches them.

## Tab 3: Gems

A dedicated gemstone shader. It fakes real gemstone behavior in a fragment shader (there is no ray tracing): flat facets, Fresnel reflection, refraction that splits white light into color, and several bounces inside the stone.

The stones also reflect and refract a reflective floor and a cluster of colored lights, and the whole scene sits on its own background.

### Stone

| Control | What it does | Range (default) |
|---|---|---|
| Stone color | Body color of the gem. Leave white for a diamond. | white |
| Refraction (IOR) | How strongly light bends inside. Diamond is about 2.4, ruby and sapphire about 1.77, quartz about 1.55. | 1.2 to 2.8 (2.4) |
| Dispersion (fire) | How much red, green, and blue bend differently, giving rainbow edges. | 0 to 0.12 (0.04) |
| Internal bounces | Number of reflections inside the stone. | 1 to 3 (2) |
| Interior complexity | Higher gives busier, more sparkly interiors. Lower gives calmer, broader color. | 1 to 20 (8) |
| Faceted normals | On draws each triangle as a flat facet. | on |
| Opacity | 1 is solid. Lower values make the stone see-through, with the edges staying solid. | 0.05 to 1 (1) |

### Reflection & light

| Control | What it does | Range (default) |
|---|---|---|
| Surface reflection | Strength of the mirror-like reflection on the surface. | 0 to 1 (1) |
| Interior brightness | Brightness of the light coming out of the stone. | 0.3 to 3 (1.4) |
| Environment light | Brightness of the light panels in the surrounding studio. | 0.5 to 5 (2.5) |
| Environment rotation ° | Turns the studio around the stones. | 0 to 360 (0) |
| Spin environment | Rotates the studio continuously. | off |
| Light glints | Strength of the sharp highlights on each facet. | 0 to 2 (0.6) |

The glints come from the colored lights below, and also from the tab 1 lights. They use the **Shininess** setting from tab 1 (with a minimum of 40), so raise Shininess for smaller, sharper flashes.

### Reflective plane

A mirror-like floor under the stones. It shows the stones' reflection, the studio, and the colored lights, and it fades into the background in the distance. The stones also reflect and refract the floor.

| Control | What it does | Range (default) |
|---|---|---|
| Show plane | Turns the floor on or off. It stays on when you click to randomize. | on |
| Height | Vertical position of the floor. Drag it until it sits just under the stones. | -1.5 to 0.5 (-1.05) |
| Floor color | Body color of the floor. | dark blue-grey |
| Reflectivity | How mirror-like the floor is. | 0 to 1 (0.7) |

### Colored lights above

A cluster of colored points of light high above the stones. They appear as glowing dots in the background and in the reflections, add colored glints to the facets, and cast a soft colored pool onto the floor.

| Control | What it does | Range (default) |
|---|---|---|
| Number of lights | How many lights are in the cluster. | 1 to 8 (6) |
| Direction azimuth ° | Compass direction of the cluster's center. | 0 to 360 (30) |
| Direction elevation ° | Height of the cluster. 90 is straight overhead. | 10 to 90 (65) |
| Cluster spread ° | How widely the lights are scattered. | 2 to 45 (18) |
| Dot size ° | Visible size of each light. | 0.5 to 8 (2.5) |
| Brightness | Brightness of the lights. | 0 to 6 (2.5) |
| Hue shift | Rotates all the light colors around the color wheel. | 0 to 1 (0) |
| Twinkle | How much the lights flicker. | 0 to 1 (0.4) |

### Background

| Control | What it does | Range (default) |
|---|---|---|
| Style | *Studio* shows what the gems reflect, including the colored light dots. *Gradient* blends from a top to a bottom color. *Solid color* uses the bottom color. | Studio |
| Top color | Upper color for the gradient. | |
| Bottom / solid color | Lower gradient color, or the solid color. | |
| Brightness | Overall brightness of the background. | 0 to 2 (1) |

## Notes and tips

- **Models without texture coordinates** (such as the gemstones) ignore the texture controls and use the base color on tabs 1 and 2. Tab 3 uses its own stone color.
- **Performance:** tab 3 is the heaviest, because the stones are drawn twice (once mirrored in the floor) and each pixel loops over the lights several times. If it runs slowly, lower **Number of lights** first.
- **A black model** usually means texture slot A has no texture loaded, or the model has no normals. Untick **Use textures**, or check the browser console for an error.
- **Console errors for an effect** (for example `Effect "..." skipped`) mean that effect's shader file is missing or failed to compile. That effect falls back to the standard shader.

## Files

| File | Purpose |
|---|---|
| `index.html` | Page layout, header, and styles |
| `main.js` | Startup, model and texture loading, the shader registry, and drawing |
| `controls.js` | Builds the control panel, the tabs, and the randomizer |
| `helpers.js`, `obj-loader.js` | Starter code: WebGL helpers, orbit camera, and the OBJ parser |
| `lib/gl-matrix-min.js` | Matrix math library |
| `shaders/basic.vert` | Vertex shader shared by all model effects |
| `shaders/basic.frag` | Standard shader for tab 1 |
| `shaders/common.glsl` | Code shared by the effect shaders: lights and texture sampling |
| `shaders/recolor.frag`, `contour.frag`, `dissolve.frag`, `toon.frag`, `vertexcolor.frag`, `bary.frag`, `split.frag`, `infection.frag` | The eight tab 2 effects |
| `shaders/gemenv.glsl` | Shared by the tab 3 shaders: studio, colored lights, floor, background |
| `shaders/gem.frag`, `plane.frag`, `bg.frag`, `fullscreen.vert` | The gemstones, the floor, and the background |
| `models/` | OBJ files and textures |

## Credits

- Spot the cow: Keenan Crane, public domain ([model repository](https://www.cs.cmu.edu/~kmcrane/Projects/ModelRepository/)).
- Utah teapot and brick texture: University of Utah CS 4600 (Cem Yuksel). The teapot is Martin Newell's 1975 model.
- Gemstones: alexmit, obtained from cgtrader.com: (https://www.cgtrader.com/designers/alexmit?utm_source=credit&utm_source=credit_item_page)


## AI Disclosure

I relied heavily on Claude for several things:
- Setting up the controls and integrating them into the actual shaders
- Setting up the shaders and integrating them into the main program
- General debugging and advice, since a lot of this stuff got very math heavy
- Writing the controls section of the README
