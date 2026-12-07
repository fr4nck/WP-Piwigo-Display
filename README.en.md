# Piwigo Display

<img src=".github/branding/piwigo-display-icon.png" width="144" alt="Piwigo Display icon: blue and orange photo gallery" />

WordPress plugin for building and displaying Piwigo galleries directly inside WordPress through the official API, without copying images into the WordPress media library.

> French documentation: see `README.md`.

## Project status

**Latest stable release: 3.0.2 (November 23, 2026).**

The latest non-prerelease GitHub release before V3 was **1.10.0** (July 15, 2026). The **2.0.0** development line was never distributed as a public release; its work was consolidated into V3.

3.0.0 was the first stable V3 release (November 10, 2026), followed by 3.0.1 and 3.0.2 (November 23, 2026). 3.1.0-rc.3 was published as a GitHub prerelease on December 7, 2026. 3.1.0-rc.4 is an unpublished candidate adding explicit confirmation for private albums; it does not change server authorization. The 3.1 line adds optional Piwigo links, Justified, Collage, SVG masks, photo-text and bundled OFL fonts.

## Distribution

- [Download stable 3.0.2](https://github.com/fr4nck/WP-Piwigo-Display/releases/tag/v3.0.2) and install its ZIP using the WordPress plugin uploader.
- WordPress.org listing is **being prepared**, not yet available. Publishing to GitHub does not enable WordPress.org directory updates.
- See [WordPress.org distribution preparation](docs/WORDPRESS-ORG.md) for submission, compatibility and visual assets.
- Published GitHub `v3.0.0` and `v3.0.1` tags and release ZIPs must not be replaced.

## Visual tools first

Piwigo Display V3 is no longer just a set of shortcodes. It provides several visual tools sharing the same settings and rendering engine:

- **dynamic Gutenberg block** with album selection and visual settings inside the editor;
- **administration composer** to prepare and preview a gallery before insertion;
- **Classic Editor / TinyMCE integration** with a dedicated button and preview;
- **visual, hierarchical and searchable album picker**;
- **functional parity** between Gutenberg, Classic Editor and the administration composer;
- **shortcodes** retained as an advanced interface, portable format and compatibility layer.

The goal is to let users build galleries without writing code while preserving shortcodes for automation, advanced workflows and backward compatibility.

## Main V3 features

- connection to Piwigo through the official API;
- public albums and authorized private albums through a server-side service account;
- responsive standard gallery;
- Splide slider/carousel;
- native CSS-column Masonry;
- lightbox;
- album selection by ID, name, path or tree;
- sub-albums and configurable depth;
- sorting, limits, orientation filters, tags, captions and styles;
- frame shapes;
- slider transitions: `slide`, `fade` and `none`;
- `ltr` and `rtl` direction;
- transparent slider background independently from the selected visual style;
- configurable width, height, ratio, speed and interval;
- WordPress cache separated by access context;
- diagnostics and cache purge;
- improved keyboard navigation, visible focus and `prefers-reduced-motion` support.

## API & cache health

V3 RC3 restores and protects the diagnostic counter available under **Piwigo Display → Diagnostic**.

The **API & cache health** section reports:

- actual Piwigo API call count;
- cache HIT and MISS counts;
- HIT rate;
- cumulative, average and slowest API time;
- latest observed Piwigo method;
- latest HTTP status;
- latest detected error;
- compact health verdict.

Metrics are aggregated without storing credentials, passwords or request bodies. A regression test protects this diagnostic feature from accidental removal during future refactoring.

## Installation

1. Download `piwigo-display-3.0.0.zip` from the GitHub 3.0.0 release and check its SHA-256 checksum.
2. In WordPress, open **Plugins → Add New Plugin → Upload Plugin**.
3. Activate **Piwigo Display**.
4. Enter the Piwigo HTTPS URL in the plugin settings.
5. Test the connection.
6. Build the display using the Gutenberg block, administration composer or Classic Editor button.
7. When needed, use a shortcode directly for advanced or automated workflows.

For private albums, use a dedicated Piwigo account restricted to albums intended for publication through WordPress.

## Display modes

### Standard gallery

Responsive grid compatible with captions, lightbox, frame shapes and filters.

### Slider / carousel

Splide slideshow with configurable dimensions, autoplay, transition speed, direction and `slide`, `fade` or `none` transitions.

### Masonry

CSS-column layout with configurable column count and spacing, automatically adapting to tablets and mobile devices.

## Shortcodes: advanced interface

Shortcodes remain available for manual integrations, templates, generated content and compatibility with earlier versions. They are no longer the plugin's only interface.

```text
[piwigo album="154"]
[piwigo album="154" type="slider" width="72%" height="480px"]
[piwigo album="154" type="slider" transition="fade" speed="700"]
[piwigo album="154" type="slider" transition="slide" direction="rtl"]
[piwigo album="154" type="masonry" masonry_columns="4" masonry_gap="16"]
[piwigo album="154" recursive="true" depth="2"]
[piwigo album="154" sort="date" order="desc" limit="20"]
[piwigo album="154" tags="nature,animals" tag_mode="all"]
```

## Compatibility

- WordPress 6.0 or later;
- PHP 8.1 through 8.4 validated by CI;
- HTTPS-accessible Piwigo instance for the service account;
- real-world V3 testing: WordPress 7.1.4, PHP 8.3, Piwigo 16.4.0;
- **Piwigo OpenStreetMap compatibility not yet confirmed**: an API-response recovery fix is included, but it still needs testing on the affected installation ([issue #97](https://github.com/fr4nck/WP-Piwigo-Display/issues/97)). The plugin does not render maps or GPS locations;
- automated checks for syntax, security, accessibility, frontend rendering, PHP compatibility, WPCS, packaging and WordPress Plugin Check.

## Documentation

- Installation: `docs/installation.md`
- Configuration: `docs/configuration.md`
- Troubleshooting (French): `docs/DEPANNAGE.md`
- Shortcodes: `docs/shortcodes.md`
- Service account: `docs/COMPTE-DE-SERVICE.md`
- Shapes: `docs/FORMES.md`
- Composer parity: `docs/PARITE-COMPOSEURS.md`
- V3 acceptance tests: `docs/RECETTE-3X.md`
- Architecture: `docs/architecture.md`
- Roadmap: `ROADMAP.md`
- WordPress.org distribution: `docs/WORDPRESS-ORG.md`

## License

GNU GPL v3 or later.
