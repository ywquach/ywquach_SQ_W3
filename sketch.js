
const STATE_START = "start";
const STATE_FIGHT = "fight";
const STATE_WIN   = "win";

let gameState = STATE_START;
let winner = null;

// portal blue / portal orange / chamber white-grey
const PORTAL_BLUE   = [64, 170, 255];
const PORTAL_ORANGE = [255, 140, 30];
const CHAMBER_LIGHT = [230, 230, 232];
const CHAMBER_MID   = [180, 182, 188];
const CHAMBER_DARK  = [40, 42, 48];

let punchSounds = [];
let winSoundA;  
let winSoundB;  
let bgMusic;    

class Fighter {

  constructor(x, y, colour, controls, label) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.speed = 0.5;
    this.maxSpeed = 4;
    this.friction = 0.78;
    this.r = 28;

    this.colour = colour;
    this.label = label; // "P1" or "P2"
    this.blobT = random(100);

    this.controls = controls;

    this.maxHealth = 3;
    this.health = 3;

    this.isAttacking = false;
    this.attackTimer = 0;
    this.attackDuration = 18;  // frames the punch stays active
    this.attackCooldown = 0;   // frames until this fighter can attack again
    this.punchReach = 55;      // how far the fist extends in pixels
    this.punchDir = 1;         // direction of punch: 1 = right, -1 = left

    // Block state
    this.isBlocking = false;

    // Hit flash — briefly turns white when hit
    this.hitFlash = 0;

    // Prevents registering more than one hit per attack swing
    this.hitLanded = false;
  }

  update() {
    if (gameState !== STATE_FIGHT) return;

    this.handleInput();
    this.applyPhysics();

    if (this.isAttacking) {
      this.attackTimer--;
      if (this.attackTimer <= 0) {
        this.isAttacking = false;
        this.hitLanded = false;
        this.attackCooldown = 20;
      }
    }

    if (this.attackCooldown > 0) this.attackCooldown--;
    if (this.hitFlash > 0) this.hitFlash--;
  }

  handleInput() {
    if (keyIsDown(this.controls.left))  this.vx -= this.speed;
    if (keyIsDown(this.controls.right)) this.vx += this.speed;

    this.vx = constrain(this.vx, -this.maxSpeed, this.maxSpeed);

    if (!keyIsDown(this.controls.left) && !keyIsDown(this.controls.right)) {
      this.vx *= this.friction;
    }

    this.isBlocking = keyIsDown(this.controls.block);
  }

  applyPhysics() {
    this.x += this.vx;
    this.x = constrain(this.x, this.r, width - this.r);
  }

  startAttack(targetX) {
    if (this.isAttacking || this.attackCooldown > 0) return;

    this.isAttacking = true;
    this.attackTimer = this.attackDuration;
    this.hitLanded = false;

    this.punchDir = targetX > this.x ? 1 : -1;

    let randomPunch = punchSounds[floor(random(punchSounds.length))];
    randomPunch.play();
  }

  getPunchX() {
    return this.x + this.punchDir * this.punchReach;
  }

  takeHit() {
    if (this.isBlocking) return; // blocked — no damage

    this.health--;
    this.hitFlash = 12;

    if (this.health <= 0) {
      this.health = 0;
      endGame(this.label === "P1" ? "P2" : "P1");
    }
  }


  draw() {
    push();

    // Containment ring glows in the player's colour when blocking
    if (this.isBlocking) {
      noFill();
      stroke(this.colour[0], this.colour[1], this.colour[2], 200);
      strokeWeight(3);
      ellipse(this.x, this.y, (this.r + 18) * 2, (this.r + 18) * 2);
      noFill();
      stroke(255, 255, 255, 90);
      strokeWeight(1);
      ellipse(this.x, this.y, (this.r + 24) * 2, (this.r + 24) * 2);
    }

    // Portal-bolt fist when attacking
    if (this.isAttacking) {
      let fx = this.getPunchX();
      noStroke();
      fill(this.hitFlash > 0 ? 255 : this.colour[0], this.hitFlash > 0 ? 255 : this.colour[1], this.hitFlash > 0 ? 255 : this.colour[2], 220);
      ellipse(fx, this.y, 22, 22);
      fill(255, 255, 255, 160);
      ellipse(fx, this.y, 10, 10);
    }

    // Chrome shell body — subtle wobble kept from the base template
    if (this.hitFlash > 0) {
      fill(255, 90, 70);
    } else {
      fill(CHAMBER_LIGHT[0], CHAMBER_LIGHT[1], CHAMBER_LIGHT[2]);
    }
    stroke(CHAMBER_MID[0], CHAMBER_MID[1], CHAMBER_MID[2]);
    strokeWeight(2);

    beginShape();
    let numPoints = 48;
    for (let i = 0; i < numPoints; i++) {
      let angle = (TWO_PI / numPoints) * i;
      let noiseVal = noise(
        cos(angle) * 0.8 + this.blobT,
        sin(angle) * 0.8 + this.blobT,
      );
      let r = this.r + map(noiseVal, 0, 1, -5, 5);
      vertex(this.x + cos(angle) * r, this.y + sin(angle) * r);
    }
    endShape(CLOSE);

    // Aperture iris — single glowing camera-lens eye in the player's colour
    noStroke();
    fill(40, 42, 48);
    ellipse(this.x, this.y - 3, 26, 26);
    fill(this.colour[0], this.colour[1], this.colour[2]);
    ellipse(this.x, this.y - 3, 16, 16);
    fill(255, 255, 255, 200);
    ellipse(this.x - 3, this.y - 7, 5, 5);

    pop();

    this.blobT += 0.015;
  }
}

// ============================================================
// GLOBAL VARIABLES
// ============================================================
let fighter1, fighter2;
let groundY;

function preload() {
  punchSounds.push(loadSound("assets/sounds/zap_hit.mp3"));
  winSoundA = loadSound("assets/sounds/win1.mp3");
  winSoundB = loadSound("assets/sounds/win2.mp3");
  bgMusic   = loadSound("assets/sounds/bgm.mp3");
}

function setup() {
  createCanvas(800, 450);
  groundY = height - 80;
  setupFighters();
}

function setupFighters() {
  fighter1 = new Fighter(
    200,
    groundY - 28,
    PORTAL_BLUE,
    { left: 65, right: 68, attack: 70, block: 71 }, // A D F G
    "P1",
  );

  fighter2 = new Fighter(
    600,
    groundY - 28,
    PORTAL_ORANGE,
    { left: LEFT_ARROW, right: RIGHT_ARROW, attack: 75, block: 76 }, // Arrows K L
    "P2",
  );
}

function draw() {
  background(CHAMBER_DARK[0], CHAMBER_DARK[1], CHAMBER_DARK[2]);

  if (gameState === STATE_START) {
    drawStartScreen();
  } else if (gameState === STATE_FIGHT) {
    drawArena();
    updateAndDrawFighters();
    checkHits();
    drawHealthBars();
    drawFightHUD();
  } else if (gameState === STATE_WIN) {
    drawArena();
    fighter1.draw();
    fighter2.draw();
    drawWinScreen();
  }
}

// ============================================================
// GAME STATE FUNCTIONS
// ============================================================

function startGame() {
  gameState = STATE_FIGHT;
  winner = null;
  setupFighters();
  if (!bgMusic.isPlaying()) {
    bgMusic.loop();
  }
}

function endGame(winnerLabel) {
  gameState = STATE_WIN;
  winner = winnerLabel;
  bgMusic.stop();
  if (winner === "P1") {
    winSoundA.play();
  } else {
    winSoundB.play();
  }
}


function drawChamberGrid() {
  noStroke();
  fill(CHAMBER_LIGHT[0], CHAMBER_LIGHT[1], CHAMBER_LIGHT[2]);
  rect(0, 0, width, height);

  stroke(CHAMBER_MID[0], CHAMBER_MID[1], CHAMBER_MID[2]);
  strokeWeight(1);
  let panel = 50;
  for (let x = 0; x <= width; x += panel) line(x, 0, x, height);
  for (let y = 0; y <= height; y += panel) line(0, y, width, y);

  // dark floor band with glowing seam
  noStroke();
  fill(CHAMBER_DARK[0], CHAMBER_DARK[1], CHAMBER_DARK[2]);
  rect(0, groundY, width, height - groundY);
  fill(PORTAL_BLUE[0], PORTAL_BLUE[1], PORTAL_BLUE[2], 160);
  rect(0, groundY, width / 2, 3);
  fill(PORTAL_ORANGE[0], PORTAL_ORANGE[1], PORTAL_ORANGE[2], 160);
  rect(width / 2, groundY, width / 2, 3);
}


function drawStartScreen() {
  drawChamberGrid();

  // Blast door halves
  noStroke();
  fill(60, 62, 68);
  rect(width / 2 - 130, 40, 128, height - 120);
  rect(width / 2 + 2, 40, 128, height - 120);

  // Hazard stripes at the seam
  for (let y = 40; y < height - 80; y += 22) {
    fill(255, 190, 40);
    rect(width / 2 - 6, y, 12, 11);
  }

  // Chevron arrows on each door half, pointing outward
  fill(PORTAL_BLUE[0], PORTAL_BLUE[1], PORTAL_BLUE[2]);
  triangle(width / 2 - 40, height / 2 - 14, width / 2 - 40, height / 2 + 14, width / 2 - 20, height / 2);
  fill(PORTAL_ORANGE[0], PORTAL_ORANGE[1], PORTAL_ORANGE[2]);
  triangle(width / 2 + 40, height / 2 - 14, width / 2 + 40, height / 2 + 14, width / 2 + 20, height / 2);

  // Title block
  fill(30);
  textAlign(CENTER);
  textFont("monospace");
  textStyle(BOLD);
  textSize(46);
  text("APERTURE SCIENCE", width / 2, 100);
  textStyle(NORMAL);
  textSize(15);
  fill(90);
  text("ENRICHMENT CENTER  //  TEST CHAMBER 04  //  COMBAT PROTOCOL", width / 2, 122);

  fill(40);
  textSize(16);
  text("First test subject to land 3 hits is deemed the survivor.", width / 2, height / 2 - 60);

  // Ready indicators — hexagon panels instead of plain circles
  drawReadyHex(width / 2 - 220, height / 2 + 10, PORTAL_BLUE, "P1");
  drawReadyHex(width / 2 + 220, height / 2 + 10, PORTAL_ORANGE, "P2");

  fill(30);
  textSize(13);
  text("P1: A/D move   F attack   G block", width / 2 - 220, height / 2 + 80);
  text("P2: Arrows move   K attack   L block", width / 2 + 220, height / 2 + 80);

  fill(PORTAL_BLUE[0], PORTAL_BLUE[1], PORTAL_BLUE[2]);
  textSize(18);
  textStyle(BOLD);
  text("PRESS ENTER TO BEGIN TESTING", width / 2, height - 34);
  textStyle(NORMAL);
}

function drawReadyHex(cx, cy, col, label) {
  push();
  translate(cx, cy);
  fill(col[0], col[1], col[2]);
  stroke(30);
  strokeWeight(2);
  beginShape();
  for (let i = 0; i < 6; i++) {
    let a = TWO_PI / 6 * i - HALF_PI;
    vertex(cos(a) * 42, sin(a) * 42);
  }
  endShape(CLOSE);
  noStroke();
  fill(255);
  textAlign(CENTER, CENTER);
  textSize(16);
  textStyle(BOLD);
  text(label, 0, 2);
  textStyle(NORMAL);
  pop();
}


function drawWinScreen() {
  fill(20, 20, 24, 190);
  rect(0, 0, width, height);

  let col = winner === "P1" ? PORTAL_BLUE : PORTAL_ORANGE;

  noFill();
  stroke(col[0], col[1], col[2], 130);
  for (let i = 1; i <= 4; i++) {
    strokeWeight(2);
    ellipse(width / 2, height / 2 - 10, 60 * i, 60 * i);
  }

  noStroke();
  fill(255);
  textAlign(CENTER);
  textFont("monospace");
  textStyle(BOLD);
  textSize(50);
  text("TEST COMPLETE", width / 2, height / 2 - 60);

  fill(col[0], col[1], col[2]);
  textSize(30);
  text(winner + " SURVIVED THE ENRICHMENT PROCESS", width / 2, height / 2 - 10);
  textStyle(NORMAL);

  fill(200);
  textSize(15);
  text("Result logged. Subject performance exceeds minimum viable parameters.", width / 2, height / 2 + 30);

  fill(255);
  textSize(18);
  textStyle(BOLD);
  text("PRESS ENTER FOR NEXT TEST", width / 2, height / 2 + 80);
  textStyle(NORMAL);
}


function drawArena() {
  drawChamberGrid();

  noStroke();
  fill(20, 22, 26, 220);
  rect(0, 0, width, 26);
  fill(PORTAL_BLUE[0], PORTAL_BLUE[1], PORTAL_BLUE[2], 180);
  rect(0, 24, width / 2, 2);
  fill(PORTAL_ORANGE[0], PORTAL_ORANGE[1], PORTAL_ORANGE[2], 180);
  rect(width / 2, 24, width / 2, 2);
}

function updateAndDrawFighters() {
  fighter1.update();
  fighter2.update();
  fighter1.draw();
  fighter2.draw();
}

function checkHits() {
  if (fighter1.isAttacking && !fighter1.hitLanded) {
    let fistX = fighter1.getPunchX();
    let dist = abs(fistX - fighter2.x);
    if (dist < fighter2.r + 10) {
      fighter2.takeHit();
      fighter1.hitLanded = true;
    }
  }

  if (fighter2.isAttacking && !fighter2.hitLanded) {
    let fistX = fighter2.getPunchX();
    let dist = abs(fistX - fighter1.x);
    if (dist < fighter1.r + 10) {
      fighter1.takeHit();
      fighter2.hitLanded = true;
    }
  }
}


function drawHealthBars() {
  let barW    = 200;
  let barH    = 18;
  let barY    = 45;
  let padding = 30;

  let p1W = map(fighter1.health, 0, fighter1.maxHealth, 0, barW);
  fill(40);
  rect(padding, barY, barW, barH, 2);
  fill(PORTAL_BLUE[0], PORTAL_BLUE[1], PORTAL_BLUE[2]);
  rect(padding, barY, p1W, barH, 2);
  drawGaugeTicks(padding, barY, barW, barH);

  let p2W = map(fighter2.health, 0, fighter2.maxHealth, 0, barW);
  fill(40);
  rect(width - padding - barW, barY, barW, barH, 2);
  fill(PORTAL_ORANGE[0], PORTAL_ORANGE[1], PORTAL_ORANGE[2]);
  rect(width - padding - p2W, barY, p2W, barH, 2);
  drawGaugeTicks(width - padding - barW, barY, barW, barH);

  fill(230);
  textSize(13);
  textFont("monospace");
  noStroke();
  textAlign(LEFT);
  text("P1 INTEGRITY", padding, barY - 6);
  textAlign(RIGHT);
  text("P2 INTEGRITY", width - padding, barY - 6);
}

function drawGaugeTicks(x, y, w, h) {
  stroke(20, 20, 20, 150);
  strokeWeight(1);
  for (let i = 1; i < 3; i++) {
    let tx = x + (w / 3) * i;
    line(tx, y, tx, y + h);
  }
  noStroke();
}

function drawFightHUD() {
  noStroke();
  fill(120, 130, 140);
  textSize(12);
  textFont("monospace");
  textAlign(LEFT);
  text("A/D move   F attack   G block", 16, height - 12);
  textAlign(RIGHT);
  text("Arrows move   K attack   L block", width - 16, height - 12);
}

// ============================================================
// keyPressed()
// ============================================================
function keyPressed() {
  if (keyCode === ENTER) {
    if (gameState === STATE_START || gameState === STATE_WIN) {
      startGame();
    }
  }

  if (keyCode === 70 && gameState === STATE_FIGHT) {
    fighter1.startAttack(fighter2.x);
  }

  if (keyCode === 75 && gameState === STATE_FIGHT) {
    fighter2.startAttack(fighter1.x);
  }
}
