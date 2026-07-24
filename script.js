/* ==========================================================================
   CITY DRIVER 3D DRIVING SIMULATOR ENGINE
   Vanilla Javascript with Three.js, Canvas, and Web Audio API Synthesizer
   ========================================================================== */

// --- Game Configurations & Constants ---
const MAP_GRID_SIZE = 5;          // 5x5 blocks grid
const GRID_SPACING = 100;         // Distance between intersections in world units
const ROAD_WIDTH = 14;            // Road width (2 lanes total, 7 units each side)
const BLOCK_SIZE = 86;            // Width of building blocks (GRID_SPACING - ROAD_WIDTH)
const COLLISION_LIMIT = 42;       // Half block collision limit (BLOCK_SIZE / 2 - small buffer)

const CARS = [
    {
        name: "SEDAN-200",
        desc: "Compact urban sedan. Good handling and fuel efficiency.",
        color: 0x00f0ff, // Cyan
        maxSpeed: 60,    // km/h
        accel: 6,
        handling: 1.0,
        fuelCap: 100,
        cost: 0
    },
    {
        name: "SUV-X",
        desc: "Heavy 4x4 SUV. Sturdy body but high fuel consumption.",
        color: 0xfff000, // Yellow
        maxSpeed: 70,
        accel: 8,
        handling: 0.8,
        fuelCap: 120,
        cost: 200
    },
    {
        name: "SPORTS-GT",
        desc: "High-performance sports coupe. Fast acceleration, responsive.",
        color: 0xff007f, // Pink
        maxSpeed: 90,
        accel: 12,
        handling: 1.2,
        fuelCap: 80,
        cost: 500
    },
    {
        name: "CAB-Y",
        desc: "Classic urban yellow cab. Excellent brakes and soft ride.",
        color: 0xffa500, // Orange
        maxSpeed: 65,
        accel: 7,
        handling: 0.95,
        fuelCap: 90,
        cost: 800
    },
    {
        name: "APEX-DRIVE",
        desc: "Futuristic electric hypercar. Rapid torque, sensitive controls.",
        color: 0x39ff14, // Neon Green
        maxSpeed: 110,
        accel: 16,
        handling: 1.4,
        fuelCap: 70,
        cost: 1500
    }
];

const ACHIEVEMENTS = [
    { id: "license_earned", title: "FIRST LICENSE", desc: "Complete any driving mission", icon: "🚗" },
    { id: "perfect_park", title: "PARKING PRO", desc: "Park with 0 rules violations", icon: "🅿️" },
    { id: "eco_driver", title: "ECO FRIENDLY", desc: "Complete Fuel challenge with >35% fuel left", icon: "🌱" },
    { id: "wealthy_driver", title: "CASH FLOW", desc: "Have 1,000 total coins in reserve", icon: "💰" },
    { id: "car_collector", title: "COLLECTOR", desc: "Unlock 3 vehicles in the garage", icon: "🏎️" },
    { id: "apex_driver", title: "APEX DRIVER", desc: "Unlock the Apex-Drive hypercar", icon: "🏆" }
];

// --- Web Audio API Programmatic Synthesizer ---
class AudioEngine {
    constructor() {
        this.ctx = null;
        this.engineOsc = null;
        this.engineOsc2 = null;
        this.engineGain = null;
        this.engineFilter = null;
        
        this.blinkerOsc = null;
        this.blinkerGain = null;
        
        this.screechOsc = null;
        this.screechGain = null;
        
        this.muted = false;
        this.musicMuted = false;
        this.sfxVol = 0.6;
        this.musicVol = 0.25;
        this.initialized = false;
        this.musicInterval = null;
    }
    
    init() {
        if (this.initialized) return;
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return;
        
        this.ctx = new AudioContextClass();
        this.setupEngine();
        this.setupBlinker();
        this.setupMusic();
        this.initialized = true;
    }
    
    setupEngine() {
        if (!this.ctx) return;
        this.engineOsc = this.ctx.createOscillator();
        this.engineOsc2 = this.ctx.createOscillator();
        this.engineGain = this.ctx.createGain();
        this.engineFilter = this.ctx.createBiquadFilter();
        
        this.engineOsc.type = 'sawtooth';
        this.engineOsc2.type = 'triangle';
        
        this.engineOsc.frequency.setValueAtTime(45, this.ctx.currentTime);
        this.engineOsc2.frequency.setValueAtTime(22.5, this.ctx.currentTime);
        
        this.engineFilter.type = 'lowpass';
        this.engineFilter.frequency.setValueAtTime(150, this.ctx.currentTime);
        
        this.engineGain.gain.setValueAtTime(0.0, this.ctx.currentTime);
        
        this.engineOsc.connect(this.engineFilter);
        this.engineOsc2.connect(this.engineFilter);
        this.engineFilter.connect(this.engineGain);
        this.engineGain.connect(this.ctx.destination);
        
        this.engineOsc.start();
        this.engineOsc2.start();
    }
    
    updateEngine(speed, maxSpeed, pedalActive, gear) {
        if (!this.ctx || !this.initialized || this.muted) return;
        
        const ratio = Math.abs(speed) / maxSpeed;
        
        // Simulating 4-speed gear box pitches
        let gearNum = 1;
        let rpmRatio = ratio;
        if (gear === 'D') {
            if (ratio < 0.25) {
                gearNum = 1;
                rpmRatio = ratio / 0.25;
            } else if (ratio < 0.5) {
                gearNum = 2;
                rpmRatio = (ratio - 0.25) / 0.25;
            } else if (ratio < 0.75) {
                gearNum = 3;
                rpmRatio = (ratio - 0.5) / 0.25;
            } else {
                gearNum = 4;
                rpmRatio = (ratio - 0.75) / 0.25;
            }
        } else if (gear === 'R') {
            gearNum = 1;
            rpmRatio = ratio * 1.5;
        } else {
            // Neutral / Park idle
            rpmRatio = pedalActive ? 0.6 : 0.0;
        }
        
        const rpm = 800 + rpmRatio * 3200 + (pedalActive ? 300 : 0);
        
        // Pitch shift formula
        const pitch = 30 + (rpm / 4000) * 80;
        this.engineOsc.frequency.setTargetAtTime(pitch, this.ctx.currentTime, 0.06);
        this.engineOsc2.frequency.setTargetAtTime(pitch * 0.5, this.ctx.currentTime, 0.06);
        
        // Lowpass filter frequency opens up on higher throttle/speed
        const filterFreq = 120 + (rpm / 4000) * 450;
        this.engineFilter.frequency.setTargetAtTime(filterFreq, this.ctx.currentTime, 0.05);
        
        // Gain volume increases on higher RPM
        const vol = 0.06 + (rpm / 4000) * 0.12;
        this.engineGain.gain.setTargetAtTime(vol * this.sfxVol, this.ctx.currentTime, 0.08);
    }
    
    setupBlinker() {
        // Ticking audio setup
        this.blinkerGain = this.ctx.createGain();
        this.blinkerGain.gain.setValueAtTime(0, this.ctx.currentTime);
        this.blinkerGain.connect(this.ctx.destination);
    }
    
    playBlinkerSound(tick) {
        if (!this.ctx || !this.initialized || this.muted) return;
        const now = this.ctx.currentTime;
        
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        
        osc.type = 'sine';
        osc.frequency.setValueAtTime(tick ? 800 : 600, now);
        
        gain.gain.setValueAtTime(this.sfxVol * 0.12, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
        
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.start(now);
        osc.stop(now + 0.05);
    }
    
    playShiftClick() {
        if (!this.ctx || !this.initialized || this.muted) return;
        const now = this.ctx.currentTime;
        
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(80, now + 0.06);
        
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(300, now);
        
        gain.gain.setValueAtTime(this.sfxVol * 0.35, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.start(now);
        osc.stop(now + 0.08);
    }
    
    playBrakeScreech(active) {
        if (!this.ctx || !this.initialized || this.muted) return;
        const now = this.ctx.currentTime;
        
        if (active) {
            if (this.screechOsc) return;
            
            this.screechOsc = this.ctx.createOscillator();
            this.screechGain = this.ctx.createGain();
            const filter = this.ctx.createBiquadFilter();
            
            this.screechOsc.type = 'triangle';
            this.screechOsc.frequency.setValueAtTime(2200, now);
            // pitch wobbles slightly
            const oscLFO = this.ctx.createOscillator();
            const lfoGain = this.ctx.createGain();
            oscLFO.frequency.value = 45;
            lfoGain.gain.value = 150;
            oscLFO.connect(lfoGain);
            lfoGain.connect(this.screechOsc.frequency);
            oscLFO.start();
            
            filter.type = 'bandpass';
            filter.frequency.setValueAtTime(2000, now);
            filter.Q.value = 3.0;
            
            this.screechGain.gain.setValueAtTime(0.0, now);
            this.screechGain.gain.linearRampToValueAtTime(this.sfxVol * 0.08, now + 0.15);
            
            this.screechOsc.connect(filter);
            filter.connect(this.screechGain);
            this.screechGain.connect(this.ctx.destination);
            
            this.screechOsc.start();
            this.screechOsc.lfo = oscLFO;
        } else {
            if (this.screechOsc) {
                const src = this.screechOsc;
                const gain = this.screechGain;
                try {
                    gain.gain.cancelScheduledValues(now);
                    gain.gain.setValueAtTime(gain.gain.value, now);
                    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
                    setTimeout(() => {
                        try { 
                            src.stop(); 
                            src.lfo.stop();
                        } catch(e) {}
                    }, 180);
                } catch(e) {}
                this.screechOsc = null;
                this.screechGain = null;
            }
        }
    }
    
    playCrashSound() {
        if (!this.ctx || !this.initialized || this.muted) return;
        const now = this.ctx.currentTime;
        
        // Deep explosion thud
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(90, now);
        osc.frequency.exponentialRampToValueAtTime(20, now + 0.5);
        
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(250, now);
        
        gain.gain.setValueAtTime(this.sfxVol * 0.8, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
        
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        
        osc.start(now);
        osc.stop(now + 0.65);
        
        // Crash metal crunch (noise burst)
        const bufferSize = this.ctx.sampleRate * 0.4;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        
        const noiseFilter = this.ctx.createBiquadFilter();
        noiseFilter.type = 'bandpass';
        noiseFilter.frequency.setValueAtTime(450, now);
        noiseFilter.Q.value = 1.0;
        
        const noiseGain = this.ctx.createGain();
        noiseGain.gain.setValueAtTime(this.sfxVol * 0.7, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        
        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(this.ctx.destination);
        
        noise.start(now);
        noise.stop(now + 0.45);
    }
    
    setupMusic() {
        if (!this.ctx) return;
        const bpm = 110;
        const noteDuration = 60 / bpm / 2; // duration of 8th note (0.27s)
        
        // Simulating chill highway jazz/synth sequence bassline
        const bassNotes = [
            73.42,  73.42,  73.42,  73.42,  // D2
            82.41,  82.41,  82.41,  82.41,  // E2
            65.41,  65.41,  65.41,  65.41,  // C2
            97.99,  97.99,  110.00, 110.00  // G2 -> A2
        ];
        
        let step = 0;
        
        const playStep = () => {
            if (this.muted || this.musicMuted || !this.initialized) return;
            const now = this.ctx.currentTime;
            
            // Bass synthesiser
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            const filter = this.ctx.createBiquadFilter();
            
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(bassNotes[step % bassNotes.length], now);
            
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(180, now);
            
            gain.gain.setValueAtTime(this.musicVol * 0.3, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + noteDuration * 0.85);
            
            osc.connect(filter);
            filter.connect(gain);
            gain.connect(this.ctx.destination);
            
            osc.start(now);
            osc.stop(now + noteDuration);
            
            // Soft programmatic drum hi-hat beat
            if (step % 2 === 1) {
                const hOsc = this.ctx.createOscillator();
                const hGain = this.ctx.createGain();
                const hFilter = this.ctx.createBiquadFilter();
                
                hOsc.type = 'triangle';
                hOsc.frequency.setValueAtTime(10000, now);
                hFilter.type = 'highpass';
                hFilter.frequency.setValueAtTime(9000, now);
                
                hGain.gain.setValueAtTime(this.musicVol * 0.03, now);
                hGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
                
                hOsc.connect(hFilter);
                hFilter.connect(hGain);
                hGain.connect(this.ctx.destination);
                
                hOsc.start(now);
                hOsc.stop(now + 0.04);
            }
            
            step++;
        };
        
        this.musicInterval = setInterval(playStep, noteDuration * 1000);
    }
    
    stop() {
        if (this.musicInterval) {
            clearInterval(this.musicInterval);
            this.musicInterval = null;
        }
        if (this.engineOsc) {
            try { this.engineOsc.stop(); } catch(e) {}
            try { this.engineOsc2.stop(); } catch(e) {}
        }
        this.initialized = false;
    }
}

// --- Main 3D Simulator Game Engine ---
const Game = {
    // Game States
    state: 'loading', // loading, menu, playing, paused, gameover, victory, garage, mission_select
    activeMission: 'parking', // parking, traffic, fuel, speed
    
    // Three.js Core Handles
    scene: null,
    camera: null,
    renderer: null,
    clock: null,
    
    // Interactive 3D Objects
    playerCarGroup: null,
    playerWheels: [], // refs to turn front wheels
    playerCarDetails: null, // chassis mesh for color mapping
    roadPlanes: [],
    buildings: [],
    streetlights: [],
    trafficLights: [],
    parkingZone: null,
    checkpointRing: null,
    aiVehicles: [],
    
    // Physics Mechanics variables
    x: 0,
    z: 0,
    yaw: 0, // car orientation angle
    speed: 0, // current speed in world units/sec
    gear: 'D', // P, R, N, D
    accelInput: 0, // 0 to 1
    brakeInput: 0, // 0 to 1
    steerInput: 0, // steering wheel drag angle (-1 to 1)
    steeringWheelRotation: 0, // visual degree angle
    autoCenterReturn: true,
    
    // Stats & Mission variables
    score: 0,
    violations: 0,
    fuel: 100,
    damage: 0,
    coins: 0,
    bankCoins: 0,
    selectedCarIndex: 0,
    unlockedCars: [0],
    
    // Signals
    blinkerLeft: false,
    blinkerRight: false,
    blinkerTimer: 0,
    blinkerTickState: false,
    headlightsActive: false,
    hazardsActive: false,
    
    // Camera View Modes
    cameraView: 'follow', // follow, cockpit, top
    shakeIntensity: 0,
    
    // Audio engine instance
    audio: null,
    
    // Control key status
    keys: {},
    isSteeringWheelDragging: false,
    steerDragStartAngle: 0,
    steerCurrentAngle: 0,
    
    // Missions Parameters
    parkingTarget: { x: 0, z: 0, yaw: 0 },
    checkpointTarget: { x: 0, z: 0 },
    checkpointsVisited: 0,
    missionTimer: 0,
    distanceDriven: 0,
    lastGridCell: { x: 0, z: 0 }, // track lane changes
    intersectionSignaled: false,
    
    // Garage 3D Rendering sub-engine
    garageScene: null,
    garageCamera: null,
    garageRenderer: null,
    garageCarGroup: null,
    garageAnimationId: null,
    
    // Leaderboards
    highScores: [],
    
    init: function() {
        this.audio = new AudioEngine();
        this.clock = new THREE.Clock();
        
        // Local Storage initializations
        this.loadFromStorage();
        
        // Setup HUD interactions (Drag events steering wheel, pedals)
        this.setupHUDControls();
        this.setupKeyboardListeners();
        this.bindUIEvents();
        
        // Loading animation loop
        this.runLoadingScreen();
    },
    
    // --- Initializers & Loading Screen ---
    runLoadingScreen: function() {
        const loadingBar = document.getElementById('loading-bar-fill');
        let progress = 0;
        
        const loadInterval = setInterval(() => {
            progress += 8;
            if (progress >= 100) {
                progress = 100;
                clearInterval(loadInterval);
                
                // Show Main Menu
                document.getElementById('loading-screen').classList.remove('active');
                this.showScreen('main-menu');
                this.state = 'menu';
            }
            loadingBar.style.width = progress + '%';
        }, 120);
    },
    
    showScreen: function(screenId) {
        document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
        document.getElementById('hud').classList.add('hidden');
        
        // Kill garage 3D animation loop if switching away
        if (screenId !== 'garage-screen' && this.garageAnimationId) {
            cancelAnimationFrame(this.garageAnimationId);
            this.garageAnimationId = null;
        }
        
        if (screenId === 'hud') {
            document.getElementById('hud').classList.remove('hidden');
        } else {
            document.getElementById(screenId).classList.remove('hidden');
        }
        
        if (screenId === 'garage-screen') {
            this.init3DGarage();
        }
    },
    
    // --- 3D THREE.JS WORLD INIT ---
    init3DWorld: function() {
        // Clean up previous elements if restarting
        const canvas = document.querySelector('canvas');
        if (canvas && canvas.id !== 'minimap-canvas') {
            canvas.remove();
        }
        
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x0a0a14);
        
        // Fog for realistic distance falloff
        this.scene.fog = new THREE.FogExp2(0x0a0a14, 0.007);
        
        // Camera setup
        this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
        
        // Renderer setup
        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        document.getElementById('game-container').appendChild(this.renderer.domElement);
        
        // Handle window resizing
        window.removeEventListener('resize', this.onWindowResize);
        window.addEventListener('resize', () => this.onWindowResize());
        
        // Lights
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.25);
        this.scene.add(ambientLight);
        
        // Sun direction light
        const dirLight = new THREE.DirectionalLight(0xffffff, 0.4);
        dirLight.position.set(100, 150, 50);
        dirLight.castShadow = true;
        dirLight.shadow.mapSize.width = 1024;
        dirLight.shadow.mapSize.height = 1024;
        dirLight.shadow.camera.left = -150;
        dirLight.shadow.camera.right = 150;
        dirLight.shadow.camera.top = 150;
        dirLight.shadow.camera.bottom = -150;
        dirLight.shadow.camera.far = 400;
        this.scene.add(dirLight);
        
        // Build City Geometry
        this.buildCityRoadsGrid();
        this.buildCityBlocks();
        this.spawnStreetlights();
        
        // Spawn Player Car
        this.spawnPlayerCar();
        
        // Spawn AI Traffic Cars
        this.spawnAITraffic();
        
        // Initialize active mission elements
        this.initMissionState();
        
        // Reset player variables
        const stats = CARS[this.selectedCarIndex];
        this.x = 0;
        this.z = 20; // start on a road lane
        this.yaw = 0;
        this.speed = 0;
        this.gear = 'D';
        this.fuel = 100;
        this.damage = 0;
        this.violations = 0;
        this.accelInput = 0;
        this.brakeInput = 0;
        this.steerInput = 0;
        this.steeringWheelRotation = 0;
        this.distanceDriven = 0;
        this.missionTimer = 0;
        this.checkpointsVisited = 0;
        this.blinkerLeft = false;
        this.blinkerRight = false;
        this.hazardsActive = false;
        this.intersectionSignaled = false;
        
        // Gear shifter UI update
        this.setGear('D');
        this.updateHUDBlinkerVisuals();
        
        // Play engine synthesis
        this.audio.init();
        this.audio.updateEngine(0, stats.maxSpeed, false, 'D');
        
        this.clock.getDelta(); // reset delta timer
    },
    
    onWindowResize: function() {
        if (this.camera && this.renderer) {
            this.camera.aspect = window.innerWidth / window.innerHeight;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(window.innerWidth, window.innerHeight);
        }
    },
    
    // --- City Generation & Intersections Math ---
    buildCityRoadsGrid: function() {
        // Ground plane (Asphalt)
        const groundGeo = new THREE.PlaneGeometry(1000, 1000);
        const groundMat = new THREE.MeshStandardMaterial({ 
            color: 0x06060c, 
            roughness: 0.9, 
            metalness: 0.1 
        });
        const ground = new THREE.Mesh(groundGeo, groundMat);
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        this.scene.add(ground);
        
        // Grid roads styling: Draw asphalt canvas texture dynamically
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d');
        
        ctx.fillStyle = '#1c1d24'; // Asphalt color
        ctx.fillRect(0, 0, 512, 512);
        
        // Draw dotted white lines (lanes separator)
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.lineWidth = 4;
        ctx.setLineDash([15, 15]);
        
        // NS Lane line
        ctx.beginPath();
        ctx.moveTo(256, 0);
        ctx.lineTo(256, 512);
        ctx.stroke();
        
        // EW Lane line
        ctx.beginPath();
        ctx.moveTo(0, 256);
        ctx.lineTo(512, 256);
        ctx.stroke();
        
        // Solid yellow center dividers
        ctx.strokeStyle = '#ffae00';
        ctx.lineWidth = 6;
        ctx.setLineDash([]);
        
        // NS Divider
        ctx.beginPath();
        ctx.moveTo(251, 0);
        ctx.lineTo(251, 512);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(261, 0);
        ctx.lineTo(261, 512);
        ctx.stroke();
        
        // EW Divider
        ctx.beginPath();
        ctx.moveTo(0, 251);
        ctx.lineTo(512, 251);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, 261);
        ctx.lineTo(512, 261);
        ctx.stroke();
        
        const roadTexture = new THREE.CanvasTexture(canvas);
        roadTexture.wrapS = THREE.RepeatWrapping;
        roadTexture.wrapT = THREE.RepeatWrapping;
        roadTexture.repeat.set(10, 10);
        
        const roadGeo = new THREE.PlaneGeometry(500, 500);
        const roadMat = new THREE.MeshStandardMaterial({ 
            map: roadTexture, 
            roughness: 0.8 
        });
        const road = new THREE.Mesh(roadGeo, roadMat);
        road.rotation.x = -Math.PI / 2;
        road.position.y = 0.01; // sit slightly above ground
        road.receiveShadow = true;
        this.scene.add(road);
    },
    
    buildCityBlocks: function() {
        // Procedurally generated high buildings inside grid blocks
        // Intersections are at 100 unit spacing.
        // Blocks are centered at coordinates gx*100 + 50, gz*100 + 50.
        // Half extent is BLOCK_SIZE / 2 = 43 units.
        
        const blockHalf = BLOCK_SIZE / 2;
        
        const buildMats = [
            new THREE.MeshStandardMaterial({ color: 0x222530, roughness: 0.6, metalness: 0.3 }),
            new THREE.MeshStandardMaterial({ color: 0x181a24, roughness: 0.7, metalness: 0.2 }),
            new THREE.MeshStandardMaterial({ color: 0x2d3240, roughness: 0.5, metalness: 0.4 }),
            new THREE.MeshStandardMaterial({ color: 0x10121a, roughness: 0.8, metalness: 0.1 })
        ];
        
        // Grid intersections range gx, gz in [-2, -1, 0, 1] for 4x4 blocks
        for (let gx = -3; gx <= 2; gx++) {
            for (let gz = -3; gz <= 2; gz++) {
                const blockCenterX = gx * 100 + 50;
                const blockCenterZ = gz * 100 + 50;
                
                // Spawn a few sky scrapers in each block
                const buildingCount = 4 + Math.floor(Math.random() * 3);
                for (let k = 0; k < buildingCount; k++) {
                    const w = 15 + Math.random() * 15;
                    const d = 15 + Math.random() * 15;
                    const h = 40 + Math.random() * 80;
                    
                    // Jitter placement inside the block boundary
                    const offsetX = -20 + Math.random() * 40;
                    const offsetZ = -20 + Math.random() * 40;
                    
                    const posX = blockCenterX + offsetX;
                    const posZ = blockCenterZ + offsetZ;
                    
                    // Clamp inside block boundaries so buildings don't spill onto roads
                    const borderLimit = blockHalf - 5;
                    const cX = Math.min(Math.max(posX, blockCenterX - borderLimit), blockCenterX + borderLimit);
                    const cZ = Math.min(Math.max(posZ, blockCenterZ - borderLimit), blockCenterZ + borderLimit);
                    
                    const geo = new THREE.BoxGeometry(w, h, d);
                    const mat = buildMats[Math.floor(Math.random() * buildMats.length)].clone();
                    
                    // Set emissive windows at night
                    if (Math.random() > 0.3) {
                        mat.emissive = new THREE.Color(Math.random() > 0.5 ? 0xffeaad : 0xadd8e6);
                        mat.emissiveIntensity = 0.1 + Math.random() * 0.35;
                    }
                    
                    const building = new THREE.Mesh(geo, mat);
                    building.position.set(cX, h / 2, cZ);
                    building.castShadow = true;
                    building.receiveShadow = true;
                    
                    this.scene.add(building);
                    this.buildings.push(building);
                }
                
                // Elevated Sidewalk border
                const sidewalkGeo = new THREE.BoxGeometry(BLOCK_SIZE, 0.3, BLOCK_SIZE);
                const sidewalkMat = new THREE.MeshStandardMaterial({ 
                    color: 0x444855, 
                    roughness: 0.9 
                });
                const sidewalk = new THREE.Mesh(sidewalkGeo, sidewalkMat);
                sidewalk.position.set(blockCenterX, 0.15, blockCenterZ);
                sidewalk.receiveShadow = true;
                this.scene.add(sidewalk);
            }
        }
    },
    
    spawnStreetlights: function() {
        // Spawn street lamps along road corridors
        // Placed close to sidewalks. Roads stretch along X and Z axes at 100 intervals.
        const lightGeo = new THREE.CylinderGeometry(0.15, 0.15, 8, 8);
        const poleMat = new THREE.MeshStandardMaterial({ color: 0x2d323b, roughness: 0.5 });
        
        for (let g = -200; g <= 200; g += 100) {
            for (let offset = -180; offset <= 180; offset += 60) {
                if (offset === 0) continue;
                
                // Lamp 1: NS Road sides (X = g, Z = offset)
                this.createLampMesh(g - 8, offset, 0); // West side
                this.createLampMesh(g + 8, offset, Math.PI); // East side
                
                // Lamp 2: EW Road sides (X = offset, Z = g)
                this.createLampMesh(offset, g - 8, -Math.PI/2); // North side
                this.createLampMesh(offset, g + 8, Math.PI/2); // South side
            }
        }
    },
    
    createLampMesh: function(x, z, rotation) {
        const group = new THREE.Group();
        group.position.set(x, 0, z);
        group.rotation.y = rotation;
        
        // Pole
        const poleGeo = new THREE.CylinderGeometry(0.12, 0.18, 9, 8);
        const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a2b30 });
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.y = 4.5;
        pole.castShadow = true;
        group.add(pole);
        
        // Arm
        const armGeo = new THREE.BoxGeometry(1.8, 0.15, 0.15);
        const arm = new THREE.Mesh(armGeo, poleMat);
        arm.position.set(0.8, 9, 0);
        arm.castShadow = true;
        group.add(arm);
        
        // Bulb glow mesh
        const bulbGeo = new THREE.SphereGeometry(0.3, 8, 8);
        const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffea9f });
        const bulb = new THREE.Mesh(bulbGeo, bulbMat);
        bulb.position.set(1.5, 8.8, 0);
        group.add(bulb);
        
        // Actual spotlight pointing down
        const pointLight = new THREE.SpotLight(0xffea9f, 2.5, 20, Math.PI / 4, 0.8, 1);
        pointLight.position.set(1.5, 8.8, 0);
        pointLight.target.position.set(1.5, 0, 0);
        group.add(pointLight);
        group.add(pointLight.target);
        
        this.scene.add(group);
        this.streetlights.push(group);
    },
    
    // --- 3D Procedural Cars modeling ---
    spawnPlayerCar: function() {
        const carStats = CARS[this.selectedCarIndex];
        this.playerCarGroup = this.createCarMesh(carStats.color, true);
        this.scene.add(this.playerCarGroup);
    },
    
    createCarMesh: function(colorHex, isPlayer) {
        const carGroup = new THREE.Group();
        
        // Chassis (Lower Body)
        const chassisGeo = new THREE.BoxGeometry(2.4, 0.6, 4.4);
        const chassisMat = new THREE.MeshStandardMaterial({ 
            color: colorHex, 
            roughness: 0.3, 
            metalness: 0.7 
        });
        const chassis = new THREE.Mesh(chassisGeo, chassisMat);
        chassis.position.y = 0.55;
        chassis.castShadow = true;
        chassis.receiveShadow = true;
        carGroup.add(chassis);
        
        if (isPlayer) {
            this.playerCarDetails = chassis; // reference for garage colors
        }
        
        // Cabin (Upper body windshield)
        const cabinGeo = new THREE.BoxGeometry(2.1, 0.6, 2.4);
        const cabinMat = new THREE.MeshStandardMaterial({ 
            color: 0x05050a, 
            roughness: 0.1, 
            metalness: 0.9,
            transparent: true,
            opacity: 0.7
        });
        const cabin = new THREE.Mesh(cabinGeo, cabinMat);
        cabin.position.set(0, 1.15, -0.2);
        cabin.castShadow = true;
        carGroup.add(cabin);
        
        // Grille & Headlight lenses
        const lightMat = new THREE.MeshBasicMaterial({ color: 0xffffff }); // glowing white
        const brakeLightMat = new THREE.MeshStandardMaterial({ color: 0x990000, emissive: 0x550000 }); // glowing red
        
        // Headlights (Front Left/Right)
        const headL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.15, 0.15), lightMat);
        headL.position.set(-0.9, 0.55, -2.15);
        carGroup.add(headL);
        const headR = headL.clone();
        headR.position.x = 0.9;
        carGroup.add(headR);
        
        // Spotlights pointing forward (for night lighting)
        if (isPlayer) {
            const playerLightL = new THREE.SpotLight(0xfffdf0, 4.0, 40, Math.PI / 5, 0.5, 0.8);
            playerLightL.position.set(-0.9, 0.55, -2.15);
            playerLightL.target.position.set(-0.9, 0, -30);
            playerLightL.castShadow = true;
            carGroup.add(playerLightL);
            carGroup.add(playerLightL.target);
            
            const playerLightR = playerLightL.clone();
            playerLightR.position.x = 0.9;
            playerLightR.target.position.x = 0.9;
            carGroup.add(playerLightR);
            carGroup.add(playerLightR.target);
            
            this.headlights = [playerLightL, playerLightR];
            this.setHeadlights(this.headlightsActive); // off initially
        }
        
        // Tail lights / Brake lights
        const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 0.15), brakeLightMat);
        tailL.position.set(-0.9, 0.55, 2.15);
        carGroup.add(tailL);
        const tailR = tailL.clone();
        tailR.position.x = 0.9;
        carGroup.add(tailR);
        
        if (isPlayer) {
            this.brakeLights = [tailL, tailR];
        }
        
        // Indicator turn signals (Front/Rear Orange)
        const indicatorMat = new THREE.MeshStandardMaterial({ color: 0xff5500, roughness: 0.5 });
        const blinkL_F = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), indicatorMat);
        blinkL_F.position.set(-1.15, 0.55, -2.0);
        carGroup.add(blinkL_F);
        
        const blinkR_F = blinkL_F.clone();
        blinkR_F.position.x = 1.15;
        carGroup.add(blinkR_F);
        
        const blinkL_B = blinkL_F.clone();
        blinkL_B.position.z = 2.0;
        carGroup.add(blinkL_B);
        
        const blinkR_B = blinkR_F.clone();
        blinkR_B.position.z = 2.0;
        carGroup.add(blinkR_B);
        
        if (isPlayer) {
            this.visualBlinkers = {
                L: [blinkL_F, blinkL_B],
                R: [blinkR_F, blinkR_B]
            };
        }
        
        // 4 Wheels
        const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.4, 16);
        wheelGeo.rotateZ(Math.PI / 2); // align cylinders sideways
        const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111115, roughness: 0.9 });
        
        const wheels = [];
        const wheelOffsets = [
            { x: -1.15, y: 0.45, z: -1.35, isFront: true }, // FL
            { x: 1.15, y: 0.45, z: -1.35, isFront: true },  // FR
            { x: -1.15, y: 0.45, z: 1.35, isFront: false }, // BL
            { x: 1.15, y: 0.45, z: 1.35, isFront: false }   // BR
        ];
        
        wheelOffsets.forEach(offset => {
            const wheel = new THREE.Mesh(wheelGeo, wheelMat);
            wheel.position.set(offset.x, offset.y, offset.z);
            wheel.castShadow = true;
            carGroup.add(wheel);
            
            wheels.push(wheel);
            if (isPlayer && offset.isFront) {
                this.playerWheels.push(wheel); // tracks turning yaw
            }
        });
        
        carGroup.wheelsList = wheels;
        return carGroup;
    },
    
    setHeadlights: function(active) {
        if (this.headlights) {
            this.headlights.forEach(light => {
                light.intensity = active ? 4.5 : 0;
            });
            document.getElementById('indicator-headlights').classList.toggle('active', active);
        }
    },
    
    // --- AI Traffic Spawning & Control ---
    spawnAITraffic: function() {
        // Clean up previous AI vehicles
        this.aiVehicles.forEach(v => this.scene.remove(v.mesh));
        this.aiVehicles = [];
        
        let trafficCount = 10;
        if (this.difficulty === 'medium') trafficCount = 18;
        if (this.difficulty === 'hard') trafficCount = 28;
        
        const aiColors = [0xbf1515, 0x1d47a8, 0x228020, 0x6e6e73, 0xd0c410];
        
        // Spawn AI on random lanes in grid
        for (let i = 0; i < trafficCount; i++) {
            const color = aiColors[Math.floor(Math.random() * aiColors.length)];
            const mesh = this.createCarMesh(color, false);
            this.scene.add(mesh);
            
            // Randomly assign a road lane
            // NS roads at intervals -200, -100, 0, 100, 200
            // EW roads at intervals -200, -100, 0, 100, 200
            const isNS = Math.random() > 0.5;
            const gridIdx = -2 + Math.floor(Math.random() * 5); // [-2, -1, 0, 1, 2]
            const roadCoord = gridIdx * 100;
            
            let posX = 0, posZ = 0, targetYaw = 0;
            let currentDir = 'N'; // N, S, E, W
            
            if (isNS) {
                // North-South road.
                // Left lane (going South, Z positive): X = roadCoord + 2.8.
                // Right lane (going North, Z negative): X = roadCoord - 2.8.
                const goSouth = Math.random() > 0.5;
                posX = roadCoord + (goSouth ? 2.8 : -2.8);
                posZ = -220 + Math.random() * 440;
                targetYaw = goSouth ? 0 : Math.PI;
                currentDir = goSouth ? 'S' : 'N';
            } else {
                // East-West road.
                // Left lane (going West, X negative): Z = roadCoord + 2.8.
                // Right lane (going East, X positive): Z = roadCoord - 2.8.
                const goEast = Math.random() > 0.5;
                posX = -220 + Math.random() * 440;
                posZ = roadCoord + (goEast ? -2.8 : 2.8);
                targetYaw = goEast ? Math.PI / 2 : -Math.PI / 2;
                currentDir = goEast ? 'E' : 'W';
            }
            
            mesh.position.set(posX, 0, posZ);
            mesh.rotation.y = targetYaw;
            
            this.aiVehicles.push({
                mesh: mesh,
                speed: 10 + Math.random() * 12, // world units/sec (~30-40 km/h)
                yaw: targetYaw,
                dir: currentDir,
                gridVal: gridIdx,
                isStopping: false,
                isStopped: false,
                roadCoord: roadCoord,
                laneOffset: posX === roadCoord + 2.8 || posZ === roadCoord + 2.8 ? 2.8 : -2.8
            });
        }
    },
    
    updateAITraffic: function(delta) {
        // Traffic lights intersections
        const lightsCycle = (this.missionTimer * 0.1) % 4; // 4 states
        // NS Green, EW Red: 0 to 1.8
        // NS Yellow, EW Red: 1.8 to 2.2
        // NS Red, EW Green: 2.2 to 3.8
        // NS Red, EW Yellow: 3.8 to 4.0
        
        const isNSGreen = lightsCycle < 1.8;
        const isNSYellow = lightsCycle >= 1.8 && lightsCycle < 2.2;
        const isEWGreen = lightsCycle >= 2.2 && lightsCycle < 3.8;
        const isEWYellow = lightsCycle >= 3.8;
        
        this.aiVehicles.forEach(ai => {
            let targetSpeed = ai.speed;
            let currentX = ai.mesh.position.x;
            let currentZ = ai.mesh.position.z;
            
            // 1. Traffic Light Stop check
            // Intersections occur at 100 multiples
            let approachingIntersection = false;
            let nextIntersectionCoord = 0;
            
            if (ai.dir === 'S') {
                // heading south (Z positive)
                nextIntersectionCoord = Math.ceil(currentZ / 100) * 100;
                const distanceToIntersection = nextIntersectionCoord - currentZ;
                if (distanceToIntersection > 0 && distanceToIntersection < 20) {
                    approachingIntersection = true;
                    // Check if light is Red or Yellow
                    if (!isNSGreen && nextIntersectionCoord <= 200 && nextIntersectionCoord >= -200) {
                        // stop line is at Z = nextIntersectionCoord - 10
                        const stopDist = (nextIntersectionCoord - 10) - currentZ;
                        if (stopDist > 0) {
                            targetSpeed = Math.max(0, (stopDist / 10) * ai.speed);
                        } else {
                            targetSpeed = 0;
                        }
                    }
                }
            } else if (ai.dir === 'N') {
                // heading north (Z negative)
                nextIntersectionCoord = Math.floor(currentZ / 100) * 100;
                const distanceToIntersection = currentZ - nextIntersectionCoord;
                if (distanceToIntersection > 0 && distanceToIntersection < 20) {
                    approachingIntersection = true;
                    if (!isNSGreen && nextIntersectionCoord <= 200 && nextIntersectionCoord >= -200) {
                        const stopDist = currentZ - (nextIntersectionCoord + 10);
                        if (stopDist > 0) {
                            targetSpeed = Math.max(0, (stopDist / 10) * ai.speed);
                        } else {
                            targetSpeed = 0;
                        }
                    }
                }
            } else if (ai.dir === 'E') {
                // heading East (X positive)
                nextIntersectionCoord = Math.ceil(currentX / 100) * 100;
                const distanceToIntersection = nextIntersectionCoord - currentX;
                if (distanceToIntersection > 0 && distanceToIntersection < 20) {
                    approachingIntersection = true;
                    if (!isEWGreen && nextIntersectionCoord <= 200 && nextIntersectionCoord >= -200) {
                        const stopDist = (nextIntersectionCoord - 10) - currentX;
                        if (stopDist > 0) {
                            targetSpeed = Math.max(0, (stopDist / 10) * ai.speed);
                        } else {
                            targetSpeed = 0;
                        }
                    }
                }
            } else if (ai.dir === 'W') {
                // heading West (X negative)
                nextIntersectionCoord = Math.floor(currentX / 100) * 100;
                const distanceToIntersection = currentX - nextIntersectionCoord;
                if (distanceToIntersection > 0 && distanceToIntersection < 20) {
                    approachingIntersection = true;
                    if (!isEWGreen && nextIntersectionCoord <= 200 && nextIntersectionCoord >= -200) {
                        const stopDist = currentX - (nextIntersectionCoord + 10);
                        if (stopDist > 0) {
                            targetSpeed = Math.max(0, (stopDist / 10) * ai.speed);
                        } else {
                            targetSpeed = 0;
                        }
                    }
                }
            }
            
            // 2. Car Ahead Collision Avoidance check
            // check distance to player
            const dxPlayer = this.x - currentX;
            const dzPlayer = this.z - currentZ;
            const distPlayer = Math.sqrt(dxPlayer * dxPlayer + dzPlayer * dzPlayer);
            
            let playerInLaneAhead = false;
            if (distPlayer < 24) {
                if (ai.dir === 'S' && Math.abs(dxPlayer) < 2.5 && dzPlayer > 0) playerInLaneAhead = true;
                else if (ai.dir === 'N' && Math.abs(dxPlayer) < 2.5 && dzPlayer < 0) playerInLaneAhead = true;
                else if (ai.dir === 'E' && Math.abs(dzPlayer) < 2.5 && dxPlayer > 0) playerInLaneAhead = true;
                else if (ai.dir === 'W' && Math.abs(dzPlayer) < 2.5 && dxPlayer < 0) playerInLaneAhead = true;
            }
            
            if (playerInLaneAhead) {
                const followDist = distPlayer - 6.5; // car length buffer
                if (followDist > 0) {
                    targetSpeed = Math.min(targetSpeed, (followDist / 15) * ai.speed);
                } else {
                    targetSpeed = 0;
                }
            }
            
            // Check other AI cars ahead
            this.aiVehicles.forEach(other => {
                if (other === ai) return;
                const dxOther = other.mesh.position.x - currentX;
                const dzOther = other.mesh.position.z - currentZ;
                const distOther = Math.sqrt(dxOther * dxOther + dzOther * dzOther);
                
                let otherInLaneAhead = false;
                if (distOther < 25) {
                    if (ai.dir === 'S' && Math.abs(dxOther) < 2.5 && dzOther > 0) otherInLaneAhead = true;
                    else if (ai.dir === 'N' && Math.abs(dxOther) < 2.5 && dzOther < 0) otherInLaneAhead = true;
                    else if (ai.dir === 'E' && Math.abs(dzOther) < 2.5 && dxOther > 0) otherInLaneAhead = true;
                    else if (ai.dir === 'W' && Math.abs(dzOther) < 2.5 && dxOther < 0) otherInLaneAhead = true;
                }
                
                if (otherInLaneAhead) {
                    const followDist = distOther - 6.0;
                    if (followDist > 0) {
                        targetSpeed = Math.min(targetSpeed, (followDist / 15) * ai.speed);
                    } else {
                        targetSpeed = 0;
                    }
                }
            });
            
            // Move AI Car
            let moveSpeed = targetSpeed;
            if (ai.dir === 'S') {
                ai.mesh.position.z += moveSpeed * delta;
                if (ai.mesh.position.z > 250) ai.mesh.position.z = -250; // wrap map
            } else if (ai.dir === 'N') {
                ai.mesh.position.z -= moveSpeed * delta;
                if (ai.mesh.position.z < -250) ai.mesh.position.z = 250;
            } else if (ai.dir === 'E') {
                ai.mesh.position.x += moveSpeed * delta;
                if (ai.mesh.position.x > 250) ai.mesh.position.x = -250;
            } else if (ai.dir === 'W') {
                ai.mesh.position.x -= moveSpeed * delta;
                if (ai.mesh.position.x < -250) ai.mesh.position.x = 250;
            }
            
            // Rotate wheels based on rolling movement
            const rollAngle = (moveSpeed * delta) / 0.45; // dist / tireRadius
            ai.mesh.wheelsList.forEach(w => {
                w.rotation.x += rollAngle;
            });
        });
    },
    
    // --- Intersection Signal cycles visual ---
    updateTrafficLights: function() {
        const lightsCycle = (this.missionTimer * 0.1) % 4; 
        
        let nsColor = 0xff0000, ewColor = 0xff0000;
        if (lightsCycle < 1.8) {
            nsColor = 0x00ff00; // NS Green
        } else if (lightsCycle < 2.2) {
            nsColor = 0xffa500; // NS Yellow
        } else if (lightsCycle < 3.8) {
            ewColor = 0x00ff00; // EW Green
        } else {
            ewColor = 0xffa500; // EW Yellow
        }
        
        // Spawn/Color traffic spheres on grid corners.
        // We will build poles dynamically or create materials once during init
        // For efficiency, we can build light boxes at corners and update material colors here.
        if (this.trafficLightsList) {
            this.trafficLightsList.forEach(l => {
                const color = l.isNS ? nsColor : ewColor;
                l.bulb.material.color.setHex(color);
                l.bulb.material.emissive.setHex(color);
            });
        }
    },
    
    buildTrafficLightsList: function() {
        this.trafficLightsList = [];
        const poleGeo = new THREE.CylinderGeometry(0.1, 0.1, 4.5, 8);
        const poleMat = new THREE.MeshStandardMaterial({ color: 0x111115 });
        
        const bulbGeo = new THREE.SphereGeometry(0.25, 8, 8);
        
        // Grid intersections gx, gz in [-2, -1, 0, 1, 2]
        for (let gx = -2; gx <= 2; gx++) {
            for (let gz = -2; gz <= 2; gz++) {
                const ix = gx * 100;
                const iz = gz * 100;
                
                // Add NS & EW light posts at intersection corners
                const corners = [
                    { dx: -7.5, dz: -7.5, isNS: true, rot: 0 },
                    { dx: 7.5, dz: -7.5, isNS: false, rot: -Math.PI/2 },
                    { dx: 7.5, dz: 7.5, isNS: true, rot: Math.PI },
                    { dx: -7.5, dz: 7.5, isNS: false, rot: Math.PI/2 }
                ];
                
                corners.forEach(corner => {
                    const post = new THREE.Group();
                    post.position.set(ix + corner.dx, 0, iz + corner.dz);
                    post.rotation.y = corner.rot;
                    
                    const pole = new THREE.Mesh(poleGeo, poleMat);
                    pole.position.y = 2.25;
                    post.add(pole);
                    
                    // Box casing
                    const casing = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.2, 0.5), poleMat);
                    casing.position.set(0, 4.5, 0.3);
                    post.add(casing);
                    
                    // Bulbs
                    const bulbMat = new THREE.MeshStandardMaterial({ 
                        color: 0x00ff00, 
                        emissive: 0x00ff00, 
                        emissiveIntensity: 1.0 
                    });
                    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
                    bulb.position.set(0, 4.5, 0.56);
                    post.add(bulb);
                    
                    this.scene.add(post);
                    this.trafficLightsList.push({
                        bulb: bulb,
                        isNS: corner.isNS
                    });
                });
            }
        }
    },
    
    // --- Mission Logic Instantiations ---
    initMissionState: function() {
        // Clean up previous target structures
        if (this.parkingZone) this.scene.remove(this.parkingZone);
        if (this.checkpointRing) this.scene.remove(this.checkpointRing);
        this.parkingZone = null;
        this.checkpointRing = null;
        
        // Setup traffic light bulbs
        this.buildTrafficLightsList();
        
        if (this.activeMission === 'parking') {
            // Spawn random parking zone coordinate. Always aligned along lane of a side road
            const targetIntersects = [-2, -1, 0, 1, 2];
            const gx = targetIntersects[Math.floor(Math.random() * targetIntersects.length)] * 100;
            const gz = targetIntersects[Math.floor(Math.random() * targetIntersects.length)] * 100;
            
            // Offset slightly down road
            const isNS = Math.random() > 0.5;
            let px = gx, pz = gz, pyaw = 0;
            if (isNS) {
                px += 2.8; // lane offset
                pz += 30 + Math.floor(Math.random() * 4) * 10;
                pyaw = 0; // facing South
            } else {
                px += 30 + Math.floor(Math.random() * 4) * 10;
                pz += -2.8; // lane offset
                pyaw = Math.PI / 2; // facing East
            }
            
            this.parkingTarget.x = px;
            this.parkingTarget.z = pz;
            this.parkingTarget.yaw = pyaw;
            
            // 3D mesh yellow slot box
            const parkGeo = new THREE.PlaneGeometry(3.0, 5.0);
            const parkMat = new THREE.MeshBasicMaterial({ 
                color: 0xffea00, 
                transparent: true, 
                opacity: 0.35, 
                side: THREE.DoubleSide 
            });
            this.parkingZone = new THREE.Mesh(parkGeo, parkMat);
            this.parkingZone.rotation.x = -Math.PI / 2;
            this.parkingZone.rotation.z = -pyaw;
            this.parkingZone.position.set(px, 0.05, pz);
            this.scene.add(this.parkingZone);
            
            // Yellow arrow mesh floating above
            const arrowGeo = new THREE.ConeGeometry(1.2, 2.5, 4);
            const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffea00 });
            const arrow = new THREE.Mesh(arrowGeo, arrowMat);
            arrow.position.set(0, 0, 3.5);
            arrow.rotation.x = Math.PI / 2; // point flat down
            this.parkingZone.add(arrow);
            
            document.getElementById('hud-mission-instruction').innerText = "Navigate to the highlighted yellow slot & Shift to P.";
        }
        else if (this.activeMission === 'traffic') {
            document.getElementById('hud-mission-instruction').innerText = "Drive 1000m complying with traffic laws.";
        }
        else if (this.activeMission === 'fuel') {
            // Spawn far destination checkpoint
            this.checkpointTarget.x = (Math.random() > 0.5 ? 150 : -150);
            this.checkpointTarget.z = (Math.random() > 0.5 ? 150 : -150);
            
            this.createCheckpointRingMesh(this.checkpointTarget.x, this.checkpointTarget.z);
            document.getElementById('hud-mission-instruction').innerText = "Reach the green checkpoint before fuel drains.";
        }
        else if (this.activeMission === 'speed') {
            // Speed ring 1 spawn
            this.spawnNextSpeedCheckpoint();
            document.getElementById('hud-mission-instruction').innerText = "Race through checkpoint rings under time limit.";
        }
    },
    
    createCheckpointRingMesh: function(x, z) {
        if (this.checkpointRing) this.scene.remove(this.checkpointRing);
        
        const group = new THREE.Group();
        group.position.set(x, 0.05, z);
        
        const ringGeo = new THREE.RingGeometry(3.5, 4, 32);
        const ringMat = new THREE.MeshBasicMaterial({ color: 0x00ff88, side: THREE.DoubleSide });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        group.add(ring);
        
        const columnGeo = new THREE.CylinderGeometry(3.5, 3.5, 6, 32, 1, true);
        const columnMat = new THREE.MeshBasicMaterial({ 
            color: 0x00ff88, 
            transparent: true, 
            opacity: 0.15, 
            side: THREE.DoubleSide 
        });
        const column = new THREE.Mesh(columnGeo, columnMat);
        column.position.y = 3;
        group.add(column);
        
        this.scene.add(group);
        this.checkpointRing = group;
    },
    
    spawnNextSpeedCheckpoint: function() {
        const spots = [
            { x: 0, z: -120 },
            { x: 100, z: -50 },
            { x: 100, z: 80 },
            { x: -100, z: 80 },
            { x: -150, z: -100 },
            { x: 50, z: 150 },
            { x: -50, z: -150 }
        ];
        
        const next = spots[this.checkpointsVisited % spots.length];
        this.checkpointTarget.x = next.x;
        this.checkpointTarget.z = next.z;
        
        this.createCheckpointRingMesh(next.x, next.z);
    },
    
    // --- HUD Dashboard & Controls Events mapping ---
    setupHUDControls: function() {
        // Pedals listeners
        const gasPedal = document.getElementById('btn-pedal-gas');
        const brakePedal = document.getElementById('btn-pedal-brake');
        
        // Mouse and Touch event gas pedal
        const pressGas = () => { gasPedal.classList.add('pressed'); this.accelInput = 1.0; };
        const releaseGas = () => { gasPedal.classList.remove('pressed'); this.accelInput = 0.0; };
        gasPedal.addEventListener('mousedown', pressGas);
        gasPedal.addEventListener('mouseup', releaseGas);
        gasPedal.addEventListener('mouseleave', releaseGas);
        gasPedal.addEventListener('touchstart', (e) => { e.preventDefault(); pressGas(); });
        gasPedal.addEventListener('touchend', (e) => { e.preventDefault(); releaseGas(); });
        
        // Brake pedal
        const pressBrake = () => { brakePedal.classList.add('pressed'); this.brakeInput = 1.0; };
        const releaseBrake = () => { brakePedal.classList.remove('pressed'); this.brakeInput = 0.0; };
        brakePedal.addEventListener('mousedown', pressBrake);
        brakePedal.addEventListener('mouseup', releaseBrake);
        brakePedal.addEventListener('mouseleave', releaseBrake);
        brakePedal.addEventListener('touchstart', (e) => { e.preventDefault(); pressBrake(); });
        brakePedal.addEventListener('touchend', (e) => { e.preventDefault(); releaseBrake(); });
        
        // Steering wheel drag controls
        const wheel = document.getElementById('steering-wheel-container');
        
        const getAngle = (clientX, clientY) => {
            const rect = wheel.getBoundingClientRect();
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            return Math.atan2(clientY - cy, clientX - cx);
        };
        
        const dragStart = (e) => {
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;
            this.isSteeringWheelDragging = true;
            this.steerDragStartAngle = getAngle(clientX, clientY) - this.steeringWheelRotation * (Math.PI / 180);
        };
        
        const dragMove = (e) => {
            if (!this.isSteeringWheelDragging) return;
            const clientX = e.touches ? e.touches[0].clientX : e.clientX;
            const clientY = e.touches ? e.touches[0].clientY : e.clientY;
            
            let angle = getAngle(clientX, clientY) - this.steerDragStartAngle;
            let deg = angle * (180 / Math.PI);
            
            // Limit steering rotation to 360 degrees left and right (720 total)
            deg = Math.min(Math.max(deg, -360), 360);
            
            this.steeringWheelRotation = deg;
            this.steerInput = deg / 360; // Normalize input -1 to 1
        };
        
        const dragEnd = () => {
            this.isSteeringWheelDragging = false;
        };
        
        wheel.addEventListener('mousedown', dragStart);
        window.addEventListener('mousemove', dragMove);
        window.addEventListener('mouseup', dragEnd);
        
        wheel.addEventListener('touchstart', (e) => { e.preventDefault(); dragStart(e); });
        window.addEventListener('touchmove', dragMove);
        window.addEventListener('touchend', dragEnd);
        
        // Gear options clickables
        document.querySelectorAll('.gear-pos').forEach(gp => {
            gp.addEventListener('click', () => {
                const nextGear = gp.getAttribute('data-gear');
                this.setGear(nextGear);
            });
        });
        
        // Blinkers arrows clickables
        document.getElementById('blinker-l').addEventListener('click', () => {
            this.blinkerLeft = !this.blinkerLeft;
            this.blinkerRight = false;
            this.updateHUDBlinkerVisuals();
            this.audio.playShiftClick();
        });
        document.getElementById('blinker-r').addEventListener('click', () => {
            this.blinkerRight = !this.blinkerRight;
            this.blinkerLeft = false;
            this.updateHUDBlinkerVisuals();
            this.audio.playShiftClick();
        });
        document.getElementById('indicator-headlights').addEventListener('click', () => {
            this.headlightsActive = !this.headlightsActive;
            this.setHeadlights(this.headlightsActive);
            this.audio.playShiftClick();
        });
    },
    
    setGear: function(g) {
        if (this.gear !== g) {
            this.gear = g;
            this.audio.playShiftClick();
            
            // Update UI selector
            document.querySelectorAll('.gear-pos').forEach(gp => {
                gp.classList.toggle('active', gp.getAttribute('data-gear') === g);
            });
            
            const knob = document.getElementById('shifter-knob');
            knob.className = 'gear-' + g;
        }
    },
    
    updateHUDBlinkerVisuals: function() {
        document.getElementById('blinker-l').classList.toggle('active', this.blinkerLeft || this.hazardsActive);
        document.getElementById('blinker-r').classList.toggle('active', this.blinkerRight || this.hazardsActive);
    },
    
    setupKeyboardListeners: function() {
        window.addEventListener('keydown', (e) => {
            this.keys[e.key.toLowerCase()] = true;
            
            // Gears hotkeys
            if (e.key === '1') this.setGear('P');
            if (e.key === '2') this.setGear('R');
            if (e.key === '3') this.setGear('N');
            if (e.key === '4') this.setGear('D');
            
            // Blinkers
            if (e.key.toLowerCase() === 'q') {
                this.blinkerLeft = !this.blinkerLeft;
                this.blinkerRight = false;
                this.updateHUDBlinkerVisuals();
            }
            if (e.key.toLowerCase() === 'e') {
                this.blinkerRight = !this.blinkerRight;
                this.blinkerLeft = false;
                this.updateHUDBlinkerVisuals();
            }
            
            // Headlights
            if (e.key.toLowerCase() === 'h') {
                this.headlightsActive = !this.headlightsActive;
                this.setHeadlights(this.headlightsActive);
            }
            
            // Cycle Camera
            if (e.key.toLowerCase() === 'c') {
                this.cycleCameraView();
            }
        });
        
        window.addEventListener('keyup', (e) => {
            this.keys[e.key.toLowerCase()] = false;
        });
    },
    
    cycleCameraView: function() {
        if (this.cameraView === 'follow') this.cameraView = 'cockpit';
        else if (this.cameraView === 'cockpit') this.cameraView = 'top';
        else this.cameraView = 'follow';
    },
    
    // --- HUD Toast overlays ---
    showToast: function(message) {
        const toast = document.getElementById('hud-toast');
        document.getElementById('toast-message').innerText = message;
        toast.classList.remove('hidden');
        
        // auto hide
        clearTimeout(this.toastTimeout);
        this.toastTimeout = setTimeout(() => {
            toast.classList.add('hidden');
        }, 2200);
    },
    
    // --- Steering Centering & Dynamics ---
    updateSteeringWheelState: function(delta) {
        // If player is not dragging, steer return to center
        if (!this.isSteeringWheelDragging) {
            // keyboard inputs override
            let keyboardSteer = 0;
            if (this.keys['a'] || this.keys['arrowleft']) keyboardSteer = -1.0;
            if (this.keys['d'] || this.keys['arrowright']) keyboardSteer = 1.0;
            
            if (keyboardSteer !== 0) {
                // Steer wheel rotates gradually by keys
                this.steeringWheelRotation += keyboardSteer * 500 * delta; // degrees/sec
                this.steeringWheelRotation = Math.min(Math.max(this.steeringWheelRotation, -360), 360);
                this.steerInput = this.steeringWheelRotation / 360;
            } else if (this.autoCenterReturn) {
                // Return centering
                const returnSpeed = 450; // degrees/sec
                if (this.steeringWheelRotation > 0) {
                    this.steeringWheelRotation = Math.max(0, this.steeringWheelRotation - returnSpeed * delta);
                } else if (this.steeringWheelRotation < 0) {
                    this.steeringWheelRotation = Math.min(0, this.steeringWheelRotation + returnSpeed * delta);
                }
                this.steerInput = this.steeringWheelRotation / 360;
            }
        }
        
        // Visual Rotation SVG steering wheel
        const svgWheel = document.getElementById('steering-wheel');
        if (svgWheel) {
            svgWheel.style.transform = `rotate(${this.steeringWheelRotation}deg)`;
        }
    },
    
    // --- Core Physics Driving Simulation loop ---
    updateCarPhysics: function(delta) {
        const stats = CARS[this.selectedCarIndex];
        
        // Sync pedal inputs with keyboard
        let keyGas = (this.keys['w'] || this.keys['arrowup']) ? 1.0 : 0.0;
        let keyBrake = (this.keys['s'] || this.keys['arrowdown']) ? 1.0 : 0.0;
        
        // Take maximum of screen pedal or keyboard
        const accel = Math.max(this.accelInput, keyGas);
        const brake = Math.max(this.brakeInput, keyBrake);
        
        // Fuel draining
        if (this.state === 'playing') {
            const drainRate = 0.5 + accel * 4.5 * (stats.maxSpeed / 70);
            this.fuel = Math.max(0, this.fuel - drainRate * delta * 0.25);
            if (this.fuel <= 0 && this.activeMission === 'fuel') {
                this.terminateMission('Ran out of fuel.');
                return;
            }
        }
        
        // Apply engine speed torque
        let targetAccel = 0;
        const dragFriction = 1.2 * stats.handling;
        const maxVelocity = stats.maxSpeed / 3.6; // convert to world units/sec (~16-30 m/s)
        
        if (this.gear === 'D') {
            if (accel > 0) {
                targetAccel = stats.accel * accel;
            }
            // roll friction
            this.speed -= dragFriction * delta;
            this.speed += targetAccel * delta;
            this.speed = Math.min(Math.max(this.speed, 0), maxVelocity);
            
            // Braking applies high friction
            if (brake > 0) {
                this.speed = Math.max(0, this.speed - stats.accel * 4 * brake * delta);
                this.audio.playBrakeScreech(this.speed > 5);
            } else {
                this.audio.playBrakeScreech(false);
            }
        } 
        else if (this.gear === 'R') {
            if (accel > 0) {
                targetAccel = -stats.accel * 0.5 * accel; // half speed reverse torque
            }
            this.speed += dragFriction * delta;
            this.speed += targetAccel * delta;
            this.speed = Math.max(Math.min(this.speed, 0), -maxVelocity * 0.35); // reverse speed cap
            
            // Braking reverse
            if (brake > 0) {
                this.speed = Math.min(0, this.speed + stats.accel * 4 * brake * delta);
                this.audio.playBrakeScreech(this.speed < -5);
            } else {
                this.audio.playBrakeScreech(false);
            }
        } 
        else if (this.gear === 'N') {
            // Roll to stop under friction
            if (this.speed > 0) {
                this.speed = Math.max(0, this.speed - dragFriction * delta);
            } else if (this.speed < 0) {
                this.speed = Math.min(0, this.speed + dragFriction * delta);
            }
            
            if (brake > 0) {
                if (this.speed > 0) this.speed = Math.max(0, this.speed - stats.accel * 4 * brake * delta);
                else this.speed = Math.min(0, this.speed + stats.accel * 4 * brake * delta);
            }
            this.audio.playBrakeScreech(false);
        } 
        else if (this.gear === 'P') {
            // Locked brakes
            this.speed = 0;
            this.audio.playBrakeScreech(false);
        }
        
        // Sound updates engine RPM pitch
        this.audio.updateEngine(this.speed * 3.6, stats.maxSpeed, accel > 0, this.gear);
        
        // 2. Yaw Turn rotation updates
        // Front tires turn angle
        const maxSteerAngle = 0.6 * stats.handling; // rad
        const steerAngle = this.steerInput * maxSteerAngle;
        
        // Yaw turning rate is proportional to velocity (Ackermann turning model approximation)
        if (Math.abs(this.speed) > 0.1) {
            const turningRadiusFactor = steerAngle * (this.speed / 10);
            this.yaw -= turningRadiusFactor * delta;
        }
        
        // Rotate player car front wheels mesh FL/FR
        this.playerWheels.forEach(w => {
            w.rotation.y = steerAngle;
        });
        
        // Rotate all wheels around axis relative to rolling distance
        const rollAngle = (this.speed * delta) / 0.45; // dist / tireRadius
        if (this.playerCarGroup) {
            this.playerCarGroup.wheelsList.forEach(w => {
                w.rotation.x += rollAngle;
            });
        }
        
        // 3. Move Player Position coords
        const prevX = this.x;
        const prevZ = this.z;
        
        this.x += this.speed * Math.sin(this.yaw) * delta;
        this.z += this.speed * Math.cos(this.yaw) * delta;
        
        // Track stats distance
        if (this.state === 'playing' && this.speed > 0.5) {
            this.distanceDriven += this.speed * delta;
            
            // Check traffic rules progress distance
            if (this.activeMission === 'traffic') {
                if (this.distanceDriven >= 1000) {
                    this.completeMission();
                }
            }
        }
        
        // 4. Boundary Maps limits & Intersections block collisions checks
        // Mathematical grid checks (BLOCK_SIZE centers at 100 spacings)
        const cellX = Math.round(this.x / 100);
        const cellZ = Math.round(this.z / 100);
        
        let collisionTriggered = false;
        
        // Map boundary borders limits (Map extends from -250 to 250)
        if (Math.abs(this.x) > 245 || Math.abs(this.z) > 245) {
            collisionTriggered = true;
        }
        
        // Check blocks grid boundaries
        const localX = this.x - cellX * 100;
        const localZ = this.z - cellZ * 100;
        
        // Sidewalk edge is at Math.abs(localX) > ROAD_WIDTH/2 (7.0 units) and Math.abs(localZ) > ROAD_WIDTH/2 (7.0 units)
        // Sidewalk collision box
        if (Math.abs(localX) > (ROAD_WIDTH / 2) && Math.abs(localZ) > (ROAD_WIDTH / 2)) {
            collisionTriggered = true;
        }
        
        // Handle physical collision
        if (collisionTriggered) {
            // Bounce off: push back to previous coordinates and set speed to 0
            this.x = prevX;
            this.z = prevZ;
            
            if (Math.abs(this.speed) > 2) {
                // sound
                this.audio.playCrashSound();
                this.shakeIntensity = 0.4;
                
                // apply damage
                const dmgAmount = Math.round(Math.abs(this.speed) * 1.5);
                this.damage = Math.min(100, this.damage + dmgAmount);
                this.violations++;
                this.coins = Math.max(0, this.coins - 25);
                this.showToast("COLLISION DAMAGE! -25 COINS");
                
                if (this.damage >= 100) {
                    this.terminateMission("Vehicle destroyed.");
                    return;
                }
            }
            this.speed = 0;
        }
        
        // Check collision with AI traffic cars
        this.aiVehicles.forEach(ai => {
            const dx = ai.mesh.position.x - this.x;
            const dz = ai.mesh.position.z - this.z;
            const dist = Math.sqrt(dx * dx + dz * dz);
            
            if (dist < 4.6) { // car bounds radii sum
                this.x = prevX;
                this.z = prevZ;
                
                if (Math.abs(this.speed) > 1.5) {
                    this.audio.playCrashSound();
                    this.shakeIntensity = 0.35;
                    this.damage = Math.min(100, this.damage + 20);
                    this.violations++;
                    this.coins = Math.max(0, this.coins - 30);
                    this.showToast("TRAFFIC COLLISION! -30 COINS");
                    
                    if (this.damage >= 100) {
                        this.terminateMission("Vehicle destroyed.");
                        return;
                    }
                }
                this.speed = 0;
            }
        });
        
        // 5. Traffic Rules Intersection Compliance check
        // Player triggers lane intersections tracking
        this.trackIntersectionLights(cellX, cellZ);
        
        // Synchronise Player Mesh position
        if (this.playerCarGroup) {
            this.playerCarGroup.position.set(this.x, 0, this.z);
            this.playerCarGroup.rotation.y = this.yaw;
        }
    },
    
    // --- Traffic Light Intersections running logs ---
    trackIntersectionLights: function(cx, cz) {
        // Red lights grid centers
        // NS roads at intervals -200, -100, 0, 100, 200
        // EW roads at intervals -200, -100, 0, 100, 200
        // Intersection box extent is 8x8 units
        const localX = this.x - cx * 100;
        const localZ = this.z - cz * 100;
        
        // Lights Cycle indicator
        const lightsCycle = (this.missionTimer * 0.1) % 4;
        const isNSRed = lightsCycle >= 2.2;
        const isEWRed = lightsCycle < 2.2;
        
        const inIntersection = Math.abs(localX) < 5.5 && Math.abs(localZ) < 5.5;
        
        // Cross lines boundaries logs
        // Northward going: Z goes negative. Line is at Z = cz*100 + 7
        // Southward going: Z goes positive. Line is at Z = cz*100 - 7
        // Eastward going: X goes positive. Line is at X = cx*100 - 7
        // Westward going: X goes negative. Line is at X = cx*100 + 7
        
        if (inIntersection && this.state === 'playing') {
            if (!this.wasInIntersection) {
                this.wasInIntersection = true;
                this.intersectionSignaled = false;
                
                // Detect red light runner
                // Check vector direction of travel
                const sin = Math.sin(this.yaw);
                const cos = Math.cos(this.yaw);
                
                let runLight = false;
                if (Math.abs(cos) > Math.abs(sin)) {
                    // travel primarily NS (z movement)
                    if (isNSRed) runLight = true;
                } else {
                    // travel primarily EW (x movement)
                    if (isEWRed) runLight = true;
                }
                
                if (runLight && Math.abs(this.speed) > 2) {
                    this.violations++;
                    this.coins = Math.max(0, this.coins - 50);
                    this.showToast("VIOLATION: RAN RED LIGHT! -50 COINS");
                    this.audio.playCrashSound(); // warning buzzer thud
                }
            }
            
            // Check signals compliance logs (Clean turn bonus)
            // If steering and changing lanes/directions
            if (Math.abs(this.steeringWheelRotation) > 120 && !this.intersectionSignaled) {
                // steering wheel turned. Check indicator
                const turnLeft = this.steeringWheelRotation < 0;
                if ((turnLeft && this.blinkerLeft) || (!turnLeft && this.blinkerRight)) {
                    this.coins += 15;
                    this.showToast("CLEAN SIGNALING BONUS! +15 COINS");
                    this.intersectionSignaled = true;
                } else {
                    // no signal
                    this.coins = Math.max(0, this.coins - 10);
                    this.showToast("VIOLATION: FAILED TO SIGNAL! -10 COINS");
                    this.intersectionSignaled = true;
                }
            }
        } 
        else if (!inIntersection) {
            this.wasInIntersection = false;
        }
    },
    
    // --- Mission Goals checking loops ---
    updateMissionGoals: function(delta) {
        if (this.state !== 'playing') return;
        
        this.missionTimer += delta;
        
        if (this.activeMission === 'parking') {
            // Check distance to parking zone
            const dx = this.parkingTarget.x - this.x;
            const dz = this.parkingTarget.z - this.z;
            const dist = Math.sqrt(dx * dx + dz * dz);
            
            // Check alignment (within 0.15 rad / 15 deg)
            const targetYaw = this.parkingTarget.yaw;
            let yawDiff = Math.abs(this.yaw - targetYaw) % (Math.PI * 2);
            if (yawDiff > Math.PI) yawDiff = Math.PI * 2 - yawDiff;
            
            const isAligned = yawDiff < 0.25 || Math.abs(yawDiff - Math.PI) < 0.25; // front or rear parking
            
            if (dist < 2.2 && isAligned) {
                document.getElementById('hud-mission-instruction').innerText = "SPOT ALIGNED! Shift gear to P to finish.";
                
                // If stopped and shift to P
                if (this.speed === 0 && this.gear === 'P') {
                    this.completeMission();
                }
            } else {
                document.getElementById('hud-mission-instruction').innerText = "Navigate to the highlighted yellow slot & Shift to P.";
            }
        } 
        else if (this.activeMission === 'fuel') {
            // Check destination checkpoint ring collision
            const dx = this.checkpointTarget.x - this.x;
            const dz = this.checkpointTarget.z - this.z;
            const dist = Math.sqrt(dx*dx + dz*dz);
            
            if (dist < 5.0) {
                this.completeMission();
            }
        } 
        else if (this.activeMission === 'speed') {
            // Timer check
            const timeLimit = Math.max(0, 45 - this.missionTimer);
            document.getElementById('hud-mission-instruction').innerText = `CHECKPOINTS: ${this.checkpointsVisited} // TIME LEFT: ${timeLimit.toFixed(1)}s`;
            
            if (timeLimit <= 0) {
                this.terminateMission("Time expired.");
                return;
            }
            
            // Check checkpoint collision
            const dx = this.checkpointTarget.x - this.x;
            const dz = this.checkpointTarget.z - this.z;
            const dist = Math.sqrt(dx*dx + dz*dz);
            
            if (dist < 5.0) {
                this.checkpointsVisited++;
                this.coins += 20;
                this.showToast("CHECKPOINT PASS! +20s");
                this.audio.playShiftClick();
                
                // reset timers slightly
                this.missionTimer = Math.max(0, this.missionTimer - 20); // add 20s
                
                this.spawnNextSpeedCheckpoint();
                
                if (this.checkpointsVisited >= 5) {
                    this.completeMission();
                }
            }
        }
    },
    
    completeMission: function() {
        this.state = 'victory';
        this.audio.playShiftClick();
        
        // Calculate scores
        const stats = CARS[this.selectedCarIndex];
        const timeBonus = Math.max(0, 100 - Math.round(this.missionTimer));
        const cleanBonus = Math.max(0, 150 - this.violations * 30);
        
        let earnedCoins = 50 + cleanBonus + Math.round(timeBonus / 2);
        if (earnedCoins < 10) earnedCoins = 10;
        
        this.bankCoins += earnedCoins;
        this.saveCoinsToStorage();
        
        // Achievements check
        this.checkAchievements();
        
        // Show victory modal
        document.getElementById('vic-time').innerText = this.missionTimer.toFixed(1) + 's';
        document.getElementById('vic-bonus').innerText = `+${50 + cleanBonus} COINS`;
        document.getElementById('vic-penalties').innerText = `-${this.violations * 20} COINS`;
        document.getElementById('vic-total').innerText = `${earnedCoins} COINS`;
        
        this.showScreen('victory-screen');
    },
    
    terminateMission: function(reason) {
        this.state = 'gameover';
        this.audio.playCrashSound();
        this.audio.playBrakeScreech(false);
        
        document.getElementById('go-reason').innerText = reason.toUpperCase();
        document.getElementById('go-coins').innerText = this.coins;
        document.getElementById('go-score').innerText = Math.round(this.distanceDriven);
        
        this.showScreen('gameover-screen');
    },
    
    // --- HUD indicators, speedometer updates ---
    updateHUDDashboard: function(delta) {
        const stats = CARS[this.selectedCarIndex];
        
        // Speed ring math
        const speedKmh = Math.abs(Math.round(this.speed * 3.6));
        document.getElementById('hud-speed').innerText = speedKmh;
        
        const maxVal = stats.maxSpeed;
        const offsetMax = 263.8; // 2*PI*42
        const offset = offsetMax - (Math.min(speedKmh, maxVal) / maxVal) * offsetMax;
        document.getElementById('speed-ring').style.strokeDashoffset = offset;
        
        // Fuel / Damage bars
        document.getElementById('gauge-fuel-fill').style.width = this.fuel + '%';
        document.getElementById('gauge-damage-fill').style.width = this.damage + '%';
        
        // Indicators blinks ticking
        this.blinkerTimer += delta;
        if (this.blinkerTimer > 0.5) {
            this.blinkerTimer = 0;
            this.blinkerTickState = !this.blinkerTickState;
            
            const showL = this.blinkerTickState && (this.blinkerLeft || this.hazardsActive);
            const showR = this.blinkerTickState && (this.blinkerRight || this.hazardsActive);
            
            document.getElementById('blinker-l').style.opacity = showL ? 1.0 : 0.2;
            document.getElementById('blinker-r').style.opacity = showR ? 1.0 : 0.2;
            
            // Audio ticking tick-tock
            if (this.blinkerLeft || this.blinkerRight || this.hazardsActive) {
                this.audio.playBlinkerSound(this.blinkerTickState);
            }
            
            // Set 3D visual indicators bulbs
            if (this.visualBlinkers) {
                this.visualBlinkers.L.forEach(b => b.material.color.setHex(showL ? 0xffea00 : 0x442200));
                this.visualBlinkers.R.forEach(b => b.material.color.setHex(showR ? 0xffea00 : 0x442200));
            }
        }
        
        // Brake tail lights brightness indicators
        if (this.brakeLights) {
            const isBraking = this.brakeInput > 0 || (this.keys['s'] || this.keys['arrowdown']);
            this.brakeLights.forEach(b => {
                b.material.color.setHex(isBraking ? 0xff0000 : 0x880000);
                b.material.emissive.setHex(isBraking ? 0xff0000 : 0x330000);
            });
        }
        
        // HUD text values updates
        document.getElementById('hud-score').innerText = this.coins;
        document.getElementById('hud-violations').innerText = this.violations;
        
        // Draw 2D GPS Minimap
        this.drawMinimap2D();
    },
    
    // --- 2D Minimap Canvas Rendering ---
    drawMinimap2D: function() {
        const mCanvas = document.getElementById('minimap-canvas');
        if (!mCanvas) return;
        
        const mCtx = mCanvas.getContext('2d');
        mCtx.fillStyle = '#05060b';
        mCtx.fillRect(0, 0, 120, 120);
        
        // Draw roads grid centered on player coordinates.
        // scale: 1 world unit = 0.5 minimap pixels
        const scale = 0.55;
        const centerX = 60;
        const centerY = 60;
        
        // Road lines drawing
        mCtx.strokeStyle = 'rgba(255,255,255,0.08)';
        mCtx.lineWidth = 14 * scale;
        
        // Draw cross grid road corridors within map scope
        for (let g = -200; g <= 200; g += 100) {
            // NS roads
            let lx = centerX + (g - this.x) * scale;
            mCtx.beginPath();
            mCtx.moveTo(lx, 0);
            mCtx.lineTo(lx, 120);
            mCtx.stroke();
            
            // EW roads
            let lz = centerY + (g - this.z) * scale;
            mCtx.beginPath();
            mCtx.moveTo(0, lz);
            mCtx.lineTo(120, lz);
            mCtx.stroke();
        }
        
        // Draw parking zone GPS or checkpoint target dot
        let targetX = 0, targetZ = 0;
        let showTarget = false;
        
        if (this.activeMission === 'parking') {
            targetX = this.parkingTarget.x;
            targetZ = this.parkingTarget.z;
            showTarget = true;
        } else if (this.activeMission === 'fuel' || this.activeMission === 'speed') {
            targetX = this.checkpointTarget.x;
            targetZ = this.checkpointTarget.z;
            showTarget = true;
        }
        
        if (showTarget) {
            let tx = centerX + (targetX - this.x) * scale;
            let tz = centerY + (targetZ - this.z) * scale;
            
            // Draw waypoint glow
            mCtx.fillStyle = '#fff000';
            mCtx.beginPath();
            mCtx.arc(tx, tz, 4.5, 0, Math.PI * 2);
            mCtx.fill();
            
            // Compass heading needle HUD rotation angle
            const dy = targetZ - this.z;
            const dx = targetX - this.x;
            const angleToTarget = Math.atan2(dy, dx) - this.yaw;
            document.getElementById('compass-needle').style.transform = `rotate(${angleToTarget * (180 / Math.PI) - 90}deg)`;
        }
        
        // Draw AI traffic cars dots
        mCtx.fillStyle = '#ff3b30';
        this.aiVehicles.forEach(ai => {
            let ax = centerX + (ai.mesh.position.x - this.x) * scale;
            let az = centerY + (ai.mesh.position.z - this.z) * scale;
            
            if (ax >= 0 && ax <= 120 && az >= 0 && az <= 120) {
                mCtx.beginPath();
                mCtx.arc(ax, az, 2.0, 0, Math.PI*2);
                mCtx.fill();
            }
        });
        
        // Draw Player Car triangle (centered facing forward direction yaw)
        mCtx.save();
        mCtx.translate(centerX, centerY);
        // relative yaw direction pointing forward
        mCtx.rotate(-this.yaw); 
        
        mCtx.fillStyle = '#00f0ff';
        mCtx.beginPath();
        mCtx.moveTo(0, -5);
        mCtx.lineTo(-3.5, 4);
        mCtx.lineTo(3.5, 4);
        mCtx.closePath();
        mCtx.fill();
        mCtx.restore();
    },
    
    // --- Camera Positioning update follow methods ---
    updateCameraPosition: function(delta) {
        if (!this.playerCarGroup) return;
        
        // Camera shake dampening
        if (this.shakeIntensity > 0) {
            this.shakeIntensity = Math.max(0, this.shakeIntensity - delta * 0.8);
        }
        
        const shakeX = (Math.random() * 2 - 1) * this.shakeIntensity;
        const shakeY = (Math.random() * 2 - 1) * this.shakeIntensity;
        
        if (this.cameraView === 'follow') {
            // Realistic follow lag logic behind player car
            const offsetDist = 11.5;
            const offsetHeight = 4.2;
            
            const targetX = this.x - Math.sin(this.yaw) * offsetDist;
            const targetZ = this.z - Math.cos(this.yaw) * offsetDist;
            const targetY = offsetHeight;
            
            // smooth camera interpolation
            this.camera.position.x += (targetX - this.camera.position.x) * 6 * delta;
            this.camera.position.z += (targetZ - this.camera.position.z) * 6 * delta;
            this.camera.position.y += (targetY - this.camera.position.y) * 6 * delta;
            
            this.camera.lookAt(new THREE.Vector3(this.x, 0.8, this.z));
        } 
        else if (this.cameraView === 'cockpit') {
            // Place camera inside cabin looking through windshield
            const localCamPos = new THREE.Vector3(0, 1.25, -0.4);
            localCamPos.applyMatrix4(this.playerCarGroup.matrixWorld);
            this.camera.position.copy(localCamPos);
            
            // Look forward in direction of travel
            const localLookAt = new THREE.Vector3(0, 1.2, -15);
            localLookAt.applyMatrix4(this.playerCarGroup.matrixWorld);
            this.camera.lookAt(localLookAt);
        } 
        else if (this.cameraView === 'top') {
            // Bird eye view from above
            this.camera.position.set(this.x, 30, this.z);
            this.camera.lookAt(new THREE.Vector3(this.x, 0, this.z));
            this.camera.rotation.z = -this.yaw;
        }
        
        // Apply shaking
        this.camera.position.x += shakeX;
        this.camera.position.y += shakeY;
    },
    
    // --- 3D GARAGE SELECTOR ---
    init3DGarage: function() {
        const container = document.getElementById('garage-car-3d-container');
        if (!container) return;
        
        container.innerHTML = ''; // wipe old canvas
        
        this.garageScene = new THREE.Scene();
        this.garageScene.background = new THREE.Color(0x0e0f15);
        
        this.garageCamera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 100);
        this.garageCamera.position.set(5.5, 3.2, 7.5);
        
        this.garageRenderer = new THREE.WebGLRenderer({ antialias: true });
        this.garageRenderer.setSize(container.clientWidth, container.clientHeight);
        container.appendChild(this.garageRenderer.domElement);
        
        // Lighting
        const ambient = new THREE.AmbientLight(0xffffff, 0.4);
        this.garageScene.add(ambient);
        
        const spot = new THREE.SpotLight(0x00f0ff, 8.0, 30, Math.PI / 4, 0.5, 1);
        spot.position.set(5, 8, 5);
        this.garageScene.add(spot);
        
        const grid = new THREE.GridHelper(20, 20, 0xff007f, 0x222233);
        grid.position.y = -0.55;
        this.garageScene.add(grid);
        
        this.updateGarageCarMesh();
        
        // Animation loop
        const animateGarage = () => {
            if (this.garageCarGroup) {
                this.garageCarGroup.rotation.y += 0.007; // rotate slowly
            }
            if (this.garageRenderer && this.garageCamera) {
                this.garageRenderer.render(this.garageScene, this.garageCamera);
            }
            this.garageAnimationId = requestAnimationFrame(animateGarage);
        };
        
        animateGarage();
    },
    
    updateGarageCarMesh: function() {
        if (this.garageCarGroup) {
            this.garageScene.remove(this.garageCarGroup);
        }
        
        const carStats = CARS[this.selectedCarIndex];
        this.garageCarGroup = this.createCarMesh(carStats.color, false);
        this.garageCarGroup.position.set(0, 0, 0);
        this.garageScene.add(this.garageCarGroup);
        
        // Sync HTML panels stats
        document.getElementById('selected-car-name').innerText = carStats.name;
        document.getElementById('car-description').innerText = carStats.desc;
        
        const barSpeed = document.getElementById('stat-bar-speed');
        const barAccel = document.getElementById('stat-bar-accel');
        const barHandle = document.getElementById('stat-bar-handle');
        const barNitro = document.getElementById('stat-bar-nitro'); // fuel capacity
        
        barSpeed.style.width = (carStats.maxSpeed / 110) * 100 + '%';
        barAccel.style.width = (carStats.accel / 16) * 100 + '%';
        barHandle.style.width = (carStats.handling / 1.4) * 100 + '%';
        barNitro.style.width = (carStats.fuelCap / 120) * 100 + '%';
        
        this.updateGaragePurchaseButtons();
    },
    
    updateGaragePurchaseButtons: function() {
        const carStats = CARS[this.selectedCarIndex];
        const btnSelect = document.getElementById('btn-car-select');
        const btnUnlock = document.getElementById('btn-car-unlock');
        
        if (this.unlockedCars.includes(this.selectedCarIndex)) {
            btnSelect.classList.remove('hidden');
            btnUnlock.classList.add('hidden');
            
            // Check if active selection
            const savedSelected = parseInt(localStorage.getItem('city_driver_selected_car') || '0');
            if (savedSelected === this.selectedCarIndex) {
                btnSelect.innerHTML = "<span>SELECTED</span>";
                btnSelect.classList.add('disabled');
            } else {
                btnSelect.innerHTML = "<span>SELECT VEHICLE</span>";
                btnSelect.classList.remove('disabled');
            }
        } else {
            btnSelect.classList.add('hidden');
            btnUnlock.classList.remove('hidden');
            btnUnlock.innerHTML = `<span>UNLOCK FOR ${carStats.cost} COINS</span>`;
            
            // disable unlock if coins are insufficient
            if (this.bankCoins < carStats.cost) {
                btnUnlock.classList.add('disabled');
            } else {
                btnUnlock.classList.remove('disabled');
            }
        }
    },
    
    // --- Data Storage Helpers ---
    loadFromStorage: function() {
        this.bankCoins = parseInt(localStorage.getItem('city_driver_coins') || '100'); // start with 100
        this.selectedCarIndex = parseInt(localStorage.getItem('city_driver_selected_car') || '0');
        
        const unlocked = localStorage.getItem('city_driver_unlocked');
        if (unlocked) {
            this.unlockedCars = JSON.parse(unlocked);
        } else {
            this.unlockedCars = [0];
            localStorage.setItem('city_driver_unlocked', JSON.stringify(this.unlockedCars));
        }
        
        const settings = localStorage.getItem('city_driver_settings');
        if (settings) {
            const config = JSON.parse(settings);
            this.audio.muted = !config.sfx;
            this.audio.musicMuted = !config.music;
            this.difficulty = config.difficulty || 'easy';
            this.autoCenterReturn = config.steeringReturn !== false;
            
            document.getElementById('btn-audio-toggle').classList.toggle('active', config.sfx);
            document.getElementById('btn-music-toggle').classList.toggle('active', config.music);
            document.getElementById('btn-steering-return').classList.toggle('active', this.autoCenterReturn);
            document.getElementById('btn-steering-return').innerText = this.autoCenterReturn ? 'AUTO-CENTER' : 'MANUAL';
            
            this.updateDifficultySelectorUI(this.difficulty);
        }
        
        const savedScores = localStorage.getItem('city_driver_leaderboard');
        if (savedScores) {
            this.highScores = JSON.parse(savedScores);
        } else {
            this.highScores = [
                { rank: 1, car: "SPORTS-GT", mission: "PARKING TEST", score: 280 },
                { rank: 2, car: "SUV-X", mission: "TRAFFIC COMPLIANCE", score: 210 },
                { rank: 3, car: "SEDAN-200", mission: "FUEL CONSERVATION", score: 150 }
            ];
            localStorage.setItem('city_driver_leaderboard', JSON.stringify(this.highScores));
        }
        
        this.updateGarageCoinText();
    },
    
    saveCoinsToStorage: function() {
        localStorage.setItem('city_driver_coins', this.bankCoins.toString());
        this.updateGarageCoinText();
    },
    
    updateGarageCoinText: function() {
        document.getElementById('garage-coin-count').innerText = this.bankCoins;
    },
    
    checkAchievements: function() {
        let saveTrigger = false;
        const unlockedAchievements = JSON.parse(localStorage.getItem('city_driver_ach_unlocked') || "[]");
        
        const unlock = (id) => {
            if (!unlockedAchievements.includes(id)) {
                unlockedAchievements.push(id);
                saveTrigger = true;
                this.triggerAchievementToast(id);
            }
        };
        
        // 1. License Earned
        unlock("license_earned");
        
        // 2. Perfect Park
        if (this.activeMission === 'parking' && this.violations === 0) {
            unlock("perfect_park");
        }
        
        // 3. Eco Driver
        if (this.activeMission === 'fuel' && this.fuel > 35) {
            unlock("eco_driver");
        }
        
        // 4. Collector / Apex / Banker
        if (this.unlockedCars.length >= 3) unlock("car_collector");
        if (this.unlockedCars.includes(4)) unlock("apex_driver");
        if (this.bankCoins >= 1000) unlock("wealthy_driver");
        
        if (saveTrigger) {
            localStorage.setItem('city_driver_ach_unlocked', JSON.stringify(unlockedAchievements));
        }
    },
    
    triggerAchievementToast: function(id) {
        const item = ACHIEVEMENTS.find(a => a.id === id);
        if (!item) return;
        
        const toast = document.getElementById('achievement-toast');
        document.getElementById('toast-achievement-name').innerText = item.title;
        
        toast.classList.add('show');
        this.audio.playShiftClick();
        
        setTimeout(() => {
            toast.classList.remove('show');
        }, 3200);
    },
    
    // --- HUD Screen Click bindings ---
    bindUIEvents: function() {
        // Start Game
        document.getElementById('btn-start').addEventListener('click', () => {
            this.showScreen('mission-screen');
        });
        
        // Mission Start button handlers
        document.querySelectorAll('.btn-play-mission').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const item = e.target.closest('.mission-item');
                const mType = item.getAttribute('data-mission');
                
                this.activeMission = mType;
                
                this.showScreen('hud');
                this.state = 'playing';
                
                // Init 3D scene elements
                this.init3DWorld();
            });
        });
        
        // Mission item click highlight
        document.querySelectorAll('.mission-item').forEach(mi => {
            mi.addEventListener('click', (e) => {
                if (e.target.closest('button')) return; // let start button fire
                document.querySelectorAll('.mission-item').forEach(i => i.classList.remove('active'));
                mi.classList.add('active');
            });
        });
        
        document.getElementById('btn-mission-back').addEventListener('click', () => {
            this.showScreen('main-menu');
        });
        
        // Back buttons screens
        document.querySelectorAll('.back-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.showScreen('main-menu');
                this.state = 'menu';
            });
        });
        
        // Garage menu
        document.getElementById('btn-garage').addEventListener('click', () => {
            this.showScreen('garage-screen');
        });
        
        // Garage Nav Carousel
        document.getElementById('btn-car-prev').addEventListener('click', () => {
            this.selectedCarIndex = (this.selectedCarIndex - 1 + CARS.length) % CARS.length;
            this.updateGarageCarMesh();
            this.audio.playShiftClick();
        });
        document.getElementById('btn-car-next').addEventListener('click', () => {
            this.selectedCarIndex = (this.selectedCarIndex + 1) % CARS.length;
            this.updateGarageCarMesh();
            this.audio.playShiftClick();
        });
        
        // Select vehicle click
        document.getElementById('btn-car-select').addEventListener('click', (e) => {
            if (e.currentTarget.classList.contains('disabled')) return;
            localStorage.setItem('city_driver_selected_car', this.selectedCarIndex.toString());
            this.updateGaragePurchaseButtons();
            this.audio.playShiftClick();
        });
        
        // Unlock vehicle click
        document.getElementById('btn-car-unlock').addEventListener('click', (e) => {
            if (e.currentTarget.classList.contains('disabled')) return;
            const car = CARS[this.selectedCarIndex];
            
            this.bankCoins -= car.cost;
            this.unlockedCars.push(this.selectedCarIndex);
            
            localStorage.setItem('city_driver_coins', this.bankCoins.toString());
            localStorage.setItem('city_driver_unlocked', JSON.stringify(this.unlockedCars));
            
            this.updateGarageCarMesh();
            this.audio.playShiftClick();
        });
        
        // Highscores
        document.getElementById('btn-highscores').addEventListener('click', () => {
            this.showScreen('highscores-screen');
            this.renderLeaderboardTable();
        });
        document.getElementById('btn-reset-scores').addEventListener('click', () => {
            localStorage.removeItem('city_driver_leaderboard');
            this.highScores = [];
            this.renderLeaderboardTable();
            this.audio.playShiftClick();
        });
        
        // Settings
        document.getElementById('btn-settings').addEventListener('click', () => {
            this.showScreen('settings-screen');
        });
        
        // Settings Audio toggles
        document.getElementById('btn-audio-toggle').addEventListener('click', (e) => {
            const active = e.target.classList.toggle('active');
            this.audio.muted = !active;
            if (active) this.audio.init();
            this.saveSettingsToStorage();
            this.audio.playShiftClick();
        });
        document.getElementById('btn-music-toggle').addEventListener('click', (e) => {
            const active = e.target.classList.toggle('active');
            this.audio.musicMuted = !active;
            this.saveSettingsToStorage();
            this.audio.playShiftClick();
        });
        
        // Steering auto-return setting
        document.getElementById('btn-steering-return').addEventListener('click', (e) => {
            this.autoCenterReturn = !this.autoCenterReturn;
            e.target.classList.toggle('active', this.autoCenterReturn);
            e.target.innerText = this.autoCenterReturn ? 'AUTO-CENTER' : 'MANUAL';
            this.saveSettingsToStorage();
            this.audio.playShiftClick();
        });
        
        // Difficulty selector settings
        document.getElementById('difficulty-easy').addEventListener('click', () => this.setDifficulty('easy'));
        document.getElementById('difficulty-medium').addEventListener('click', () => this.setDifficulty('medium'));
        document.getElementById('difficulty-hard').addEventListener('click', () => this.setDifficulty('hard'));
        
        // Fullscreen toggle setting
        document.getElementById('btn-fullscreen-toggle').addEventListener('click', () => {
            if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen().catch(() => {});
            } else {
                document.exitFullscreen().catch(() => {});
            }
            this.audio.playShiftClick();
        });
        
        // Achievements list popup
        document.getElementById('btn-achievements').addEventListener('click', () => {
            this.showScreen('achievements-screen');
            this.renderAchievementsGrid();
        });
        
        // Instructions manual page
        document.getElementById('btn-instructions').addEventListener('click', () => {
            this.showScreen('instructions-screen');
        });
        
        // Claim Daily coins rewards
        const rewardBtn = document.getElementById('daily-reward-claim-btn');
        rewardBtn.addEventListener('click', () => {
            if (rewardBtn.classList.contains('disabled')) return;
            this.bankCoins += 100;
            this.saveCoinsToStorage();
            this.audio.playShiftClick();
            
            rewardBtn.classList.add('disabled');
            rewardBtn.innerText = "REWARD CLAIMED (+100)";
        });
        
        // Pause Game Overlay triggering
        document.getElementById('btn-hud-pause').addEventListener('click', () => {
            this.state = 'paused';
            this.showScreen('pause-screen');
        });
        document.getElementById('btn-resume').addEventListener('click', () => {
            this.state = 'playing';
            this.showScreen('hud');
            this.clock.getDelta(); // reset clock delta
        });
        document.getElementById('btn-pause-restart').addEventListener('click', () => {
            this.state = 'playing';
            this.showScreen('hud');
            this.init3DWorld();
        });
        document.getElementById('btn-pause-menu').addEventListener('click', () => {
            this.state = 'menu';
            this.showScreen('main-menu');
            this.audio.playShiftClick();
        });
        
        // Victory screening Back Continue
        document.getElementById('btn-victory-continue').addEventListener('click', () => {
            this.showScreen('main-menu');
            this.state = 'menu';
        });
        
        // Game Over buttons
        document.getElementById('btn-gameover-restart').addEventListener('click', () => {
            this.state = 'playing';
            this.showScreen('hud');
            this.init3DWorld();
        });
        document.getElementById('btn-gameover-menu').addEventListener('click', () => {
            this.state = 'menu';
            this.showScreen('main-menu');
        });
        
        // Dynamic aux controls
        document.getElementById('btn-camera-view').addEventListener('click', () => {
            this.cycleCameraView();
            this.audio.playShiftClick();
        });
        document.getElementById('btn-lights-toggle').addEventListener('click', () => {
            this.headlightsActive = !this.headlightsActive;
            this.setHeadlights(this.headlightsActive);
            this.audio.playShiftClick();
        });
        document.getElementById('btn-hazard-toggle').addEventListener('click', (e) => {
            this.hazardsActive = !this.hazardsActive;
            e.currentTarget.classList.toggle('active', this.hazardsActive);
            this.updateHUDBlinkerVisuals();
            this.audio.playShiftClick();
        });
    },
    
    setDifficulty: function(diff) {
        this.difficulty = diff;
        this.updateDifficultySelectorUI(diff);
        this.saveSettingsToStorage();
        this.audio.playShiftClick();
    },
    
    updateDifficultySelectorUI: function(diff) {
        document.querySelectorAll('.selector-group button').forEach(btn => {
            if (btn.id.startsWith('difficulty-')) {
                btn.classList.toggle('active', btn.id === 'difficulty-' + diff);
            }
        });
    },
    
    saveSettingsToStorage: function() {
        const config = {
            sfx: !this.audio.muted,
            music: !this.audio.musicMuted,
            difficulty: this.difficulty,
            steeringReturn: this.autoCenterReturn
        };
        localStorage.setItem('city_driver_settings', JSON.stringify(config));
    },
    
    // --- Render Tables content lists ---
    renderLeaderboardTable: function() {
        const tbody = document.getElementById('leaderboard-body');
        if (!tbody) return;
        
        tbody.innerHTML = '';
        
        this.highScores.forEach((row, i) => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${i+1}</td>
                <td>${row.car}</td>
                <td>${row.mission}</td>
                <td>${row.score} pts</td>
            `;
            tbody.appendChild(tr);
        });
        
        if (this.highScores.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" style="text-align:center">No records. Start driving!</td></tr>';
        }
    },
    
    renderAchievementsGrid: function() {
        const grid = document.getElementById('achievements-grid-container');
        if (!grid) return;
        
        grid.innerHTML = '';
        
        const unlockedList = JSON.parse(localStorage.getItem('city_driver_ach_unlocked') || "[]");
        
        ACHIEVEMENTS.forEach(ach => {
            const isUnlocked = unlockedList.includes(ach.id);
            
            const card = document.createElement('div');
            card.className = `achievement-card ${isUnlocked ? 'unlocked' : 'locked'}`;
            card.innerHTML = `
                <div class="ach-icon">${isUnlocked ? ach.icon : '🔒'}</div>
                <div class="ach-details">
                    <span class="ach-title">${ach.title}</span>
                    <span class="ach-desc">${ach.desc}</span>
                </div>
            `;
            grid.appendChild(card);
        });
    },
    
    // --- Global Game Update ticks loops ---
    animate: function() {
        if (this.state !== 'playing') return;
        
        // Loop framing Three.js updates
        const delta = this.clock.getDelta();
        
        // 1. Steering wheel updates
        this.updateSteeringWheelState(delta);
        
        // 2. Physics & collisions calculations
        this.updateCarPhysics(delta);
        
        // 3. Update AI Traffic positions
        this.updateAITraffic(delta);
        
        // 4. Update Intersection Lights cycles
        this.updateTrafficLights();
        
        // 5. Update Mission timers check
        this.updateMissionGoals(delta);
        
        // 6. Update HUD Speed gauges Dashboard indicators
        this.updateHUDDashboard(delta);
        
        // 7. Update camera track follow pos
        this.updateCameraPosition(delta);
        
        // 8. Render WebGL scene
        if (this.renderer && this.scene && this.camera) {
            this.renderer.render(this.scene, this.camera);
        }
    }
};

// --- Wire main execution loops ---
window.onload = () => {
    Game.init();
    
    // Bind main animation loop
    function mainLoop() {
        requestAnimationFrame(mainLoop);
        Game.animate();
    }
    mainLoop();
};
