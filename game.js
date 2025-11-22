/* game.js - Campus Quest (updated with badge pop animation + mini text)
   Assumes assets exist under assets/... and badge images:
   assets/items/badge1.png, badge2.png, badge3.png
*/

// --- Canvas Setup ---
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// --- DOM screens & controls ---
const homeScreen = document.getElementById('homeScreen');
const characterSelection = document.getElementById('characterSelection');
const startGameBtn = document.getElementById('startGameBtn');
const characterOptions = document.querySelectorAll('.characterOption');

// --- Input & State ---
let keys = {};
let currentMiniGame = 'map';
let player = { x: 100, y: 100, imgObj: null, holding: null };
let currentTask = null;
let showTaskDescription = false;

// --- Assets: characters, tasks, mini-game items ---
const characters = [
    { name: 'Frogzie', img: 'assets/characters/frogzie.png' },
    { name: 'Waddles', img: 'assets/characters/waddles.png' },
    { name: 'Nibbles', img: 'assets/characters/nibbles.png' }
];

let tasks = [
    { x: 150, y: 200, type: 'high', img: 'assets/items/pending_task.png', mini: 'recycling', completed: false },
    { x: 300, y: 400, type: 'low',  img: 'assets/items/pending_task_low.png', mini: 'bus',       completed: false },
    { x: 500, y: 250, type: 'high', img: 'assets/items/pending_task.png', mini: 'safety',    completed: false }
];

// mini-game items
let recyclingItems = [
    { x: 200, y: 150, img: 'assets/items/trash1.png', picked: false },
    { x: 400, y: 300, img: 'assets/items/trash2.png', picked: false }
];
let recyclingBins = [
    { x: 700, y: 100, img: 'assets/items/trash_bin.png' }
];

let busStops = [
    { x: 150, y: 150, visited: false },
    { x: 350, y: 200, visited: false },
    { x: 550, y: 250, visited: false }
];

let safetyStations = [
    { x: 200, y: 150, visited: false },
    { x: 400, y: 350, visited: false }
];

// --- Sounds ---
const clickSound = new Audio('assets/sounds/click.wav');
const pickupSound = new Audio('assets/sounds/pickup.wav');
const dropSound = new Audio('assets/sounds/drop.wav');
const correctSound = new Audio('assets/sounds/correct.wav');
const wrongSound = new Audio('assets/sounds/wrong.wav');
const bgMusic = new Audio('assets/sounds/bg_music.mp3');
bgMusic.loop = true; bgMusic.volume = 0.32;

// --- Images ---
function loadImage(src){ const im = new Image(); im.src = src; return im; }
const mapImg = loadImage('assets/map/campus_map.png');
const miniBGs = {
    recycling: loadImage('assets/mini_games/recycling_bg.png'),
    bus: loadImage('assets/mini_games/busroute_bg.png'),
    safety: loadImage('assets/mini_games/safetyquiz_bg.png')
};

// --- Badges (animation queue) ---
let badgesEarned = []; // array of {img, x, y, opacity, scale, vx, vy, text}
const badgeImages = {
    recycling: loadImage('assets/items/badge1.png'),
    bus: loadImage('assets/items/badge2.png'),
    safety: loadImage('assets/items/badge3.png')
};

// --- Input events ---
document.addEventListener('keydown', e => { keys[e.key] = true; });
document.addEventListener('keyup', e => { keys[e.key] = false; });

// --- UI events: start and character selection ---
startGameBtn.addEventListener('click', () => {
    clickSound.play();
    homeScreen.style.display = 'none';
    characterSelection.style.display = 'flex';
});

characterOptions.forEach(option => {
    option.addEventListener('click', () => {
        const idx = parseInt(option.getAttribute('data-index'), 10);
        player.imgObj = loadImage(characters[idx].img);
        clickSound.play();
        characterSelection.style.display = 'none';
        canvas.style.display = 'block';
        // Start music (may require user gesture)
        bgMusic.play().catch(()=>{/* autoplay blocked until gesture */});
        requestAnimationFrame(gameLoop);
    });
});

// --- Movement ---
function movePlayer() {
    const speed = 4;
    if (keys['ArrowUp'] || keys['w']) player.y -= speed;
    if (keys['ArrowDown'] || keys['s']) player.y += speed;
    if (keys['ArrowLeft'] || keys['a']) player.x -= speed;
    if (keys['ArrowRight'] || keys['d']) player.x += speed;
    player.x = Math.max(0, Math.min(canvas.width - 32, player.x));
    player.y = Math.max(0, Math.min(canvas.height - 32, player.y));
}

// --- Start mini-game when task reached ---
function checkTasksOnMap() {
    for (let t of tasks) {
        if (!t.completed && Math.abs(player.x - t.x) < 30 && Math.abs(player.y - t.y) < 30) {
            // lock task, show description
            t.completed = true;
            currentTask = t;
            showTaskDescription = true;
            currentMiniGame = t.mini;
            return;
        }
    }
}

// --- Show badge (push to queue) ---
function showBadge(type, text) {
    const img = badgeImages[type] || loadImage('assets/items/badge1.png');
    badgesEarned.push({
        img,
        x: canvas.width/2 - 48,
        y: canvas.height/2 - 48,
        opacity: 1,
        scale: 0.6,
        vy: -1.4,
        text: text || '',
        textOpacity: 1
    });
}

// --- Handle mini-game logic & interactions ---
function handleMiniGameLogic() {
    // RECYCLING
    if (currentMiniGame === 'recycling') {
        // highlight nearby items, pick up with SPACE, only one hold
        for (let item of recyclingItems) {
            if (!item.picked && Math.abs(player.x - item.x) < 30 && Math.abs(player.y - item.y) < 30) {
                // near - highlight in drawing stage
                if (!player.holding && keys[' ']) { // pick up
                    player.holding = item;
                    item.picked = true;
                    pickupSound.currentTime = 0; pickupSound.play();
                }
            }
        }
        // drop if holding near bin
        if (player.holding) {
            for (let bin of recyclingBins) {
                if (Math.abs(player.x - bin.x) < 36 && Math.abs(player.y - bin.y) < 36 && keys[' ']) {
                    dropSound.currentTime = 0; dropSound.play();
                    correctSound.currentTime = 0; correctSound.play();
                    // remove holding
                    player.holding = null;
                }
            }
        }
        // completion: all items picked and NOT holding anything
        const allPicked = recyclingItems.every(it => it.picked);
        if (allPicked && !player.holding) {
            // award badge and return to map
            showBadge('recycling', '♻ Recycling Complete!');
            finishMiniGame();
        }
    }

    // BUS ROUTE - require visiting in order
    if (currentMiniGame === 'bus') {
        // find next unvisited stop
        let next = busStops.findIndex(s => !s.visited);
        if (next !== -1) {
            let stop = busStops[next];
            if (Math.abs(player.x - stop.x) < 30 && Math.abs(player.y - stop.y) < 30) {
                stop.visited = true;
                correctSound.currentTime = 0; correctSound.play();
            } else {
                // if player touches a later stop out of order, punish
                for (let i = next+1; i < busStops.length; i++) {
                    if (Math.abs(player.x - busStops[i].x) < 30 && Math.abs(player.y - busStops[i].y) < 30) {
                        wrongSound.currentTime = 0; wrongSound.play();
                        // slight reset
                        player.x = 50; player.y = 50;
                    }
                }
            }
        } else {
            // all visited
            showBadge('bus', '🚌 Bus Route Complete!');
            finishMiniGame();
        }
    }

    // SAFETY
    if (currentMiniGame === 'safety') {
        // visit all correct stations (some could be wrong)
        for (let st of safetyStations) {
            if (!st.visited && Math.abs(player.x - st.x) < 30 && Math.abs(player.y - st.y) < 30) {
                st.visited = true;
                correctSound.currentTime = 0; correctSound.play();
            }
        }
        if (safetyStations.every(s => s.visited)) {
            showBadge('safety', '🚨 Safety Complete!');
            finishMiniGame();
        }
    }
}

// --- Finish mini-game: reset items and return to map ---
function finishMiniGame() {
    // reset state for replay (but keep task marked completed)
    recyclingItems.forEach(i => i.picked = false);
    busStops.forEach(s => s.visited = false);
    safetyStations.forEach(s => s.visited = false);
    player.holding = null;
    currentTask = null;
    showTaskDescription = false;
    currentMiniGame = 'map';
}

// --- Drawing helpers ---
function highlightRect(x,y,w=32,h=32){
    ctx.save();
    ctx.strokeStyle = 'yellow';
    ctx.lineWidth = 3;
    ctx.strokeRect(x-2, y-2, w+4, h+4);
    ctx.restore();
}

function drawMiniGameItems(){
    if (currentMiniGame === 'recycling') {
        for (let it of recyclingItems) if(!it.picked) ctx.drawImage(loadImage(it.img), it.x, it.y, 32, 32);
        for (let bin of recyclingBins) ctx.drawImage(loadImage(bin.img), bin.x, bin.y, 48, 48);
    }
    if (currentMiniGame === 'bus') {
        busStops.forEach(s => ctx.drawImage(loadImage(s.img || 'assets/items/bus_stop.png'), s.x, s.y, 32, 32));
    }
    if (currentMiniGame === 'safety') {
        safetyStations.forEach(st => ctx.drawImage(loadImage(st.img || 'assets/items/blue_light.png'), st.x, st.y, 32, 32));
    }
}

// --- Badge animation renderer (call from main loop) ---
function updateAndDrawBadges() {
    for (let i = badgesEarned.length - 1; i >= 0; i--) {
        const b = badgesEarned[i];
        // animate
        b.y += b.vy;
        b.opacity -= 0.01;
        b.scale += 0.02;
        b.textOpacity -= 0.018;

        // draw badge centered
        ctx.save();
        ctx.globalAlpha = Math.max(0, b.opacity);
        ctx.translate(b.x + 48, b.y + 48); // center of badge
        ctx.scale(b.scale, b.scale);
        ctx.drawImage(b.img, -48, -48, 96, 96);
        ctx.restore();

        // draw text next to badge (below)
        ctx.save();
        ctx.globalAlpha = Math.max(0, b.textOpacity);
        ctx.fillStyle = '#000';
        ctx.font = '20px YourFont';
        ctx.textAlign = 'center';
        ctx.fillText(b.text, canvas.width/2, b.y + 120);
        ctx.restore();

        // remove when faded
        if (b.opacity <= 0) badgesEarned.splice(i, 1);
    }
}

// --- Game loop ---
function gameLoop(){
    // clear
    ctx.clearRect(0,0,canvas.width,canvas.height);

    // draw background
    if (currentMiniGame === 'map') ctx.drawImage(mapImg, 0, 0, canvas.width, canvas.height);
    else if (currentTask) ctx.drawImage(miniBGs[currentMiniGame], 0, 0, canvas.width, canvas.height);

    // draw tasks on map
    if (currentMiniGame === 'map') {
        for (let t of tasks) {
            if (!t.completed) ctx.drawImage(loadImage(t.img), t.x, t.y, 32, 32);
        }
    }

    // draw player sprite
    if (player.imgObj) ctx.drawImage(player.imgObj, player.x, player.y, 32, 32);

    // show description overlay when starting task
    if (showTaskDescription && currentTask) {
        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.fillRect(60, 70, 680, 180);
        ctx.fillStyle = '#000';
        ctx.font = '20px YourFont';
        ctx.fillText(`Task: ${currentTask.mini.toUpperCase()}`, 100, 120);
        // instruction text
        if (currentMiniGame === 'recycling') {
            ctx.fillText('Move to trash items, press SPACE to pick up, and SPACE on the bin to drop.', 100, 160);
        } else if (currentMiniGame === 'bus') {
            ctx.fillText('Visit the bus stops in order. Reaching correct stop gives sound.', 100, 160);
        } else if (currentMiniGame === 'safety') {
            ctx.fillText('Visit the safety stations (blue light poles).', 100, 160);
        }
        ctx.fillText('Press ENTER to start...', 100, 200);

        if (keys['Enter']) showTaskDescription = false;
    }

    // gameplay inside mini-game
    if (!showTaskDescription && currentTask) {
        movePlayer();
        // draw mini-game items (bins, trash, stops)
        drawMiniGameItems();

        // highlight nearby interactive items
        if (currentMiniGame === 'recycling') {
            for (let it of recyclingItems) if (!it.picked && Math.abs(player.x - it.x) < 30 && Math.abs(player.y - it.y) < 30) highlightRect(it.x, it.y);
            for (let bin of recyclingBins) if (player.holding && Math.abs(player.x - bin.x) < 40) highlightRect(bin.x, bin.y, 48, 48);
        }
        if (currentMiniGame === 'bus') {
            let nextIndex = busStops.findIndex(s => !s.visited);
            if (nextIndex !== -1) highlightRect(busStops[nextIndex].x, busStops[nextIndex].y);
            busStops.forEach(s => { if (s.visited) { ctx.globalAlpha = 0.6; ctx.fillStyle = 'green'; ctx.fillRect(s.x-8, s.y-8, 20, 20); ctx.globalAlpha = 1; }});
        }
        if (currentMiniGame === 'safety') {
            safetyStations.forEach(st => { if (!st.visited && Math.abs(player.x - st.x) < 30) highlightRect(st.x, st.y); });
        }

        // handle interactions
        handleMiniGameLogic();
    } else if (currentMiniGame === 'map') {
        movePlayer();
        checkTasksOnMap();
    }

    // draw badge animations on top
    updateAndDrawBadges();

    requestAnimationFrame(gameLoop);
}
