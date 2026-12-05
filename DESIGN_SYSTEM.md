# Project Design System & Visual Specification

A complete, standardized design specification covering color palettes, screen backgrounds, card anatomy, spacing scale, gaps, paddings, typography, borders, and interactive feedback.

---

## 1. Global Color Tokens

### 1.1 Brand Foundation
* **Primary Deep Navy**: `#162D4A`
* **Accent Vibrant Orange**: `#E87722`
* **Navy Dark (Surface/Contrast)**: `#0E1E32`
* **Navy Light (Highlights)**: `#23446D`
* **Navy Muted**: `#3A5A80`
* **Orange Dark (Pressed/Active)**: `#D16413`
* **Orange Light (Accents/Highlights)**: `#F38C38`
* **Orange Soft (Tinted Backgrounds)**: `#FFF4EB` / `#FFF7ED`

### 1.2 Surface & Screen Backgrounds
* **Screen Background (Light Mode)**: `#F9FAFB`
* **Screen Background (Dark Mode)**: `#0B131F`
* **Primary Card / Surface (Light Mode)**: `#FFFFFF`
* **Primary Card / Surface (Dark Mode)**: `#162235`
* **Subtle Surface (Light Mode)**: `#F8FAFC`
* **Subtle Surface (Dark Mode)**: `#1E2E44`

### 1.3 Typography Colors
* **Primary Headings & Titles (Light)**: `#0F172A` / `#142C45`
* **Primary Headings & Titles (Dark)**: `#F8FAFC`
* **Secondary Text**: `#64748B`
* **Muted / Caption Text**: `#94A3B8` / `#8B95A5`
* **Inverse Text**: `#FFFFFF` (on dark/navy surfaces) / `#0F172A` (on light surfaces)
* **Accent Link / Interactive Text**: `#E87722`

### 1.4 Status & Feedback Colors
* **Success / Approved / Active**:
  * Foreground: `#10B981`
  * Soft Background (Light): `#EAF7EE`
  * Soft Background (Dark): `#133321`
* **Warning / Pending / In-Progress**:
  * Foreground: `#D97706` / `#F59E0B`
  * Soft Background (Light): `#FFFBEB`
  * Soft Background (Dark): `#451A03`
* **Error / Rejected / Overdue**:
  * Foreground: `#EF4444` / `#DC2626`
  * Soft Background (Light): `#FEF2F2`
  * Soft Background (Dark): `#2A1215`
* **Informational**:
  * Foreground: `#3B82F6`
  * Soft Background (Light): `#EFF6FF`
  * Soft Background (Dark): `#1E3A8A`

### 1.5 Neutral Slate Grayscale
* **Slate 50**: `#F8FAFC`
* **Slate 100**: `#F1F5F9`
* **Slate 200**: `#E2E8F0`
* **Slate 300**: `#CBD5E1`
* **Slate 400**: `#94A3B8`
* **Slate 500**: `#64748B`
* **Slate 600**: `#475569`
* **Slate 700**: `#334155`
* **Slate 800**: `#1E293B`
* **Slate 900**: `#0F172A`

---

## 2. Spacing, Gap & Padding Hierarchy

### 2.1 Spacing Scale
| Token | Value | Primary Usage |
| :--- | :--- | :--- |
| **Micro** | `2px` | Tight text stacking, sub-labels |
| **XS** | `4px` | Metadata icon-to-text spacing, compact badge margins |
| **Grid Base** | `5px` | Primary inter-component gap, list item gap |
| **SM** | `8px` | Badge padding, icon padding, subtle margins |
| **MD** | `10px` | Card vertical padding, header offset |
| **Base** | `12px` | Card horizontal padding, metric padding, input padding |
| **LG** | `16px` | Section margins, container gutters, modal padding |
| **XL** | `20px` | Hero container vertical padding |
| **XXL** | `24px` | Major section division spacing |
| **XXXL** | `32px` | Large hero banners, onboarding spacers |

### 2.2 Screen Container Spacing
* **Screen Horizontal Padding**: `6px` (Standard compact) or `12px` (Expanded)
* **Screen Top Padding**: `5px`
* **Vertical Scroll Gap**: `5px` between consecutive cards and sections
* **Content Padding Bottom**: `24px` to `32px` (safe area clearance)

### 2.3 Gaps & Flex Stacks
* **Card Internal Rows Gap**: `5px`
* **Item-to-Item Gap in List**: `5px`
* **Inline Elements (Icon + Text)**: `4px` to `5px`
* **Header / Row Split Content**: `gap: 5px` with `justifyContent: 'space-between'`
* **Vertical Text Group Gap**: `2px` (Title + Subtitle)

---

## 3. Card Design System

### 3.1 Standard Card Structure
Every card follows a clean, structured visual rhythm with flat borders and distinct separation:

* **Background**:
  * Light Mode: `#FFFFFF`
  * Dark Mode: `#162235`
* **Borders**:
  * Width: `1px`
  * Light Mode Color: `#DDE7ED`
  * Dark Mode Color: `#1E2E44`
* **Corner Radius**: `8px`
* **Padding**:
  * Horizontal: `12px`
  * Vertical: `10px`
* **Internal Gap**: `5px`
* **Elevation / Drop Shadow**: `0` (Strict border-first design system without blurry drop shadows for crisp visual rendering)

### 3.2 Compact / Thumbnail Card
Used for list items, uploaded attachments, and quick selection lists:
* **Background**: `#FFFFFF` (Dark: `#162235`)
* **Border**: `1px` solid `#DDE7ED` (Dark: `#1E2E44`)
* **Corner Radius**: `8px`
* **Padding**: `7px` horizontal, `7px` vertical
* **Internal Gap**: `5px`
* **Layout**: Horizontal row (`flexDirection: 'row'`, `alignItems: 'center'`)

### 3.3 Metric / Stat Card
Used in multi-column metric grids (2 columns):
* **Background**: `#FFFFFF` (Dark: `#162235`)
* **Border**: `1px` solid `#DDE7ED` (Dark: `#1E2E44`)
* **Corner Radius**: `8px`
* **Padding**: `12px`
* **Layout**: Horizontal row with `minHeight: 64px`, `alignItems: 'center'`, `gap: 5px`
* **Icon Box**: `32px × 32px`, `borderRadius: 6px`

### 3.4 Hero / Accent Card
Used for high-contrast key balance displays and top banners:
* **Background**: `#162D4A` (Deep Navy)
* **Corner Radius**: `8px`
* **Padding**: `10px` horizontal, `18px` vertical
* **Min Height**: `146px`
* **Accent Elements**: `rgba(255, 255, 255, 0.14)` button chip background, `rgba(255, 255, 255, 0.1)` divider line

### 3.5 Card Internal Dividers
* **Height**: `1px`
* **Color (Light Mode)**: `#EDF2F7` or `#F1F5F9`
* **Color (Dark Mode)**: `#1E2E44`
* **Vertical Margin**: `1px` to `4px`

---

## 4. Typography Scale & Weights

* **Primary Font Family**: `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`

| Role | Font Size | Line Height | Weight | Color (Light) | Color (Dark) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Hero / Large Heading** | `18px` – `20px` | `24px` | `700` (Bold) | `#0F172A` | `#F8FAFC` |
| **Section Title** | `14px` | `18px` | `700` (Bold) | `#0F172A` | `#F8FAFC` |
| **Card Primary Title** | `13.5px` – `15px` | `18.5px` | `700` (Bold) | `#142C45` | `#F8FAFC` |
| **Numeric Value / Amount** | `14px` – `17px` | `20px` | `700` – `800` | `#162D4A` / `#0F172A` | `#F8FAFC` |
| **Body / Customer Label** | `12.5px` – `13px` | `16px` | `600` – `700` | `#0F172A` | `#F8FAFC` |
| **Supporting / Sub-label** | `11px` – `12px` | `15px` | `500` (Medium) | `#64748B` | `#94A3B8` |
| **Caption / Metadata** | `10.5px` – `11px` | `14px` | `500` – `600` | `#64748B` | `#94A3B8` |
| **Micro Tag / Badge Text** | `8.5px` – `10.5px` | `12px` | `700` – `900` | Contextual | Contextual |

---

## 5. Badges, Tags & Avatars

### 5.1 Status Badges
* **Horizontal Padding**: `8px`
* **Vertical Padding**: `4px`
* **Border Radius**: `6px`
* **Text Properties**: Size `10.5px`, Weight `700`, uppercase/capitalized

### 5.2 Category & Type Tags
* **Background (Light)**: `rgba(22, 45, 74, 0.06)`
* **Background (Dark)**: `rgba(255, 255, 255, 0.08)`
* **Text Color (Light)**: `#162D4A`
* **Text Color (Dark)**: `#93C5FD`
* **Padding**: `6px` horizontal, `2px` vertical
* **Border Radius**: `4px`
* **Text Properties**: Size `10px`, Weight `600`

### 5.3 Circular Avatars & Icon Badges
* **Small Avatar**: `30px × 30px`, `borderRadius: 15px`
  * Background: `rgba(232, 119, 34, 0.12)`
  * Icon Size: `13px`, Color: `#E87722`
* **Standard Avatar**: `38px × 38px`, `borderRadius: 19px`
  * Background: `rgba(232, 119, 34, 0.12)` (Light), `rgba(232, 119, 34, 0.20)` (Dark)
  * Icon / Text Size: `13px`, Color: `#E87722`

### 5.4 Square Thumbnail Badges
* **Thumbnail Box**: `40px × 38px`, `borderRadius: 4px`
* **Border**: `1px` solid `#DDE7ED` (Dark: `#334155`)
* **Background**: `#FFFFFF` (Dark: `#0F1A2A`)

---

## 6. Border Radius Scale

* **Micro / Tag (`xs`)**: `4px` (Used for chips, micro tags, thumbnail containers)
* **Status Badge (`sm`)**: `6px` – `8px` (Used for status pills and input boxes)
* **Card (`md`)**: `8px` (Standard universal card border radius)
* **Medium Container (`lg`)**: `12px` – `16px` (Modals, bottom sheets, alert dialogs)
* **Large Overlay (`xl`)**: `20px` (Top rounded corners for bottom sheets)
* **Pill / Circular (`full`)**: `9999px` (Circular avatars, floating action buttons, pill chips)

---

## 7. Interactive Feedback & Touch States

### 7.1 Press States
* **Card Pressed**:
  * Scale: `0.995` (Subtle tactile compression)
  * Opacity: `0.94`
* **Icon / Action Pressed**:
  * Scale: `0.98`
  * Opacity: `0.78`
* **Button Hit Slop**: `6px` to `8px` all around for enhanced hit target accessibility

### 7.2 Minimum Touch Targets
* **Standard Touch Target**: Minimum `44px × 44px` for buttons, navigation triggers, and interactive icons

---

## 8. Screen Header & Layout Rules

### 8.1 Header Bar
* **Background**: `#FFFFFF` (Light Mode), `#0E1E32` / `#0B131F` (Dark Mode)
* **Border Bottom**: `1px` solid `#E2E8F0` (Dark: `#1E2E44`)
* **Title Alignment**: Centered or left-aligned with `fontSize: 16px` – `18px`, `fontWeight: '700'`

### 8.2 Section Headers
* **Layout**: Horizontal flex row with `justifyContent: 'space-between'`
* **Padding**: `2px` vertical, `2px` horizontal
* **Margin**: `0px` top and bottom (spacing managed by container gaps)
* **Title Text**: `14px`, `fontWeight: '700'`, `#0F172A`
* **Action ("See All")**: `12px`, `fontWeight: '600'`, `#E87722`
