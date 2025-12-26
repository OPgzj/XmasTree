// 1. 统一引入源，防止版本冲突导致黑屏
import * as THREE from 'https://esm.sh/three@0.160.0';
import { EffectComposer } from 'https://esm.sh/three@0.160.0/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'https://esm.sh/three@0.160.0/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'https://esm.sh/three@0.160.0/examples/jsm/postprocessing/UnrealBloomPass.js';
import { photoData } from './Massets.js'; 

// =========================================
// 🛠️ 配置区域
// =========================================
const CONFIG = {
    leafCount: 3500,        
    pinkHeartCount: 2000,
    photoCountPerImg: 2,    
    heartSize: 0.18,        
    explosionRadius: 30,    
    restoreSpeed: 0.03,     
    explosionSpeed: 0.04,   
    autoRotateSpeed: 0.0008,

    // 👇 【修改点】辉光参数调整
    bloomStrength: 0.25, // 强度：稍微降低一点，不要太刺眼
    bloomRadius: 0.008,   // 半径：大幅减小 (原来是0.8)，让光芒收束在星星附近
    bloomThreshold: 0.8 // 阈值：只有非常亮的东西(星星)才发光，不影响粒子
};

// =========================================
// 🚀 初始化场景
// =========================================
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x050505, 0.02); 

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 1.8, 4.5); 
camera.lookAt(0, 1.5, 0);

const renderer = new THREE.WebGLRenderer({ antialias: false }); // 关闭抗锯齿以提升性能
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0x000000); // 显式设置黑色背景
renderer.toneMapping = THREE.ReinhardToneMapping;
renderer.toneMappingExposure = 1.0;
document.getElementById('canvas-container').appendChild(renderer.domElement);

// =========================================
// ✨ 后期处理 (修复粒子消失的关键)
// =========================================
const renderScene = new RenderPass(scene, camera);

const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    CONFIG.bloomStrength,
    CONFIG.bloomRadius,
    CONFIG.bloomThreshold
);

const composer = new EffectComposer(renderer);
composer.addPass(renderScene);
composer.addPass(bloomPass);

// 环境光
const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
scene.add(ambientLight);

// =========================================
// ✨ 树顶星星
// =========================================
function createStarShape(outerRadius, innerRadius) {
    const shape = new THREE.Shape();
    const PI2 = Math.PI * 2;
    const offset = -Math.PI / 2; 
    shape.moveTo(Math.cos(offset)*outerRadius, Math.sin(offset)*outerRadius);
    for(let i = 0; i < 5; i++) {
        let a1 = (i + 0.5) / 5 * PI2 + offset;
        shape.lineTo(Math.cos(a1) * innerRadius, Math.sin(a1) * innerRadius);
        let a2 = (i + 1) / 5 * PI2 + offset;
        shape.lineTo(Math.cos(a2) * outerRadius, Math.sin(a2) * outerRadius);
    }
    shape.closePath();
    return shape;
}

const starShape = createStarShape(0.3, 0.15);
const extrudeSettings = {
    depth: 0.08, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1
};
const starGeo = new THREE.ExtrudeGeometry(starShape, extrudeSettings);
starGeo.center(); 

const starMat = new THREE.MeshStandardMaterial({ 
    color: 0xFFD700,     
    metalness: 0.9,      
    roughness: 0.1, 
    emissive: 0xFFD700,
    emissiveIntensity: 4.0 // 保持高强度以触发辉光
});

const topStar = new THREE.Mesh(starGeo, starMat);
topStar.position.y = 4.2;
scene.add(topStar);

const starLight = new THREE.PointLight(0xFFD700, 2.0, 15);
starLight.position.set(0, 4.2, 0);
scene.add(starLight);

// =========================================
// 📐 辅助函数
// =========================================
function fitImageToSquare(image) {
    const canvas = document.createElement('canvas');
    const maxDim = Math.max(image.width, image.height);
    canvas.width = maxDim; canvas.height = maxDim;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, maxDim, maxDim);
    ctx.drawImage(image, (maxDim - image.width)/2, (maxDim - image.height)/2);
    return new THREE.CanvasTexture(canvas);
}

function getHeartPosition(index, total) {
    const t = (index / total) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = 13 * Math.cos(t) - 5 * Math.cos(2*t) - 2 * Math.cos(3*t) - Math.cos(4*t);
    const z = (Math.random() - 0.5) * 5; 
    return new THREE.Vector3(
        x * CONFIG.heartSize, 
        y * CONFIG.heartSize + 2.0, 
        z * CONFIG.heartSize * 0.3
    );
}

// 全局变量
const treeSystems = []; 
let pinkHeartSystem = null;

// =========================================
// 🎨 圣诞树系统 (提升了粒子可视度)
// =========================================
function createTreeSystem(count, texture = null) {
    const geometry = new THREE.BufferGeometry();
    const positions = [];
    const colors = [];
    const treePositions = [];      
    const explosionPositions = []; 
    const colorGreen = new THREE.Color(0x2E8B57);

    for (let i = 0; i < count; i++) {
        const y = Math.random() * 4;
        const radiusBase = (4 - y) * 0.45;
        const rOffset = texture ? (0.95 + Math.random() * 0.1) : Math.random();
        const r = radiusBase * rOffset;
        const angle = Math.random() * Math.PI * 2;
        
        positions.push(Math.cos(angle)*r, y, Math.sin(angle)*r);
        treePositions.push(Math.cos(angle)*r, y, Math.sin(angle)*r);

        // 爆炸位置
        const theta = Math.random() * Math.PI * 2; 
        const phi = Math.acos(2 * Math.random() - 1); 
        const radius = Math.cbrt(Math.random()) * CONFIG.explosionRadius; 
        explosionPositions.push(
            radius * Math.sin(phi) * Math.cos(theta),
            radius * Math.sin(phi) * Math.sin(theta) + 2,
            radius * Math.cos(phi)
        );

        if (!texture) {
            if (Math.random() > 0.92) {
                // 灯饰：稍微亮一点
                colors.push(1.2, 1.0, 0.6); 
            } else {
                const mix = 0.4 + Math.random() * 0.6;
                colors.push(colorGreen.r * mix, colorGreen.g * mix, colorGreen.b * mix);
            }
        }
    }

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    if (!texture) geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

    // const material = new THREE.PointsMaterial({
    //         // 大小设置保持不变
    //         size: texture ? 0.5 : 0.07, 
    //         map: texture,
    //         vertexColors: !texture,
    //         // color: texture ? 0x999999 : 0xffffff,
    //         // 👇【修改点1】透明设置
    //         // transparent 必须为 true，因为我们需要隐藏掉长方形照片周围多余的透明区域
    //         transparent: true, 
            
    //         // opacity 设为 1.0，保证照片中间的内容是完全不透的
    //         opacity: texture ? 1.0 : 0.9, 
            
    //         depthWrite: false,
            
    //         // 👇【修改点2】核心修改！
    //         // 如果是照片(texture)，使用 NormalBlending (正常混合) -> 看起来像实心纸片
    //         // 如果是树叶，使用 AdditiveBlending (叠加混合) -> 看起来像发光的光点
    //         blending: texture ? THREE.NormalBlending : THREE.AdditiveBlending,
    //     });

    const material = new THREE.PointsMaterial({
        size: texture ? 0.5 : 0.07, 
        map: texture,
        vertexColors: !texture,
        
        // 1. 开启透明支持 (为了处理照片边缘的留白)
        transparent: true, 
        opacity: texture ? 1.0 : 0.9, 

        // 👇【核心修改点 1】深度写入
        // 如果是照片(texture)，必须设为 true！
        // 这样照片就会像一面墙，挡住它背后的绿点。
        // 如果是树叶，保持 false (为了光效叠加)。
        depthWrite: texture ? true : false, 

        // 👇【核心修改点 2】Alpha 测试 (剪裁)
        // 这一步非常关键！
        // 它告诉显卡：如果照片边缘是透明的，就丢弃；如果是图片内容，就把它当成固体渲染。
        // 0.5 是阈值，不透的地方硬渲染，透的地方直接挖空。
        alphaTest: texture ? 0.5 : 0, 

        // 3. 混合模式
        // 照片用 Normal (正常遮挡)，树叶用 Additive (发光叠加)
        blending: texture ? THREE.NormalBlending : THREE.AdditiveBlending,
        
        // 4. 颜色修正 (之前的灰色滤镜，防止过曝)
        // color: texture ? 0x999999 : 0xffffff,
        color: 0xffffff,
    });
    
    // // ...
    const points = new THREE.Points(geometry, material);
    scene.add(points);
    treeSystems.push({
        mesh: points, treePos: treePositions, explosionPos: explosionPositions, 
        geometry: geometry, material: material, isPhoto: !!texture, initialSize: material.size
    });
}

function createPinkHeartSystem() {
    const geometry = new THREE.BufferGeometry();
    const positions = [];
    const targetPositions = []; 
    for (let i = 0; i < CONFIG.pinkHeartCount; i++) {
        positions.push(0, 2, 0);
        const hPos = getHeartPosition(i, CONFIG.pinkHeartCount);
        hPos.x += (Math.random() - 0.5) * 0.2;
        hPos.y += (Math.random() - 0.5) * 0.2;
        hPos.z += (Math.random() - 0.5) * 0.2;
        targetPositions.push(hPos.x, hPos.y, hPos.z);
    }
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
        color: 0xFF69B4, size: 0.08, transparent: true, opacity: 0, 
        depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geometry, material);
    scene.add(points);
    points.scale.set(0.1, 0.1, 0.1);
    pinkHeartSystem = { mesh: points, targetPos: targetPositions, geometry: geometry, material: material };
}

// =========================================
// 📥 初始化逻辑 (修复死锁)
// =========================================
function init() {
    createTreeSystem(CONFIG.leafCount, null);
    createPinkHeartSystem();

    if (photoData && photoData.length > 0) {
        let loadedCount = 0;
        const total = photoData.length;
        
        // 无论成功失败都会调用的回调
        const checkDone = () => {
            loadedCount++;
            if(loadedCount === total) {
                const el = document.getElementById('loading');
                if(el) el.style.display = 'none';
            }
        };

        photoData.forEach(base64Str => {
            const image = new Image();
            image.src = base64Str;
            image.onload = () => {
                try {
                    const fixedTexture = fitImageToSquare(image);
                    createTreeSystem(CONFIG.photoCountPerImg, fixedTexture);
                } catch(e) { console.log(e); }
                checkDone();
            };
            image.onerror = () => { checkDone(); };
        });
    } else {
        document.getElementById('loading').style.display = 'none';
    }
}
init();

// =========================================
// 🎬 交互与动画
// =========================================
let isExploded = false; 
let mouseX = 0;
let windowHalfX = window.innerWidth / 2;


// =========================================
// 👆 交互控制 (优化版：区分点击和拖拽)
// =========================================

// 状态变量
let isDragging = false;      // 是否正在拖拽
let previousMousePosition = { x: 0, y: 0 }; // 上一帧鼠标位置
let startMousePosition = { x: 0, y: 0 };    // 按下时的初始位置

// 1. 按下手指：记录初始位置，准备判断
document.addEventListener('pointerdown', (e) => {
    isDragging = false; // 重置拖拽状态
    
    // 记录按下时的坐标
    startMousePosition = { x: e.clientX, y: e.clientY };
    previousMousePosition = { x: e.clientX, y: e.clientY };
});

// 2. 移动手指：处理旋转
document.addEventListener('pointermove', (e) => {
    // 只有当鼠标/手指按下时才处理拖拽
    if (e.buttons === 0 && e.type === 'pointermove') return; // 针对鼠标没按下时忽略

    // 计算移动的增量 (Delta)
    const deltaMove = {
        x: e.clientX - previousMousePosition.x,
        y: e.clientY - previousMousePosition.y
    };

    // 更新上一帧位置
    previousMousePosition = { x: e.clientX, y: e.clientY };

    // --- 核心逻辑：判断是否是拖拽 ---
    // 计算从按下到现在总共移动了多远
    const moveDistance = Math.sqrt(
        Math.pow(e.clientX - startMousePosition.x, 2) + 
        Math.pow(e.clientY - startMousePosition.y, 2)
    );

    // 如果移动距离超过 5 像素，就认为是“拖拽”，不是“点击”
    if (moveDistance > 5) {
        isDragging = true;
    }

    // --- 执行旋转 (仅在拖拽状态下) ---
    // 如果正在拖拽，且没有处于爆炸状态(或者你想爆炸时也能转，去掉!isExploded即可)
    if (isDragging && !isExploded) {
        // 旋转灵敏度 (调整这个数字改变旋转速度)
        const rotateSpeed = 0.005; 

        // 旋转所有树木层
        treeSystems.forEach(sys => {
            sys.mesh.rotation.y += deltaMove.x * rotateSpeed;
        });
        
        // 别忘了旋转顶部的星星
        if(typeof topStar !== 'undefined') {
             topStar.rotation.y += deltaMove.x * rotateSpeed;
        }

        // 如果爱心出来了，爱心也要跟着转吗？通常爱心正对屏幕比较好，这里暂不转爱心
    }
});

// 3. 抬起手指：判断是“点击爆炸”还是“结束拖拽”
document.addEventListener('pointerup', (e) => {
    // 只有当【没有】发生拖拽时，才算作一次点击
    if (!isDragging) {
        // --- 触发爆炸/复原逻辑 ---
        isExploded = !isExploded;

        const msgContainer = document.getElementById('message-container');
        const instruction = document.getElementById('instruction');
        
        if (isExploded) {
            msgContainer.classList.add('visible');
            instruction.style.opacity = 0;
        } else {
            msgContainer.classList.remove('visible');
            instruction.style.opacity = 1;
        }
    }
    
    // 重置状态
    isDragging = false;
});

function animate() {
    requestAnimationFrame(animate);
    const time = Date.now() * 0.002;

    // 星星动画
    topStar.rotation.y += 0.01; 
    topStar.position.y = 4.2 + Math.sin(time) * 0.05;
    // 呼吸不要太剧烈
    topStar.material.emissiveIntensity = 8.0 + Math.sin(time * 2) * 2.0;

    treeSystems.forEach(sys => {
        const positions = sys.geometry.attributes.position;
        if (!sys.isPhoto) {
            sys.material.size = sys.initialSize + Math.sin(time * 2.5) * 0.02;
            sys.material.opacity = 0.8 + Math.sin(time * 0.5) * 0.05; // 提高最低透明度
        }
        if (!isExploded) {
            // 只保留自动慢速自转
            sys.mesh.rotation.y += CONFIG.autoRotateSpeed;
            
            // ❌ 删掉 sys.mesh.rotation.y += mouseX; 
            // 因为我们在 pointermove 里已经手动处理了旋转
        } else {
            // 爆炸时缓慢减速
            sys.mesh.rotation.y *= 0.95;
        }
        for (let i = 0; i < positions.count; i++) {
            const cx = positions.getX(i); const cy = positions.getY(i); const cz = positions.getZ(i);
            let tx, ty, tz, speed;
            if (isExploded) {
                tx = sys.explosionPos[i*3]; ty = sys.explosionPos[i*3+1]; tz = sys.explosionPos[i*3+2]; speed = CONFIG.explosionSpeed;
                tx += Math.sin(time * 0.5 + i) * 0.01; ty += Math.cos(time * 0.5 + i) * 0.01;
            } else {
                tx = sys.treePos[i*3]; ty = sys.treePos[i*3+1]; tz = sys.treePos[i*3+2]; speed = CONFIG.restoreSpeed;
            }
            positions.setX(i, cx + (tx - cx) * speed); positions.setY(i, cy + (ty - cy) * speed); positions.setZ(i, cz + (tz - cz) * speed);
        }
        positions.needsUpdate = true;
    });

    if (pinkHeartSystem) {
        const positions = pinkHeartSystem.geometry.attributes.position;
        const targets = pinkHeartSystem.targetPos;
        if (isExploded) {
            pinkHeartSystem.material.opacity += (1 - pinkHeartSystem.material.opacity) * 0.05;
            pinkHeartSystem.mesh.scale.lerp(new THREE.Vector3(1, 1, 1), 0.05);
            for(let i = 0; i < positions.count; i++) {
                const cx = positions.getX(i); const cy = positions.getY(i); const cz = positions.getZ(i);
                positions.setX(i, cx + (targets[i*3] - cx) * 0.08); positions.setY(i, cy + (targets[i*3+1] - cy) * 0.08); positions.setZ(i, cz + (targets[i*3+2] - cz) * 0.08);
            }
            pinkHeartSystem.mesh.rotation.y = Math.sin(time * 0.5) * 0.2;
        } else {
            pinkHeartSystem.material.opacity += (0 - pinkHeartSystem.material.opacity) * 0.1;
            pinkHeartSystem.mesh.scale.lerp(new THREE.Vector3(0.1, 0.1, 0.1), 0.1);
            for(let i = 0; i < positions.count; i++) {
                const cx = positions.getX(i); const cy = positions.getY(i); const cz = positions.getZ(i);
                positions.setX(i, cx + (0 - cx) * 0.1); positions.setY(i, cy + (2 - cy) * 0.1); positions.setZ(i, cz + (0 - cz) * 0.1);
            }
        }
        positions.needsUpdate = true;
    }

    // 渲染
    composer.render();
}

window.addEventListener('resize', () => {
    windowHalfX = window.innerWidth / 2;
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
});

animate();