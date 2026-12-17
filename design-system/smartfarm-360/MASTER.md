# Design System Master File

> **LOGIC:** When building a specific page, first check `design-system/pages/[page-name].md`.
> If that file exists, its rules **override** this Master file.
> If not, strictly follow the rules below.

---

**Project:** SmartFarm 360
**Generated:** 2026-12-17 05:51:09
**Category:** Agriculture/Farm Tech
**Design Dials:** Motion 2/10 (Subtle) | Density 8/10 (Dense / Dashboard)

---

## Global Rules

### Color Palette

| Role | Hex | CSS Variable |
|------|-----|--------------|
| Forest / primary | `#173D2D` | `--sf-color-forest-900`, `--color-primary` |
| Forest / deep | `#102D22` | `--sf-color-forest-950` |
| Forest / raised | `#214F39` | `--sf-color-forest-800` |
| Emerald | `#467B56` | `--sf-color-emerald-700`, `--color-secondary` |
| Harvest lime | `#D6EF85` | `--sf-color-harvest-lime`, `--color-highlight` |
| Harvest gold | `#C3924E` | `--sf-color-harvest-gold`, `--color-accent` |
| Sage | `#8CA58A` | `--sf-color-sage-500` |
| Sage surface | `#DFE9D9` | `--sf-color-sage-100` |
| Limestone / page | `#F4F3ED` | `--sf-color-limestone-100`, `--color-background` |
| Limestone / surface | `#FFFEFA` | `--sf-color-limestone-50`, `--color-surface` |
| Workspace canvas | `#EEF0E8` | `--sf-color-workspace` |
| Primary text | `#26362B` | `--sf-color-ink`, `--color-foreground` |
| Secondary text | `#647261` | `--sf-color-muted` |
| Border | `#E2E7DC` | `--sf-color-border`, `--color-border` |
| Focus | `#759D68` | `--sf-color-focus`, `--color-focus` |
| Positive | `#3F7951` | `--sf-color-positive` |
| Warning | `#986624` | `--sf-color-warning` |
| Destructive | `#A95849` | `--sf-color-danger` |

**Color Notes:** Forest green anchors navigation and primary actions. Harvest lime is reserved for high-emphasis highlights; harvest gold is used for secondary data accents. Limestone and sage keep operational pages calm and legible.

### Typography

- **Heading Font:** Manrope
- **Body Font:** DM Sans
- **Mood:** clear, confident, contemporary, approachable
- **Best For:** Farm operations, dashboards, data tables, and reports
- **Google Fonts:** [Manrope + DM Sans](https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap)

**CSS Import:**
```css
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap');
```

### Spacing Variables

*Density: 8/10 — Dense / Dashboard*

| Token | Value | Usage |
|-------|-------|-------|
| `--space-xs` | `2px` / `0.125rem` | Tight gaps |
| `--space-sm` | `4px` / `0.25rem` | Icon gaps, inline spacing |
| `--space-md` | `8px` / `0.5rem` | Standard padding |
| `--space-lg` | `12px` / `0.75rem` | Section padding |
| `--space-xl` | `16px` / `1rem` | Large gaps |
| `--space-2xl` | `24px` / `1.5rem` | Section margins |
| `--space-3xl` | `32px` / `2rem` | Hero padding |
| `--sf-space-1` | `4px` | Tight spacing |
| `--sf-space-2` | `8px` | Control gaps |
| `--sf-space-3` | `12px` | Compact component spacing |
| `--sf-space-4` | `16px` | Standard component spacing |
| `--sf-space-5` | `24px` | Section spacing |
| `--sf-space-6` | `32px` | Page and hero spacing |

### Shadow Depths

| Token | Value | Usage |
|-------|-------|-------|
| `--sf-shadow-card` | `0 10px 32px rgba(20,45,27,0.055)` | Standard panels and cards |
| `--sf-shadow-popover` | `0 24px 60px rgba(13,38,22,0.18)` | Dropdowns and popovers |
| `--sf-shadow-hover` | `0 18px 42px rgba(20,45,27,0.10)` | Hovered cards |

---

## Component Specs

### Buttons

```css
/* Primary Button */
.btn-primary {
  background: #173D2D;
  color: white;
  padding: 12px 24px;
  border-radius: 10px;
  font-weight: 600;
  transition: background 160ms ease, box-shadow 220ms ease;
  cursor: pointer;
}

.btn-primary:hover {
  background: #214F39;
}

/* Secondary Button */
.btn-secondary {
  background: transparent;
  color: #173D2D;
  border: 1px solid #173D2D;
  padding: 12px 24px;
  border-radius: 10px;
  font-weight: 600;
  transition: all 200ms ease;
  cursor: pointer;
}
```

### Cards

```css
.card {
  background: #FFFEFA;
  border: 1px solid #E2E7DC;
  border-radius: 16px;
  padding: 24px;
  box-shadow: var(--sf-shadow-card);
}
```

### Inputs

```css
.input {
  padding: 12px 16px;
  border: 1px solid #E2E7DC;
  border-radius: 10px;
  font-size: 16px;
  transition: border-color 200ms ease;
}

.input:focus {
  border-color: #759D68;
  outline: none;
  box-shadow: 0 0 0 3px rgba(117,157,104,0.15);
}
```

### Modals

```css
.modal-overlay {
  background: rgba(0, 0, 0, 0.5);
  backdrop-filter: blur(4px);
}

.modal {
  background: white;
  border-radius: 18px;
  padding: 28px;
  box-shadow: var(--sf-shadow-popover);
  max-width: 500px;
  width: 90%;
}
```

---

## Style Guidelines

**Style:** Premium agricultural SaaS

**Keywords:** Forest green, harvest lime, limestone, sage, calm data, purposeful spacing, and farm-first clarity

**Best For:** Farm-management software, agricultural operations, and multi-farm dashboards

**Key Effects:** 10px control radii, 16px card radii, restrained sage borders, and soft low-contrast shadows

### Page Pattern

**Pattern Name:** Feature-Rich Showcase

- **Conversion Strategy:** Clear feature hierarchy. One key message per card. Strong CTA repetition.
- **CTA Placement:** Hero (sticky) + After features + Bottom
- **Section Order:** Hero (value prop) > Feature grid/cards (4-6) > Use cases or benefits > Social proof or logos > CTA

---

## Motion

**Scroll Reveal** (Subtle) — Trigger: scroll (viewport enter) | Duration: 300-400ms | Easing: `power1.out`

```js
gsap.from(el, { opacity: 0, y: 12, duration: 0.35, ease: 'power1.out', scrollTrigger: { trigger: el, start: 'top 90%', toggleActions: 'play none none reverse' } });
```

**Framework notes:** Requires the ScrollTrigger plugin registered once via gsap.registerPlugin(ScrollTrigger); Use matchMedia('(prefers-reduced-motion: reduce)') to skip non-essential motion and render the final state immediately

- ✅ Keep the y offset small (8-16px) so it reads as a fade, not a slide
- ❌ Don't reveal below-the-fold content needed for SEO/crawlers as invisible-by-default without a no-JS fallback
- ⚡ toggleActions 'play none none reverse' avoids re-triggering on every scroll direction change

---

## Anti-Patterns (Do NOT Use)

- ❌ Generic design
- ❌ Ignored accessibility
- ❌ AI purple/pink gradients

### Additional Forbidden Patterns

- ❌ **Emojis as icons** — Use SVG icons (Heroicons, Lucide, Simple Icons)
- ❌ **Missing cursor:pointer** — All clickable elements must have cursor:pointer
- ❌ **Layout-shifting hovers** — Avoid scale transforms that shift layout
- ❌ **Low contrast text** — Maintain 4.5:1 minimum contrast ratio
- ❌ **Instant state changes** — Always use transitions (150-300ms)
- ❌ **Invisible focus states** — Focus states must be visible for a11y

---

## Pre-Delivery Checklist

Before delivering any UI code, verify:

- [ ] No emojis used as icons (use SVG instead)
- [ ] All icons from consistent icon set (Heroicons/Lucide)
- [ ] `cursor-pointer` on all clickable elements
- [ ] Hover states with smooth transitions (150-300ms)
- [ ] Light mode: text contrast 4.5:1 minimum
- [ ] Focus states visible for keyboard navigation
- [ ] `prefers-reduced-motion` respected
- [ ] Responsive: 375px, 768px, 1024px, 1440px
- [ ] No content hidden behind fixed navbars
- [ ] No horizontal scroll on mobile
