# 🏎️ NEON OVERDRIVE // Pseudo-3D Retro Neon Arcade Racer

An endless, high-speed highway racing game built using **HTML5 Canvas**, **Vanilla CSS**, and **pure client-side JavaScript**. Featuring a futuristic synthwave/neon aesthetic, glassmorphism interfaces, procedural vector rendering, and real-time synthesized retro audio via the Web Audio API. No external frameworks, builders, or backend required.

---

## 🕹️ Controls Guide

### Keyboard Controls
- **Accelerate**: `W` or `↑` (Arrow Up)
- **Steer Left**: `A` or `←` (Arrow Left)
- **Steer Right**: `D` or `→` (Arrow Right)
- **Brake / Reverse**: `S` or `↓` (Arrow Down)
- **Nitro Boost**: `SPACEBAR` (requires accelerating and active speed)
- **Pause / Resume**: `ESC` or `P`

### Touch / Mobile Controls
- **Steering**: Virtual `◀` (Left) and `▶` (Right) buttons on the bottom-left of the screen.
- **Actions**: Virtual `NITRO` and `BRAKE` buttons on the bottom-right of the screen.
- *Touch controls appear automatically on touch-supported mobile devices and tablets.*

---

## 🚀 Key Features

1. **Pseudo-3D Projection Engine**: Utilizes custom mathematical perspective calculations (similar to classic arcade games like OutRun) to project flat road segments, hills, curves, and side scenery into dynamic 3D screen space on a fast 2D Canvas context.
2. **Procedural Vector Drawing**: To ensure instant loading and zero broken image asset bugs, all vehicles (5 unique sports cars with individual statistics), obstacles, neon palm trees, digital billboards, and collectable coins are drawn in real-time using vectors and canvas gradients.
3. **Programmatic Sound Synthesizer**: Programmed entirely using the browser's Web Audio API. Dynamically synthesizes the engine's RPM gear shifts, nitro hiss, coin pick-up bells, and collision crunch, alongside an 8-beat synthwave sequenced bassline loop that runs in the background.
4. **Day & Night Cycles**: Visual states transition smoothly through day, sunset, and night. Headlights automatically switch on for AI traffic and player cars at night, casting dynamic light cones across the highway.
5. **Weather Conditions**: Dynamic weather engine that introduces rain, screen water droplets, and lightning flashes which illuminate the horizon, impacting handling friction stats.
6. **Garage and Progression**: Earn neon gold coins on the highway to unlock 5 distinct cyber cars in the Garage. Car statistics alter speed thresholds, handling drag, acceleration power, and nitro capacity.
7. **Local Storage Integration**: Saves your high score leaderboard, collected bank coins, unlocked vehicles, and audio preferences across page re-loads without backend databases.

---

## 📂 Project Architecture

```
car-game/
│
├── index.html       # Game structure, overlay panels, menus, and HUD displays
├── style.css        # Responsive styling, neon animations, and glassmorphism layouts
├── script.js        # Core game loop, road engine, audio synthesis, and local storage
└── README.md        # Technical explanation, controls, and deployment instructions
```

---

## 🌐 Deploying to GitHub Pages

Since the codebase is completely client-side and uses relative path bindings, it is optimized for deployment to GitHub Pages.

### Step-by-Step Instructions
1. **Create a GitHub Repository**:
   - Go to [GitHub](https://github.com/) and create a new repository (e.g., `neon-overdrive`).
2. **Commit and Push Code**:
   - Initialize git in your local directory, add the files, and push them to the repository:
     ```bash
     git init
     git add .
     git commit -m "Initial commit of Neon Overdrive Racer"
     git branch -M main
     git remote add origin https://github.com/your-username/neon-overdrive.git
     git push -u origin main
     ```
3. **Configure Pages Settings**:
   - Open your repository page on GitHub.
   - Click on the **Settings** tab in the top navigation bar.
   - Scroll down to the **Pages** menu item in the left sidebar under the "Code and automation" section.
   - Under **Build and deployment**, set the Source to `Deploy from a branch`.
   - Under **Branch**, select `main` (or `master`) and set the folder path to `/ (root)`.
   - Click **Save**.
4. **Play the Game**:
   - In a few minutes, GitHub will build the site and provide a URL (e.g., `https://your-username.github.io/neon-overdrive/`). Open the link in any desktop or mobile browser to start racing!
