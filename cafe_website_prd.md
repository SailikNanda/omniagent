# Product Requirements Document (PRD)
## Project: Kōhī & Bloom — Next-Gen Immersive Artisan Café Digital Experience

---

## 1. Executive Summary & Vision

### 1.1 Vision Statement
To craft a digital flagship for **Kōhī & Bloom**, an artisanal specialty roastery and cafe. The website transcends conventional restaurant menus by offering an award-winning, sensory web experience that translates the tactile aroma, craft, and tranquility of specialty coffee into digital space using **interactive 3D graphics (Spline / React Three Fiber)**, **fluid Framer Motion animations**, and **hyper-responsive spatial typography**.

### 1.2 Success Metrics (KPIs)
* **Engagement:** Average session duration > 2 minutes 45 seconds.
* **Conversion:** 35% increase in online bean subscriptions and 50% increase in weekend table reservations.
* **Performance:** Lighthouse Performance score ≥ 90 on Desktop, 60fps sustained rendering across modern mobile and desktop devices.
* **Accessibility:** 100% WCAG 2.1 AA compliance with strict `prefers-reduced-motion` fallbacks.

---

## 2. Target Audience & Personas

```
┌───────────────────────────────────────┬──────────────────────────────────────┐
│ The Specialty Purist (Marcus, 31)     │ The Remote Creative (Elena, 27)      │
├───────────────────────────────────────┼──────────────────────────────────────┤
│ • Focus: Single-origin roast profiles,│ • Focus: Aesthetics, cafe seating,   │
│   elevation, processing methods.      │   ambient acoustics, fast reservations│
│ • Key Need: Interactive flavor notes, │ • Key Need: Digital table booking,   │
│   pour-over brew guides, subscription.│   spatial photography, community vibe│
└───────────────────────────────────────┴──────────────────────────────────────┘
```

---

## 3. Information Architecture & Page Journey

```mermaid
flowchart TD
    Home["1. Hero (3D Floating Cup & Steam)"] --> Story["2. 'Crop to Cup' Scroll Parallax"]
    Story --> Menu["3. Interactive 3D Flavor Wheel Menu"]
    Menu --> Ambient["4. Sensory Soundboard (Rain & Espresso)"]
    Ambient --> Reserve["5. Table Booking & Roastery Shop"]
    Reserve --> Footer["6. Live Hours & Spatial Map"]
```

---

## 4. Key Features & Specifications

### 4.1 Hero Section: Spatial 3D Pour-Over & Floating Elements
* **Interactive 3D Hero Element:**
  * Interactive 3D coffee cup / dripper powered by **React Three Fiber (R3F)** or **Spline**.
  * Mouse/Touch parallax: Smooth rotational orbit tracking cursor displacement with physics-based spring damping (`stiffness: 100, damping: 20`).
  * Real-time volumetric steam shader or particle smoke responding to pointer proximity.
* **Kinetic Typography:**
  * Headline: *"Crafted in Silence. Poured with Soul."*
  * Staggered character reveal on entry using Framer Motion variants.
* **Magnetic Call-to-Actions:**
  * "Reserve a Table" (Primary) and "Explore Roasts" (Secondary) with magnetic cursor attraction within a 40px bounding threshold.

### 4.2 Scroll Storytelling: "Crop to Cup" (Framer Motion Parallax)
* **Multi-plane Parallax:**
  * High-resolution editorial photography of Ethiopian Yirgacheffe and Colombian Gesha farms.
  * Image cards with velocity-skew (slight dynamic skew angle on fast scrolling using Framer Motion `useVelocity` and `useTransform`).
  * Horizontal pin-scroll section transitioning through 4 stages: *Harvesting → Fermentation → Roasting → Extraction*.
* **Floating Notes:**
  * Micro-badges indicating tasting notes (*Jasmine, Bergamot, Dark Cacao*) that float upwards on scroll.

### 4.3 The Sensory 3D Menu & Flavor Wheel
* **3D Roast Selector:**
  * Users can toggle between *Filter, Espresso, Cold Brew, and Bakery*.
  * Selecting a roast smoothly animates a 3D bean or cup to reveal origin metadata (Altitude: 1,950m, Varietal: Heirloom, Process: Washed).
* **Interactive Radar Chart (Flavor Wheel):**
  * Visualizes Acidity, Sweetness, Body, Bitterness, and Floral intensity.
  * Smooth SVG path interpolation on tab change.
* **Instant Order / Quick Add:**
  * Slide-over glassmorphic drawer for coffee bean subscriptions (whole bean, fine, coarse grind options).

### 4.4 Spatial Ambient Audio (Optional Sensory Mode)
* Minimalist sound toggle in the corner (*"Ambient Cafe Sound"*).
* Generates subtle low-volume background binaural sounds: gentle rain on glass, warm vinyl turntable crackle, distant espresso bar hum.
* Fully user-activated (autoplay disabled by default) with visual animated soundwave visualizer.

### 4.5 Reservation & Table Booking Flow
* Interactive floor plan / time-slot picker with instant validation.
* Date picker with live availability status.
* Confirmation with instant Apple Wallet / Google Calendar sync link.

---

## 5. Visual Design System & Aesthetics

### 5.1 Color Palette (Modern Organic Obsidian)
* **Background Primary:** `#0C0A09` (Deep Roasted Obsidian)
* **Background Secondary:** `#1C1917` (Charcoal Slate)
* **Accent Primary:** `#C4704F` (Sun-dried Terracotta)
* **Accent Secondary:** `#E7C698` (Warm Crema Foam)
* **Text Main:** `#F5F5F4` (Unbleached Linen)
* **Text Muted:** `#A8A29E` (Stone Dust)

### 5.2 Typography
* **Display / Editorial:** *Playfair Display* / *Ogg* (Italic accents for sophistication).
* **Body & UI:** *Plus Jakarta Sans* / *Inter* (Crisp readability at small sizes).
* **Technical Details (Origins, Elevation, Roasting Dates):** *JetBrains Mono* / *Geist Mono*.

### 5.3 Motion & Physics Tokens
```json
{
  "springDefault": { "type": "spring", "stiffness": 180, "damping": 24, "mass": 0.8 },
  "springSnappy": { "type": "spring", "stiffness": 300, "damping": 30 },
  "smoothTransition": { "ease": [0.16, 1, 0.3, 1], "duration": 0.85 }
}
```

---

## 6. Technical Architecture & Tech Stack

```
┌────────────────────────────────────────────────────────┐
│                        FRONTEND                        │
│  Next.js 15 (App Router) + React 19 + TypeScript      │
├────────────────────────────────────────────────────────┤
│                       ANIMATION                        │
│  • Framer Motion v12 (Scroll triggers, layout IDs)     │
│  • Lenis (Smooth momentum scrolling)                  │
├────────────────────────────────────────────────────────┤
│                       3D GRAPHICS                      │
│  • React Three Fiber (Three.js) / @splinetool/runtime  │
│  • GLTF / WebP compressed 3D assets (< 3.5MB total)    │
├────────────────────────────────────────────────────────┤
│                        STYLING                         │
│  • Tailwind CSS v4 (Glassmorphism & CSS Variables)     │
│  • Lucide Icons (Minimal SVG icons)                   │
└────────────────────────────────────────────────────────┘
```

---

## 7. Performance & Optimization Strategy

1. **3D Asset Budget:**
   * Compressed DRACO GLTF mesh target: `< 1.8MB`.
   * Fallback: If WebGL context creation fails or device is low-memory, seamlessly fall back to an animated WebP/AVIF video canvas loop.
2. **Reduced Motion Compliance:**
   * Detects `window.matchMedia('(prefers-reduced-motion: reduce)')`.
   * Automatically disables scroll skewing, magnetic drift, and auto-rotation of 3D models.
3. **Image Optimization:**
   * Next.js automatic image optimization with `AVIF` and `WebP` multi-resolution `srcset` and CSS blur placeholders.

---

## 8. Implementation Milestones

| Phase | Duration | Deliverables |
|---|---|---|
| **Phase 1: Foundation & Assets** | Week 1 | Design tokens, 3D model modeling/export (Spline/Blender), Lenis + Framer Motion setup |
| **Phase 2: Hero & 3D Integration** | Week 2 | Interactive 3D hero scene, pointer interaction, kinetic typography |
| **Phase 3: Parallax & Storytelling** | Week 3 | "Crop to Cup" horizontal/pinned parallax scroll, flavor wheel radar charts |
| **Phase 4: Commerce & Booking** | Week 4 | Reservation flow, slide-out coffee bean subscription cart |
| **Phase 5: Polish & Lighthouse Audit** | Week 5 | 60fps optimization, mobile gestures, sensory audio, WCAG testing |
