// 宣告 Three.js 核心元件：場景、透視攝影機、渲染器、軌道控制器
let scene, camera, renderer, controls;

// 宣告縮放倍率變數 viewSize（由滑鼠滾輪改變，預設為 1.0）
let viewSize = 1.0;
// 宣告平滑過渡後的實際縮放倍率變數
let smoothViewSize = 1.0;

// 宣告攝影機基準距離常數
const baseDistance = 40;

// 宣告遊戲是否已開始（完成角色建立後設為 true）
let gameStarted = false;
// 宣告角色建立設定面板的 DOM 容器
let setupModal = null;

// 宣告樂理考題視窗狀態與相關 DOM 元件
let isQuizOpen = false;
let quizModal = null;
let currentActiveStamp = null;

// 宣告滑鼠射線投射器與滑鼠標準化座標（用於點擊地面移動玩家）
let raycaster = new THREE.Raycaster();
let pointer = new THREE.Vector2();
// 記錄滑鼠按下時的螢幕座標（用來區分「點擊移動」與「按住拖曳旋轉攝影機」）
let mouseDownPos = { x: 0, y: 0 };

// p5.js 初始化函式（程式啟動時執行一次）
function setup() {
  // 建立與視窗同寬高的 p5 畫布用於繪製提示文字與進度
  const p5Canvas = createCanvas(windowWidth, windowHeight);
  // 將 p5 畫布定位於左上角 (0, 0)
  p5Canvas.position(0, 0);
  // 設定 p5 畫布圖層在 Three.js 之上
  p5Canvas.style('z-index', '10');
  // 讓滑鼠事件穿透 p5 畫布傳遞給底下的 Three.js 畫布
  p5Canvas.style('pointer-events', 'none');

  // 初始化 Three.js 場景
  scene = new THREE.Scene();
  // 設定天空背景色為淺天藍色
  scene.background = new THREE.Color(0xD6EEFF);
  // 加入淡藍色距離霧氣增加空間景深
  scene.fog = new THREE.FogExp2(0xD6EEFF, 0.007);

  // 初始化透視攝影機（初始視角 45 度、視窗長寬比、近裁剪面 0.1、遠裁剪面 1000）
  camera = new THREE.PerspectiveCamera(45, windowWidth / windowHeight, 0.1, 1000);
  // 計算 45 度弧度值
  const initAngle = Math.PI / 4;
  // 計算初始攝影機距離
  const initDist = baseDistance * viewSize;
  // 設定攝影機位於「右上方 45 度」往下看
  camera.position.set(
    initDist * Math.cos(initAngle),
    initDist * Math.sin(initAngle),
    initDist * Math.cos(initAngle)
  );
  // 讓攝影機對準場景正中央
  camera.lookAt(0, 0, 0);

  // 初始化 WebGL 渲染器並開啟抗鋸齒
  renderer = new THREE.WebGLRenderer({ antialias: true });
  // 設定渲染器輸出尺寸為全視窗
  renderer.setSize(windowWidth, windowHeight);
  // 設定裝置像素比確保高解析度螢幕畫面清晰
  renderer.setPixelRatio(window.devicePixelRatio);
  // 開啟陰影貼圖功能
  renderer.shadowMap.enabled = true;
  // 設定陰影貼圖為 PCFSoftShadowMap 產生柔和陰影
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // 將 Three.js 畫布加入網頁 body 中
  document.body.appendChild(renderer.domElement);

  // 監聽 Three.js 畫布的滑鼠按下與放開事件
  renderer.domElement.addEventListener('pointerdown', onCanvasPointerDown);
  renderer.domElement.addEventListener('pointerup', onCanvasPointerUp);

  // 加入半球光提供柔和的天空與水面環境光
  const hemiLight = new THREE.HemisphereLight(0xFFFFFF, 0x87CEFA, 0.65);
  hemiLight.position.set(0, 50, 0);
  scene.add(hemiLight);

  // 加入平行光作為主太陽光並投射柔和陰影
  const dirLight = new THREE.DirectionalLight(0xFFFDF5, 0.85);
  dirLight.position.set(25, 35, 20);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  const d = 34;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  dirLight.shadow.camera.near = 1;
  dirLight.shadow.camera.far = 110;
  dirLight.shadow.bias = -0.0005;
  scene.add(dirLight);

  // 初始化軌道控制器（實現滑鼠按下左鍵旋轉攝影機角度）
  controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enableZoom = false;
  controls.mouseButtons = {
    LEFT: THREE.MOUSE.ROTATE,
    MIDDLE: null,
    RIGHT: null
  };
  controls.maxPolarAngle = Math.PI / 2 - 0.05;
  controls.target.set(0, 0, 0);

  // 呼叫 scene.js 的函式建立所有 3D 場景物件
  buildSceneObjects(scene);

  // 建立遊戲開始前的「玩家角色設定」視窗介面
  createCharacterSetupUI();
}

// 建立遊戲開始時的玩家角色設定面板（DOM 介面）
function createCharacterSetupUI() {
  setupModal = createDiv('');
  setupModal.style('position', 'fixed');
  setupModal.style('top', '0');
  setupModal.style('left', '0');
  setupModal.style('width', '100%');
  setupModal.style('height', '100%');
  setupModal.style('background', 'rgba(15, 23, 42, 0.65)');
  setupModal.style('display', 'flex');
  setupModal.style('justify-content', 'center');
  setupModal.style('align-items', 'center');
  setupModal.style('z-index', '100');
  setupModal.style('font-family', 'sans-serif');

  const panel = createDiv('');
  panel.parent(setupModal);
  panel.style('background', '#FFFFFF');
  panel.style('padding', '28px 32px');
  panel.style('border-radius', '14px');
  panel.style('width', '340px');
  panel.style('box-shadow', '0 20px 40px rgba(0,0,0,0.35)');
  panel.style('color', '#1E293B');

  const title = createElement('h2', '建立你的玩家角色');
  title.parent(panel);
  title.style('margin', '0 0 18px 0');
  title.style('font-size', '20px');
  title.style('text-align', 'center');

  const nameLabel = createDiv('玩家暱稱：');
  nameLabel.parent(panel);
  nameLabel.style('font-weight', 'bold');
  nameLabel.style('margin-bottom', '6px');

  const nameInput = createInput('小島探險家');
  nameInput.parent(panel);
  nameInput.style('width', '100%');
  nameInput.style('box-sizing', 'border-box');
  nameInput.style('padding', '8px 10px');
  nameInput.style('margin-bottom', '14px');
  nameInput.style('border', '1px solid #CBD5E1');
  nameInput.style('border-radius', '6px');

  const shirtRow = createDiv('');
  shirtRow.parent(panel);
  shirtRow.style('display', 'flex');
  shirtRow.style('justify-content', 'space-between');
  shirtRow.style('align-items', 'center');
  shirtRow.style('margin-bottom', '12px');
  createSpan('上衣顏色：').parent(shirtRow).style('font-weight', 'bold');
  const shirtColorPicker = createColorPicker('#3B82F6');
  shirtColorPicker.parent(shirtRow);

  const hairRow = createDiv('');
  hairRow.parent(panel);
  hairRow.style('display', 'flex');
  hairRow.style('justify-content', 'space-between');
  hairRow.style('align-items', 'center');
  hairRow.style('margin-bottom', '14px');
  createSpan('頭髮顏色：').parent(hairRow).style('font-weight', 'bold');
  const hairColorPicker = createColorPicker('#3E2723');
  hairColorPicker.parent(hairRow);

  const hatCheck = createCheckbox(' 戴帽子', true);
  hatCheck.parent(panel);
  hatCheck.style('margin-bottom', '8px');
  hatCheck.style('font-weight', 'bold');

  const bagCheck = createCheckbox(' 背背包', true);
  bagCheck.parent(panel);
  bagCheck.style('margin-bottom', '8px');
  bagCheck.style('font-weight', 'bold');

  const petCheck = createCheckbox(' 帶著寵物（小狗）', true);
  petCheck.parent(panel);
  petCheck.style('margin-bottom', '20px');
  petCheck.style('font-weight', 'bold');

  const startBtn = createButton('開始遊戲');
  startBtn.parent(panel);
  startBtn.style('width', '100%');
  startBtn.style('padding', '10px');
  startBtn.style('background', '#10B981');
  startBtn.style('color', '#FFFFFF');
  startBtn.style('border', 'none');
  startBtn.style('border-radius', '8px');
  startBtn.style('font-size', '16px');
  startBtn.style('font-weight', 'bold');
  startBtn.style('cursor', 'pointer');

  startBtn.mousePressed(() => {
    const options = {
      nickname: nameInput.value().trim() || '冒險者',
      shirtColor: shirtColorPicker.value(),
      hairColor: hairColorPicker.value(),
      hasHat: hatCheck.checked(),
      hasBackpack: bagCheck.checked(),
      hasPet: petCheck.checked()
    };
    createCustomPlayer(scene, options);
    gameStarted = true;
    setupModal.remove();
  });
}

// 開啟指定集章點的「四選一樂理知識考題」視窗
function openMusicQuiz(stampObj) {
  if (isQuizOpen || stampObj.completed) return;
  isQuizOpen = true;
  currentActiveStamp = stampObj;

  // 建立考題全螢幕遮罩
  quizModal = createDiv('');
  quizModal.style('position', 'fixed');
  quizModal.style('top', '0');
  quizModal.style('left', '0');
  quizModal.style('width', '100%');
  quizModal.style('height', '100%');
  quizModal.style('background', 'rgba(15, 23, 42, 0.55)');
  quizModal.style('display', 'flex');
  quizModal.style('justify-content', 'center');
  quizModal.style('align-items', 'center');
  quizModal.style('z-index', '120');
  quizModal.style('font-family', 'sans-serif');

  // 建立考題卡片
  const card = createDiv('');
  card.parent(quizModal);
  card.style('background', '#FFFFFF');
  card.style('padding', '24px 28px');
  card.style('border-radius', '14px');
  card.style('width', '380px');
  card.style('box-shadow', '0 20px 40px rgba(0,0,0,0.35)');
  card.style('color', '#0F172A');

  // 標示集章點編號與主題
  const badge = createDiv(`集章點 #${stampObj.id} ｜ 樂理知識挑戰`);
  badge.parent(card);
  badge.style('font-size', '13px');
  badge.style('font-weight', 'bold');
  badge.style('color', '#EA580C');
  badge.style('margin-bottom', '8px');

  // 顯示考題題目
  const qText = createElement('h3', stampObj.quiz.question);
  qText.parent(card);
  qText.style('margin', '0 0 16px 0');
  qText.style('font-size', '17px');
  qText.style('line-height', '1.45');

  // 顯示作答結果回饋區（打勾或打叉符號）
  const feedbackBox = createDiv('');
  feedbackBox.parent(card);
  feedbackBox.style('min-height', '28px');
  feedbackBox.style('margin-bottom', '12px');
  feedbackBox.style('font-size', '16px');
  feedbackBox.style('font-weight', 'bold');
  feedbackBox.style('text-align', 'center');

  // 產生四個選項按鈕
  stampObj.quiz.options.forEach((optLabel, idx) => {
    const btn = createButton(`${['A', 'B', 'C', 'D'][idx]}. ${optLabel}`);
    btn.parent(card);
    btn.style('display', 'block');
    btn.style('width', '100%');
    btn.style('text-align', 'left');
    btn.style('padding', '10px 14px');
    btn.style('margin-bottom', '8px');
    btn.style('background', '#F8FAFC');
    btn.style('color', '#1E293B');
    btn.style('border', '1px solid #CBD5E1');
    btn.style('border-radius', '8px');
    btn.style('font-size', '15px');
    btn.style('cursor', 'pointer');

    // 點擊選項判斷對錯
    btn.mousePressed(() => {
      if (idx === stampObj.quiz.answer) {
        // 答對：顯示打勾符號，並將原本空心橘色圓圈改為實心橘色圓圈
        feedbackBox.html('✔ 答對了！集章點已轉為實心橘色圓圈');
        feedbackBox.style('color', '#16A34A');
        btn.style('background', '#DCFCE7');
        btn.style('border-color', '#16A34A');

        // 更新 3D 場景中的集章點為實心橘色圓圈
        markStampCompleted(stampObj.id);

        // 稍微停留後關閉考題視窗
        setTimeout(() => {
          closeMusicQuiz();
        }, 700);
      } else {
        // 答錯：顯示打叉符號提示，可再選其他選項
        feedbackBox.html('✘ 答錯了，再試試看其他選項！');
        feedbackBox.style('color', '#DC2626');
        btn.style('background', '#FEE2E2');
        btn.style('border-color', '#DC2626');
      }
    });
  });

  // 提供關閉考題視窗按鈕（若想先移動再回來作答）
  const closeBtn = createButton('暫時關閉');
  closeBtn.parent(card);
  closeBtn.style('width', '100%');
  closeBtn.style('margin-top', '6px');
  closeBtn.style('padding', '7px');
  closeBtn.style('background', '#E2E8F0');
  closeBtn.style('color', '#334155');
  closeBtn.style('border', 'none');
  closeBtn.style('border-radius', '6px');
  closeBtn.style('font-size', '13px');
  closeBtn.style('cursor', 'pointer');
  closeBtn.mousePressed(() => {
    closeMusicQuiz();
  });
}

// 關閉樂理考題視窗的函式
function closeMusicQuiz() {
  if (quizModal) {
    quizModal.remove();
    quizModal = null;
  }
  isQuizOpen = false;
  currentActiveStamp = null;
}

// 滑鼠按下事件：記錄按下座標以區分「單純點擊」與「拖曳旋轉」
function onCanvasPointerDown(event) {
  if (!gameStarted || isQuizOpen || event.button !== 0) return;
  mouseDownPos.x = event.clientX;
  mouseDownPos.y = event.clientY;
}

// 滑鼠放開事件：若移動距離極小則視為「點擊地面移動玩家」
function onCanvasPointerUp(event) {
  if (!gameStarted || isQuizOpen || event.button !== 0) return;
  const moveDist = Math.hypot(event.clientX - mouseDownPos.x, event.clientY - mouseDownPos.y);
  if (moveDist < 5) {
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(pointer, camera);
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hitPoint = new THREE.Vector3();

    if (raycaster.ray.intersectPlane(groundPlane, hitPoint)) {
      if (player && isPositionValid(hitPoint.x, hitPoint.z, player.radius)) {
        setPlayerTarget(hitPoint);
      }
    }
  }
}

// p5.js 主繪圖迴圈（每秒執行約 60 次）
function draw() {
  clear();

  if (gameStarted && !isQuizOpen) {
    const clampedY = constrain(mouseY, 0, height);
    const targetFov = map(clampedY, 0, height, 50, 20);
    camera.fov = lerp(camera.fov, targetFov, 0.1);
    camera.updateProjectionMatrix();
  }

  if (abs(smoothViewSize - viewSize) > 0.0001) {
    const prevDist = baseDistance * smoothViewSize;
    smoothViewSize = lerp(smoothViewSize, viewSize, 0.15);
    const nextDist = baseDistance * smoothViewSize;
    const scaleRatio = nextDist / prevDist;

    const offset = new THREE.Vector3().subVectors(camera.position, controls.target);
    offset.multiplyScalar(scaleRatio);
    camera.position.copy(controls.target).add(offset);
  }

  controls.update();

  updateActors();
  updatePlayer();

  renderer.render(scene, camera);

  if (gameStarted) {
    drawHUD();
  }
}

// p5.js 滑鼠滾輪事件監聽函式（改變 viewSize 進行縮放）
function mouseWheel(event) {
  if (!gameStarted || isQuizOpen) return;
  viewSize += event.delta * 0.001;
  viewSize = constrain(viewSize, 0.4, 2.2);
  return false;
}

// 繪製左上角操作狀態、打勾進度與全部完成訊息的輔助函式
function drawHUD() {
  // 統計目前已答對完成的集章點數量與打勾圖示
  const completedCount = stampPoints.filter(sp => sp.completed).length;
  const totalCount = stampPoints.length;
  const allCompleted = completedCount === totalCount && totalCount > 0;
  const checkMarks = stampPoints.map(sp => (sp.completed ? '✔' : '◻')).join(' ');

  // 依據是否全部完成調整左上角面板高度
  const boxHeight = allCompleted ? 174 : 150;

  fill(20, 30, 45, 180);
  noStroke();
  rect(16, 16, 330, boxHeight, 8);

  fill(255);
  textSize(13);
  textAlign(LEFT, TOP);
  text(`攝影機視角 (FOV)：${camera.fov.toFixed(1)}° (上下移動滑鼠)`, 28, 26);
  text(`場景縮放 (viewSize)：${viewSize.toFixed(2)} (滾動滑鼠滾輪)`, 28, 48);
  text(`旋轉視角：按住左鍵拖曳 ｜ 移動：左鍵點擊地面`, 28, 70);

  // 顯示 5 題集章打勾進度
  fill(255, 185, 80);
  textStyle(BOLD);
  text(`樂理集章進度：${checkMarks} (${completedCount}/${totalCount})`, 28, 96);
  textStyle(NORMAL);

  // 全部答對時顯示完成訊息
  if (allCompleted) {
    fill(74, 222, 128);
    textStyle(BOLD);
    text('🎉 恭喜全部答對！5 個樂理集章已全部完成！', 28, 124);
    textStyle(NORMAL);
  }
}

// p5.js 視窗大小改變事件（維持全螢幕自適應）
function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  camera.aspect = windowWidth / windowHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(windowWidth, windowHeight);
}