// ImageProgress - 主逻辑
(function() {
    'use strict';

    // 全局状态
    const AppState = {
        currentImage: null,        // 当前图像数据
        originalImage: null,       // 原始图像数据（用于重置）
        fileName: '',              // 当前文件名
        imageWidth: 0,             // 图像宽度
        imageHeight: 0,            // 图像高度
        scale: 1,                  // 显示缩放比例
        cropRect: null             // 裁切区域
    };

    // DOM 元素
    const Elements = {
        canvas: document.getElementById('main-canvas'),
        canvasContainer: document.getElementById('canvas-container'),
        fileInput: document.getElementById('file-input'),
        btnImport: document.getElementById('btn-import'),
        btnExport: document.getElementById('btn-export'),
        btnReset: document.getElementById('btn-reset'),
        emptyHint: document.getElementById('empty-hint'),
        imageInfo: document.getElementById('image-info'),
        cropOverlay: document.getElementById('crop-overlay'),
        cropSelection: document.querySelector('.crop-selection'),
        enableCrop: document.getElementById('enable-crop'),
        cropX: document.getElementById('crop-x'),
        cropY: document.getElementById('crop-y'),
        cropWidth: document.getElementById('crop-width'),
        cropHeight: document.getElementById('crop-height'),
        btnApplyCrop: document.getElementById('btn-apply-crop'),
        denoiseType: document.getElementById('denoise-type'),
        denoiseStrength: document.getElementById('denoise-strength'),
        denoiseStrengthVal: document.getElementById('denoise-strength-val'),
        btnApplyDenoise: document.getElementById('btn-apply-denoise'),
        panelCrop: document.getElementById('panel-crop'),
        panelDenoise: document.getElementById('panel-denoise'),
        panelBatch: document.getElementById('panel-batch')
    };

    const ctx = Elements.canvas.getContext('2d', { willReadFrequently: true });

    // 初始化
    function init() {
        bindEvents();
        updateUI();
    }

    // 绑定事件
    function bindEvents() {
        // 导入图像
        Elements.btnImport.addEventListener('click', () => Elements.fileInput.click());
        Elements.fileInput.addEventListener('change', handleFileSelect);

        // 导出图像
        Elements.btnExport.addEventListener('click', exportImage);

        // 重置
        Elements.btnReset.addEventListener('click', resetImage);

        // 拖拽上传
        Elements.canvasContainer.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.stopPropagation();
        });
        Elements.canvasContainer.addEventListener('drop', handleDrop);

        // 裁切相关
        Elements.enableCrop.addEventListener('change', toggleCropMode);
        Elements.btnApplyCrop.addEventListener('click', applyCrop);

        // 裁切输入框事件
        ['cropX', 'cropY', 'cropWidth', 'cropHeight'].forEach(id => {
            Elements[id].addEventListener('change', updateCropFromInputs);
        });

        // 去噪相关
        Elements.denoiseStrength.addEventListener('input', (e) => {
            Elements.denoiseStrengthVal.textContent = e.target.value;
        });
        Elements.btnApplyDenoise.addEventListener('click', applyDenoise);

        // 面板折叠
        document.querySelectorAll('.panel-header').forEach(header => {
            header.addEventListener('click', () => {
                header.parentElement.classList.toggle('collapsed');
            });
        });
    }

    // 处理文件选择
    function handleFileSelect(e) {
        const file = e.target.files[0];
        if (file) {
            loadImage(file);
        }
    }

    // 处理拖拽
    function handleDrop(e) {
        e.preventDefault();
        e.stopPropagation();
        const file = e.dataTransfer.files[0];
        if (file && file.type.startsWith('image/')) {
            loadImage(file);
        }
    }

    // 加载图像
    function loadImage(file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                AppState.currentImage = img;
                AppState.originalImage = img;
                AppState.fileName = file.name;
                AppState.imageWidth = img.width;
                AppState.imageHeight = img.height;
                AppState.cropRect = null;

                renderImage();
                updateUI();
                updateImageInfo();

                // 初始化裁切输入框
                Elements.cropWidth.value = img.width;
                Elements.cropHeight.value = img.height;
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    }

    // 渲染图像
    function renderImage() {
        if (!AppState.currentImage) return;

        const img = AppState.currentImage;
        Elements.canvas.width = img.width;
        Elements.canvas.height = img.height;
        ctx.drawImage(img, 0, 0);

        // 隐藏空提示
        Elements.emptyHint.classList.add('hidden');

        // 绘制裁切框
        if (AppState.cropRect) {
            drawCropOverlay();
        }
    }

    // 绘制裁切覆盖层
    function drawCropOverlay() {
        if (!AppState.cropRect) return;

        const { x, y, width, height } = AppState.cropRect;
        Elements.cropSelection.style.left = x + 'px';
        Elements.cropSelection.style.top = y + 'px';
        Elements.cropSelection.style.width = width + 'px';
        Elements.cropSelection.style.height = height + 'px';
        Elements.cropOverlay.classList.remove('hidden');
    }

    // 更新UI状态
    function updateUI() {
        const hasImage = AppState.currentImage !== null;
        Elements.btnExport.disabled = !hasImage;
        Elements.btnReset.disabled = !hasImage;
    }

    // 更新图像信息
    function updateImageInfo() {
        if (AppState.currentImage) {
            Elements.imageInfo.textContent =
                `文件名: ${AppState.fileName} | 尺寸: ${AppState.imageWidth} x ${AppState.imageHeight}`;
        } else {
            Elements.imageInfo.textContent = '';
        }
    }

    // 导出图像
    function exportImage() {
        if (!AppState.currentImage) return;

        const link = document.createElement('a');
        link.download = 'processed_' + AppState.fileName;
        link.href = Elements.canvas.toDataURL('image/png');
        link.click();
    }

    // 重置图像
    function resetImage() {
        if (AppState.originalImage) {
            AppState.currentImage = AppState.originalImage;
            AppState.imageWidth = AppState.originalImage.width;
            AppState.imageHeight = AppState.originalImage.height;
            AppState.cropRect = null;

            Elements.cropWidth.value = AppState.originalImage.width;
            Elements.cropHeight.value = AppState.originalImage.height;
            Elements.cropX.value = 0;
            Elements.cropY.value = 0;

            renderImage();
            updateImageInfo();
        }
    }

    // 切换裁切模式
    function toggleCropMode() {
        if (Elements.enableCrop.checked && AppState.currentImage) {
            initCropSelection();
        } else {
            Elements.cropOverlay.classList.add('hidden');
        }
    }

    // 初始化裁切选择
    function initCropSelection() {
        const width = Math.floor(AppState.imageWidth * 0.8);
        const height = Math.floor(AppState.imageHeight * 0.8);
        AppState.cropRect = {
            x: Math.floor((AppState.imageWidth - width) / 2),
            y: Math.floor((AppState.imageHeight - height) / 2),
            width: width,
            height: height
        };

        // 更新输入框
        Elements.cropX.value = AppState.cropRect.x;
        Elements.cropY.value = AppState.cropRect.y;
        Elements.cropWidth.value = AppState.cropRect.width;
        Elements.cropHeight.value = AppState.cropRect.height;

        drawCropOverlay();
        Elements.cropOverlay.classList.add('active');
    }

    // 从输入框更新裁切区域
    function updateCropFromInputs() {
        if (!AppState.currentImage) return;

        const x = parseInt(Elements.cropX.value) || 0;
        const y = parseInt(Elements.cropY.value) || 0;
        const width = parseInt(Elements.cropWidth.value) || AppState.imageWidth;
        const height = parseInt(Elements.cropHeight.value) || AppState.imageHeight;

        AppState.cropRect = {
            x: Math.max(0, Math.min(x, AppState.imageWidth - 1)),
            y: Math.max(0, Math.min(y, AppState.imageHeight - 1)),
            width: Math.min(width, AppState.imageWidth - x),
            height: Math.min(height, AppState.imageHeight - y)
        };

        drawCropOverlay();
    }

    // 应用裁切
    function applyCrop() {
        if (!AppState.currentImage || !AppState.cropRect) return;

        const { x, y, width, height } = AppState.cropRect;

        // 创建临时canvas进行裁切
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = width;
        tempCanvas.height = height;
        const tempCtx = tempCanvas.getContext('2d');

        tempCtx.drawImage(
            Elements.canvas,
            x, y, width, height,
            0, 0, width, height
        );

        // 更新当前图像
        const img = new Image();
        img.onload = () => {
            AppState.currentImage = img;
            AppState.imageWidth = width;
            AppState.imageHeight = height;
            AppState.cropRect = null;

            Elements.cropX.value = 0;
            Elements.cropY.value = 0;
            Elements.cropWidth.value = width;
            Elements.cropHeight.value = height;

            renderImage();
            updateImageInfo();
            Elements.cropOverlay.classList.add('hidden');
        };
        img.src = tempCanvas.toDataURL('image/png');
    }

    // 应用去噪
    function applyDenoise() {
        if (!AppState.currentImage) return;

        const type = Elements.denoiseType.value;
        const strength = parseInt(Elements.denoiseStrength.value);

        // 获取图像数据
        const imageData = ctx.getImageData(0, 0, Elements.canvas.width, Elements.canvas.height);
        let processedData;

        switch (type) {
            case 'median':
                processedData = denoiseMedian(imageData, strength);
                break;
            case 'gaussian':
                processedData = denoiseGaussian(imageData, strength);
                break;
            case 'mean':
                processedData = denoiseMean(imageData, strength);
                break;
        }

        ctx.putImageData(processedData, 0, 0);

        // 更新当前图像
        const img = new Image();
        img.onload = () => {
            AppState.currentImage = img;
        };
        img.src = Elements.canvas.toDataURL('image/png');
    }

    // 中值滤波去噪
    function denoiseMedian(imageData, radius) {
        const data = imageData.data;
        const width = imageData.width;
        const height = imageData.height;
        const result = new ImageData(width, height);
        const resultData = result.data;

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                const r = [], g = [], b = [];

                for (let dy = -radius; dy <= radius; dy++) {
                    for (let dx = -radius; dx <= radius; dx++) {
                        const nx = Math.min(Math.max(x + dx, 0), width - 1);
                        const ny = Math.min(Math.max(y + dy, 0), height - 1);
                        const idx = (ny * width + nx) * 4;
                        r.push(data[idx]);
                        g.push(data[idx + 1]);
                        b.push(data[idx + 2]);
                    }
                }

                r.sort((a, b) => a - b);
                g.sort((a, b) => a - b);
                b.sort((a, b) => a - b);

                const mid = Math.floor(r.length / 2);
                const idx = (y * width + x) * 4;
                resultData[idx] = r[mid];
                resultData[idx + 1] = g[mid];
                resultData[idx + 2] = b[mid];
                resultData[idx + 3] = data[idx + 3];
            }
        }

        return result;
    }

    // 高斯模糊去噪
    function denoiseGaussian(imageData, radius) {
        const data = imageData.data;
        const width = imageData.width;
        const height = imageData.height;
        const result = new ImageData(width, height);
        const resultData = result.data;

        // 高斯核
        const kernel = [];
        let sum = 0;
        const sigma = radius / 2;

        for (let y = -radius; y <= radius; y++) {
            for (let x = -radius; x <= radius; x++) {
                const val = Math.exp(-(x * x + y * y) / (2 * sigma * sigma));
                kernel.push(val);
                sum += val;
            }
        }

        // 归一化
        kernel.forEach((v, i) => kernel[i] = v / sum);

        const size = 2 * radius + 1;

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                let r = 0, g = 0, b = 0;

                for (let dy = -radius; dy <= radius; dy++) {
                    for (let dx = -radius; dx <= radius; dx++) {
                        const nx = Math.min(Math.max(x + dx, 0), width - 1);
                        const ny = Math.min(Math.max(y + dy, 0), height - 1);
                        const idx = (ny * width + nx) * 4;
                        const kIdx = (dy + radius) * size + (dx + radius);

                        r += data[idx] * kernel[kIdx];
                        g += data[idx + 1] * kernel[kIdx];
                        b += data[idx + 2] * kernel[kIdx];
                    }
                }

                const idx = (y * width + x) * 4;
                resultData[idx] = r;
                resultData[idx + 1] = g;
                resultData[idx + 2] = b;
                resultData[idx + 3] = data[idx + 3];
            }
        }

        return result;
    }

    // 均值滤波去噪
    function denoiseMean(imageData, radius) {
        const data = imageData.data;
        const width = imageData.width;
        const height = imageData.height;
        const result = new ImageData(width, height);
        const resultData = result.data;

        const size = (2 * radius + 1) * (2 * radius + 1);

        for (let y = 0; y < height; y++) {
            for (let x = 0; x < width; x++) {
                let r = 0, g = 0, b = 0;

                for (let dy = -radius; dy <= radius; dy++) {
                    for (let dx = -radius; dx <= radius; dx++) {
                        const nx = Math.min(Math.max(x + dx, 0), width - 1);
                        const ny = Math.min(Math.max(y + dy, 0), height - 1);
                        const idx = (ny * width + nx) * 4;
                        r += data[idx];
                        g += data[idx + 1];
                        b += data[idx + 2];
                    }
                }

                const idx = (y * width + x) * 4;
                resultData[idx] = r / size;
                resultData[idx + 1] = g / size;
                resultData[idx + 2] = b / size;
                resultData[idx + 3] = data[idx + 3];
            }
        }

        return result;
    }

    // 获取当前Canvas
    function getCanvas() {
        return Elements.canvas;
    }

    // 获取当前上下文
    function getContext() {
        return ctx;
    }

    // 获取应用状态
    function getState() {
        return AppState;
    }

    // 初始化裁切交互
    function initCropInteraction() {
        const overlay = Elements.cropOverlay;
        const selection = Elements.cropSelection;
        let isDragging = false;
        let isResizing = false;
        let resizeHandle = '';
        let startX, startY, startRect;

        selection.addEventListener('mousedown', (e) => {
            if (e.target.classList.contains('resize-handle')) {
                return;
            }
            isDragging = true;
            startX = e.clientX;
            startY = e.clientY;
            startRect = { ...AppState.cropRect };
            e.preventDefault();
        });

        document.querySelectorAll('.resize-handle').forEach(handle => {
            handle.addEventListener('mousedown', (e) => {
                isResizing = true;
                resizeHandle = handle.className.replace('resize-handle ', '');
                startX = e.clientX;
                startY = e.clientY;
                startRect = { ...AppState.cropRect };
                e.preventDefault();
                e.stopPropagation();
            });
        });

        document.addEventListener('mousemove', (e) => {
            if (!AppState.cropRect) return;

            const dx = e.clientX - startX;
            const dy = e.clientY - startY;

            if (isDragging) {
                let newX = startRect.x + dx;
                let newY = startRect.y + dy;

                newX = Math.max(0, Math.min(newX, AppState.imageWidth - startRect.width));
                newY = Math.max(0, Math.min(newY, AppState.imageHeight - startRect.height));

                AppState.cropRect.x = newX;
                AppState.cropRect.y = newY;

                drawCropOverlay();
                updateCropInputs();
            }

            if (isResizing) {
                let newRect = { ...startRect };

                switch (resizeHandle) {
                    case 'nw':
                        newRect.width -= dx;
                        newRect.height -= dy;
                        newRect.x += dx;
                        newRect.y += dy;
                        break;
                    case 'ne':
                        newRect.width += dx;
                        newRect.height -= dy;
                        newRect.y += dy;
                        break;
                    case 'sw':
                        newRect.width -= dx;
                        newRect.height += dy;
                        newRect.x += dx;
                        break;
                    case 'se':
                        newRect.width += dx;
                        newRect.height += dy;
                        break;
                    case 'n':
                        newRect.height -= dy;
                        newRect.y += dy;
                        break;
                    case 's':
                        newRect.height += dy;
                        break;
                    case 'w':
                        newRect.width -= dx;
                        newRect.x += dx;
                        break;
                    case 'e':
                        newRect.width += dx;
                        break;
                }

                // 限制范围
                newRect.width = Math.max(10, newRect.width);
                newRect.height = Math.max(10, newRect.height);
                newRect.x = Math.max(0, Math.min(newRect.x, AppState.imageWidth - newRect.width));
                newRect.y = Math.max(0, Math.min(newRect.y, AppState.imageHeight - newRect.height));

                AppState.cropRect = newRect;
                drawCropOverlay();
                updateCropInputs();
            }
        });

        document.addEventListener('mouseup', () => {
            isDragging = false;
            isResizing = false;
        });
    }

    // 更新裁切输入框
    function updateCropInputs() {
        Elements.cropX.value = Math.round(AppState.cropRect.x);
        Elements.cropY.value = Math.round(AppState.cropRect.y);
        Elements.cropWidth.value = Math.round(AppState.cropRect.width);
        Elements.cropHeight.value = Math.round(AppState.cropRect.height);
    }

    // 暴露全局接口
    window.ImageProgress = {
        getCanvas,
        getContext,
        getState,
        initCropInteraction,
        renderImage,
        applyCrop,
        applyDenoise,
        denoiseMedian,
        denoiseGaussian,
        denoiseMean
    };

    // 启动应用
    document.addEventListener('DOMContentLoaded', () => {
        init();
        initCropInteraction();
    });
})();