# Aurel Liquid Glass

A reusable web material based on the supplied HorizonX Figma kit and the Apple Design skill. The preset uses **1 px blur and 100% edge refraction**. The rim lights up where you press, and the panel style adds a deeper tint and shadow.

## Preview

Extract the ZIP and open `Aurel Glass Demo.html` in Chrome or Edge. Choose **Glass Lab** in the navbar and drag the sample over the water film or either contrast grid. Arrow keys move the sample, and Home resets its position. The demo contains its media and runs directly from disk. The studio form is a demo.

## Use it on a website

Copy `liquid-glass.css` and `liquid-glass.js` into your project. Load the CSS after your base styles and include the script once.

```html
<link rel="stylesheet" href="./liquid-glass.css">
<script src="./liquid-glass.js" defer></script>

<nav class="aurel-glass" aria-label="Main navigation">
  <a href="#work">Work</a>
  <a href="#contact">Contact</a>
</nav>

<section class="aurel-glass aurel-glass--panel">
  <h2>Start a project</h2>
</section>
```

Style spacing, dimensions, and corner radius in your site. Use a uniform corner radius for the best refraction. Place glass over the background you want to see through it, and use simple fills for controls nested inside a glass panel.

The script finds the initial elements automatically. For an element added after load, call `AurelGlass.mount(element)`. Its return value removes the effect and event handlers when the element is unmounted.

To adapt the tint to a known backdrop, use `AurelGlass.setAmbient(element, brightness)`, where brightness runs from 0 to 1. To sample a same-origin video, create a sampler after the script loads. Call it while the corresponding video view is visible.

```js
const sample = AurelGlass.createVideoSampler(
  document.querySelector('video'),
  document.querySelectorAll('.aurel-glass'),
);
const timer = setInterval(sample, 125);
// Call clearInterval(timer) when removing the view.
```

The video sampler expects `object-fit: cover` and centered positioning. It accepts an optional `objectY` function for a different vertical position and an `amount` multiplier for an existing scrim.

## Browser behavior

Chrome and Edge use the refraction lens. Other browsers can use 1 px blur where supported. Browsers without backdrop filters and system settings for reduced transparency or higher contrast use a solid finish. The demo respects reduced motion. Its existing webfonts use system fallbacks offline.

Visual reference supplied by HorizonX. The material hierarchy and press feedback were informed by [Apple’s Liquid Glass design guidance](https://developer.apple.com/videos/play/wwdc2025/219/).
