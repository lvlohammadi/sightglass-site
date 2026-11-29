---
title: Licence
description: Sightglass is free and open-source software under the MIT licence, with no third-party code.
---

Sightglass is free and open-source software under the **MIT licence**. The authoritative text is the [LICENSE](https://github.com/lvlohammadi/sightglass/blob/main/LICENSE) file in the repository; every app bundle carries a copy in `Sightglass.app/Contents/Resources/LICENSE`.

In short, the licence lets anyone use, copy, modify, merge, publish, distribute, sublicense and sell copies of the software, provided the copyright notice and the permission notice are included in all copies or substantial portions of it. The software is provided "as is", without warranty of any kind. This summary is not the licence; the LICENSE file is.

## Third-party code

Sightglass includes none. Its `Package.swift` declares no package dependencies: every target depends only on other targets in the same package and on Apple's system frameworks and libraries, which are part of macOS. Details: [Licence (documentation)](../docs/licence/).

## This website

The website's own source, [lvlohammadi/sightglass-site](https://github.com/lvlohammadi/sightglass-site), is also under the MIT licence. It is built with [Astro](https://astro.build/) and [Starlight](https://starlight.astro.build/) (MIT) and its search with [Pagefind](https://pagefind.app/) (MIT); those run at build time and in your browser from this site's own files. Product images are drawn by the app from demo data.
