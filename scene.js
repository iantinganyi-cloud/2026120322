// 宣告儲存所有動態 NPC（行人、騎士、噴射背包飛行員、海盜船）的陣列
let actors = [];
// 宣告儲存靜態障礙物（樹、路燈、總統府、橋梁欄杆）的碰撞箱陣列
let staticObstacles = [];
// 宣告儲存可行走區域（三塊方形平台與三座橋梁）的陣列
let walkableZones = [];
// 宣告玩家控制物件的全域變數
let player = null;
// 宣告地面點擊目標光圈網格變數
let targetMarker = null;
// 宣告儲存 5 個集章點（3D 物件、座標、狀態與樂理題目）的陣列
let stampPoints = [];

// 定義 5 題樂理知識考題（每題皆包含題目、四個選項與正確答案索引 0~3）
const musicTheoryQuestions = [
  {
    question: '在標準大調音階中，音程「Do 到 Sol」屬於哪一種音程？',
    options: ['完全四度', '完全五度', '大六度', '小七度'],
    answer: 1
  },
  {
    question: '在 4/4 拍中，一個附點二分音符佔有幾拍？',
    options: ['2 拍', '2.5 拍', '3 拍', '4 拍'],
    answer: 2
  },
  {
    question: 'C 大調音階中，哪一個音是「屬音（第 5 級音）」？',
    options: ['F', 'G', 'A', 'B'],
    answer: 1
  },
  {
    question: '高音譜號（G 譜號）的第二線代表哪一個音高？',
    options: ['E4', 'F4', 'G4', 'A4'],
    answer: 2
  },
  {
    question: '下列哪一個和弦屬於「大三和弦」組成結構（根音＋大三度＋完全五度）？',
    options: ['C - Eb - G', 'C - E - G', 'C - E - G#', 'C - Eb - Gb'],
    answer: 1
  }
];

// 建立程序化「黃黑斜條紋」貼圖的函式
function createHazardTexture() {
  // 建立一個 2D 畫布元素
  const canvas = document.createElement('canvas');
  // 設定畫布寬度為 128 像素
  canvas.width = 128;
  // 設定畫布高度為 128 像素
  canvas.height = 128;
  // 取得 2D 繪圖環境
  const ctx = canvas.getContext('2d');

  // 設定底色為鮮黃色
  ctx.fillStyle = '#FFD700';
  // 填滿整個畫布
  ctx.fillRect(0, 0, 128, 128);

  // 設定斜條紋顏色為深黑色
  ctx.fillStyle = '#1A1A1A';
  // 開始繪製第一條黑色斜條紋路徑
  ctx.beginPath();
  // 移動至左上角起點
  ctx.moveTo(0, 0);
  // 連線至上方中點
  ctx.lineTo(64, 0);
  // 連線至左側中點
  ctx.lineTo(0, 64);
  // 封閉路徑
  ctx.closePath();
  // 填滿黑色
  ctx.fill();

  // 開始繪製第二條黑色斜條紋路徑以確保無縫重複
  ctx.beginPath();
  // 移動至右上角
  ctx.moveTo(128, 0);
  // 連線至右側中點
  ctx.lineTo(128, 64);
  // 連線至下方中點
  ctx.lineTo(64, 128);
  // 連線至左下角
  ctx.lineTo(0, 128);
  // 封閉路徑
  ctx.closePath();
  // 填滿黑色
  ctx.fill();

  // 將畫布轉換為 Three.js 貼圖物件
  const texture = new THREE.CanvasTexture(canvas);
  // 設定水平方向為重複貼圖模式
  texture.wrapS = THREE.RepeatWrapping;
  // 設定垂直方向為重複貼圖模式
  texture.wrapT = THREE.RepeatWrapping;
  // 設定水平重複 8 次，垂直重複 1 次
  texture.repeat.set(8, 1);
  // 回傳製作完成的貼圖
  return texture;
}

// 建立 3D 玩家頭頂「暱稱告示牌」精靈貼圖的函式
function createNameTagSprite(nickname) {
  // 建立 2D 畫布繪製文字
  const canvas = document.createElement('canvas');
  // 設定畫布寬度
  canvas.width = 512;
  // 設定畫布高度
  canvas.height = 128;
  // 取得 2D 繪圖環境
  const ctx = canvas.getContext('2d');

  // 繪製圓角半透明深色背景框
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.beginPath();
  ctx.roundRect(66, 24, 380, 80, 24);
  ctx.fill();

  // 設定文字字型與對齊方式
  ctx.font = 'bold 42px sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // 在畫布中央繪製玩家輸入的暱稱
  ctx.fillText(nickname || '冒險者', 256, 66);

  // 將畫布轉換為貼圖與精靈材質
  const texture = new THREE.CanvasTexture(canvas);
  const spriteMat = new THREE.SpriteMaterial({ map: texture, transparent: true });
  // 建立精靈物件
  const sprite = new THREE.Sprite(spriteMat);
  // 設定精靈顯示比例
  sprite.scale.set(2.4, 0.6, 1);
  // 回傳暱稱精靈
  return sprite;
}

// 建立單個集章點（預設為空心橘色圓圈，答對後轉為實心橘色圓圈）
function createStampPoint(scene, id, x, z, quizData) {
  // 建立集章點群組
  const group = new THREE.Group();
  group.position.set(x, 0.05, z);

  // 定義橘色材質
  const orangeColor = 0xFF7A00;

  // 建立「空心橘色圓圈」（內半徑 0.58、外半徑 0.82）
  const ringGeo = new THREE.RingGeometry(0.58, 0.82, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: orangeColor,
    side: THREE.DoubleSide
  });
  const hollowRing = new THREE.Mesh(ringGeo, ringMat);
  hollowRing.position.y = 0.01;
  group.add(hollowRing);

  // 建立「實心橘色圓圈」（半徑 0.82，答對後才顯示）
  const solidGeo = new THREE.CircleGeometry(0.82, 32);
  solidGeo.rotateX(-Math.PI / 2);
  const solidMat = new THREE.MeshBasicMaterial({
    color: orangeColor,
    side: THREE.DoubleSide
  });
  const solidCircle = new THREE.Mesh(solidGeo, solidMat);
  solidCircle.position.y = 0.02;
  // 初始狀態為隱藏（空心圓圈狀態）
  solidCircle.visible = false;
  group.add(solidCircle);

  // 將集章點加入場景
  scene.add(group);

  // 回傳集章點狀態物件
  return {
    id: id,
    x: x,
    z: z,
    group: group,
    hollowRing: hollowRing,
    solidCircle: solidCircle,
    completed: false,
    quiz: quizData
  };
}

// 將指定集章點由「空心橘色圓圈」切換為「實心橘色圓圈」
function markStampCompleted(stampId) {
  const target = stampPoints.find(sp => sp.id === stampId);
  if (!target) return;
  target.completed = true;
  // 隱藏空心圓圈並顯示實心橘色圓圈
  target.hollowRing.visible = false;
  target.solidCircle.visible = true;
}

// 尋找靠近指定 (x, z) 且玩家確實走得到的合法位置（避開水面與障礙物）
function findNearestWalkableStampPos(desiredX, desiredZ) {
  // 先檢查期望點本身是否完全合法（半徑 0.85 確保橘圈完整落在可行走地面上）
  if (isPositionValid(desiredX, desiredZ, 0.85)) {
    return { x: desiredX, z: desiredZ };
  }
  // 若期望點不合法，以螺旋搜尋方式往外找最近的可行走點
  for (let r = 0.5; r <= 6.0; r += 0.5) {
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
      const tx = desiredX + Math.cos(a) * r;
      const tz = desiredZ + Math.sin(a) * r;
      if (isPositionValid(tx, tz, 0.85)) {
        return { x: tx, z: tz };
      }
    }
  }
  // 後備回傳第一個可行走區域中心
  return walkableZones.length > 0 ? { x: walkableZones[0].x, z: walkableZones[0].z } : { x: desiredX, z: desiredZ };
}

// 建立 3D 場景內所有靜態與動態物件的主函式
function buildSceneObjects(scene) {
  // 清空碰撞箱、可行走區域與集章點陣列
  staticObstacles = [];
  walkableZones = [];
  stampPoints = [];

  // 建立大型平面幾何體作為水面（寬 400、深 400）
  const waterGeo = new THREE.PlaneGeometry(400, 400);
  // 建立淡藍色水面材質
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x87CEFA,
    roughness: 0.25,
    metalness: 0.1,
    transparent: true,
    opacity: 0.9
  });
  // 組合幾何體與材質成為水面網格
  const water = new THREE.Mesh(waterGeo, waterMat);
  // 將平面繞 X 軸旋轉 -90 度使其水平躺平
  water.rotation.x = -Math.PI / 2;
  // 設定水面高度位於 Y = -0.8
  water.position.y = -0.8;
  // 允許水面接收陰影
  water.receiveShadow = true;
  // 將水面加入場景中
  scene.add(water);

  // 取得黃黑斜條紋貼圖
  const hazardTex = createHazardTexture();
  // 定義平台頂部與底部的水泥灰材質
  const topMat = new THREE.MeshStandardMaterial({ color: 0xDCDCDC, roughness: 0.8 });
  // 定義平台側面的黃黑斜條紋材質
  const sideMat = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.6 });
  // 依照長方體六個面 [右, 左, 上, 下, 前, 後] 分配材質
  const platformMaterials = [sideMat, sideMat, topMat, topMat, sideMat, sideMat];

  // 定義 3 塊方形平台以「正三角形」圍合排列的半徑
  const triangleRadius = 15;
  // 計算 3 個三角形頂點角度（-90 度在上方，30 度在右下，150 度在左下）
  const triAngles = [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6];
  // 產生 3 塊方形平台的設定陣列
  const platformConfigs = triAngles.map(ang => ({
    x: Math.cos(ang) * triangleRadius,
    z: Math.sin(ang) * triangleRadius,
    w: 11,
    d: 11
  }));

  // 迴圈建立 3 塊方形平台並註冊為可行走區域
  platformConfigs.forEach(cfg => {
    // 建立長方體幾何（寬、高 1.6、深）
    const pGeo = new THREE.BoxGeometry(cfg.w, 1.6, cfg.d);
    // 套用六面材質陣列建立平台網格
    const platform = new THREE.Mesh(pGeo, platformMaterials);
    // 設定平台位置使其頂面剛好對齊 Y = 0
    platform.position.set(cfg.x, -0.8, cfg.z);
    // 開啟投射與接收陰影
    platform.castShadow = true;
    platform.receiveShadow = true;
    // 將平台加入場景
    scene.add(platform);

    // 將此方形平台加入可行走區域
    walkableZones.push({
      type: 'rect',
      x: cfg.x,
      z: cfg.z,
      halfW: cfg.w / 2 - 0.35,
      halfD: cfg.d / 2 - 0.35,
      angleY: 0
    });
  });

  // 迴圈在三角形的三個邊上建立連接兩兩平台的黃色欄杆橋梁
  for (let i = 0; i < platformConfigs.length; i++) {
    const pA = platformConfigs[i];
    const pB = platformConfigs[(i + 1) % platformConfigs.length];
    createBridgeBetween(scene, new THREE.Vector3(pA.x, 0, pA.z), new THREE.Vector3(pB.x, 0, pB.z));
  }

  // 在三塊方形平台圍成的「正中央」建立總統府建築（含碰撞箱）
  createPresidentialHall(scene, 0, 0, 0);

  // 定義 3 塊三角形平台上的多邊形樹木清單（包含綠色與紫色樹冠）
  const treeList = [
    { x: -3.5, z: -17.5, isPurple: false },
    { x: 3.5, z: -17.5, isPurple: true },
    { x: 16.2, z: 10.2, isPurple: false },
    { x: 10.5, z: 5.5, isPurple: true },
    { x: 13.5, z: 12.2, isPurple: false },
    { x: -16.2, z: 10.2, isPurple: true },
    { x: -10.5, z: 5.5, isPurple: false },
    { x: -13.5, z: 12.2, isPurple: false }
  ];
  // 迴圈在平台上建立所有多邊形樹並註冊圓形障礙物碰撞
  treeList.forEach(t => createPolyTree(scene, t.x, t.z, t.isPurple));

  // 在平台上配置路燈並註冊圓形障礙物碰撞
  createStreetLamp(scene, 10.2, 9.2);
  createStreetLamp(scene, -10.2, 9.2);
  createStreetLamp(scene, -3.2, -12.0);
  createStreetLamp(scene, 3.2, -12.0);

  // 在玩家真正走得到的平台空曠處與橋面上配置 5 個集章點（皆經可行走區域驗證）
  const desiredStampCoords = [
    { x: -12.5, z: 7.2 },   // 集章點 1：左下平台空曠處
    { x: -6.5, z: 11.25 },  // 集章點 2：下方連接橋橋面上
    { x: 12.5, z: 7.2 },    // 集章點 3：右下平台空曠處
    { x: 6.5, z: -3.75 },   // 集章點 4：右上連接橋橋面上
    { x: 0.0, z: -14.2 }    // 集章點 5：上方平台空曠處
  ];
  desiredStampCoords.forEach((pt, idx) => {
    const validPos = findNearestWalkableStampPos(pt.x, pt.z);
    stampPoints.push(createStampPoint(scene, idx + 1, validPos.x, validPos.z, musicTheoryQuestions[idx]));
  });

  // 建立地面點擊目標提示光圈
  const markerGeo = new THREE.RingGeometry(0.28, 0.45, 24);
  markerGeo.rotateX(-Math.PI / 2);
  const markerMat = new THREE.MeshBasicMaterial({ color: 0x00FF88, side: THREE.DoubleSide });
  targetMarker = new THREE.Mesh(markerGeo, markerMat);
  targetMarker.position.y = 0.03;
  targetMarker.visible = false;
  scene.add(targetMarker);

  // 清空動態 NPC 陣列並重新建立路人、騎士、噴射背包飛行員與海盜船
  actors = [];
  const ptTop = new THREE.Vector3(platformConfigs[0].x, 0, platformConfigs[0].z);
  const ptRight = new THREE.Vector3(platformConfigs[1].x, 0, platformConfigs[1].z);
  const ptLeft = new THREE.Vector3(platformConfigs[2].x, 0, platformConfigs[2].z);

  actors.push(createPathWalker(scene, [ptLeft, ptRight, ptTop], 0.045, 0xFF6B6B));
  actors.push(createPathWalker(scene, [ptRight, ptTop, ptLeft], 0.038, 0x4ECDC4));
  actors.push(createPathCyclist(scene, [ptTop, ptRight, ptLeft], 0.085, 0xFFA500));
  actors.push(createPathCyclist(scene, [ptLeft, ptTop, ptRight], 0.075, 0x3B82F6));
  actors.push(createJetpackFlyer(scene));
  actors.push(createPirateShip(scene));
}

// 建立玩家自訂角色的函式（包含上衣色、頭髮色、帽子、背包、跟隨寵物與暱稱）
function createCustomPlayer(scene, options) {
  if (player && player.mesh) {
    scene.remove(player.mesh);
  }
  if (player && player.petMesh) {
    scene.remove(player.petMesh);
  }

  const group = new THREE.Group();
  // 設定玩家初始出生點位於左下平台安全位置
  const spawnPos = new THREE.Vector3(-14.5, 0, 6.5);
  group.position.copy(spawnPos);

  const shirtMat = new THREE.MeshStandardMaterial({ color: options.shirtColor, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: options.hairColor, roughness: 0.7 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xFFDBAC, roughness: 0.6 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1E293B, roughness: 0.8 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0xE11D48, roughness: 0.5 });
  const bagMat = new THREE.MeshStandardMaterial({ color: 0xD97706, roughness: 0.7 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.68, 0.3), shirtMat);
  torso.position.y = 0.96;
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.23, 16, 16), skinMat);
  head.position.y = 1.54;
  head.castShadow = true;
  group.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.245, 16, 16, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hair.position.set(0, 1.56, -0.02);
  hair.rotation.x = -0.25;
  hair.castShadow = true;
  group.add(hair);

  if (options.hasHat) {
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 16), hatMat);
    brim.position.set(0, 1.72, 0.03);
    brim.castShadow = true;
    group.add(brim);

    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.22, 16), hatMat);
    crown.position.set(0, 1.83, 0);
    crown.castShadow = true;
    group.add(crown);
  }

  if (options.hasBackpack) {
    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.5, 0.22), bagMat);
    backpack.position.set(0, 1.0, -0.25);
    backpack.castShadow = true;
    group.add(backpack);
  }

  const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.62, 8), pantsMat);
  leftLeg.position.set(-0.13, 0.31, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.62, 8), pantsMat);
  rightLeg.position.set(0.13, 0.31, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  const nameSprite = createNameTagSprite(options.nickname);
  nameSprite.position.set(0, 2.35, 0);
  group.add(nameSprite);

  scene.add(group);

  let petMesh = null;
  if (options.hasPet) {
    petMesh = createPetDog(scene, spawnPos);
  }

  player = {
    mesh: group,
    petMesh: petMesh,
    leftLeg: leftLeg,
    rightLeg: rightLeg,
    targetPos: spawnPos.clone(),
    isMoving: false,
    speed: 0.09,
    radius: 0.42,
    phase: 0,
    lastTriggeredStampId: null
  };
}

// 建立玩家跟隨寵物（小狗）的函式
function createPetDog(scene, ownerPos) {
  const dog = new THREE.Group();
  dog.position.set(ownerPos.x + 0.8, 0, ownerPos.z + 0.6);

  const furMat = new THREE.MeshStandardMaterial({ color: 0xF59E0B, roughness: 0.7 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.5 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.45), furMat);
  body.position.set(0, 0.24, 0);
  body.castShadow = true;
  dog.add(body);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), furMat);
  head.position.set(0, 0.4, 0.24);
  head.castShadow = true;
  dog.add(head);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), noseMat);
  nose.position.set(0, 0.38, 0.37);
  dog.add(nose);

  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 6), furMat);
  tail.position.set(0, 0.36, -0.26);
  tail.rotation.x = -0.6;
  dog.add(tail);

  [[-0.09, 0.14], [0.09, 0.14], [-0.09, -0.14], [0.09, -0.14]].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 6), furMat);
    leg.position.set(lx, 0.08, lz);
    leg.castShadow = true;
    dog.add(leg);
  });

  scene.add(dog);
  return dog;
}

// 設定玩家點擊移動目標點的函式
function setPlayerTarget(point) {
  if (!player) return;
  player.targetPos.set(point.x, 0, point.z);
  player.isMoving = true;

  if (targetMarker) {
    targetMarker.position.set(point.x, 0.03, point.z);
    targetMarker.visible = true;
  }
}

// 檢查某個 (x, z) 座標是否位於合法可行走區域（平台或橋面）且未撞到任何障礙物
function isPositionValid(x, z, radius) {
  let onWalkableSurface = false;
  for (let i = 0; i < walkableZones.length; i++) {
    const zone = walkableZones[i];
    const dx = x - zone.x;
    const dz = z - zone.z;
    const cosA = Math.cos(-zone.angleY);
    const sinA = Math.sin(-zone.angleY);
    const localX = dx * cosA - dz * sinA;
    const localZ = dx * sinA + dz * cosA;

    if (Math.abs(localX) <= zone.halfW && Math.abs(localZ) <= zone.halfD) {
      onWalkableSurface = true;
      break;
    }
  }
  if (!onWalkableSurface) return false;

  for (let i = 0; i < staticObstacles.length; i++) {
    const obs = staticObstacles[i];
    if (obs.type === 'circle') {
      const dist = Math.hypot(x - obs.x, z - obs.z);
      if (dist < radius + obs.radius) return false;
    } else if (obs.type === 'box') {
      if (
        Math.abs(x - obs.x) < obs.halfW + radius &&
        Math.abs(z - obs.z) < obs.halfD + radius
      ) {
        return false;
      }
    }
  }

  for (let i = 0; i < actors.length; i++) {
    const actor = actors[i];
    if (actor.type === 'walker' || actor.type === 'cyclist') {
      const dist = Math.hypot(x - actor.mesh.position.x, z - actor.mesh.position.z);
      if (dist < radius + 0.45) return false;
    }
  }

  return true;
}

// 每幀更新玩家移動、碰撞檢測、集章點觸發與寵物跟隨的函式
function updatePlayer() {
  if (!player) return;

  if (typeof isQuizOpen !== 'undefined' && isQuizOpen) {
    player.leftLeg.rotation.x = 0;
    player.rightLeg.rotation.x = 0;
    return;
  }

  if (player.isMoving) {
    const dir = new THREE.Vector3().subVectors(player.targetPos, player.mesh.position);
    dir.y = 0;
    const dist = dir.length();

    if (dist <= player.speed) {
      player.isMoving = false;
      player.leftLeg.rotation.x = 0;
      player.rightLeg.rotation.x = 0;
      player.mesh.position.y = 0;
      if (targetMarker) targetMarker.visible = false;
    } else {
      dir.normalize();
      const nextX = player.mesh.position.x + dir.x * player.speed;
      const nextZ = player.mesh.position.z + dir.z * player.speed;

      player.mesh.lookAt(player.targetPos.x, 0, player.targetPos.z);

      let moved = false;
      if (isPositionValid(nextX, nextZ, player.radius)) {
        player.mesh.position.set(nextX, 0, nextZ);
        moved = true;
      } else if (isPositionValid(nextX, player.mesh.position.z, player.radius)) {
        player.mesh.position.x = nextX;
        moved = true;
      } else if (isPositionValid(player.mesh.position.x, nextZ, player.radius)) {
        player.mesh.position.z = nextZ;
        moved = true;
      }

      if (!moved) {
        player.isMoving = false;
        player.leftLeg.rotation.x = 0;
        player.rightLeg.rotation.x = 0;
        player.mesh.position.y = 0;
        if (targetMarker) targetMarker.visible = false;
      } else {
        player.phase += 0.22;
        player.leftLeg.rotation.x = Math.sin(player.phase) * 0.65;
        player.rightLeg.rotation.x = -Math.sin(player.phase) * 0.65;
        player.mesh.position.y = Math.abs(Math.sin(player.phase)) * 0.05;
      }
    }
  }

  // 檢查玩家是否走到尚未完成的集章點附近，並觸發樂理知識考題
  let nearAnyUncompleted = false;
  for (let i = 0; i < stampPoints.length; i++) {
    const sp = stampPoints[i];
    const distToStamp = Math.hypot(player.mesh.position.x - sp.x, player.mesh.position.z - sp.z);
    if (!sp.completed && distToStamp < 1.25) {
      nearAnyUncompleted = true;
      if (player.lastTriggeredStampId !== sp.id && typeof openMusicQuiz === 'function') {
        player.lastTriggeredStampId = sp.id;
        player.isMoving = false;
        if (targetMarker) targetMarker.visible = false;
        openMusicQuiz(sp);
        break;
      }
    }
  }
  if (!nearAnyUncompleted) {
    player.lastTriggeredStampId = null;
  }

  // 更新跟隨寵物位置
  if (player.petMesh) {
    const distToOwner = player.petMesh.position.distanceTo(player.mesh.position);
    if (distToOwner > 1.15) {
      const petDir = new THREE.Vector3().subVectors(player.mesh.position, player.petMesh.position);
      petDir.y = 0;
      petDir.normalize();
      player.petMesh.position.addScaledVector(petDir, 0.085);
      player.petMesh.lookAt(player.mesh.position.x, 0, player.mesh.position.z);
      player.petMesh.position.y = Math.abs(Math.sin(frameCount * 0.25)) * 0.06;
    } else {
      player.petMesh.position.y = 0;
    }
  }
}

// 建立連接兩點之間橋梁的函式（含橋面、黃色欄杆與可行走區域註冊）
function createBridgeBetween(scene, posA, posB) {
  const delta = new THREE.Vector3().subVectors(posB, posA);
  const dist = delta.length();
  const mid = new THREE.Vector3().addVectors(posA, posB).multiplyScalar(0.5);
  const angleY = Math.atan2(delta.x, delta.z);

  const bridgeGroup = new THREE.Group();
  bridgeGroup.position.set(mid.x, 0, mid.z);
  bridgeGroup.rotation.y = angleY;

  const bridgeLen = Math.max(4, dist - 9.6);

  const deckGeo = new THREE.BoxGeometry(3.6, 0.3, bridgeLen);
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x6E6E6E, roughness: 0.7 });
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.set(0, -0.05, 0);
  deck.castShadow = true;
  deck.receiveShadow = true;
  bridgeGroup.add(deck);

  walkableZones.push({
    type: 'rect',
    x: mid.x,
    z: mid.z,
    halfW: 1.25,
    halfD: bridgeLen / 2 + 0.5,
    angleY: angleY
  });

  const railMat = new THREE.MeshStandardMaterial({ color: 0xFFD700, roughness: 0.4 });
  [-1.65, 1.65].forEach(rx => {
    const barGeo = new THREE.BoxGeometry(0.12, 0.12, bridgeLen);
    const topBar = new THREE.Mesh(barGeo, railMat);
    topBar.position.set(rx, 1.0, 0);
    topBar.castShadow = true;
    bridgeGroup.add(topBar);

    const midBar = new THREE.Mesh(barGeo, railMat);
    midBar.position.set(rx, 0.5, 0);
    midBar.castShadow = true;
    bridgeGroup.add(midBar);

    const halfLen = bridgeLen * 0.46;
    [-halfLen, 0, halfLen].forEach(pz => {
      const postGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.1, 8);
      const post = new THREE.Mesh(postGeo, railMat);
      post.position.set(rx, 0.55, pz);
      post.castShadow = true;
      bridgeGroup.add(post);
    });
  });

  scene.add(bridgeGroup);
}

// 建立位於正中央的「總統府」建築函式（含矩形碰撞箱防止穿牆）
function createPresidentialHall(scene, x, z, rotY) {
  const palace = new THREE.Group();
  palace.position.set(x, 0, z);
  palace.rotation.y = rotY;

  const brickMat = new THREE.MeshStandardMaterial({ color: 0xB84A39, roughness: 0.8 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xF4F4F0, roughness: 0.5 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x3A4A58, roughness: 0.7 });
  const domeMat = new THREE.MeshStandardMaterial({ color: 0xD4AF37, metalness: 0.4, roughness: 0.35 });

  const islandBase = new THREE.Mesh(new THREE.BoxGeometry(8.4, 1.6, 5.4), whiteMat);
  islandBase.position.set(0, -0.8, 0);
  islandBase.castShadow = true;
  islandBase.receiveShadow = true;
  palace.add(islandBase);

  const baseStep = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.35, 4.6), whiteMat);
  baseStep.position.set(0, 0.175, 0);
  baseStep.castShadow = true;
  baseStep.receiveShadow = true;
  palace.add(baseStep);

  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.2, 3.6), brickMat);
  mainBody.position.set(0, 1.45, 0);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  palace.add(mainBody);

  const porchBeam = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.45, 0.8), whiteMat);
  porchBeam.position.set(0, 2.35, 2.0);
  porchBeam.castShadow = true;
  palace.add(porchBeam);

  [-1.35, -0.45, 0.45, 1.35].forEach(cx => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.1, 12), whiteMat);
    col.position.set(cx, 1.4, 2.15);
    col.castShadow = true;
    col.receiveShadow = true;
    palace.add(col);
  });

  const mainRoof = new THREE.Mesh(new THREE.BoxGeometry(7.1, 0.5, 3.9), roofMat);
  mainRoof.position.set(0, 2.8, 0);
  mainRoof.castShadow = true;
  palace.add(mainRoof);

  const tower = new THREE.Mesh(new THREE.BoxGeometry(2.0, 3.4, 2.0), brickMat);
  tower.position.set(0, 4.7, -0.2);
  tower.castShadow = true;
  tower.receiveShadow = true;
  palace.add(tower);

  const towerTrim = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.3, 2.2), whiteMat);
  towerTrim.position.set(0, 6.3, -0.2);
  towerTrim.castShadow = true;
  palace.add(towerTrim);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.95, 16, 16), domeMat);
  dome.position.set(0, 7.05, -0.2);
  dome.castShadow = true;
  palace.add(dome);

  scene.add(palace);

  staticObstacles.push({
    type: 'box',
    x: x,
    z: z,
    halfW: 4.2,
    halfD: 2.7
  });
}

// 建立多邊形樹的函式（圓柱樹幹 ＋ 三顆大小不同的多面體球，含圓形碰撞箱）
function createPolyTree(scene, x, z, isPurple) {
  const treeGroup = new THREE.Group();
  treeGroup.position.set(x, 0, z);

  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.32, 1.8, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6B4423, roughness: 0.9, flatShading: true });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 0.9;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  treeGroup.add(trunk);

  const leafColor = isPurple ? 0x9B59B6 : 0x2ECC71;
  const leafMat = new THREE.MeshStandardMaterial({
    color: leafColor,
    roughness: 0.75,
    flatShading: true
  });

  const sphere1 = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 0), leafMat);
  sphere1.position.set(0, 2.2, 0);
  sphere1.castShadow = true;
  sphere1.receiveShadow = true;
  treeGroup.add(sphere1);

  const sphere2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 0), leafMat);
  sphere2.position.set(0.65, 2.75, 0.3);
  sphere2.castShadow = true;
  sphere2.receiveShadow = true;
  treeGroup.add(sphere2);

  const sphere3 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.65, 0), leafMat);
  sphere3.position.set(-0.55, 3.0, -0.25);
  sphere3.castShadow = true;
  sphere3.receiveShadow = true;
  treeGroup.add(sphere3);

  scene.add(treeGroup);

  staticObstacles.push({
    type: 'circle',
    x: x,
    z: z,
    radius: 0.55
  });
}

// 建立路燈的函式（圓柱燈柱 ＋ 球體燈泡 ＋ 柔和點光源，含圓形碰撞箱）
function createStreetLamp(scene, x, z) {
  const lampGroup = new THREE.Group();
  lampGroup.position.set(x, 0, z);

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2C3E50, metalness: 0.6, roughness: 0.4 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.3, 12), poleMat);
  base.position.y = 0.15;
  base.castShadow = true;
  lampGroup.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 3.4, 12), poleMat);
  pole.position.y = 1.7;
  pole.castShadow = true;
  lampGroup.add(pole);

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xFFF8DC,
    emissive: 0xFFD700,
    emissiveIntensity: 0.9
  });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 16), bulbMat);
  bulb.position.y = 3.55;
  lampGroup.add(bulb);

  const pointLight = new THREE.PointLight(0xFFE484, 0.6, 12);
  pointLight.position.set(0, 3.55, 0);
  lampGroup.add(pointLight);

  scene.add(lampGroup);

  staticObstacles.push({
    type: 'circle',
    x: x,
    z: z,
    radius: 0.4
  });
}

// 建立沿多個路徑點移動的「走路路人」函式
function createPathWalker(scene, waypoints, speed, shirtColor) {
  const group = new THREE.Group();
  group.position.copy(waypoints[0]);

  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.7 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xFFDBAC, roughness: 0.6 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x2B3A42, roughness: 0.8 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.65, 0.28), shirtMat);
  torso.position.y = 0.95;
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 16), skinMat);
  head.position.y = 1.52;
  head.castShadow = true;
  group.add(head);

  const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.6, 8), pantsMat);
  leftLeg.position.set(-0.12, 0.3, 0);
  leftLeg.castShadow = true;
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.6, 8), pantsMat);
  rightLeg.position.set(0.12, 0.3, 0);
  rightLeg.castShadow = true;
  group.add(rightLeg);

  scene.add(group);

  return {
    type: 'walker',
    mesh: group,
    leftLeg: leftLeg,
    rightLeg: rightLeg,
    waypoints: waypoints.map(v => v.clone()),
    waypointIndex: 1 % waypoints.length,
    speed: speed,
    phase: Math.random() * Math.PI * 2
  };
}

// 建立沿多個路徑點移動的「騎腳踏車路人」函式
function createPathCyclist(scene, waypoints, speed, jerseyColor) {
  const group = new THREE.Group();
  group.position.copy(waypoints[0]);

  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1E1E1E, roughness: 0.8 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xE74C3C, metalness: 0.5, roughness: 0.4 });
  const jerseyMat = new THREE.MeshStandardMaterial({ color: jerseyColor, roughness: 0.6 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xFFDBAC, roughness: 0.6 });

  const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.1, 16);
  wheelGeo.rotateZ(Math.PI / 2);

  const frontWheel = new THREE.Mesh(wheelGeo, wheelMat);
  frontWheel.position.set(0, 0.35, 0.55);
  frontWheel.castShadow = true;
  group.add(frontWheel);

  const backWheel = new THREE.Mesh(wheelGeo, wheelMat);
  backWheel.position.set(0, 0.35, -0.55);
  backWheel.castShadow = true;
  group.add(backWheel);

  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.15, 1.1), frameMat);
  frame.position.set(0, 0.55, 0);
  frame.castShadow = true;
  group.add(frame);

  const handlePost = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.55, 8), frameMat);
  handlePost.position.set(0, 0.78, 0.42);
  handlePost.rotation.x = -0.25;
  group.add(handlePost);

  const handleBar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.06), wheelMat);
  handleBar.position.set(0, 1.02, 0.36);
  group.add(handleBar);

  const riderBody = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.6, 0.25), jerseyMat);
  riderBody.position.set(0, 1.02, -0.05);
  riderBody.rotation.x = 0.35;
  riderBody.castShadow = true;
  group.add(riderBody);

  const riderHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 16), skinMat);
  riderHead.position.set(0, 1.48, 0.12);
  riderHead.castShadow = true;
  group.add(riderHead);

  scene.add(group);

  return {
    type: 'cyclist',
    mesh: group,
    frontWheel: frontWheel,
    backWheel: backWheel,
    waypoints: waypoints.map(v => v.clone()),
    waypointIndex: 1 % waypoints.length,
    speed: speed,
    phase: 0
  };
}

// 建立「噴射背包飛行員」的函式
function createJetpackFlyer(scene) {
  const group = new THREE.Group();

  const suitMat = new THREE.MeshStandardMaterial({ color: 0x3498DB, roughness: 0.5 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xFFDBAC, roughness: 0.6 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xBDC3C7, metalness: 0.7, roughness: 0.3 });
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xFF6600,
    emissive: 0xFF4500,
    emissiveIntensity: 1.2
  });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.65, 0.28), suitMat);
  torso.position.set(0, 0, 0);
  torso.rotation.x = 0.45;
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 16), skinMat);
  head.position.set(0, 0.45, 0.18);
  head.castShadow = true;
  group.add(head);

  [-0.12, 0.12].forEach(lx => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.55, 8), suitMat);
    leg.position.set(lx, -0.45, -0.22);
    leg.rotation.x = 0.45;
    leg.castShadow = true;
    group.add(leg);
  });

  const packBase = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.35, 0.14), metalMat);
  packBase.position.set(0, 0.05, -0.22);
  packBase.rotation.x = 0.45;
  group.add(packBase);

  const flames = [];
  [-0.14, 0.14].forEach(px => {
    const thruster = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.5, 10), metalMat);
    thruster.position.set(px, 0.02, -0.28);
    thruster.rotation.x = 0.45;
    thruster.castShadow = true;
    group.add(thruster);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.45, 8), flameMat);
    flame.rotation.x = Math.PI + 0.45;
    flame.position.set(px, -0.32, -0.45);
    group.add(flame);
    flames.push(flame);
  });

  scene.add(group);

  return {
    type: 'jetpack',
    mesh: group,
    flames: flames,
    angle: 0,
    speed: 0.018
  };
}

// 建立「海盜船」的函式
function createPirateShip(scene) {
  const ship = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({ color: 0x5C3A21, roughness: 0.85 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x8B5A2B, roughness: 0.8 });
  const sailMat = new THREE.MeshStandardMaterial({ color: 0xF5F5DC, roughness: 0.7 });
  const flagMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 5.2), hullMat);
  hull.position.set(0, 0.3, 0);
  hull.castShadow = true;
  hull.receiveShadow = true;
  ship.add(hull);

  const bow = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.15, 1.7), hullMat);
  bow.position.set(0, 0.3, 2.6);
  bow.rotation.y = Math.PI / 4;
  bow.castShadow = true;
  ship.add(bow);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 1.6), deckMat);
  cabin.position.set(0, 1.25, -1.7);
  cabin.castShadow = true;
  cabin.receiveShadow = true;
  ship.add(cabin);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 5.2, 8), hullMat);
  mast.position.set(0, 3.1, 0.3);
  mast.castShadow = true;
  ship.add(mast);

  const mainSail = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 0.12), sailMat);
  mainSail.position.set(0, 3.3, 0.45);
  mainSail.castShadow = true;
  ship.add(mainSail);

  const topSail = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.1, 0.12), sailMat);
  topSail.position.set(0, 4.9, 0.42);
  topSail.castShadow = true;
  ship.add(topSail);

  const pirateFlag = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 1.1), flagMat);
  pirateFlag.position.set(0, 5.7, -0.25);
  pirateFlag.castShadow = true;
  ship.add(pirateFlag);

  scene.add(ship);

  return {
    type: 'pirateShip',
    mesh: ship,
    angle: Math.PI / 2,
    speed: 0.008
  };
}

// 每幀更新所有 NPC（路人、騎士、噴射背包飛行員與海盜船）位置的函式
function updateActors() {
  actors.forEach(actor => {
    if (actor.type === 'jetpack') {
      actor.angle += actor.speed;
      const x = Math.sin(actor.angle) * 16;
      const z = Math.sin(actor.angle * 2) * 8;
      const y = 8.6 + Math.sin(actor.angle * 3) * 0.8;
      actor.mesh.position.set(x, y, z);

      const nextAngle = actor.angle + 0.05;
      const nextX = Math.sin(nextAngle) * 16;
      const nextZ = Math.sin(nextAngle * 2) * 8;
      const nextY = 8.6 + Math.sin(nextAngle * 3) * 0.8;
      actor.mesh.lookAt(nextX, nextY, nextZ);

      actor.flames.forEach(flame => {
        const flicker = 0.8 + Math.random() * 0.6;
        flame.scale.set(1, flicker, 1);
      });
      return;
    }

    if (actor.type === 'pirateShip') {
      actor.angle += actor.speed;
      const x = Math.cos(actor.angle) * 29;
      const z = Math.sin(actor.angle) * 26;
      const y = -0.75 + Math.sin(actor.angle * 8) * 0.12;
      actor.mesh.position.set(x, y, z);

      const nextAngle = actor.angle + 0.05;
      const nextX = Math.cos(nextAngle) * 29;
      const nextZ = Math.sin(nextAngle) * 26;
      actor.mesh.lookAt(nextX, y, nextZ);
      actor.mesh.rotation.z = Math.sin(actor.angle * 6) * 0.06;
      return;
    }

    const targetPt = actor.waypoints[actor.waypointIndex];
    const dir = new THREE.Vector3().subVectors(targetPt, actor.mesh.position);
    const dist = dir.length();

    if (dist < actor.speed) {
      actor.waypointIndex = (actor.waypointIndex + 1) % actor.waypoints.length;
    } else {
      dir.normalize();
      actor.mesh.position.addScaledVector(dir, actor.speed);
      actor.mesh.lookAt(targetPt);

      actor.phase += 0.15;

      if (actor.type === 'walker') {
        actor.leftLeg.rotation.x = Math.sin(actor.phase) * 0.6;
        actor.rightLeg.rotation.x = -Math.sin(actor.phase) * 0.6;
        actor.mesh.position.y = Math.abs(Math.sin(actor.phase)) * 0.05;
      } else if (actor.type === 'cyclist') {
        actor.frontWheel.rotation.x += actor.speed * 2.5;
        actor.backWheel.rotation.x += actor.speed * 2.5;
      }
    }
  });
}